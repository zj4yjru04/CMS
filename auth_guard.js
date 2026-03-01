// auth_guard.js (v67.5)

export function protectPage(requiredRole) {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    const token = localStorage.getItem('authToken');

    if (!user || !token) {
        alert('偵測到您尚未登入，將跳轉至登入頁面。');
        window.top.location.href = '/index.html';
        return;
    }

    // --- v67.5 核心修改: 管理者擁有所有權限 ---
    if (user.role === 'manager') {
        return; // 管理員直接放行
    }
    
    if (user.role !== requiredRole) {
        const roleMap = { 'counter': '櫃檯', 'doctor': '醫師' };
        alert(`權限不足。您的角色是「${roleMap[user.role] || user.role}」，無法進入「${requiredRole === 'doctor' ? '診間' : '櫃檯'}」頁面。`);
        
        const defaultPage = user.role === 'doctor' ? 'doctor.html' : 'counter.html';
        
        // 使用 top 來操作最外層的 portal 視窗
        if(window.top) {
            const frame = window.top.document.getElementById('contentFrame');
            if(frame) frame.src = defaultPage;
            
            const navLinks = window.top.document.querySelectorAll('.nav-link');
            navLinks.forEach(link => {
                link.classList.toggle('active', link.dataset.page === user.role);
            });
        }
        return;
    }
}