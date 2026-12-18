import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config/ketNoiCoSoDuLieu.js', () => ({
  truyVan: vi.fn(),
  thucThiTrongGiaoTac: vi.fn(),
}));

import { truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { tinhDuBaoNganSach } from './phanTichTaiChinh.js';

const nganSachCoBan = {
  id: 1,
  ma_danh_muc: 10,
  ten_danh_muc: 'Ăn uống',
  mau_danh_muc: '#EA580C',
  han_muc: 1000000,
  ngay_bat_dau: '2026-12-01',
  ngay_ket_thuc: '2026-12-31',
  nguong_canh_bao: 80,
  tinh_chat: 'variable',
};

function giaLapDuLieu({ nganSach = [nganSachCoBan], chiTieu = [] } = {}) {
  truyVan.mockImplementation(async (sql) => {
    if (sql.includes('FROM ngan_sach')) return nganSach;
    if (sql.includes('FROM giao_dich')) return chiTieu;
    return [];
  });
}

describe('dự báo ngân sách', () => {
  beforeEach(() => {
    truyVan.mockReset();
  });

  it('cảnh báo nguy cơ vượt hạn mức theo tốc độ chi tiêu', () => {
    giaLapDuLieu({
      chiTieu: [{ ma_danh_muc: 10, ngay_giao_dich: '2026-12-05', so_tien: 400000 }],
    });

    return tinhDuBaoNganSach(1, '2026-12-10').then(([ketQua]) => {
      expect(ketQua.da_chi).toBe(400000);
      expect(ketQua.so_ngay_da_qua).toBe(10);
      expect(ketQua.so_ngay_con_lai).toBe(21);
      // 400.000 + (40.000 * 21) = 1.240.000 > 1.000.000
      expect(ketQua.du_kien_cuoi_ky).toBeCloseTo(1240000, 0);
      expect(ketQua.trang_thai_du_bao).toBe('forecast_exceed');
    });
  });

  it('đánh dấu đã vượt hạn mức khi tổng chi lớn hơn hạn mức', () => {
    giaLapDuLieu({
      chiTieu: [{ ma_danh_muc: 10, ngay_giao_dich: '2026-12-02', so_tien: 1200000 }],
    });

    return tinhDuBaoNganSach(1, '2026-12-10').then(([ketQua]) => {
      expect(ketQua.trang_thai_du_bao).toBe('exceeded');
      expect(ketQua.con_lai).toBe(-200000);
    });
  });

  it('không dự báo tuyến tính với chi phí cố định', () => {
    giaLapDuLieu({
      nganSach: [{ ...nganSachCoBan, tinh_chat: 'fixed' }],
      chiTieu: [{ ma_danh_muc: 10, ngay_giao_dich: '2026-12-02', so_tien: 900000 }],
    });

    return tinhDuBaoNganSach(1, '2026-12-10').then(([ketQua]) => {
      expect(ketQua.du_kien_cuoi_ky).toBe(900000);
      expect(ketQua.trung_binh_ngay).toBe(0);
      expect(ketQua.trang_thai_du_bao).toBe('warning');
    });
  });

  it('báo chưa đủ dữ liệu vào ngày đầu kỳ', () => {
    giaLapDuLieu({ chiTieu: [] });

    return tinhDuBaoNganSach(1, '2026-12-01').then(([ketQua]) => {
      expect(ketQua.trang_thai_du_bao).toBe('insufficient_data');
      expect(ketQua.du_kien_cuoi_ky).toBe(0);
    });
  });

  it('giữ trạng thái ổn định khi đã dùng trên 80% cuối kỳ nhưng tốc độ TB/ngày vẫn dưới định mức', () => {
    giaLapDuLieu({
      // Hạn mức 1.000.000 cho 31 ngày (~32.258/ngày). Ngày 28 chi 850.000 -> TB 30.357/ngày, dự kiến cuối kỳ ~941.071 <= 1.000.000
      chiTieu: [{ ma_danh_muc: 10, ngay_giao_dich: '2026-12-20', so_tien: 850000 }],
    });

    return tinhDuBaoNganSach(1, '2026-12-28').then(([ketQua]) => {
      expect(ketQua.phan_tram_su_dung).toBe(85);
      expect(ketQua.du_kien_cuoi_ky).toBeLessThanOrEqual(1000000);
      expect(ketQua.trang_thai_du_bao).toBe('safe');
    });
  });

  it('trả mảng rỗng khi người dùng chưa có ngân sách', () => {
    giaLapDuLieu({ nganSach: [] });
    return expect(tinhDuBaoNganSach(1, '2026-12-10')).resolves.toEqual([]);
  });
});
