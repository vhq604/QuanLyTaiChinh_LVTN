import { strToU8, zipSync } from 'fflate';

// Các hàm thuần (không phụ thuộc database) phục vụ xuất báo cáo CSV/XLSX.
// Tách riêng để có thể kiểm thử đơn vị và tái sử dụng.

export function maHoaXml(giaTri) {
  return String(giaTri ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Bảo vệ CSV khỏi lỗi CSV Injection khi mở bằng Excel.
export function maHoaOExcelCsv(giaTri) {
  const chuoiGoc = giaTri === null || giaTri === undefined ? '' : String(giaTri);
  const chuoiAnToan = /^[=+\-@\t\r]/.test(chuoiGoc) ? `'${chuoiGoc}` : chuoiGoc;
  return `"${chuoiAnToan.replace(/"/g, '""')}"`;
}

export function dinhDangNgayExcel(ngay) {
  const khop = String(ngay ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return khop ? `${khop[3]}/${khop[2]}/${khop[1]}` : '';
}

export function taoNoiDungExcel(dsDong) {
  const cot = ['A', 'B', 'C', 'D', 'E', 'F'];
  const tieuDe = ['Ngày giao dịch', 'Loại', 'Nguồn tiền', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú'];
  const serialNgay = (ngay) => {
    const khop = String(ngay ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!khop) return '';
    return (Date.UTC(Number(khop[1]), Number(khop[2]) - 1, Number(khop[3])) - Date.UTC(1899, 11, 30)) / 86400000;
  };
  const oChu = (diaChi, giaTri, style = '') =>
    `<c r="${diaChi}" t="inlineStr"${style}><is><t xml:space="preserve">${maHoaXml(giaTri)}</t></is></c>`;
  const oSo = (diaChi, giaTri, style = '') =>
    `<c r="${diaChi}"${style}><v>${Number(giaTri)}</v></c>`;
  const cacHang = [
    `<row r="1">${tieuDe.map((ten, i) => oChu(`${cot[i]}1`, ten, ' s="3"')).join('')}</row>`,
    ...dsDong.map((dong, i) => {
      const hang = i + 2;
      return `<row r="${hang}">${[
        oSo(`A${hang}`, serialNgay(dong.ngay_giao_dich), ' s="1"'),
        oChu(`B${hang}`, dong.loai_giao_dich === 'income' ? 'Thu nhập' : 'Chi tiêu'),
        oChu(`C${hang}`, dong.ten_vi),
        oChu(`D${hang}`, dong.ten_danh_muc),
        oSo(`E${hang}`, dong.so_tien, ' s="2"'),
        oChu(`F${hang}`, dong.ghi_chu ?? ''),
      ].join('')}</row>`;
    }),
  ].join('');
  const tep = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Giao dịch" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/><col min="3" max="4" width="24" customWidth="1"/><col min="5" max="5" width="20" customWidth="1"/><col min="6" max="6" width="48" customWidth="1"/></cols><sheetData>${cacHang}</sheetData><autoFilter ref="A1:F${dsDong.length + 1}"/></worksheet>`,
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(tep).map(([ten, noiDung]) => [ten, strToU8(noiDung)]))));
}
