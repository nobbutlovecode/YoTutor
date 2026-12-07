/**
 * Admin.js - Quản lý kiểm duyệt Admin
 * Phê duyệt / Từ chối kèm checklist và khóa 24h,
 * Duyệt đổi vị trí, Duyệt từ bỏ vai trò gia sư
 */

document.addEventListener('DOMContentLoaded', () => {
    loadApplications();
    loadLocations();
    loadSurrenders();
});

function switchAdminTab(tab, el) {
    document.querySelectorAll('.admin-tab-btn').forEach(b => b.classList.remove('active'));
    if (el) el.classList.add('active');

    document.getElementById('section-applications').style.display = tab === 'applications' ? 'block' : 'none';
    document.getElementById('section-locations').style.display = tab === 'locations' ? 'block' : 'none';
    document.getElementById('section-surrenders').style.display = tab === 'surrenders' ? 'block' : 'none';
}

// =====================================================================
// 1. DUYỆT HỒ SƠ ĐĂNG KÝ GIA SƯ
// =====================================================================

async function loadApplications() {
    try {
        const res = await fetch('/api/admin/applications');
        const apps = await res.json();
        document.getElementById('cnt-apps').textContent = apps.filter(a => a.status === 'pending').length;

        const tbody = document.getElementById('tbody-applications');
        if (!apps.length) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; color: #888;">Không có hồ sơ nào.</td></tr>';
            return;
        }

        tbody.innerHTML = apps.map(a => {
            let statusBadge = `<span class="badge-status badge-pending">Chờ duyệt</span>`;
            if (a.status === 'approved') statusBadge = `<span class="badge-status badge-approved">Đã duyệt</span>`;
            if (a.status === 'rejected') statusBadge = `<span class="badge-status badge-rejected">Đã từ chối (Khóa 24h)</span>`;

            const formatLabel = a.teaching_format === 'both' ? 'Cả hai' : (a.teaching_format === 'online' ? 'Online' : 'Offline');

            let actions = '';
            if (a.status === 'pending') {
                actions = `
                    <button class="btn-primary" style="padding: 4px 8px; font-size: 11px; background: #2e7d32;" onclick="approveApplication(${a.id})">
                        <i class="fa-solid fa-check"></i> Duyệt
                    </button>
                    <button class="btn-primary" style="padding: 4px 8px; font-size: 11px; background: #c62828; margin-left: 4px;" onclick="openRejectModal(${a.id}, 'application')">
                        <i class="fa-solid fa-xmark"></i> Từ chối
                    </button>
                `;
            } else if (a.status === 'rejected') {
                actions = `<span style="font-size: 11px; color: #c62828;">Khóa đến: ${new Date(a.cooldown_until).toLocaleTimeString()}</span>`;
            } else {
                actions = `<span style="font-size: 11px; color: #2e7d32;">Đã tạo tin đăng</span>`;
            }

            return `
                <tr>
                    <td>#${a.id}</td>
                    <td>
                        <strong>${a.full_name}</strong><br>
                        <span style="font-size: 11px; color: #666;">${a.phone}</span><br>
                        <span style="font-size: 11px; color: #888;">CCCD: ${a.id_card_number}</span>
                    </td>
                    <td>
                        <div style="font-weight: 500;">${a.headline}</div>
                        <div style="font-size: 11px; color: #666;">${a.education} (${a.experience_years} năm KN)</div>
                    </td>
                    <td>${(a.subjects || []).join(', ')}</td>
                    <td>
                        <div>${formatLabel}</div>
                        <strong style="color: var(--primary);">${(a.hourly_rate || 0).toLocaleString()} đ/h</strong>
                    </td>
                    <td>
                        <span style="font-size: 12px;">${a.address_district}, ${a.address_province}</span><br>
                        <span style="font-size: 10px; color: #999;">Lat: ${a.latitude}, Lng: ${a.longitude}</span>
                    </td>
                    <td>${statusBadge}</td>
                    <td>${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        console.error(e);
    }
}

async function approveApplication(appId) {
    if (!confirm('Bạn có chắc chắn muốn phê duyệt hồ sơ này làm Gia sư và tạo tin đăng tự động?')) return;
    try {
        const res = await fetch(`/api/admin/applications/${appId}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'approve' })
        });
        const data = await res.json();
        if (res.ok) {
            alert('✅ ' + data.message);
            loadApplications();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối máy chủ');
    }
}

// =====================================================================
// 2. DUYỆT THAY ĐỔI VỊ TRÍ GIA SƯ
// =====================================================================

async function loadLocations() {
    try {
        const res = await fetch('/api/admin/location-requests');
        const locs = await res.json();
        document.getElementById('cnt-locs').textContent = locs.filter(l => l.status === 'pending').length;

        const tbody = document.getElementById('tbody-locations');
        if (!locs.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #888;">Không có yêu cầu đổi vị trí nào.</td></tr>';
            return;
        }

        tbody.innerHTML = locs.map(l => {
            let statusBadge = `<span class="badge-status badge-pending">Chờ duyệt</span>`;
            if (l.status === 'approved') statusBadge = `<span class="badge-status badge-approved">Đã duyệt (Đã sync map)</span>`;
            if (l.status === 'rejected') statusBadge = `<span class="badge-status badge-rejected">Từ chối</span>`;

            let actions = '';
            if (l.status === 'pending') {
                actions = `
                    <button class="btn-primary" style="padding: 4px 8px; font-size: 11px; background: #2e7d32;" onclick="approveLocation(${l.id})">
                        <i class="fa-solid fa-check"></i> Duyệt sync map
                    </button>
                    <button class="btn-primary" style="padding: 4px 8px; font-size: 11px; background: #c62828; margin-left: 4px;" onclick="openRejectModal(${l.id}, 'location')">
                        <i class="fa-solid fa-xmark"></i> Từ chối
                    </button>
                `;
            } else {
                actions = `<span style="font-size: 11px; color: #666;">Đã xử lý</span>`;
            }

            return `
                <tr>
                    <td>#${l.id}</td>
                    <td>Gia sư #${l.tutor_id}</td>
                    <td>
                        <div>${l.old_address}</div>
                        <span style="font-size: 10px; color: #888;">[${l.old_latitude}, ${l.old_longitude}]</span>
                    </td>
                    <td>
                        <strong style="color: #1976d2;">${l.new_address_detail}, ${l.new_address_district}, ${l.new_address_province}</strong><br>
                        <span style="font-size: 10px; color: #1976d2;">[${l.new_latitude}, ${l.new_longitude}]</span>
                    </td>
                    <td>${statusBadge}</td>
                    <td>${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        console.error(e);
    }
}

async function approveLocation(locId) {
    if (!confirm('Duyệt vị trí mới này và đồng bộ hiển thị lên bản đồ Leaflet?')) return;
    try {
        const res = await fetch(`/api/admin/location-requests/${locId}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'approve' })
        });
        const data = await res.json();
        if (res.ok) {
            alert('✅ ' + data.message);
            loadLocations();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối máy chủ');
    }
}

// =====================================================================
// 3. DUYỆT TỪ BỎ VAI TRÒ GIA SƯ
// =====================================================================

async function loadSurrenders() {
    try {
        const res = await fetch('/api/admin/surrender-requests');
        const list = await res.json();
        document.getElementById('cnt-surrenders').textContent = list.filter(s => s.status === 'pending').length;

        const tbody = document.getElementById('tbody-surrenders');
        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #888;">Không có yêu cầu từ bỏ vai trò nào.</td></tr>';
            return;
        }

        tbody.innerHTML = list.map(s => {
            let statusBadge = `<span class="badge-status badge-pending">Chờ duyệt từ bỏ</span>`;
            if (s.status === 'approved') statusBadge = `<span class="badge-status badge-approved">Đã duyệt (Đã ẩn tin & chat)</span>`;
            if (s.status === 'rejected') statusBadge = `<span class="badge-status badge-rejected">Từ chối</span>`;

            let actions = '';
            if (s.status === 'pending') {
                actions = `
                    <button class="btn-primary" style="padding: 4px 8px; font-size: 11px; background: #d32f2f;" onclick="approveSurrender(${s.id})">
                        <i class="fa-solid fa-user-xmark"></i> Phê duyệt từ bỏ
                    </button>
                    <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px; margin-left: 4px;" onclick="rejectSurrender(${s.id})">
                        Từ chối
                    </button>
                `;
            } else {
                actions = `<span style="font-size: 11px; color: #666;">Đã xử lý</span>`;
            }

            return `
                <tr>
                    <td>#${s.id}</td>
                    <td>
                        <strong>${s.tutor_name}</strong> (ID: #${s.tutor_id})<br>
                        <span style="font-size: 11px; color: #666;">${s.headline}</span>
                    </td>
                    <td>
                        <div style="font-style: italic; color: #333;">"${s.reason}"</div>
                    </td>
                    <td>${new Date(s.created_at).toLocaleDateString()}</td>
                    <td>${statusBadge}</td>
                    <td>${actions}</td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        console.error(e);
    }
}

async function approveSurrender(surrenderId) {
    if (!confirm('XÁC NHẬN PHÊ DUYỆT TỪ BỎ VAI TRÒ GIA SƯ:\n- Toàn bộ tin đăng của gia sư này sẽ bị ẩn hoàn toàn (lịch sử vẫn được giữ).\n- Đoạn chat với gia sư này sẽ bị ẩn hoàn toàn và hiển thị thông báo "Gia sư không tồn tại".\n- Tài khoản quay lại làm Người dùng.\n\nBạn có chắc chắn?')) return;

    try {
        const res = await fetch(`/api/admin/surrender-requests/${surrenderId}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'approve' })
        });
        const data = await res.json();
        if (res.ok) {
            alert('🎉 ' + data.message);
            loadSurrenders();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi kết nối máy chủ');
    }
}

async function rejectSurrender(surrenderId) {
    try {
        const res = await fetch(`/api/admin/surrender-requests/${surrenderId}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'reject' })
        });
        const data = await res.json();
        if (res.ok) {
            alert('ℹ️ ' + data.message);
            loadSurrenders();
        }
    } catch (e) {
        alert('Lỗi');
    }
}

// =====================================================================
// 4. MODAL TỪ CHỐI KÈM CHECKLIST & KHÓA 24H
// =====================================================================

function openRejectModal(id, type) {
    document.getElementById('reject-target-id').value = id;
    document.getElementById('reject-type').value = type;
    document.querySelectorAll('input[name="rejection_reason"]').forEach(cb => cb.checked = false);
    document.getElementById('reject-custom-note').value = '';
    document.getElementById('reject-modal').classList.add('active');
}

function closeRejectModal() {
    document.getElementById('reject-modal').classList.remove('active');
}

async function submitRejectionWithChecklist(e) {
    e.preventDefault();
    const id = document.getElementById('reject-target-id').value;
    const type = document.getElementById('reject-type').value;

    const checkedReasons = Array.from(document.querySelectorAll('input[name="rejection_reason"]:checked'))
        .map(cb => cb.value);

    if (!checkedReasons.length) {
        alert('Vui lòng tích chọn ít nhất 1 lý do/mục chưa đạt để phản hồi tới người dùng!');
        return;
    }

    const customNote = document.getElementById('reject-custom-note').value;

    const endpoint = type === 'application' 
        ? `/api/admin/applications/${id}/review`
        : `/api/admin/location-requests/${id}/review`;

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'reject',
                rejection_checklist: checkedReasons,
                rejection_note: customNote
            })
        });

        const data = await res.json();
        if (res.ok) {
            alert('⛔ ' + data.message);
            closeRejectModal();
            if (type === 'application') loadApplications();
            else loadLocations();
        } else {
            alert('Lỗi: ' + data.error);
        }
    } catch (e) {
        alert('Lỗi gửi yêu cầu');
    }
}
