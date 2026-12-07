require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { store } = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*' }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Trạng thái phiên hiện tại (mô phỏng login/switch role để test mượt mà)
let currentSession = {
    role: 'user', // 'user', 'tutor', 'admin'
    userId: 1,
    tutorId: null,
    adminId: null
};

// =====================================================================
// AUTH & CONTEXT APIS
// =====================================================================

// Lấy thông tin user/role hiện tại
app.get('/api/auth/current-user', (req, res) => {
    let profile = null;
    if (currentSession.role === 'admin') {
        profile = store.admins[0];
    } else if (currentSession.role === 'tutor') {
        const tutor = store.tutors.find(t => t.id === (currentSession.tutorId || 1));
        const user = store.users.find(u => u.id === tutor.user_id);
        const listing = store.tutor_listings.find(l => l.tutor_id === tutor.id);
        profile = { ...user, tutor, listing };
    } else {
        profile = store.users.find(u => u.id === currentSession.userId);
        // Kiểm tra xem user này có đơn nộp làm gia sư không
        const appRecord = store.tutor_applications.find(a => a.user_id === currentSession.userId);
        profile.application = appRecord || null;
    }

    res.json({
        role: currentSession.role,
        profile,
        availableRoles: [
            { id: 'user', name: 'Người dùng (Phan Khánh Hưng)' },
            { id: 'tutor', name: 'Gia sư (Nguyễn Hoàng Minh - Thủ khoa BK)' },
            { id: 'admin', name: 'Quản trị viên (SuperAdmin)' }
        ]
    });
});

// Chuyển đổi vai trò tương tác nhanh trong demo
app.post('/api/auth/switch-role', (req, res) => {
    const { role, tutorId } = req.body;
    if (role === 'admin') {
        currentSession = { role: 'admin', userId: null, tutorId: null, adminId: 1 };
    } else if (role === 'tutor') {
        currentSession = { role: 'tutor', userId: 3, tutorId: tutorId || 1, adminId: null };
    } else {
        currentSession = { role: 'user', userId: 1, tutorId: null, adminId: null };
    }
    res.json({ success: true, currentSession });
});

// =====================================================================
// TUTORS & LISTINGS APIS (Shopee-like Catalog)
// =====================================================================

// Lấy danh sách tin đăng gia sư
app.get('/api/tutors', (req, res) => {
    const { subject, format, province, district, maxPrice, search } = req.query;

    // Chỉ lấy các tin đăng đang visible (ẩn khi gia sư đã được duyệt từ bỏ)
    let listings = store.tutor_listings.filter(l => l.is_visible);

    const result = listings.map(listing => {
        const tutor = store.tutors.find(t => t.id === listing.tutor_id);
        const user = store.users.find(u => u.id === tutor.user_id);
        return {
            listingId: listing.id,
            tutorId: tutor.id,
            userId: user.id,
            name: user.full_name,
            avatar: user.avatar_url,
            phone: user.phone,
            title: listing.title,
            headline: tutor.headline,
            bio: tutor.bio,
            education: tutor.education,
            experience_years: tutor.experience_years,
            subjects: listing.subjects,
            teaching_format: listing.teaching_format,
            hourly_rate: listing.hourly_rate,
            current_students_count: listing.current_students_count, // Tăng khi có 2-way confirm
            rating_score: listing.rating_score,
            review_count: listing.review_count,
            latitude: tutor.latitude,
            longitude: tutor.longitude,
            province: tutor.address_province,
            district: tutor.address_district,
            address_detail: tutor.address_detail,
            status: tutor.status // 'active' hoặc 'surrender_pending'
        };
    });

    // Áp dụng bộ lọc
    let filtered = result;
    if (subject) {
        filtered = filtered.filter(item => 
            item.subjects.some(s => s.toLowerCase().includes(subject.toLowerCase()))
        );
    }
    if (format && format !== 'all') {
        filtered = filtered.filter(item => item.teaching_format === format || item.teaching_format === 'both');
    }
    if (province) {
        filtered = filtered.filter(item => item.province.toLowerCase().includes(province.toLowerCase()));
    }
    if (district) {
        filtered = filtered.filter(item => item.district.toLowerCase().includes(district.toLowerCase()));
    }
    if (maxPrice) {
        filtered = filtered.filter(item => item.hourly_rate <= parseInt(maxPrice));
    }
    if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(item => 
            item.name.toLowerCase().includes(q) ||
            item.title.toLowerCase().includes(q) ||
            item.subjects.some(s => s.toLowerCase().includes(q))
        );
    }

    res.json({ total: filtered.length, data: filtered });
});

// Lấy chi tiết 1 gia sư
app.get('/api/tutors/:id', (req, res) => {
    const tutorId = parseInt(req.params.id);
    const tutor = store.tutors.find(t => t.id === tutorId);
    if (!tutor) {
        return res.status(404).json({ error: 'Gia sư không tồn tại' });
    }
    const listing = store.tutor_listings.find(l => l.tutor_id === tutor.id);
    const user = store.users.find(u => u.id === tutor.user_id);

    res.json({
        tutorId: tutor.id,
        userId: user.id,
        name: user.full_name,
        avatar: user.avatar_url,
        phone: user.phone,
        headline: tutor.headline,
        bio: tutor.bio,
        education: tutor.education,
        experience_years: tutor.experience_years,
        latitude: tutor.latitude,
        longitude: tutor.longitude,
        province: tutor.address_province,
        district: tutor.address_district,
        address_detail: tutor.address_detail,
        status: tutor.status,
        listing: listing || null
    });
});

// =====================================================================
// BẢN ĐỒ KHU VỰC (LEAFLET.JS) - CHỈ ĐỒNG BỘ TỌA ĐỘ ĐÃ DUYỆT
// =====================================================================

app.get('/api/map/tutors', (req, res) => {
    // Chỉ hiển thị các gia sư có tin đăng visible và tọa độ đã được Admin duyệt
    const activeTutors = store.tutors.filter(t => t.status !== 'retired');
    const points = activeTutors.map(tutor => {
        const listing = store.tutor_listings.find(l => l.tutor_id === tutor.id && l.is_visible);
        if (!listing) return null;
        const user = store.users.find(u => u.id === tutor.user_id);
        return {
            tutorId: tutor.id,
            name: user.full_name,
            avatar: user.avatar_url,
            latitude: tutor.latitude, // Giữ nguyên tọa độ cũ khi đang chờ duyệt vị trí mới!
            longitude: tutor.longitude,
            headline: tutor.headline,
            subjects: listing.subjects,
            teaching_format: listing.teaching_format,
            hourly_rate: listing.hourly_rate,
            current_students_count: listing.current_students_count,
            rating_score: listing.rating_score,
            province: tutor.address_province,
            district: tutor.address_district,
            status: tutor.status
        };
    }).filter(Boolean);

    res.json(points);
});

// =====================================================================
// ĐĂNG KÝ GIA SƯ & KHÓA NỘP LẠI 24H (APPLICATIONS)
// =====================================================================

// Nộp đơn đăng ký làm gia sư
app.post('/api/applications', (req, res) => {
    const userId = currentSession.userId;
    if (!userId) {
        return res.status(401).json({ error: 'Vui lòng đăng nhập tài khoản Người dùng để nộp hồ sơ' });
    }

    // Kiểm tra xem tài khoản này có đang bị khóa 24 giờ do Admin từ chối không
    const existingApp = store.tutor_applications
        .filter(a => a.user_id === userId)
        .sort((a, b) => b.id - a.id)[0];

    if (existingApp && existingApp.status === 'rejected' && existingApp.cooldown_until) {
        const now = new Date();
        const cooldown = new Date(existingApp.cooldown_until);
        if (now < cooldown) {
            const remainingMs = cooldown - now;
            const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));
            return res.status(403).json({
                error: `Hồ sơ của bạn đã bị từ chối trước đó và bị khóa nộp lại trong 24 giờ. Vui lòng quay lại sau ${remainingHours} giờ.`,
                is_locked: true,
                cooldown_until: existingApp.cooldown_until,
                previous_checklist: existingApp.rejection_checklist,
                previous_note: existingApp.rejection_note
            });
        }
    }

    const {
        full_name, phone, headline, bio, education, experience_years,
        id_card_number, subjects, teaching_format, hourly_rate,
        latitude, longitude, address_province, address_district, address_detail
    } = req.body;

    const newApp = {
        id: store.tutor_applications.length + 1,
        user_id: userId,
        full_name: full_name || 'Người dùng',
        phone: phone || '',
        headline: headline || '',
        bio: bio || '',
        education: education || '',
        experience_years: parseInt(experience_years) || 1,
        id_card_number: id_card_number || '',
        subjects: Array.isArray(subjects) ? subjects : [subjects],
        teaching_format: teaching_format || 'both',
        hourly_rate: parseInt(hourly_rate) || 200000,
        latitude: parseFloat(latitude) || 21.033333,
        longitude: parseFloat(longitude) || 105.783333,
        address_province: address_province || 'Hà Nội',
        address_district: address_district || 'Cầu Giấy',
        address_detail: address_detail || '',
        status: 'pending',
        rejection_checklist: [],
        rejection_note: '',
        cooldown_until: null,
        created_at: new Date()
    };

    store.tutor_applications.push(newApp);
    res.json({ success: true, message: 'Nộp hồ sơ thành công! Vui lòng chờ Admin phê duyệt.', application: newApp });
});

// Lấy danh sách đơn đăng ký (Dành cho Admin)
app.get('/api/admin/applications', (req, res) => {
    res.json(store.tutor_applications);
});

// Admin duyệt hoặc từ chối đơn đăng ký gia sư
app.post('/api/admin/applications/:id/review', (req, res) => {
    const appId = parseInt(req.params.id);
    const { action, rejection_checklist, rejection_note } = req.body; // action: 'approve' | 'reject'
    const appRecord = store.tutor_applications.find(a => a.id === appId);

    if (!appRecord) {
        return res.status(404).json({ error: 'Không tìm thấy hồ sơ đăng ký' });
    }

    if (action === 'approve') {
        appRecord.status = 'approved';
        appRecord.reviewed_at = new Date();
        appRecord.reviewed_by_admin_id = 1;

        // Tạo bản ghi trong bảng Tutors
        const newTutorId = store.tutors.length + 1;
        const newTutor = {
            id: newTutorId,
            user_id: appRecord.user_id,
            headline: appRecord.headline,
            bio: appRecord.bio,
            education: appRecord.education,
            experience_years: appRecord.experience_years,
            id_card_number: appRecord.id_card_number,
            latitude: appRecord.latitude,
            longitude: appRecord.longitude,
            address_province: appRecord.address_province,
            address_district: appRecord.address_district,
            address_detail: appRecord.address_detail,
            status: 'active'
        };
        store.tutors.push(newTutor);

        // Tạo 1 tin đăng duy nhất cho gia sư
        const newListing = {
            id: store.tutor_listings.length + 1,
            tutor_id: newTutorId,
            title: appRecord.headline,
            subjects: appRecord.subjects,
            teaching_format: appRecord.teaching_format,
            hourly_rate: appRecord.hourly_rate,
            current_students_count: 0,
            rating_score: 5.0,
            review_count: 0,
            is_visible: true
        };
        store.tutor_listings.push(newListing);

        res.json({ success: true, message: 'Đã phê duyệt hồ sơ và tạo tin đăng cho Gia sư thành công!' });
    } else if (action === 'reject') {
        // Tích chọn cụ thể các mục chưa đạt/thiếu để phản hồi và khóa quyền nộp lại trong 24 giờ
        appRecord.status = 'rejected';
        appRecord.rejection_checklist = rejection_checklist || [];
        appRecord.rejection_note = rejection_note || 'Hồ sơ chưa đạt các tiêu chuẩn yêu cầu';
        appRecord.reviewed_at = new Date();
        // Khóa trong 24 giờ kể từ thời điểm duyệt
        appRecord.cooldown_until = new Date(Date.now() + 24 * 60 * 60 * 1000);

        res.json({
            success: true,
            message: 'Đã từ chối hồ sơ kèm checklist phản hồi. Tài khoản đã bị khóa nộp lại trong 24 giờ.',
            cooldown_until: appRecord.cooldown_until,
            rejection_checklist: appRecord.rejection_checklist
        });
    } else {
        res.status(400).json({ error: 'Hành động không hợp lệ' });
    }
});

// =====================================================================
// YÊU CẦU THAY ĐỔI VỊ TRÍ GIA SƯ (LOCATION CHANGE)
// =====================================================================

// Gia sư gửi yêu cầu đổi vị trí
app.post('/api/tutors/location-change', (req, res) => {
    const { tutor_id, new_latitude, new_longitude, new_province, new_district, new_detail } = req.body;
    const tutor = store.tutors.find(t => t.id === parseInt(tutor_id));

    if (!tutor) {
        return res.status(404).json({ error: 'Không tìm thấy gia sư' });
    }

    // Kiểm tra cooldown đổi vị trí nếu trước đó bị từ chối
    const existingReq = store.location_change_requests
        .filter(r => r.tutor_id === tutor.id)
        .sort((a, b) => b.id - a.id)[0];

    if (existingReq && existingReq.status === 'rejected' && existingReq.cooldown_until) {
        const now = new Date();
        const cooldown = new Date(existingReq.cooldown_until);
        if (now < cooldown) {
            const hours = Math.ceil((cooldown - now) / 3600000);
            return res.status(403).json({
                error: `Yêu cầu đổi vị trí trước đó bị từ chối. Bạn đang bị khóa nộp lại trong 24 giờ (còn ${hours} giờ).`
            });
        }
    }

    const newReq = {
        id: store.location_change_requests.length + 1,
        tutor_id: tutor.id,
        old_latitude: tutor.latitude,
        old_longitude: tutor.longitude,
        old_address: `${tutor.address_detail}, ${tutor.address_district}, ${tutor.address_province}`,
        new_latitude: parseFloat(new_latitude),
        new_longitude: parseFloat(new_longitude),
        new_address_province: new_province,
        new_address_district: new_district,
        new_address_detail: new_detail,
        status: 'pending',
        rejection_checklist: [],
        rejection_note: '',
        cooldown_until: null,
        created_at: new Date()
    };

    store.location_change_requests.push(newReq);
    res.json({
        success: true,
        message: 'Đã gửi yêu cầu thay đổi vị trí. Trong lúc chờ Admin duyệt, bản đồ vẫn giữ nguyên vị trí cũ.',
        request: newReq
    });
});

app.get('/api/admin/location-requests', (req, res) => {
    res.json(store.location_change_requests);
});

// Admin duyệt thay đổi vị trí
app.post('/api/admin/location-requests/:id/review', (req, res) => {
    const reqId = parseInt(req.params.id);
    const { action, rejection_checklist, rejection_note } = req.body;
    const locReq = store.location_change_requests.find(r => r.id === reqId);

    if (!locReq) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu' });
    }

    if (action === 'approve') {
        locReq.status = 'approved';
        locReq.reviewed_at = new Date();

        // Đồng bộ lên bản đồ chính thức
        const tutor = store.tutors.find(t => t.id === locReq.tutor_id);
        if (tutor) {
            tutor.latitude = locReq.new_latitude;
            tutor.longitude = locReq.new_longitude;
            tutor.address_province = locReq.new_address_province;
            tutor.address_district = locReq.new_address_district;
            tutor.address_detail = locReq.new_address_detail;
        }

        res.json({ success: true, message: 'Đã duyệt vị trí mới và đồng bộ lên bản đồ!' });
    } else if (action === 'reject') {
        locReq.status = 'rejected';
        locReq.rejection_checklist = rejection_checklist || [];
        locReq.rejection_note = rejection_note || 'Vị trí không chính xác hoặc không hợp lệ';
        locReq.cooldown_until = new Date(Date.now() + 24 * 3600 * 1000);

        res.json({
            success: true,
            message: 'Đã từ chối yêu cầu đổi vị trí kèm phản hồi, khóa nộp lại trong 24 giờ.'
        });
    }
});

// =====================================================================
// TỪ BỎ LÀM GIA SƯ (SURRENDER TUTOR ROLE)
// =====================================================================

// Gia sư gửi yêu cầu từ bỏ vai trò để quay lại làm Người dùng
app.post('/api/tutors/surrender', (req, res) => {
    const { tutor_id, reason } = req.body;
    const tutor = store.tutors.find(t => t.id === parseInt(tutor_id));

    if (!tutor) {
        return res.status(404).json({ error: 'Không tìm thấy gia sư' });
    }

    // Đánh dấu trạng thái gia sư đang chờ duyệt từ bỏ
    tutor.status = 'surrender_pending';

    // Tin đăng vẫn hiển thị bình thường!
    // Nhưng đoạn chat với gia sư này chuyển sang chế độ CHỈ ĐỌC (read_only)
    store.conversations.forEach(c => {
        if (c.tutor_id === tutor.id) {
            c.status = 'read_only';
        }
    });

    const newSurrender = {
        id: store.surrender_requests.length + 1,
        tutor_id: tutor.id,
        user_id: tutor.user_id,
        reason: reason || 'Gia sư muốn quay lại làm người dùng',
        status: 'pending',
        created_at: new Date()
    };
    store.surrender_requests.push(newSurrender);

    // Phát socket thông báo thay đổi trạng thái chat thành read-only
    io.emit('tutor_status_changed', { tutorId: tutor.id, status: 'surrender_pending', chatMode: 'read_only' });

    res.json({
        success: true,
        message: 'Đã gửi yêu cầu từ bỏ vai trò gia sư. Trong lúc chờ Admin duyệt, tin đăng vẫn hiển thị, đoạn chat chuyển sang chế độ chỉ đọc.'
    });
});

app.get('/api/admin/surrender-requests', (req, res) => {
    const list = store.surrender_requests.map(r => {
        const tutor = store.tutors.find(t => t.id === r.tutor_id);
        const user = store.users.find(u => u.id === (tutor ? tutor.user_id : r.user_id));
        return {
            ...r,
            tutor_name: user ? user.full_name : 'Gia sư',
            headline: tutor ? tutor.headline : ''
        };
    });
    res.json(list);
});

// Admin duyệt từ bỏ vai trò gia sư
app.post('/api/admin/surrender-requests/:id/review', (req, res) => {
    const reqId = parseInt(req.params.id);
    const { action } = req.body; // 'approve' | 'reject'
    const surrender = store.surrender_requests.find(r => r.id === reqId);

    if (!surrender) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu' });
    }

    const tutor = store.tutors.find(t => t.id === surrender.tutor_id);

    if (action === 'approve') {
        surrender.status = 'approved';
        surrender.reviewed_at = new Date();

        if (tutor) {
            tutor.status = 'retired'; // Đã nghỉ dạy, quay về làm người dùng
        }

        // Sau khi Admin duyệt: hệ thống ẩn toàn bộ tin đăng và giữ lại lịch sử cũ
        store.tutor_listings.forEach(l => {
            if (l.tutor_id === surrender.tutor_id) {
                l.is_visible = false;
            }
        });

        // Đoạn chat bị ẩn hoàn toàn và hiển thị thông báo "Gia sư không tồn tại"
        store.conversations.forEach(c => {
            if (c.tutor_id === surrender.tutor_id) {
                c.status = 'hidden';
            }
        });

        io.emit('tutor_status_changed', { tutorId: surrender.tutor_id, status: 'retired', chatMode: 'hidden' });

        res.json({
            success: true,
            message: 'Đã phê duyệt từ bỏ vai trò! Toàn bộ tin đăng đã được ẩn, đoạn chat bị ẩn và hiển thị "Gia sư không tồn tại".'
        });
    } else {
        surrender.status = 'rejected';
        if (tutor) {
            tutor.status = 'active';
        }
        // Khôi phục lại trạng thái chat
        store.conversations.forEach(c => {
            if (c.tutor_id === surrender.tutor_id) {
                c.status = 'normal';
            }
        });
        io.emit('tutor_status_changed', { tutorId: surrender.tutor_id, status: 'active', chatMode: 'normal' });

        res.json({ success: true, message: 'Đã từ chối yêu cầu từ bỏ, gia sư tiếp tục hoạt động.' });
    }
});

// =====================================================================
// XÁC NHẬN 2 CHIỀU HỌC VIÊN & GIA SƯ (2-WAY CONFIRMATION)
// =====================================================================

app.get('/api/teaching-confirmations', (req, res) => {
    const list = store.teaching_confirmations.map(c => {
        const user = store.users.find(u => u.id === c.user_id);
        const tutor = store.tutors.find(t => t.id === c.tutor_id);
        const tutorUser = tutor ? store.users.find(u => u.id === tutor.user_id) : null;
        return {
            ...c,
            student_name: user ? user.full_name : 'Học viên',
            tutor_name: tutorUser ? tutorUser.full_name : 'Gia sư'
        };
    });
    res.json(list);
});

// Tạo yêu cầu học kèm mới
app.post('/api/teaching-confirmations/create', (req, res) => {
    const { tutor_id, listing_id, subject, teaching_format } = req.body;
    const userId = currentSession.userId || 1;

    const newConf = {
        id: store.teaching_confirmations.length + 1,
        user_id: userId,
        tutor_id: parseInt(tutor_id),
        listing_id: parseInt(listing_id),
        subject: subject || 'Toán học',
        teaching_format: teaching_format || 'online',
        student_confirmed: true, // Học viên tạo đơn đồng nghĩa đã xác nhận từ phía mình
        student_confirmed_at: new Date(),
        tutor_confirmed: false, // Chờ gia sư xác nhận đối ứng
        tutor_confirmed_at: null,
        status: 'pending',
        created_at: new Date()
    };

    store.teaching_confirmations.push(newConf);
    res.json({
        success: true,
        message: 'Đã gửi yêu cầu học và xác nhận 1 chiều từ phía học viên. Đang chờ gia sư xác nhận.',
        data: newConf
    });
});

// Gia sư xác nhận học -> Đủ 2 chiều tự động tăng chỉ số số học viên kèm!
app.post('/api/teaching-confirmations/:id/tutor-confirm', (req, res) => {
    const confId = parseInt(req.params.id);
    const conf = store.teaching_confirmations.find(c => c.id === confId);

    if (!conf) {
        return res.status(404).json({ error: 'Không tìm thấy yêu cầu' });
    }

    conf.tutor_confirmed = true;
    conf.tutor_confirmed_at = new Date();

    // KIỂM TRA ĐIỀU KIỆN 2 CHIỀU ĐỂ TĂNG SỐ LƯỢNG HỌC VIÊN
    if (conf.student_confirmed && conf.tutor_confirmed && conf.status !== 'active') {
        conf.status = 'active';

        // Tự động tăng chỉ số "số học viên hiện đang kèm/dạy" trong tin đăng duy nhất
        const listing = store.tutor_listings.find(l => l.id === conf.listing_id);
        if (listing) {
            listing.current_students_count = (listing.current_students_count || 0) + 1;
        }

        return res.json({
            success: true,
            message: 'Đã hoàn tất xác nhận 2 chiều! Chỉ số "Số học viên đang kèm" đã tự động tăng +1.',
            listing
        });
    }

    res.json({ success: true, message: 'Đã xác nhận từ phía gia sư.', data: conf });
});

// =====================================================================
// TIN NHẮN REAL-TIME (SHOPEE-LIKE CHAT)
// =====================================================================

// Lấy hoặc mở hội thoại giữa người dùng và gia sư
app.get('/api/chat/conversation', (req, res) => {
    const { tutor_id } = req.query;
    const tutorId = parseInt(tutor_id);
    const userId = currentSession.userId || 1;

    const tutor = store.tutors.find(t => t.id === tutorId);
    if (!tutor) {
        return res.status(404).json({ error: 'Gia sư không tồn tại', code: 'TUTOR_NOT_FOUND' });
    }

    // Nếu gia sư đã 'retired' (Admin duyệt từ bỏ): hoàn toàn không tồn tại
    if (tutor.status === 'retired') {
        return res.json({
            status: 'hidden',
            message: 'Gia sư không tồn tại hoặc đã ngừng hoạt động trên hệ thống.',
            conversation: null,
            messages: []
        });
    }

    let conversation = store.conversations.find(c => c.user_id === userId && c.tutor_id === tutorId);
    if (!conversation) {
        const listing = store.tutor_listings.find(l => l.tutor_id === tutorId);
        conversation = {
            id: store.conversations.length + 1,
            user_id: userId,
            tutor_id: tutorId,
            listing_id: listing ? listing.id : null,
            status: tutor.status === 'surrender_pending' ? 'read_only' : 'normal',
            updated_at: new Date()
        };
        store.conversations.push(conversation);
    } else {
        // Đồng bộ trạng thái mới nhất từ gia sư
        if (tutor.status === 'surrender_pending') {
            conversation.status = 'read_only';
        } else if (tutor.status === 'retired') {
            conversation.status = 'hidden';
        }
    }

    const messages = store.messages.filter(m => m.conversation_id === conversation.id);
    const tutorUser = store.users.find(u => u.id === tutor.user_id);
    const listing = store.tutor_listings.find(l => l.tutor_id === tutor.id);

    res.json({
        conversation,
        messages,
        tutor: {
            id: tutor.id,
            name: tutorUser ? tutorUser.full_name : 'Gia sư',
            avatar: tutorUser ? tutorUser.avatar_url : '',
            status: tutor.status
        },
        listing: listing ? {
            title: listing.title,
            hourly_rate: listing.hourly_rate,
            subjects: listing.subjects
        } : null
    });
});

// Gửi tin nhắn qua REST API (hỗ trợ cả Socket.io)
app.post('/api/chat/messages', (req, res) => {
    const { conversation_id, content, sender_type } = req.body;
    const convId = parseInt(conversation_id);
    const conv = store.conversations.find(c => c.id === convId);

    if (!conv) {
        return res.status(404).json({ error: 'Hội thoại không tồn tại' });
    }

    // Quy tắc: Khi gia sư đang chờ duyệt từ bỏ -> chuyển sang chế độ CHỈ ĐỌC
    if (conv.status === 'read_only') {
        return res.status(403).json({
            error: 'Đoạn chat đang ở chế độ chỉ đọc do Gia sư đang trong tiến trình từ bỏ vai trò.',
            status: 'read_only'
        });
    }

    // Quy tắc: Sau khi Admin duyệt từ bỏ -> đoạn chat bị ẩn hoàn toàn
    if (conv.status === 'hidden') {
        return res.status(410).json({
            error: 'Gia sư không tồn tại.',
            status: 'hidden'
        });
    }

    const newMsg = {
        id: store.messages.length + 1,
        conversation_id: convId,
        sender_type: sender_type || (currentSession.role === 'tutor' ? 'tutor' : 'user'),
        sender_id: currentSession.userId || 1,
        content: content.trim(),
        created_at: new Date()
    };

    store.messages.push(newMsg);
    conv.updated_at = new Date();

    // Phát real-time qua Socket
    io.to(`conv_${convId}`).emit('new_message', newMsg);

    res.json({ success: true, message: newMsg });
});

// Socket.io Real-time Handlers
io.on('connection', (socket) => {
    socket.on('join_conversation', (convId) => {
        socket.join(`conv_${convId}`);
    });

    socket.on('send_chat_message', (data) => {
        const { conversation_id, content, sender_type, sender_id } = data;
        const conv = store.conversations.find(c => c.id === parseInt(conversation_id));
        if (!conv || conv.status === 'read_only' || conv.status === 'hidden') {
            socket.emit('chat_error', { error: 'Không thể gửi tin nhắn trong trạng thái này' });
            return;
        }

        const msg = {
            id: store.messages.length + 1,
            conversation_id: parseInt(conversation_id),
            sender_type: sender_type || 'user',
            sender_id: sender_id || 1,
            content: content.trim(),
            created_at: new Date()
        };
        store.messages.push(msg);
        io.to(`conv_${conversation_id}`).emit('new_message', msg);
    });
});

// Khởi chạy server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🚀 Tutor Platform Server đang chạy tại: http://localhost:${PORT}`);
});
