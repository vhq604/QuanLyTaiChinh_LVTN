# Báo cáo kiến thức cơ bản áp dụng trong dự án Quản lý Tài chính Cá nhân

**Ngày tổng hợp:** 10/12/2026  
**Mục đích:** Giải thích những công nghệ, cú pháp và cách tổ chức mã nguồn đang được dùng trong dự án, theo hướng dành cho người mới bắt đầu.

> Báo cáo dựa trên mã nguồn và cấu hình hiện có trong repository. Những nội dung như thư viện, kiểu cơ sở dữ liệu hay luồng xử lý được mô tả theo code; chỗ nào tài liệu và code chưa khớp sẽ được ghi chú riêng.

## 1. Nhìn tổng quát: ứng dụng được ghép từ những phần nào?

Đây là ứng dụng web quản lý tài chính cá nhân. Có thể hình dung ứng dụng như ba lớp:

1. **Frontend** hiển thị giao diện và nhận thao tác của người dùng.
2. **Backend/API** kiểm tra yêu cầu, xử lý quy tắc nghiệp vụ và quyền truy cập.
3. **Database** lưu tài khoản, ví tiền, giao dịch, ngân sách và các dữ liệu liên quan.

Luồng ví dụ khi người dùng thêm khoản chi:

```text
Người dùng nhập khoản chi
  → component React gửi HTTP request đến /api/transactions
  → Express chọn route phù hợp
  → middleware kiểm tra phiên đăng nhập
  → route kiểm tra dữ liệu, dùng transaction cập nhật giao dịch và số dư ví
  → MySQL lưu dữ liệu
  → backend trả JSON
  → React cập nhật giao diện
```

### Công nghệ chính

| Phần | Công nghệ | Dùng để làm gì |
|---|---|---|
| Giao diện | React 19, JSX | Xây trang từ các component có thể tái sử dụng |
| Công cụ frontend | Vite 8 | Chạy máy chủ phát triển và đóng gói frontend |
| CSS | Tailwind CSS 4 | Ghép các lớp tiện ích để tạo kiểu giao diện |
| API | Node.js, Express 4 | Nhận và xử lý yêu cầu HTTP |
| Database | MySQL 8, `mysql2` | Lưu dữ liệu quan hệ và thực thi SQL |
| Xác thực | `bcryptjs`, `jsonwebtoken` | Băm mật khẩu và tạo/xác minh JWT |
| Triển khai | Vercel | Phục vụ frontend và API theo cấu hình của dự án |

Đây là ứng dụng **JavaScript**, không phải TypeScript: các file chính có phần mở rộng `.js` và `.jsx`; cấu hình không khai báo bộ biên dịch TypeScript.

## 2. Cấu trúc thư mục và ý nghĩa

| Thư mục/tệp | Ý nghĩa trong dự án |
|---|---|
| `frontend/` | Mã giao diện React, file HTML gốc và cấu hình Vite riêng cho frontend. |
| `frontend/src/components/` | Các phần giao diện theo chức năng, ví dụ quản lý giao dịch, ngân sách, ví, tiết kiệm và thống kê. |
| `frontend/src/lib/` | Hàm dùng chung cho giao diện. `goiApi.js` gom việc gọi API, xử lý lỗi, định dạng tiền và ngày. |
| `backend/` | Mã máy chủ Express. |
| `backend/config/` | Thiết lập và kết nối hạ tầng, hiện có cấu hình kết nối MySQL. |
| `backend/middleware/` | Hàm trung gian chạy trước hoặc giữa các bước xử lý request, đặc biệt là xác thực JWT và quyền quản trị. |
| `backend/routes/` | Khai báo các API endpoint theo nhóm chức năng. |
| `backend/services/` | Nghiệp vụ dùng chung, như tính toán thống kê, dự báo, gợi ý ngân sách và nạp dữ liệu mẫu. |
| `backend/utils/` | Hàm tiện ích tổng quát, ví dụ xử lý ngày theo múi giờ Việt Nam và lớp lỗi HTTP. |
| `database/` | Schema tạo bảng, migration cập nhật schema đã triển khai và hướng dẫn database. |
| `docs/` | Báo cáo, ghi chú kỹ thuật và sơ đồ dữ liệu. |
| `data/` | Có các file dữ liệu/bản demo, trong đó có `finance.db` và các file SQLite đi kèm. Đây không phải cấu hình database mà backend hiện dùng. |
| `api/index.js` | Lớp tiếp nhận request khi triển khai API theo kiểu Vercel Function, sau đó chuyển đường dẫn về Express. |
| `package.json` | Khai báo scripts và dependency của dự án. |
| `package-lock.json` | Khóa cây dependency đã cài để các lần cài đặt dùng phiên bản nhất quán hơn. |
| `vercel.json` | Cấu hình build, function và rewrite đường dẫn khi deploy Vercel. |

### Vì sao chia thành `config`, `middleware`, `routes`, `services`, `utils`?

- **`config` — cài đặt/đầu nối:** đặt phần phụ thuộc vào môi trường như cấu hình kết nối MySQL. Tách riêng giúp thay đổi cấu hình mà không phải tìm và sửa ở mọi route.
- **`middleware` — kiểm tra hoặc bổ sung cho request:** xác thực phiên, kiểm tra quyền, gắn thông tin người dùng vào request. Các route cần đăng nhập có thể dùng lại cùng middleware.
- **`routes` — cửa ngõ API:** định nghĩa URL, HTTP method và quy trình xử lý yêu cầu của một nhóm chức năng.
- **`services` — nghiệp vụ có thể dùng chung:** xử lý những phép tính hoặc quy trình không nên gắn chặt với một URL cụ thể. Chẳng hạn nhiều màn hình có thể sử dụng cùng kết quả phân tích tài chính.
- **`utils` — công cụ nhỏ, dùng nhiều nơi:** gom những hàm có mục đích tổng quát như định dạng/nghiệm thu ngày hoặc biểu diễn lỗi.

Đây là một cách phân lớp để người đọc biết nên tìm ở đâu. Nó không có nghĩa là mọi ứng dụng bắt buộc phải dùng chính xác các tên thư mục này.

## 3. Một số cú pháp JavaScript quan trọng

### 3.1 `import` và `export`

Các file được chia thành module. Module xuất hàm hoặc giá trị để file khác dùng:

```js
// Một module có thể xuất nhiều hàm có tên
export function layNgayHomNayVN() {
  // ...
}

// File khác nhập đúng hàm cần dùng
import { layNgayHomNayVN } from '../utils/tienIchNgay.js';
```

`export default` thường dùng khi module có một giá trị chính, như một Express router. Dùng module giúp giảm việc gom toàn bộ mã vào một file lớn.

Trong `package.json`, `"type": "module"` cho Node.js biết dùng hệ thống module chuẩn `import`/`export`, thay vì cú pháp CommonJS `require`.

### 3.2 `const`, `let`, arrow function và template string

- `const` dùng khi không gán lại biến; phần lớn khai báo trong dự án dùng cách này.
- `let` dùng khi giá trị biến sẽ thay đổi.
- Arrow function (`(...) => ...`) là cách viết hàm ngắn, thường dùng cho callback trong Express, `map`, `filter` và các thao tác bất đồng bộ.
- Template string dùng dấu `` ` `` để chèn biến bằng `${...}`:

```js
const duongDan = `/api/transactions/${maGiaoDich}`;
```

Các cú pháp này làm mã ngắn hơn; chúng không tự động làm chương trình nhanh hoặc an toàn hơn.

### 3.3 Object destructuring và `req.body ?? {}`

```js
const { email, mat_khau } = req.body ?? {};
```

- Destructuring lấy các trường cần thiết từ object.
- `?? {}` dùng object rỗng nếu giá trị bên trái là `null` hoặc `undefined`.
- Sau đó code vẫn phải kiểm tra kiểu và tính hợp lệ của từng trường; mặc định object rỗng không thay thế cho validate.

### 3.4 `async` / `await` và Promise

Đọc database và gọi mạng là công việc có thể mất thời gian. Các hàm này thường trả về Promise; `await` giúp đợi kết quả trước khi xử lý tiếp mà không chặn toàn bộ tiến trình Node.js:

```js
const dsNguoiDung = await truyVan('SELECT id FROM nguoi_dung WHERE email = ?', [email]);
```

`async` cho phép dùng `await` trong hàm. Trong route Express, lỗi của đoạn này thường được chuyển đến error handler bằng `next(loi)`.

### 3.5 `map`, `filter`, `reduce` và `Map`

Đây là các công cụ thao tác với danh sách:

- `map`: chuyển mỗi phần tử thành một giá trị mới.
- `filter`: giữ lại các phần tử thỏa điều kiện.
- `reduce`: gộp danh sách thành một kết quả, ví dụ tính tổng.
- `Map`: cấu trúc lưu cặp khóa/giá trị; trong code được dùng để tra ID danh mục theo tên.

Ví dụ trong ứng dụng tạo danh sách lựa chọn hoặc tổng hợp số liệu. Nên nhớ phép tính tổng tiền chỉ có ý nghĩa khi danh sách đầu vào và kỳ thời gian đã được lọc đúng.

### 3.6 Optional chaining `?.`

Ví dụ: `nguoiDung?.quyen_han?.la_pro`. Nếu một phần ở giữa chưa có giá trị, JavaScript trả về `undefined` thay vì phát sinh lỗi truy cập thuộc tính. Đây là cú pháp tiện lợi, nhưng không nên dùng để che khuất dữ liệu bắt buộc bị thiếu.

### 3.7 HTTP và REST API

REST là cách thiết kế API xoay quanh tài nguyên và các HTTP method thông dụng:

| Method | Ý nghĩa thường gặp | Ví dụ trong dự án |
|---|---|---|
| `GET` | Đọc dữ liệu | Lấy danh sách giao dịch |
| `POST` | Tạo dữ liệu hoặc yêu cầu xử lý | Tạo giao dịch |
| `PUT` | Cập nhật dữ liệu | Sửa giao dịch |
| `DELETE` | Xóa dữ liệu | Xóa giao dịch |

Một số mã trạng thái HTTP thường gặp trong code: `200` thành công, `201` tạo thành công, `400` dữ liệu không hợp lệ, `401` chưa xác thực, `403` không đủ quyền, `404` không tìm thấy và `500` lỗi máy chủ. Frontend dựa vào response để hiển thị dữ liệu hoặc thông báo lỗi phù hợp.

## 4. Frontend: React, JSX và trạng thái giao diện

### Component là gì?

Component là một phần giao diện có tên, có thể nhận dữ liệu đầu vào và có thể được tái sử dụng. Ví dụ, `QuanLyGiaoDich` tập trung vào giao dịch còn `QuanLyNganSach` tập trung vào ngân sách. `App.jsx` là component gốc điều phối trạng thái chung và các khu vực giao diện.

### JSX

JSX cho phép viết cấu trúc trông gần giống HTML ngay trong JavaScript:

```jsx
return <button onClick={xuLyThem}>Thêm giao dịch</button>;
```

JSX không phải HTML được trình duyệt đọc trực tiếp. Vite và React plugin xử lý nó khi chạy/build dự án. Trong JSX, biểu thức JavaScript được đặt trong `{...}`; danh sách thường được dựng bằng `.map(...)` và mỗi phần tử cần `key` ổn định để React nhận biết phần tử khi cập nhật.

### Hooks quan trọng

- `useState`: lưu trạng thái thay đổi theo tương tác, ví dụ nội dung form, thông báo lỗi hoặc danh sách vừa tải.
- `useEffect`: chạy hiệu ứng phụ như tải dữ liệu khi component xuất hiện hoặc đồng bộ giao diện với `localStorage`.
- `useCallback`: giữ tham chiếu hàm ổn định khi truyền hàm qua component hoặc dùng trong dependency của effect.
- `useMemo`: tránh tính lại một giá trị dẫn xuất nếu các đầu vào chưa đổi.
- `useRef`: giữ một tham chiếu không cần gây render lại, ví dụ lưu phần tử giao diện cần trả lại focus.

Một nguyên tắc dễ nhớ: **trạng thái thay đổi thì React render lại giao diện**. Không nên sửa trực tiếp dữ liệu state như sửa một object bình thường; cần tạo giá trị mới qua hàm cập nhật state.

### Gọi API

`frontend/src/lib/goiApi.js` gom logic gọi `fetch`, chuyển JSON response thành dữ liệu và tạo `LoiApi` khi server trả lỗi. Cách gom này giúp các component không phải tự viết lại cùng một đoạn xử lý lỗi.

Mặc định frontend gọi đường dẫn `/api/...`. Trong phát triển, Vite proxy các đường dẫn `/api` sang Express tại cổng `3000`; khi triển khai cùng domain, frontend cũng gọi API dưới `/api`.

### Giao diện và biểu đồ

Tailwind CSS cung cấp các class tiện ích như `flex`, `gap-2`, `text-sm`, `dark:`. Người phát triển ghép các class ngay trên JSX thay vì phải viết một selector CSS riêng cho mọi thành phần.

Dự án **không khai báo thư viện vẽ biểu đồ chuyên dụng**. Các biểu đồ trong `BieuDo.jsx` được dựng bằng SVG và dữ liệu React. SVG là đồ họa vector trong trình duyệt; các hình chữ nhật, đường thẳng và hình tròn được tạo từ dữ liệu. Vì vậy không cần thêm chart dependency cho những biểu đồ hiện có, đổi lại một số phép tính vị trí và tỷ lệ phải do dự án tự viết.

## 5. Backend: Express và cách request đi qua hệ thống

### `app.js` và `server.js`

- `backend/app.js` tạo ứng dụng Express, gắn middleware, khai báo các route và xử lý lỗi.
- `backend/server.js` khởi tạo backend, mở cổng HTTP khi chạy như máy chủ độc lập và đóng pool database khi nhận tín hiệu tắt.
- `api/index.js` đưa cùng Express app vào Vercel Function; đây là một điểm vào khác nhau cho môi trường triển khai.

Việc tách hai file giúp phần khai báo ứng dụng có thể dùng lại mà không bắt buộc phải tự mở một cổng HTTP. Điều này hữu ích khi cùng ứng dụng chạy local và chạy trên nền tảng serverless.

### Middleware Express

Middleware có dạng hàm nhận `req`, `res`, `next`:

- `req`: request đến, gồm URL, header, body và thông tin request.
- `res`: công cụ tạo response gửi lại.
- `next()`: chuyển sang middleware/route tiếp theo.
- `next(error)`: chuyển lỗi đến error handler.

Trong dự án, `express.json()` đọc JSON body, `cors()` cấu hình chia sẻ request giữa origin, còn `yeuCauDangNhap` kiểm tra token và nạp thông tin người dùng trước khi route xử lý.

### Router và endpoint

`express.Router()` tạo nhóm route nhỏ. `app.js` gắn từng router vào tiền tố như `/api/auth`, `/api/budgets` hoặc `/api/admin`. Ví dụ router giao dịch dùng `GET /transactions`, `POST /transactions`, `PUT /transactions/:id` và `DELETE /transactions/:id`.

`:id` là một tham số đường dẫn, còn `req.query` chứa tham số truy vấn như bộ lọc ngày/trang; `req.body` thường chứa dữ liệu JSON gửi khi tạo hoặc sửa.

### Vì sao route dùng `try/catch` và `next(loi)`?

Truy vấn database là bất đồng bộ, có thể thất bại. `try/catch` cho phép route chuyển lỗi đến một nơi xử lý tập trung thay vì làm request bị treo. Error handler cuối `app.js` biến lỗi nghiệp vụ `LoiHttp` thành mã trạng thái tương ứng; lỗi không dự kiến được ghi log và trả thông báo chung cho client, tránh đưa chi tiết nội bộ ra giao diện.

## 6. Database và các khái niệm SQL

### Cơ sở dữ liệu quan hệ

MySQL là database quan hệ: dữ liệu chia thành bảng; mỗi hàng là một bản ghi, mỗi cột là một thuộc tính. Các bảng nối với nhau bằng ID và khóa ngoại.

Ví dụ:

- `nguoi_dung`: tài khoản.
- `vi_tien`: các nguồn tiền của tài khoản.
- `danh_muc`: nhóm thu nhập/chi tiêu.
- `giao_dich`: khoản thu hoặc chi, liên kết đến người dùng, ví và danh mục.
- `ngan_sach`, `muc_tieu_tiet_kiem`, `khoan_vay_no`: các phần nghiệp vụ khác.

Trong `schema.sql`, `PRIMARY KEY` định danh một hàng; `AUTO_INCREMENT` tự tăng ID; `FOREIGN KEY` bảo vệ quan hệ giữa bảng; `UNIQUE` ngăn trùng giá trị cần duy nhất, chẳng hạn email; `INDEX` hỗ trợ tìm kiếm theo những cột thường lọc.

`DECIMAL(15,2)` được dùng cho số tiền. Kiểu số thập phân phù hợp hơn số thực nhị phân (`FLOAT`) khi lưu giá trị tiền có phần lẻ, vì cách biểu diễn số thực nhị phân có thể gây sai số làm tròn.

### Vì sao dùng câu SQL có dấu `?`

Code truy vấn dùng mẫu:

```js
truyVan('SELECT id FROM nguoi_dung WHERE email = ?', [email]);
```

`?` là placeholder; `mysql2` truyền giá trị riêng với cấu trúc câu SQL. Đây là prepared/parameterized query pattern: tránh nối trực tiếp dữ liệu người dùng vào câu SQL và giúp giảm nguy cơ SQL injection. Các giá trị đầu vào vẫn phải được validate; placeholder không thay thế kiểm tra nghiệp vụ.

### Connection pool và transaction

- **Connection pool** giữ một nhóm kết nối để các request dùng lại, tránh mở kết nối mới cho mọi câu SQL. Dự án giới hạn pool mặc định ở 5 kết nối; giới hạn nhỏ có ích khi một dịch vụ serverless có nhiều instance.
- **Transaction** gom nhiều thao tác thành một đơn vị. Ví dụ thêm một khoản chi cần chèn giao dịch và trừ số dư ví. Nếu một bước thất bại, `ROLLBACK` hủy thay đổi; nếu mọi bước thành công, `COMMIT` lưu lại. Điều này bảo vệ tính nhất quán giữa lịch sử và số dư.
- `SELECT ... FOR UPDATE` khóa hàng ví trong transaction khi tính lại số dư, giúp tránh hai thao tác đồng thời cùng đọc một số dư cũ rồi ghi đè kết quả.

### Tạo schema và migration

`database/schema.sql` mô tả schema cơ sở. Migration là script cập nhật một database đã tồn tại, ví dụ thêm cột hoặc bảng mới. Với production, cần áp dụng migration/schema theo hướng dẫn tương ứng; code backend kiểm tra môi trường Vercel và không tự chạy toàn bộ schema tại đó.

## 7. Thư viện đã khai báo trong `package.json`

Phiên bản dưới đây là **dải phiên bản khai báo** trong `package.json` (ký hiệu `^` cho phép cập nhật trong cùng phạm vi tương thích theo quy tắc semver). Phiên bản cài cụ thể được khóa trong `package-lock.json`.

### Dependencies

| Thư viện | Dải phiên bản | Vai trò trong dự án |
|---|---:|---|
| `react` | `^19.0.1` | Thư viện xây component và quản lý giao diện. |
| `react-dom` | `^19.0.1` | Gắn ứng dụng React vào DOM của trang web. |
| `vite` | `^8.3.0` | Máy chủ phát triển và công cụ build frontend. |
| `@vitejs/plugin-react` | `^6.1.1` | Tích hợp hỗ trợ React/JSX vào Vite. |
| `tailwindcss` | `^4.3.3` | Framework CSS theo utility class. |
| `@tailwindcss/vite` | `^4.3.3` | Plugin đưa Tailwind CSS vào quá trình Vite. |
| `express` | `^4.21.2` | Tạo server HTTP, middleware và API routes. |
| `mysql2` | `^3.14.0` | Kết nối MySQL; dự án dùng API Promise. |
| `dotenv` | `^17.2.3` | Đọc cấu hình local từ `.env` vào `process.env`. |
| `cors` | `^2.8.5` | Cấu hình CORS cho request giữa các origin. |
| `express-rate-limit` | `^8.7.6` | Giới hạn số request theo IP cho nhóm xác thực và toàn bộ API. |
| `bcryptjs` | `^3.0.2` | Băm và so sánh mật khẩu bằng bcrypt. |
| `jsonwebtoken` | `^9.0.2` | Ký và xác minh JSON Web Token. |
| `lucide-react` | `^0.546.0` | Cung cấp các icon dạng React component. |
| `fflate` | `^0.8.4` | Nén các phần XML thành file `.xlsx`; code tự tạo cấu trúc workbook thay vì dùng thư viện spreadsheet đầy đủ. |

### Dev dependency

| Thư viện | Dải phiên bản | Vai trò |
|---|---:|---|
| `concurrently` | `^9.1.2` | Chạy lệnh frontend và backend đồng thời trong lúc phát triển. |
| `vitest` | `^5.1.2` | Chạy kiểm thử đơn vị cho tiện ích ngày, JWT, xuất báo cáo, dự báo ngân sách và định dạng tiền. |

Các API như `fetch`, `URLSearchParams`, `Intl`, `Date`, `Map`, `Buffer` và `node:crypto` được cung cấp bởi môi trường trình duyệt/Node.js, không phải dependency npm trong danh sách trên.

### Vì sao chọn các thư viện này?

- React phù hợp để chia giao diện thành các phần độc lập và quản lý thay đổi trạng thái.
- Vite cung cấp cách chạy/build frontend gọn và có proxy `/api` cho môi trường local.
- Express cung cấp cách khai báo route và middleware trực tiếp, phù hợp với cấu trúc API của dự án.
- `mysql2/promise` cho phép dùng `async`/`await` với MySQL và transaction.
- `bcryptjs` xử lý mật khẩu bằng hash một chiều; mật khẩu thật không nên lưu dạng văn bản đọc được.
- JWT cho phép server kiểm tra danh tính qua token có chữ ký.
- `lucide-react` giúp tái sử dụng icon nhất quán mà không phải tự vẽ từng icon.
- `fflate` chỉ làm công việc nén ZIP cần cho `.xlsx`, tránh phụ thuộc một thư viện bảng tính lớn hơn khi định dạng xuất hiện tại được tạo thủ công.

## 8. Xác thực, bảo mật và cấu hình môi trường

### Băm mật khẩu

Khi đăng ký, dự án băm mật khẩu bằng bcrypt trước khi lưu vào `mat_khau_ma_hoa`. Khi đăng nhập, `bcrypt.compare` so mật khẩu nhập với hash. Băm mật khẩu không giống mã hóa hai chiều: thông thường server không giải mã hash để biết lại mật khẩu gốc.

### JWT và cookie

Sau đăng nhập, backend ký JWT chứa định danh người dùng và email. Token được đặt trong cookie `sid` có `HttpOnly`, `SameSite=Lax`, và khi production có `Secure`. `HttpOnly` ngăn JavaScript phía trang đọc trực tiếp cookie; `Secure` chỉ gửi cookie qua HTTPS.

Middleware đọc token, xác minh chữ ký/hạn dùng, tìm user trong MySQL và kiểm tra trạng thái tài khoản. Route chỉ được bảo vệ khi gắn middleware tương ứng; một endpoint công khai không tự được bảo vệ chỉ vì các route khác có đăng nhập.

Mã nguồn cũng có nhánh tương thích token trong header `Authorization: Bearer ...`. Frontend hiện gọi `fetch` qua helper chung; cookie phiên là cơ chế chính được mô tả trong code.

### Biến môi trường

Các giá trị nhạy cảm hoặc khác nhau giữa môi trường được đọc từ `process.env`, chẳng hạn `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAILS`, thông tin OAuth Google và khóa VNPay. Local thường đặt trong `.env`; `.env.example` là mẫu tên biến, không nên chứa secret thật.

Không đặt mật khẩu database, khóa ký JWT hoặc secret OAuth/VNPay vào biến `VITE_...`: biến Vite có thể được đóng gói vào mã frontend mà trình duyệt tải xuống.

**Lưu ý khi triển khai:** code xác thực có giá trị JWT mặc định phục vụ môi trường phát triển, trong khi `app.js` yêu cầu `JWT_SECRET` khi chạy Vercel. Production phải cấu hình secret riêng, ngẫu nhiên và đủ mạnh; không dựa vào giá trị mặc định.

### Google OAuth và VNPay

- Google OAuth dùng luồng redirect: backend tạo `state` ngẫu nhiên, gửi người dùng đến Google, kiểm tra `state` ở callback rồi đổi `code` lấy thông tin tài khoản. Email phải được Google xác minh trước khi liên kết/tạo tài khoản nội bộ.
- VNPay dùng URL thanh toán có chữ ký HMAC-SHA512. Backend kiểm tra chữ ký và số tiền ở IPN trước khi đánh dấu đơn hàng đã thanh toán/cấp Pro. Trang quay về của trình duyệt không nên được coi là bằng chứng thanh toán thay cho IPN đã kiểm chứng.
- Đây là tích hợp cần thông tin merchant và biến môi trường hợp lệ; không dùng khóa sandbox cho giao dịch thật.

## 9. Nghiệp vụ chính được thể hiện trong mã nguồn

- Quản lý tài khoản: đăng ký, đăng nhập, đăng xuất, cập nhật hồ sơ và đổi mật khẩu.
- Quản lý ví/nguồn tiền, danh mục và lịch sử chuyển tiền nội bộ.
- Quản lý giao dịch thu/chi, lọc theo ngày/loại/ví/danh mục, tìm kiếm và phân trang.
- Quản lý hạn mức ngân sách, gợi ý phân bổ và theo dõi chi tiêu.
- Quản lý mục tiêu tiết kiệm, khoản vay/nợ và các đợt thanh toán.
- Thống kê xu hướng, biểu đồ và xuất báo cáo CSV/XLSX.
- Thử thách tiết kiệm và huy hiệu.
- Gói Free/Pro, thời hạn quyền sử dụng, lượt xem quảng cáo minh họa, thanh toán VNPay và chức năng quản trị.

Một ví dụ về quy tắc nghiệp vụ quan trọng: khi ghi khoản chi, backend xác minh ví/danh mục thuộc đúng người dùng, kiểm tra số dư, rồi cập nhật giao dịch và ví trong cùng transaction. Giao diện có kiểm tra dữ liệu để trải nghiệm thuận tiện, nhưng kiểm tra quyết định vẫn phải nằm ở backend vì client có thể bị sửa đổi.

## 10. Cách chạy và các lệnh dự án cung cấp

Từ thư mục gốc:

```bash
npm install
npm run dev
```

- `npm install`: cài các dependency theo manifest và lockfile.
- `npm run dev`: chạy đồng thời frontend và backend nhờ `concurrently`.
- `npm run dev:frontend`: chạy Vite; cấu hình đặt cổng `5173`.
- `npm run dev:backend`: chạy `backend/server.js` với chế độ theo dõi file của Node.js.
- `npm run build`: build frontend vào `frontend/dist`.
- `npm start`: khởi động backend.
- `npm run preview`: xem thử bản build frontend bằng Vite preview.

Backend cần MySQL và các biến kết nối phù hợp. Hãy xem `README.md` và `.env.example` để chuẩn bị môi trường; không đưa nội dung `.env` có secret lên Git.

## 11. Những điểm cần hiểu đúng khi đọc repository này

1. **Backend hiện kết nối MySQL.** Điều này thể hiện trong dependency `mysql2`, cấu hình `backend/config/ketNoiCoSoDuLieu.js` và schema `database/schema.sql`.
2. **Không còn thư mục `data/` chứa SQLite trong mã nguồn hiện tại.** Backend chỉ dùng MySQL; nếu thấy `finance.db` ở máy cá nhân thì đó là tệp cũ, không thuộc luồng chạy hiện tại.
3. **Schema hiện có 20 bảng.** `database/README.md` đã được cập nhật đúng 20 bảng, gồm cả `tai_khoan_lien_ket` (OAuth Google) và `ma_dat_lai_mat_khau`. Sơ đồ khớp schema nằm tại `docs/diagrams/erd_tu_schema.mmd`; hai file ERD còn lại chỉ là bản nháp theo template.
4. **Đã có script `npm test` (Vitest) và CI GitHub Actions**; chưa có ESLint/Prettier. Bộ test hiện phủ tiện ích ngày, JWT, xuất báo cáo, dự báo ngân sách và định dạng tiền/ngày ở frontend.
5. **Tên thư mục chỉ là quy ước tổ chức.** Ví dụ, code phân tích trong `services` vẫn có thể gọi database; điều quan trọng là hiểu trách nhiệm và hướng phụ thuộc trong từng trường hợp, không nên giả định mọi codebase áp dụng phân lớp giống hệt nhau.

## 12. Tóm tắt kiến thức nền nên nắm sau khi đọc dự án

1. JavaScript module dùng `import`/`export` để chia file.
2. JSX mô tả giao diện; React state điều khiển phần giao diện thay đổi.
3. Frontend và backend trao đổi qua HTTP request/response, thường mang JSON.
4. Express route chọn hành động theo URL và HTTP method; middleware dùng để xử lý bước chung.
5. SQL đọc/ghi dữ liệu quan hệ; placeholder `?` tách dữ liệu khỏi cấu trúc SQL.
6. Khóa chính, khóa ngoại, unique index và transaction bảo vệ tính toàn vẹn dữ liệu.
7. Password hash, JWT, cookie an toàn và quyền truy cập là các khái niệm xác thực khác nhau nhưng phối hợp với nhau.
8. Biến môi trường giúp tách cấu hình khỏi mã nguồn, đặc biệt là secret.
9. Chia mã theo component, route, service, config và utility giúp tìm kiếm, tái sử dụng và bảo trì dễ hơn.
10. Kiểm tra dữ liệu ở giao diện giúp trải nghiệm tốt; kiểm tra ở server mới là lớp bảo vệ đáng tin cậy.

### Tài liệu/mã nguồn tham chiếu

- [README.md](../README.md)
- [package.json](../package.json)
- [frontend/src/App.jsx](../frontend/src/App.jsx)
- [frontend/src/lib/goiApi.js](../frontend/src/lib/goiApi.js)
- [backend/app.js](../backend/app.js)
- [backend/config/ketNoiCoSoDuLieu.js](../backend/config/ketNoiCoSoDuLieu.js)
- [backend/middleware/xacThucJwt.js](../backend/middleware/xacThucJwt.js)
- [backend/routes/giaoDichRoutes.js](../backend/routes/giaoDichRoutes.js)
- [backend/services/phanTichTaiChinh.js](../backend/services/phanTichTaiChinh.js)
- [backend/utils/tienIchNgay.js](../backend/utils/tienIchNgay.js)
- [database/schema.sql](../database/schema.sql)
