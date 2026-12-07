/**
 * App.js - Xử lý Bản đồ Leaflet.js, Danh mục gia sư Shopee-like,
 * Bộ lọc, Định vị GPS bắt buộc và Quy trình nghiệp vụ
 */

let map = null;
let userMarker = null;
let tutorMarkers = [];
let currentFilter = {
    subject: '',
    format: 'all',
    maxPrice: 600000,
    search: '',
    sortBy: 'popular'
};

let userLocation = {
    lat: 21.033333,
    lng: 105.783333,
    province: 'Hà Nội',
    district: 'Cầu Giấy'
};

let currentUserContext = null;

// Khởi chạy khi tải trang
document.addEventListener('DOMContentLoaded', () => {
    initLeafletMap();
    checkUserContext();
    loadTutorListings();
    requestUserLocation();
});

// =====================================================================
// 1. QUẢN LÝ VAI TRÒ & NGỮ CẢNH TƯƠNG TÁC (ROLE SWITCHER)
// =====================================================================

async function checkUserContext() {
    try {
        const res = await fetch('/api/auth/current-user');
        const data = await res.json();
        currentUserContext = data;

        const roleSelect = document.getElementById('role-select');
        const roleBadge = document.getElementById('role-badge');
        const tutorActionLabel = document.getElementById('tutor-action-label');
        const btnTutorAction = document.getElementById('btn-tutor-action');

        if (roleSelect) roleSelect.value = data.role;
        if (roleBadge) {
            roleBadge.textContent = data.role === 'admin' ? 'Admin' : (data.role === 'tutor' ? 'Gia sư' : 'Người dùng');
            roleBadge.style.background = data.role === 'admin' ? '#ffebee' : (data.role === 'tutor' ? '#e8f5e9' : '#e8f4fd');
            roleBadge.style.color = data.role === 'admin' ? '#c62828' : (data.role === 'tutor' ? '#2e7d32' : '#1976d2');
        }

        if (data.role === 'tutor') {
            tutorActionLabel.textContent = 'Quản lý Gia sư (Đổi vị trí / Từ bỏ)';
            btnTutorAction.style.background = '#e8f5e9';
            btnTutorAction.style.color = '#2e7d32';
            btnTutorAction.style.borderColor = '#c8e6c9';
        } else if (data.role === 'admin') {
            tutorActionLabel.textContent = 'Kiểm duyệt Admin';
            btnTutorAction.style.background = '#ffebee';
            btnTutorAction.style.color = '#c62828';
            btnTutorAction.style.borderColor = '#ffcdd2';
        } else {
            tutorActionLabel.textContent = 'Đăng ký làm Gia sư';
            btnTutorAction.style.background = 'var(--primary-light)';
            btnTutorAction.style.color = 'var(--primary)';
            btnTutorAction.style.borderColor = 'var(--primary-border)';
        }
    } catch (e) {
        console.error('Lỗi khi tải context:', e);
    }
}

async function switchRole(newRole) {
    try {
        await fetch('/api/auth/switch-role', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: newRole })
        });
        await checkUserContext();
        loadTutorListings();
        loadMapTutors();
    } catch (e) {
        console.error('Lỗi chuyển role:', e);
    }
}

function handleTutorActionClick() {
    if (!currentUserContext) return;
    if (currentUserContext.role === 'tutor') {
        openTutorManagementModal();
    } else if (currentUserContext.role === 'admin') {
        window.location.href = '/admin.html';
    } else {
        openApplyModal();
    }
}

// =====================================================================
// 2. BẢN ĐỒ KHU VỰC LEAFLET.JS & ĐỊNH VỊ BẮT BUỘC KHI TỪ CHỐI GPS
// =====================================================================

function initLeafletMap() {
    // Khởi tạo bản đồ mặc định tại trung tâm Hà Nội
    map = L.map('leaflet-map').setView([userLocation.lat, userLocation.lng], 13);

    // Sử dụng OpenStreetMap tile layer chuẩn
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 18
    }).addTo(map);

    // Đánh dấu vị trí người dùng
    updateUserMarker();
    loadMapTutors();
}

function updateUserMarker() {
    if (userMarker) {
        map.removeLayer(userMarker);
    }

    const userIcon = L.divIcon({
        className: 'user-map-pin',
        html: `<div style="background: #0084ff; color: white; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 6px rgba(0,0,0,0.3); border: 2px solid white;"><i class="fa-solid fa-user"></i></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
    });

    userMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon }).addTo(map);
    userMarker.bindPopup(`<b>Vị trí của bạn</b><br>${userLocation.district}, ${userLocation.province}`).openPopup();

    document.getElementById('location-text').textContent = `${userLocation.district}, ${userLocation.province}`;
}

// Yêu cầu quyền GPS của trình duyệt
function requestUserLocation() {
    if (!navigator.geolocation) {
        showMandatoryGpsModal();
        return;
    }

    navigator.geolocation.getCurrentPosition(
        (position) => {
            userLocation.lat = position.coords.latitude;
            userLocation.lng = position.coords.longitude;
            userLocation.district = 'Khu vực hiện tại';
            userLocation.province = 'GPS';
            map.setView([userLocation.lat, userLocation.lng], 13);
            updateUserMarker();
        },
        (error) => {
            console.warn('GPS bị từ chối hoặc lỗi:', error.message);
            // BẮT BUỘC NGƯỜI DÙNG NHẬP TAY TỈNH/THÀNH VÀ QUẬN/HUYỆN
            showMandatoryGpsModal();
        },
        { timeout: 6000 }
    );
}

function showMandatoryGpsModal() {
    const modal = document.getElementById('mandatory-gps-modal');
    if (modal) modal.classList.add('show');
}

function promptManualLocation() {
    showMandatoryGpsModal();
}

const DISTRICT_COORDS = {
    'Hà Nội': {
        'Cầu Giấy': [21.033333, 105.783333],
        'Ba Đình': [21.033889, 105.814167],
        'Đống Đa': [21.018056, 105.829444],
        'Hai Bà Trưng': [21.008333, 105.852778],
        'Tây Hồ': [21.066667, 105.816667],
        'Thanh Xuân': [20.998333, 105.805556]
    },
    'Hồ Chí Minh': {
        'Quận 1': [10.775844, 106.701756],
        'Quận 3': [10.784369, 106.684449],
        'Bình Thạnh': [10.803889, 106.698333],
        'Tân Bình': [10.801389, 106.655556],
        'Thủ Đức': [10.850000, 106.750000]
    },
    'Đà Nẵng': {
        'Hải Châu': [16.068333, 108.220833],
        'Thanh Khê': [16.060000, 108.188889],
        'Sơn Trà': [16.088889, 108.244444]
    }
};

function loadDistrictsForManualSelect(province) {
    const districtSelect = document.getElementById('gps-district-select');
    districtSelect.innerHTML = '';
    const districts = Object.keys(DISTRICT_COORDS[province] || {});
    districts.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d;
        opt.textContent = d;
        districtSelect.appendChild(opt);
    });
}

function confirmManualLocation() {
    const province = document.getElementById('gps-province-select').value;
    const district = document.getElementById('gps-district-select').value;
    const coords = (DISTRICT_COORDS[province] && DISTRICT_COORDS[province][district]) || [21.033333, 105.783333];

    userLocation.lat = coords[0];
    userLocation.lng = coords[1];
    userLocation.province = province;
    userLocation.district = district;

    map.setView([userLocation.lat, userLocation.lng], 13);
    updateUserMarker();

    document.getElementById('mandatory-gps-modal').classList.remove('show');

    // Lọc lại danh sách theo khu vực người dùng
    currentFilter.province = province;
    currentFilter.district = district;
    loadTutorListings();
}

// Tải danh sách tọa độ gia sư đã được Admin duyệt lên bản đồ
async function loadMapTutors() {
    try {
        const res = await fetch('/api/map/tutors');
        const points = await res.json();

        // Xóa markers cũ
        tutorMarkers.forEach(m => map.removeLayer(m));
        tutorMarkers = [];

        points.forEach(tutor => {
            const tutorIcon = L.divIcon({
                className: 'tutor-map-pin',
                html: `
                    <div style="background: #4f46e5; color: white; border-radius: 50%; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 8px rgba(79,70,229,0.45); border: 2px solid white; cursor: pointer;">
                        <img src="${tutor.avatar}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">
                    </div>
                `,
                iconSize: [36, 36],
                iconAnchor: [18, 18]
            });

            const marker = L.marker([tutor.latitude, tutor.longitude], { icon: tutorIcon }).addTo(map);

            const formatText = tutor.teaching_format === 'both' ? 'Online & Offline' : (tutor.teaching_format === 'online' ? 'Chỉ Online' : 'Chỉ Offline');

            const popupContent = `
                <div style="font-family: sans-serif; width: 220px; padding: 4px;">
                    <div style="font-weight: bold; font-size: 14px; color: #4f46e5; margin-bottom: 2px;">${tutor.name}</div>
                    <div style="font-size: 11px; color: #666; margin-bottom: 6px;">${tutor.headline}</div>
                    <div style="font-size: 11px; margin-bottom: 4px;"><strong>Môn:</strong> ${tutor.subjects.join(', ')}</div>
                    <div style="font-size: 11px; margin-bottom: 4px;"><strong>Hình thức:</strong> ${formatText}</div>
                    <div style="font-size: 11px; margin-bottom: 4px; color: #0ea5e9;"><strong>👥 Đang kèm:</strong> ${tutor.current_students_count} học viên</div>
                    <div style="font-size: 13px; font-weight: bold; color: #4f46e5; margin-top: 6px;">${tutor.hourly_rate.toLocaleString()} đ/h</div>
                    <div style="display: flex; gap: 6px; margin-top: 8px;">
                        <button onclick="openTutorDetailModal(${tutor.tutorId})" style="flex: 1; background: #f0f0f0; border: 1px solid #ddd; padding: 4px 6px; font-size: 11px; border-radius: 3px; cursor: pointer;">Chi tiết</button>
                        <button onclick="openChatWithTutor(${tutor.tutorId})" style="flex: 1; background: #4f46e5; color: white; border: none; padding: 4px 6px; font-size: 11px; border-radius: 3px; cursor: pointer;">Chat ngay</button>
                    </div>
                </div>
            `;
            marker.bindPopup(popupContent);
            tutorMarkers.push(marker);
        });
    } catch (e) {
        console.error('Lỗi tải bản đồ:', e);
    }
}

// =====================================================================
// 3. DANH SÁCH GIA SƯ (SHOPEE-LIKE CATALOG)
// =====================================================================

async function loadTutorListings() {
    try {
        const params = new URLSearchParams();
        if (currentFilter.subject) params.append('subject', currentFilter.subject);
        if (currentFilter.format && currentFilter.format !== 'all') params.append('format', currentFilter.format);
        if (currentFilter.maxPrice) params.append('maxPrice', currentFilter.maxPrice);
        if (currentFilter.search) params.append('search', currentFilter.search);

        const res = await fetch(`/api/tutors?${params.toString()}`);
        const data = await res.json();
        let items = data.data || [];

        // Sắp xếp
        if (currentFilter.sortBy === 'students') {
            items.sort((a, b) => b.current_students_count - a.current_students_count);
        } else if (currentFilter.sortBy === 'rating') {
            items.sort((a, b) => b.rating_score - a.rating_score);
        } else if (currentFilter.sortBy === 'price_asc') {
            items.sort((a, b) => a.hourly_rate - b.hourly_rate);
        }

        renderTutorCards(items);
        document.getElementById('results-count').textContent = `Hiển thị ${items.length} gia sư`;
    } catch (e) {
        console.error('Lỗi tải danh sách gia sư:', e);
    }
}

function renderTutorCards(tutors) {
    const grid = document.getElementById('tutor-grid');
    if (!tutors.length) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 40px; background: white; border-radius: 8px;">
                <i class="fa-solid fa-user-slash fa-3x" style="color: #ccc; margin-bottom: 12px;"></i>
                <p style="font-size: 15px; color: #777;">Không tìm thấy gia sư phù hợp với tiêu chí lọc của bạn.</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = tutors.map(t => {
        let formatBadge = '';
        if (t.teaching_format === 'both') {
            formatBadge = `<span class="format-badge format-both"><i class="fa-solid fa-laptop-code"></i> Cả Online & Offline</span>`;
        } else if (t.teaching_format === 'online') {
            formatBadge = `<span class="format-badge format-online"><i class="fa-solid fa-globe"></i> Dạy Online</span>`;
        } else {
            formatBadge = `<span class="format-badge format-offline"><i class="fa-solid fa-house-user"></i> Trực tiếp tại nhà</span>`;
        }

        const subjectTags = t.subjects.map(s => `<span class="subject-tag">${s}</span>`).join('');

        return `
            <div class="tutor-card" onclick="openTutorDetailModal(${t.tutorId})">
                <span class="card-top-badge"><i class="fa-solid fa-check"></i> Yêu thích</span>
                <div class="tutor-banner">
                    <div class="tutor-avatar-wrap">
                        <img src="${t.avatar}" class="tutor-avatar" alt="${t.name}">
                    </div>
                </div>
                <div class="card-body">
                    <div class="tutor-name">
                        <span>${t.name}</span>
                        <i class="fa-solid fa-circle-check verified-icon" title="Đã được Admin xác thực hồ sơ"></i>
                    </div>
                    <div class="tutor-title">${t.title}</div>
                    
                    <div class="subject-tags">${subjectTags}</div>
                    <div>${formatBadge}</div>

                    <!-- CHỈ SỐ QUAN TRỌNG: SỐ HỌC VIÊN ĐANG KÈM -->
                    <div class="student-counter-stat" title="Chỉ số tăng khi có xác nhận 2 chiều giữa phụ huynh và gia sư">
                        <span><i class="fa-solid fa-users"></i> Đang kèm:</span>
                        <strong>${t.current_students_count} học viên</strong>
                    </div>

                    <div class="location-snippet">
                        <i class="fa-solid fa-location-dot" style="color: #999;"></i>
                        <span>${t.district}, ${t.province}</span>
                    </div>

                    <div class="card-footer">
                        <div>
                            <span class="price-text">${t.hourly_rate.toLocaleString()} đ</span>
                            <span class="price-unit">/giờ</span>
                        </div>
                        <button class="btn-card-chat" onclick="event.stopPropagation(); openChatWithTutor(${t.tutorId})">
                            <i class="fa-regular fa-comment-dots"></i> Chat ngay
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// BỘ LỌC
function setSubjectFilter(subject, el) {
    currentFilter.subject = subject;
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    if (el) el.classList.add('active');
    loadTutorListings();
}

function setFormatFilter(format) {
    currentFilter.format = format;
    loadTutorListings();
}

function updatePriceLabel(val) {
    currentFilter.maxPrice = val;
    document.getElementById('price-display').textContent = `Dưới ${parseInt(val).toLocaleString()} đ/giờ`;
    loadTutorListings();
}

function resetFilters() {
    currentFilter = { subject: '', format: 'all', maxPrice: 600000, search: '', sortBy: 'popular' };
    document.getElementById('price-range').value = 600000;
    document.getElementById('price-display').textContent = 'Tất cả mức giá';
    document.getElementById('main-search-input').value = '';
    loadTutorListings();
}

function setSort(sortType, el) {
    currentFilter.sortBy = sortType;
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    if (el) el.classList.add('active');
    loadTutorListings();
}

function handleSearch() {
    const q = document.getElementById('main-search-input').value.trim();
    currentFilter.search = q;
    loadTutorListings();
}

// =====================================================================
// 4. XỬ LÝ NỘP HỒ SƠ ĐĂNG KÝ GIA SƯ & KHÓA 24H
// =====================================================================

function openApplyModal() {
    const modal = document.getElementById('apply-tutor-modal');
    modal.classList.add('active');

    // Kiểm tra xem user hiện tại có đang bị khóa 24h không
    if (currentUserContext && currentUserContext.profile && currentUserContext.profile.application) {
        const app = currentUserContext.profile.application;
        if (app.status === 'rejected' && app.cooldown_until) {
            const cooldown = new Date(app.cooldown_until);
            const now = new Date();
            if (now < cooldown) {
                const lockAlert = document.getElementById('cooldown-lock-alert');
                const lockCountdown = document.getElementById('cooldown-countdown');
                const reasonsList = document.getElementById('cooldown-reasons-list');
                const noteEl = document.getElementById('cooldown-note');

                lockAlert.style.display = 'flex';
                document.getElementById('btn-submit-app').disabled = true;

                const remainingMs = cooldown - now;
                const hours = Math.floor(remainingMs / 3600000);
                const minutes = Math.floor((remainingMs % 3600000) / 60000);
                lockCountdown.textContent = `Thời gian khóa còn lại: ${hours} giờ ${minutes} phút.`;

                reasonsList.innerHTML = (app.rejection_checklist || []).map(r => `<li><i class="fa-solid fa-xmark"></i> ${r}</li>`).join('');
                noteEl.textContent = app.rejection_note ? `Ghi chú Admin: "${app.rejection_note}"` : '';
                return;
            }
        }
    }

    document.getElementById('cooldown-lock-alert').style.display = 'none';
    document.getElementById('btn-submit-app').disabled = false;
}

function closeApplyModal() {
    document.getElementById('apply-tutor-modal').classList.remove('active');
}

async function submitTutorApplication(e) {
    e.preventDefault();

    const payload = {
        full_name: document.getElementById('app-fullname').value,
        phone: document.getElementById('app-phone').value,
        headline: document.getElementById('app-headline').value,
        education: document.getElementById('app-education').value,
        experience_years: document.getElementById('app-experience').value,
        id_card_number: document.getElementById('app-idcard').value,
        teaching_format: document.getElementById('app-format').value,
        hourly_rate: document.getElementById('app-rate').value,
        subjects: document.getElementById('app-subjects').value.split(',').map(s => s.trim()),
        address_province: document.getElementById('app-province').value,
        address_district: document.getElementById('app-district').value,
        address_detail: document.getElementById('app-detail').value,
        latitude: document.getElementById('app-lat').value,
        longitude: document.getElementById('app-lng').value,
        bio: document.getElementById('app-bio').value
    };

    try {
        const res = await fetch('/api/applications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (res.ok) {
            alert('🎉 ' + data.message);
            closeApplyModal();
            checkUserContext();
        } else if (res.status === 403 && data.is_locked) {
            alert('⛔ ' + data.error);
        } else {
            alert('Lỗi: ' + (data.error || 'Không thể nộp hồ sơ'));
        }
    } catch (e) {
        console.error(e);
        alert('Lỗi kết nối tới máy chủ');
    }
}

// =====================================================================
// 5. MODAL QUẢN LÝ GIA SƯ: ĐỔI VỊ TRÍ & TỪ BỎ VAI TRÒ
// =====================================================================

function openTutorManagementModal() {
    document.getElementById('tutor-management-modal').classList.add('active');
}
function closeTutorManagementModal() {
    document.getElementById('tutor-management-modal').classList.remove('active');
}

function switchTutorTab(tab) {
    if (tab === 'location') {
        document.getElementById('tutor-tab-location').style.display = 'block';
        document.getElementById('tutor-tab-surrender').style.display = 'none';
        document.getElementById('tab-loc-btn').classList.add('active');
        document.getElementById('tab-sur-btn').classList.remove('active');
    } else {
        document.getElementById('tutor-tab-location').style.display = 'none';
        document.getElementById('tutor-tab-surrender').style.display = 'block';
        document.getElementById('tab-loc-btn').classList.remove('active');
        document.getElementById('tab-sur-btn').classList.add('active');
    }
}

async function submitLocationChange(e) {
    e.preventDefault();
    const tutorId = (currentUserContext && currentUserContext.profile && currentUserContext.profile.tutor) 
        ? currentUserContext.profile.tutor.id : 1;

    const payload = {
        tutor_id: tutorId,
        new_province: document.getElementById('new-province').value,
        new_district: document.getElementById('new-district').value,
        new_detail: document.getElementById('new-detail').value,
        new_latitude: document.getElementById('new-lat').value,
        new_longitude: document.getElementById('new-lng').value
    };

    try {
        const res = await fetch('/api/tutors/location-change', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
            alert('✅ ' + data.message);
            closeTutorManagementModal();
        } else {
            alert('⛔ ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối máy chủ');
    }
}

async function submitSurrenderRole(e) {
    e.preventDefault();
    if (!confirm('Bạn có chắc chắn muốn gửi yêu cầu từ bỏ vai trò Gia sư để quay lại làm Người dùng?')) return;

    const tutorId = (currentUserContext && currentUserContext.profile && currentUserContext.profile.tutor) 
        ? currentUserContext.profile.tutor.id : 1;
    const reason = document.getElementById('surrender-reason').value;

    try {
        const res = await fetch('/api/tutors/surrender', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tutor_id: tutorId, reason })
        });
        const data = await res.json();
        if (res.ok) {
            alert('ℹ️ ' + data.message);
            closeTutorManagementModal();
            checkUserContext();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi gửi yêu cầu');
    }
}

// =====================================================================
// 6. XEM CHI TIẾT GIA SƯ & ĐĂNG KÝ HỌC KÈM
// =====================================================================

async function openTutorDetailModal(tutorId) {
    const modal = document.getElementById('tutor-detail-modal');
    const content = document.getElementById('tutor-detail-content');
    content.innerHTML = '<div style="text-align: center; padding: 20px;">Đang tải...</div>';
    modal.classList.add('active');

    try {
        const res = await fetch(`/api/tutors/${tutorId}`);
        const data = await res.json();
        const listing = data.listing;

        content.innerHTML = `
            <div style="display: flex; gap: 16px; margin-bottom: 16px; align-items: center;">
                <img src="${data.avatar}" style="width: 70px; height: 70px; border-radius: 50%; object-fit: cover; border: 2px solid var(--primary);">
                <div>
                    <h3 style="font-size: 18px; margin-bottom: 4px;">${data.name} <i class="fa-solid fa-circle-check verified-icon"></i></h3>
                    <div style="font-size: 13px; color: #555;">${data.headline}</div>
                    <div style="font-size: 12px; color: #777; margin-top: 2px;"><i class="fa-solid fa-location-dot"></i> ${data.address_detail}, ${data.district}, ${data.province}</div>
                </div>
            </div>

            <div style="background: #fff8e1; border: 1px solid #ffe082; padding: 10px 14px; border-radius: 6px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-size: 12px; color: #666;">Chỉ số uy tín:</span>
                    <strong style="color: #e65100; font-size: 14px; display: block;">👥 Đang kèm: ${listing ? listing.current_students_count : 0} học viên</strong>
                </div>
                <div>
                    <span style="font-size: 12px; color: #666;">Đánh giá:</span>
                    <strong style="color: #f57f17; font-size: 14px; display: block;">⭐ 5.0 / 5.0 (Tuyệt vời)</strong>
                </div>
                <div>
                    <span style="font-size: 12px; color: #666;">Học phí:</span>
                    <strong style="color: var(--primary); font-size: 16px; display: block;">${listing ? listing.hourly_rate.toLocaleString() : 0} đ/h</strong>
                </div>
            </div>

            <div class="form-group">
                <label class="form-label">Trình độ & Học vấn:</label>
                <div style="font-size: 13px; color: #444; background: #fafafa; padding: 8px 12px; border-radius: 4px;">${data.education} (Kinh nghiệm ${data.experience_years} năm)</div>
            </div>

            <div class="form-group">
                <label class="form-label">Phương pháp & Giới thiệu:</label>
                <div style="font-size: 13px; color: #444; background: #fafafa; padding: 8px 12px; border-radius: 4px; line-height: 1.5;">${data.bio || 'Chưa cập nhật'}</div>
            </div>

            <div class="form-group">
                <label class="form-label">Môn nhận dạy:</label>
                <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                    ${(listing ? listing.subjects : []).map(s => `<span class="subject-tag" style="font-size: 12px; padding: 4px 8px;">${s}</span>`).join('')}
                </div>
            </div>

            <div style="display: flex; gap: 10px; margin-top: 24px;">
                <button class="btn-primary" style="flex: 1;" onclick="requestLearnWithTutor(${data.tutorId}, ${listing ? listing.id : 1}, '${listing ? listing.subjects[0] : ''}')">
                    <i class="fa-solid fa-handshake"></i> Đăng ký học kèm (Tạo xác nhận 2 chiều)
                </button>
                <button class="btn-secondary" style="flex: 1; border-color: var(--primary); color: var(--primary);" onclick="closeTutorDetailModal(); openChatWithTutor(${data.tutorId});">
                    <i class="fa-regular fa-comment-dots"></i> Chat ngay với gia sư
                </button>
            </div>
        `;
    } catch (e) {
        content.innerHTML = '<div style="color: red;">Không thể tải thông tin chi tiết gia sư.</div>';
    }
}

function closeTutorDetailModal() {
    document.getElementById('tutor-detail-modal').classList.remove('active');
}

// Học viên bấm Đăng ký học kèm -> Khởi tạo xác nhận 2 chiều
async function requestLearnWithTutor(tutorId, listingId, subject) {
    try {
        const res = await fetch('/api/teaching-confirmations/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tutor_id: tutorId,
                listing_id: listingId,
                subject: subject || 'Toán học',
                teaching_format: 'both'
            })
        });
        const data = await res.json();
        if (res.ok) {
            alert('🎉 ' + data.message + '\n\nSau khi gia sư đăng nhập và bấm "Chấp nhận dạy", chỉ số "Số học viên đang kèm" sẽ tự động tăng +1!');
            closeTutorDetailModal();
            openTeachingConfirmationsModal();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối máy chủ');
    }
}

// =====================================================================
// 7. QUẢN LÝ LỚP HỌC & XÁC NHẬN 2 CHIỀU
// =====================================================================

async function openTeachingConfirmationsModal() {
    const modal = document.getElementById('confirmations-modal');
    const list = document.getElementById('confirmations-list');
    list.innerHTML = '<div style="text-align: center; padding: 20px;">Đang tải danh sách...</div>';
    modal.classList.add('active');

    try {
        const res = await fetch('/api/teaching-confirmations');
        const items = await res.json();

        if (!items.length) {
            list.innerHTML = '<div style="text-align: center; color: #777;">Chưa có yêu cầu lớp học nào.</div>';
            return;
        }

        list.innerHTML = items.map(c => {
            const isFullyConfirmed = c.student_confirmed && c.tutor_confirmed;
            return `
                <div style="background: #fafafa; border: 1px solid #eee; border-radius: 6px; padding: 12px 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div style="font-weight: bold; font-size: 14px;">Môn học: ${c.subject}</div>
                        <div style="font-size: 12px; color: #666; margin-top: 2px;">
                            Học viên: <strong>${c.student_name}</strong> | Gia sư: <strong>${c.tutor_name}</strong>
                        </div>
                        <div style="margin-top: 6px; display: flex; gap: 8px; font-size: 11px;">
                            <span style="color: ${c.student_confirmed ? '#2e7d32' : '#c62828'}; font-weight: bold;">
                                <i class="fa-solid fa-${c.student_confirmed ? 'check' : 'xmark'}"></i> Học viên: ${c.student_confirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}
                            </span>
                            <span>•</span>
                            <span style="color: ${c.tutor_confirmed ? '#2e7d32' : '#f57f17'}; font-weight: bold;">
                                <i class="fa-solid fa-${c.tutor_confirmed ? 'check' : 'hourglass-half'}"></i> Gia sư: ${c.tutor_confirmed ? 'Đã xác nhận dạy' : 'Chờ xác nhận'}
                            </span>
                        </div>
                    </div>

                    <div>
                        ${isFullyConfirmed ? 
                            `<span class="badge-status badge-approved" style="padding: 6px 12px; font-size: 12px;"><i class="fa-solid fa-circle-check"></i> Đang giảng dạy (+1 Học viên)</span>` :
                            `<button class="btn-primary" style="padding: 6px 12px; font-size: 12px;" onclick="tutorConfirmHandshake(${c.id})">
                                <i class="fa-solid fa-check"></i> Gia sư bấm đồng ý dạy
                            </button>`
                        }
                    </div>
                </div>
            `;
        }).join('');
    } catch (e) {
        list.innerHTML = '<div style="color: red;">Không thể tải danh sách xác nhận.</div>';
    }
}

function closeTeachingConfirmationsModal() {
    document.getElementById('confirmations-modal').classList.remove('active');
}

async function tutorConfirmHandshake(confId) {
    try {
        const res = await fetch(`/api/teaching-confirmations/${confId}/tutor-confirm`, {
            method: 'POST'
        });
        const data = await res.json();
        if (res.ok) {
            alert('🎯 ' + data.message);
            openTeachingConfirmationsModal();
            loadTutorListings();
            loadMapTutors();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối');
    }
}
