# Kiểm tra đồng bộ báo cáo với mã nguồn — 12/12/2026

**Tệp kiểm tra:** `LVTN_VuHuynhQui_QuanLyTaiChinhCaNhan_dong-bo-source.docx`
**Tệp xuất ra:** `LVTN_VuHuynhQui_QuanLyTaiChinhCaNhan_nhan-dien-cap-nhat.docx`
**Phương pháp:** đọc toàn bộ 1.072 đoạn văn và 29 bảng của báo cáo, đối chiếu từng khẳng định kỹ thuật với mã nguồn, `package.json`, `database/schema.sql`, danh sách route và giao diện đang chạy.

---

## 1. Những nội dung đã khớp (giữ nguyên)

| Khẳng định trong báo cáo | Đối chiếu trong mã nguồn | Kết luận |
|---|---|---|
| 20 bảng dữ liệu | 20 lệnh `CREATE TABLE` trong `database/schema.sql` | Khớp |
| 32 ca kiểm thử Vitest | `npm test` → 5 tệp, 32 test | Khớp |
| 19 use case (Bảng 2.5) | Đủ route và màn hình tương ứng trong `backend/routes` và `frontend/src/components` | Khớp |
| React 19, Express 4, Tailwind CSS 4, Vite, MySQL 8 | `package.json`: react 19.0.1, express 4.21.2, tailwindcss 4.3.3, vite 8.3.0, mysql2 3.14.0 | Khớp |
| JWT, bcryptjs, lucide-react, mysql2, dotenv | Có trong `dependencies` | Khớp |
| Google OAuth 2.0, Resend API, VNPay | `backend/routes/xacThucRoutes.js`, `backend/routes/goiDichVuRoutes.js` | Khớp |
| Frankfurter API `api.frankfurter.dev` | `frontend/src/components/TraCuuTiGia.jsx`: `https://api.frankfurter.dev/v2` | Khớp |
| Vercel + TiDB Cloud | `vercel.json`, `api/index.js`, ghi chú triển khai trong `docs/` | Khớp |
| MoMo và bank_qr chỉ có trong ENUM | `phuong_thuc_thanh_toan ENUM('vnpay','momo','bank_qr')` | Khớp |
| 3 loại báo biểu (cột nhóm, vành khuyên, đường lũy kế) | `BieuDo.jsx` và `ThongKeVaXuHuong.jsx` | Khớp |
| Xuất CSV/Excel cho gói Pro | `backend/utils/xuatBaoCao.js`, điều kiện quyền trong route thống kê | Khớp |

## 2. Những nội dung đã lệch và được sửa

| Vị trí | Trước khi sửa | Sau khi sửa |
|---|---|---|
| §3.3.2 Màn hình Tổng quan | Bốn thẻ "Tổng số dư các ví, Tổng thu tháng này, Tổng chi tháng này, Chênh lệch" | Bốn thẻ đúng như giao diện: Tài sản ròng (Net Worth), Tổng số dư ví tiền khả dụng, Thu và Chi trong kỳ lương, Chênh lệch và tỷ lệ tiết kiệm; bổ sung bảng hướng dẫn bắt đầu nhanh và khối dự báo ngân sách cuối kỳ |
| §3.3.3 Màn hình ví tiền | "thẻ ví… nút Thêm ví mới" | "Danh sách ví tiền… nút Thêm ví tiền mới", bổ sung nút Chuyển tiền giữa các ví tiền, lịch sử chuyển tiền nội bộ và ghi chú mỗi ví tiền là một bản ghi bảng `vi_tien` |
| §3.3.10 Trang giới thiệu | Chỉ nêu "tiêu đề lớn" | Nêu đúng câu tiêu đề "Biết tiền đi đâu. Chủ động kế hoạch tiếp theo." |
| Phụ lục bước 2 | Mục "Ví tiền", nút "Thêm ví mới", mục "Danh mục" riêng | Mục "Ví tiền & Danh mục", nút "Thêm ví tiền mới", khu vực "Danh mục thu chi" trong cùng màn hình |
| Phụ lục bước 4 | Mục "Gợi ý lập ngân sách" | Mục "Gợi ý thông minh" |
| Phụ lục bước 5 | Mục "Thống kê & Phân tích" | Mục "Thống kê & Xu hướng" |
| §2.2.6 Thư viện | Thiếu font chữ | Bổ sung bullet Google Fonts: Plus Jakarta Sans và JetBrains Mono |
| §3.3 (cuối mục) | Chưa có nội dung nhận diện | Thêm §3.3.15 "Nhận diện thương hiệu: logo, màu sắc và kiểu chữ", Bảng 3.15, Hình 3-41, Hình 3-42 |
| Hình 3-32 → 3-40 | Ảnh chụp giao diện cũ (sidebar teal, mục "Ví & Danh mục", nút "Thêm ví mới") | Thay bằng ảnh chụp giao diện hiện tại: cùng bộ nhận diện mới, đúng nhãn "Ví tiền & Danh mục", "Thêm ví tiền mới" |
| Hình 3-39.2 | Có chú thích nhưng thiếu ảnh | Bổ sung ảnh chụp phần biểu đồ xu hướng lũy kế và bảng biến động theo danh mục |

## 3. Nội dung mới thêm (§3.3.15)

- Logo: cuốn sổ có gáy, ba cột số cao dần, ô bo góc xanh ngọc; lưu dạng SVG và dùng lại qua component React, kèm favicon 32 px và apple-touch-icon 180 px.
- Bảng 3.15: năm vai trò màu (Xanh Sổ `#10B981`, Mực `#0F172A`, Giấy `#F8FAFC`, Đồng `#F59E0B`, Hồng Chi `#BE123C`).
- Quy ước ngữ nghĩa màu, kiểu chữ (Plus Jakarta Sans + JetBrains Mono, tabular-nums) và các số đo tương phản WCAG đã kiểm (5,24:1 / 4,55:1 / 10,49:1).
- Hình 3-41 (dấu hiệu và kiểm tra sắc độ) và Hình 3-42 (giao diện Tổng quan) — đã bổ sung vào Danh mục hình; Bảng 3.15 đã bổ sung vào Danh mục bảng; mục lục đã cập nhật.

## 4. Ghi chú còn lại

- Các chương 1, 2 và phần use case vẫn dùng thuật ngữ nghiệp vụ "ví tiền" vì đây là tên khái niệm và tên bảng dữ liệu (`vi_tien`); phần mô tả màn hình và phụ lục đã dùng nhãn giao diện "ví tiền" kèm câu nối nghĩa, nên hai cách gọi không còn mâu thuẫn.
- Toàn bộ số trang trong Danh mục hình, Danh mục bảng và Mục lục đã được Word cập nhật lại sau khi chèn nội dung (báo cáo hiện dài 88 trang).
- Toàn bộ 11 ảnh giao diện (Hình 3-32 → Hình 3-40, gồm cả Hình 3-39.2 vừa bổ sung) đã được chụp lại từ ứng dụng đang chạy với dữ liệu demo `demo@taichinh.vn`, giữ nguyên tỉ lệ khung của bản cũ nên bố cục trang không xê dịch.
