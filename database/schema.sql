-- =====================================================================
-- DATABASE SCHEMA: HE THONG TIM GIA SU PHONG CACH SHOPEE
-- Database: PostgreSQL
-- =====================================================================

-- Bật extension UUID nếu cần
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ---------------------------------------------------------------------
-- 1. HE THONG PHAN QUYEN 3 CAP: 3 BANG DOC LAP
-- ---------------------------------------------------------------------

-- Bảng 1: Quan Tri Vien (Admins)
CREATE TABLE IF NOT EXISTS admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role_level VARCHAR(20) DEFAULT 'superadmin', -- 'superadmin', 'moderator'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Bảng 2: Nguoi Dung (Users - Nguoi tim gia su / Phu huynh / Hoc vien)
-- Khi tao tai khoan moi, mac dinh la Nguoi Dung
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    avatar_url VARCHAR(255) DEFAULT 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
    preferred_province VARCHAR(100),
    preferred_district VARCHAR(100),
    latitude NUMERIC(10, 7),
    longitude NUMERIC(10, 7),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Bảng 3: Gia Su (Tutors)
-- Chi duoc tao sau khi Admin phe duyet ho so dang ky
CREATE TABLE IF NOT EXISTS tutors (
    id SERIAL PRIMARY KEY,
    user_id INT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    headline VARCHAR(255) NOT NULL, -- Tiêu đề ngắn gọn hiển thị
    bio TEXT,
    education TEXT NOT NULL, -- Trình độ học vấn, trường lớp
    experience_years INT DEFAULT 1,
    id_card_number VARCHAR(30) NOT NULL,
    certificate_urls JSONB DEFAULT '[]'::jsonb,
    
    -- Toạ độ vị trí hiện tại đã được Admin duyệt hiển thị trên bản đồ
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    address_province VARCHAR(100) NOT NULL,
    address_district VARCHAR(100) NOT NULL,
    address_detail VARCHAR(255),

    -- Trạng thái gia sư:
    -- 'active': Đang hoạt động bình thường
    -- 'surrender_pending': Đã gửi yêu cầu từ bỏ vai trò, chờ Admin duyệt
    -- 'retired': Admin đã duyệt từ bỏ -> chuyển hoàn toàn về người dùng, ẩn tin đăng
    status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('active', 'surrender_pending', 'retired')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 2. DANG KY GIA SU VA KHOA NOP LAI 24H (TUTOR APPLICATIONS)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tutor_applications (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Hồ sơ đa mục (Multi-field profile form)
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    headline VARCHAR(255) NOT NULL,
    bio TEXT,
    education TEXT NOT NULL,
    experience_years INT DEFAULT 1,
    id_card_number VARCHAR(30) NOT NULL,
    id_card_images JSONB DEFAULT '[]'::jsonb,
    certificates JSONB DEFAULT '[]'::jsonb,
    
    -- Môn nhận dạy & Hình thức
    subjects JSONB NOT NULL, -- e.g. ["Toán", "Vật lý", "Tiếng Anh"]
    teaching_format VARCHAR(20) NOT NULL CHECK (teaching_format IN ('online', 'offline', 'both')),
    hourly_rate NUMERIC(12, 0) NOT NULL, -- VNĐ/giờ

    -- Vị trí đăng ký
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    address_province VARCHAR(100) NOT NULL,
    address_district VARCHAR(100) NOT NULL,
    address_detail VARCHAR(255),

    -- Trạng thái kiểm duyệt
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    
    -- Checklist mục chưa đạt do Admin tích chọn khi từ chối
    -- e.g. ["id_card_unclear", "diploma_unverified", "invalid_coordinates", "inappropriate_bio"]
    rejection_checklist JSONB DEFAULT '[]'::jsonb,
    rejection_note TEXT,
    
    -- Thời hạn khoá quyền nộp lại (24 giờ sau khi bị từ chối)
    cooldown_until TIMESTAMP WITH TIME ZONE,
    
    reviewed_by_admin_id INT REFERENCES admins(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 3. TIN DANG GIA SU (SHOPEE-LIKE LISTING - MOI GIA SU CO 1 TIN DUY NHAT)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tutor_listings (
    id SERIAL PRIMARY KEY,
    tutor_id INT UNIQUE NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
    
    title VARCHAR(255) NOT NULL,
    subjects JSONB NOT NULL, -- Danh sách các môn nhận dạy
    teaching_format VARCHAR(20) NOT NULL CHECK (teaching_format IN ('online', 'offline', 'both')),
    hourly_rate NUMERIC(12, 0) NOT NULL,
    
    -- Chỉ số "số học viên hiện đang kèm/dạy" (chỉ tăng khi có xác nhận 2 chiều)
    current_students_count INT DEFAULT 0,
    
    rating_score NUMERIC(2, 1) DEFAULT 5.0,
    review_count INT DEFAULT 0,
    
    -- Ẩn khi gia sư đã được duyệt từ bỏ vai trò
    is_visible BOOLEAN DEFAULT TRUE,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 4. XAC NHAN 2 CHIEU HOC VIEN & GIA SU (TEACHING CONFIRMATION)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS teaching_confirmations (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Người học
    tutor_id INT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE, -- Gia sư
    listing_id INT NOT NULL REFERENCES tutor_listings(id) ON DELETE CASCADE,
    
    subject VARCHAR(100) NOT NULL,
    teaching_format VARCHAR(20) NOT NULL,
    
    student_confirmed BOOLEAN DEFAULT FALSE,
    student_confirmed_at TIMESTAMP WITH TIME ZONE,
    
    tutor_confirmed BOOLEAN DEFAULT FALSE,
    tutor_confirmed_at TIMESTAMP WITH TIME ZONE,
    
    -- 'pending', 'active' (đã xác nhận 2 chiều), 'completed', 'cancelled'
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed', 'cancelled')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Function & Trigger: Tự động tăng chỉ số số học viên khi cả 2 bên xác nhận
CREATE OR REPLACE FUNCTION trg_update_student_count()
RETURNS TRIGGER AS $$
BEGIN
    -- Nếu trạng thái vừa chuyển sang 'active' (cả hai đã xác nhận)
    IF (NEW.student_confirmed = TRUE AND NEW.tutor_confirmed = TRUE AND OLD.status != 'active') THEN
        NEW.status := 'active';
        UPDATE tutor_listings 
        SET current_students_count = current_students_count + 1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.listing_id;
    END IF;

    -- Nếu kết thúc hoặc hủy học
    IF (OLD.status = 'active' AND (NEW.status = 'completed' OR NEW.status = 'cancelled')) THEN
        UPDATE tutor_listings 
        SET current_students_count = GREATEST(0, current_students_count - 1),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = NEW.listing_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_teaching_handshake
BEFORE UPDATE ON teaching_confirmations
FOR EACH ROW
EXECUTE FUNCTION trg_update_student_count();

-- ---------------------------------------------------------------------
-- 5. YEU CAU THAY DOI VI TRI GIA SU (LOCATION CHANGE REQUESTS)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS location_change_requests (
    id SERIAL PRIMARY KEY,
    tutor_id INT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
    
    old_latitude NUMERIC(10, 7) NOT NULL,
    old_longitude NUMERIC(10, 7) NOT NULL,
    old_address VARCHAR(255) NOT NULL,
    
    new_latitude NUMERIC(10, 7) NOT NULL,
    new_longitude NUMERIC(10, 7) NOT NULL,
    new_address_province VARCHAR(100) NOT NULL,
    new_address_district VARCHAR(100) NOT NULL,
    new_address_detail VARCHAR(255),
    
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    
    rejection_checklist JSONB DEFAULT '[]'::jsonb,
    rejection_note TEXT,
    cooldown_until TIMESTAMP WITH TIME ZONE, -- Khóa nộp lại 24h nếu bị từ chối
    
    reviewed_by_admin_id INT REFERENCES admins(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 6. YEU CAU TU BO LAM GIA SU (SURRENDER REQUESTS)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS surrender_requests (
    id SERIAL PRIMARY KEY,
    tutor_id INT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    reason TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    
    admin_note TEXT,
    reviewed_by_admin_id INT REFERENCES admins(id),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 7. TIN NHAN & CHAT REAL-TIME (SHOPEE-LIKE CHAT)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tutor_id INT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
    listing_id INT REFERENCES tutor_listings(id) ON DELETE SET NULL,
    
    -- Trạng thái chat:
    -- 'normal': Hoạt động bình thường
    -- 'read_only': Gia sư đang chờ duyệt từ bỏ vai trò -> chỉ đọc
    -- 'hidden': Gia sư đã duyệt từ bỏ hoàn tất -> ẩn hoàn toàn, hiển thị "Gia sư không tồn tại"
    status VARCHAR(20) DEFAULT 'normal' CHECK (status IN ('normal', 'read_only', 'hidden')),
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(user_id, tutor_id)
);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_type VARCHAR(10) NOT NULL CHECK (sender_type IN ('user', 'tutor')),
    sender_id INT NOT NULL,
    content TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 8. INDEXES TOI UU HIEU NANG TIM KIEM VA BAN DO
-- ---------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_tutors_location ON tutors(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_tutor_listings_visible ON tutor_listings(is_visible);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_applications_user ON tutor_applications(user_id, status);
