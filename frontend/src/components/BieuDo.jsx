import { useState } from 'react';
import { dinhDangTienRutGon, dinhDangTienVND } from '../lib/goiApi.js';

// Biểu đồ cột nhóm so sánh Thu nhập và Chi tiêu theo từng ngày/khoảng ngày
export function BieuDoCotThuChi({ duLieu }) {
  const [chiSoHover, setChiSoHover] = useState(null);

  if (!duLieu || duLieu.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu giao dịch trong khoảng thời gian này.
      </div>
    );
  }

  // Nếu có quá 16 ngày thì gộp thành tối đa 12 cột nhóm để biểu đồ không bị chật
  const cacNhom =
    duLieu.length <= 16
      ? duLieu.map((d) => ({ nhan: d.nhan, ngayDayDu: d.ngay, thu: d.thu, chi: d.chi }))
      : (() => {
          const buocNhay = Math.ceil(duLieu.length / 12);
          const ketQua = [];
          for (let i = 0; i < duLieu.length; i += buocNhay) {
            const latCat = duLieu.slice(i, i + buocNhay);
            ketQua.push({
              nhan: latCat[0].nhan,
              ngayDayDu: `${latCat[0].nhan} - ${latCat[latCat.length - 1].nhan}`,
              thu: latCat.reduce((acc, cur) => acc + cur.thu, 0),
              chi: latCat.reduce((acc, cur) => acc + cur.chi, 0),
            });
          }
          return ketQua;
        })();

  const giaTriMax = Math.max(100000, ...cacNhom.map((b) => Math.max(b.thu, b.chi)));
  const chieuRong = 640;
  const chieuCao = 240;
  const leTrai = 56;
  const lePhai = 16;
  const leTren = 18;
  const leDuoi = 34;
  const rongVungVe = chieuRong - leTrai - lePhai;
  const caoVungVe = chieuCao - leTren - leDuoi;
  const rongNhom = rongVungVe / cacNhom.length;
  const rongCot = Math.min(18, Math.max(6, rongNhom * 0.32));
  const cacMocY = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Thu nhập
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-rose-600" />
            Chi tiêu
          </span>
        </div>
        {chiSoHover !== null && cacNhom[chiSoHover] && (
          <div className="font-mono-num text-xs text-slate-700 dark:text-slate-200">
            {cacNhom[chiSoHover].ngayDayDu}: Thu {dinhDangTienVND(cacNhom[chiSoHover].thu)} · Chi{' '}
            {dinhDangTienVND(cacNhom[chiSoHover].chi)}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${chieuRong} ${chieuCao}`} className="h-60 w-full overflow-visible">
        {cacMocY.map((tyLe) => {
          const y = leTren + caoVungVe * (1 - tyLe);
          const giaTriMoc = giaTriMax * tyLe;
          return (
            <g key={tyLe}>
              <line
                x1={leTrai}
                y1={y}
                x2={chieuRong - lePhai}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={leTrai - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {dinhDangTienRutGon(giaTriMoc)}
              </text>
            </g>
          );
        })}

        {cacNhom.map((nhom, chiSo) => {
          const tamX = leTrai + chiSo * rongNhom + rongNhom / 2;
          const caoThu = (nhom.thu / giaTriMax) * caoVungVe;
          const caoChi = (nhom.chi / giaTriMax) * caoVungVe;
          const dangHover = chiSoHover === chiSo;
          return (
            <g
              key={nhom.nhan + chiSo}
              onMouseEnter={() => setChiSoHover(chiSo)}
              onMouseLeave={() => setChiSoHover(null)}
              className="cursor-pointer"
            >
              <rect
                x={tamX - rongNhom / 2}
                y={leTren}
                width={rongNhom}
                height={caoVungVe}
                className={dangHover ? 'fill-slate-100 dark:fill-slate-800/70' : 'fill-transparent'}
                rx={4}
              />
              <rect
                x={tamX - rongCot - 1.5}
                y={leTren + caoVungVe - caoThu}
                width={rongCot}
                height={Math.max(0, caoThu)}
                fill="#16A34A"
                rx={2}
              />
              <rect
                x={tamX + 1.5}
                y={leTren + caoVungVe - caoChi}
                width={rongCot}
                height={Math.max(0, caoChi)}
                fill="#E11D48"
                rx={2}
              />
              <text
                x={tamX}
                y={chieuCao - 10}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 text-[10px]"
              >
                {nhom.nhan}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// Biểu đồ tròn vành khuyên (Donut Chart) hiển thị cơ cấu tỷ lệ phần trăm
export function BieuDoTronCoCau({ cacMuc, nhanGiua, giaTriGiua }) {
  const [chiSoChon, setChiSoChon] = useState(null);
  const tongCong = cacMuc.reduce((tong, muc) => tong + muc.gia_tri, 0);

  if (cacMuc.length === 0 || tongCong <= 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu chi tiêu để hiển thị biểu đồ cơ cấu.
      </div>
    );
  }

  const kichThuoc = 188;
  const tamX = kichThuoc / 2;
  const tamY = kichThuoc / 2;
  const banKinh = 68;
  const chuVi = 2 * Math.PI * banKinh;
  let doDichLuyKe = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative shrink-0">
        <svg width={kichThuoc} height={kichThuoc} viewBox={`0 0 ${kichThuoc} ${kichThuoc}`}>
          <circle
            cx={tamX}
            cy={tamY}
            r={banKinh}
            fill="none"
            className="stroke-slate-100 dark:stroke-slate-800"
            strokeWidth={24}
          />
          {cacMuc.map((muc, chiSo) => {
            const tyLe = muc.gia_tri / tongCong;
            const doDaiCung = tyLe * chuVi;
            const mangGach = `${doDaiCung} ${chuVi - doDaiCung}`;
            const doLech = -doDichLuyKe;
            doDichLuyKe += doDaiCung;
            const dangHover = chiSoChon === chiSo;
            return (
              <circle
                key={muc.nhan + chiSo}
                cx={tamX}
                cy={tamY}
                r={banKinh}
                fill="none"
                stroke={muc.mau_sac}
                strokeWidth={dangHover ? 28 : 24}
                strokeDasharray={mangGach}
                strokeDashoffset={doLech}
                transform={`rotate(-90 ${tamX} ${tamY})`}
                onMouseEnter={() => setChiSoChon(chiSo)}
                onMouseLeave={() => setChiSoChon(null)}
                className="cursor-pointer transition-all duration-150"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {chiSoChon !== null ? cacMuc[chiSoChon].nhan : nhanGiua || 'Tổng cộng'}
          </span>
          <span className="font-mono-num mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {chiSoChon !== null ? dinhDangTienRutGon(cacMuc[chiSoChon].gia_tri) : giaTriGiua || dinhDangTienRutGon(tongCong)}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2">
        {cacMuc.slice(0, 6).map((muc, chiSo) => {
          const phanTram = muc.phan_tram ?? Number(((muc.gia_tri / tongCong) * 100).toFixed(1));
          return (
            <div
              key={muc.nhan + chiSo}
              onMouseEnter={() => setChiSoChon(chiSo)}
              onMouseLeave={() => setChiSoChon(null)}
              className="flex items-center justify-between gap-3 rounded-md px-2 py-1 text-xs transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-xs" style={{ backgroundColor: muc.mau_sac }} />
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">{muc.nhan}</span>
              </div>
              <div className="font-mono-num shrink-0 text-slate-900 dark:text-slate-100">
                {dinhDangTienVND(muc.gia_tri)} <span className="text-slate-500 dark:text-slate-400">({phanTram}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Biểu đồ đường (Line Chart) so sánh Chi tiêu lũy kế thực tế với Hạn mức và Dự báo cuối kỳ
export function BieuDoDuongDuBao({ chuoiTheoNgay, tongHanMucNganSach, tongDuKienCuoiKy }) {
  if (!chuoiTheoNgay || chuoiTheoNgay.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        Chưa có dữ liệu chuỗi thời gian để vẽ đường dự báo.
      </div>
    );
  }

  const ngayHomNayIso = new Date().toISOString().slice(0, 10);
  const cacDiemThucTe = chuoiTheoNgay.filter((d) => d.ngay <= ngayHomNayIso);
  const diemCuoiThucTe = cacDiemThucTe.length > 0 ? cacDiemThucTe[cacDiemThucTe.length - 1] : chuoiTheoNgay[0];
  const chiSoCuoiThucTe = Math.max(0, chuoiTheoNgay.findIndex((d) => d.ngay === diemCuoiThucTe.ngay));

  const giaTriMax = Math.max(
    100000,
    tongHanMucNganSach * 1.1,
    tongDuKienCuoiKy * 1.05,
    ...chuoiTheoNgay.map((d) => d.chi_luy_ke)
  );

  const chieuRong = 640;
  const chieuCao = 220;
  const leTrai = 56;
  const lePhai = 18;
  const leTren = 18;
  const leDuoi = 32;
  const rongVungVe = chieuRong - leTrai - lePhai;
  const caoVungVe = chieuCao - leTren - leDuoi;

  const layToaDoX = (chiSo) =>
    chuoiTheoNgay.length <= 1 ? leTrai : leTrai + (chiSo / (chuoiTheoNgay.length - 1)) * rongVungVe;
  const layToaDoY = (giaTri) => leTren + caoVungVe - (giaTri / giaTriMax) * caoVungVe;

  const duongThucTe = chuoiTheoNgay
    .slice(0, chiSoCuoiThucTe + 1)
    .map((d, i) => `${layToaDoX(i)},${layToaDoY(d.chi_luy_ke)}`)
    .join(' ');

  const toaDoYHanMuc = layToaDoY(tongHanMucNganSach);
  const cacMocY = [0, 0.5, 1];

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-slate-900 dark:bg-slate-100" />
          Chi tiêu lũy kế thực tế
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-600" />
          Dự báo cuối kỳ ({dinhDangTienVND(tongDuKienCuoiKy)})
        </span>
        {tongHanMucNganSach > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-rose-600" />
            Tổng hạn mức ngân sách ({dinhDangTienVND(tongHanMucNganSach)})
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${chieuRong} ${chieuCao}`} className="h-56 w-full overflow-visible">
        {cacMocY.map((tyLe) => {
          const y = leTren + caoVungVe * (1 - tyLe);
          return (
            <g key={tyLe}>
              <line
                x1={leTrai}
                y1={y}
                x2={chieuRong - lePhai}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray="3 3"
              />
              <text
                x={leTrai - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
              >
                {dinhDangTienRutGon(giaTriMax * tyLe)}
              </text>
            </g>
          );
        })}

        {tongHanMucNganSach > 0 && (
          <line
            x1={leTrai}
            y1={toaDoYHanMuc}
            x2={chieuRong - lePhai}
            y2={toaDoYHanMuc}
            stroke="#DC2626"
            strokeWidth={1.5}
            strokeDasharray="6 4"
          />
        )}

        {duongThucTe && (
          <polyline
            fill="none"
            className="stroke-slate-900 dark:stroke-slate-100"
            strokeWidth={2.5}
            strokeLinejoin="round"
            points={duongThucTe}
          />
        )}

        {chiSoCuoiThucTe < chuoiTheoNgay.length - 1 && (
          <line
            x1={layToaDoX(chiSoCuoiThucTe)}
            y1={layToaDoY(diemCuoiThucTe.chi_luy_ke)}
            x2={layToaDoX(chuoiTheoNgay.length - 1)}
            y2={layToaDoY(tongDuKienCuoiKy)}
            stroke="#D97706"
            strokeWidth={2}
            strokeDasharray="5 4"
          />
        )}

        <circle
          cx={layToaDoX(chiSoCuoiThucTe)}
          cy={layToaDoY(diemCuoiThucTe.chi_luy_ke)}
          r={4}
          className="fill-slate-900 dark:fill-slate-100"
        />
        <circle cx={layToaDoX(chuoiTheoNgay.length - 1)} cy={layToaDoY(tongDuKienCuoiKy)} r={4} fill="#D97706" />

        {[0, Math.floor((chuoiTheoNgay.length - 1) / 2), chuoiTheoNgay.length - 1]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((chiSo) => (
            <text
              key={chiSo}
              x={layToaDoX(chiSo)}
              y={chieuCao - 10}
              textAnchor="middle"
              className="fill-slate-500 dark:fill-slate-400 text-[10px]"
            >
              {chuoiTheoNgay[chiSo]?.nhan}
            </text>
          ))}
      </svg>
    </div>
  );
}

// Chuyển đổi dữ liệu phân tích danh mục sang định dạng cho BieuDoTronCoCau
export function chuyenDoiDuLieuBieuDoDanhMuc(dsDong) {
  return dsDong.map((r) => ({
    nhan: r.ten_danh_muc,
    gia_tri: r.tong_tien,
    mau_sac: r.mau_sac || '#0F766E',
    phan_tram: r.ty_trong_phan_tram,
  }));
}
