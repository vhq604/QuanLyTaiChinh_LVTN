import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Circle,
  PiggyBank,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trophy,
  Wallet as WalletIcon,
} from 'lucide-react';

const CAC_BUOC_HUONG_DAN = [
  {
    soThuTu: '01',
    tieuDe: 'Thiết lập nguồn tiền và Danh mục thu chi',
    moTa: 'Khai báo các nguồn tiền hiện có (Nguồn tiền mặt, Tài khoản ngân hàng, Tài khoản thanh toán điện tử) kèm số dư ban đầu. Kiểm tra các danh mục mặc định hoặc tạo thêm danh mục phù hợp với thói quen chi tiêu cá nhân.',
    meoSuDung: 'Số dư từng nguồn tiền sẽ tự động tăng hoặc giảm mỗi khi bạn ghi nhận giao dịch thu nhập hoặc chi tiêu.',
    nhanNut: 'Mở Nguồn tiền & Danh mục',
    trangDich: 'vi-va-danh-muc',
    bieuTuong: WalletIcon,
  },
  {
    soThuTu: '02',
    tieuDe: 'Ghi nhận giao dịch thu nhập và chi tiêu hàng ngày',
    moTa: 'Sử dụng nút "Ghi giao dịch" ở góc trên bên phải ở bất kỳ màn hình nào, hoặc vào mục Giao dịch để ghi lại khoản thu/chi, chọn nguồn tiền, danh mục, ngày phát sinh và ghi chú. Bạn có thể lọc và tìm kiếm giao dịch theo thời gian.',
    meoSuDung: 'Khi xóa hoặc sửa số tiền giao dịch, hệ thống tự động hoàn trả và tính lại số dư nguồn tiền chính xác.',
    nhanNut: 'Đi tới Giao dịch',
    trangDich: 'giao-dich',
    bieuTuong: BookOpen,
  },
  {
    soThuTu: '03',
    tieuDe: 'Nhận gợi ý phân bổ ngân sách (50/30/20 & 6 chiếc lọ)',
    moTa: 'Nếu bạn chưa biết nên đặt hạn mức bao nhiêu cho từng danh mục, hãy vào mục Gợi ý thông minh. Hệ thống tự lấy tổng thu nhập tháng hiện tại (hoặc mức thu nhập dự kiến bạn nhập) để chia tỷ lệ theo quy tắc 50/30/20 hoặc 6 chiếc lọ.',
    meoSuDung: 'Sau khi xem biểu đồ tỷ lệ và tùy chỉnh số tiền từng nhóm, nhấn "Áp dụng tạo ngân sách" để tạo nhanh các hạn mức tháng.',
    nhanNut: 'Thử Gợi ý thông minh',
    trangDich: 'goi-y-thong-minh',
    bieuTuong: Sparkles,
  },
  {
    soThuTu: '04',
    tieuDe: 'Theo dõi Ngân sách và Dự báo vượt hạn mức cuối kỳ',
    moTa: 'Trong mục Ngân sách, mỗi danh mục hiển thị thanh tiến độ, số tiền đã chi, tốc độ chi tiêu trung bình mỗi ngày và mức dự kiến đến cuối kỳ. Nếu tốc độ chi hiện tại có nguy cơ vượt hạn mức, hệ thống sẽ gắn cảnh báo sớm.',
    meoSuDung: 'Theo dõi chỉ số "Khuyến nghị/ngày" để điều chỉnh mức chi tối đa cho những ngày còn lại trong kỳ.',
    nhanNut: 'Xem Ngân sách',
    trangDich: 'ngan-sach',
    bieuTuong: Target,
  },
  {
    soThuTu: '05',
    tieuDe: 'Quản lý Mục tiêu tiết kiệm và Vay / Nợ',
    moTa: 'Tạo các mục tiêu tích lũy dài hạn (như quỹ dự phòng, mua thiết bị) và nạp tiền định kỳ. Với các khoản Cho vay hoặc Đi vay, bạn có thể ghi nhận lịch sử thanh toán từng đợt cho tới khi tất toán hoàn toàn.',
    meoSuDung: 'Mục tiêu tiết kiệm tự động chuyển sang trạng thái Hoàn thành ngay khi số tiền tích lũy đạt 100%.',
    nhanNut: 'Mở Tiết kiệm & Vay nợ',
    trangDich: 'tiet-kiem-vay-no',
    bieuTuong: PiggyBank,
  },
  {
    soThuTu: '06',
    tieuDe: 'Phân tích xu hướng và Tham gia thử thách tiết kiệm',
    moTa: 'Vào mục Thống kê & Xu hướng để xem biểu đồ cột Thu – Chi, cơ cấu danh mục và đối chiếu mức tăng/giảm chi tiêu với kỳ trước. Đừng quên tham gia các thử thách trong mục Thử thách & Huy hiệu để duy trì thói quen ghi chép.',
    meoSuDung: 'Hoàn thành thử thách đúng hạn sẽ tự động mở khóa huy hiệu thành tích trong bộ sưu tập của bạn.',
    nhanNut: 'Xem Thống kê & Xu hướng',
    trangDich: 'thong-ke-xu-huong',
    bieuTuong: BarChart3,
  },
];

// Màn hình Hướng dẫn sử dụng
export function HuongDanSuDung({
  daCoViCoSoDu,
  daCoGiaoDich,
  daCoNganSach,
  daAnHuongDanMoi,
  khiKhoiPhucHuongDanMoi,
  khiChuyenTrang,
  khiMoThemNhanh,
  chuDeHienTai,
}) {
  const [tuKhoa, setTuKhoa] = useState('');
  const cacBuocHienThi = useMemo(() => {
    const tuKhoaChuanHoa = tuKhoa.trim().toLocaleLowerCase('vi');
    return [...CAC_BUOC_HUONG_DAN]
      .filter((buoc) =>
        `${buoc.tieuDe} ${buoc.moTa} ${buoc.meoSuDung}`.toLocaleLowerCase('vi').includes(tuKhoaChuanHoa)
      )
      .sort((a, b) => Number(b.trangDich === chuDeHienTai) - Number(a.trangDich === chuDeHienTai));
  }, [tuKhoa, chuDeHienTai]);
  const cacCotMoc = [
    { nhan: 'Tạo nguồn tiền hoặc cập nhật số dư ban đầu', hoanThanh: daCoViCoSoDu, tab: 'vi-va-danh-muc' },
    { nhan: 'Ghi nhận giao dịch thu nhập / chi tiêu đầu tiên', hoanThanh: daCoGiaoDich, tab: 'giao-dich' },
    { nhan: 'Thiết lập ít nhất một ngân sách hoặc áp dụng gợi ý 50/30/20', hoanThanh: daCoNganSach, tab: 'goi-y-thong-minh' },
  ];
  const soBuocXong = cacCotMoc.filter((m) => m.hoanThanh).length;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Hướng dẫn sử dụng Sổ Tài Chính Cá Nhân
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Thực hiện lần lượt 6 bước dưới đây để làm quen nhanh với quy trình quản lý nguồn tiền, ghi chép giao dịch, dự báo ngân sách và phân tích xu hướng chi tiêu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {daAnHuongDanMoi && (
              <button
                type="button"
                onClick={khiKhoiPhucHuongDanMoi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Hiện lại bảng bắt đầu nhanh ở Tổng quan
              </button>
            )}
            <button
              type="button"
              onClick={khiMoThemNhanh}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              Ghi nhận giao dịch ngay
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5">
          <div className="mb-4">
            <label htmlFor="tim-chu-de-huong-dan" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tìm theo chủ đề
            </label>
            <div className="relative max-w-xl">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                id="tim-chu-de-huong-dan"
                type="search"
                value={tuKhoa}
                onChange={(e) => setTuKhoa(e.target.value)}
                placeholder="Ví dụ: ngân sách, giao dịch, tiết kiệm"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              />
            </div>
            {chuDeHienTai && (
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                Đã ưu tiên hướng dẫn liên quan đến mục bạn vừa mở.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between text-xs mb-3">
            <span className="font-medium text-slate-700 dark:text-slate-300">Tiến độ khởi đầu của bạn</span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
              {soBuocXong} / {cacCotMoc.length} bước
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {cacCotMoc.map((m) => (
              <button
                key={m.nhan}
                type="button"
                onClick={() => khiChuyenTrang(m.tab)}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                {m.hoanThanh ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-400 dark:text-slate-500 shrink-0 mt-0.5" />
                )}
                <span
                  className={`text-xs font-medium ${
                    m.hoanThanh ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {m.nhan}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {cacBuocHienThi.map((buoc) => {
          const BieuTuong = buoc.bieuTuong;
          return (
            <div
              key={buoc.soThuTu}
              className={`rounded-xl border ${buoc.trangDich === chuDeHienTai ? 'border-emerald-500 dark:border-emerald-400 ring-1 ring-emerald-500/20' : 'border-slate-200 dark:border-slate-800'} bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono-num">
                    Bước {buoc.soThuTu}
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    <BieuTuong className="h-4 w-4" />
                  </div>
                </div>
                <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">{buoc.tieuDe}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{buoc.moTa}</p>
                <div className="mt-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                  Mẹo sử dụng: {buoc.meoSuDung}
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => khiChuyenTrang(buoc.trangDich)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  {buoc.nhanNut}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
        {cacBuocHienThi.length === 0 && (
          <div role="status" className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-600 dark:text-slate-300">
            Không tìm thấy hướng dẫn phù hợp. Thử từ khóa ngắn hơn, như “ngân sách” hoặc “nguồn tiền”.
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-slate-700 dark:text-slate-300" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Cách hệ thống tính toán dự báo & gợi ý ngân sách
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">1. Thuật toán dự báo vượt ngân sách</div>
            <p>
              Hệ thống lấy tổng chi thực tế chia cho số ngày đã trôi qua trong kỳ để ra tốc độ chi trung bình ngày, sau đó ước tính tổng chi cuối kỳ. Nếu vượt hạn mức, cảnh báo sẽ bật ngay trên Tổng quan.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">2. Quy tắc 50/30/20</div>
            <p>
              Phân bổ 50% thu nhập cho Nhu cầu thiết yếu (ăn uống, nhà ở, hóa đơn), 30% cho Mong muốn cá nhân (mua sắm, giải trí) và 20% cho Tiết kiệm & Trả nợ.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4">
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5">3. Quy tắc 6 chiếc lọ (JARS)</div>
            <p>
              Chia thu nhập thành 6 quỹ: 55% Chi tiêu thiết yếu, 10% Tiết kiệm dài hạn, 10% Quỹ giáo dục, 10% Quỹ hưởng thụ, 10% Tự do tài chính và 5% Quỹ cho đi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
