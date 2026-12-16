import { useRef } from 'react';
import { dinhDangSoNhapVND, docSoTienVND } from '../lib/goiApi.js';

// Hiển thị dấu phân tách hàng nghìn trong lúc nhập, nhưng trả về chuỗi chữ số.
export function SoTienInput({ value, onChange, ...props }) {
  const inputRef = useRef(null);
  const hienThi = value === 0 || value === '0' ? '0' : dinhDangSoNhapVND(value);

  function xuLyThayDoi(event) {
    const input = event.currentTarget;
    const viTriConTro = input.selectionStart ?? input.value.length;
    const soChuSoTruocConTro = docSoTienVND(input.value.slice(0, viTriConTro)).toString().length;
    const chuoiSo = input.value.replace(/\D/g, '');
    onChange(chuoiSo);
    requestAnimationFrame(() => {
      if (!inputRef.current) return;
      const dinhDang = chuoiSo === '0' ? '0' : dinhDangSoNhapVND(chuoiSo);
      let viTriMoi = 0;
      let daDem = 0;
      while (viTriMoi < dinhDang.length && daDem < soChuSoTruocConTro) {
        if (/\d/.test(dinhDang[viTriMoi])) daDem += 1;
        viTriMoi += 1;
      }
      inputRef.current.setSelectionRange(viTriMoi, viTriMoi);
    });
  }

  return <input {...props} ref={inputRef} type="text" inputMode="numeric" value={hienThi} onChange={xuLyThayDoi} />;
}
