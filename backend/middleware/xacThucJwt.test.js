import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { giaiMaJwt, laTaiKhoanQuanTri, taoMaJwt } from './xacThucJwt.js';

describe('JWT xác thực', () => {
  it('ký và giải mã token của người dùng', () => {
    const token = taoMaJwt(42, 'nguoi.dung@example.com');
    expect(typeof token).toBe('string');
    expect(giaiMaJwt(token)).toEqual({ sub: 42, email: 'nguoi.dung@example.com' });
  });

  it('từ chối token bị sửa nội dung', () => {
    const token = taoMaJwt(42, 'nguoi.dung@example.com');
    expect(giaiMaJwt(`${token}x`)).toBeNull();
  });

  it('từ chối token ký bằng khóa khác', () => {
    const tokenSai = jwt.sign({ sub: 42 }, 'khoa-cua-ke-tan-cong');
    expect(giaiMaJwt(tokenSai)).toBeNull();
  });

  it('từ chối token đã hết hạn', () => {
    const tokenHetHan = jwt.sign({ sub: 42 }, process.env.JWT_SECRET, { expiresIn: -1 });
    expect(giaiMaJwt(tokenHetHan)).toBeNull();
  });

  it('trả null với dữ liệu rỗng thay vì ném lỗi', () => {
    expect(giaiMaJwt('')).toBeNull();
    expect(giaiMaJwt(undefined)).toBeNull();
  });
});

describe('quyền quản trị', () => {
  it('chỉ tài khoản có vai_tro=admin mới là quản trị', () => {
    expect(laTaiKhoanQuanTri({ vai_tro: 'admin' })).toBe(true);
    expect(laTaiKhoanQuanTri({ vai_tro: 'user' })).toBe(false);
    expect(laTaiKhoanQuanTri(null)).toBe(false);
  });

  it('không cấp quyền dựa trên email', () => {
    // Trước đây admin@example.com trong ADMIN_EMAILS tự động thành admin.
    expect(laTaiKhoanQuanTri({ email: 'admin@example.com', vai_tro: 'user' })).toBe(false);
  });
});
