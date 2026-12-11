# Báo cáo sửa lỗi và bổ sung kiểm thử — 11/12/2026

## 1. Mục tiêu

Xử lý các lỗi ưu tiên P0/P1 được phát hiện khi đánh giá dự án, đồng thời bổ sung kiểm thử tự động, CI và sơ đồ ERD khớp với schema thực tế.

## 2. Các thay đổi chính

### 2.1. Bảo mật

| Vấn đề | Cách xử lý | Tệp |
|---|---|---|
| Không giới hạn tần suất đăng nhập/đăng ký/quên mật khẩu | Thêm `express-rate-limit`: 20 request/15 phút cho `/api/auth`, 600 request/15 phút cho toàn `/api`. Đăng nhập thành công không bị tính. | `backend/middleware/gioiHanYeuCau.js`, `backend/app.js` |
| JWT secret hard-code, chỉ kiểm tra trên Vercel | Production thiếu `JWT_SECRET` sẽ **dừng khởi động**; local vẫn có khóa phát triển riêng, không trùng khóa cũ. | `backend/middleware/xacThucJwt.js`, `backend/app.js` |
| Quyền admin suy ra từ email chưa xác minh | Thêm cột `vai_tro ENUM('user','admin')`; middleware đọc từ database. Bỏ hoàn toàn cơ chế `ADMIN_EMAILS` khi đăng nhập. Có lệnh cấp/thu hồi quyền. | `database/schema.sql`, `database/migrations/004_vai_tro_quan_tri.sql`, `backend/scripts/capQuyenQuanTri.js` |
| Tự seed tài khoản demo trên production tự host | Chỉ seed khi `NODE_ENV !== 'production'` và không chạy Vercel. | `backend/app.js` |
| CORS mở mọi origin | Mặc định tắt CORS (frontend và API cùng domain); chỉ mở các origin khai báo trong `CORS_ORIGINS`. | `backend/app.js` |
| Đơn hàng mặc định `paid` | Đổi mặc định sang `pending`. | `database/schema.sql`, `database/migrations/005_trang_thai_don_hang.sql` |
| Thiếu headers an toàn, rate limit phía serverless | Ghi nhận là hạn chế còn lại; nên bổ sung `helmet` và store Redis khi triển khai thật. | — |

### 2.2. Toàn vẹn dữ liệu

- **Sửa lỗi đồng thời khi sửa/xóa giao dịch** (`backend/routes/giaoDichRoutes.js`):
  - Trước đây bản ghi `giao_dich` được đọc **ngoài** transaction, chỉ khóa ví bên trong. Hai request đồng thời có thể hoàn tác cùng một khoản tiền, làm sai số dư.
  - Nay khóa bản ghi giao dịch bằng `SELECT ... FOR UPDATE` **ngay trong transaction**, sau đó khóa các ví theo thứ tự `id` tăng dần để tránh deadlock.
- **Chặn tham số phân trang không hợp lệ**: `page`/`limit` dạng `abc` trước đây tạo `LIMIT NaN` gây lỗi 500; nay quy về giá trị mặc định.
- **Mã lỗi HTTP đúng**: JSON hỏng trả `400`, payload quá lớn trả `413` thay vì `500`.
- **Khởi tạo backend thất bại không còn bị cache**: lần request sau sẽ thử lại thay vì trả 503 vĩnh viễn.
- **Health check** giờ thực hiện `SELECT 1` thật sự.

### 2.3. Kiểm thử và CI

- Thêm Vitest với **32 test** trong 5 tệp:
  - Tiện ích ngày và kỳ lương (10 test).
  - JWT: ký/giải mã, sửa token, sai khóa, hết hạn, phân quyền admin (7 test).
  - Xuất báo cáo: escape XML, chống CSV injection, tạo XLSX (4 test).
  - Dự báo ngân sách: vượt hạn mức, chi phí cố định, thiếu dữ liệu, không có ngân sách (5 test).
  - Định dạng tiền/ngày và khoảng thời gian ở frontend (6 test).
- Thêm `vitest.config.js`, script `npm test`, `npm run test:watch`.
- Thêm GitHub Actions `.github/workflows/ci.yml` chạy `npm ci`, `npm test`, `npm run build`.
- Tách hàm thuần của báo cáo sang `backend/utils/xuatBaoCao.js` để kiểm thử được mà không cần database.

### 2.4. Tài liệu và sơ đồ

- Thêm `docs/diagrams/erd_tu_schema.mmd` mô tả **20 bảng** đúng theo `database/schema.sql`.
- Cập nhật `database/README.md`: đủ 20 bảng, bổ sung `tai_khoan_lien_ket`, hướng dẫn migration 004/005 và cấp quyền admin.
- Cập nhật `README.md`: kiểm thử, CI, cấp quyền admin, biến môi trường bắt buộc.
- Cập nhật tài liệu kiến thức: số bảng, danh sách dependency, trạng thái kiểm thử.
- Sửa lỗi encoding bình luận trong `frontend/src/main.jsx`.

## 3. Việc cần làm khi triển khai

1. Chạy `database/migrations/004_vai_tro_quan_tri.sql` trên database hiện có.
2. Cấp lại quyền admin cho tài khoản quản trị:
   ```bash
   npm run admin:grant -- <email-admin>
   ```
   Tài khoản cũ sẽ mất quyền admin cho tới khi chạy lệnh này (đây là thay đổi có chủ đích).
3. Chạy `database/migrations/005_trang_thai_don_hang.sql`.
4. Đặt `JWT_SECRET` mạnh, ngẫu nhiên cho production; không dùng giá trị trong `.env.example`.
5. Nếu frontend và API khác origin, đặt `CORS_ORIGINS`.
6. Người dùng đang đăng nhập bằng token cũ có thể phải đăng nhập lại do khóa JWT phát triển đã đổi.

## 4. Kết quả kiểm tra

| Hạng mục | Kết quả |
|---|---|
| `npm test` | 5 tệp, **32 test đạt** |
| `npm run build` | Thành công; JS 515,40 kB (125,07 kB gzip) |
| `npm audit` | 0 lỗ hổng |
| `node --check` các tệp backend đã sửa | Đạt |
| Cảnh báo còn lại | Bundle frontend > 500 kB; chưa có ESLint/Prettier; rate limit dùng bộ nhớ từng instance |

## 5. Hạn chế chưa xử lý

- Chưa thu hồi token JWT khi đổi/đặt lại mật khẩu (cần thêm `token_version` hoặc mốc đổi mật khẩu).
- Chưa có xác minh email khi đăng ký.
- Chưa có `helmet`/CSP và chưa có rate limit phân tán.
- Chưa tách `App.jsx` hay lazy-load để giảm bundle.
- Chưa có ESLint/Prettier.
