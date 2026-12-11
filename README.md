# Quản lý Tài chính Cá nhân

Ứng dụng gồm React/Vite ở `frontend`, Express ở `backend` và schema MySQL ở `database`.

## Chạy local

1. Cài Node.js và MySQL.
2. Tạo `.env` theo `.env.example` và điền cấu hình MySQL.
3. Từ thư mục gốc chạy `npm install`, sau đó `npm run dev`.

## Dữ liệu demo

Sau khi cấu hình `.env` (và đặt `ADMIN_EMAILS` nếu muốn seed tài khoản admin demo), có thể nạp bộ dữ liệu demo đầy đủ:

- `npm run seed`: chỉ nạp khi tài khoản demo chưa có dữ liệu.
- `npm run seed:reset`: xóa dữ liệu demo cũ của `demo@taichinh.vn` rồi nạp lại.

Tài khoản chính: `demo@taichinh.vn` / `Demo@123`. Mô tả chi tiết dataset và các tài khoản phụ nằm trong `database/README.md`.

> Bộ dữ liệu demo chỉ được tự nạp khi `NODE_ENV` khác `production` và không chạy trên Vercel.

## Kiểm thử và kiểm tra chất lượng

```bash
npm test        # chạy toàn bộ test Vitest
npm run build   # build frontend để kiểm tra lỗi biên dịch
```

GitHub Actions chạy test và build trên mỗi lần push/PR (`.github/workflows/ci.yml`).

## Cấp quyền quản trị

Quyền admin được lưu ở cột `vai_tro` trong bảng `nguoi_dung`, không suy ra từ email khi đăng nhập:

```bash
npm run admin:grant -- admin@example.com   # cấp quyền
npm run admin:revoke -- admin@example.com  # thu hồi quyền
```

Trên database đã triển khai, chạy migration `database/migrations/004_vai_tro_quan_tri.sql` trước khi dùng lệnh trên.

## Triển khai lên Vercel

Project đã cấu hình để Vercel build frontend Vite và chạy Express API dưới dạng Function cùng domain. Các đường dẫn `/api/...` vẫn dùng được mà không cần đặt URL API riêng.

1. Tạo một MySQL database có thể truy cập từ Internet (ví dụ dịch vụ MySQL managed). MySQL đang chạy trên máy cá nhân tại `127.0.0.1` không dùng được từ Vercel.
2. Chạy `database/schema.sql` trên MySQL production trước khi deploy. Nếu database đã tồn tại, chạy lần lượt các file trong `database/migrations/` (001 → 005). Vercel Function chỉ kiểm tra kết nối, không tạo database/bảng.
3. Đẩy mã nguồn lên GitHub và import repository vào Vercel. Chọn thư mục gốc repository làm **Root Directory**; giữ Build Command `npm run build` và Output Directory `frontend/dist` (đã có trong `vercel.json`).
4. Trong **Project Settings → Environment Variables**, thêm các biến sau cho Production và Preview nếu cần:

   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
   - `JWT_SECRET`: một chuỗi ngẫu nhiên dài, riêng cho production. **Bắt buộc**: ứng dụng sẽ dừng khởi động nếu production thiếu biến này, không dùng khóa mặc định.
   - `DB_CONNECTION_LIMIT`: thường để `5` hoặc thấp hơn theo giới hạn kết nối của dịch vụ MySQL
   - `CORS_ORIGINS`: chỉ đặt khi frontend và API khác origin; để trống nếu chạy cùng domain.
   - `ADMIN_EMAILS`: chỉ dùng cho seed demo ở môi trường phát triển; production cấp quyền bằng `npm run admin:grant`.

5. Deploy lại project. Mở `https://<domain-vercel>/api/health`; phản hồi trạng thái `ok` xác nhận API kết nối MySQL.

### Đăng nhập Google

1. Chạy `database/migration_google_oauth.sql` trên MySQL production để tạo bảng liên kết Google.
2. Trong Google Cloud Console, OAuth Client phải là loại **Web application**. Thêm `https://<domain-vercel>` vào **Authorized JavaScript origins** và `https://<domain-vercel>/api/auth/google/callback` vào **Authorized redirect URIs**.
3. Trong Vercel → Project → Settings → Environment Variables, đặt `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_BASE_URL=https://<domain-vercel>` và `GOOGLE_REDIRECT_URI=https://<domain-vercel>/api/auth/google/callback` cho Production. Sau đó deploy lại.
4. Local có thể dùng `APP_BASE_URL=http://localhost:3000` và callback `http://localhost:3000/api/auth/google/callback`; thêm URL local tương ứng vào OAuth Client Google.

Backend kiểm tra email Google đã xác minh, dùng ID Google để nhận diện tài khoản, và dùng email đã xác minh để gắn với tài khoản ứng dụng hiện có. Secret chỉ được đọc ở backend; không đặt tiền tố `VITE_`.

Frontend và API chạy cùng domain. Không đưa mật khẩu DB hoặc `JWT_SECRET` vào biến `VITE_...` vì các biến Vite được đóng gói vào mã frontend.

## Thanh toán gói Pro qua VNPay

Checkout dùng VNPay; hệ thống chỉ kích hoạt Pro sau khi nhận IPN hợp lệ từ VNPay. Trên local cần đặt `APP_BASE_URL` là URL công khai có thể truy cập từ VNPay (dùng tunnel HTTPS khi phát triển), cùng `VNPAY_TMN_CODE` và `VNPAY_HASH_SECRET` do merchant VNPay cấp. Mặc định `VNPAY_PAYMENT_URL` trỏ tới sandbox `https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html` theo thông tin merchant test. Trên Vercel, đặt các biến này trong Project Settings → Environment Variables và đặt `APP_BASE_URL` bằng domain HTTPS của ứng dụng.

Trong cấu hình merchant VNPay, khai báo IPN URL là `${APP_BASE_URL}/api/subscription/vnpay/ipn`. URL return là `${APP_BASE_URL}/api/subscription/vnpay/return`. Chạy sandbox trước; khi chuyển production, dùng payment URL production do VNPay cấp và cấu hình IPN production theo hướng dẫn merchant. Không dùng khóa sandbox cho giao dịch thật.
