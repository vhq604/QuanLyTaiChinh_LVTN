import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Lock, Trophy } from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND, goiApi } from '../lib/goiApi.js';

// Màn hình Thử thách tiết kiệm & Bộ sưu tập Huy hiệu thành tích
export function ThuThachVaHuyHieu({ dangHoatDong, khiHienThongBao }) {
  const [dsThuThach, setDsThuThach] = useState([]);
  const [dsThamGia, setDsThamGia] = useState([]);
  const [dsHuyHieu, setDsHuyHieu] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);

  async function taiDanhSachThuThach() {
    setDangTai(true);
    setLoi(null);
    try {
      const ketQua = await goiApi('/api/challenges');
      setDsThuThach(ketQua.ds_thu_thach);
      setDsThamGia(ketQua.ds_tham_gia);
      setDsHuyHieu(ketQua.ds_huy_hieu);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách thử thách.');
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    if (dangHoatDong) void taiDanhSachThuThach();
  }, [dangHoatDong]);

  async function xuLyThamGia(maThuThach) {
    setLoi(null);
    try {
      const ketQua = await goiApi(`/api/challenges/${maThuThach}/join`, { method: 'POST' });
      await taiDanhSachThuThach();
      khiHienThongBao(ketQua.message);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tham gia thử thách.');
    }
  }

  function dinhDangGiaTriMucTieu(loaiQuyTac, giaTri) {
    if (loaiQuyTac === 'saving_amount') return dinhDangTienVND(giaTri);
    return `${giaTri} ngày`;
  }

  const tapDangThamGia = new Set(dsThamGia.filter((u) => u.trang_thai === 'active').map((u) => u.ma_thu_thach));

  if (dangTai) {
    return <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}

      {/* Thử thách đang thực hiện */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Thử thách bạn đang thực hiện</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tiến độ được tự động cập nhật khi bạn ghi nhận giao dịch hoặc nạp tiền tiết kiệm.
          </p>
        </div>

        {dsThamGia.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Bạn chưa tham gia thử thách nào. Hãy chọn một thử thách bên dưới để bắt đầu!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {dsThamGia.map((tg) => {
              const phanTram = Math.min(100, Number(((tg.tien_do_hien_tai / tg.gia_tri_muc_tieu) * 100).toFixed(1)));
              return (
                <div key={tg.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{tg.ten_thu_thach}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {dinhDangNgayVN(tg.ngay_bat_dau)} – {dinhDangNgayVN(tg.ngay_ket_thuc)}
                        {tg.ten_huy_hieu ? ` · Phần thưởng: ${tg.ten_huy_hieu}` : ''}
                      </div>
                    </div>
                    {tg.trang_thai === 'completed' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Hoàn thành
                      </span>
                    ) : tg.trang_thai === 'failed' ? (
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-400 shrink-0">Hết hạn</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 shrink-0">
                        <Clock className="h-3.5 w-3.5" />
                        Đang thực hiện
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">{tg.mo_ta}</p>

                  <div>
                    <div className="flex justify-between text-xs font-mono-num mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400">
                        Tiến độ: {dinhDangGiaTriMucTieu(tg.loai_quy_tac, tg.tien_do_hien_tai)} /{' '}
                        {dinhDangGiaTriMucTieu(tg.loai_quy_tac, tg.gia_tri_muc_tieu)}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{phanTram}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tg.trang_thai === 'completed' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                        style={{ width: `${phanTram}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Danh sách thử thách tiết kiệm */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh sách thử thách tiết kiệm</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Lựa chọn thử thách phù hợp để rèn luyện kỷ luật tài chính.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dsThuThach.map((tt) => {
            const daThamGia = tapDangThamGia.has(tt.id);
            return (
              <div key={tt.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{tt.ten_thu_thach}</h3>
                    <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{tt.mo_ta}</p>
                  <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Thời hạn: <strong className="text-slate-800 dark:text-slate-200">{tt.so_ngay_thuc_hien} ngày</strong> · Huy hiệu thưởng:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{tt.ten_huy_hieu}</strong>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={daThamGia}
                    onClick={() => xuLyThamGia(tt.id)}
                    className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      daThamGia
                        ? 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                    }`}
                  >
                    {daThamGia ? 'Đang tham gia' : 'Tham gia thử thách'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bộ sưu tập huy hiệu */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Bộ sưu tập huy hiệu thành tích</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đã mở khóa {dsHuyHieu.filter((b) => b.da_mo_khoa === 1).length} / {dsHuyHieu.length} huy hiệu
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {dsHuyHieu.map((b) => {
            const daMo = b.da_mo_khoa === 1;
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-5 ${
                  daMo
                    ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      daMo ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {daMo ? <Award className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <span className={`text-xs font-medium ${daMo ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
                    {daMo ? 'Đã đạt' : 'Chưa mở khóa'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{b.ten_huy_hieu}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{b.mo_ta}</p>
                {daMo && b.ngay_dat_duoc && (
                  <div className="mt-2.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                    Đạt ngày {dinhDangNgayVN(b.ngay_dat_duoc)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
