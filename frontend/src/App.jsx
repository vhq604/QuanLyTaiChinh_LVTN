import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Coins,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import {
  datMaXacThuc,
  docSoTienVND,
  dinhDangSoNhapVND,
  dinhDangTienVND,
  goiApi,
  layKhoangBayNgayGanNhat,
  layKhoangKyLuong,
  layNgayHomNayISO,
} from './lib/goiApi.js';
import { DangNhapDangKy } from './components/DangNhapDangKy.jsx';
import { TrangGioiThieu } from './components/TrangGioiThieu.jsx';
import { TongQuanTrangChu } from './components/TongQuanTrangChu.jsx';
import { QuanLyGiaoDich } from './components/QuanLyGiaoDich.jsx';
import { QuanLyViVaDanhMuc } from './components/QuanLyViVaDanhMuc.jsx';
import { QuanLyNganSach } from './components/QuanLyNganSach.jsx';
import { GoiYNganSachThongMinh } from './components/GoiYNganSachThongMinh.jsx';
import { TietKiemVaVayNo } from './components/TietKiemVaVayNo.jsx';
import { ThongKeVaXuHuong } from './components/ThongKeVaXuHuong.jsx';
import { TraCuuTiGia } from './components/TraCuuTiGia.jsx';
import { ThuThachVaHuyHieu } from './components/ThuThachVaHuyHieu.jsx';
import { CaiDatTaiKhoan } from './components/CaiDatTaiKhoan.jsx';
import { HuongDanSuDung } from './components/HuongDanSuDung.jsx';
import { NangCapGoiPro } from './components/NangCapGoiPro.jsx';
import { HopThoaiQuangCao } from './components/HopThoaiQuangCao.jsx';
import { QuanTriTaiKhoan } from './components/QuanTriTaiKhoan.jsx';

const MUC_DIEU_HUONG = [
  { id: 'tong-quan', nhan: 'Tổng quan', bieuTuong: LayoutDashboard },
  { id: 'giao-dich', nhan: 'Giao dịch', bieuTuong: ArrowLeftRight },
  { id: 'vi-va-danh-muc', nhan: 'Nguồn tiền & Danh mục', bieuTuong: WalletIcon },
  { id: 'ngan-sach', nhan: 'Ngân sách', bieuTuong: Target },
  { id: 'goi-y-thong-minh', nhan: 'Gợi ý thông minh', bieuTuong: Sparkles },
  { id: 'tiet-kiem-vay-no', nhan: 'Tiết kiệm & Vay nợ', bieuTuong: PiggyBank },
  { id: 'thong-ke-xu-huong', nhan: 'Thống kê & Xu hướng', bieuTuong: BarChart3 },
  { id: 'ti-gia', nhan: 'Tra cứu tỷ giá', bieuTuong: Coins },
  { id: 'thu-thach-huy-hieu', nhan: 'Thử thách & Huy hiệu', bieuTuong: Trophy },
  { id: 'huong-dan', nhan: 'Hướng dẫn sử dụng', bieuTuong: BookOpen },
  { id: 'cai-dat', nhan: 'Cài đặt', bieuTuong: Settings },
];

// Các mã trang hợp lệ có thể lưu vào URL để khôi phục khi lùi/tiến hoặc tải lại trang
const MA_TRANG_HOP_LE = new Set([...MUC_DIEU_HUONG.map((muc) => muc.id), 'nang-cap', 'quan-tri']);

// Đọc mã trang hiện tại từ URL (?trang=...)
function docTrangTuUrl() {
  if (typeof window === 'undefined') return 'tong-quan';
  const trang = new URLSearchParams(window.location.search).get('trang');
  return trang && MA_TRANG_HOP_LE.has(trang) ? trang : 'tong-quan';
}

// Đọc chế độ công khai (giới thiệu / đăng nhập / đăng ký) từ URL
function docCheDoCongKhaiTuUrl() {
  if (typeof window === 'undefined') return 'landing';
  const thamSo = new URLSearchParams(window.location.search);
  if (thamSo.get('auth') === 'reset') return 'reset';
  if (thamSo.get('auth') === 'forgot') return 'forgot';
  if (thamSo.get('auth_error')) return 'login';
  if (thamSo.get('auth') === 'register') return 'register';
  if (thamSo.get('auth') === 'login') return 'login';
  return 'landing';
}

// Tạo URL đồng bộ với trang đang mở (bỏ các tham số xác thực dùng một lần)
function taoUrlVoiTrang(maTrang) {
  const thamSo = new URLSearchParams(window.location.search);
  thamSo.delete('auth');
  thamSo.delete('auth_error');
  if (maTrang && maTrang !== 'tong-quan') thamSo.set('trang', maTrang);
  else thamSo.delete('trang');
  const chuoiThamSo = thamSo.toString();
  return `${window.location.pathname}${chuoiThamSo ? `?${chuoiThamSo}` : ''}`;
}

// Tạo URL đồng bộ với chế độ công khai đang hiển thị
function taoUrlVoiCheDoCongKhai(cheDoCongKhai) {
  const thamSo = new URLSearchParams(window.location.search);
  const tokenDatLai = thamSo.get('token');
  thamSo.delete('auth');
  thamSo.delete('auth_error');
  thamSo.delete('token');
  if (cheDoCongKhai !== 'landing') {
    thamSo.set('auth', cheDoCongKhai);
  }
  if (cheDoCongKhai === 'reset' && tokenDatLai) thamSo.set('token', tokenDatLai);
  const chuoiThamSo = thamSo.toString();
  return `${window.location.pathname}${chuoiThamSo ? `?${chuoiThamSo}` : ''}`;
}

// Component gốc điều phối toàn bộ giao diện ứng dụng
export default function UngDungChinh() {
  const tieuDiemTruocHopThoai = useRef(null);
  const [cheDoToi, setCheDoToi] = useState(() => {
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', cheDoToi);
    try {
      localStorage.setItem('theme', cheDoToi ? 'dark' : 'light');
    } catch {
      // Bỏ qua lỗi lưu trữ nếu trình duyệt hạn chế
    }
  }, [cheDoToi]);

  useEffect(() => {
    const selector = 'div.fixed.inset-0.z-50.flex.items-center.justify-center';
    const capNhatHopThoai = () => {
      const hopThoaiDangMo = [...document.querySelectorAll(selector)].find(
        (phanTu) => getComputedStyle(phanTu).display !== 'none'
      );

      document.querySelectorAll('button[title]').forEach((nut) => {
        if (!nut.hasAttribute('aria-label') && !nut.textContent.trim()) {
          nut.setAttribute('aria-label', nut.getAttribute('title'));
        }
      });

      if (!hopThoaiDangMo) {
        tieuDiemTruocHopThoai.current?.focus?.();
        tieuDiemTruocHopThoai.current = null;
        return;
      }

      if (!hopThoaiDangMo.hasAttribute('role')) {
        tieuDiemTruocHopThoai.current = document.activeElement;
        hopThoaiDangMo.setAttribute('role', 'dialog');
        hopThoaiDangMo.setAttribute('aria-modal', 'true');
        hopThoaiDangMo.setAttribute('tabindex', '-1');
        const tieuDe = hopThoaiDangMo.querySelector('h3, h2');
        if (tieuDe) {
          if (!tieuDe.id) tieuDe.id = `hop-thoai-${Date.now()}`;
          hopThoaiDangMo.setAttribute('aria-labelledby', tieuDe.id);
        }
        const nutDong = [...hopThoaiDangMo.querySelectorAll('button')].find((nut) =>
          nut.querySelector('svg.lucide-x')
        );
        if (nutDong && !nutDong.hasAttribute('aria-label')) nutDong.setAttribute('aria-label', 'Đóng hộp thoại');
        (nutDong || hopThoaiDangMo.querySelector('input, select, textarea, button') || hopThoaiDangMo).focus();
      }
    };

    function xuLyPhimHopThoai(suKien) {
      const hopThoai = [...document.querySelectorAll(selector)].find(
        (phanTu) => getComputedStyle(phanTu).display !== 'none'
      );
      if (!hopThoai) return;

      if (suKien.key === 'Escape') {
        suKien.preventDefault();
        const nutDong = [...hopThoai.querySelectorAll('button')].find((nut) => nut.querySelector('svg.lucide-x'));
        nutDong?.click();
        return;
      }
      if (suKien.key !== 'Tab') return;
      const cacNutCoTheFocus = [...hopThoai.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter((phanTu) => phanTu.getAttribute('aria-hidden') !== 'true');
      if (cacNutCoTheFocus.length === 0) {
        suKien.preventDefault();
        hopThoai.focus();
        return;
      }
      const dau = cacNutCoTheFocus[0];
      const cuoi = cacNutCoTheFocus[cacNutCoTheFocus.length - 1];
      if (suKien.shiftKey && document.activeElement === dau) {
        suKien.preventDefault();
        cuoi.focus();
      } else if (!suKien.shiftKey && document.activeElement === cuoi) {
        suKien.preventDefault();
        dau.focus();
      }
    }

    const observer = new MutationObserver(capNhatHopThoai);
    observer.observe(document.body, { childList: true, subtree: true });
    capNhatHopThoai();
    window.addEventListener('keydown', xuLyPhimHopThoai);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', xuLyPhimHopThoai);
    };
  }, []);

  const [nguoiDung, setNguoiDung] = useState(null);
  const [dangKhoiTaoPhien, setDangKhoiTaoPhien] = useState(true);
  const [cheDoCongKhai, setCheDoCongKhai] = useState(docCheDoCongKhaiTuUrl);
  const [tabHienTai, setTabHienTai] = useState(docTrangTuUrl);
  const [cacTrangDaMo, setCacTrangDaMo] = useState(() => new Set(['tong-quan', docTrangTuUrl()]));
  const [moMenuDienThoai, setMoMenuDienThoai] = useState(false);
  const [thuGonSidebar, setThuGonSidebar] = useState(false);
  const [daAnHuongDanMoi, setDaAnHuongDanMoi] = useState(false);

  const [dsVi, setDsVi] = useState([]);
  const [dsDanhMuc, setDsDanhMuc] = useState([]);
  const [xuHuong, setXuHuong] = useState(null);
  const [giaoDichGanDay, setGiaoDichGanDay] = useState([]);
  const [dsMau, setDsMau] = useState([]);
  const [dangTaiChinh, setDangTaiChinh] = useState(false);
  const [loiTaiDuLieuChinh, setLoiTaiDuLieuChinh] = useState(null);

  const [thongBaoNoi, setThongBaoNoi] = useState(null);
  const [moHopThoaiQuangCao, setMoHopThoaiQuangCao] = useState(false);
  const [chuDeHuongDan, setChuDeHuongDan] = useState('');

  function chuyenTrang(maTrang) {
    setTabHienTai(maTrang);
    setCacTrangDaMo((truoc) => (truoc.has(maTrang) ? truoc : new Set([...truoc, maTrang])));
    setMoMenuDienThoai(false);
    try {
      window.history.pushState({ trang: maTrang }, '', taoUrlVoiTrang(maTrang));
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế History API
    }
  }

  function doiCheDoCongKhai(cheDoMoi) {
    setCheDoCongKhai(cheDoMoi);
    try {
      window.history.pushState({ cheDoCongKhai: cheDoMoi }, '', taoUrlVoiCheDoCongKhai(cheDoMoi));
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế History API
    }
  }

  // Đồng bộ trạng thái điều hướng khi người dùng bấm nút Lùi/Tiến của trình duyệt
  useEffect(() => {
    function xuLyLuiTien() {
      setCheDoCongKhai(docCheDoCongKhaiTuUrl());
      const trang = docTrangTuUrl();
      setTabHienTai(trang);
      setCacTrangDaMo((truoc) => (truoc.has(trang) ? truoc : new Set([...truoc, trang])));
      setMoMenuDienThoai(false);
    }
    window.addEventListener('popstate', xuLyLuiTien);
    return () => window.removeEventListener('popstate', xuLyLuiTien);
  }, []);

  useEffect(() => {
    let conHoatDong = true;
    goiApi('/api/auth/me')
      .then((ketQua) => {
        if (conHoatDong) setNguoiDung(ketQua.nguoi_dung);
      })
      .catch(() => {
        datMaXacThuc(null);
      })
      .finally(() => {
        if (conHoatDong) setDangKhoiTaoPhien(false);
      });
    return () => {
      conHoatDong = false;
    };
  }, []);

  // Trạng thái hộp thoại Ghi nhanh giao dịch toàn cục
  const [moThemNhanh, setMoThemNhanh] = useState(false);
  const [loaiNhanh, setLoaiNhanh] = useState('expense');
  const [viNhanh, setViNhanh] = useState(0);
  const [danhMucNhanh, setDanhMucNhanh] = useState(0);
  const [soTienNhanh, setSoTienNhanh] = useState('');
  const [ngayNhanh, setNgayNhanh] = useState(layNgayHomNayISO());
  const [ghiChuNhanh, setGhiChuNhanh] = useState('');
  const [luuMauNhanh, setLuuMauNhanh] = useState(false);
  const [tenMauNhanh, setTenMauNhanh] = useState('');
  const [loiNhanh, setLoiNhanh] = useState(null);
  const [dangGuiNhanh, setDangGuiNhanh] = useState(false);

  const hienThongBao = useCallback((thongDiep, hanhDong = null) => {
    if (!thongDiep) return;
    const maThongBao = `${Date.now()}-${Math.random()}`;
    setThongBaoNoi({ ma: maThongBao, thongDiep, hanhDong });
    setTimeout(() => {
      setThongBaoNoi((truoc) => (truoc?.ma === maThongBao ? null : truoc));
    }, 4000);
  }, []);

  const taiLaiDuLieuChinh = useCallback(
    async (ngayLuongGhiDe) => {
      setDangTaiChinh(true);
      setLoiTaiDuLieuChinh(null);
      try {
        const kyLuong = nguoiDung?.quyen_han?.la_pro
          ? layKhoangKyLuong(ngayLuongGhiDe ?? nguoiDung?.ngay_chot_luong ?? 1)
          : layKhoangBayNgayGanNhat();
        const [kqVi, kqDm, kqXh, kqGd, kqMau] = await Promise.all([
          goiApi('/api/wallets'),
          goiApi('/api/categories'),
          goiApi(`/api/analytics/trends?startDate=${kyLuong.ngay_bat_dau}&endDate=${kyLuong.ngay_ket_thuc}`),
          goiApi('/api/transactions?page=1&limit=8'),
          goiApi('/api/transaction-templates'),
        ]);
        setDsVi(kqVi.ds_vi);
        setDsDanhMuc(kqDm.ds_danh_muc);
        setXuHuong(kqXh);
        setGiaoDichGanDay(kqGd.ds_giao_dich);
        setDsMau(kqMau.ds_mau);
      } catch (err) {
        setLoiTaiDuLieuChinh(
          err instanceof Error
            ? `Không thể tải dữ liệu tổng quan: ${err.message}`
            : 'Không thể tải dữ liệu tổng quan. Kiểm tra kết nối rồi thử lại.'
        );
      } finally {
        setDangTaiChinh(false);
      }
    },
    [nguoiDung?.ngay_chot_luong, nguoiDung?.quyen_han?.la_pro]
  );

  useEffect(() => {
    if (nguoiDung) {
      try {
        setDaAnHuongDanMoi(localStorage.getItem(`onboarding_dismissed_${nguoiDung.id}`) === 'true');
      } catch {
        setDaAnHuongDanMoi(false);
      }
      void taiLaiDuLieuChinh(nguoiDung.ngay_chot_luong);
    }
  }, [nguoiDung, taiLaiDuLieuChinh]);

  // Nếu URL trỏ tới trang quản trị nhưng người dùng không có quyền, đưa về trang Tổng quan
  useEffect(() => {
    if (nguoiDung && tabHienTai === 'quan-tri' && !nguoiDung.la_quan_tri) {
      setTabHienTai('tong-quan');
      setCacTrangDaMo((truoc) => (truoc.has('tong-quan') ? truoc : new Set([...truoc, 'tong-quan'])));
      try {
        window.history.replaceState({ trang: 'tong-quan' }, '', taoUrlVoiTrang('tong-quan'));
      } catch {
        // Bỏ qua nếu trình duyệt hạn chế History API
      }
    }
  }, [nguoiDung, tabHienTai]);

  function xuLyAnHuongDanMoi() {
    setDaAnHuongDanMoi(true);
    if (nguoiDung) {
      try {
        localStorage.setItem(`onboarding_dismissed_${nguoiDung.id}`, 'true');
      } catch {
        // Bỏ qua lỗi bộ nhớ
      }
    }
  }

  function xuLyKhoiPhucHuongDanMoi() {
    setDaAnHuongDanMoi(false);
    if (nguoiDung) {
      try {
        localStorage.removeItem(`onboarding_dismissed_${nguoiDung.id}`);
      } catch {
        // Bỏ qua lỗi bộ nhớ
      }
    }
    chuyenTrang('tong-quan');
  }

  function xuLyKhiDuLieuThayDoi(thongDiep, hanhDong = null) {
    void taiLaiDuLieuChinh();
    if (thongDiep) hienThongBao(thongDiep, hanhDong);
  }

  const xuLyCapNhatQuyenHan = useCallback((quyenMoi, thongDiep) => {
    setNguoiDung((truoc) => (truoc ? { ...truoc, quyen_han: quyenMoi } : truoc));
    if (thongDiep) hienThongBao(thongDiep);
  }, [hienThongBao]);

  function xuLyDangXuat() {
    void goiApi('/api/auth/logout', { method: 'POST' }).catch(() => {});
    datMaXacThuc(null);
    setNguoiDung(null);
    setDsVi([]);
    setDsDanhMuc([]);
    setXuHuong(null);
    setGiaoDichGanDay([]);
    setDsMau([]);
    setTabHienTai('tong-quan');
    setCacTrangDaMo(new Set(['tong-quan']));
    try {
      const thamSo = new URLSearchParams();
      if (cheDoCongKhai === 'login' || cheDoCongKhai === 'register') thamSo.set('auth', cheDoCongKhai);
      const chuoiThamSo = thamSo.toString();
      window.history.pushState({}, '', `${window.location.pathname}${chuoiThamSo ? `?${chuoiThamSo}` : ''}`);
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế History API
    }
  }

  // Sau khi đăng nhập thành công, dọn tham số xác thực dùng một lần và đồng bộ URL với trang đang mở
  function xuLyDangNhapThanhCong(taiKhoan) {
    setNguoiDung(taiKhoan);
    try {
      window.history.replaceState({ trang: tabHienTai }, '', taoUrlVoiTrang(tabHienTai));
    } catch {
      // Bỏ qua nếu trình duyệt hạn chế History API
    }
  }

  const moHopThoaiThemNhanh = useCallback(() => {
    setLoaiNhanh('expense');
    setViNhanh(dsVi[0]?.id ?? 0);
    const dmChiDau = dsDanhMuc.find((c) => c.loai_danh_muc === 'expense');
    setDanhMucNhanh(dmChiDau?.id ?? 0);
    setSoTienNhanh('');
    setNgayNhanh(layNgayHomNayISO());
    setGhiChuNhanh('');
    setLuuMauNhanh(false);
    setTenMauNhanh('');
    setLoiNhanh(null);
    setMoThemNhanh(true);
  }, [dsVi, dsDanhMuc]);

  useEffect(() => {
    function xuLyPhimTat(suKien) {
      const phanTu = suKien.target;
      const dangNhapLieu =
        phanTu instanceof HTMLElement &&
        (phanTu.matches('input, textarea, select') || phanTu.isContentEditable);
      if (dangNhapLieu || suKien.altKey || suKien.metaKey) return;

      if (suKien.key.toLowerCase() === 'n' || (suKien.ctrlKey && suKien.key.toLowerCase() === 'n')) {
        suKien.preventDefault();
        moHopThoaiThemNhanh();
      }
    }

    window.addEventListener('keydown', xuLyPhimTat);
    return () => window.removeEventListener('keydown', xuLyPhimTat);
  }, [moHopThoaiThemNhanh]);

  function apDungMauNhanh(mau) {
    setLoaiNhanh(mau.loai_giao_dich);
    setViNhanh(mau.ma_vi);
    setDanhMucNhanh(mau.ma_danh_muc);
    setSoTienNhanh(String(mau.so_tien));
    setGhiChuNhanh(mau.ghi_chu || mau.ten_mau);
    setLoiNhanh(null);
  }

  async function xuLyXoaMauNhanh(mau) {
    if (!window.confirm(`Xóa mẫu ghi nhanh “${mau.ten_mau}”? Mẫu này sẽ không còn trong danh sách dùng nhanh.`)) return;
    try {
      await goiApi(`/api/transaction-templates/${mau.id}`, { method: 'DELETE' });
      setDsMau((truoc) => truoc.filter((t) => t.id !== mau.id));
      hienThongBao(`Đã xóa mẫu “${mau.ten_mau}”.`, {
        nhan: 'Hoàn tác',
        xuLy: async () => {
          await goiApi('/api/transaction-templates', {
            method: 'POST',
            body: JSON.stringify({
              ten_mau: mau.ten_mau,
              ma_vi: mau.ma_vi,
              ma_danh_muc: mau.ma_danh_muc,
              loai_giao_dich: mau.loai_giao_dich,
              so_tien: mau.so_tien,
              ghi_chu: mau.ghi_chu,
            }),
          });
          await taiLaiDuLieuChinh();
          hienThongBao(`Đã khôi phục mẫu “${mau.ten_mau}”.`);
        },
      });
    } catch (err) {
      hienThongBao(err instanceof Error ? err.message : 'Không thể xóa mẫu ghi nhanh.');
    }
  }

  async function xuLyLuuNhanh(suKien) {
    suKien.preventDefault();
    setLoiNhanh(null);
    const soTienSo = docSoTienVND(soTienNhanh);
    if (!Number.isFinite(soTienSo) || soTienSo <= 0) {
      setLoiNhanh('Số tiền phải lớn hơn 0.');
      return;
    }
    if (luuMauNhanh && !tenMauNhanh.trim()) {
      setLoiNhanh('Vui lòng nhập tên gợi nhớ cho mẫu ghi nhanh.');
      return;
    }
    setDangGuiNhanh(true);
    try {
      const ketQua = await goiApi('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          ma_vi: viNhanh,
          ma_danh_muc: danhMucNhanh,
          loai_giao_dich: loaiNhanh,
          so_tien: soTienSo,
          ngay_giao_dich: ngayNhanh,
          ghi_chu: ghiChuNhanh,
        }),
      });
      if (luuMauNhanh && tenMauNhanh.trim()) {
        await goiApi('/api/transaction-templates', {
          method: 'POST',
          body: JSON.stringify({
            ten_mau: tenMauNhanh.trim(),
            ma_vi: viNhanh,
            ma_danh_muc: danhMucNhanh,
            loai_giao_dich: loaiNhanh,
            so_tien: soTienSo,
            ghi_chu: ghiChuNhanh,
          }),
        });
      }
      setMoThemNhanh(false);
      await taiLaiDuLieuChinh();
      if (ketQua.huy_hieu_moi_mo && ketQua.huy_hieu_moi_mo.length > 0) {
        hienThongBao(`Chúc mừng! Bạn đã mở khóa huy hiệu "${ketQua.huy_hieu_moi_mo[0].ten_huy_hieu}".`);
      } else {
        hienThongBao(luuMauNhanh ? 'Đã lưu giao dịch và tạo mẫu ghi nhanh.' : 'Đã ghi nhận giao dịch mới.');
      }
    } catch (err) {
      setLoiNhanh(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
    } finally {
      setDangGuiNhanh(false);
    }
  }

  if (dangKhoiTaoPhien) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3 text-sm">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700 dark:border-slate-700 dark:border-t-slate-200" />
          Đang khôi phục phiên đăng nhập...
        </div>
      </div>
    );
  }

  if (!nguoiDung) {
    if (cheDoCongKhai === 'landing') {
      return <TrangGioiThieu khiMoXacThuc={doiCheDoCongKhai} />;
    }
    return (
      <DangNhapDangKy
        khiThanhCong={xuLyDangNhapThanhCong}
        cheDoToi={cheDoToi}
        khiDoiCheDoToi={() => setCheDoToi((truoc) => !truoc)}
        cheDoBanDau={cheDoCongKhai}
        khiDoiCheDo={doiCheDoCongKhai}
        khiQuayLaiTrangChu={() => doiCheDoCongKhai('landing')}
      />
    );
  }

  const tieuDeTrang =
    tabHienTai === 'quan-tri'
      ? 'Quản trị tài khoản & gói'
      : tabHienTai === 'nang-cap'
      ? 'Gói dịch vụ & Nâng cấp Pro'
      : (MUC_DIEU_HUONG.find((n) => n.id === tabHienTai) || MUC_DIEU_HUONG[0]).nhan;
  const cacMucDieuHuong = nguoiDung.la_quan_tri
    ? [...MUC_DIEU_HUONG, { id: 'quan-tri', nhan: 'Quản trị tài khoản', bieuTuong: ShieldCheck }]
    : MUC_DIEU_HUONG;
  const danhMucLocNhanh = dsDanhMuc.filter((c) => c.loai_danh_muc === loaiNhanh);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Thanh điều hướng bên trái (Desktop) */}
      <aside className={`hidden lg:flex ${thuGonSidebar ? 'lg:w-16' : 'lg:w-64'} lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-[width] duration-300 ease-in-out overflow-hidden`}>
        <div className={`flex h-16 shrink-0 items-center border-b border-slate-200 dark:border-slate-800 ${thuGonSidebar ? 'justify-center px-2' : 'px-6'}`}>
          {thuGonSidebar ? (
            <WalletIcon className="h-5 w-5 text-slate-700 dark:text-slate-200" aria-label="Sổ Tài Chính Cá Nhân" />
          ) : (
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Sổ Tài Chính Cá Nhân
            </span>
          )}
        </div>

        <nav className={`flex-1 overflow-y-auto py-4 space-y-1 ${thuGonSidebar ? 'px-2' : 'px-3'}`}>
          {cacMucDieuHuong.map((muc) => {
            const BieuTuong = muc.bieuTuong;
            const dangChon = tabHienTai === muc.id;
            return (
              <button
                key={muc.id}
                type="button"
                onClick={() => chuyenTrang(muc.id)}
                title={thuGonSidebar ? muc.nhan : undefined}
                aria-label={muc.nhan}
                className={`w-full flex items-center ${thuGonSidebar ? 'justify-center px-2' : 'gap-3 px-3'} rounded-lg py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  dangChon
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <BieuTuong className="h-4 w-4 shrink-0" />
                {!thuGonSidebar && <span className="truncate">{muc.nhan}</span>}
              </button>
            );
          })}
        </nav>

        <div className={`border-t border-slate-200 dark:border-slate-800 ${thuGonSidebar ? 'p-2' : 'p-4'} space-y-3`}>
          {!thuGonSidebar && <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{nguoiDung.ho_ten}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{nguoiDung.email}</div>
          </div>}
          <button
            type="button"
            onClick={xuLyDangXuat}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className={`w-full inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 ${thuGonSidebar ? 'p-2' : 'gap-2 px-3'} py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors`}
          >
            <LogOut className="h-3.5 w-3.5" />
            {!thuGonSidebar && 'Đăng xuất'}
          </button>
        </div>
      </aside>

      {/* Menu trượt cho màn hình điện thoại */}
      {moMenuDienThoai && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 dark:bg-black/70" onClick={() => setMoMenuDienThoai(false)} />
          <div className="relative z-10 flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold text-slate-900 dark:text-white">Sổ Tài Chính Cá Nhân</span>
              <button
                type="button"
                onClick={() => setMoMenuDienThoai(false)}
                className="text-slate-500 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {cacMucDieuHuong.map((muc) => {
                const BieuTuong = muc.bieuTuong;
                const dangChon = tabHienTai === muc.id;
                return (
                  <button
                    key={muc.id}
                    type="button"
                    onClick={() => chuyenTrang(muc.id)}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      dangChon
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <BieuTuong className="h-4 w-4 shrink-0" />
                    <span>{muc.nhan}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{nguoiDung.ho_ten}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{nguoiDung.email}</div>
              </div>
              <button
                type="button"
                onClick={xuLyDangXuat}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Khu vực nội dung chính */}
      <div className={`flex-1 ${thuGonSidebar ? 'lg:pl-16' : 'lg:pl-64'} flex flex-col min-w-0 transition-[padding] duration-300 ease-in-out`}>
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setThuGonSidebar((truoc) => !truoc)}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              aria-label={thuGonSidebar ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
              title={thuGonSidebar ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            >
              {thuGonSidebar ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setMoMenuDienThoai(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 hidden sm:block whitespace-nowrap">
              Tài chính cá nhân /
            </div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{tieuDeTrang}</h1>
            {tabHienTai !== 'huong-dan' && (
              <button
                type="button"
                onClick={() => {
                  setChuDeHuongDan(tabHienTai);
                  chuyenTrang('huong-dan');
                }}
                aria-label={`Xem hướng dẫn: ${tieuDeTrang}`}
                title={`Xem hướng dẫn: ${tieuDeTrang}`}
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 shrink-0"
              >
                <BookOpen className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCheDoToi((truoc) => !truoc)}
              aria-label={cheDoToi ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={cheDoToi ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {cheDoToi ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => chuyenTrang('nang-cap')}
              aria-label={
                nguoiDung.quyen_han.la_pro
                  ? `${nguoiDung.quyen_han.ten_goi} - Quản lý gói`
                  : 'Gói dịch vụ & Nâng cấp Pro'
              }
              title={
                nguoiDung.quyen_han.la_pro
                  ? `${nguoiDung.quyen_han.ten_goi} (Quản lý gói)`
                  : 'Gói dịch vụ & Nâng cấp Pro'
              }
              className={`h-10 w-10 inline-flex items-center justify-center rounded-lg border transition-colors shrink-0 ${
                tabHienTai === 'nang-cap' || nguoiDung.quyen_han.la_pro
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-600 dark:hover:text-amber-400'
              }`}
            >
              <Crown className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={moHopThoaiThemNhanh}
              title="Ghi giao dịch nhanh (N hoặc Ctrl+N)"
              aria-label="Ghi giao dịch nhanh, phím tắt N hoặc Ctrl+N"
              className="h-10 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 text-xs sm:text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Ghi giao dịch
            </button>
          </div>
        </header>

        {thongBaoNoi && (
          <div role="status" aria-live="polite" className="mx-4 sm:mx-8 mt-4 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-4">
            <span>{thongBaoNoi.thongDiep}</span>
            <div className="flex items-center gap-3 shrink-0">
              {thongBaoNoi.hanhDong && (
                <button
                  type="button"
                  onClick={() => {
                    const hanhDong = thongBaoNoi.hanhDong;
                    setThongBaoNoi(null);
                    void hanhDong.xuLy();
                  }}
                  className="font-semibold underline underline-offset-2 hover:text-emerald-950 dark:hover:text-white"
                >
                  {thongBaoNoi.hanhDong.nhan}
                </button>
              )}
              <button
                type="button"
                onClick={() => setThongBaoNoi(null)}
                aria-label="Đóng thông báo"
                className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
        {loiTaiDuLieuChinh && (
          <div role="alert" className="mx-4 sm:mx-8 mt-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-4">
            <span>{loiTaiDuLieuChinh}</span>
            <button
              type="button"
              disabled={dangTaiChinh}
              onClick={() => void taiLaiDuLieuChinh()}
              className="font-semibold underline underline-offset-2 disabled:opacity-60"
            >
              {dangTaiChinh ? 'Đang thử lại…' : 'Thử lại'}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {cacTrangDaMo.has('tong-quan') && <section hidden={tabHienTai !== 'tong-quan'}>
            <TongQuanTrangChu
              dsVi={dsVi}
              xuHuong={xuHuong}
              giaoDichGanDay={giaoDichGanDay}
              dangTai={dangTaiChinh}
              ngayChotLuong={nguoiDung.ngay_chot_luong}
              hienHuongDanMoi={!daAnHuongDanMoi}
              khiAnHuongDanMoi={xuLyAnHuongDanMoi}
              khiMoThemNhanh={moHopThoaiThemNhanh}
              khiChuyenTrang={chuyenTrang}
            />
          </section>}
          {cacTrangDaMo.has('giao-dich') && <section hidden={tabHienTai !== 'giao-dich'}>
            <QuanLyGiaoDich
              dangHoatDong={tabHienTai === 'giao-dich'}
              dsVi={dsVi}
              dsDanhMuc={dsDanhMuc}
              dsMau={dsMau}
              quyenHan={nguoiDung.quyen_han}
              khiDuLieuThayDoi={xuLyKhiDuLieuThayDoi}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('vi-va-danh-muc') && <section hidden={tabHienTai !== 'vi-va-danh-muc'}>
            <QuanLyViVaDanhMuc
              dangHoatDong={tabHienTai === 'vi-va-danh-muc'}
              dsVi={dsVi}
              dsDanhMuc={dsDanhMuc}
              quyenHan={nguoiDung.quyen_han}
              khiDuLieuThayDoi={xuLyKhiDuLieuThayDoi}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('ngan-sach') && <section hidden={tabHienTai !== 'ngan-sach'}>
            <QuanLyNganSach
              dangHoatDong={tabHienTai === 'ngan-sach'}
              dsDanhMuc={dsDanhMuc}
              quyenHan={nguoiDung.quyen_han}
              ngayChotLuong={nguoiDung.ngay_chot_luong}
              khiDuLieuThayDoi={xuLyKhiDuLieuThayDoi}
              khiMoGoiYThongMinh={() => chuyenTrang('goi-y-thong-minh')}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('goi-y-thong-minh') && <section hidden={tabHienTai !== 'goi-y-thong-minh'}>
            <GoiYNganSachThongMinh
              dangHoatDong={tabHienTai === 'goi-y-thong-minh'}
              dsDanhMuc={dsDanhMuc}
              thuNhapMacDinh={xuHuong?.tong_hop?.tong_thu ?? 0}
              ngayChotLuong={nguoiDung.ngay_chot_luong}
              quyenHan={nguoiDung.quyen_han}
              khiApDungThanhCong={(thongDiep) => {
                xuLyKhiDuLieuThayDoi(thongDiep);
                chuyenTrang('ngan-sach');
              }}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('tiet-kiem-vay-no') && <section hidden={tabHienTai !== 'tiet-kiem-vay-no'}>
            <TietKiemVaVayNo dangHoatDong={tabHienTai === 'tiet-kiem-vay-no'} dsVi={dsVi} khiDuLieuThayDoi={xuLyKhiDuLieuThayDoi} />
          </section>}
          {cacTrangDaMo.has('thong-ke-xu-huong') && <section hidden={tabHienTai !== 'thong-ke-xu-huong'}>
            <ThongKeVaXuHuong
              dangHoatDong={tabHienTai === 'thong-ke-xu-huong'}
              dsVi={dsVi}
              ngayChotLuong={nguoiDung.ngay_chot_luong}
              quyenHan={nguoiDung.quyen_han}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('ti-gia') && <section hidden={tabHienTai !== 'ti-gia'}>
            <TraCuuTiGia dangHoatDong={tabHienTai === 'ti-gia'} />
          </section>}
          {cacTrangDaMo.has('thu-thach-huy-hieu') && <section hidden={tabHienTai !== 'thu-thach-huy-hieu'}><ThuThachVaHuyHieu dangHoatDong={tabHienTai === 'thu-thach-huy-hieu'} khiHienThongBao={hienThongBao} /></section>}
          {cacTrangDaMo.has('nang-cap') && <section hidden={tabHienTai !== 'nang-cap'}>
            <NangCapGoiPro
              dangHoatDong={tabHienTai === 'nang-cap'}
              quyenHan={nguoiDung.quyen_han}
              khiCapNhatQuyenHan={xuLyCapNhatQuyenHan}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
            />
          </section>}
          {cacTrangDaMo.has('huong-dan') && <section hidden={tabHienTai !== 'huong-dan'}>
            <HuongDanSuDung
              daCoViCoSoDu={dsVi.some((w) => w.so_du_hien_tai > 0) || dsVi.length > 1}
              daCoGiaoDich={giaoDichGanDay.length > 0}
              daCoNganSach={(xuHuong?.du_bao_ngan_sach?.length ?? 0) > 0}
              daAnHuongDanMoi={daAnHuongDanMoi}
              khiKhoiPhucHuongDanMoi={xuLyKhoiPhucHuongDanMoi}
              khiChuyenTrang={chuyenTrang}
              khiMoThemNhanh={moHopThoaiThemNhanh}
              chuDeHienTai={chuDeHuongDan}
            />
          </section>}
          {cacTrangDaMo.has('cai-dat') && <section hidden={tabHienTai !== 'cai-dat'}>
            <CaiDatTaiKhoan
              dangHoatDong={tabHienTai === 'cai-dat'}
              nguoiDung={nguoiDung}
              cheDoToi={cheDoToi}
              khiDoiCheDoToi={(toiMoi) => setCheDoToi(toiMoi)}
              khiMoNangCap={() => chuyenTrang('nang-cap')}
              khiMoQuangCao={() => setMoHopThoaiQuangCao(true)}
              khiCapNhatNguoiDung={(taiKhoanMoi, thongDiep) => {
                setNguoiDung(taiKhoanMoi);
                hienThongBao(thongDiep);
              }}
            />
          </section>}
          {nguoiDung.la_quan_tri && cacTrangDaMo.has('quan-tri') && <section hidden={tabHienTai !== 'quan-tri'}>
            <QuanTriTaiKhoan />
          </section>}

        </main>
      </div>

      <HopThoaiQuangCao
        dangMo={moHopThoaiQuangCao}
        khiDong={() => setMoHopThoaiQuangCao(false)}
        khiMoKhoaThanhCong={(quyenMoi, thongDiep) => {
          xuLyCapNhatQuyenHan(quyenMoi, thongDiep);
        }}
      />

      {/* Hộp thoại Ghi nhận giao dịch nhanh toàn cục */}
      {moThemNhanh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4" onClick={(e) => { if (e.target === e.currentTarget) setMoThemNhanh(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="hop-thoai-giao-dich-title" className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 id="hop-thoai-giao-dich-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">Ghi giao dịch nhanh</h3>
              <button
                type="button"
                onClick={() => setMoThemNhanh(false)}
                aria-label="Đóng hộp thoại ghi giao dịch"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {loiNhanh && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {loiNhanh}
              </div>
            )}

            <form onSubmit={xuLyLuuNhanh} className="space-y-4">
              {dsMau.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Mẫu ghi nhanh 1 chạm
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dsMau.slice(0, 6).map((mau) => (
                      <div
                        key={mau.id}
                        className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => apDungMauNhanh(mau)}
                          className="px-2.5 py-1 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-medium"
                        >
                          {mau.ten_mau} · <span className="font-mono-num">{dinhDangTienVND(mau.so_tien)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => xuLyXoaMauNhanh(mau)}
                          aria-label={`Xóa mẫu ${mau.ten_mau}`}
                          title="Xóa mẫu"
                          className="pr-1.5 pl-0.5 text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setLoaiNhanh('expense');
                    const c = dsDanhMuc.find((item) => item.loai_danh_muc === 'expense');
                    setDanhMucNhanh(c?.id ?? 0);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    loaiNhanh === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chi tiêu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoaiNhanh('income');
                    const c = dsDanhMuc.find((item) => item.loai_danh_muc === 'income');
                    setDanhMucNhanh(c?.id ?? 0);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    loaiNhanh === 'income'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Thu nhập
                </button>
              </div>

              <div>
                <label htmlFor="so-tien-giao-dich-nhanh" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền (VNĐ)</label>
                <input
                  id="so-tien-giao-dich-nhanh"
                  type="text"
                  inputMode="numeric"
                  required
                  value={soTienNhanh}
                  onChange={(e) => setSoTienNhanh(e.target.value)}
                  onFocus={() => setSoTienNhanh(String(docSoTienVND(soTienNhanh) || ''))}
                  onBlur={() => setSoTienNhanh(dinhDangSoNhapVND(soTienNhanh))}
                  placeholder="Ví dụ: 120000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nguồn tiền</label>
                  <select
                    required
                    value={viNhanh}
                    onChange={(e) => setViNhanh(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {dsVi.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Danh mục</label>
                  <select
                    required
                    value={danhMucNhanh}
                    onChange={(e) => setDanhMucNhanh(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {danhMucLocNhanh.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ten_danh_muc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày giao dịch</label>
                <input
                  type="date"
                  required
                  value={ngayNhanh}
                  onChange={(e) => setNgayNhanh(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={ghiChuNhanh}
                  onChange={(e) => setGhiChuNhanh(e.target.value)}
                  placeholder="Mô tả ngắn..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={luuMauNhanh}
                    onChange={(e) => setLuuMauNhanh(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Lưu thành mẫu ghi nhanh cho lần sau
                </label>
                {luuMauNhanh && (
                  <input
                    type="text"
                    required
                    value={tenMauNhanh}
                    onChange={(e) => setTenMauNhanh(e.target.value)}
                    placeholder="Tên mẫu (VD: Trà sữa chiều, Gửi xe...)"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoThemNhanh(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={dangGuiNhanh}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {dangGuiNhanh ? 'Đang lưu...' : 'Lưu giao dịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
