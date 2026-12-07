-- =====================================================================
-- SEED DATA: DU LIEU MAU KHOI TAO HE THONG
-- =====================================================================

-- 1. Admins
INSERT INTO admins (id, username, email, password_hash, full_name, role_level) VALUES
(1, 'admin', 'admin@giasu.vn', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Quản Trị Viên Hệ Thống', 'superadmin')
ON CONFLICT (id) DO NOTHING;

-- 2. Users (Người tìm gia sư / Phụ huynh)
INSERT INTO users (id, email, password_hash, full_name, phone, preferred_province, preferred_district, latitude, longitude) VALUES
(1, 'phuhuynh_hung@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Phan Khánh Hưng', '0901234567', 'Hà Nội', 'Cầu Giấy', 21.033333, 105.783333),
(2, 'me_mai@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Trần Thị Mai', '0912345678', 'Hà Nội', 'Đống Đa', 21.018056, 105.829444),
(3, 'tutor_minh@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Nguyễn Hoàng Minh', '0987654321', 'Hà Nội', 'Ba Đình', 21.033889, 105.814167),
(4, 'tutor_lan@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Lê Ngọc Phương Lan', '0933445566', 'Hà Nội', 'Cầu Giấy', 21.040000, 105.790000),
(5, 'tutor_ducanh@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Vũ Đức Anh', '0977889900', 'Hà Nội', 'Hai Bà Trưng', 21.008333, 105.852778),
(6, 'user_applicant@gmail.com', '$2b$10$w8TKnVb3R49P3L7YfU8Q7O.m3t5pWjS7X8h0B9N6y5v2e3r4t5y6u', 'Đặng Thùy Trang', '0922334455', 'Hà Nội', 'Tây Hồ', 21.066667, 105.816667)
ON CONFLICT (id) DO NOTHING;

-- 3. Tutors (Đã được duyệt làm gia sư)
INSERT INTO tutors (id, user_id, headline, bio, education, experience_years, id_card_number, latitude, longitude, address_province, address_district, address_detail, status) VALUES
(1, 3, 'Thủ khoa Đại học Bách Khoa - Chuyên luyện thi Toán 10, 11, 12 & ĐGNL', 'Kinh nghiệm 4 năm dạy kèm toán tư duy, toán THPT quốc gia. Phương pháp trực quan, hiểu bản chất.', 'Cử nhân CNTT - ĐH Bách Khoa Hà Nội (GPA 3.8/4.0)', 4, '001201004567', 21.033889, 105.814167, 'Hà Nội', 'Ba Đình', 'Số 18 Đội Cấn', 'active'),
(2, 4, 'IELTS 8.5 - Giảng dạy Tiếng Anh giao tiếp & Luyện thi chứng chỉ quốc tế', 'Từng du học sinh UK, nhận dạy tiếng Anh phát âm chuẩn, ngữ pháp ứng dụng và chứng chỉ IELTS/TOEIC cấp tốc.', 'Thạc sĩ Ngôn ngữ Anh - ĐH Quốc Gia Hà Nội', 5, '001202008912', 21.040000, 105.790000, 'Hà Nội', 'Cầu Giấy', 'Tòa FPT, Duy Tân', 'active'),
(3, 5, 'Gia sư Vật Lý & Hóa Học cấp 2, cấp 3 - Giáo viên trường chuyên', 'Nhiệt tình, kiên nhẫn với học sinh mất gốc, nâng cao điểm số từ 5 lên 8+ sau 2 tháng.', 'Sư phạm Vật lý - ĐH Sư Phạm Hà Nội', 3, '001203001234', 21.008333, 105.852778, 'Hà Nội', 'Hai Bà Trưng', 'Phố Huế, Hai Bà Trưng', 'surrender_pending')
ON CONFLICT (id) DO NOTHING;

-- 4. Tutor Listings (1 tin duy nhất cho mỗi gia sư)
INSERT INTO tutor_listings (id, tutor_id, title, subjects, teaching_format, hourly_rate, current_students_count, rating_score, review_count, is_visible) VALUES
(1, 1, 'Luyện Thi Toán Chuyên & THPT Quốc Gia - Cam Kết Tiến Bộ Rõ Rệt', '["Toán THPT", "Toán Lớp 9", "Toán Tư Duy", "Đánh Giá Năng Lực"]'::jsonb, 'both', 250000, 6, 4.9, 38, TRUE),
(2, 2, 'Tiếng Anh Toàn Diện: IELTS 7.0+ & Giao Tiếp Chuẩn Bản Xứ', '["Tiếng Anh", "IELTS", "Giao Tiếp", "Ngữ Pháp"]'::jsonb, 'both', 300000, 8, 5.0, 45, TRUE),
(3, 3, 'Vật Lý & Hóa Học Cấp 2, Cấp 3 - Lấy Lại Căn Bản Siêu Nhanh', '["Vật Lý", "Hóa Học", "Khoa Học Tự Nhiên"]'::jsonb, 'offline', 200000, 4, 4.8, 19, TRUE)
ON CONFLICT (id) DO NOTHING;

-- 5. Đơn nộp đăng ký gia sư mẫu (đang chờ duyệt và bị từ chối kèm khóa 24h)
INSERT INTO tutor_applications (id, user_id, full_name, phone, headline, bio, education, experience_years, id_card_number, subjects, teaching_format, hourly_rate, latitude, longitude, address_province, address_district, address_detail, status, rejection_checklist, rejection_note, cooldown_until) VALUES
(1, 6, 'Đặng Thùy Trang', '0922334455', 'Gia sư Ngữ Văn Cấp 2, Cấp 3 & Luyện viết văn biểu cảm', 'Đam mê truyền cảm hứng văn học, giúp học sinh mở rộng vốn từ.', 'Đại học Khoa học Xã hội và Nhân văn Hà Nội', 2, '001204005678', '["Ngữ Văn", "Văn 9 Lên 10", "Tiếng Việt"]'::jsonb, 'online', 180000, 21.066667, 105.816667, 'Hà Nội', 'Tây Hồ', 'Âu Cơ, Quảng An', 'pending', '[]'::jsonb, NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- 6. Đơn từ bỏ làm gia sư mẫu (Gia sư Vũ Đức Anh gửi đơn từ bỏ)
INSERT INTO surrender_requests (id, tutor_id, user_id, reason, status) VALUES
(1, 3, 5, 'Tôi bận công việc gia đình và chuyển công tác nên tạm dừng nhận dạy học sinh mới.', 'pending')
ON CONFLICT (id) DO NOTHING;

-- 7. Hội thoại Chat mẫu
INSERT INTO conversations (id, user_id, tutor_id, listing_id, status) VALUES
(1, 1, 1, 1, 'normal'),
(2, 1, 3, 3, 'read_only')
ON CONFLICT (id) DO NOTHING;

INSERT INTO messages (conversation_id, sender_type, sender_id, content, created_at) VALUES
(1, 'user', 1, 'Chào thầy Minh, em muốn tìm gia sư Toán cho con đang học lớp 11.', NOW() - INTERVAL '2 hours'),
(1, 'tutor', 3, 'Chào bạn, mình có thể dạy cả Online và Offline tại khu vực Cầu Giấy, Ba Đình. Bạn muốn lịch học vào những buổi nào?', NOW() - INTERVAL '1 hour 45 minutes'),
(1, 'user', 1, 'Dạ tối thứ 3 và thứ 6 từ 19h30 được không ạ?', NOW() - INTERVAL '1 hour 30 minutes'),
(2, 'user', 1, 'Thầy Anh ơi còn nhận kèm môn Lý 10 không ạ?', NOW() - INTERVAL '3 hours'),
(2, 'tutor', 5, 'Chào bạn, hiện tại mình đang có việc bận nên chuẩn bị ngưng nhận lớp một thời gian nhé.', NOW() - INTERVAL '2 hours 30 minutes');
