import { truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { demSoNgayTrongKhoang, layNgayHomNayVN } from '../utils/tienIchNgay.js';

function phanTichNgayUTC(chuoiNgay) {
  const [nam, thang, ngay] = chuoiNgay.split('-').map(Number);
  return new Date(Date.UTC(nam, thang - 1, ngay));
}

function dinhDangNgayUTC(ngayObj) {
  return ngayObj.toISOString().slice(0, 10);
}

// Thuật toán 1: Dự báo khả năng vượt ngân sách cuối kỳ theo tốc độ chi tiêu trung bình ngày
// Công thức (Mục 2.3.1h trong luận văn):
//   Chi tiêu trung bình ngày = Tổng chi đã phát sinh / Số ngày đã trôi qua
//   Chi tiêu dự kiến cuối kỳ = Tổng chi đã phát sinh + (Chi tiêu trung bình ngày * Số ngày còn lại)
export async function tinhDuBaoNganSach(maNguoiDung, ngayHienTaiGhiDe = null) {
  const ngayHomNay = ngayHienTaiGhiDe || layNgayHomNayVN();

  const dsNganSach = await truyVan(
    `SELECT ns.id, ns.ma_danh_muc, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc,
            ns.han_muc, ns.ngay_bat_dau, ns.ngay_ket_thuc, ns.nguong_canh_bao,
            COALESCE(ns.tinh_chat, 'variable') AS tinh_chat
     FROM ngan_sach ns
     JOIN danh_muc dm ON dm.id = ns.ma_danh_muc
     WHERE ns.ma_nguoi_dung = ?
     ORDER BY ns.ngay_ket_thuc DESC, ns.id DESC`,
    [maNguoiDung]
  );

  if (dsNganSach.length === 0) return [];

  // Gom toàn bộ giao dịch chi tiêu trong khoảng ngày lớn nhất để tránh truy vấn N+1
  let ngayMin = dsNganSach[0].ngay_bat_dau;
  let ngayMax = dsNganSach[0].ngay_ket_thuc;
  for (const ns of dsNganSach) {
    if (ns.ngay_bat_dau < ngayMin) ngayMin = ns.ngay_bat_dau;
    if (ns.ngay_ket_thuc > ngayMax) ngayMax = ns.ngay_ket_thuc;
  }

  const dsChiTieu = await truyVan(
    `SELECT ma_danh_muc, ngay_giao_dich, so_tien
     FROM giao_dich
     WHERE ma_nguoi_dung = ? AND loai_giao_dich = 'expense'
       AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
    [maNguoiDung, ngayMin, ngayMax]
  );

  return dsNganSach.map((ns) => {
    let daChi = 0;
    for (const gd of dsChiTieu) {
      if (
        gd.ma_danh_muc === ns.ma_danh_muc &&
        gd.ngay_giao_dich >= ns.ngay_bat_dau &&
        gd.ngay_giao_dich <= ns.ngay_ket_thuc
      ) {
        daChi += Number(gd.so_tien);
      }
    }

    const tongSoNgay = Math.max(1, demSoNgayTrongKhoang(ns.ngay_bat_dau, ns.ngay_ket_thuc));
    let soNgayDaQua = 0;
    if (ngayHomNay >= ns.ngay_bat_dau) {
      const mocCuoi = ngayHomNay < ns.ngay_ket_thuc ? ngayHomNay : ns.ngay_ket_thuc;
      soNgayDaQua = demSoNgayTrongKhoang(ns.ngay_bat_dau, mocCuoi);
    }
    const soNgayConLai = Math.max(0, tongSoNgay - soNgayDaQua);
    const conLai = ns.han_muc - daChi;
    const phanTramSuDung = ns.han_muc > 0 ? Number(((daChi / ns.han_muc) * 100).toFixed(1)) : 0;

    // Chi phí cố định (tiền nhà, điện nước...) thường trả 1 lần nên không dự báo tuyến tính theo ngày
    if (ns.tinh_chat === 'fixed') {
      let trangThai = 'safe';
      let nhanTrangThai = 'Chi cố định trong hạn mức';
      if (daChi > ns.han_muc) {
        trangThai = 'exceeded';
        nhanTrangThai = 'Đã vượt hạn mức cố định';
      } else if (phanTramSuDung >= ns.nguong_canh_bao && daChi < ns.han_muc) {
        trangThai = 'warning';
        nhanTrangThai = 'Đã chi gần chạm hạn mức cố định';
      } else if (daChi === ns.han_muc) {
        trangThai = 'safe';
        nhanTrangThai = 'Đã hoàn tất chi cố định đúng hạn mức';
      }

      return {
        ...ns,
        da_chi: daChi,
        con_lai: conLai,
        phan_tram_su_dung: phanTramSuDung,
        tong_so_ngay: tongSoNgay,
        so_ngay_da_qua: soNgayDaQua,
        so_ngay_con_lai: soNgayConLai,
        trung_binh_ngay: 0,
        du_kien_cuoi_ky: daChi,
        khuyen_nghi_moi_ngay: 0,
        trang_thai_du_bao: trangThai,
        nhan_du_bao: nhanTrangThai,
      };
    }

    // Xử lý ngoại lệ chia cho 0 khi kỳ ngân sách mới bắt đầu hoặc chưa phát sinh chi tiêu
    if (soNgayDaQua === 0 || (soNgayDaQua <= 1 && daChi === 0)) {
      return {
        ...ns,
        da_chi: daChi,
        con_lai: conLai,
        phan_tram_su_dung: phanTramSuDung,
        tong_so_ngay: tongSoNgay,
        so_ngay_da_qua: soNgayDaQua,
        so_ngay_con_lai: soNgayConLai,
        trung_binh_ngay: 0,
        du_kien_cuoi_ky: daChi,
        khuyen_nghi_moi_ngay: soNgayConLai > 0 ? Math.max(0, conLai / soNgayConLai) : 0,
        trang_thai_du_bao: 'insufficient_data',
        nhan_du_bao: 'Chưa đủ dữ liệu để dự báo',
      };
    }

    const trungBinhNgay = daChi / soNgayDaQua;
    const duKienCuoiKy = daChi + trungBinhNgay * soNgayConLai;
    const khuyenNghiMoiNgay = soNgayConLai > 0 ? Math.max(0, conLai / soNgayConLai) : 0;

    let trangThai = 'safe';
    let nhanTrangThai = 'Trong tầm kiểm soát';

    if (daChi > ns.han_muc) {
      trangThai = 'exceeded';
      nhanTrangThai = 'Đã vượt hạn mức';
    } else if (duKienCuoiKy > ns.han_muc) {
      trangThai = 'forecast_exceed';
      nhanTrangThai = 'Nguy cơ vượt ngân sách';
    } else if (phanTramSuDung >= ns.nguong_canh_bao) {
      trangThai = 'warning';
      nhanTrangThai = 'Sắp chạm ngưỡng cảnh báo';
    }

    return {
      ...ns,
      da_chi: daChi,
      con_lai: conLai,
      phan_tram_su_dung: phanTramSuDung,
      tong_so_ngay: tongSoNgay,
      so_ngay_da_qua: soNgayDaQua,
      so_ngay_con_lai: soNgayConLai,
      trung_binh_ngay: Math.round(trungBinhNgay),
      du_kien_cuoi_ky: Math.round(duKienCuoiKy),
      khuyen_nghi_moi_ngay: Math.round(khuyenNghiMoiNgay),
      trang_thai_du_bao: trangThai,
      nhan_du_bao: nhanTrangThai,
    };
  });
}

// Thuật toán 2: Tổng hợp thống kê thu chi, tài sản ròng và phân tích xu hướng theo danh mục
export async function tinhThongKeVaXuHuong(maNguoiDung, ngayBatDau, ngayKetThuc, maVi = null) {
  const dieuKienVi = maVi ? ' AND ma_vi = ?' : '';
  const thamSoKyNay = [maNguoiDung, ngayBatDau, ngayKetThuc];
  if (maVi) thamSoKyNay.push(maVi);

  const dongTongHop = await truyVan(
    `SELECT
       COALESCE(SUM(CASE WHEN loai_giao_dich = 'income' THEN so_tien ELSE 0 END), 0) AS tong_thu,
       COALESCE(SUM(CASE WHEN loai_giao_dich = 'expense' THEN so_tien ELSE 0 END), 0) AS tong_chi,
       COUNT(*) AS so_giao_dich
     FROM giao_dich
     WHERE ma_nguoi_dung = ? AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?${dieuKienVi}`,
    thamSoKyNay
  );
  const tongHop = dongTongHop[0];

  // Tính khoảng thời gian kỳ trước liền kề có cùng độ dài ngày để đối chiếu xu hướng
  const soNgayKy = Math.max(1, demSoNgayTrongKhoang(ngayBatDau, ngayKetThuc));
  const ngayCuoiKyTruocObj = phanTichNgayUTC(ngayBatDau);
  ngayCuoiKyTruocObj.setUTCDate(ngayCuoiKyTruocObj.getUTCDate() - 1);
  const ngayDauKyTruocObj = new Date(ngayCuoiKyTruocObj);
  ngayDauKyTruocObj.setUTCDate(ngayDauKyTruocObj.getUTCDate() - (soNgayKy - 1));
  const kyTruocBatDau = dinhDangNgayUTC(ngayDauKyTruocObj);
  const kyTruocKetThuc = dinhDangNgayUTC(ngayCuoiKyTruocObj);

  const thamSoKyTruoc = [maNguoiDung, kyTruocBatDau, kyTruocKetThuc];
  if (maVi) thamSoKyTruoc.push(maVi);

  const dongTongHopTruoc = await truyVan(
    `SELECT
       COALESCE(SUM(CASE WHEN loai_giao_dich = 'income' THEN so_tien ELSE 0 END), 0) AS tong_thu,
       COALESCE(SUM(CASE WHEN loai_giao_dich = 'expense' THEN so_tien ELSE 0 END), 0) AS tong_chi
     FROM giao_dich
     WHERE ma_nguoi_dung = ? AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?${dieuKienVi}`,
    thamSoKyTruoc
  );
  const tongHopTruoc = dongTongHopTruoc[0];

  // Cơ cấu chi tiêu theo danh mục ở kỳ hiện tại và kỳ trước
  const chiDanhMucKyNay = await truyVan(
    `SELECT dm.id AS ma_danh_muc, dm.ten_danh_muc, dm.mau_sac,
            COALESCE(SUM(gd.so_tien), 0) AS tong_tien
     FROM giao_dich gd
     JOIN danh_muc dm ON dm.id = gd.ma_danh_muc
     WHERE gd.ma_nguoi_dung = ? AND gd.loai_giao_dich = 'expense'
       AND gd.ngay_giao_dich >= ? AND gd.ngay_giao_dich <= ?${maVi ? ' AND gd.ma_vi = ?' : ''}
     GROUP BY dm.id, dm.ten_danh_muc, dm.mau_sac
     ORDER BY tong_tien DESC`,
    thamSoKyNay
  );

  const chiDanhMucKyTruoc = await truyVan(
    `SELECT gd.ma_danh_muc, COALESCE(SUM(gd.so_tien), 0) AS tong_tien
     FROM giao_dich gd
     WHERE gd.ma_nguoi_dung = ? AND gd.loai_giao_dich = 'expense'
       AND gd.ngay_giao_dich >= ? AND gd.ngay_giao_dich <= ?${maVi ? ' AND gd.ma_vi = ?' : ''}
     GROUP BY gd.ma_danh_muc`,
    thamSoKyTruoc
  );

  const banDoKyTruoc = new Map(chiDanhMucKyTruoc.map((r) => [r.ma_danh_muc, Number(r.tong_tien)]));

  const coCauDanhMuc = chiDanhMucKyNay.map((dong) => {
    const tongNay = Number(dong.tong_tien);
    const tongTruoc = banDoKyTruoc.get(dong.ma_danh_muc) || 0;
    const chenhLech = tongNay - tongTruoc;
    const phanTramThayDoi =
      tongTruoc > 0 ? Number((((tongNay - tongTruoc) / tongTruoc) * 100).toFixed(1)) : tongNay > 0 ? 100 : 0;
    const tyTrong = tongHop.tong_chi > 0 ? Number(((tongNay / tongHop.tong_chi) * 100).toFixed(1)) : 0;

    return {
      ma_danh_muc: dong.ma_danh_muc,
      ten_danh_muc: dong.ten_danh_muc,
      mau_sac: dong.mau_sac,
      tong_tien: tongNay,
      tong_ky_truoc: tongTruoc,
      so_tien_thay_doi: chenhLech,
      phan_tram_thay_doi: phanTramThayDoi,
      ty_trong_phan_tram: tyTrong,
      xu_huong: chenhLech > 0 ? 'up' : chenhLech < 0 ? 'down' : 'stable',
    };
  });

  // Chuỗi thu chi từng ngày để vẽ biểu đồ cột nhóm và đường chi tiêu lũy kế
  const dongTheoNgay = await truyVan(
    `SELECT ngay_giao_dich AS ngay,
            COALESCE(SUM(CASE WHEN loai_giao_dich = 'income' THEN so_tien ELSE 0 END), 0) AS thu,
            COALESCE(SUM(CASE WHEN loai_giao_dich = 'expense' THEN so_tien ELSE 0 END), 0) AS chi
     FROM giao_dich
     WHERE ma_nguoi_dung = ? AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?${dieuKienVi}
     GROUP BY ngay_giao_dich
     ORDER BY ngay_giao_dich ASC`,
    thamSoKyNay
  );

  const banDoNgay = new Map(dongTheoNgay.map((d) => [d.ngay, { thu: Number(d.thu), chi: Number(d.chi) }]));
  const chuoiTheoNgay = [];
  let chiLuyKe = 0;
  const mocCuoi = phanTichNgayUTC(ngayKetThuc);
  if (soNgayKy <= 370) {
    const conTro = phanTichNgayUTC(ngayBatDau);
    while (conTro.getTime() <= mocCuoi.getTime()) {
      const ngayStr = dinhDangNgayUTC(conTro);
      const giaTri = banDoNgay.get(ngayStr) || { thu: 0, chi: 0 };
      chiLuyKe += giaTri.chi;
      chuoiTheoNgay.push({
        ngay: ngayStr,
        nhan: `${ngayStr.slice(8, 10)}/${ngayStr.slice(5, 7)}`,
        thu: giaTri.thu,
        chi: giaTri.chi,
        chi_luy_ke: chiLuyKe,
      });
      conTro.setUTCDate(conTro.getUTCDate() + 1);
    }
  } else {
    // Với kỳ dài hơn một năm, gom biểu đồ theo tháng để thể hiện trọn khoảng thời gian.
    const banDoThang = new Map();
    for (const dong of dongTheoNgay) {
      const thang = String(dong.ngay).slice(0, 7);
      const giaTri = banDoThang.get(thang) || { thu: 0, chi: 0 };
      giaTri.thu += Number(dong.thu);
      giaTri.chi += Number(dong.chi);
      banDoThang.set(thang, giaTri);
    }

    const conTro = phanTichNgayUTC(ngayBatDau);
    conTro.setUTCDate(1);
    while (conTro.getTime() <= mocCuoi.getTime()) {
      const thang = dinhDangNgayUTC(conTro).slice(0, 7);
      const giaTri = banDoThang.get(thang) || { thu: 0, chi: 0 };
      chiLuyKe += giaTri.chi;
      chuoiTheoNgay.push({
        ngay: `${thang}-01`,
        nhan: `${thang.slice(5, 7)}/${thang.slice(0, 4)}`,
        thu: giaTri.thu,
        chi: giaTri.chi,
        chi_luy_ke: chiLuyKe,
      });
      conTro.setUTCMonth(conTro.getUTCMonth() + 1);
    }
  }

  const phanTramBienDongChi =
    tongHopTruoc.tong_chi > 0
      ? Number((((tongHop.tong_chi - tongHopTruoc.tong_chi) / tongHopTruoc.tong_chi) * 100).toFixed(1))
      : tongHop.tong_chi > 0
      ? 100
      : 0;

  const chenhLech = Number(tongHop.tong_thu) - Number(tongHop.tong_chi);
  const tyLeTietKiem = tongHop.tong_thu > 0 ? Number(((chenhLech / tongHop.tong_thu) * 100).toFixed(1)) : 0;

  // Tính tài sản ròng = Tổng số dư nguồn tiền + mục tiêu tiết kiệm + cho vay chưa thu - đi vay chưa trả
  const tongViRow = await truyVan(`SELECT COALESCE(SUM(so_du_hien_tai), 0) AS tong FROM vi_tien WHERE ma_nguoi_dung = ?`, [
    maNguoiDung,
  ]);
  const tongTietKiemRow = await truyVan(
    `SELECT COALESCE(SUM(so_tien_hien_tai), 0) AS tong FROM muc_tieu_tiet_kiem WHERE ma_nguoi_dung = ? AND trang_thai != 'cancelled'`,
    [maNguoiDung]
  );
  const tongVayNoRow = await truyVan(
    `SELECT
       COALESCE(SUM(CASE WHEN loai_khoan = 'lend' THEN GREATEST(0, tong_tien - da_thanh_toan) ELSE 0 END), 0) AS phai_thu,
       COALESCE(SUM(CASE WHEN loai_khoan = 'borrow' THEN GREATEST(0, tong_tien - da_thanh_toan) ELSE 0 END), 0) AS phai_tra
     FROM khoan_vay_no WHERE ma_nguoi_dung = ?`,
    [maNguoiDung]
  );

  const tongSoDuVi = Number(tongViRow[0].tong);
  const tongMucTieuTietKiem = Number(tongTietKiemRow[0].tong);
  const tongPhaiThu = Number(tongVayNoRow[0].phai_thu);
  const tongPhaiTra = Number(tongVayNoRow[0].phai_tra);
  const taiSanRong = tongSoDuVi + tongMucTieuTietKiem + tongPhaiThu - tongPhaiTra;

  const duBaoNganSach = await tinhDuBaoNganSach(maNguoiDung);

  return {
    ky_thong_ke: {
      ngay_bat_dau: ngayBatDau,
      ngay_ket_thuc: ngayKetThuc,
      ky_truoc_bat_dau: kyTruocBatDau,
      ky_truoc_ket_thuc: kyTruocKetThuc,
      so_ngay: soNgayKy,
    },
    tong_hop: {
      tong_thu: Number(tongHop.tong_thu),
      tong_chi: Number(tongHop.tong_chi),
      chenh_lech: chenhLech,
      ty_le_tiet_kiem: tyLeTietKiem,
      so_giao_dich: Number(tongHop.so_giao_dich),
      tong_thu_ky_truoc: Number(tongHopTruoc.tong_thu),
      tong_chi_ky_truoc: Number(tongHopTruoc.tong_chi),
      phan_tram_thay_doi_chi: phanTramBienDongChi,
    },
    tai_san_rong: {
      tong_so_du_vi: tongSoDuVi,
      tong_tiet_kiem: tongMucTieuTietKiem,
      tong_cho_vay: tongPhaiThu,
      tong_di_vay: tongPhaiTra,
      tai_san_rong: taiSanRong,
    },
    co_cau_danh_muc: coCauDanhMuc,
    chuoi_theo_ngay: chuoiTheoNgay,
    du_bao_ngan_sach: duBaoNganSach,
  };
}

// Thuật toán 3: Gợi ý phân bổ ngân sách thông minh theo quy tắc 50/30/20 hoặc 6 chiếc lọ (JARS)
export function goiYPhanBoNganSach(thuNhapThang, phuongPhap) {
  if (phuongPhap === '50_30_20') {
    return [
      {
        ma_nhom: 'needs',
        ten_nhom: 'Nhu cầu thiết yếu (50%)',
        ty_le: 50,
        so_tien: Math.round(thuNhapThang * 0.5),
        mo_ta: 'Chi tiêu bắt buộc hàng tháng: nhà ở, hóa đơn điện nước, ăn uống thiết yếu, di chuyển, sức khỏe.',
        mau_sac: '#0F766E',
        vai_tro_phan_bo: 'expense',
        tinh_chat_mac_dinh: 'variable',
        danh_muc_goi_y: ['Ăn uống', 'Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích', 'Di chuyển', 'Sức khỏe'],
      },
      {
        ma_nhom: 'wants',
        ten_nhom: 'Mong muốn cá nhân (30%)',
        ty_le: 30,
        so_tien: Math.round(thuNhapThang * 0.3),
        mo_ta: 'Nâng cao chất lượng sống: mua sắm, giải trí, du lịch, cà phê gặp gỡ.',
        mau_sac: '#2563EB',
        vai_tro_phan_bo: 'expense',
        tinh_chat_mac_dinh: 'variable',
        danh_muc_goi_y: ['Mua sắm', 'Giải trí & Du lịch', 'Quà tặng & Cho đi'],
      },
      {
        ma_nhom: 'savings',
        ten_nhom: 'Tiết kiệm & Trả nợ (20%)',
        ty_le: 20,
        so_tien: Math.round(thuNhapThang * 0.2),
        mo_ta: 'Trích riêng sang Quỹ dự phòng khẩn cấp, mục tiêu tiết kiệm hoặc trả nợ (không tính là ngân sách tiêu dùng).',
        mau_sac: '#16A34A',
        vai_tro_phan_bo: 'savings',
        tinh_chat_mac_dinh: 'fixed',
        danh_muc_goi_y: [],
      },
    ];
  }

  return [
    {
      ma_nhom: 'nec',
      ten_nhom: 'Chi tiêu thiết yếu - NEC (55%)',
      ty_le: 55,
      so_tien: Math.round(thuNhapThang * 0.55),
      mo_ta: 'Đảm bảo sinh hoạt cơ bản: ăn uống, thuê nhà, hóa đơn điện nước, đi lại.',
      mau_sac: '#0F766E',
      vai_tro_phan_bo: 'expense',
      tinh_chat_mac_dinh: 'variable',
      danh_muc_goi_y: ['Ăn uống', 'Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích', 'Di chuyển'],
    },
    {
      ma_nhom: 'ltss',
      ten_nhom: 'Tiết kiệm dài hạn - LTSS (10%)',
      ty_le: 10,
      so_tien: Math.round(thuNhapThang * 0.1),
      mo_ta: 'Trích riêng vào Mục tiêu tiết kiệm lớn như mua xe, học tập hoặc quỹ dự phòng.',
      mau_sac: '#16A34A',
      vai_tro_phan_bo: 'savings',
      tinh_chat_mac_dinh: 'fixed',
      danh_muc_goi_y: [],
    },
    {
      ma_nhom: 'edu',
      ten_nhom: 'Quỹ giáo dục - EDU (10%)',
      ty_le: 10,
      so_tien: Math.round(thuNhapThang * 0.1),
      mo_ta: 'Đầu tư phát triển bản thân, khóa học chuyên môn, sách vở.',
      mau_sac: '#0284C7',
      vai_tro_phan_bo: 'expense',
      tinh_chat_mac_dinh: 'variable',
      danh_muc_goi_y: ['Giáo dục & Sách'],
    },
    {
      ma_nhom: 'play',
      ten_nhom: 'Quỹ hưởng thụ - PLAY (10%)',
      ty_le: 10,
      so_tien: Math.round(thuNhapThang * 0.1),
      mo_ta: 'Tự thưởng cho bản thân: giải trí, du lịch, mua sắm sở thích.',
      mau_sac: '#7C3AED',
      vai_tro_phan_bo: 'expense',
      tinh_chat_mac_dinh: 'variable',
      danh_muc_goi_y: ['Giải trí & Du lịch', 'Mua sắm'],
    },
    {
      ma_nhom: 'ffa',
      ten_nhom: 'Tự do tài chính - FFA (10%)',
      ty_le: 10,
      so_tien: Math.round(thuNhapThang * 0.1),
      mo_ta: 'Trích riêng tích lũy đầu tư sinh lời tạo nguồn thu nhập thụ động dài hạn.',
      mau_sac: '#D97706',
      vai_tro_phan_bo: 'savings',
      tinh_chat_mac_dinh: 'fixed',
      danh_muc_goi_y: [],
    },
    {
      ma_nhom: 'give',
      ten_nhom: 'Quỹ cho đi - GIVE (5%)',
      ty_le: 5,
      so_tien: Math.round(thuNhapThang * 0.05),
      mo_ta: 'Quà tặng gia đình, bạn bè, hỗ trợ cộng đồng và thiện nguyện.',
      mau_sac: '#E11D48',
      vai_tro_phan_bo: 'expense',
      tinh_chat_mac_dinh: 'variable',
      danh_muc_goi_y: ['Quà tặng & Cho đi'],
    },
  ];
}

// Thuật toán 4: Đồng bộ tiến độ các thử thách tiết kiệm đang tham gia và tự động cấp huy hiệu khi đạt
export async function dongBoThuThachNguoiDung(maNguoiDung) {
  const ngayHomNay = layNgayHomNayVN();
  const dsDangThamGia = await truyVan(
    `SELECT tg.id, tg.ngay_bat_dau, tg.ngay_ket_thuc, tg.tien_do_hien_tai, tg.trang_thai,
            tt.loai_quy_tac, tt.gia_tri_muc_tieu, tt.ma_huy_hieu, hh.ten_huy_hieu
     FROM tham_gia_thu_thach tg
     JOIN thu_thach tt ON tt.id = tg.ma_thu_thach
     LEFT JOIN huy_hieu hh ON hh.id = tt.ma_huy_hieu
     WHERE tg.ma_nguoi_dung = ? AND tg.trang_thai = 'active'`,
    [maNguoiDung]
  );

  const huyHieuMoiMo = [];

  for (const tg of dsDangThamGia) {
    let tienDo = Number(tg.tien_do_hien_tai);
    const mocCuoi = ngayHomNay < tg.ngay_ket_thuc ? ngayHomNay : tg.ngay_ket_thuc;

    if (tg.loai_quy_tac === 'transaction_streak') {
      const kq = await truyVan(
        `SELECT COUNT(DISTINCT ngay_giao_dich) AS so_ngay
         FROM giao_dich
         WHERE ma_nguoi_dung = ? AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
        [maNguoiDung, tg.ngay_bat_dau, mocCuoi]
      );
      tienDo = Number(kq[0].so_ngay);
    } else if (tg.loai_quy_tac === 'saving_amount') {
      const kq = await truyVan(
        `SELECT COALESCE(SUM(so_tien), 0) AS tong_tiet_kiem
         FROM dong_gop_tiet_kiem
         WHERE ma_nguoi_dung = ? AND ngay_dong_gop >= ? AND ngay_dong_gop <= ?`,
        [maNguoiDung, tg.ngay_bat_dau, mocCuoi]
      );
      tienDo = Number(kq[0].tong_tiet_kiem);
    } else if (tg.loai_quy_tac === 'no_spend_days') {
      const soNgayDaQua = demSoNgayTrongKhoang(tg.ngay_bat_dau, mocCuoi);
      const kq = await truyVan(
        `SELECT COUNT(DISTINCT ngay_giao_dich) AS so_ngay_chi
         FROM giao_dich
         WHERE ma_nguoi_dung = ? AND loai_giao_dich = 'expense'
           AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
        [maNguoiDung, tg.ngay_bat_dau, mocCuoi]
      );
      tienDo = Math.max(0, soNgayDaQua - Number(kq[0].so_ngay_chi));
    } else if (tg.loai_quy_tac === 'budget_compliance') {
      const duBao = await tinhDuBaoNganSach(maNguoiDung, mocCuoi);
      const coVuotHanMuc = duBao.some((b) => b.trang_thai_du_bao === 'exceeded');
      tienDo = coVuotHanMuc ? 0 : demSoNgayTrongKhoang(tg.ngay_bat_dau, mocCuoi);
    }

    if (tienDo >= tg.gia_tri_muc_tieu) {
      await truyVan(
        `UPDATE tham_gia_thu_thach SET tien_do_hien_tai = ?, trang_thai = 'completed' WHERE id = ?`,
        [tienDo, tg.id]
      );
      if (tg.ma_huy_hieu) {
        const kqHuyHieu = await truyVan(
          `INSERT IGNORE INTO huy_hieu_nguoi_dung (ma_nguoi_dung, ma_huy_hieu) VALUES (?, ?)`,
          [maNguoiDung, tg.ma_huy_hieu]
        );
        if (kqHuyHieu.affectedRows > 0 && tg.ten_huy_hieu) {
          huyHieuMoiMo.push({ ten_huy_hieu: tg.ten_huy_hieu });
        }
      }
    } else if (ngayHomNay > tg.ngay_ket_thuc) {
      await truyVan(
        `UPDATE tham_gia_thu_thach SET tien_do_hien_tai = ?, trang_thai = 'failed' WHERE id = ?`,
        [tienDo, tg.id]
      );
    } else {
      await truyVan(`UPDATE tham_gia_thu_thach SET tien_do_hien_tai = ? WHERE id = ?`, [tienDo, tg.id]);
    }
  }

  return huyHieuMoiMo;
}
