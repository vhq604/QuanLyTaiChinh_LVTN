# Quản lý Tài chính Cá nhân

Ứng dụng gồm React/Vite ở `frontend`, Express ở `backend` và schema MySQL ở `database`.

## Chạy local

1. Cài Node.js và MySQL.
2. Tạo `.env` theo `.env.example` và điền cấu hình MySQL.
3. Từ thư mục gốc chạy `npm install`, sau đó `npm run dev`.

## Triển khai lên Vercel

Project đã cấu hình để Vercel build frontend Vite và chạy Express API dưới dạng Function cùng domain. Các đường dẫn `/api/...` vẫn dùng được mà không cần đặt URL API riêng.

1. Tạo một MySQL database có thể truy cập từ Internet (ví dụ dịch vụ MySQL managed). MySQL đang chạy trên máy cá nhân tại `127.0.0.1` không dùng được từ Vercel.
2. Chạy `database/schema.sql` trên MySQL production trước khi deploy. Vercel Function chỉ kiểm tra kết nối, không tạo database/bảng.
3. Đẩy mã nguồn lên GitHub và import repository vào Vercel. Chọn thư mục gốc repository làm **Root Directory**; giữ Build Command `npm run build` và Output Directory `frontend/dist` (đã có trong `vercel.json`).
4. Trong **Project Settings → Environment Variables**, thêm các biến sau cho Production và Preview nếu cần:

   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
   - `JWT_SECRET`: một chuỗi ngẫu nhiên dài, riêng cho production
   - `DB_CONNECTION_LIMIT`: thường để `5` hoặc thấp hơn theo giới hạn kết nối của dịch vụ MySQL

5. Deploy lại project. Mở `https://<domain-vercel>/api/health`; phản hồi trạng thái `ok` xác nhận API kết nối MySQL.

Frontend và API chạy cùng domain. Không đưa mật khẩu DB hoặc `JWT_SECRET` vào biến `VITE_...` vì các biến Vite được đóng gói vào mã frontend.
