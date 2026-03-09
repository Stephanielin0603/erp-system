// ==================== //
// 差勤系統 JavaScript
// ==================== //

class AttendanceSystem {
    constructor() {
        // 取得當前登入使用者
        this.currentUser = this.getCurrentUser();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        this.currentStatus = 'none'; // none, clocked-in, clocked-out
        this.todayRecord = null;
        this.records = this.loadRecords();
        this.overtimeRecords = this.loadOvertimeRecords();

        // 工作時間設定 (09:00 - 18:00)
        this.workStartTime = '09:00';
        this.workEndTime = '18:00';

        this.init();
    }

    init() {
        this.updateDateTime();
        this.setupEventListeners();
        this.loadTodayRecord();
        this.updateUI();
        this.renderRecords();
        this.populateMonthFilter();
        this.updateStatistics();
        this.displayUserInfo();

        // Update time every second
        setInterval(() => this.updateDateTime(), 1000);
    }

    // ==================== //
    // 使用者相關功能
    // ==================== //
    getCurrentUser() {
        const rememberedUser = localStorage.getItem('rememberedUser');
        if (rememberedUser) {
            return JSON.parse(rememberedUser);
        }
        const sessionUser = sessionStorage.getItem('currentUser');
        if (sessionUser) {
            return JSON.parse(sessionUser);
        }
        return null;
    }

    displayUserInfo() {
        const userNameElement = document.getElementById('userName');
        if (userNameElement && this.currentUser) {
            userNameElement.textContent = this.currentUser.displayName || this.currentUser.username;
        }
    }

    // ==================== //
    // Date & Time Functions
    // ==================== //
    updateDateTime() {
        const now = new Date();

        // Update header time
        const headerTime = document.getElementById('currentTime');
        headerTime.textContent = this.formatDateTime(now);

        // Update clock display
        const clockTime = document.getElementById('clockTime');
        const clockDate = document.getElementById('clockDate');

        clockTime.textContent = this.formatTime(now);
        clockDate.textContent = this.formatDate(now);
    }

    formatTime(date) {
        return date.toLocaleTimeString('zh-TW', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        });
    }

    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const weekday = weekdays[date.getDay()];

        return `${year}年${month}月${day}日 星期${weekday}`;
    }

    formatDateTime(date) {
        return date.toLocaleString('zh-TW', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        });
    }

    getTodayKey() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }

    // ==================== //
    // Event Listeners
    // ==================== //
    setupEventListeners() {
        // Tab switching
        const clockTab = document.getElementById('clockTab');
        const overtimeTab = document.getElementById('overtimeTab');
        const leaveTab = document.getElementById('leaveTab');
        const tripTab = document.getElementById('tripTab');
        const expenseTab = document.getElementById('expenseTab');
        const clockContent = document.getElementById('clockContent');
        const overtimeContent = document.getElementById('overtimeContent');
        const leaveContent = document.getElementById('leaveContent');
        const tripContent = document.getElementById('tripContent');
        const expenseContent = document.getElementById('expenseContent');

        const tabs = [
            { btn: clockTab, content: clockContent },
            { btn: overtimeTab, content: overtimeContent },
            { btn: leaveTab, content: leaveContent },
            { btn: tripTab, content: tripContent },
            { btn: expenseTab, content: expenseContent }
        ];

        tabs.forEach(({ btn, content }) => {
            if (btn && content) {
                btn.addEventListener('click', () => {
                    tabs.forEach(t => {
                        if (t.btn && t.content) {
                            t.btn.classList.remove('active');
                            t.content.classList.remove('active');
                        }
                    });
                    btn.classList.add('active');
                    content.classList.add('active');
                });
            }
        });

        // Clock buttons
        const clockInBtn = document.getElementById('clockInBtn');
        const clockOutBtn = document.getElementById('clockOutBtn');
        const overtimeForm = document.getElementById('overtimeForm');
        const leaveForm = document.getElementById('leaveForm');
        const tripForm = document.getElementById('tripForm');
        const expenseForm = document.getElementById('expenseForm');
        const monthFilter = document.getElementById('monthFilter');
        const typeFilter = document.getElementById('typeFilter');
        const logoutBtn = document.getElementById('logoutBtn');

        if (clockInBtn) clockInBtn.addEventListener('click', () => this.clockIn());
        if (clockOutBtn) clockOutBtn.addEventListener('click', () => this.clockOut());
        if (overtimeForm) overtimeForm.addEventListener('submit', (e) => this.submitOvertime(e));
        if (leaveForm) leaveForm.addEventListener('submit', (e) => this.submitLeave(e));
        if (tripForm) tripForm.addEventListener('submit', (e) => this.submitTrip(e));
        if (expenseForm) expenseForm.addEventListener('submit', (e) => this.submitExpense(e));
        if (monthFilter) monthFilter.addEventListener('change', () => this.renderRecords());
        if (typeFilter) typeFilter.addEventListener('change', () => this.renderRecords());

        // 登出按鈕
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.logout());
        }
    }

    logout() {
        if (confirm('確定要登出嗎？')) {
            localStorage.removeItem('rememberedUser');
            sessionStorage.removeItem('currentUser');
            window.location.href = 'login.html';
        }
    }

    // ==================== //
    // Clock In/Out Functions
    // ==================== //
    clockIn() {
        const now = new Date();
        const todayKey = this.getTodayKey();

        this.todayRecord = {
            date: todayKey,
            clockIn: this.formatTime(now),
            clockOut: null,
            workHours: 0,
            type: 'attendance',
            username: this.currentUser.username,  // 加入使用者資訊
            status: this.calculateStatus(this.formatTime(now), null)
        };

        this.currentStatus = 'clocked-in';
        this.saveTodayRecord();
        this.updateUI();
        this.showToast('✅', '上班打卡成功');
    }

    clockOut() {
        if (!this.todayRecord) return;

        const now = new Date();
        this.todayRecord.clockOut = this.formatTime(now);

        // Calculate work hours
        const clockInTime = this.parseTime(this.todayRecord.clockIn);
        const clockOutTime = this.parseTime(this.todayRecord.clockOut);
        const diffMs = clockOutTime - clockInTime;
        const diffHours = diffMs / (1000 * 60 * 60);
        this.todayRecord.workHours = Math.round(diffHours * 10) / 10;

        // 更新狀態 (檢查早退)
        this.todayRecord.status = this.calculateStatus(this.todayRecord.clockIn, this.todayRecord.clockOut);

        this.currentStatus = 'clocked-out';

        // Save to records
        this.records.push({ ...this.todayRecord });
        this.saveRecords();
        this.saveTodayRecord();
        this.updateUI();
        this.renderRecords();
        this.updateStatistics();
        this.showToast('✅', '下班打卡成功');
    }

    parseTime(timeStr) {
        const today = new Date();
        const [hours, minutes, seconds] = timeStr.split(':').map(Number);
        today.setHours(hours, minutes, seconds || 0, 0);
        return today;
    }

    calculateStatus(clockIn, clockOut) {
        let status = [];

        if (clockIn && this.isTimeAfter(clockIn, this.workStartTime)) {
            status.push('遲到');
        }

        if (clockOut && this.isTimeBefore(clockOut, this.workEndTime)) {
            status.push('早退');
        }

        if (status.length === 0) return '正常';
        return status.join(' & ');
    }

    isTimeAfter(timeStr, targetTimeStr) {
        if (!timeStr) return false;
        const time = this.parseTime(timeStr);
        const target = this.parseTime(targetTimeStr);
        // Add a small buffer of 1 minute if needed, but keeping strict for now
        return time > target;
    }

    isTimeBefore(timeStr, targetTimeStr) {
        if (!timeStr) return false;
        const time = this.parseTime(timeStr);
        const target = this.parseTime(targetTimeStr);
        return time < target;
    }

    renderStatusBadge(status) {
        if (!status || status === '正常') {
            return '<span class="status-badge normal">正常</span>';
        }

        let html = '';
        if (status.includes('遲到')) {
            html += '<span class="status-badge late">遲到</span>';
        }
        if (status.includes('早退')) {
            html += '<span class="status-badge early">早退</span>';
        }
        // Fallback for combined string if we want to separate badges, 
        // or just return the text if it's complex. 
        // For now, let's just stick to the text generation logic.

        // Actually, let's parse the string "遲到 & 早退"
        if (status.includes('&')) {
            return '<span class="status-badge late">遲到</span> <span class="status-badge early">早退</span>';
        }

        return html || status;
    }

    // ==================== //
    // Overtime Functions
    // ==================== //
    submitOvertime(e) {
        e.preventDefault();

        const date = document.getElementById('overtimeDate').value;
        const startTime = document.getElementById('overtimeStart').value;
        const endTime = document.getElementById('overtimeEnd').value;
        const reason = document.getElementById('overtimeReason').value;

        // Calculate overtime hours
        const start = new Date(`${date}T${startTime}`);
        const end = new Date(`${date}T${endTime}`);
        const diffMs = end - start;
        const diffHours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;

        if (diffHours <= 0) {
            this.showToast('⚠️', '結束時間必須晚於開始時間');
            return;
        }

        const overtimeRecord = {
            date: date,
            clockIn: startTime,
            clockOut: endTime,
            workHours: diffHours,
            type: 'overtime',
            note: reason,
            username: this.currentUser.username  // 加入使用者資訊
        };

        this.overtimeRecords.push(overtimeRecord);
        this.saveOvertimeRecords();
        this.renderRecords();
        this.updateStatistics();

        // Reset form
        e.target.reset();

        this.showToast('✅', '加班申請已提交');
    }

    // ==================== //
    // 請假申請功能
    // ==================== //
    submitLeave(e) {
        e.preventDefault();

        const type = document.getElementById('leaveType').value;
        const date = document.getElementById('leaveDate').value;
        const startTime = document.getElementById('leaveStart').value;
        const endTime = document.getElementById('leaveEnd').value;
        const reason = document.getElementById('leaveReason').value;

        // 計算請假時數
        const start = new Date(`${date}T${startTime}`);
        const end = new Date(`${date}T${endTime}`);
        const diffMs = end - start;
        const hours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;

        if (hours <= 0) {
            this.showToast('⚠️', '結束時間必須晚於開始時間');
            return;
        }

        const leaveRecord = {
            id: Date.now(),
            username: this.currentUser.username,
            type: type,
            date: date,
            startTime: startTime,
            endTime: endTime,
            hours: hours,
            reason: reason,
            createdAt: new Date().toISOString()
        };

        // 儲存到 localStorage
        let leaveRecords = JSON.parse(localStorage.getItem('leaveRecords')) || [];
        leaveRecords.push(leaveRecord);
        localStorage.setItem('leaveRecords', JSON.stringify(leaveRecords));

        // 更新顯示
        this.renderRecords();
        this.updateStatistics();

        // 重置表單
        e.target.reset();

        const typeNames = {
            sick: '病假',
            personal: '事假',
            annual: '特休',
            unpaid: '無薪假'
        };

        this.showToast('✅', `${typeNames[type]}申請已提交`);
    }

    submitTrip(e) {
        e.preventDefault();

        const startDate = document.getElementById('tripStartDate').value;
        const endDate = document.getElementById('tripEndDate').value;
        const destination = document.getElementById('tripDestination').value;
        const allowance = parseFloat(document.getElementById('tripAllowance').value);
        const purpose = document.getElementById('tripPurpose').value;

        // 計算出差天數
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffMs = end - start;
        const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + 1;

        if (days <= 0) {
            this.showToast('⚠️', '結束日期必須晚於或等於開始日期');
            return;
        }

        const tripRecord = {
            id: Date.now(),
            username: this.currentUser.username,
            startDate,
            endDate,
            destination,
            days,
            allowance,
            purpose,
            createdAt: new Date().toISOString()
        };

        // 儲存到 localStorage
        let tripRecords = JSON.parse(localStorage.getItem('tripRecords')) || [];
        tripRecords.push(tripRecord);
        localStorage.setItem('tripRecords', JSON.stringify(tripRecords));

        // 更新顯示 (如果之後要顯示出差紀錄，現在先不顯示於出缺勤列表因為它結構不同)
        // this.renderRecords(); 

        // 重置表單
        e.target.reset();
        this.showToast('✅', '出差申請已提交');
    }

    submitExpense(e) {
        e.preventDefault();

        const category = document.getElementById('expenseCategory').value;
        const date = document.getElementById('expenseDate').value;
        const amount = parseFloat(document.getElementById('expenseAmount').value);
        const note = document.getElementById('expenseNote').value;

        if (amount <= 0) {
            this.showToast('⚠️', '金額必須大於 0');
            return;
        }

        const expenseRecord = {
            id: Date.now(),
            username: this.currentUser.username,
            category,
            date,
            amount,
            note,
            createdAt: new Date().toISOString()
        };

        // 儲存到 localStorage
        let expenseRecords = JSON.parse(localStorage.getItem('expenseRecords')) || [];
        expenseRecords.push(expenseRecord);
        localStorage.setItem('expenseRecords', JSON.stringify(expenseRecords));

        // 重置表單
        e.target.reset();
        this.showToast('✅', '費用申報已提交');
    }

    // ==================== //
    // UI Update Functions
    // ==================== //
    updateUI() {
        const clockInBtn = document.getElementById('clockInBtn');
        const clockOutBtn = document.getElementById('clockOutBtn');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        const todaySummary = document.getElementById('todaySummary');

        // Reset classes
        statusIndicator.classList.remove('active', 'completed');

        if (this.currentStatus === 'none') {
            clockInBtn.disabled = false;
            clockOutBtn.disabled = true;
            statusText.textContent = '尚未打卡';
            todaySummary.innerHTML = '<p>請點擊上方按鈕進行打卡</p>';
        } else if (this.currentStatus === 'clocked-in') {
            clockInBtn.disabled = true;
            clockOutBtn.disabled = false;
            statusIndicator.classList.add('active');
            statusText.textContent = '已上班打卡';

            if (this.todayRecord) {
                todaySummary.innerHTML = `
                    <p><strong>上班時間：</strong>${this.todayRecord.clockIn}</p>
                    <p style="color: var(--color-text-tertiary); font-size: var(--font-size-xs);">請記得下班打卡</p>
                `;
            }
        } else if (this.currentStatus === 'clocked-out') {
            clockInBtn.disabled = true;
            clockOutBtn.disabled = true;
            statusIndicator.classList.add('completed');
            statusText.textContent = '今日已完成打卡';

            if (this.todayRecord) {
                todaySummary.innerHTML = `
                    <p><strong>上班時間：</strong>${this.todayRecord.clockIn}</p>
                    <p><strong>下班時間：</strong>${this.todayRecord.clockOut}</p>
                    <p><strong>工作時數：</strong>${this.todayRecord.workHours} 小時</p>
                `;
            }
        }
    }

    // ==================== //
    // Records Functions
    // ==================== //
    renderRecords() {
        const tbody = document.getElementById('recordsTableBody');
        const monthFilter = document.getElementById('monthFilter').value;
        const typeFilter = document.getElementById('typeFilter').value;

        // Combine and sort records - 只顯示當前使用者的紀錄
        let allRecords = [
            ...this.records.filter(r => r.username === this.currentUser.username),
            ...this.overtimeRecords.filter(r => r.username === this.currentUser.username)
        ];

        // Apply filters
        if (monthFilter !== 'all') {
            allRecords = allRecords.filter(record => record.date.startsWith(monthFilter));
        }

        if (typeFilter !== 'all') {
            allRecords = allRecords.filter(record => record.type === typeFilter);
        }

        // Sort by date (newest first)
        allRecords.sort((a, b) => new Date(b.date) - new Date(a.date));

        if (allRecords.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="6">
                        <div class="empty-message">
                            <span class="empty-icon">📋</span>
                            <p>尚無紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = allRecords.map(record => {
            // 如果是打卡紀錄且沒有狀態，則自動計算
            if (record.type === 'attendance' && !record.status) {
                record.status = this.calculateStatus(record.clockIn, record.clockOut);
            }

            return `
            <tr>
                <td>${this.formatDisplayDate(record.date)}</td>
                <td>
                    <span class="record-type ${record.type}">
                        ${record.type === 'attendance' ? '打卡紀錄' : '加班紀錄'}
                    </span>
                </td>
                <td>${record.clockIn || '-'}</td>
                <td>${record.clockOut || '-'}</td>
                <td>${record.workHours ? record.workHours + ' 小時' : '-'}</td>
                <td>${this.renderStatusBadge(record.status)}</td>
                <td>${record.note || '-'}</td>
            </tr>
        `}).join('');
    }

    formatDisplayDate(dateStr) {
        const date = new Date(dateStr);
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const weekday = weekdays[date.getDay()];

        return `${month}/${day} (${weekday})`;
    }

    populateMonthFilter() {
        const monthFilter = document.getElementById('monthFilter');

        // 只取得當前使用者的紀錄
        const allRecords = [
            ...this.records.filter(r => r.username === this.currentUser.username),
            ...this.overtimeRecords.filter(r => r.username === this.currentUser.username)
        ];

        // Get unique months
        const months = new Set();
        allRecords.forEach(record => {
            const month = record.date.substring(0, 7); // YYYY-MM
            months.add(month);
        });

        // Sort months (newest first)
        const sortedMonths = Array.from(months).sort().reverse();

        // Add options
        sortedMonths.forEach(month => {
            const option = document.createElement('option');
            option.value = month;
            const [year, monthNum] = month.split('-');
            option.textContent = `${year}年${monthNum}月`;
            monthFilter.appendChild(option);
        });
    }

    // ==================== //
    // Statistics Functions
    // ==================== //
    updateStatistics() {
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        // Filter current month records - 只計算當前使用者的紀錄
        const monthAttendanceRecords = this.records.filter(r =>
            r.username === this.currentUser.username &&
            r.date.startsWith(currentMonth) &&
            r.clockOut !== null
        );

        const monthOvertimeRecords = this.overtimeRecords.filter(r =>
            r.username === this.currentUser.username &&
            r.date.startsWith(currentMonth)
        );

        // Calculate statistics
        const attendanceDays = monthAttendanceRecords.length;
        const overtimeHours = monthOvertimeRecords.reduce((sum, r) => sum + r.workHours, 0);
        const totalWorkHours = monthAttendanceRecords.reduce((sum, r) => sum + r.workHours, 0);
        const avgWorkHours = attendanceDays > 0 ? Math.round((totalWorkHours / attendanceDays) * 10) / 10 : 0;

        // Update UI
        document.getElementById('monthAttendance').textContent = attendanceDays;
        document.getElementById('monthOvertime').textContent = Math.round(overtimeHours * 10) / 10;
        document.getElementById('avgWorkHours').textContent = avgWorkHours;
    }

    // ==================== //
    // Storage Functions
    // ==================== //
    loadRecords() {
        const data = localStorage.getItem('attendanceRecords');
        return data ? JSON.parse(data) : [];
    }

    saveRecords() {
        localStorage.setItem('attendanceRecords', JSON.stringify(this.records));
    }

    loadOvertimeRecords() {
        const data = localStorage.getItem('overtimeRecords');
        return data ? JSON.parse(data) : [];
    }

    saveOvertimeRecords() {
        localStorage.setItem('overtimeRecords', JSON.stringify(this.overtimeRecords));
    }

    loadTodayRecord() {
        const todayKey = this.getTodayKey();
        const data = localStorage.getItem('todayRecord');

        if (data) {
            const record = JSON.parse(data);

            // Check if it's today's record and belongs to current user
            if (record.date === todayKey && record.username === this.currentUser.username) {
                this.todayRecord = record;

                if (record.clockOut) {
                    this.currentStatus = 'clocked-out';
                } else if (record.clockIn) {
                    this.currentStatus = 'clocked-in';
                }
            } else if (record.date !== todayKey) {
                // Clear old record
                localStorage.removeItem('todayRecord');
            }
        }
    }

    saveTodayRecord() {
        if (this.todayRecord) {
            localStorage.setItem('todayRecord', JSON.stringify(this.todayRecord));
        }
    }

    // ==================== //
    // Toast Notification
    // ==================== //
    showToast(icon, message) {
        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toastIcon');
        const toastMessage = document.getElementById('toastMessage');

        toastIcon.textContent = icon;
        toastMessage.textContent = message;

        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}

// ==================== //
// Initialize Application
// ==================== //
document.addEventListener('DOMContentLoaded', () => {
    new AttendanceSystem();
});
