import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'finance.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA foreign_keys = ON;');

const VN_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getTodayVN(date = new Date()): string {
  return VN_DATE_FMT.format(date);
}

export function formatDateOffsetVN(daysOffset: number, baseDateStr = getTodayVN()): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + daysOffset));
  return dt.toISOString().slice(0, 10);
}

export function getPaydayRangeVN(paydayDay = 1, refDateStr = getTodayVN()): { startDate: string; endDate: string } {
  const safeDay = Math.min(28, Math.max(1, Math.round(paydayDay || 1)));
  const [y, m, d] = refDateStr.split('-').map(Number);

  if (safeDay === 1) {
    const start = new Date(Date.UTC(y, m - 1, 1));
    const end = new Date(Date.UTC(y, m, 0));
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
    };
  }

  let startUtc: Date;
  let endUtc: Date;
  if (d >= safeDay) {
    startUtc = new Date(Date.UTC(y, m - 1, safeDay));
    endUtc = new Date(Date.UTC(y, m, safeDay - 1));
  } else {
    startUtc = new Date(Date.UTC(y, m - 2, safeDay));
    endUtc = new Date(Date.UTC(y, m - 1, safeDay - 1));
  }

  return {
    startDate: startUtc.toISOString().slice(0, 10),
    endDate: endUtc.toISOString().slice(0, 10),
  };
}

export function closeDatabase(): void {
  try {
    db.close();
  } catch {
    // Ignore already closed errors
  }
}

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_url TEXT DEFAULT NULL,
      payday_day INTEGER NOT NULL DEFAULT 1,
      subscription_tier TEXT NOT NULL DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro_monthly', 'pro_yearly')),
      subscription_expires_at TEXT DEFAULT NULL,
      ad_pass_expires_at TEXT DEFAULT NULL,
      ad_watch_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wallets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      wallet_type TEXT NOT NULL DEFAULT 'cash' CHECK (wallet_type IN ('cash', 'bank', 'ewallet', 'other')),
      initial_balance REAL NOT NULL DEFAULT 0,
      current_balance REAL NOT NULL DEFAULT 0,
      description TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wallet_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      from_wallet_id INTEGER NOT NULL,
      to_wallet_id INTEGER NOT NULL,
      amount REAL NOT NULL CHECK (amount > 0),
      transfer_date TEXT NOT NULL,
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (from_wallet_id != to_wallet_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (from_wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
      FOREIGN KEY (to_wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_transfers_user_date ON wallet_transfers(user_id, transfer_date);

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      icon TEXT DEFAULT 'tag',
      color TEXT DEFAULT '#0F766E',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      wallet_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      amount REAL NOT NULL,
      transaction_date TEXT NOT NULL,
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE RESTRICT,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_trans_user_date ON transactions(user_id, transaction_date);

    CREATE TABLE IF NOT EXISTS transaction_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      wallet_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      amount REAL NOT NULL CHECK (amount > 0),
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      limit_amount REAL NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      alert_threshold INTEGER NOT NULL DEFAULT 80,
      budget_kind TEXT NOT NULL DEFAULT 'variable' CHECK (budget_kind IN ('variable', 'fixed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_budgets_user_cat ON budgets(user_id, category_id);

    CREATE TABLE IF NOT EXISTS savings_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      wallet_id INTEGER DEFAULT NULL,
      title TEXT NOT NULL,
      target_amount REAL NOT NULL,
      current_amount REAL NOT NULL DEFAULT 0,
      deadline TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS savings_contributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      goal_id INTEGER NOT NULL,
      wallet_id INTEGER DEFAULT NULL,
      amount REAL NOT NULL,
      contribution_date TEXT NOT NULL,
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS loans_debts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      wallet_id INTEGER DEFAULT NULL,
      type TEXT NOT NULL CHECK (type IN ('lend', 'borrow')),
      person_name TEXT NOT NULL,
      total_amount REAL NOT NULL,
      paid_amount REAL NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      due_date TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS loan_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_debt_id INTEGER NOT NULL,
      wallet_id INTEGER DEFAULT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      note TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (loan_debt_id) REFERENCES loans_debts(id) ON DELETE CASCADE,
      FOREIGN KEY (wallet_id) REFERENCES wallets(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT NULL,
      icon TEXT DEFAULT 'award',
      criteria_type TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT NULL,
      rule_type TEXT NOT NULL CHECK (rule_type IN ('saving_amount', 'no_spend_days', 'budget_compliance', 'transaction_streak')),
      target_value REAL NOT NULL,
      duration_days INTEGER NOT NULL,
      badge_id INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS user_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      challenge_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      current_progress REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (challenge_id) REFERENCES challenges(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_challenges_status ON user_challenges(user_id, status);

    CREATE TABLE IF NOT EXISTS user_badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      badge_id INTEGER NOT NULL,
      earned_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, badge_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (badge_id) REFERENCES badges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscription_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_code TEXT NOT NULL UNIQUE,
      plan_code TEXT NOT NULL CHECK (plan_code IN ('pro_monthly', 'pro_yearly')),
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('vnpay', 'momo', 'bank_qr')),
      duration_days INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'paid',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ad_reward_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ad_title TEXT NOT NULL,
      reward_hours INTEGER NOT NULL DEFAULT 24,
      granted_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for pre-existing finance.db files
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  const colSet = new Set(userCols.map((c) => c.name));
  if (!colSet.has('payday_day')) {
    db.exec(`ALTER TABLE users ADD COLUMN payday_day INTEGER NOT NULL DEFAULT 1`);
  }
  if (!colSet.has('subscription_tier')) {
    db.exec(`ALTER TABLE users ADD COLUMN subscription_tier TEXT NOT NULL DEFAULT 'free'`);
  }
  if (!colSet.has('subscription_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN subscription_expires_at TEXT DEFAULT NULL`);
  }
  if (!colSet.has('ad_pass_expires_at')) {
    db.exec(`ALTER TABLE users ADD COLUMN ad_pass_expires_at TEXT DEFAULT NULL`);
  }
  if (!colSet.has('ad_watch_count')) {
    db.exec(`ALTER TABLE users ADD COLUMN ad_watch_count INTEGER NOT NULL DEFAULT 0`);
  }

  const budgetCols = db.prepare(`PRAGMA table_info(budgets)`).all() as Array<{ name: string }>;
  const budgetColSet = new Set(budgetCols.map((c) => c.name));
  if (!budgetColSet.has('budget_kind')) {
    db.exec(`ALTER TABLE budgets ADD COLUMN budget_kind TEXT NOT NULL DEFAULT 'variable'`);
  }

  seedGlobalChallengesAndBadges();
  migrateDemoSalaryAndNegativeWallets();
  seedDemoUserIfEmpty();
  ensureDemoTemplatesAndTransfers();

  // Database-level safeguard: wallet balance and initial balance can never be negative
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS trg_wallets_non_negative_insert
    BEFORE INSERT ON wallets
    WHEN NEW.initial_balance < 0 OR NEW.current_balance < 0
    BEGIN
      SELECT RAISE(ABORT, 'Số dư ví không thể âm');
    END;

    CREATE TRIGGER IF NOT EXISTS trg_wallets_non_negative_update
    BEFORE UPDATE ON wallets
    WHEN NEW.initial_balance < 0 OR NEW.current_balance < 0
    BEGIN
      SELECT RAISE(ABORT, 'Số dư ví không thể âm');
    END;
  `);
}

function migrateDemoSalaryAndNegativeWallets(): void {
  const demoUser = db
    .prepare(`SELECT id FROM users WHERE email = ?`)
    .get('demo@taichinh.vn') as { id: number } | undefined;

  if (demoUser) {
    const hasNeg = db
      .prepare(`SELECT 1 FROM wallets WHERE user_id = ? AND current_balance < 0 LIMIT 1`)
      .get(demoUser.id);
    const hasOld20mSalary = db
      .prepare(
        `SELECT 1 FROM transactions WHERE user_id = ? AND amount = 20000000 AND note = 'Nhận lương tháng hiện tại' LIMIT 1`
      )
      .get(demoUser.id);

    if (hasNeg || hasOld20mSalary) {
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare(`DELETE FROM transactions WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM budgets WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM savings_contributions WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM savings_goals WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM loans_debts WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM user_challenges WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM user_badges WHERE user_id = ?`).run(demoUser.id);
        db.prepare(`DELETE FROM wallets WHERE user_id = ?`).run(demoUser.id);
        seedDemoPortfolioForUser(demoUser.id);
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    }
  }

  // Ensure no pre-existing wallet row violates the non-negative invariant
  db.exec(`UPDATE wallets SET initial_balance = 0 WHERE initial_balance < 0`);
  db.exec(`UPDATE wallets SET current_balance = 0 WHERE current_balance < 0`);
}

export function seedDefaultCategoriesForUser(userId: number): void {
  const defaults = [
    { name: 'Lương tháng', type: 'income', icon: 'briefcase', color: '#16A34A' },
    { name: 'Thưởng & Phụ cấp', type: 'income', icon: 'gift', color: '#0D9488' },
    { name: 'Đầu tư & Lãi suất', type: 'income', icon: 'trending-up', color: '#0284C7' },
    { name: 'Thu nhập khác', type: 'income', icon: 'plus-circle', color: '#65A30D' },
    { name: 'Ăn uống', type: 'expense', icon: 'utensils', color: '#EA580C' },
    { name: 'Di chuyển', type: 'expense', icon: 'car', color: '#2563EB' },
    { name: 'Hóa đơn & Tiện ích', type: 'expense', icon: 'zap', color: '#D97706' },
    { name: 'Nhà ở & Sinh hoạt', type: 'expense', icon: 'home', color: '#0F766E' },
    { name: 'Mua sắm', type: 'expense', icon: 'shopping-bag', color: '#DB2777' },
    { name: 'Giải trí & Du lịch', type: 'expense', icon: 'film', color: '#7C3AED' },
    { name: 'Giáo dục & Sách', type: 'expense', icon: 'book-open', color: '#0891B2' },
    { name: 'Sức khỏe', type: 'expense', icon: 'heart', color: '#DC2626' },
    { name: 'Quà tặng & Cho đi', type: 'expense', icon: 'heart-handshake', color: '#E11D48' },
  ];

  const insertCat = db.prepare(
    `INSERT INTO categories (user_id, name, type, icon, color, is_default) VALUES (?, ?, ?, ?, ?, 1)`
  );
  for (const cat of defaults) {
    insertCat.run(userId, cat.name, cat.type, cat.icon, cat.color);
  }
}

function seedGlobalChallengesAndBadges(): void {
  const badgeCount = (db.prepare('SELECT COUNT(*) as cnt FROM badges').get() as { cnt: number }).cnt;
  if (badgeCount > 0) return;

  const insertBadge = db.prepare(
    `INSERT INTO badges (name, description, icon, criteria_type) VALUES (?, ?, ?, ?)`
  );
  const b1 = Number(insertBadge.run('Người Ghi Chép Kỷ Luật', 'Ghi nhận giao dịch trong ít nhất 7 ngày khác nhau.', 'calendar-check', 'transaction_streak').lastInsertRowid);
  const b2 = Number(insertBadge.run('Chiến Binh Tích Lũy', 'Tích lũy thành công từ 3.000.000 VNĐ vào mục tiêu tiết kiệm.', 'piggy-bank', 'saving_amount').lastInsertRowid);
  const b3 = Number(insertBadge.run('Ngày Không Chi Tiêu', 'Hoàn thành 5 ngày không phát sinh giao dịch chi tiêu.', 'shield-check', 'no_spend_days').lastInsertRowid);
  const b4 = Number(insertBadge.run('Bậc Thầy Ngân Sách', 'Duy trì mọi ngân sách trong hạn mức suốt 14 ngày.', 'target', 'budget_compliance').lastInsertRowid);

  const insertChallenge = db.prepare(
    `INSERT INTO challenges (title, description, rule_type, target_value, duration_days, badge_id) VALUES (?, ?, ?, ?, ?, ?)`
  );
  insertChallenge.run(
    'Thử thách 7 ngày ghi chép đều đặn',
    'Ghi nhận ít nhất 1 giao dịch thu hoặc chi trong 7 ngày khác nhau trong vòng 14 ngày.',
    'transaction_streak',
    7,
    14,
    b1
  );
  insertChallenge.run(
    'Tích lũy 3 triệu trong 30 ngày',
    'Nạp tích lũy tổng cộng từ 3.000.000 VNĐ vào các mục tiêu tiết kiệm trong 30 ngày.',
    'saving_amount',
    3000000,
    30,
    b2
  );
  insertChallenge.run(
    '5 ngày không chi tiêu',
    'Rèn luyện thói quen tối giản với 5 ngày hoàn toàn không phát sinh khoản chi trong vòng 15 ngày.',
    'no_spend_days',
    5,
    15,
    b3
  );
  insertChallenge.run(
    '14 ngày giữ vững kỷ luật ngân sách',
    'Không để bất kỳ danh mục ngân sách nào vượt quá 100% hạn mức trong 14 ngày liên tiếp.',
    'budget_compliance',
    14,
    14,
    b4
  );
}

function formatDateOffset(baseDateStr: string, offsetDays: number): string {
  return formatDateOffsetVN(offsetDays, baseDateStr);
}

export function seedDefaultTemplatesForUser(userId: number): void {
  const existing = (
    db.prepare(`SELECT COUNT(*) as cnt FROM transaction_templates WHERE user_id = ?`).get(userId) as { cnt: number }
  ).cnt;
  if (existing > 0) return;

  const wallets = db
    .prepare(`SELECT id, wallet_type FROM wallets WHERE user_id = ? ORDER BY id ASC`)
    .all(userId) as Array<{ id: number; wallet_type: string }>;
  if (wallets.length === 0) return;

  const cashWallet = wallets.find((w) => w.wallet_type === 'cash')?.id ?? wallets[0].id;
  const ewallet = wallets.find((w) => w.wallet_type === 'ewallet')?.id ?? wallets[0].id;

  const cats = db
    .prepare(`SELECT id, name FROM categories WHERE user_id = ? AND type = 'expense'`)
    .all(userId) as Array<{ id: number; name: string }>;
  const catMap = new Map<string, number>();
  for (const c of cats) catMap.set(c.name, c.id);

  const insertTpl = db.prepare(
    `INSERT INTO transaction_templates (user_id, title, wallet_id, category_id, type, amount, note) VALUES (?, ?, ?, ?, 'expense', ?, ?)`
  );

  const foodCat = catMap.get('Ăn uống');
  const moveCat = catMap.get('Di chuyển');
  if (foodCat) {
    insertTpl.run(userId, 'Cà phê sáng', cashWallet, foodCat, 25000, 'Cà phê sáng');
    insertTpl.run(userId, 'Cơm trưa văn phòng', cashWallet, foodCat, 40000, 'Cơm trưa');
  }
  if (moveCat) {
    insertTpl.run(userId, 'Đổ xăng xe máy', ewallet, moveCat, 50000, 'Đổ xăng định kỳ');
  }
}

function ensureDemoTemplatesAndTransfers(): void {
  const demoUser = db
    .prepare(`SELECT id FROM users WHERE email = ?`)
    .get('demo@taichinh.vn') as { id: number } | undefined;
  if (!demoUser) return;

  seedDefaultTemplatesForUser(demoUser.id);

  const transferCount = (
    db.prepare(`SELECT COUNT(*) as cnt FROM wallet_transfers WHERE user_id = ?`).get(demoUser.id) as { cnt: number }
  ).cnt;
  if (transferCount === 0) {
    const wallets = db
      .prepare(`SELECT id, wallet_type FROM wallets WHERE user_id = ? ORDER BY id ASC`)
      .all(demoUser.id) as Array<{ id: number; wallet_type: string }>;
    const bank = wallets.find((w) => w.wallet_type === 'bank');
    const cash = wallets.find((w) => w.wallet_type === 'cash');
    if (bank && cash && bank.id !== cash.id) {
      db.prepare(
        `INSERT INTO wallet_transfers (user_id, from_wallet_id, to_wallet_id, amount, transfer_date, note) VALUES (?, ?, ?, ?, ?, ?)`
      ).run(demoUser.id, bank.id, cash.id, 500000, formatDateOffsetVN(-1), 'Rút tiền mặt chi tiêu tuần từ ATM');
    }
  }

  // Ensure existing demo user's housing budget (if added or seeded) is marked fixed if present,
  // and seed one fixed housing budget if demo user has none yet
  db.exec(`
    UPDATE budgets
    SET budget_kind = 'fixed'
    WHERE category_id IN (SELECT id FROM categories WHERE name IN ('Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích'))
      AND budget_kind = 'variable'
  `);

  const hasFixed = db
    .prepare(`SELECT 1 FROM budgets WHERE user_id = ? AND budget_kind = 'fixed' LIMIT 1`)
    .get(demoUser.id);
  const budgetCnt = (
    db.prepare(`SELECT COUNT(*) as cnt FROM budgets WHERE user_id = ?`).get(demoUser.id) as { cnt: number }
  ).cnt;
  if (!hasFixed && budgetCnt < 6) {
    const housingCat = db
      .prepare(`SELECT id FROM categories WHERE user_id = ? AND name = 'Nhà ở & Sinh hoạt' LIMIT 1`)
      .get(demoUser.id) as { id: number } | undefined;
    if (housingCat) {
      const range = getPaydayRangeVN(1);
      const overlap = db
        .prepare(`SELECT 1 FROM budgets WHERE user_id = ? AND category_id = ? AND NOT (end_date < ? OR start_date > ?) LIMIT 1`)
        .get(demoUser.id, housingCat.id, range.startDate, range.endDate);
      if (!overlap) {
        db.prepare(
          `INSERT INTO budgets (user_id, category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind)
           VALUES (?, ?, 1500000, ?, ?, 95, 'fixed')`
        ).run(demoUser.id, housingCat.id, range.startDate, range.endDate);
      }
    }
  }
}

function seedDemoPortfolioForUser(userId: number): void {
  const cats = db
    .prepare(`SELECT id, name, type FROM categories WHERE user_id = ?`)
    .all(userId) as Array<{ id: number; name: string; type: string }>;
  const catMap = new Map<string, number>();
  for (const c of cats) {
    catMap.set(c.name, c.id);
  }

  // Create 3 wallets with realistic positive balances tailored to 4.5M VND monthly salary
  const insertWallet = db.prepare(
    `INSERT INTO wallets (user_id, name, wallet_type, initial_balance, current_balance, description) VALUES (?, ?, ?, ?, ?, ?)`
  );
  const wCash = Number(
    insertWallet.run(userId, 'Ví tiền mặt', 'cash', 2500000, 2500000, 'Chi tiêu ăn uống và đi lại hàng ngày').lastInsertRowid
  );
  const wBank = Number(
    insertWallet.run(userId, 'Tài khoản Vietcombank', 'bank', 3200000, 3200000, 'Tài khoản nhận lương 4,5 triệu và thanh toán hóa đơn').lastInsertRowid
  );
  const wEwallet = Number(
    insertWallet.run(userId, 'Ví MoMo', 'ewallet', 2000000, 2000000, 'Thanh toán dịch vụ và mua sắm online').lastInsertRowid
  );

  const todayStr = getTodayVN();
  const [y, m, curDay] = todayStr.split('-').map(Number);
  const firstOfMonth = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 10);
  const lastOfMonth = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const prevDate = (day: number) => new Date(Date.UTC(y, m - 2, day)).toISOString().slice(0, 10);
  const clampDay = (day: number) => {
    const safeDay = Math.min(Math.max(1, day), curDay);
    return new Date(Date.UTC(y, m - 1, safeDay)).toISOString().slice(0, 10);
  };

  const sampleTransactions: Array<{
    walletId: number;
    catName: string;
    type: 'income' | 'expense';
    amount: number;
    date: string;
    note: string;
  }> = [
    // Previous month transactions (salary 4.5M/month, total expense 3.57M -> all wallets remain positive)
    { walletId: wBank, catName: 'Lương tháng', type: 'income', amount: 4500000, date: prevDate(5), note: 'Lương tháng trước' },
    { walletId: wBank, catName: 'Nhà ở & Sinh hoạt', type: 'expense', amount: 1500000, date: prevDate(6), note: 'Tiền thuê phòng tháng trước' },
    { walletId: wCash, catName: 'Ăn uống', type: 'expense', amount: 850000, date: prevDate(15), note: 'Chi phí ăn uống tháng trước' },
    { walletId: wEwallet, catName: 'Di chuyển', type: 'expense', amount: 320000, date: prevDate(18), note: 'Xăng xe và gửi xe tháng trước' },
    { walletId: wBank, catName: 'Hóa đơn & Tiện ích', type: 'expense', amount: 420000, date: prevDate(20), note: 'Điện nước và Internet tháng trước' },
    { walletId: wEwallet, catName: 'Mua sắm', type: 'expense', amount: 480000, date: prevDate(24), note: 'Mua đồ dùng cá nhân' },

    // Current month transactions (salary 4.5M + 500k allowance, expenses 3.89M -> all wallets strictly positive)
    { walletId: wBank, catName: 'Lương tháng', type: 'income', amount: 4500000, date: clampDay(1), note: 'Nhận lương tháng hiện tại' },
    { walletId: wBank, catName: 'Thưởng & Phụ cấp', type: 'income', amount: 500000, date: clampDay(2), note: 'Phụ cấp chuyên cần & ăn trưa' },
    { walletId: wBank, catName: 'Nhà ở & Sinh hoạt', type: 'expense', amount: 1500000, date: clampDay(2), note: 'Thanh toán tiền thuê phòng tháng này' },
    { walletId: wBank, catName: 'Hóa đơn & Tiện ích', type: 'expense', amount: 450000, date: clampDay(3), note: 'Tiền điện, nước và Internet' },
    { walletId: wCash, catName: 'Ăn uống', type: 'expense', amount: 380000, date: clampDay(Math.min(4, curDay)), note: 'Đi siêu thị thực phẩm tuần 1' },
    { walletId: wEwallet, catName: 'Di chuyển', type: 'expense', amount: 220000, date: clampDay(Math.min(5, curDay)), note: 'Đổ xăng và phí gửi xe tháng' },
    { walletId: wCash, catName: 'Ăn uống', type: 'expense', amount: 420000, date: clampDay(Math.max(1, curDay - 2)), note: 'Ăn trưa & cà phê trong tuần' },
    { walletId: wEwallet, catName: 'Mua sắm', type: 'expense', amount: 450000, date: clampDay(Math.max(1, curDay - 1)), note: 'Mua áo sơ mi và vật dụng' },
    { walletId: wCash, catName: 'Ăn uống', type: 'expense', amount: 290000, date: todayStr, note: 'Ăn tối cùng bạn bè' },
    { walletId: wEwallet, catName: 'Giải trí & Du lịch', type: 'expense', amount: 180000, date: todayStr, note: 'Vé xem phim và sách mới' },
  ];

  const insertTx = db.prepare(
    `INSERT INTO transactions (user_id, wallet_id, category_id, type, amount, transaction_date, note) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const updateWalletBal = db.prepare(`UPDATE wallets SET current_balance = current_balance + ? WHERE id = ?`);

  for (const tx of sampleTransactions) {
    const catId = catMap.get(tx.catName);
    if (!catId) continue;
    insertTx.run(userId, tx.walletId, catId, tx.type, tx.amount, tx.date, tx.note);
    const delta = tx.type === 'income' ? tx.amount : -tx.amount;
    updateWalletBal.run(delta, tx.walletId);
  }

  // Budgets scaled to 4.5M/month income (4 variable + 1 fixed = 5 budgets, within 6 Free limit)
  const insertBudget = db.prepare(
    `INSERT INTO budgets (user_id, category_id, limit_amount, start_date, end_date, alert_threshold, budget_kind) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertBudget.run(userId, catMap.get('Nhà ở & Sinh hoạt')!, 1500000, firstOfMonth, lastOfMonth, 95, 'fixed');
  insertBudget.run(userId, catMap.get('Ăn uống')!, 1200000, firstOfMonth, lastOfMonth, 80, 'variable');
  insertBudget.run(userId, catMap.get('Mua sắm')!, 500000, firstOfMonth, lastOfMonth, 80, 'variable');
  insertBudget.run(userId, catMap.get('Di chuyển')!, 400000, firstOfMonth, lastOfMonth, 80, 'variable');
  insertBudget.run(userId, catMap.get('Giải trí & Du lịch')!, 350000, firstOfMonth, lastOfMonth, 80, 'variable');

  // Internal wallet transfer example (Rút tiền mặt từ ATM không làm sai tổng Thu/Chi)
  db.prepare(
    `INSERT INTO wallet_transfers (user_id, from_wallet_id, to_wallet_id, amount, transfer_date, note) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(userId, wBank, wCash, 500000, formatDateOffset(todayStr, -1), 'Rút tiền mặt chi tiêu tuần từ ATM');
  updateWalletBal.run(-500000, wBank);
  updateWalletBal.run(500000, wCash);

  seedDefaultTemplatesForUser(userId);

  // Savings Goals scaled to 4.5M/month
  const insertGoal = db.prepare(
    `INSERT INTO savings_goals (user_id, wallet_id, title, target_amount, current_amount, deadline, status) VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const g1 = Number(
    insertGoal.run(userId, wBank, 'Quỹ dự phòng khẩn cấp', 10000000, 4500000, formatDateOffset(todayStr, 120), 'in_progress').lastInsertRowid
  );
  insertGoal.run(userId, wBank, 'Nâng cấp Laptop làm việc', 12000000, 3000000, formatDateOffset(todayStr, 90), 'in_progress');
  db.prepare(`INSERT INTO savings_contributions (user_id, goal_id, wallet_id, amount, contribution_date, note) VALUES (?, ?, ?, ?, ?, ?)`).run(
    userId,
    g1,
    wBank,
    500000,
    todayStr,
    'Trích quỹ lương tháng'
  );

  // Loans & Debts scaled to 4.5M/month
  const insertLoan = db.prepare(
    `INSERT INTO loans_debts (user_id, wallet_id, type, person_name, total_amount, paid_amount, start_date, due_date, status, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const l1 = Number(
    insertLoan.run(
      userId,
      wBank,
      'lend',
      'Trần Quốc Bảo',
      1500000,
      500000,
      formatDateOffset(todayStr, -20),
      formatDateOffset(todayStr, 15),
      'partial',
      'Cho mượn đóng học phí'
    ).lastInsertRowid
  );
  db.prepare(`INSERT INTO loan_payments (loan_debt_id, wallet_id, amount, payment_date, note) VALUES (?, ?, ?, ?, ?)`).run(
    l1,
    wBank,
    500000,
    formatDateOffset(todayStr, -5),
    'Trả đợt 1 qua chuyển khoản'
  );
  insertLoan.run(
    userId,
    wBank,
    'borrow',
    'Lê Hoàng Nam',
    2000000,
    0,
    formatDateOffset(todayStr, -10),
    formatDateOffset(todayStr, 30),
    'unpaid',
    'Mượn tạm đóng tiền nhà'
  );

  // Enroll demo user in challenge
  const challenge1 = db.prepare(`SELECT id, duration_days FROM challenges LIMIT 1`).get() as { id: number; duration_days: number } | undefined;
  if (challenge1) {
    db.prepare(
      `INSERT INTO user_challenges (user_id, challenge_id, start_date, end_date, current_progress, status) VALUES (?, ?, ?, ?, ?, 'active')`
    ).run(userId, challenge1.id, formatDateOffset(todayStr, -3), formatDateOffset(todayStr, challenge1.duration_days - 3), 3);
  }
}

function seedDemoUserIfEmpty(): void {
  const userCount = (db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number }).cnt;
  if (userCount > 0) return;

  const passwordHash = hashPasswordSync('Demo@123');
  const demoUserRes = db
    .prepare(`INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)`)
    .run('Nguyễn Minh Anh', 'demo@taichinh.vn', passwordHash);
  const userId = Number(demoUserRes.lastInsertRowid);

  seedDefaultCategoriesForUser(userId);
  seedDemoPortfolioForUser(userId);
}

