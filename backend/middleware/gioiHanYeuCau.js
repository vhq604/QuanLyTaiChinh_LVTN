import { rateLimit } from 'express-rate-limit';

// Giới hạn số request theo IP để giảm brute-force mật khẩu và spam email.
// Lưu ý: bộ đếm mặc định nằm trong RAM của từng tiến trình/instance.
// Trên nền tảng serverless (Vercel), mỗi instance có bộ đếm riêng; khi cần
// giới hạn chính xác toàn cục phải thay bằng store dùng Redis/Upstash.
const tuyChonChung = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Trả JSON thống nhất với các lỗi API khác thay vì trang HTML mặc định.
  handler: (_req, res) => {
    res.status(429).json({ error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.' });
  },
};

// Các endpoint xác thực là mục tiêu chính của brute-force và email bombing.
export const gioiHanXacThuc = rateLimit({
  ...tuyChonChung,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  // Đăng nhập/đăng ký thành công không bị tính vào hạn mức.
  skipSuccessfulRequests: true,
});

// Chặn lạm dụng chung toàn bộ API; nới hơn nhiều so với nhóm xác thực.
export const gioiHanApi = rateLimit({
  ...tuyChonChung,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  skip: (req) => req.path === '/health',
});
