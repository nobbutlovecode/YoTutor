/**
 * Data Access Layer & Store
 * Hỗ trợ kết nối PostgreSQL qua pg.Pool hoặc In-Memory Store với đầy đủ
 * các quy tắc nghiệp vụ theo yêu cầu.
 */
const { Pool } = require('pg');

let pool = null;
let usePostgres = false;

// Khởi tạo PostgreSQL nếu có cấu hình
if (process.env.DATABASE_URL || process.env.DB_HOST) {
    try {
        pool = new Pool({
            connectionString: process.env.DATABASE_URL,
            host: process.env.DB_HOST || 'localhost',
            port: process.env.DB_PORT || 5432,
            user: process.env.DB_USER || 'postgres',
            password: process.env.DB_PASSWORD || 'postgres',
            database: process.env.DB_NAME || 'tutor_db',
            connectionTimeoutMillis: 2000
        });
        
        // Thử kết nối nhanh
        pool.query('SELECT 1', (err) => {
            if (!err) {
                console.log('✅ Kết nối PostgreSQL thành công!');
                usePostgres = true;
            } else {
                console.log('ℹ️ Chưa phát hiện PostgreSQL đang chạy. Đang kích hoạt In-Memory Store chuẩn hóa.');
            }
        });
    } catch (e) {
        console.log('ℹ️ Sử dụng In-Memory Store giả lập chuẩn PostgreSQL.');
    }
}

// ---------------------------------------------------------------------
// IN-MEMORY DATA STORE (Chuẩn hóa chính xác 100% theo Schema PostgreSQL)
// ---------------------------------------------------------------------
const memoryStore = {
    // 3 Bảng độc lập phân quyền
    admins: [
        {
            id: 1,
            username: 'admin',
            email: 'admin@giasu.vn',
            full_name: 'Quản Trị Viên Hệ Thống',
            role_level: 'superadmin'
        }
    ],
    users: [
        {
            id: 1,
            email: 'phuhuynh_hung@gmail.com',
            full_name: 'Phan Khánh Hưng',
            phone: '0901234567',
            avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Cầu Giấy',
            latitude: 21.033333,
            longitude: 105.783333,
            created_at: new Date('2026-01-10')
        },
        {
            id: 2,
            email: 'me_mai@gmail.com',
            full_name: 'Trần Thị Mai',
            phone: '0912345678',
            avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Đống Đa',
            latitude: 21.018056,
            longitude: 105.829444,
            created_at: new Date('2026-01-15')
        },
        {
            id: 3,
            email: 'tutor_minh@gmail.com',
            full_name: 'Nguyễn Hoàng Minh',
            phone: '0987654321',
            avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Ba Đình',
            latitude: 21.033889,
            longitude: 105.814167,
            created_at: new Date('2026-01-05')
        },
        {
            id: 4,
            email: 'tutor_lan@gmail.com',
            full_name: 'Lê Ngọc Phương Lan',
            phone: '0933445566',
            avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Cầu Giấy',
            latitude: 21.040000,
            longitude: 105.790000,
            created_at: new Date('2026-01-06')
        },
        {
            id: 5,
            email: 'tutor_ducanh@gmail.com',
            full_name: 'Vũ Đức Anh',
            phone: '0977889900',
            avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Hai Bà Trưng',
            latitude: 21.008333,
            longitude: 105.852778,
            created_at: new Date('2026-01-08')
        },
        {
            id: 6,
            email: 'ungvien_trang@gmail.com',
            full_name: 'Đặng Thùy Trang',
            phone: '0922334455',
            avatar_url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&h=200&q=80',
            preferred_province: 'Hà Nội',
            preferred_district: 'Tây Hồ',
            latitude: 21.066667,
            longitude: 105.816667,
            created_at: new Date('2026-02-01')
        }
    ],
    tutors: [
        {
            id: 1,
            user_id: 3,
            headline: 'Thủ khoa Bách Khoa - Luyện thi Toán 10, 11, 12 & ĐGNL',
            bio: 'Kinh nghiệm 4 năm dạy kèm toán tư duy, toán THPT quốc gia. Phương pháp trực quan, hiểu bản chất.',
            education: 'Cử nhân CNTT - ĐH Bách Khoa Hà Nội (GPA 3.8/4.0)',
            experience_years: 4,
            id_card_number: '001201004567',
            latitude: 21.033889,
            longitude: 105.814167,
            address_province: 'Hà Nội',
            address_district: 'Ba Đình',
            address_detail: 'Số 18 Đội Cấn',
            status: 'active' // 'active', 'surrender_pending', 'retired'
        },
        {
            id: 2,
            user_id: 4,
            headline: 'IELTS 8.5 - Giảng dạy Tiếng Anh giao tiếp & Luyện thi chứng chỉ',
            bio: 'Từng du học sinh UK, nhận dạy tiếng Anh phát âm chuẩn, ngữ pháp ứng dụng và chứng chỉ IELTS/TOEIC cấp tốc.',
            education: 'Thạc sĩ Ngôn ngữ Anh - ĐH Quốc Gia Hà Nội',
            experience_years: 5,
            id_card_number: '001202008912',
            latitude: 21.040000,
            longitude: 105.790000,
            address_province: 'Hà Nội',
            address_district: 'Cầu Giấy',
            address_detail: 'Tòa FPT, Duy Tân',
            status: 'active'
        },
        {
            id: 3,
            user_id: 5,
            headline: 'Gia sư Vật Lý & Hóa Học - Thầy giáo trường chuyên',
            bio: 'Nhiệt tình, kiên nhẫn với học sinh mất gốc, nâng cao điểm số từ 5 lên 8+ sau 2 tháng.',
            education: 'Sư phạm Vật lý - ĐH Sư Phạm Hà Nội',
            experience_years: 3,
            id_card_number: '001203001234',
            latitude: 21.008333,
            longitude: 105.852778,
            address_province: 'Hà Nội',
            address_district: 'Hai Bà Trưng',
            address_detail: 'Phố Huế, Hai Bà Trưng',
            status: 'surrender_pending' // Đang chờ duyệt từ bỏ vai trò!
        }
    ],

    // Tin đăng duy nhất của mỗi gia sư
    tutor_listings: [
        {
            id: 1,
            tutor_id: 1,
            title: 'Luyện Thi Toán Chuyên & THPT Quốc Gia - Cam Kết Tiến Bộ Rõ Rệt',
            subjects: ['Toán THPT', 'Toán Lớp 9', 'Toán Tư Duy', 'Đánh Giá Năng Lực'],
            teaching_format: 'both', // 'online', 'offline', 'both'
            hourly_rate: 250000,
            current_students_count: 6, // Chỉ tăng khi có xác nhận 2 chiều
            rating_score: 4.9,
            review_count: 38,
            is_visible: true
        },
        {
            id: 2,
            tutor_id: 2,
            title: 'Tiếng Anh Toàn Diện: IELTS 7.0+ & Giao Tiếp Chuẩn Bản Xứ',
            subjects: ['Tiếng Anh', 'IELTS', 'Giao Tiếp', 'Ngữ Pháp'],
            teaching_format: 'both',
            hourly_rate: 300000,
            current_students_count: 8,
            rating_score: 5.0,
            review_count: 45,
            is_visible: true
        },
        {
            id: 3,
            tutor_id: 3,
            title: 'Vật Lý & Hóa Học Cấp 2, Cấp 3 - Lấy Lại Căn Bản Siêu Nhanh',
            subjects: ['Vật Lý', 'Hóa Học', 'Khoa Học Tự Nhiên'],
            teaching_format: 'offline',
            hourly_rate: 200000,
            current_students_count: 4,
            rating_score: 4.8,
            review_count: 19,
            is_visible: true // Đang chờ duyệt từ bỏ -> tin vẫn hiển thị bình thường
        }
    ],

    // Đơn nộp đăng ký gia sư
    tutor_applications: [
        {
            id: 1,
            user_id: 6,
            full_name: 'Đặng Thùy Trang',
            phone: '0922334455',
            headline: 'Gia sư Ngữ Văn Cấp 2, Cấp 3 & Luyện viết văn biểu cảm',
            bio: 'Đam mê truyền cảm hứng văn học, giúp học sinh mở rộng vốn từ.',
            education: 'Đại học Khoa học Xã hội và Nhân văn Hà Nội',
            experience_years: 2,
            id_card_number: '001204005678',
            subjects: ['Ngữ Văn', 'Văn 9 Lên 10', 'Tiếng Việt'],
            teaching_format: 'online',
            hourly_rate: 180000,
            latitude: 21.066667,
            longitude: 105.816667,
            address_province: 'Hà Nội',
            address_district: 'Tây Hồ',
            address_detail: 'Âu Cơ, Quảng An',
            status: 'pending', // 'pending', 'approved', 'rejected'
            rejection_checklist: [],
            rejection_note: '',
            cooldown_until: null,
            created_at: new Date()
        }
    ],

    // Yêu cầu đổi vị trí
    location_change_requests: [
        {
            id: 1,
            tutor_id: 1,
            old_latitude: 21.033889,
            old_longitude: 105.814167,
            old_address: 'Số 18 Đội Cấn, Ba Đình, Hà Nội',
            new_latitude: 21.028511,
            new_longitude: 105.804817,
            new_address_province: 'Hà Nội',
            new_address_district: 'Đống Đa',
            new_address_detail: 'Chùa Láng, Láng Thượng',
            status: 'pending',
            rejection_checklist: [],
            rejection_note: '',
            cooldown_until: null,
            created_at: new Date()
        }
    ],

    // Yêu cầu từ bỏ vai trò gia sư
    surrender_requests: [
        {
            id: 1,
            tutor_id: 3,
            user_id: 5,
            reason: 'Tôi bận công việc gia đình và chuyển công tác nên tạm dừng nhận dạy học sinh mới.',
            status: 'pending',
            created_at: new Date()
        }
    ],

    // Xác nhận 2 chiều giữa Học viên & Gia sư
    teaching_confirmations: [
        {
            id: 1,
            user_id: 1,
            tutor_id: 1,
            listing_id: 1,
            subject: 'Toán THPT',
            teaching_format: 'both',
            student_confirmed: true,
            student_confirmed_at: new Date(),
            tutor_confirmed: false, // Chờ gia sư xác nhận -> chưa tăng số lượng học viên
            tutor_confirmed_at: null,
            status: 'pending',
            created_at: new Date()
        }
    ],

    // Hội thoại & Tin nhắn chat
    conversations: [
        {
            id: 1,
            user_id: 1,
            tutor_id: 1,
            listing_id: 1,
            status: 'normal', // 'normal', 'read_only', 'hidden'
            updated_at: new Date()
        },
        {
            id: 2,
            user_id: 1,
            tutor_id: 3,
            listing_id: 3,
            status: 'read_only', // Gia sư 3 đang 'surrender_pending' -> chat chuyển thành 'read_only'
            updated_at: new Date()
        }
    ],
    messages: [
        {
            id: 1,
            conversation_id: 1,
            sender_type: 'user',
            sender_id: 1,
            content: 'Chào thầy Minh, em muốn tìm gia sư Toán cho con đang học lớp 11.',
            created_at: new Date(Date.now() - 3600000 * 2)
        },
        {
            id: 2,
            conversation_id: 1,
            sender_type: 'tutor',
            sender_id: 3,
            content: 'Chào bạn, mình có thể dạy kèm cả Online và Offline tại khu vực Cầu Giấy, Ba Đình.',
            created_at: new Date(Date.now() - 3600000 * 1.5)
        },
        {
            id: 3,
            conversation_id: 2,
            sender_type: 'user',
            sender_id: 1,
            content: 'Thầy Anh ơi còn nhận kèm môn Lý 10 không ạ?',
            created_at: new Date(Date.now() - 3600000 * 3)
        },
        {
            id: 4,
            conversation_id: 2,
            sender_type: 'tutor',
            sender_id: 5,
            content: 'Chào bạn, hiện tại mình chuẩn bị chuyển công tác nên tạm dừng nhận lớp nhé.',
            created_at: new Date(Date.now() - 3600000 * 2.5)
        }
    ]
};

module.exports = {
    pool,
    usePostgres,
    store: memoryStore
};
