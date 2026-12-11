import { describe, expect, it } from 'vitest';
import {
  chuyenSangDatetimeMySQL,
  congTruNgayVN,
  demSoNgayTrongKhoang,
  docThoiGianMySQL,
  laNgayHopLe,
  layHanGoiLamMocGiaHan,
  layKhoangKyLuongVN,
  layNgayHomNayVN,
} from './tienIchNgay.js';

describe('tiện ích ngày theo múi giờ Việt Nam', () => {
  it('đổi sang ngày Việt Nam khi UTC còn ở ngày hôm trước', () => {
    // 17:00 UTC ngày 31/12 = 00:00 ngày 01/01 năm sau theo giờ Việt Nam.
    expect(layNgayHomNayVN(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01');
  });

  it('cộng trừ ngày qua ranh giới tháng/năm', () => {
    expect(congTruNgayVN(1, '2026-12-31')).toBe('2027-01-01');
    expect(congTruNgayVN(-1, '2026-03-01')).toBe('2026-02-28');
  });

  it('đếm số ngày bao gồm cả hai đầu', () => {
    expect(demSoNgayTrongKhoang('2026-12-01', '2026-12-31')).toBe(31);
    expect(demSoNgayTrongKhoang('2026-12-31', '2026-12-01')).toBe(0);
  });

  it('tính kỳ lương khi hôm nay đã qua ngày chốt', () => {
    expect(layKhoangKyLuongVN(5, '2026-12-10')).toEqual({
      ngay_bat_dau: '2026-12-05',
      ngay_ket_thuc: '2027-01-04',
    });
  });

  it('tính kỳ lương khi hôm nay chưa tới ngày chốt', () => {
    expect(layKhoangKyLuongVN(5, '2026-12-03')).toEqual({
      ngay_bat_dau: '2026-11-05',
      ngay_ket_thuc: '2026-12-04',
    });
  });

  it('giới hạn ngày chốt lương trong khoảng 1..28', () => {
    expect(layKhoangKyLuongVN(31, '2026-12-31')).toEqual(
      layKhoangKyLuongVN(28, '2026-12-31')
    );
  });

  it('chuyển Date sang DATETIME UTC của MySQL', () => {
    expect(chuyenSangDatetimeMySQL(new Date('2026-12-01T03:04:05Z'))).toBe('2026-12-01 03:04:05');
  });

  it('đọc DATETIME MySQL thành timestamp UTC', () => {
    expect(docThoiGianMySQL('2026-12-01 03:04:05')).toBe(Date.UTC(2026, 11, 1, 3, 4, 5));
    expect(docThoiGianMySQL(null)).toBe(0);
  });

  it('không dùng mốc hạn gói bất thường ở quá xa trong tương lai', () => {
    const hienTai = Date.UTC(2026, 11, 1);
    expect(layHanGoiLamMocGiaHan('2100-01-01 00:00:00', hienTai)).toBe(0);
    const conHan = '2027-01-01 00:00:00';
    expect(layHanGoiLamMocGiaHan(conHan, hienTai)).toBe(Date.UTC(2027, 0, 1));
  });

  it('chỉ chấp nhận chuỗi ngày đúng định dạng', () => {
    expect(laNgayHopLe('2026-12-01')).toBe(true);
    expect(laNgayHopLe('01/12/2026')).toBe(false);
    expect(laNgayHopLe(null)).toBe(false);
  });
});
