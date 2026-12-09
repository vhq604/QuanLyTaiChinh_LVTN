# Tóm tắt hội thoại và việc tiếp tục

Ngày: 09/12/2026
Dự án: `QuanLyTaiChinhCaNhan_LVTN`

## Trọng tâm người dùng muốn tiếp tục

Người dùng muốn lấy **một file SQL chỉ chứa lệnh tạo database và cấu trúc bảng**, không chứa dữ liệu; đồng thời muốn có sơ đồ quan hệ giữa các bảng (ERD). Người dùng thấy phpMyAdmin tiện vì xuất được schema thành một file và xem sơ đồ quan hệ. Chưa chốt cách tạo ERD hoặc cách gộp/tạo một file schema phù hợp từ TiDB Cloud.

## TiDB Cloud export

- Người dùng export database `quan_ly_tai_chinh_ca_nhan` từ TiDB Cloud; chọn định dạng SQL và Compression = None.
- Export đã thành công. CLI binary nằm ở `D:\ticloud_1.0.0-beta.11_windows_amd64\ticloud.exe`.
- Lệnh tải đã dùng:

  ```powershell
  D:\ticloud_1.0.0-beta.11_windows_amd64\ticloud.exe serverless export download -c 10369443169631763012 -e exp-bwrhd6litzbrrbzgl2u3fp26dy
  ```

- File được tải thành nhiều phần: file schema tạo database, schema từng bảng và file dữ liệu từng bảng. Đây là định dạng export của TiDB; Compression chỉ nén từng file, không gộp file.
- Đã đề xuất gộp file bằng PowerShell, nhưng chưa thực hiện. Lệnh đã đưa trước đó:

  ```powershell
  cd D:\sql
  Get-Content *-schema-create.sql, *-schema.sql |
    Set-Content -Encoding utf8 database-schema.sql
  ```

- Cần kiểm tra lại tính tương thích PowerShell, thứ tự file, và chỉ lấy schema của database đích nếu tiếp tục hướng dẫn. Trong thư mục export có một file tên `test-schema-create.sql`, nên không nên gom bừa mọi file schema nếu không xác nhận nó thuộc database nào.
- Người dùng hỏi Compression nào xuất thành một file; đã trả lời không có lựa chọn nào làm vậy. None giữ file `.sql` đọc được; Gzip/Zstd/Snappy nén file, nhưng vẫn tách nhiều phần.
- Kết luận cần giữ rõ: yêu cầu là **schema-only, một file**, không phải dump gồm dữ liệu. Người dùng cũng muốn ERD.

## Google OAuth đã được thêm vào dự án

- Google Cloud project người dùng có sẵn là `QLTC-LVTN` (`qltc-lvtn`).
- Code đăng nhập Google đã được thêm trực tiếp vào repo ở các lượt trước:
  - `backend/routes/xacThucRoutes.js`: `/api/auth/google` và callback, state cookie, xác minh email Google, liên kết/tạo tài khoản, đặt cookie phiên.
  - `frontend/src/components/DangNhapDangKy.jsx`: nút đăng nhập Google.
  - `database/migration_google_oauth.sql`: bảng liên kết OAuth cho database production.
  - `database/schema.sql`, `.env.example`, `README.md` cũng được cập nhật.
- Cấu hình production yêu cầu chạy migration trên TiDB, đặt `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_BASE_URL`, `GOOGLE_REDIRECT_URI` trên Vercel, khai báo callback URI chính xác trong Google Cloud rồi redeploy.
- Chưa xác nhận user đã deploy hay kiểm thử thành công luồng Google.

## Hạn gói Pro năm 2100

- Code trước đó lưu gói năm là 365 ngày và tính hạn bằng cách gia hạn từ hạn cũ hoặc hiện tại. Nếu dữ liệu hạn cũ đã bất thường ở năm 2100, logic cộng dồn có thể tiếp tục giữ hạn sai.
- Đã sửa code để dùng hạn gói hợp lệ trong tối đa 10 năm làm mốc gia hạn; IPN lấy thời hạn chuẩn 30/365 ngày theo mã gói. Các luồng gia hạn và cấp Pro quản trị dùng helper `layHanGoiLamMocGiaHan` trong `backend/utils/tienIchNgay.js`.
- `git diff --check` đã qua. Không chạy build/test.
- Dữ liệu live của tài khoản ID 30001 chưa được sửa vì cần đối chiếu các đơn Pro đã thanh toán để không làm sai thời hạn đã mua. Đã đưa SELECT để kiểm tra lịch sử và UPDATE dựa trên đơn gần nhất nếu chỉ có một đơn năm; với nhiều đơn cần tính cộng dồn.

## Gợi ý bắt đầu chat mới

Mở chat mới trong cùng project và yêu cầu tiếp tục từ `docs/tom-tat-tiep-tuc-2026-12-09.md`. Trước hết tập trung xác định cách tạo **một file SQL schema-only an toàn** từ export TiDB đã tải và cách tạo ERD; hỏi/kiểm tra file export thật nếu cần để không gộp nhầm `test-schema-create.sql` hay file dữ liệu.
