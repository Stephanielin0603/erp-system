// ==================== //
// 使用者認證系統
// ==================== //

class AuthSystem {
    constructor() {
        this.currentUser = null;
        this.init();
    }

    init() {
        // 檢查是否已登入
        this.checkAuth();

        // 如果在登入頁面，設定表單事件
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }
    }

    // ==================== //
    // 認證檢查
    // ==================== //
    checkAuth() {
        const currentPage = window.location.pathname;
        const isLoginPage = currentPage.includes('login.html');

        // 檢查記住我的設定
        const rememberedUser = localStorage.getItem('rememberedUser');
        if (rememberedUser) {
            this.currentUser = JSON.parse(rememberedUser);
        } else {
            this.currentUser = sessionStorage.getItem('currentUser')
                ? JSON.parse(sessionStorage.getItem('currentUser'))
                : null;
        }

        // 如果在登入頁面且已登入，重導向到主頁
        if (isLoginPage && this.currentUser) {
            window.location.href = 'salary.html'; // Redirect to salary.html as main entry
            return;
        }

        // 如果不在登入頁面且未登入，重導向到登入頁
        if (!isLoginPage && !this.currentUser) {
            window.location.href = 'login.html';
            return;
        }
    }

    // ==================== //
    // 登入處理
    // ==================== //
    async handleLogin(e) {
        e.preventDefault();

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const rememberMe = document.getElementById('rememberMe').checked;

        // 驗證輸入
        if (!username || !password) {
            this.showToast('⚠️', '請輸入使用者名稱和密碼');
            return;
        }

        // Check if running on file protocol (no server)
        if (window.location.protocol === 'file:') {
            console.log('Running on file protocol, skipping server check.');
            this.handleLocalLogin(username, password, rememberMe);
            return;
        }

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok) {
                this.loginSuccess(data.user, rememberMe);
            } else {
                this.showToast('❌', data.message || '登入失敗');
            }
        } catch (error) {
            console.log('Server not reachable, trying offline mode...', error);
            this.handleLocalLogin(username, password, rememberMe);
        }
    }

    handleLocalLogin(username, password, rememberMe) {
        // Ensure data exists
        if (window.DemoData && !localStorage.getItem('users')) {
            window.DemoData.createUsers();
        }

        const users = JSON.parse(localStorage.getItem('users') || '[]');
        const user = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.password === password);

        if (user) {
            this.loginSuccess(user, rememberMe, true);
        } else {
            this.showToast('❌', '帳號或密碼錯誤 (離線模式)');
        }
    }

    loginSuccess(user, rememberMe, isOffline = false) {
        const roleText = user.role === 'admin' ? '（管理員）' : '';
        const offlineText = isOffline ? ' (離線)' : '';
        this.showToast('✅', `歡迎回來，${user.username}！${roleText}${offlineText}`);

        // 儲存登入狀態
        const userSession = {
            username: user.username,
            displayName: user.displayName || user.username,
            role: user.role || 'employee',
            loginTime: new Date().toISOString()
        };

        if (rememberMe) {
            localStorage.setItem('rememberedUser', JSON.stringify(userSession));
        } else {
            sessionStorage.setItem('currentUser', JSON.stringify(userSession));
        }

        // 延遲跳轉
        setTimeout(() => {
            window.location.href = 'salary.html';
        }, 1000);
    }

    // ==================== //
    // 檢查是否為管理員
    // ==================== //
    isAdmin() {
        const user = this.getCurrentUser();
        return user && user.role === 'admin';
    }

    // ==================== //
    // 登出處理
    // ==================== //
    logout() {
        localStorage.removeItem('rememberedUser');
        sessionStorage.removeItem('currentUser');
        this.currentUser = null;
        window.location.href = 'login.html';
    }

    // ==================== //
    // 取得當前使用者
    // ==================== //
    getCurrentUser() {
        if (!this.currentUser) {
            const rememberedUser = localStorage.getItem('rememberedUser');
            if (rememberedUser) {
                this.currentUser = JSON.parse(rememberedUser);
            } else {
                const sessionUser = sessionStorage.getItem('currentUser');
                if (sessionUser) {
                    this.currentUser = JSON.parse(sessionUser);
                }
            }
        }
        return this.currentUser;
    }

    // ==================== //
    // Toast 通知
    // ==================== //
    showToast(icon, message) {
        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toastIcon');
        const toastMessage = document.getElementById('toastMessage');

        if (!toast || !toastIcon || !toastMessage) return;

        toastIcon.textContent = icon;
        toastMessage.textContent = message;

        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}

// ==================== //
// 初始化認證系統
// ==================== //
document.addEventListener('DOMContentLoaded', () => {
    window.authSystem = new AuthSystem();
});
