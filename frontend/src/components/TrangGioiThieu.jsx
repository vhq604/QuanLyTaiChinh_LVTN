import { useEffect } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CircleDollarSign,
  Layers3,
  Moon,
  PiggyBank,
  Sun,
  Target,
  WalletCards,
} from 'lucide-react';
import { LogoMark } from './LogoThuongHieu.jsx';

const CAC_BUOC_DONG_TIEN = [
  {
    so: '01',
    tieuDe: 'Tạo ví tiền',
    moTa: 'Khai báo tiền mặt, tài khoản ngân hàng hoặc ví tiền bạn đang sử dụng.',
    bieuTuong: WalletCards,
  },
  {
    so: '02',
    tieuDe: 'Ghi nhận thu chi',
    moTa: 'Lưu lại giao dịch theo ví tiền và danh mục phù hợp.',
    bieuTuong: CircleDollarSign,
  },
  {
    so: '03',
    tieuDe: 'Theo dõi ngân sách',
    moTa: 'Xem mức đã chi, hạn mức còn lại và dự báo cuối kỳ.',
    bieuTuong: BarChart3,
  },
  {
    so: '04',
    tieuDe: 'Tiến tới mục tiêu',
    moTa: 'Theo dõi tiết kiệm, khoản vay và xu hướng tài chính.',
    bieuTuong: Target,
  },
];

const CAC_DIEM_NOI_BAT = [
  {
    tieuDe: 'Dòng tiền rõ ràng',
    moTa: 'Theo dõi nhiều ví tiền, lịch sử thu chi và danh mục trong một nơi.',
    bieuTuong: Layers3,
    mau: 'emerald',
  },
  {
    tieuDe: 'Ngân sách chủ động',
    moTa: 'Lập hạn mức theo tháng, xem tiến độ và cảnh báo nguy cơ vượt ngân sách.',
    bieuTuong: BarChart3,
    mau: 'mint',
  },
  {
    tieuDe: 'Mục tiêu có tiến độ',
    moTa: 'Quản lý khoản tiết kiệm, vay nợ và xem quá trình tích lũy.',
    bieuTuong: PiggyBank,
    mau: 'amber',
  },
];

export function TrangGioiThieu({ khiMoXacThuc, cheDoToi = false, khiDoiCheDoToi }) {
  useEffect(() => {
    if (!khiDoiCheDoToi) return;

    function xuLyPhimTat(suKien) {
      const phanTu = suKien.target;
      const dangNhapLieu =
        phanTu instanceof HTMLElement &&
        (phanTu.matches('input, textarea, select') || phanTu.isContentEditable);
      if (dangNhapLieu || suKien.ctrlKey || suKien.metaKey || suKien.altKey) return;

      if (suKien.key.toLowerCase() !== 'd') return;
      suKien.preventDefault();
      khiDoiCheDoToi();
    }

    window.addEventListener('keydown', xuLyPhimTat);
    return () => window.removeEventListener('keydown', xuLyPhimTat);
  }, [khiDoiCheDoToi]);

  const nhanDoiCheDoToi = cheDoToi ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';

  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-900 transition-colors dark:bg-slate-950 dark:text-white selection:bg-emerald-300 selection:text-slate-950">
      <header className="relative z-10 border-b border-slate-200 dark:border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:gap-4 sm:px-8 lg:px-12">
          <a href="#dau-trang" className="flex min-w-0 items-center gap-3 font-semibold tracking-tight text-slate-900 dark:text-white">
            <LogoMark size={40} className="shrink-0" />
            <span className="truncate text-sm sm:text-base">
              Sổ Tài Chính <span className="hidden font-normal text-slate-500 sm:inline dark:text-slate-300">Cá Nhân</span>
            </span>
          </a>

          <nav aria-label="Điều hướng trang giới thiệu" className="hidden items-center gap-8 whitespace-nowrap text-sm text-slate-600 lg:flex dark:text-slate-300">
            <a className="transition hover:text-slate-900 dark:hover:text-white" href="#hanh-trinh">Cách hoạt động</a>
            <a className="transition hover:text-slate-900 dark:hover:text-white" href="#tinh-nang">Tính năng</a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
            {khiDoiCheDoToi && (
              <button
                type="button"
                onClick={khiDoiCheDoToi}
                aria-label={`${nhanDoiCheDoToi} (phím D)`}
                aria-keyshortcuts="D"
                title={`${nhanDoiCheDoToi} (D)`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {cheDoToi ? <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => khiMoXacThuc('login')}
              className="rounded-lg px-2.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:px-3 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => khiMoXacThuc('register')}
              className="rounded-lg bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-500 sm:px-4 sm:text-sm dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300"
            >
              <span className="hidden sm:inline">Bắt đầu miễn phí</span>
              <span className="sm:hidden">Bắt đầu</span>
            </button>
          </div>
        </div>
      </header>

      <section id="dau-trang" className="relative isolate">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -right-32 top-0 h-[34rem] w-[34rem] rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="absolute -left-40 top-40 h-80 w-80 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="landing-grid absolute inset-0 opacity-30" />
        </div>

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[.92fr_1.08fr] lg:gap-14 lg:px-12 lg:pb-28 lg:pt-24">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-300" />
              Thu chi · Ngân sách · Mục tiêu
            </div>
            <h1 className="mt-6 text-[2.65rem] font-semibold leading-[1.08] tracking-[-0.055em] text-slate-900 sm:text-5xl lg:text-[3.65rem] dark:text-white">
              Biết tiền đi đâu.
              <span className="mt-1 block text-emerald-600 dark:text-emerald-300">Chủ động kế hoạch tiếp theo.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 dark:text-slate-300">
              Ghi nhận thu chi, theo dõi ngân sách và tiến độ mục tiêu tài chính trên cùng một hành trình rõ ràng.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => khiMoXacThuc('register')}
                className="group inline-flex min-h-12 items-center gap-3 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300 dark:focus-visible:outline-emerald-300"
              >
                Tạo tài khoản miễn phí
                <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </button>
              <a href="#hanh-trinh" className="inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white">
                Xem cách hoạt động
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" /> Bắt đầu với ví tiền của bạn</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" aria-hidden="true" /> Theo dõi theo cách bạn cần</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto">
            <div aria-hidden="true" className="absolute left-[11%] top-[13%] h-[74%] w-[74%] rounded-full border border-emerald-600/10 landing-orbit dark:border-emerald-300/10" />
            <div aria-hidden="true" className="absolute left-[18%] top-[20%] h-[60%] w-[60%] rounded-full border border-emerald-600/10 landing-orbit landing-orbit-reverse dark:border-emerald-300/10" />

            <div className="relative grid min-h-[390px] grid-cols-[1fr_40px_1fr] grid-rows-[1fr_42px_1fr] items-center gap-x-2 sm:min-h-[440px] sm:gap-x-4">
              <div className="landing-float rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-2xl dark:shadow-black/25">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/10 dark:text-emerald-300">
                    <CircleDollarSign className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-300/10 dark:text-emerald-200">THU NHẬP</span>
                </div>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Ví tiền · Tài khoản ngân hàng</p>
                <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">18.500.000 <span className="text-sm text-slate-500 dark:text-slate-400">₫</span></p>
                <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">Ghi nhận khoản thu của bạn</p>
              </div>

              <div className="flex justify-center text-emerald-600/70 dark:text-emerald-300/70" aria-hidden="true"><ArrowRight className="h-5 w-5" /></div>

              <div className="landing-float landing-delay-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-2xl dark:shadow-black/25">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/10 dark:text-emerald-300">
                    <BarChart3 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-300/10 dark:text-emerald-200">NGÂN SÁCH</span>
                </div>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Đã chi · Ăn uống</p>
                <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">2.400.000 <span className="text-sm text-slate-500 dark:text-slate-400">₫</span></p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full w-3/5 rounded-full bg-emerald-600 dark:bg-emerald-300" /></div>
                <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">Theo dõi hạn mức danh mục</p>
              </div>

              <div className="col-span-3 flex items-center justify-center gap-3 text-[10px] font-semibold uppercase tracking-[.18em] text-slate-400 sm:gap-5 dark:text-slate-500">
                <span>Ví tiền</span><span className="h-px w-8 bg-emerald-600/40 sm:w-14 dark:bg-emerald-300/40" /><span>Kế hoạch</span><span className="h-px w-8 bg-emerald-600/40 sm:w-14 dark:bg-emerald-300/40" /><span>Mục tiêu</span>
              </div>

              <div className="landing-float landing-delay-2 col-start-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5 dark:border-white/10 dark:bg-slate-900/95 dark:shadow-2xl dark:shadow-black/25">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-300/10 dark:text-amber-300">
                    <PiggyBank className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:bg-amber-300/10 dark:text-amber-200">MỤC TIÊU</span>
                </div>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">Quỹ dự phòng</p>
                <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">6.800.000 <span className="text-sm text-slate-500 dark:text-slate-400">₫</span></p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full w-[68%] rounded-full bg-amber-500 dark:bg-amber-300" /></div>
                <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">Tiến độ tích lũy 68%</p>
              </div>

              <div className="col-start-3 flex h-full flex-col items-center justify-center gap-2 text-emerald-600/70 dark:text-emerald-300/70" aria-hidden="true">
                <span className="h-10 w-px bg-gradient-to-b from-transparent via-emerald-600/50 to-emerald-600/10 dark:via-emerald-300/60 dark:to-emerald-300/10" />
                <ArrowDown className="h-5 w-5" />
                <span className="h-10 w-px bg-gradient-to-b from-emerald-600/10 via-emerald-600/50 to-transparent dark:from-emerald-300/10 dark:via-emerald-300/60" />
              </div>

              <div className="landing-float landing-delay-1 col-span-3 col-start-2 row-start-3 rounded-2xl border border-emerald-600/20 bg-gradient-to-br from-emerald-100 to-white p-4 shadow-xl shadow-slate-900/5 sm:col-span-2 sm:col-start-2 sm:p-5 dark:border-emerald-200/20 dark:from-emerald-300/15 dark:to-slate-900 dark:shadow-2xl dark:shadow-black/25">
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-300/15 dark:text-emerald-200"><Target className="h-5 w-5" aria-hidden="true" /></div>
                  <div className="min-w-0 flex-1"><p className="text-xs text-slate-500 dark:text-slate-400">Một hành trình dễ theo dõi</p><p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-white">Từ giao dịch đến mục tiêu của bạn</p></div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-200" aria-hidden="true" />
                </div>
              </div>

              <div className="absolute bottom-1 right-1 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-[10px] text-slate-400 dark:border-white/10 dark:bg-slate-950/80 dark:text-slate-500">Minh họa giao diện</div>
            </div>
          </div>
        </div>
      </section>

      <section id="hanh-trinh" className="border-y border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-900/60">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-600 dark:text-emerald-300">HÀNH TRÌNH CỦA DÒNG TIỀN</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">Từ khoản thu hôm nay đến kế hoạch ngày mai.</h2>
            <p className="mt-4 text-sm leading-6 text-slate-600 sm:text-base dark:text-slate-400">Bạn chủ động ghi nhận và theo dõi từng bước. Ứng dụng giúp tập hợp thông tin để bức tranh tài chính dễ hiểu hơn.</p>
          </div>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {CAC_BUOC_DONG_TIEN.map((buoc) => {
              const BieuTuong = buoc.bieuTuong;
              return (
                <li key={buoc.so} className="relative rounded-2xl border border-slate-200 bg-white p-5 transition duration-300 hover:-translate-y-1 hover:border-emerald-600/30 dark:border-white/10 dark:bg-slate-950/55 dark:hover:border-emerald-300/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold tracking-[.14em] text-emerald-600 dark:text-emerald-300">{buoc.so}</span>
                    <BieuTuong className="h-5 w-5 text-slate-400" aria-hidden="true" />
                  </div>
                  <h3 className="mt-7 text-base font-semibold text-slate-900 dark:text-white">{buoc.tieuDe}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{buoc.moTa}</p>
                  {buoc.so !== '04' && <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-emerald-600/60 xl:block dark:text-emerald-300/60" aria-hidden="true" />}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section id="tinh-nang" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-600 dark:text-emerald-300">CÔNG CỤ CHO KẾ HOẠCH CỦA BẠN</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl dark:text-white">Rõ dòng tiền. Chủ động lựa chọn.</h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-400">Tập trung vào những công cụ giúp bạn hiểu hiện tại và chuẩn bị cho bước tiếp theo.</p>
        </div>

        <div className="mt-9 grid gap-4 lg:grid-cols-3">
          {CAC_DIEM_NOI_BAT.map((diem) => {
            const BieuTuong = diem.bieuTuong;
            const mauTuongUng = diem.mau === 'emerald'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-300/10 dark:text-emerald-300'
              : diem.mau === 'mint'
                ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-300/15 dark:text-emerald-200'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-300/10 dark:text-amber-300';
            return (
              <article key={diem.tieuDe} className="group rounded-2xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900/50 dark:hover:border-white/20 dark:hover:bg-slate-900">
                <div className={`grid h-11 w-11 place-items-center rounded-xl ${mauTuongUng}`}><BieuTuong className="h-5 w-5" aria-hidden="true" /></div>
                <h3 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">{diem.tieuDe}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{diem.moTa}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 sm:pb-20 lg:px-12">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl border border-emerald-600/15 bg-gradient-to-br from-emerald-100 via-white to-white px-6 py-10 sm:px-10 sm:py-12 lg:px-14 dark:border-emerald-200/15 dark:from-emerald-300/15 dark:via-slate-900 dark:to-slate-900">
          <div aria-hidden="true" className="absolute -right-16 -top-28 h-72 w-72 rounded-full border border-emerald-600/10 dark:border-emerald-200/10" />
          <div aria-hidden="true" className="absolute -right-2 -top-14 h-44 w-44 rounded-full border border-emerald-600/10 dark:border-emerald-200/10" />
          <div className="relative flex flex-col items-start justify-between gap-7 sm:flex-row sm:items-center">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[.2em] text-emerald-600 dark:text-emerald-300">BƯỚC ĐẦU TIÊN BẮT ĐẦU TỪ BẠN</p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl dark:text-white">Bắt đầu nhìn rõ hành trình tài chính của mình.</h2>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">Tạo tài khoản để thiết lập ví tiền và ghi nhận giao dịch đầu tiên.</p>
            </div>
            <button type="button" onClick={() => khiMoXacThuc('register')} className="group inline-flex min-h-12 shrink-0 items-center gap-3 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 dark:bg-emerald-400 dark:text-slate-950 dark:hover:bg-emerald-300 dark:focus-visible:outline-emerald-300">
              Bắt đầu miễn phí <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-300">Sổ Tài Chính Cá Nhân</span>
          <span className="flex flex-wrap items-center gap-2">
            Quản lý tài chính theo cách chủ động và dễ theo dõi.
            <span aria-hidden="true" className="hidden text-slate-300 sm:inline dark:text-slate-700">·</span>
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              Nhấn
              <kbd className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">D</kbd>
              để đổi giao diện sáng/tối
            </span>
          </span>
        </div>
      </footer>
    </main>
  );
}
