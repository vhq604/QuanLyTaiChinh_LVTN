# Đánh giá báo cáo luận văn — 11/12/2026

**Tệp được đánh giá:** `LVTN_VuHuynhQui_QuanLyTaiChinhCaNhan.docx`
**Phương pháp:** đọc trực tiếp nội dung Word (XML), đối chiếu với mã nguồn, `database/schema.sql`, `package.json`, `vercel.json`.
**Lưu ý:** báo cáo được viết trước đợt sửa lỗi ngày 11/12/2026, nên một số nội dung đã lạc hậu so với mã nguồn hiện tại (đã ghi rõ bên dưới).

## 1. Số liệu kiểm chứng được

| Hạng mục | Kết quả |
|---|---|
| Số chương | 5 chương + phụ lục + tài liệu tham khảo |
| Số từ (docProps) | khoảng 15.575 từ |
| Bảng | 29 bảng (đếm `w:tbl`) |
| Hình/ảnh nhúng | 60 đối tượng (`w:drawing`), gồm cả logo/ảnh bìa |
| Tài liệu tham khảo | 12 mục, chủ yếu là link tài liệu công nghệ |
| Có mục "Kiến trúc" | Không (0 lần xuất hiện) |
| Có cột `vai_tro` | Không (0 lần xuất hiện) |
| Có bảng `ma_dat_lai_mat_khau` | Không (0 lần xuất hiện) |
| Có `HttpOnly`/`CSRF` | Không (0 lần) |
| Có `vitest` | Không (báo cáo viết trước khi bổ sung test) |

## 2. Điểm theo 6 tiêu chí

| Tiêu chí | Điểm | Nhận xét |
|---|---:|---|
| Cấu trúc | 6,0 | Đủ 5 chương, có mục lục/danh mục hình – bảng; thiếu Lời cảm ơn, cam đoan, nhận xét GVHD/PB, danh mục từ viết tắt; **không có chương Cài đặt – Triển khai**; Ch3 chiếm 45/83 trang, Ch4 chỉ 4 trang. |
| Nội dung | 6,5 | Use case và ERD 3 mức công phu, ảnh giao diện bám sát sản phẩm; thiếu kiến trúc tổng thể, đặc tả API, thiết kế bảo mật; thuật toán dự báo mới ở mức trung bình cộng, chưa có công thức/đánh giá sai số. |
| Hình thức | 5,5 | Font, giãn dòng, header/footer đạt; Bảng 3.2 vỡ cột; đánh số hình không tuần tự (3-38.1…); danh mục hình/bảng lệch trang; ảnh ngoài không ghi nguồn. |
| Học thuật | 4,0 | 12 TLTK, phần lớn là link docs; 2 sách phổ thông 2005; không có trích dẫn [n] trong thân bài; thiếu RFC 6749/7519, OWASP, tài liệu VNPay chính thức. |
| Nhất quán với mã nguồn | 5,5 | Khớp tên bảng/cột chính, ENUM, công nghệ; lệch 19 so với 20 bảng, thiếu `ma_dat_lai_mat_khau` và cột `vai_tro`; thiếu use case/sequence cho VNPay, OAuth, Admin. |
| Kiểm thử | 5,0 | 18 kịch bản thủ công, 18/18 "Đạt", không có kịch bản âm, không môi trường/độ phủ, không test tự động. |
| **Trung bình** | **5,4** | Mức Trung bình khá; có thể đạt 7,0–7,5 sau khi sửa các mục dưới. |

## 3. Mười việc cần sửa trước khi in

1. **Đồng bộ CSDL:** bổ sung bảng thứ 20 `ma_dat_lai_mat_khau` và cột `vai_tro` vào Bảng 3.1/3.2 và mục 3.1.3; sửa mọi câu "19 bảng" thành 20. (Mã nguồn hiện đã có `vai_tro`.)
2. **Sửa Bảng 3.2 bị vỡ cột:** nới cột "Diễn giải nghiệp vụ", tắt ngắt hàng qua trang, lặp dòng tiêu đề.
3. **Cập nhật mục lục/danh mục hình – bảng** sau khi sửa nội dung (Word: References → Update Table).
4. **Bổ sung chương "Cài đặt và triển khai":** kiến trúc 3 lớp, bảng endpoint (58 route), cấu trúc thư mục, biến môi trường, luồng Vercel Function + `api/index.js` (đã có trong repo), connection pool tới TiDB.
5. **Viết lại Chương 4:** nêu môi trường, dữ liệu, người test, ngày; thêm kịch bản âm (token hết hạn, IDOR, số tiền âm, ngày sai); ghi nhận bug và cách sửa; bổ sung kết quả `npm test` (32 test) và CI.
6. **Làm rõ thuật toán:** công thức dự báo, giả định, xử lý biên; đo MAE/MAPE trên dữ liệu demo 6 tháng; hoặc bỏ chữ "thông minh" nếu không chứng minh được.
7. **Bổ sung use case + sequence cho VNPay, OAuth Google, Quản trị, Đặt lại mật khẩu** – đây là các chức năng đã có trong code và đã được test.
8. **Chuẩn hóa trích dẫn:** thêm [n] trong thân bài; bổ sung RFC 6749, RFC 7519, OWASP Top 10, tài liệu VNPay; ghi ngày truy cập cho link.
9. **Sửa đánh số hình và nguồn ảnh:** 3-38.1… → 3-38…3-42; ghi nguồn ảnh Money Lover; xóa lưới nền hình 2-18; thêm ảnh cho mục 3.3.10–3.3.14.
10. **Bổ sung phần đầu và sửa lỗi chữ:** Lời cảm ơn, cam đoan, nhận xét, danh mục từ viết tắt; "Bang" → "Bảng"; "Hệ thống báo biểu" → "báo cáo/biểu đồ".

## 4. Năm câu hỏi hội đồng dễ hỏi

1. Schema có 20 bảng, báo cáo mô tả 19 – thiếu bảng nào, phục vụ chức năng gì? Vì sao thiếu cột `vai_tro` dù có phân quyền admin?
2. Công thức dự báo chi tiêu là gì, sai số bao nhiêu, đo trên bao nhiêu tháng dữ liệu?
3. VNPay: phân biệt Return URL và IPN, xác thực chữ ký ở đâu, xử lý IPN trùng/thứ tự ra sao?
4. 18/18 kịch bản đều đạt – có ca nào từng thất bại không, độ phủ bao nhiêu, vì sao chưa có test tự động?
5. JWT lưu ở đâu, phòng CSRF thế nào, middleware nào chặn người dùng A đọc dữ liệu người dùng B?

## 5. Kết luận

Sản phẩm có khối lượng và độ phức tạp tốt hơn phần báo cáo mô tả. Điểm yếu quyết định nằm ở **cấu trúc báo cáo** (thiếu kiến trúc/cài đặt), **tính nhất quán với schema** (19 vs 20 bảng, thiếu `vai_tro`) và **học thuật** (không trích dẫn). Chỉ cần sửa 5 mục đầu, báo cáo có thể tăng khoảng 1,5–2 điểm mà không phải viết thêm chức năng.
