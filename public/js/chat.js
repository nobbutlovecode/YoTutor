/**
 * Chat.js - Shopee Chat Real-time Widget
 * Xử lý chat trực tiếp, chế độ Chỉ đọc (read-only) khi gia sư xin từ bỏ,
 * và ẩn hoàn toàn kèm thông báo "Gia sư không tồn tại" khi Admin duyệt.
 */

let socket = null;
let currentConversation = null;
let currentChatTutorId = null;

// Khởi tạo Socket.io
try {
    socket = io();
    socket.on('connect', () => {
        console.log('⚡ Đã kết nối Socket.IO');
    });

    socket.on('new_message', (msg) => {
        if (currentConversation && msg.conversation_id === currentConversation.id) {
            appendMessageBubble(msg);
        }
    });

    // Lắng nghe sự kiện thay đổi trạng thái vai trò của gia sư real-time
    socket.on('tutor_status_changed', (data) => {
        if (currentChatTutorId === data.tutorId) {
            applyChatMode(data.chatMode);
        }
    });
} catch (e) {
    console.warn('Socket.IO chưa khả dụng:', e);
}

function toggleChatDock() {
    const dock = document.getElementById('shopee-chat-dock');
    dock.classList.toggle('minimized');
    const icon = document.getElementById('chat-toggle-icon');
    if (dock.classList.contains('minimized')) {
        icon.className = 'fa-solid fa-chevron-up';
    } else {
        icon.className = 'fa-solid fa-chevron-down';
    }
}

// Mở khung chat với gia sư cụ thể (khi click nút "Chat ngay" từ Card hoặc Map popup)
async function openChatWithTutor(tutorId) {
    currentChatTutorId = tutorId;
    const dock = document.getElementById('shopee-chat-dock');
    dock.classList.remove('minimized');
    document.getElementById('chat-toggle-icon').className = 'fa-solid fa-chevron-down';

    const headerName = document.getElementById('chat-header-name');
    const headerSub = document.getElementById('chat-header-sub');
    const headerAvatar = document.getElementById('chat-header-avatar');
    const bannerTitle = document.getElementById('chat-banner-title');
    const bannerPrice = document.getElementById('chat-banner-price');
    const msgContainer = document.getElementById('chat-messages');

    headerName.textContent = 'Đang kết nối...';
    headerSub.textContent = '';
    msgContainer.innerHTML = '<div style="text-align: center; color: #888; padding: 20px;">Đang tải hội thoại...</div>';

    try {
        const res = await fetch(`/api/chat/conversation?tutor_id=${tutorId}`);
        const data = await res.json();

        // 1. TRƯỜNG HỢP GIA SƯ ĐÃ TỪ BỎ (RETIRED) -> ẨN HOÀN TOÀN & THÔNG BÁO "GIA SƯ KHÔNG TỒN TẠI"
        if (data.status === 'hidden' || !data.conversation) {
            headerName.textContent = 'Gia sư không tồn tại';
            headerSub.textContent = 'Đã ngưng hoạt động';
            applyChatMode('hidden');
            return;
        }

        currentConversation = data.conversation;

        // Cập nhật thông tin gia sư & tin đăng mini-preview
        headerName.textContent = data.tutor.name;
        headerSub.textContent = data.tutor.status === 'surrender_pending' ? 'Chờ duyệt từ bỏ vai trò' : 'Đang hoạt động';
        if (data.tutor.avatar) headerAvatar.src = data.tutor.avatar;

        if (data.listing) {
            bannerTitle.textContent = data.listing.title;
            bannerPrice.textContent = `${data.listing.hourly_rate.toLocaleString()} đ/h`;
            document.getElementById('chat-listing-banner').style.display = 'flex';
        } else {
            document.getElementById('chat-listing-banner').style.display = 'none';
        }

        // Tham gia phòng socket
        if (socket) {
            socket.emit('join_conversation', currentConversation.id);
        }

        // Áp dụng trạng thái chat (normal | read_only | hidden)
        applyChatMode(currentConversation.status);

        // Hiển thị lịch sử tin nhắn
        msgContainer.innerHTML = '';
        (data.messages || []).forEach(m => appendMessageBubble(m));
        scrollToBottom();

    } catch (e) {
        console.error('Lỗi tải chat:', e);
        headerName.textContent = 'Lỗi kết nối';
    }
}

// Áp dụng chế độ chat theo đúng các quy tắc nghiệp vụ
function applyChatMode(mode) {
    const warningBanner = document.getElementById('chat-warning-banner');
    const retiredNotice = document.getElementById('chat-retired-notice');
    const msgContainer = document.getElementById('chat-messages');
    const inputBar = document.querySelector('.chat-input-bar');
    const inputText = document.getElementById('chat-input-text');
    const sendBtn = document.getElementById('chat-send-btn');

    if (mode === 'read_only') {
        // TRƯỜNG HỢP ĐANG CHỜ DUYỆT TỪ BỎ -> CHẾ ĐỘ CHỈ ĐỌC
        warningBanner.style.display = 'flex';
        retiredNotice.style.display = 'none';
        msgContainer.style.display = 'flex';
        inputBar.style.display = 'flex';

        inputText.disabled = true;
        inputText.placeholder = 'Chế độ chỉ đọc (Gia sư đang chờ duyệt từ bỏ)...';
        sendBtn.disabled = true;
    } else if (mode === 'hidden') {
        // TRƯỜNG HỢP ADMIN ĐÃ DUYỆT TỪ BỎ -> ẨN HOÀN TOÀN, HIỂN THỊ "GIA SƯ KHÔNG TỒN TẠI"
        warningBanner.style.display = 'none';
        retiredNotice.style.display = 'block';
        msgContainer.style.display = 'none';
        inputBar.style.display = 'none';
        document.getElementById('chat-listing-banner').style.display = 'none';
    } else {
        // BÌNH THƯỜNG
        warningBanner.style.display = 'none';
        retiredNotice.style.display = 'none';
        msgContainer.style.display = 'flex';
        inputBar.style.display = 'flex';

        inputText.disabled = false;
        inputText.placeholder = 'Nhập tin nhắn...';
        sendBtn.disabled = false;
    }
}

function appendMessageBubble(msg) {
    const container = document.getElementById('chat-messages');
    const bubble = document.createElement('div');
    bubble.className = `msg-bubble ${msg.sender_type}`;

    const timeStr = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    bubble.innerHTML = `
        <div>${escapeHtml(msg.content)}</div>
        <div class="msg-time">${timeStr}</div>
    `;

    container.appendChild(bubble);
    scrollToBottom();
}

function scrollToBottom() {
    const container = document.getElementById('chat-messages');
    container.scrollTop = container.scrollHeight;
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input-text');
    const text = input.value.trim();
    if (!text || !currentConversation) return;

    if (currentConversation.status === 'read_only') {
        alert('Đoạn chat đang ở chế độ CHỈ ĐỌC. Không thể gửi tin nhắn.');
        return;
    }
    if (currentConversation.status === 'hidden') {
        alert('Gia sư không tồn tại.');
        return;
    }

    input.value = '';

    try {
        const res = await fetch('/api/chat/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                conversation_id: currentConversation.id,
                content: text
            })
        });

        const data = await res.json();
        if (!res.ok) {
            alert('Không thể gửi tin: ' + (data.error || 'Lỗi server'));
        }
    } catch (e) {
        console.error('Lỗi gửi tin nhắn:', e);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
