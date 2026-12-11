import { describe, expect, it } from 'vitest';
import {
  dinhDangNgayVN,
  dinhDangTienRutGon,
  dinhDangTienVND,
  docSoTienVND,
  layKhoangKyLuong,
  layKhoangThangHienTai,
} from './goiApi.js';

describe('định dạng tiền và ngày', () => {
  it('đọc số tiền người dùng nhập có dấu phân cách', () => {
    expect(docSoTienVND('120.000')).toBe(120000);
    expect(docSoTienVND('1.500.000 đ')).toBe(1500000);
    expect(docSoTienVND('')).toBe(0);
  });

  it('định dạng tiền VNĐ', () => {
    expect(dinhDangTienVND(1500000)).toBe('1.500.000 đ');
    expect(dinhDangTienVND(0)).toBe('0 đ');
  });

  it('rút gọn tiền cho trục biểu đồ', () => {
    expect(dinhDangTienRutGon(1500000)).toBe('1.5 tr');
    expect(dinhDangTienRutGon(500000)).toBe('500k');
    expect(dinhDangTienRutGon(2000000000)).toBe('2 tỷ');
    expect(dinhDangTienRutGon(-1500000)).toBe('-1.5 tr');
  });

  it('định dạng ngày Việt Nam', () => {
    expect(dinhDangNgayVN('2026-12-01')).toBe('01/12/2026');
    expect(dinhDangNgayVN(null)).toBe('—');
  });

  it('tính khoảng tháng hiện tại', () => {
    expect(layKhoangThangHienTai(new Date(2026, 11, 10))).toEqual({
      ngay_bat_dau: '2026-12-01',
      ngay_ket_thuc: '2026-12-31',
    });
  });

  it('tính kỳ lương theo ngày chốt lương', () => {
    expect(layKhoangKyLuong(5, new Date(2026, 11, 10))).toEqual({
      ngay_bat_dau: '2026-12-05',
      ngay_ket_thuc: '2027-01-04',
    });
  });
});
