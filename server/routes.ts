import crypto from 'crypto';
import express from 'express';
import type { Response } from 'express';
import {
  db,
  formatDateOffsetVN,
  getPaydayRangeVN,
  getTodayVN,
  hashPasswordSync,
  seedDefaultCategoriesForUser,
  seedDefaultTemplatesForUser,
} from './db.ts';
import { getUserEntitlement, requireAuth, signToken, verifyPassword } from './auth.ts';
import type { AuthedRequest } from './auth.ts';
import {
  computeBudgetForecasts,
  computeBudgetSuggestions,
  computeTrendsAndStats,
  syncUserChallenges,
} from './analytics.ts';

export const apiRouter = express.Router();

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function runInTx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function isValidDateStr(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

// ==================== AUTH ROUTES ====================

apiRouter.post('/auth/register', (req, res: Response) => {
  const { full_name, email, password } = req.body ?? {};
  if (typeof full_name !== 'string' || !full_name.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập họ và tên.' });
    return;
  }
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'Email này đã được đăng ký trước đó.' });
    return;
  }

  const passwordHash = hashPasswordSync(password);
  const newUserId = runInTx(() => {
    const result = db
      .prepare(`INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)`)
      .run(full_name.trim(), normalizedEmail, passwordHash);
    const uid = Number(result.lastInsertRowid);
    seedDefaultCategoriesForUser(uid);
    db.prepare(
      `INSERT INTO wallets (user_id, name, wallet_type, initial_balance, current_balance, description) VALUES (?, ?, 'cash', 0, 0, ?)`
    ).run(uid, 'Ví tiền mặt', 'Ví mặc định khởi tạo khi đăng ký');
    seedDefaultTemplatesForUser(uid);
    return uid;
  });

  const user = db
    .prepare(`SELECT id, full_name, email, avatar_url, COALESCE(payday_day, 1) as payday_day FROM users WHERE id = ?`)
    .get(newUserId) as { id: number; full_name: string; email: string; avatar_url: string | null; payday_day: number };

  const token = signToken(user.id, user.email);
  res.status(201).json({
    token,
    user: { ...user, entitlement: getUserEntitlement(user.id) },
  });
});

apiRouter.post('/auth/login', (req, res: Response) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
    return;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const row = db
    .prepare(
      `SELECT id, full_name, email, password_hash, avatar_url, COALESCE(payday_day, 1) as payday_day FROM users WHERE email = ?`
    )
    .get(normalizedEmail) as
    | { id: number; full_name: string; email: string; password_hash: string; avatar_url: string | null; payday_day: number }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    return;
  }

  const token = signToken(row.id, row.email);
  res.json({
    token,
    user: {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      avatar_url: row.avatar_url,
      payday_day: row.payday_day,
      entitlement: getUserEntitlement(row.id),
    },
  });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.user });
});

apiRouter.put('/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const { full_name, payday_day } = req.body ?? {};
  if (typeof full_name !== 'string' || !full_name.trim()) {
    res.status(400).json({ error: 'Họ và tên không được để trống.' });
    return;
  }

  let nextPayday = req.user!.payday_day || 1;
  if (payday_day !== undefined) {
    const parsedDay = Number(payday_day);
    if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 28) {
      res.status(400).json({ error: 'Ngày bắt đầu kỳ lương phải nằm từ ngày 1 đến ngày 28 hàng tháng.' });
      return;
    }
    nextPayday = parsedDay;
  }

  db.prepare(`UPDATE users SET full_name = ?, payday_day = ?, updated_at = datetime('now') WHERE id = ?`).run(
    full_name.trim(),
    nextPayday,
    req.user!.id
  );
  const updated = db
    .prepare(`SELECT id, full_name, email, avatar_url, COALESCE(payday_day, 1) as payday_day FROM users WHERE id = ?`)
    .get(req.user!.id) as { id: number; full_name: string; email: string; avatar_url: string | null; payday_day: number };
  res.json({ user: { ...updated, entitlement: getUserEntitlement(updated.id) } });
});

apiRouter.put('/auth/password', requireAuth, (req: AuthedRequest, res: Response) => {
  const { current_password, new_password } = req.body ?? {};
  if (typeof current_password !== 'string' || typeof new_password !== 'string') {
    res.status(400).json({ error: 'Dữ liệu mật khẩu không hợp lệ.' });
    return;
  }
  if (new_password.length < 6) {
    res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    return;
  }
  const userRow = db
    .prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .get(req.user!.id) as { password_hash: string };

  if (!verifyPassword(current_password, userRow.password_hash)) {
    res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    return;
  }
  const newHash = hashPasswordSync(new_password);
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
    newHash,
    req.user!.id
  );
  res.json({ message: 'Đổi mật khẩu thành công.' });
});

// ==================== WALLETS ROUTES ====================

apiRouter.get('/wallets', requireAuth, (req: AuthedRequest, res: Response) => {
  const wallets = db
    .prepare(`SELECT * FROM wallets WHERE user_id = ? ORDER BY id ASC`)
    .all(req.user!.id);
  res.json({ wallets });
});

apiRouter.post('/wallets', requireAuth, (req: AuthedRequest, res: Response) => {
  if (!req.user!.entitlement.is_pro) {
    const { cnt } = db
      .prepare(`SELECT COUNT(*) as cnt FROM wallets WHERE user_id = ?`)
      .get(req.user!.id) as { cnt: number };
    const maxWallets = req.user!.entitlement.max_wallets ?? 3;
    if (cnt >= maxWallets) {
      res.status(403).json({
        error: `Gói Cơ bản chỉ hỗ trợ tối đa ${maxWallets} ví tiền. Nâng cấp Pro hoặc xem quảng cáo để mở khóa không giới hạn.`,
        upgrade_required: true,
        feature: 'unlimited_wallets',
      });
      return;
    }
  }

  const { name, wallet_type, initial_balance, description } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Tên ví không được để trống.' });
    return;
  }
  const allowedTypes = ['cash', 'bank', 'ewallet', 'other'];
  const wType = allowedTypes.includes(wallet_type) ? wallet_type : 'cash';
  const initBal = Number(initial_balance ?? 0);
  if (!Number.isFinite(initBal) || initBal < 0) {
    res.status(400).json({ error: 'Số dư ban đầu phải lớn hơn hoặc bằng 0.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO wallets (user_id, name, wallet_type, initial_balance, current_balance, description) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(req.user!.id, name.trim(), wType, initBal, initBal, typeof description === 'string' ? description.trim() : null);

  const wallet = db.prepare(`SELECT * FROM wallets WHERE id = ?`).get(Number(info.lastInsertRowid));
  res.status(201).json({ wallet });
});

apiRouter.put('/wallets/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const walletId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM wallets WHERE id = ? AND user_id = ?`)
    .get(walletId, req.user!.id) as { id: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy ví tiền.' });
    return;
  }

  const { name, wallet_type, description } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Tên ví không được để trống.' });
    return;
  }
  const allowedTypes = ['cash', 'bank', 'ewallet', 'other'];
  const wType = allowedTypes.includes(wallet_type) ? wallet_type : 'cash';

  db.prepare(
    `UPDATE wallets SET name = ?, wallet_type = ?, description = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
  ).run(name.trim(), wType, typeof description === 'string' ? description.trim() : null, walletId, req.user!.id);

  const wallet = db.prepare(`SELECT * FROM wallets WHERE id = ?`).get(walletId);
  res.json({ wallet });
});

apiRouter.delete('/wallets/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const walletId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM wallets WHERE id = ? AND user_id = ?`)
    .get(walletId, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy ví tiền.' });
    return;
  }

  const txCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM transactions WHERE wallet_id = ? AND user_id = ?`).get(walletId, req.user!.id) as {
      cnt: number;
    }
  ).cnt;
  const transferCount = (
    db
      .prepare(
        `SELECT COUNT(*) as cnt FROM wallet_transfers WHERE user_id = ? AND (from_wallet_id = ? OR to_wallet_id = ?)`
      )
      .get(req.user!.id, walletId, walletId) as { cnt: number }
  ).cnt;
  if (txCount > 0 || transferCount > 0) {
    res.status(400).json({ error: 'Không thể xóa ví đang có giao dịch hoặc chuyển khoản liên kết.' });
    return;
  }

  db.prepare(`DELETE FROM wallets WHERE id = ? AND user_id = ?`).run(walletId, req.user!.id);
  res.json({ message: 'Đã xóa ví tiền.' });
});

// ==================== WALLET TRANSFERS (INTERNAL) ====================

apiRouter.get('/wallet-transfers', requireAuth, (req: AuthedRequest, res: Response) => {
  const { startDate, endDate, walletId } = req.query;
  let sql = `
    SELECT wt.*, fw.name as from_wallet_name, tw.name as to_wallet_name
    FROM wallet_transfers wt
    JOIN wallets fw ON fw.id = wt.from_wallet_id
    JOIN wallets tw ON tw.id = wt.to_wallet_id
    WHERE wt.user_id = ?
  `;
  const params: Array<string | number> = [req.user!.id];
  if (isValidDateStr(startDate)) {
    sql += ` AND wt.transfer_date >= ?`;
    params.push(startDate);
  }
  if (isValidDateStr(endDate)) {
    sql += ` AND wt.transfer_date <= ?`;
    params.push(endDate);
  }
  if (walletId && Number(walletId) > 0) {
    const wId = Number(walletId);
    sql += ` AND (wt.from_wallet_id = ? OR wt.to_wallet_id = ?)`;
    params.push(wId, wId);
  }
  sql += ` ORDER BY wt.transfer_date DESC, wt.id DESC LIMIT 100`;
  const transfers = db.prepare(sql).all(...params);
  res.json({ transfers });
});

apiRouter.post('/wallet-transfers', requireAuth, (req: AuthedRequest, res: Response) => {
  const { from_wallet_id, to_wallet_id, amount, transfer_date, note } = req.body ?? {};
  const fromId = Number(from_wallet_id);
  const toId = Number(to_wallet_id);
  const amt = Number(amount);

  if (!fromId || !toId || fromId === toId) {
    res.status(400).json({ error: 'Vui lòng chọn hai ví khác nhau để chuyển tiền.' });
    return;
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền chuyển khoản phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(transfer_date)) {
    res.status(400).json({ error: 'Ngày chuyển tiền không hợp lệ.' });
    return;
  }

  try {
    const createdId = runInTx(() => {
      const fromWallet = db
        .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(fromId, req.user!.id) as { id: number; current_balance: number } | undefined;
      const toWallet = db
        .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(toId, req.user!.id) as { id: number; current_balance: number } | undefined;

      if (!fromWallet || !toWallet) {
        throw new HttpError(404, 'Ví nguồn hoặc ví đích không tồn tại.');
      }
      if (fromWallet.current_balance < amt) {
        throw new HttpError(400, 'Số dư ví nguồn không đủ để thực hiện chuyển khoản nội bộ.');
      }

      db.prepare(`UPDATE wallets SET current_balance = current_balance - ?, updated_at = datetime('now') WHERE id = ?`).run(
        amt,
        fromId
      );
      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        amt,
        toId
      );
      const info = db
        .prepare(
          `INSERT INTO wallet_transfers (user_id, from_wallet_id, to_wallet_id, amount, transfer_date, note)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(req.user!.id, fromId, toId, amt, transfer_date, typeof note === 'string' && note.trim() ? note.trim() : null);

      return Number(info.lastInsertRowid);
    });

    const transfer = db
      .prepare(
        `SELECT wt.*, fw.name as from_wallet_name, tw.name as to_wallet_name
         FROM wallet_transfers wt
         JOIN wallets fw ON fw.id = wt.from_wallet_id
         JOIN wallets tw ON tw.id = wt.to_wallet_id
         WHERE wt.id = ?`
      )
      .get(createdId);

    res.status(201).json({ transfer, message: 'Đã chuyển tiền giữa các ví thành công (không tính vào Thu/Chi).' });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.delete('/wallet-transfers/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const transferId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM wallet_transfers WHERE id = ? AND user_id = ?`)
    .get(transferId, req.user!.id) as
    | { id: number; from_wallet_id: number; to_wallet_id: number; amount: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy giao dịch chuyển tiền.' });
    return;
  }

  try {
    runInTx(() => {
      const toWallet = db
        .prepare(`SELECT current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(existing.to_wallet_id, req.user!.id) as { current_balance: number } | undefined;
      if (!toWallet) {
        throw new HttpError(404, 'Không tìm thấy ví đích.');
      }
      if (toWallet.current_balance < existing.amount) {
        throw new HttpError(400, 'Không thể hoàn tác lệnh chuyển tiền vì ví đích không đủ số dư (ví không thể âm).');
      }

      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        existing.amount,
        existing.from_wallet_id
      );
      db.prepare(`UPDATE wallets SET current_balance = current_balance - ?, updated_at = datetime('now') WHERE id = ?`).run(
        existing.amount,
        existing.to_wallet_id
      );
      db.prepare(`DELETE FROM wallet_transfers WHERE id = ? AND user_id = ?`).run(transferId, req.user!.id);
    });
    res.json({ message: 'Đã hoàn tác lệnh chuyển tiền và đồng bộ số dư hai ví.' });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

// ==================== CATEGORIES ROUTES ====================

apiRouter.get('/categories', requireAuth, (req: AuthedRequest, res: Response) => {
  const categories = db
    .prepare(`SELECT * FROM categories WHERE user_id = ? ORDER BY type ASC, is_default DESC, name ASC`)
    .all(req.user!.id);
  res.json({ categories });
});

apiRouter.post('/categories', requireAuth, (req: AuthedRequest, res: Response) => {
  const { name, type, icon, color } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Tên danh mục không được để trống.' });
    return;
  }
  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Loại danh mục phải là Thu nhập hoặc Chi tiêu.' });
    return;
  }
  const dup = db
    .prepare(`SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND type = ?`)
    .get(req.user!.id, name.trim(), type);
  if (dup) {
    res.status(409).json({ error: 'Danh mục này đã tồn tại trong cùng nhóm.' });
    return;
  }

  const info = db
    .prepare(`INSERT INTO categories (user_id, name, type, icon, color, is_default) VALUES (?, ?, ?, ?, ?, 0)`)
    .run(
      req.user!.id,
      name.trim(),
      type,
      typeof icon === 'string' && icon.trim() ? icon.trim() : 'tag',
      typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#0F766E'
    );

  const category = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(Number(info.lastInsertRowid));
  res.status(201).json({ category });
});

apiRouter.put('/categories/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const catId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM categories WHERE id = ? AND user_id = ?`)
    .get(catId, req.user!.id) as { id: number; type: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy danh mục.' });
    return;
  }

  const { name, icon, color } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Tên danh mục không được để trống.' });
    return;
  }
  const dup = db
    .prepare(`SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND type = ? AND id != ?`)
    .get(req.user!.id, name.trim(), existing.type, catId);
  if (dup) {
    res.status(409).json({ error: 'Tên danh mục đã tồn tại.' });
    return;
  }

  db.prepare(`UPDATE categories SET name = ?, icon = ?, color = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`).run(
    name.trim(),
    typeof icon === 'string' && icon.trim() ? icon.trim() : 'tag',
    typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#0F766E',
    catId,
    req.user!.id
  );
  const category = db.prepare(`SELECT * FROM categories WHERE id = ?`).get(catId);
  res.json({ category });
});

apiRouter.delete('/categories/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const catId = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM categories WHERE id = ? AND user_id = ?`).get(catId, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy danh mục.' });
    return;
  }

  const txCnt = (
    db.prepare(`SELECT COUNT(*) as cnt FROM transactions WHERE category_id = ? AND user_id = ?`).get(catId, req.user!.id) as {
      cnt: number;
    }
  ).cnt;
  const budgetCnt = (
    db.prepare(`SELECT COUNT(*) as cnt FROM budgets WHERE category_id = ? AND user_id = ?`).get(catId, req.user!.id) as {
      cnt: number;
    }
  ).cnt;

  if (txCnt > 0 || budgetCnt > 0) {
    res.status(400).json({ error: 'Không thể xóa danh mục đang được sử dụng trong giao dịch hoặc ngân sách.' });
    return;
  }

  db.prepare(`DELETE FROM categories WHERE id = ? AND user_id = ?`).run(catId, req.user!.id);
  res.json({ message: 'Đã xóa danh mục.' });
});

// ==================== TRANSACTIONS ROUTES ====================

apiRouter.get('/transactions', requireAuth, (req: AuthedRequest, res: Response) => {
  const { startDate, endDate, type, walletId, categoryId, search, page, limit } = req.query;
  let whereClause = ` WHERE t.user_id = ?`;
  const params: Array<string | number> = [req.user!.id];

  if (isValidDateStr(startDate)) {
    whereClause += ` AND t.transaction_date >= ?`;
    params.push(startDate);
  }
  if (isValidDateStr(endDate)) {
    whereClause += ` AND t.transaction_date <= ?`;
    params.push(endDate);
  }
  if (type === 'income' || type === 'expense') {
    whereClause += ` AND t.type = ?`;
    params.push(type);
  }
  if (walletId && Number(walletId) > 0) {
    whereClause += ` AND t.wallet_id = ?`;
    params.push(Number(walletId));
  }
  if (categoryId && Number(categoryId) > 0) {
    whereClause += ` AND t.category_id = ?`;
    params.push(Number(categoryId));
  }
  if (typeof search === 'string' && search.trim()) {
    whereClause += ` AND (LOWER(COALESCE(t.note, '')) LIKE LOWER(?) OR LOWER(c.name) LIKE LOWER(?) OR LOWER(w.name) LIKE LOWER(?))`;
    const q = `%${search.trim()}%`;
    params.push(q, q, q);
  }

  const aggRow = db
    .prepare(
      `SELECT COUNT(*) as total,
              COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) as total_income,
              COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) as total_expense
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       JOIN categories c ON c.id = t.category_id${whereClause}`
    )
    .get(...params) as { total: number; total_income: number; total_expense: number };

  const parsedLimit = limit ? Math.min(100, Math.max(1, Number(limit))) : 20;
  const parsedPage = page ? Math.max(1, Number(page)) : 1;
  const totalPages = Math.max(1, Math.ceil(aggRow.total / parsedLimit));
  const safePage = Math.min(parsedPage, totalPages);
  const offset = (safePage - 1) * parsedLimit;

  const listSql = `
    SELECT t.*, w.name as wallet_name, c.name as category_name, c.color as category_color, c.icon as category_icon
    FROM transactions t
    JOIN wallets w ON w.id = t.wallet_id
    JOIN categories c ON c.id = t.category_id${whereClause}
    ORDER BY t.transaction_date DESC, t.id DESC
    LIMIT ? OFFSET ?
  `;
  const transactions = db.prepare(listSql).all(...params, parsedLimit, offset);

  res.json({
    transactions,
    pagination: {
      page: safePage,
      limit: parsedLimit,
      total: aggRow.total,
      total_pages: totalPages,
    },
    summary: {
      total_income: aggRow.total_income,
      total_expense: aggRow.total_expense,
    },
  });
});

// ==================== QUICK TRANSACTION TEMPLATES ====================

apiRouter.get('/transaction-templates', requireAuth, (req: AuthedRequest, res: Response) => {
  const templates = db
    .prepare(
      `SELECT tt.*, w.name as wallet_name, c.name as category_name, c.color as category_color
       FROM transaction_templates tt
       JOIN wallets w ON w.id = tt.wallet_id
       JOIN categories c ON c.id = tt.category_id
       WHERE tt.user_id = ?
       ORDER BY tt.id DESC`
    )
    .all(req.user!.id);
  res.json({ templates });
});

apiRouter.post('/transaction-templates', requireAuth, (req: AuthedRequest, res: Response) => {
  const { title, wallet_id, category_id, type, amount, note } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Tên mẫu ghi nhanh không được để trống.' });
    return;
  }
  const wId = Number(wallet_id);
  const cId = Number(category_id);
  const amt = Number(amount);
  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Loại giao dịch mẫu không hợp lệ.' });
    return;
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền mẫu phải lớn hơn 0.' });
    return;
  }

  const wallet = db.prepare(`SELECT id FROM wallets WHERE id = ? AND user_id = ?`).get(wId, req.user!.id);
  const cat = db.prepare(`SELECT id, type FROM categories WHERE id = ? AND user_id = ?`).get(cId, req.user!.id) as
    | { id: number; type: string }
    | undefined;
  if (!wallet || !cat || cat.type !== type) {
    res.status(400).json({ error: 'Ví hoặc danh mục không hợp lệ cho mẫu giao dịch.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO transaction_templates (user_id, title, wallet_id, category_id, type, amount, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.user!.id, title.trim().slice(0, 60), wId, cId, type, amt, typeof note === 'string' && note.trim() ? note.trim() : null);

  const template = db
    .prepare(
      `SELECT tt.*, w.name as wallet_name, c.name as category_name, c.color as category_color
       FROM transaction_templates tt
       JOIN wallets w ON w.id = tt.wallet_id
       JOIN categories c ON c.id = tt.category_id
       WHERE tt.id = ?`
    )
    .get(Number(info.lastInsertRowid));
  res.status(201).json({ template });
});

apiRouter.delete('/transaction-templates/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const tplId = Number(req.params.id);
  const info = db.prepare(`DELETE FROM transaction_templates WHERE id = ? AND user_id = ?`).run(tplId, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Không tìm thấy mẫu ghi nhanh.' });
    return;
  }
  res.json({ message: 'Đã xóa mẫu ghi nhanh.' });
});

apiRouter.post('/transactions', requireAuth, (req: AuthedRequest, res: Response) => {
  const { wallet_id, category_id, type, amount, transaction_date, note } = req.body ?? {};
  const wId = Number(wallet_id);
  const cId = Number(category_id);
  const amt = Number(amount);

  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    return;
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(transaction_date)) {
    res.status(400).json({ error: 'Ngày giao dịch không hợp lệ.' });
    return;
  }

  const wallet = db
    .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
    .get(wId, req.user!.id) as { id: number; current_balance: number } | undefined;
  if (!wallet) {
    res.status(404).json({ error: 'Ví tiền không tồn tại.' });
    return;
  }

  const category = db
    .prepare(`SELECT id, type FROM categories WHERE id = ? AND user_id = ?`)
    .get(cId, req.user!.id) as { id: number; type: string } | undefined;
  if (!category || category.type !== type) {
    res.status(400).json({ error: 'Danh mục không hợp lệ với loại giao dịch đã chọn.' });
    return;
  }

  try {
    const createdId = runInTx(() => {
      const freshWallet = db
        .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(wId, req.user!.id) as { id: number; current_balance: number } | undefined;
      if (!freshWallet) {
        throw new HttpError(404, 'Ví tiền không tồn tại.');
      }
      if (type === 'expense' && freshWallet.current_balance < amt) {
        throw new HttpError(400, 'Số dư ví không đủ để thực hiện giao dịch chi tiêu này (ví không thể âm).');
      }

      const info = db
        .prepare(
          `INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(req.user!.id, wId, cId, type, amt, transaction_date, typeof note === 'string' ? note.trim() : null);

      const delta = type === 'income' ? amt : -amt;
      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        delta,
        wId
      );
      return Number(info.lastInsertRowid);
    });

    const unlockedBadges = syncUserChallenges(req.user!.id);
    const transaction = db
      .prepare(
        `SELECT t.*, w.name as wallet_name, c.name as category_name, c.color as category_color, c.icon as category_icon
         FROM transactions t JOIN wallets w ON w.id = t.wallet_id JOIN categories c ON c.id = t.category_id
         WHERE t.id = ?`
      )
      .get(createdId);

    res.status(201).json({ transaction, unlocked_badges: unlockedBadges });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

apiRouter.put('/transactions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const txId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM transactions WHERE id = ? AND user_id = ?`)
    .get(txId, req.user!.id) as
    | { id: number; wallet_id: number; category_id: number; type: 'income' | 'expense'; amount: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy giao dịch.' });
    return;
  }

  const { wallet_id, category_id, type, amount, transaction_date, note } = req.body ?? {};
  const wId = Number(wallet_id);
  const cId = Number(category_id);
  const amt = Number(amount);

  if (type !== 'income' && type !== 'expense') {
    res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    return;
  }
  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(transaction_date)) {
    res.status(400).json({ error: 'Ngày giao dịch không hợp lệ.' });
    return;
  }

  const category = db
    .prepare(`SELECT id, type FROM categories WHERE id = ? AND user_id = ?`)
    .get(cId, req.user!.id) as { id: number; type: string } | undefined;
  if (!category || category.type !== type) {
    res.status(400).json({ error: 'Danh mục không hợp lệ với loại giao dịch.' });
    return;
  }

  const oldRevert = existing.type === 'income' ? -existing.amount : existing.amount;
  const newDelta = type === 'income' ? amt : -amt;

  try {
    runInTx(() => {
      const freshOldWallet = db
        .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(existing.wallet_id, req.user!.id) as { id: number; current_balance: number } | undefined;
      const freshNewWallet = db
        .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(wId, req.user!.id) as { id: number; current_balance: number } | undefined;

      if (!freshNewWallet || !freshOldWallet) {
        throw new HttpError(404, 'Ví tiền không tồn tại.');
      }

      if (existing.wallet_id === wId) {
        const nextSameWalletBal = freshNewWallet.current_balance + oldRevert + newDelta;
        if (nextSameWalletBal < 0) {
          throw new HttpError(400, 'Số dư ví không đủ sau khi chỉnh sửa giao dịch (ví không thể âm).');
        }
      } else {
        if (freshOldWallet.current_balance + oldRevert < 0) {
          throw new HttpError(
            400,
            'Không thể chuyển giao dịch thu nhập này sang ví khác vì ví gốc sẽ bị âm số dư.'
          );
        }
        if (freshNewWallet.current_balance + newDelta < 0) {
          throw new HttpError(400, 'Số dư ví đích không đủ sau khi chỉnh sửa giao dịch (ví không thể âm).');
        }
      }

      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        oldRevert,
        existing.wallet_id
      );
      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        newDelta,
        wId
      );
      db.prepare(
        `UPDATE transactions SET wallet_id = ?, category_id = ?, type = ?, amount = ?, transaction_date = ?, note = ?, updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      ).run(wId, cId, type, amt, transaction_date, typeof note === 'string' ? note.trim() : null, txId, req.user!.id);
    });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }

  syncUserChallenges(req.user!.id);
  const transaction = db
    .prepare(
      `SELECT t.*, w.name as wallet_name, c.name as category_name, c.color as category_color, c.icon as category_icon
       FROM transactions t JOIN wallets w ON w.id = t.wallet_id JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?`
    )
    .get(txId);
  res.json({ transaction });
});

apiRouter.delete('/transactions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const txId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM transactions WHERE id = ? AND user_id = ?`)
    .get(txId, req.user!.id) as { id: number; wallet_id: number; type: 'income' | 'expense'; amount: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy giao dịch.' });
    return;
  }

  try {
    runInTx(() => {
      const revertDelta = existing.type === 'income' ? -existing.amount : existing.amount;
      const freshWallet = db
        .prepare(`SELECT current_balance FROM wallets WHERE id = ? AND user_id = ?`)
        .get(existing.wallet_id, req.user!.id) as { current_balance: number } | undefined;

      if (!freshWallet) {
        throw new HttpError(404, 'Không tìm thấy ví liên kết.');
      }
      if (freshWallet.current_balance + revertDelta < 0) {
        throw new HttpError(
          400,
          'Không thể xóa giao dịch thu nhập này vì số dư ví sẽ bị âm. Vui lòng xóa hoặc điều chỉnh các khoản chi liên quan trước.'
        );
      }

      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        revertDelta,
        existing.wallet_id
      );
      db.prepare(`DELETE FROM transactions WHERE id = ? AND user_id = ?`).run(txId, req.user!.id);
    });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }

  syncUserChallenges(req.user!.id);
  res.json({ message: 'Đã xóa giao dịch và đồng bộ số dư ví.' });
});

// ==================== BUDGETS & SMART SUGGESTIONS ====================

apiRouter.get('/budgets', requireAuth, (req: AuthedRequest, res: Response) => {
  const budgets = computeBudgetForecasts(req.user!.id);
  res.json({ budgets });
});

apiRouter.post('/budgets', requireAuth, (req: AuthedRequest, res: Response) => {
  if (!req.user!.entitlement.is_pro) {
    const { cnt } = db
      .prepare(`SELECT COUNT(*) as cnt FROM budgets WHERE user_id = ?`)
      .get(req.user!.id) as { cnt: number };
    const maxBudgets = req.user!.entitlement.max_budgets ?? 6;
    if (cnt >= maxBudgets) {
      res.status(403).json({
        error: `Gói Cơ bản chỉ hỗ trợ tối đa ${maxBudgets} ngân sách. Nâng cấp Pro hoặc xem quảng cáo để mở khóa không giới hạn.`,
        upgrade_required: true,
        feature: 'unlimited_budgets',
      });
      return;
    }
  }

  const { category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind } = req.body ?? {};
  const cId = Number(category_id);
  const limitAmt = Number(limit_amount);
  const threshold = Number(alert_threshold ?? 80);
  const kind = budget_kind === 'fixed' ? 'fixed' : 'variable';

  if (!Number.isFinite(limitAmt) || limitAmt <= 0) {
    res.status(400).json({ error: 'Hạn mức ngân sách phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(start_date) || !isValidDateStr(end_date) || end_date < start_date) {
    res.status(400).json({ error: 'Khoảng thời gian ngân sách không hợp lệ.' });
    return;
  }
  const cat = db
    .prepare(`SELECT id, type FROM categories WHERE id = ? AND user_id = ?`)
    .get(cId, req.user!.id) as { id: number; type: string } | undefined;
  if (!cat || cat.type !== 'expense') {
    res.status(400).json({ error: 'Vui lòng chọn một danh mục chi tiêu hợp lệ.' });
    return;
  }

  const overlap = db
    .prepare(
      `SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND NOT (end_date < ? OR start_date > ?)`
    )
    .get(req.user!.id, cId, start_date, end_date);
  if (overlap) {
    res.status(409).json({ error: 'Danh mục này đã có ngân sách trùng trong khoảng thời gian đã chọn.' });
    return;
  }

  db.prepare(
    `INSERT INTO budgets (user_id, category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(req.user!.id, cId, limitAmt, start_date, end_date, Math.min(100, Math.max(10, Math.round(threshold))), kind);

  const budgets = computeBudgetForecasts(req.user!.id);
  res.status(201).json({ budgets });
});

apiRouter.put('/budgets/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const budgetId = Number(req.params.id);
  const existing = db.prepare(`SELECT id FROM budgets WHERE id = ? AND user_id = ?`).get(budgetId, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy ngân sách.' });
    return;
  }

  const { category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind } = req.body ?? {};
  const cId = Number(category_id);
  const limitAmt = Number(limit_amount);
  const threshold = Number(alert_threshold ?? 80);
  const kind = budget_kind === 'fixed' ? 'fixed' : 'variable';

  if (!Number.isFinite(limitAmt) || limitAmt <= 0) {
    res.status(400).json({ error: 'Hạn mức ngân sách phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(start_date) || !isValidDateStr(end_date) || end_date < start_date) {
    res.status(400).json({ error: 'Khoảng thời gian ngân sách không hợp lệ.' });
    return;
  }

  const overlap = db
    .prepare(
      `SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND id != ? AND NOT (end_date < ? OR start_date > ?)`
    )
    .get(req.user!.id, cId, budgetId, start_date, end_date);
  if (overlap) {
    res.status(409).json({ error: 'Danh mục này đã có ngân sách trùng trong khoảng thời gian đã chọn.' });
    return;
  }

  db.prepare(
    `UPDATE budgets SET category_id = ?, limit_amount = ?, start_date = ?, end_date = ?, alert_threshold = ?, budget_kind = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(cId, limitAmt, start_date, end_date, Math.min(100, Math.max(10, Math.round(threshold))), kind, budgetId, req.user!.id);

  const budgets = computeBudgetForecasts(req.user!.id);
  res.json({ budgets });
});

apiRouter.delete('/budgets/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const budgetId = Number(req.params.id);
  const info = db.prepare(`DELETE FROM budgets WHERE id = ? AND user_id = ?`).run(budgetId, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Không tìm thấy ngân sách.' });
    return;
  }
  res.json({ message: 'Đã xóa ngân sách.' });
});

apiRouter.post('/budgets/suggest', requireAuth, (req: AuthedRequest, res: Response) => {
  const { income_amount, method } = req.body ?? {};
  const chosenMethod = method === '6_jars' ? '6_jars' : '50_30_20';

  if (chosenMethod === '6_jars' && !req.user!.entitlement.is_pro) {
    res.status(403).json({
      error: 'Phương pháp 6 chiếc lọ (JARS) là tính năng dành cho thành viên Pro. Nâng cấp gói hoặc xem quảng cáo để mở khóa 24h.',
      upgrade_required: true,
      feature: '6_jars',
    });
    return;
  }

  const cycleRange = getPaydayRangeVN(req.user!.payday_day);

  const actualRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount), 0) as total
       FROM transactions WHERE user_id = ? AND type = 'income' AND transaction_date >= ? AND transaction_date <= ?`
    )
    .get(req.user!.id, cycleRange.startDate, cycleRange.endDate) as { total: number };

  const baseIncome = income_amount !== undefined && income_amount !== null && income_amount !== ''
    ? Number(income_amount)
    : actualRow.total;

  if (!Number.isFinite(baseIncome) || baseIncome <= 0) {
    res.status(400).json({
      error: 'Vui lòng nhập mức thu nhập dự kiến để tính toán gợi ý.',
      actual_monthly_income: actualRow.total,
    });
    return;
  }

  const groups = computeBudgetSuggestions(baseIncome, chosenMethod);
  res.json({
    method: chosenMethod,
    income_amount: baseIncome,
    actual_monthly_income: actualRow.total,
    groups,
  });
});

apiRouter.post('/budgets/apply-suggestions', requireAuth, (req: AuthedRequest, res: Response) => {
  if (!req.user!.entitlement.is_pro) {
    res.status(403).json({
      error: 'Tự động áp dụng gợi ý tạo hàng loạt ngân sách là tính năng Pro. Nâng cấp gói hoặc xem quảng cáo để mở khóa 24h.',
      upgrade_required: true,
      feature: 'apply_suggestions',
    });
    return;
  }

  const { allocations, savings_allocations, start_date, end_date } = req.body ?? {};
  const hasBudgets = Array.isArray(allocations) && allocations.length > 0;
  const hasSavings = Array.isArray(savings_allocations) && savings_allocations.length > 0;

  if (!hasBudgets && !hasSavings) {
    res.status(400).json({ error: 'Vui lòng chọn ít nhất một danh mục chi tiêu hoặc mục tiêu tiết kiệm để áp dụng.' });
    return;
  }
  if (!isValidDateStr(start_date) || !isValidDateStr(end_date) || end_date < start_date) {
    res.status(400).json({ error: 'Khoảng thời gian áp dụng không hợp lệ.' });
    return;
  }

  let appliedBudgets = 0;
  let appliedSavings = 0;
  const todayStr = getTodayVN();

  runInTx(() => {
    if (Array.isArray(allocations)) {
      for (const item of allocations as Array<{ category_id?: number; limit_amount?: number; budget_kind?: string }>) {
        const cId = Number(item.category_id);
        const amt = Number(item.limit_amount);
        if (!cId || !Number.isFinite(amt) || amt <= 0) continue;

        const cat = db
          .prepare(`SELECT id, name FROM categories WHERE id = ? AND user_id = ? AND type = 'expense'`)
          .get(cId, req.user!.id) as { id: number; name: string } | undefined;
        if (!cat) continue;

        const inferredKind =
          item.budget_kind === 'fixed' || cat.name === 'Nhà ở & Sinh hoạt' || cat.name === 'Hóa đơn & Tiện ích'
            ? 'fixed'
            : 'variable';

        const existing = db
          .prepare(
            `SELECT id FROM budgets WHERE user_id = ? AND category_id = ? AND NOT (end_date < ? OR start_date > ?)`
          )
          .get(req.user!.id, cId, start_date, end_date) as { id: number } | undefined;

        if (existing) {
          db.prepare(
            `UPDATE budgets SET limit_amount = ?, start_date = ?, end_date = ?, budget_kind = ?, updated_at = datetime('now') WHERE id = ?`
          ).run(amt, start_date, end_date, inferredKind, existing.id);
        } else {
          db.prepare(
            `INSERT INTO budgets (user_id, category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind) VALUES (?, ?, ?, ?, ?, 80, ?)`
          ).run(req.user!.id, cId, amt, start_date, end_date, inferredKind);
        }
        appliedBudgets++;
      }
    }

    if (Array.isArray(savings_allocations)) {
      for (const sav of savings_allocations as Array<{ title?: string; amount?: number; goal_id?: number }>) {
        const amt = Number(sav.amount);
        if (!Number.isFinite(amt) || amt <= 0) continue;

        let targetGoalId = sav.goal_id ? Number(sav.goal_id) : 0;
        if (targetGoalId > 0) {
          const gRow = db
            .prepare(`SELECT id, target_amount, current_amount FROM savings_goals WHERE id = ? AND user_id = ?`)
            .get(targetGoalId, req.user!.id) as { id: number; target_amount: number; current_amount: number } | undefined;
          if (!gRow) targetGoalId = 0;
          else {
            const nextAmt = gRow.current_amount + amt;
            const nextStatus = nextAmt >= gRow.target_amount ? 'completed' : 'in_progress';
            db.prepare(`UPDATE savings_goals SET current_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ?`).run(
              nextAmt,
              nextStatus,
              gRow.id
            );
            db.prepare(
              `INSERT INTO savings_contributions (user_id, goal_id, wallet_id, amount, contribution_date, note) VALUES (?, ?, NULL, ?, ?, ?)`
            ).run(req.user!.id, gRow.id, amt, todayStr, 'Trích lập từ phân bổ thông minh');
            appliedSavings++;
          }
        }

        if (targetGoalId === 0) {
          const title = typeof sav.title === 'string' && sav.title.trim() ? sav.title.trim().slice(0, 100) : 'Quỹ tiết kiệm phân bổ tháng';
          const gRes = db
            .prepare(
              `INSERT INTO savings_goals (user_id, wallet_id, title, target_amount, current_amount, deadline, status)
               VALUES (?, NULL, ?, ?, ?, ?, 'in_progress')`
            )
            .run(req.user!.id, title, amt * 6, amt, formatDateOffsetVN(180));
          const newGoalId = Number(gRes.lastInsertRowid);
          db.prepare(
            `INSERT INTO savings_contributions (user_id, goal_id, wallet_id, amount, contribution_date, note) VALUES (?, ?, NULL, ?, ?, ?)`
          ).run(req.user!.id, newGoalId, amt, todayStr, 'Khởi tạo từ phân bổ thông minh');
          appliedSavings++;
        }
      }
    }
  });

  if (appliedBudgets === 0 && appliedSavings === 0) {
    res.status(400).json({ error: 'Không có khoản phân bổ hợp lệ nào được áp dụng.' });
    return;
  }

  const budgets = computeBudgetForecasts(req.user!.id);
  const parts: string[] = [];
  if (appliedBudgets > 0) parts.push(`${appliedBudgets} ngân sách chi tiêu`);
  if (appliedSavings > 0) parts.push(`${appliedSavings} khoản trích lập tiết kiệm`);
  res.json({ message: `Đã áp dụng ${parts.join(' và ')} từ gợi ý thông minh.`, budgets });
});

// ==================== SAVINGS GOALS ROUTES ====================

apiRouter.get('/savings-goals', requireAuth, (req: AuthedRequest, res: Response) => {
  const goals = db
    .prepare(
      `SELECT sg.*, w.name as wallet_name
       FROM savings_goals sg
       LEFT JOIN wallets w ON w.id = sg.wallet_id
       WHERE sg.user_id = ?
       ORDER BY sg.status ASC, sg.id DESC`
    )
    .all(req.user!.id);
  res.json({ goals });
});

apiRouter.post('/savings-goals', requireAuth, (req: AuthedRequest, res: Response) => {
  const { title, target_amount, current_amount, deadline, wallet_id } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Tên mục tiêu tiết kiệm không được để trống.' });
    return;
  }
  const target = Number(target_amount);
  const current = Number(current_amount ?? 0);
  if (!Number.isFinite(target) || target <= 0) {
    res.status(400).json({ error: 'Số tiền mục tiêu phải lớn hơn 0.' });
    return;
  }
  if (!Number.isFinite(current) || current < 0) {
    res.status(400).json({ error: 'Số tiền ban đầu không hợp lệ.' });
    return;
  }
  const wId = wallet_id ? Number(wallet_id) : null;
  if (wId) {
    const w = db.prepare(`SELECT id FROM wallets WHERE id = ? AND user_id = ?`).get(wId, req.user!.id);
    if (!w) {
      res.status(404).json({ error: 'Ví liên kết không tồn tại.' });
      return;
    }
  }

  const status = current >= target ? 'completed' : 'in_progress';
  const info = db
    .prepare(
      `INSERT INTO savings_goals (user_id, wallet_id, title, target_amount, current_amount, deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(req.user!.id, wId, title.trim(), target, current, isValidDateStr(deadline) ? deadline : null, status);

  const goal = db.prepare(`SELECT * FROM savings_goals WHERE id = ?`).get(Number(info.lastInsertRowid));
  res.status(201).json({ goal });
});

apiRouter.put('/savings-goals/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const goalId = Number(req.params.id);
  const existing = db
    .prepare(`SELECT * FROM savings_goals WHERE id = ? AND user_id = ?`)
    .get(goalId, req.user!.id) as { id: number; current_amount: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    return;
  }

  const { title, target_amount, deadline, wallet_id, status } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'Tên mục tiêu không được để trống.' });
    return;
  }
  const target = Number(target_amount);
  if (!Number.isFinite(target) || target <= 0) {
    res.status(400).json({ error: 'Số tiền mục tiêu phải lớn hơn 0.' });
    return;
  }
  const wId = wallet_id ? Number(wallet_id) : null;
  const nextStatus =
    status === 'cancelled' ? 'cancelled' : existing.current_amount >= target ? 'completed' : 'in_progress';

  db.prepare(
    `UPDATE savings_goals SET title = ?, target_amount = ?, deadline = ?, wallet_id = ?, status = ?, updated_at = datetime('now')
     WHERE id = ? AND user_id = ?`
  ).run(title.trim(), target, isValidDateStr(deadline) ? deadline : null, wId, nextStatus, goalId, req.user!.id);

  const goal = db.prepare(`SELECT * FROM savings_goals WHERE id = ?`).get(goalId);
  res.json({ goal });
});

apiRouter.delete('/savings-goals/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const goalId = Number(req.params.id);
  const info = db.prepare(`DELETE FROM savings_goals WHERE id = ? AND user_id = ?`).run(goalId, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    return;
  }
  res.json({ message: 'Đã xóa mục tiêu tiết kiệm.' });
});

apiRouter.post('/savings-goals/:id/contribute', requireAuth, (req: AuthedRequest, res: Response) => {
  const goalId = Number(req.params.id);
  const { amount, wallet_id, deduct_wallet, note } = req.body ?? {};
  const amt = Number(amount);

  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền nạp tích lũy phải lớn hơn 0.' });
    return;
  }

  const goal = db
    .prepare(`SELECT * FROM savings_goals WHERE id = ? AND user_id = ?`)
    .get(goalId, req.user!.id) as { id: number; target_amount: number; current_amount: number; wallet_id: number | null } | undefined;
  if (!goal) {
    res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    return;
  }

  const chosenWalletId = wallet_id ? Number(wallet_id) : goal.wallet_id;
  if (deduct_wallet && chosenWalletId) {
    const w = db
      .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
      .get(chosenWalletId, req.user!.id) as { id: number; current_balance: number } | undefined;
    if (!w) {
      res.status(404).json({ error: 'Không tìm thấy ví nguồn.' });
      return;
    }
    if (w.current_balance < amt) {
      res.status(400).json({ error: 'Số dư ví nguồn không đủ để trích tiết kiệm.' });
      return;
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  runInTx(() => {
    const nextAmount = goal.current_amount + amt;
    const nextStatus = nextAmount >= goal.target_amount ? 'completed' : 'in_progress';
    db.prepare(
      `UPDATE savings_goals SET current_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
    ).run(nextAmount, nextStatus, goalId, req.user!.id);

    db.prepare(
      `INSERT INTO savings_contributions (user_id, goal_id, wallet_id, amount, contribution_date, note) VALUES (?, ?, ?, ?, ?, ?)`
    ).run(req.user!.id, goalId, chosenWalletId, amt, todayStr, typeof note === 'string' ? note.trim() : null);

    if (deduct_wallet && chosenWalletId) {
      db.prepare(`UPDATE wallets SET current_balance = current_balance - ?, updated_at = datetime('now') WHERE id = ?`).run(
        amt,
        chosenWalletId
      );
    }
  });

  const unlockedBadges = syncUserChallenges(req.user!.id);
  const updated = db.prepare(`SELECT * FROM savings_goals WHERE id = ?`).get(goalId);
  res.json({ goal: updated, unlocked_badges: unlockedBadges });
});

// ==================== LOANS & DEBTS ROUTES ====================

apiRouter.get('/loans', requireAuth, (req: AuthedRequest, res: Response) => {
  const loans = db
    .prepare(`SELECT * FROM loans_debts WHERE user_id = ? ORDER BY CASE status WHEN 'paid' THEN 1 ELSE 0 END, id DESC`)
    .all(req.user!.id) as Array<{ id: number }>;

  const payStmt = db.prepare(`SELECT * FROM loan_payments WHERE loan_debt_id = ? ORDER BY payment_date DESC, id DESC`);
  const enriched = loans.map((l) => ({
    ...l,
    payments: payStmt.all(l.id),
  }));
  res.json({ loans: enriched });
});

apiRouter.post('/loans', requireAuth, (req: AuthedRequest, res: Response) => {
  const { type, person_name, total_amount, start_date, due_date, wallet_id, note } = req.body ?? {};
  if (type !== 'lend' && type !== 'borrow') {
    res.status(400).json({ error: 'Loại khoản phải là Cho vay hoặc Đi vay.' });
    return;
  }
  if (typeof person_name !== 'string' || !person_name.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập tên đối tượng vay/cho vay.' });
    return;
  }
  const totalAmt = Number(total_amount);
  if (!Number.isFinite(totalAmt) || totalAmt <= 0) {
    res.status(400).json({ error: 'Tổng số tiền phải lớn hơn 0.' });
    return;
  }
  if (!isValidDateStr(start_date)) {
    res.status(400).json({ error: 'Ngày phát sinh không hợp lệ.' });
    return;
  }
  const wId = wallet_id ? Number(wallet_id) : null;

  const info = db
    .prepare(
      `INSERT INTO loans_debts (user_id, wallet_id, type, person_name, total_amount, paid_amount, start_date, due_date, status, note)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'unpaid', ?)`
    )
    .run(
      req.user!.id,
      wId,
      type,
      person_name.trim(),
      totalAmt,
      start_date,
      isValidDateStr(due_date) ? due_date : null,
      typeof note === 'string' ? note.trim() : null
    );

  const loan = db.prepare(`SELECT * FROM loans_debts WHERE id = ?`).get(Number(info.lastInsertRowid));
  res.status(201).json({ loan: { ...loan, payments: [] } });
});

apiRouter.delete('/loans/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const loanId = Number(req.params.id);
  const info = db.prepare(`DELETE FROM loans_debts WHERE id = ? AND user_id = ?`).run(loanId, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Không tìm thấy khoản vay nợ.' });
    return;
  }
  res.json({ message: 'Đã xóa khoản vay nợ.' });
});

apiRouter.post('/loans/:id/payments', requireAuth, (req: AuthedRequest, res: Response) => {
  const loanId = Number(req.params.id);
  const { amount, payment_date, wallet_id, update_wallet, note } = req.body ?? {};
  const amt = Number(amount);

  if (!Number.isFinite(amt) || amt <= 0) {
    res.status(400).json({ error: 'Số tiền thanh toán phải lớn hơn 0.' });
    return;
  }
  const payDate = isValidDateStr(payment_date) ? payment_date : new Date().toISOString().slice(0, 10);

  const loan = db
    .prepare(`SELECT * FROM loans_debts WHERE id = ? AND user_id = ?`)
    .get(loanId, req.user!.id) as
    | { id: number; type: 'lend' | 'borrow'; total_amount: number; paid_amount: number; wallet_id: number | null }
    | undefined;
  if (!loan) {
    res.status(404).json({ error: 'Không tìm thấy khoản vay nợ.' });
    return;
  }

  const remaining = loan.total_amount - loan.paid_amount;
  if (amt > remaining) {
    res.status(400).json({ error: 'Số tiền thanh toán vượt quá dư nợ còn lại.' });
    return;
  }

  const chosenWalletId = wallet_id ? Number(wallet_id) : loan.wallet_id;
  if (update_wallet && chosenWalletId) {
    const w = db
      .prepare(`SELECT id, current_balance FROM wallets WHERE id = ? AND user_id = ?`)
      .get(chosenWalletId, req.user!.id) as { id: number; current_balance: number } | undefined;
    if (!w) {
      res.status(404).json({ error: 'Không tìm thấy ví.' });
      return;
    }
    if (loan.type === 'borrow' && w.current_balance < amt) {
      res.status(400).json({ error: 'Số dư ví không đủ để trả nợ.' });
      return;
    }
  }

  runInTx(() => {
    db.prepare(`INSERT INTO loan_payments (loan_debt_id, wallet_id, amount, payment_date, note) VALUES (?, ?, ?, ?, ?)`).run(
      loanId,
      chosenWalletId,
      amt,
      payDate,
      typeof note === 'string' ? note.trim() : null
    );
    const nextPaid = loan.paid_amount + amt;
    const nextStatus = nextPaid >= loan.total_amount ? 'paid' : 'partial';
    db.prepare(`UPDATE loans_debts SET paid_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextPaid,
      nextStatus,
      loanId
    );
    if (update_wallet && chosenWalletId) {
      const delta = loan.type === 'lend' ? amt : -amt;
      db.prepare(`UPDATE wallets SET current_balance = current_balance + ?, updated_at = datetime('now') WHERE id = ?`).run(
        delta,
        chosenWalletId
      );
    }
  });

  const updated = db.prepare(`SELECT * FROM loans_debts WHERE id = ?`).get(loanId);
  const payments = db.prepare(`SELECT * FROM loan_payments WHERE loan_debt_id = ? ORDER BY payment_date DESC, id DESC`).all(loanId);
  res.json({ loan: { ...updated, payments } });
});

// ==================== ANALYTICS & TRENDS ====================

apiRouter.get('/analytics/trends', requireAuth, (req: AuthedRequest, res: Response) => {
  const defaultRange = getPaydayRangeVN(req.user!.payday_day);

  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : defaultRange.startDate;
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : defaultRange.endDate;
  const walletId = req.query.walletId ? Number(req.query.walletId) : null;

  if (endDate < startDate) {
    res.status(400).json({ error: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.' });
    return;
  }

  const data = computeTrendsAndStats(req.user!.id, startDate, endDate, walletId);
  res.json(data);
});

function escapeCsvCell(val: string | number | null | undefined): string {
  const raw = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

apiRouter.get('/analytics/export-csv', requireAuth, (req: AuthedRequest, res: Response) => {
  if (!req.user!.entitlement.is_pro) {
    res.status(403).json({
      error: 'Xuất báo cáo giao dịch CSV là tính năng Pro. Hãy nâng cấp gói hoặc xem quảng cáo để mở khóa 24h.',
      upgrade_required: true,
      feature: 'export_csv',
    });
    return;
  }

  const defaultRange = getPaydayRangeVN(req.user!.payday_day);

  const startDate = isValidDateStr(req.query.startDate) ? req.query.startDate : defaultRange.startDate;
  const endDate = isValidDateStr(req.query.endDate) ? req.query.endDate : defaultRange.endDate;
  const walletId = req.query.walletId ? Number(req.query.walletId) : null;

  let sql = `
    SELECT t.transaction_date, t.type, w.name as wallet_name, c.name as category_name, t.amount, t.note
    FROM transactions t
    JOIN wallets w ON w.id = t.wallet_id
    JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = ? AND t.transaction_date >= ? AND t.transaction_date <= ?
  `;
  const params: Array<string | number> = [req.user!.id, startDate, endDate];
  if (walletId && walletId > 0) {
    sql += ` AND t.wallet_id = ?`;
    params.push(walletId);
  }
  sql += ` ORDER BY t.transaction_date DESC, t.id DESC`;

  const rows = db.prepare(sql).all(...params) as Array<{
    transaction_date: string;
    type: 'income' | 'expense';
    wallet_name: string;
    category_name: string;
    amount: number;
    note: string | null;
  }>;

  const header = ['Ngày giao dịch', 'Loại', 'Ví tiền', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú']
    .map((h) => escapeCsvCell(h))
    .join(',');
  const lines = rows.map((r) =>
    [
      escapeCsvCell(r.transaction_date),
      escapeCsvCell(r.type === 'income' ? 'Thu nhập' : 'Chi tiêu'),
      escapeCsvCell(r.wallet_name),
      escapeCsvCell(r.category_name),
      escapeCsvCell(r.amount),
      escapeCsvCell(r.note ?? ''),
    ].join(',')
  );

  const csvBody = `\uFEFF${[header, ...lines].join('\r\n')}`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="bao-cao-giao-dich-${startDate}-${endDate}.csv"`);
  res.send(csvBody);
});

// ==================== CHALLENGES & BADGES ====================

apiRouter.get('/challenges', requireAuth, (req: AuthedRequest, res: Response) => {
  syncUserChallenges(req.user!.id);

  const challenges = db
    .prepare(
      `SELECT c.*, b.name as badge_name, b.description as badge_description, b.icon as badge_icon
       FROM challenges c
       LEFT JOIN badges b ON b.id = c.badge_id
       ORDER BY c.id ASC`
    )
    .all();

  const userChallenges = db
    .prepare(
      `SELECT uc.*, c.title, c.description, c.rule_type, c.target_value, c.duration_days, b.name as badge_name
       FROM user_challenges uc
       JOIN challenges c ON c.id = uc.challenge_id
       LEFT JOIN badges b ON b.id = c.badge_id
       WHERE uc.user_id = ?
       ORDER BY uc.id DESC`
    )
    .all(req.user!.id);

  const badges = db
    .prepare(
      `SELECT b.*,
              ub.earned_at,
              CASE WHEN ub.id IS NOT NULL THEN 1 ELSE 0 END as unlocked
       FROM badges b
       LEFT JOIN user_badges ub ON ub.badge_id = b.id AND ub.user_id = ?
       ORDER BY unlocked DESC, b.id ASC`
    )
    .all(req.user!.id);

  res.json({ challenges, user_challenges: userChallenges, badges });
});

apiRouter.post('/challenges/:id/join', requireAuth, (req: AuthedRequest, res: Response) => {
  const challengeId = Number(req.params.id);
  const ch = db
    .prepare(`SELECT * FROM challenges WHERE id = ?`)
    .get(challengeId) as { id: number; duration_days: number } | undefined;
  if (!ch) {
    res.status(404).json({ error: 'Không tìm thấy thử thách.' });
    return;
  }

  const active = db
    .prepare(`SELECT id FROM user_challenges WHERE user_id = ? AND challenge_id = ? AND status = 'active'`)
    .get(req.user!.id, challengeId);
  if (active) {
    res.status(409).json({ error: 'Bạn đang tham gia thử thách này rồi.' });
    return;
  }

  const startDate = getTodayVN();
  const endDate = formatDateOffsetVN(ch.duration_days, startDate);

  db.prepare(
    `INSERT INTO user_challenges (user_id, challenge_id, start_date, end_date, current_progress, status) VALUES (?, ?, ?, ?, 0, 'active')`
  ).run(req.user!.id, challengeId, startDate, endDate);

  syncUserChallenges(req.user!.id);
  res.status(201).json({ message: 'Đã tham gia thử thách thành công.' });
});

// ==================== SUBSCRIPTION & REWARDED ADS ====================

const SUBSCRIPTION_PLANS = [
  {
    code: 'free' as const,
    name: 'Gói Cơ bản',
    audience: 'Dành cho người mới làm quen',
    price: 0,
    duration_days: 0,
    cadence_label: 'Miễn phí trọn đời',
    limits: [
      'Tối đa 3 ví tiền',
      'Tối đa 6 hạn mức ngân sách',
      'Gợi ý phân bổ 50/30/20 cơ bản',
      'Thống kê thu chi cơ bản (kèm quảng cáo)',
    ],
  },
  {
    code: 'pro_monthly' as const,
    name: 'Gói Pro Tháng',
    audience: 'Dành cho quản lý chi tiêu chủ động',
    price: 49000,
    duration_days: 30,
    cadence_label: '49.000 đ / 30 ngày',
    limits: [
      'Không giới hạn ví tiền & ngân sách',
      'Mở khóa quy tắc 6 chiếc lọ (JARS) & áp dụng 1 chạm',
      'Biểu đồ dự báo lũy kế cuối kỳ & xuất file CSV',
      'Trải nghiệm không quảng cáo tài trợ',
    ],
  },
  {
    code: 'pro_yearly' as const,
    name: 'Gói Pro Năm',
    audience: 'Dành cho kế hoạch tài chính dài hạn',
    price: 399000,
    duration_days: 365,
    cadence_label: '399.000 đ / 365 ngày (Tiết kiệm 32%)',
    limits: [
      'Đầy đủ toàn bộ tính năng Pro Tháng trong 12 tháng',
      'Không giới hạn ví, ngân sách & xuất báo cáo CSV',
      'Quy tắc 6 chiếc lọ & dự báo dòng tiền chuyên sâu',
      'Loại bỏ hoàn toàn quảng cáo suốt cả năm',
    ],
  },
];

apiRouter.get('/subscription/status', requireAuth, (req: AuthedRequest, res: Response) => {
  const entitlement = getUserEntitlement(req.user!.id);
  const orders = db
    .prepare(
      `SELECT id, order_code, plan_code, amount, payment_method, duration_days, status, created_at
       FROM subscription_orders WHERE user_id = ? ORDER BY id DESC LIMIT 20`
    )
    .all(req.user!.id);
  const adLogs = db
    .prepare(
      `SELECT id, ad_title, reward_hours, granted_at
       FROM ad_reward_logs WHERE user_id = ? ORDER BY id DESC LIMIT 20`
    )
    .all(req.user!.id);
  const walletCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM wallets WHERE user_id = ?`).get(req.user!.id) as { cnt: number }
  ).cnt;
  const budgetCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM budgets WHERE user_id = ?`).get(req.user!.id) as { cnt: number }
  ).cnt;

  res.json({
    entitlement,
    orders,
    ad_logs: adLogs,
    plans: SUBSCRIPTION_PLANS,
    usage: {
      wallet_count: walletCount,
      budget_count: budgetCount,
    },
  });
});

apiRouter.post('/subscription/purchase', requireAuth, (req: AuthedRequest, res: Response) => {
  const { plan_code, payment_method } = req.body ?? {};
  const plan = SUBSCRIPTION_PLANS.find((p) => p.code === plan_code && p.price > 0);
  if (!plan) {
    res.status(400).json({ error: 'Gói nâng cấp không hợp lệ.' });
    return;
  }

  const allowedMethods = ['vnpay', 'momo', 'bank_qr'];
  const method = typeof payment_method === 'string' && allowedMethods.includes(payment_method) ? payment_method : null;
  if (!method) {
    res.status(400).json({ error: 'Vui lòng chọn phương thức thanh toán hợp lệ.' });
    return;
  }

  const orderCode = `PRO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const order = runInTx(() => {
    const userRow = db
      .prepare(`SELECT subscription_expires_at FROM users WHERE id = ?`)
      .get(req.user!.id) as { subscription_expires_at: string | null };

    const nowMs = Date.now();
    const curExpMs = userRow.subscription_expires_at ? Date.parse(userRow.subscription_expires_at) : 0;
    const baseMs = Number.isFinite(curExpMs) && curExpMs > nowMs ? curExpMs : nowMs;
    const nextExpIso = new Date(baseMs + plan.duration_days * 24 * 60 * 60 * 1000).toISOString();

    const insertRes = db
      .prepare(
        `INSERT INTO subscription_orders (user_id, order_code, plan_code, amount, payment_method, duration_days, status)
         VALUES (?, ?, ?, ?, ?, ?, 'paid')`
      )
      .run(req.user!.id, orderCode, plan.code, plan.price, method, plan.duration_days);

    db.prepare(
      `UPDATE users
       SET subscription_tier = ?, subscription_expires_at = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(plan.code, nextExpIso, req.user!.id);

    return db
      .prepare(
        `SELECT id, order_code, plan_code, amount, payment_method, duration_days, status, created_at
         FROM subscription_orders WHERE id = ?`
      )
      .get(Number(insertRes.lastInsertRowid));
  });

  const entitlement = getUserEntitlement(req.user!.id);
  res.status(201).json({
    order,
    entitlement,
    message: `Kích hoạt ${plan.name} thành công! Toàn bộ tính năng Pro đã được mở khóa.`,
  });
});

apiRouter.post('/subscription/ad-reward', requireAuth, (req: AuthedRequest, res: Response) => {
  const rawTitle = req.body?.ad_title;
  const adTitle =
    typeof rawTitle === 'string' && rawTitle.trim()
      ? rawTitle.trim().slice(0, 120)
      : 'Quảng cáo tài trợ đối tác tài chính';
  const rewardHours = 24;

  runInTx(() => {
    const userRow = db
      .prepare(`SELECT ad_pass_expires_at FROM users WHERE id = ?`)
      .get(req.user!.id) as { ad_pass_expires_at: string | null };

    const nowMs = Date.now();
    const curAdMs = userRow.ad_pass_expires_at ? Date.parse(userRow.ad_pass_expires_at) : 0;
    const baseMs = Number.isFinite(curAdMs) && curAdMs > nowMs ? curAdMs : nowMs;
    const nextAdPassIso = new Date(baseMs + rewardHours * 60 * 60 * 1000).toISOString();

    db.prepare(
      `UPDATE users
       SET ad_pass_expires_at = ?, ad_watch_count = COALESCE(ad_watch_count, 0) + 1, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextAdPassIso, req.user!.id);

    db.prepare(`INSERT INTO ad_reward_logs (user_id, ad_title, reward_hours) VALUES (?, ?, ?)`).run(
      req.user!.id,
      adTitle,
      rewardHours
    );
  });

  const entitlement = getUserEntitlement(req.user!.id);
  res.status(201).json({
    entitlement,
    message: 'Cảm ơn bạn đã xem quảng cáo! Bạn đã nhận được 24 giờ sử dụng tính năng Pro.',
  });
});

