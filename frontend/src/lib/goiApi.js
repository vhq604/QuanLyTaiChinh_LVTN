// JWT được backend lưu trong cookie HttpOnly; biến RAM này chỉ dành cho tương thích API cũ.
let maXacThucTrongRam = null;

export function datMaXacThuc(token) {
  maXacThucTrongRam = token;
}

export function layMaXacThuc() {
  return maXacThucTrongRam;
}

export function docSoTienVND(giaTri) {
  const chuSo = String(giaTri ?? '').replace(/\D/g, '');
  return chuSo ? Number(chuSo) : 0;
}

export function dinhDangSoNhapVND(giaTri) {
  const soTien = docSoTienVND(giaTri);
  return soTien ? new Intl.NumberFormat('vi-VN').format(soTien) : '';
}

// Lớp lỗi API chứa mã HTTP và dữ liệu chi tiết từ Backend
export class LoiApi extends Error {
  constructor(thongBao, maTrangThai, duLieu = {}) {
    super(thongBao);
    this.maTrangThai = maTrangThai;
    this.duLieu = duLieu;
  }
}

// Hàm gọi REST API dùng chung cho toàn bộ Frontend
export async function goiApi(duongDan, tuyChon = {}) {
  const headers = new Headers(tuyChon.headers);
  if (tuyChon.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (maXacThucTrongRam) {
    headers.set('Authorization', `Bearer ${maXacThucTrongRam}`);
  }

  const phanHoi = await fetch(duongDan, { ...tuyChon, headers });
  const vanBan = await phanHoi.text();
  let duLieu = {};
  if (vanBan) {
    try {
      duLieu = JSON.parse(vanBan);
    } catch {
      duLieu = { error: vanBan };
    }
  }

  if (!phanHoi.ok) {
    const thongBao = typeof duLieu.error === 'string' ? duLieu.error : `Lỗi kết nối (${phanHoi.status})`;
    throw new LoiApi(thongBao, phanHoi.status, duLieu);
  }
  return duLieu;
}

// Kiểm tra xem lỗi có phải do tài khoản Free cần nâng cấp Pro hay không
export function laLoiYeuCauNangCap(loi) {
  return loi instanceof LoiApi && loi.maTrangThai === 403 && loi.duLieu?.upgrade_required === true;
}

// Tải file báo cáo CSV có đính kèm JWT Token
export async function taiBaoCaoCsv(duongDan, tenFileMacDinh) {
  const headers = new Headers();
  if (maXacThucTrongRam) {
    headers.set('Authorization', `Bearer ${maXacThucTrongRam}`);
  }
  const phanHoi = await fetch(duongDan, { headers });
  if (!phanHoi.ok) {
    let duLieu = {};
    const vanBan = await phanHoi.text();
    try {
      duLieu = JSON.parse(vanBan);
    } catch {
      duLieu = { error: vanBan };
    }
    const thongBao = typeof duLieu.error === 'string' ? duLieu.error : `Lỗi tải báo cáo (${phanHoi.status})`;
    throw new LoiApi(thongBao, phanHoi.status, duLieu);
  }

  const tep = await phanHoi.blob();
  const duongDanTam = URL.createObjectURL(tep);
  const theA = document.createElement('a');
  theA.href = duongDanTam;
  theA.download = tenFileMacDinh;
  document.body.appendChild(theA);
  theA.click();
  theA.remove();
  URL.revokeObjectURL(duongDanTam);
}

// Định dạng số tiền VNĐ (VD: 1.500.000 đ)
export function dinhDangTienVND(soTien) {
  const lamTron = Math.round(Number(soTien) || 0);
  return `${new Intl.NumberFormat('vi-VN').format(lamTron)} đ`;
}

// Định dạng số tiền rút gọn hiển thị trên trục biểu đồ (VD: 1.5 tr, 500k)
export function dinhDangTienRutGon(soTien) {
  const giaTriTuyetDoi = Math.abs(Number(soTien) || 0);
  const dau = soTien < 0 ? '-' : '';
  if (giaTriTuyetDoi >= 1_000_000_000) {
    return `${dau}${(giaTriTuyetDoi / 1_000_000_000).toFixed(1).replace('.0', '')} tỷ`;
  }
  if (giaTriTuyetDoi >= 1_000_000) {
    return `${dau}${(giaTriTuyetDoi / 1_000_000).toFixed(1).replace('.0', '')} tr`;
  }
  if (giaTriTuyetDoi >= 1_000) {
    return `${dau}${Math.round(giaTriTuyetDoi / 1_000)}k`;
  }
  return `${dau}${Math.round(giaTriTuyetDoi)}`;
}

// Định dạng ngày từ YYYY-MM-DD sang DD/MM/YYYY
export function dinhDangNgayVN(ngayIso) {
  if (!ngayIso) return '—';
  const cacPhan = String(ngayIso).slice(0, 10).split('-');
  if (cacPhan.length !== 3) return ngayIso;
  return `${cacPhan[2]}/${cacPhan[1]}/${cacPhan[0]}`;
}

// Lấy ngày đầu tháng và cuối tháng dương lịch hiện tại
export function layKhoangThangHienTai(ngay = new Date()) {
  const nam = ngay.getFullYear();
  const thang = ngay.getMonth();
  const batDau = new Date(nam, thang, 1);
  const ketThuc = new Date(nam, thang + 1, 0);
  const dinhDang = (d) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  return { ngay_bat_dau: dinhDang(batDau), ngay_ket_thuc: dinhDang(ketThuc) };
}

// Lấy khoảng từ hôm nay đến hôm nay hoặc 6 ngày trước (7 ngày gồm cả hai mốc).
export function layKhoangBayNgayGanNhat(ngay = new Date()) {
  const dinhDang = (d) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  const ketThuc = new Date(ngay.getFullYear(), ngay.getMonth(), ngay.getDate());
  const batDau = new Date(ketThuc);
  batDau.setDate(batDau.getDate() - 6);
  return { ngay_bat_dau: dinhDang(batDau), ngay_ket_thuc: dinhDang(ketThuc) };
}

// Lấy quý dương lịch hiện tại từ ngày đầu quý đến hôm nay.
export function layKhoangQuyHienTai(ngay = new Date()) {
  const thangBatDau = Math.floor(ngay.getMonth() / 3) * 3;
  const batDau = new Date(ngay.getFullYear(), thangBatDau, 1);
  const dinhDang = (d) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  return { ngay_bat_dau: dinhDang(batDau), ngay_ket_thuc: dinhDang(ngay) };
}

// Lấy khoảng ngày của kỳ lương dựa trên ngày chốt lương (1 - 28)
export function layKhoangKyLuong(ngayChotLuong = 1, ngay = new Date()) {
  const ngayAnToan = Math.min(28, Math.max(1, Math.round(ngayChotLuong || 1)));
  if (ngayAnToan === 1) return layKhoangThangHienTai(ngay);

  const nam = ngay.getFullYear();
  const thang = ngay.getMonth();
  const homNay = ngay.getDate();

  const dinhDang = (d) => {
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  if (homNay >= ngayAnToan) {
    return {
      ngay_bat_dau: dinhDang(new Date(nam, thang, ngayAnToan)),
      ngay_ket_thuc: dinhDang(new Date(nam, thang + 1, ngayAnToan - 1)),
    };
  }
  return {
    ngay_bat_dau: dinhDang(new Date(nam, thang - 1, ngayAnToan)),
    ngay_ket_thuc: dinhDang(new Date(nam, thang, ngayAnToan - 1)),
  };
}

// Lấy ngày hôm nay theo định dạng YYYY-MM-DD
export function layNgayHomNayISO() {
  const d = new Date();
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
