# 🎓 Sàn Tìm Kiếm Gia Sư Phong Cách Shopee (Tutor Finding Platform)

Dự án website tìm kiếm gia sư có giao diện và trải nghiệm tương tự **Shopee**, danh mục hiển thị các **Gia sư đăng tin nhận dạy** kèm bản đồ tương tác **Leaflet.js**, chat thời gian thực **Socket.IO**, kiến trúc phân quyền 3 cấp độc lập và cơ sở dữ liệu **PostgreSQL**.

---

## 🌟 1. Tổng quan Kiến trúc & Tính năng Đáp ứng Yêu cầu

### 🛡️ Phân quyền & Kiến trúc Database 3 cấp độc lập
- **3 bảng riêng biệt**: `admins`, `users` (người tìm gia sư / phụ huynh), `tutors` (gia sư).
- **Mặc định khi đăng ký**: Luôn là `users`.
- **Hồ sơ nộp làm Gia sư (`tutor_applications`)**: Form đa mục (Bằng cấp, CCCD, kinh nghiệm, môn dạy, hình thức dạy, mức học phí, tọa độ vị trí khai báo).
- **Cơ chế từ chối kèm Checklist & Khóa 24h**:
  - Khi Admin từ chối hồ sơ (hoặc yêu cầu đổi vị trí), Admin tích chọn cụ thể các tiêu chuẩn chưa đạt (bằng cấp mờ, CCCD sai, vị trí sai...).
  - Hệ thống ghi nhận checklist và **tự động khóa quyền nộp lại trong đúng 24 giờ** (`cooldown_until`). Người dùng khi nộp lại sẽ nhận thông báo đếm ngược thời gian còn lại kèm danh sách lỗi cần sửa.
- **Quy trình từ bỏ làm Gia sư (`surrender_requests`)**:
  - Gia sư gửi yêu cầu từ bỏ để quay lại làm Người dùng.
  - **Trong lúc chờ Admin duyệt**: Tin đăng vẫn hiển thị bình thường; đoạn chat với học viên tự động chuyển sang chế độ **Chỉ đọc (Read-only)**.
  - **Sau khi Admin duyệt**: Hệ thống ẩn toàn bộ tin đăng của gia sư (`is_visible = false`), bảo lưu toàn bộ lịch sử trong DB; đoạn chat bị ẩn hoàn toàn và hiển thị thông báo **"Gia sư không tồn tại"**.

---

### 🛒 Trải nghiệm Sàn Gia sư phong cách Shopee (Shopee-like UI/UX)
- **Tối đa 1 tin đăng duy nhất cho mỗi Gia sư**: Hiển thị đầy đủ môn nhận dạy, hình thức dạy (`Online` / `Offline` / `Cả hai`), học phí VNĐ/giờ, đánh giá sao.
- **Chỉ số uy tín "Số học viên hiện đang kèm/dạy"**:
  - Chỉ tự động tăng khi có **xác nhận 2 chiều** (Học viên gửi yêu cầu học + Gia sư bấm đồng ý nhận dạy).
- **Hộp Chat Shopee Dock (Góc dưới bên phải màn hình)**:
  - Mini card tóm tắt tin đăng của gia sư ở đầu hộp chat (Shopee product preview banner).
  - Chat thời gian thực 2 chiều giữa Học viên và Gia sư.
  - Tự động chuyển banner cảnh báo & khóa nút gửi khi gia sư đang chờ duyệt từ bỏ.
  - Hiển thị thông báo "Gia sư không tồn tại" khi gia sư đã được duyệt từ bỏ hoàn tất.

---

### 🗺️ Bản đồ khu vực Leaflet.js
- Hiển thị tọa độ / ghim vị trí các gia sư được định vị chính xác trong khu vực.
- **Đồng bộ kiểm duyệt vị trí**: Khi gia sư đăng ký hoặc gửi yêu cầu đổi vị trí mới, trong thời gian chờ Admin duyệt, **bản đồ giữ nguyên vị trí cũ**. Chỉ khi Admin bấm duyệt thì tọa độ mới được đồng bộ lên Leaflet.
- **Cơ chế bắt buộc khi từ chối GPS**:
  - Nếu người dùng từ chối cấp quyền GPS trên trình duyệt, hệ thống kích hoạt **hộp thoại bắt buộc người dùng chọn hoặc nhập Tỉnh/Thành phố, Quận/Huyện** để định vị bản đồ và tải danh sách gia sư khu vực đó.

---

## 📂 2. Cấu trúc Thư mục Dự án

```text
tutor-platform/
├── database/
│   ├── schema.sql      # Script DDL PostgreSQL đầy đủ: 3 bảng phân quyền, indexes, trigger 2-way
│   └── seed.sql        # Dữ liệu mẫu khởi tạo (Admins, Users, Tutors, Listings, Chat)
├── server/
│   ├── package.json    # Express, Socket.IO, pg (PostgreSQL), cors, dotenv
│   ├── db.js           # Kết nối PostgreSQL (Pool) + In-memory store song song chuẩn schema
│   ├── server.js       # RESTful API + Socket.IO real-time chat & sự kiện trạng thái
│   ├── .env.example
│   └── .env
├── public/
│   ├── index.html      # Trang chủ Shopee-like, Bản đồ Leaflet, Shopee Chat Dock, Form đăng ký
│   ├── admin.html      # Trang kiểm duyệt Admin (Duyệt hồ sơ, Checklist từ chối, Duyệt vị trí/từ bỏ)
│   ├── css/
│   │   └── style.css   # Tông màu sáng, tối giản, màu cam Shopee đặc trưng (#ee4d2d)
│   └── js/
│       ├── app.js      # Khởi tạo Leaflet, GPS bắt buộc, load card gia sư, lọc môn học/giá
│       ├── chat.js     # Shopee Chat real-time, xử lý Read-only và ẩn khi gia sư từ bỏ
│       └── admin.js    # Logic duyệt hồ sơ, checklist từ chối kèm khóa 24h
└── README.md
```

---

## 🚀 3. Hướng dẫn Cài đặt & Chạy Thử Nghiệm

### Bước 1: Khởi động Backend Node.js
Mở terminal tại thư mục dự án:
```powershell
cd c:\Users\ASUS\Desktop\DoAnCoSo1\tutor-platform\server
npm install
npm start
```

Server sẽ khởi chạy tại cổng mặc định: **`http://localhost:3000`**

### Bước 2: Trải nghiệm Giao diện & Tính năng
1. **Trang chủ sàn gia sư**: Truy cập `http://localhost:3000`
   - Bản đồ Leaflet tự động định vị GPS (hoặc hiển thị modal bắt buộc chọn Tỉnh/Thành - Quận/Huyện nếu bạn bấm chặn GPS trên trình duyệt).
   - Bộ lọc phong cách Shopee: lọc môn học, hình thức Online/Offline, thanh trượt giá, sắp xếp theo học viên nhiều nhất.
   - Thử click nút **"Chat ngay"** trên card gia sư hoặc ghim trên bản đồ để mở Shopee Chat Dock góc dưới phải.
   - Bấm **"Lớp học & Xác nhận"** để xem và test cơ chế xác nhận 2 chiều tăng số học viên tự động.
2. **Trang Quản trị Admin**: Truy cập `http://localhost:3000/admin.html`
   - Xem danh sách hồ sơ đăng ký gia sư.
   - Thử bấm **"Từ chối"**: Tích chọn các lý do trong checklist (bằng cấp mờ, CCCD sai...) -> Hệ thống lập tức kích hoạt khóa nộp lại trong 24 giờ!
   - Duyệt yêu cầu đổi vị trí gia sư -> Bản đồ tự động cập nhật vị trí mới.
   - Duyệt yêu cầu từ bỏ vai trò gia sư -> Tin đăng lập tức bị ẩn, chat chuyển sang "Gia sư không tồn tại".

---

## 🗄️ 4. Hướng dẫn Kết nối PostgreSQL (Khi triển khai CSDL)

Dự án đã tích hợp sẵn cơ chế **Resilient Layer**:
- Khi chưa bật PostgreSQL, hệ thống tự động chạy trên bộ nhớ In-Memory Store chuẩn hóa đầy đủ cấu trúc.
- Khi muốn kết nối PostgreSQL thực tế:
  1. Tạo database trong PostgreSQL: `CREATE DATABASE tutor_db;`
  2. Import file schema và seed data:
     ```bash
     psql -U postgres -d tutor_db -f ../database/schema.sql
     psql -U postgres -d tutor_db -f ../database/seed.sql
     ```
  3. Cập nhật file `server/.env` thông tin database của bạn:
     ```env
     PORT=3000
     DATABASE_URL=postgresql://postgres:mat_khau_cua_ban@localhost:5432/tutor_db
     ```
  4. Khởi động lại server: `npm start`.
