import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { dinhDangNgayExcel, maHoaOExcelCsv, maHoaXml, taoNoiDungExcel } from './xuatBaoCao.js';

describe('xuất báo cáo', () => {
  it('escape ký tự XML nguy hiểm', () => {
    const ketQua = maHoaXml('<script>alert("x")</script> & \'a\'');
    expect(ketQua).not.toContain('<script>');
    expect(ketQua).toContain('&lt;script&gt;');
    expect(ketQua).toContain('&amp;');
  });

  it('chặn CSV injection khi mở bằng Excel', () => {
    expect(maHoaOExcelCsv('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(maHoaOExcelCsv('+1')).toBe('"\'+1"');
    expect(maHoaOExcelCsv('bình thường')).toBe('"bình thường"');
    // Dấu ngoặc kép bên trong phải được nhân đôi theo chuẩn CSV.
    expect(maHoaOExcelCsv('nói "xin chào"')).toBe('"nói ""xin chào"""');
  });

  it('định dạng ngày cho Excel', () => {
    expect(dinhDangNgayExcel('2026-12-01')).toBe('01/12/2026');
    expect(dinhDangNgayExcel('không phải ngày')).toBe('');
  });

  it('tạo file XLSX hợp lệ và không chứa XML chưa escape', () => {
    const noiDung = taoNoiDungExcel([
      {
        ngay_giao_dich: '2026-12-01',
        loai_giao_dich: 'expense',
        ten_vi: 'Tiền mặt',
        ten_danh_muc: 'Ăn uống',
        so_tien: 50000,
        ghi_chu: '<img src=x onerror=alert(1)>',
      },
    ]);

    const cacTep = unzipSync(new Uint8Array(noiDung));
    const sheet = new TextDecoder('utf-8').decode(cacTep['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(sheet).not.toContain('<img src=x');
    expect(sheet).toContain('<v>50000</v>');
    expect(cacTep['xl/workbook.xml']).toBeTruthy();
  });
});
