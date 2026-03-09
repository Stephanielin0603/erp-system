// ==================== //
// 薪資管理系統 JavaScript
// ==================== //

class SalaryManagementSystem {
    constructor() {
        // 取得當前登入使用者
        this.currentUser = this.getCurrentUser();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        // 初始化勞基法計算器
        this.laborCalc = new LaborStandardCalculator();

        // 薪資設定 (初始為預設，後續從 API 更新)
        this.salarySettings = {
            baseSalary: 40000,
            hourlyRate: 200,
            overtimeRate: 1.5,
            performanceGrade: 'B'
        };

        // 紀錄資料 (初始為空)
        this.leaveRecords = [];
        this.tripRecords = [];
        this.expenseRecords = [];
        this.attendanceRecords = [];
        this.overtimeRecords = [];
        this.users = []; // 快取使用者列表

        // 當前選擇的月份 (用於薪資計算)
        this.currentMonth = new Date();

        // 管理員模式（僅管理員可切換）
        this.isAdminMode = false;

        // 當前選擇的員工（管理員用）
        // 管理員預設查看所有員工，一般員工查看自己
        this.selectedEmployee = this.currentUser.role === 'admin' ? 'all' : this.currentUser.username;

        this.isOffline = false; // Offline mode flag

        this.init();
    }

    async init() {
        this.updateDateTime();
        this.setupEventListeners();
        this.displayUserInfo();
        this.setupAdminMode();

        try {
            await this.fetchAllData();
            this.showToast('✅', '資料載入完成');
        } catch (error) {
            console.error('資料載入失敗:', error);
            this.showToast('❌', '無法連線到資料庫');
        }

        this.loadSalarySettingsToUI();
        this.calculateSalary();
        this.renderLeaveRecords();
        this.renderOvertimeRecords();
        this.renderTripRecords();
        this.renderExpenseRecords();
        this.generateReport();
        this.populateMonthFilters();
        this.updateUIPermissions();
        this.setupReportDropdown();

        // Update time every second
        setInterval(() => this.updateDateTime(), 1000);
    }

    async fetchAllData() {
        // Check if running on file protocol
        if (window.location.protocol === 'file:') {
            console.log('Running on file protocol, switching to offline mode.');
            this.enableOfflineMode();
            return;
        }

        try {
            // 平行載入所有資料
            const [usersRes, leaveRes, overtimeRes, tripRes, expenseRes] = await Promise.all([
                fetch('/api/users'),
                fetch('/api/records/leave'),
                fetch('/api/records/overtime'),
                fetch('/api/records/trip'),
                fetch('/api/records/expense')
            ]);

            const [users, leave, overtime, trip, expense] = await Promise.all([
                usersRes.json(),
                leaveRes.json(),
                overtimeRes.json(),
                tripRes.json(),
                expenseRes.json()
            ]);

            if (users.data) this.users = users.data;
            if (leave.data) this.leaveRecords = leave.data;
            if (overtime.data) this.overtimeRecords = overtime.data;
            if (trip.data) this.tripRecords = trip.data;
            if (expense.data) this.expenseRecords = expense.data;

            // 更新 users 快取到 localStorage 以便其他頁面 (如 login) 使用
            localStorage.setItem('users', JSON.stringify(this.users));

        } catch (error) {
            console.error('API Error:', error);
            console.log('Switching to offline mode');
            this.enableOfflineMode();
        }
    }

    enableOfflineMode() {
        this.isOffline = true;
        this.showToast('⚠️', '伺服器未連線，已切換至離線模式');

        // Init demo data
        if (window.DemoData && !localStorage.getItem('users')) {
            window.DemoData.createUsers();
            window.DemoData.createRecords();
        }

        // Load all data from localStorage
        this.users = JSON.parse(localStorage.getItem('users') || '[]');
        this.leaveRecords = JSON.parse(localStorage.getItem('leaveRecords') || '[]');
        this.tripRecords = JSON.parse(localStorage.getItem('tripRecords') || '[]');
        this.overtimeRecords = JSON.parse(localStorage.getItem('overtimeRecords') || '[]');
        this.expenseRecords = JSON.parse(localStorage.getItem('expenseRecords') || '[]');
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
        const userRoleElement = document.getElementById('userRole');

        if (userNameElement && this.currentUser) {
            userNameElement.textContent = this.currentUser.displayName || this.currentUser.username;
        }

        if (userRoleElement && this.currentUser) {
            if (this.currentUser.role === 'admin') {
                userRoleElement.textContent = '管理員';
                userRoleElement.style.display = 'inline';
            } else {
                userRoleElement.style.display = 'none';
            }
        }
    }

    // ==================== //
    // 管理員模式功能
    // ==================== //
    setupAdminMode() {
        const modeToggle = document.getElementById('modeToggle');
        const employeeSelector = document.getElementById('employeeSelector');

        // 管理員自動進入管理模式，不需要切換
        if (this.currentUser.role === 'admin') {
            this.isAdminMode = true; // 直接設為管理模式

            // 隱藏模式切換開關
            if (modeToggle) {
                modeToggle.style.display = 'none';
            }

            // 填充員工選擇器
            this.populateEmployeeSelector();
            if (employeeSelector) {
                employeeSelector.style.display = 'block';
            }

            // 員工選擇事件
            if (employeeSelector) {
                employeeSelector.addEventListener('change', (e) => {
                    this.selectedEmployee = e.target.value;

                    if (!this.selectedEmployee || this.selectedEmployee === 'all') {
                        // 選所有員工時，只更新列表，不計算薪資
                        this.renderLeaveRecords();
                        this.renderOvertimeRecords();
                        this.renderTripRecords();
                        this.renderExpenseRecords();
                        // 可以選擇性清空薪資顯示，避免誤導
                        this.clearSalaryDisplay();
                    } else {
                        this.loadSalarySettingsToUI();
                        this.calculateSalary();
                        this.renderLeaveRecords();
                        this.renderOvertimeRecords();
                        this.renderTripRecords();
                        this.renderExpenseRecords();
                    }
                });
            }
        } else {
            // 一般員工隱藏所有管理功能
            if (modeToggle) {
                modeToggle.style.display = 'none';
            }
            if (employeeSelector) {
                employeeSelector.style.display = 'none';
            }
        }
    }

    populateEmployeeSelector() {
        const employeeSelector = document.getElementById('employeeSelector');
        const users = this.getAllUsers();

        // 清空選項
        employeeSelector.innerHTML = '';

        // 加入 "所有員工" 選項
        const allOption = document.createElement('option');
        allOption.value = 'all';
        allOption.textContent = '👥 所有員工';
        employeeSelector.appendChild(allOption);

        // 加入所有使用者
        users.forEach(user => {
            const option = document.createElement('option');
            option.value = user.username;
            option.textContent = `${user.displayName || user.username}${user.role === 'admin' ? ' (管理員)' : ''}`;
            employeeSelector.appendChild(option);
        });

        // 設定當前選擇
        employeeSelector.value = this.selectedEmployee;
    }

    getAllUsers() {
        return this.users || [];
    }

    getUserDisplayName(username) {
        const users = this.getAllUsers();
        const user = users.find(u => u.username === username);
        return user ? (user.displayName || user.username) : username;
    }

    getLeaveBadgeClass(type) {
        const types = {
            sick: 'warning',
            personal: 'secondary',
            annual: 'success',
            unpaid: 'danger',
            menstrual: 'info',
            marriage: 'primary',
            funeral: 'dark',
            maternity: 'success'
        };
        return types[type] || 'secondary';
    }

    updateModeUI() {
        const modeSwitch = document.getElementById('modeSwitch');
        const modeText = document.getElementById('modeText');

        if (this.isAdminMode) {
            modeSwitch.classList.add('admin');
            modeText.textContent = '管理模式';
        } else {
            modeSwitch.classList.remove('admin');
            modeText.textContent = '員工檢視';
        }
    }

    setupReportDropdown() {
        // 只有管理員才能看到財務分析報表和系統管理工具
        const financialReportLink = document.getElementById('financialReportLink');
        const adminToolsLink = document.getElementById('adminToolsLink');
        const adminDivider = document.getElementById('adminDivider');

        if (this.currentUser.role === 'admin') {
            if (financialReportLink) financialReportLink.style.display = 'flex';
            if (adminToolsLink) adminToolsLink.style.display = 'flex';
            if (adminDivider) adminDivider.style.display = 'block';
        } else {
            if (financialReportLink) financialReportLink.style.display = 'none';
            if (adminToolsLink) adminToolsLink.style.display = 'none';
            if (adminDivider) adminDivider.style.display = 'none';
        }
    }

    updateUIPermissions() {
        const isAdmin = this.currentUser.role === 'admin';
        const isEditable = isAdmin && this.isAdminMode;

        // 薪資設定區域
        const salaryInputs = [
            'baseSalary',
            'hourlyRate',
            'overtimeRate',
            'performanceGrade'
        ];

        salaryInputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.disabled = !isEditable;
            }
        });

        const saveSalaryBtn = document.getElementById('saveSalarySettingsBtn');
        if (saveSalaryBtn) {
            saveSalaryBtn.disabled = !isEditable;
        }

        // 管理員專用：顯示員工選擇器
        if (isAdmin) {
            this.showEmployeeSelectors();
        } else {
            this.hideEmployeeSelectors();
        }

        // 請假和出差表單
        const leaveForm = document.getElementById('leaveForm');
        const tripForm = document.getElementById('tripForm');

        if (leaveForm) {
            const leaveInputs = leaveForm.querySelectorAll('input, select, textarea, button[type="submit"]');
            leaveInputs.forEach(input => {
                // 不禁用員工選擇器
                if (input.id !== 'leaveEmployeeSelect' && input.id !== 'tripEmployeeSelect') {
                    input.disabled = false; // 管理員和一般員工都可以使用表單
                }
            });
        }

        if (tripForm) {
            const tripInputs = tripForm.querySelectorAll('input, select, textarea, button[type="submit"]');
            tripInputs.forEach(input => {
                // 不禁用員工選擇器
                if (input.id !== 'leaveEmployeeSelect' && input.id !== 'tripEmployeeSelect') {
                    input.disabled = false; // 管理員和一般員工都可以使用表單
                }
            });
        }

        // 隱藏/顯示申請表單區塊 (如果是管理員才顯示)
        const leaveSection = document.getElementById('leaveApplicationSection');
        const tripSection = document.getElementById('tripApplicationSection');

        if (leaveSection) leaveSection.style.display = isAdmin ? 'block' : 'none';
        if (tripSection) tripSection.style.display = isAdmin ? 'block' : 'none';
    }

    showEmployeeSelectors() {
        // 顯示員工選擇器
        const leaveSelectGroup = document.getElementById('leaveEmployeeSelectGroup');
        const tripSelectGroup = document.getElementById('tripEmployeeSelectGroup');

        if (leaveSelectGroup) leaveSelectGroup.style.display = 'flex';
        if (tripSelectGroup) tripSelectGroup.style.display = 'flex';

        // 填充員工列表
        this.populateEmployeeSelectors();
    }

    hideEmployeeSelectors() {
        const leaveSelectGroup = document.getElementById('leaveEmployeeSelectGroup');
        const tripSelectGroup = document.getElementById('tripEmployeeSelectGroup');

        if (leaveSelectGroup) leaveSelectGroup.style.display = 'none';
        if (tripSelectGroup) tripSelectGroup.style.display = 'none';
    }

    populateEmployeeSelectors() {
        const users = this.getAllUsers();
        const leaveSelect = document.getElementById('leaveEmployeeSelect');
        const tripSelect = document.getElementById('tripEmployeeSelect');

        const options = users.map(user => {
            const displayName = user.displayName || user.username;
            return `<option value="${user.username}">${displayName}</option>`;
        }).join('');

        if (leaveSelect) leaveSelect.innerHTML = options;
        if (tripSelect) tripSelect.innerHTML = options;
    }

    // ==================== //
    // Date & Time Functions
    // ==================== //
    updateDateTime() {
        const now = new Date();
        const headerTime = document.getElementById('currentTime');
        if (headerTime) {
            headerTime.textContent = this.formatDateTime(now);
        }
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

    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    formatDisplayDate(dateStr) {
        const date = new Date(dateStr);
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
        const weekday = weekdays[date.getDay()];
        return `${month}/${day} (${weekday})`;
    }

    getMonthKey(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }

    // ==================== //
    // Event Listeners
    // ==================== //
    setupEventListeners() {
        // Tab switching
        const tabs = document.querySelectorAll('.main-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });

        // Dropdown toggle (for mobile/touch devices)
        const dropdownBtn = document.getElementById('reportDropdownBtn');
        const dropdownMenu = document.getElementById('reportDropdownMenu');
        if (dropdownBtn && dropdownMenu) {
            dropdownBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                dropdownMenu.classList.toggle('show');
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', () => {
                dropdownMenu.classList.remove('show');
            });
        }

        // Salary settings
        document.getElementById('saveSalarySettingsBtn').addEventListener('click', () => this.saveSalarySettings());

        // Month navigation
        document.getElementById('prevMonthBtn').addEventListener('click', () => this.changeMonth(-1));
        document.getElementById('nextMonthBtn').addEventListener('click', () => this.changeMonth(1));

        // Leave form
        document.getElementById('leaveForm').addEventListener('submit', (e) => this.submitLeave(e));

        // Trip form
        document.getElementById('tripForm').addEventListener('submit', (e) => this.submitTrip(e));

        // Filters
        document.getElementById('leaveMonthFilter').addEventListener('change', () => this.renderLeaveRecords());
        document.getElementById('tripMonthFilter').addEventListener('change', () => this.renderTripRecords());
        document.getElementById('reportYearFilter').addEventListener('change', () => this.generateReport());

        // Export report
        document.getElementById('exportReportBtn').addEventListener('click', () => this.exportReport());

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());
    }

    switchTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.main-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.tab === tabName);
        });

        // Update tab panels
        document.querySelectorAll('.tab-panel').forEach(panel => {
            panel.classList.toggle('active', panel.id === `${tabName}Panel`);
        });
    }

    logout() {
        if (confirm('確定要登出嗎？')) {
            localStorage.removeItem('rememberedUser');
            sessionStorage.removeItem('currentUser');
            window.location.href = 'login.html';
        }
    }

    // ==================== //
    // 薪資設定功能
    // ==================== //
    loadSalarySettings() {
        // Find user settings from loaded users list
        const user = this.users.find(u => u.username === this.selectedEmployee);
        if (user) {
            return {
                baseSalary: user.baseSalary || 40000,
                hourlyRate: user.hourlyRate || 200,
                overtimeRate: user.overtimeRate || 1.5,
                performanceGrade: user.performanceGrade || 'B'
            };
        }
        return {
            baseSalary: 40000,
            hourlyRate: 200,
            overtimeRate: 1.5,
            performanceGrade: 'B'
        };
    }

    loadSalarySettingsToUI() {
        // 重新載入選定員工的設定
        this.salarySettings = this.loadSalarySettings();
        document.getElementById('baseSalary').value = this.salarySettings.baseSalary;
        document.getElementById('hourlyRate').value = this.salarySettings.hourlyRate;
        document.getElementById('overtimeRate').value = this.salarySettings.overtimeRate;
        document.getElementById('performanceGrade').value = this.salarySettings.performanceGrade;
    }

    async saveSalarySettings() {
        const newSettings = {
            baseSalary: parseFloat(document.getElementById('baseSalary').value) || 40000,
            hourlyRate: parseFloat(document.getElementById('hourlyRate').value) || 200,
            overtimeRate: parseFloat(document.getElementById('overtimeRate').value) || 1.5,
            performanceGrade: document.getElementById('performanceGrade').value
        };

        if (this.isOffline) {
            this.salarySettings = newSettings;
            // Update local user cache
            const uIndex = this.users.findIndex(u => u.username === this.selectedEmployee);
            if (uIndex !== -1) {
                this.users[uIndex] = { ...this.users[uIndex], ...newSettings };
                localStorage.setItem('users', JSON.stringify(this.users));
                // Also save specifically for salary calc
                localStorage.setItem(`salarySettings_${this.selectedEmployee}`, JSON.stringify(newSettings));
            }
            this.calculateSalary();
            this.showToast('✅', `(離線) 已儲存 ${this.selectedEmployee} 的薪資設定`);
            return;
        }

        try {
            const response = await fetch(`/api/users/${this.selectedEmployee}/salary-settings`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings)
            });

            if (response.ok) {
                this.salarySettings = newSettings;
                // Update local user cache
                const uIndex = this.users.findIndex(u => u.username === this.selectedEmployee);
                if (uIndex !== -1) {
                    this.users[uIndex] = { ...this.users[uIndex], ...newSettings };
                    localStorage.setItem('users', JSON.stringify(this.users));
                }

                this.calculateSalary();
                this.showToast('✅', `已儲存 ${this.selectedEmployee} 的薪資設定`);
            } else {
                throw new Error('Update failed');
            }
        } catch (error) {
            console.error(error);
            this.showToast('❌', '儲存失敗');
        }
    }

    // ==================== //
    // 薪資計算功能
    // ==================== //
    changeMonth(delta) {
        this.currentMonth.setMonth(this.currentMonth.getMonth() + delta);
        this.calculateSalary();
    }

    clearSalaryDisplay() {
        const ids = [
            'displayBaseSalary',
            'displayOvertimePay',
            'displayPerformanceBonus',
            'displayTripAllowance',
            'displayLeaveDeduction',
            'displayTotalSalary'
        ];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '---';
        });
        document.getElementById('salaryBreakdown').innerHTML = '<p class="text-center text-muted">選擇單一員工以檢視詳細薪資</p>';
    }

    calculateSalary() {
        const monthKey = this.getMonthKey(this.currentMonth);

        // 更新月份顯示
        const [year, month] = monthKey.split('-');
        document.getElementById('currentMonthDisplay').textContent = `${year}年${month}月`;

        // 基本薪資
        const baseSalary = this.salarySettings.baseSalary;

        // 驗證是否符合基本工資
        const validation = this.laborCalc.validateMinimumWage(baseSalary);
        if (!validation.valid) {
            console.warn('⚠️ ' + validation.message);
        }

        // 計算加班費 - 使用勞基法計算器
        const monthOvertimeRecords = this.overtimeRecords.filter(r =>
            r.username === this.selectedEmployee && r.date.startsWith(monthKey)
        );
        const overtimeHours = monthOvertimeRecords.reduce((sum, r) => sum + r.workHours, 0);
        const overtimePay = this.laborCalc.calculateOvertimePay(overtimeHours, baseSalary);

        // 計算績效獎金
        const performanceBonusRate = {
            'A': 0.20,
            'B': 0.10,
            'C': 0.05
        };
        const bonusRate = performanceBonusRate[this.salarySettings.performanceGrade] || 0.10;
        const performanceBonus = baseSalary * bonusRate;

        // 計算出差補助
        const monthTripRecords = this.tripRecords.filter(r =>
            r.username === this.selectedEmployee && r.startDate.startsWith(monthKey)
        );
        const tripAllowance = monthTripRecords.reduce((sum, r) => sum + r.allowance, 0);

        // 計算請假扣款 - 使用勞基法計算器（根據請假類型計算）
        const monthLeaveRecords = this.leaveRecords.filter(r =>
            r.username === this.selectedEmployee && r.date.startsWith(monthKey)
        );

        let leaveDeduction = 0;
        monthLeaveRecords.forEach(record => {
            const deduction = this.laborCalc.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );
            leaveDeduction += deduction;
        });

        // 實領薪資
        const totalSalary = baseSalary + overtimePay + performanceBonus + tripAllowance - leaveDeduction;

        // 更新UI
        this.updateSalaryDisplay({
            baseSalary,
            overtimePay,
            performanceBonus,
            tripAllowance,
            leaveDeduction,
            totalSalary,
            hourlyRate: this.laborCalc.calculateHourlySalary(baseSalary),
            dailyRate: this.laborCalc.calculateDailySalary(baseSalary)
        });
    }

    updateSalaryDisplay(salary) {
        document.getElementById('displayBaseSalary').textContent = `NT$ ${salary.baseSalary.toLocaleString()}`;
        document.getElementById('displayOvertimePay').textContent = `NT$ ${Math.round(salary.overtimePay).toLocaleString()}`;
        document.getElementById('displayPerformanceBonus').textContent = `NT$ ${Math.round(salary.performanceBonus).toLocaleString()}`;
        document.getElementById('displayTripAllowance').textContent = `NT$ ${salary.tripAllowance.toLocaleString()}`;
        document.getElementById('displayLeaveDeduction').textContent = `NT$ ${Math.round(salary.leaveDeduction).toLocaleString()}`;
        document.getElementById('displayTotalSalary').textContent = `NT$ ${Math.round(salary.totalSalary).toLocaleString()}`;

        // 更新薪資明細
        const breakdownHTML = `
            <div class="breakdown-item">
                <span class="breakdown-label">基本月薪</span>
                <span class="breakdown-value positive">+ NT$ ${salary.baseSalary.toLocaleString()}</span>
            </div>
            <div class="breakdown-item">
                <span class="breakdown-label">加班費 (${this.salarySettings.overtimeRate}倍)</span>
                <span class="breakdown-value positive">+ NT$ ${Math.round(salary.overtimePay).toLocaleString()}</span>
            </div>
            <div class="breakdown-item">
                <span class="breakdown-label">績效獎金 (${this.salarySettings.performanceGrade}等)</span>
                <span class="breakdown-value positive">+ NT$ ${Math.round(salary.performanceBonus).toLocaleString()}</span>
            </div>
            <div class="breakdown-item">
                <span class="breakdown-label">出差補助</span>
                <span class="breakdown-value positive">+ NT$ ${salary.tripAllowance.toLocaleString()}</span>
            </div>
            <div class="breakdown-item">
                <span class="breakdown-label">請假扣款</span>
                <span class="breakdown-value negative">- NT$ ${Math.round(salary.leaveDeduction).toLocaleString()}</span>
            </div>
        `;
        document.getElementById('salaryBreakdown').innerHTML = breakdownHTML;
    }

    // ==================== //
    // 請假紀錄功能
    // ==================== //
    async submitLeave(e) {
        e.preventDefault();

        const type = document.getElementById('leaveType').value;
        const date = document.getElementById('leaveDate').value;
        const startTime = document.getElementById('leaveStartTime').value;
        const endTime = document.getElementById('leaveEndTime').value;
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

        // 管理員可以為其他員工新增紀錄
        let targetUsername = this.currentUser.username;
        const employeeSelect = document.getElementById('leaveEmployeeSelect');
        const selectGroup = document.getElementById('leaveEmployeeSelectGroup');

        // 如果選擇器存在且可見，優先使用選擇器的值
        if (this.currentUser.role === 'admin' && selectGroup && selectGroup.style.display !== 'none' && employeeSelect && employeeSelect.value) {
            targetUsername = employeeSelect.value;
        } else if (this.currentUser.role === 'admin' && this.selectedEmployee) {
            // Fallback to global selected (but checking 'all')
            if (this.selectedEmployee !== 'all') {
                targetUsername = this.selectedEmployee;
            }
        }

        if (this.isOffline) {
            const leaveRecord = {
                id: Date.now(),
                username: targetUsername,
                type,
                date,
                startTime,
                endTime,
                hours,
                reason,
                createdAt: new Date().toISOString()
            };
            this.leaveRecords.push(leaveRecord);
            localStorage.setItem('leaveRecords', JSON.stringify(this.leaveRecords));
            this.renderLeaveRecords();
            this.calculateSalary();
            document.getElementById('leaveForm').reset();
            this.showToast('✅', '請假紀錄已新增 (離線)');
            return;
        }

        const leaveRecord = {
            username: targetUsername,
            type,
            date,
            startTime,
            endTime,
            hours,
            reason
        };

        try {
            const response = await fetch('/api/records/leave', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(leaveRecord)
            });

            if (response.ok) {
                const result = await response.json();
                this.leaveRecords.push(result.data); // Add valid record from DB
                this.renderLeaveRecords();
                this.calculateSalary();

                // 重置表單
                document.getElementById('leaveForm').reset();
                this.showToast('✅', '請假紀錄已新增');
            } else {
                throw new Error('Failed to create record');
            }
        } catch (error) {
            console.error(error);
            this.showToast('❌', '新增失敗');
        }
    }

    renderLeaveRecords() {
        const tbody = document.getElementById('leaveRecordsBody');
        const monthFilter = document.getElementById('leaveMonthFilter').value;

        let records;
        if (!this.selectedEmployee || this.selectedEmployee === 'all') {
            records = [...this.leaveRecords];
        } else {
            records = this.leaveRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        if (monthFilter !== 'all') {
            records = records.filter(r => r.date && r.date.startsWith(monthFilter));
        }

        records.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="7">
                        <div class="empty-message">
                            <span class="empty-icon">🏖️</span>
                            <p>尚無請假紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        // ... (rest of renderLeaveRecords logic is omitted for brevity as it's safe)
        const typeNames = {
            sick: '病假 (半薪)',
            personal: '事假 (不給薪)',
            annual: '特休 (全薪)',
            unpaid: '無薪假 (不給薪)',
            menstrual: '生理假 (半薪)',
            marriage: '婚假 (全薪)',
            funeral: '喪假 (全薪)',
            maternity: '產假 (全薪)'
        };

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${record.date}</td>
                <td><span class="badge badge-${this.getLeaveBadgeClass(record.type)}">${typeNames[record.type] || record.type}</span></td>
                <td>${record.startTime} - ${record.endTime}</td>
                <td>${record.hours} 小時</td>
                <td>${record.reason}</td>
                <td>
                    ${this.currentUser.role === 'admin' ? `
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteLeave(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    // ... (Overtime Record Logic)
    renderOvertimeRecords() {
        const tbody = document.getElementById('overtimeRecordsBody');
        if (!tbody) return;

        let records;
        if (!this.selectedEmployee || this.selectedEmployee === 'all') {
            records = [...this.overtimeRecords];
        } else {
            records = this.overtimeRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        records.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="6">
                        <div class="empty-message">
                            <span class="empty-icon">⏰</span>
                            <p>尚無加班紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${record.date}</td>
                <td>${record.startTime} - ${record.endTime}</td>
                <td>${record.workHours} 小時</td>
                <td>${(record.reason || '加班申請')}</td>
                <td>
                    ${this.currentUser.role === 'admin' ? `
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteOvertime(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    renderTripRecords() {
        const tbody = document.getElementById('tripRecordsBody');
        const monthFilter = document.getElementById('tripMonthFilter').value;

        let records;
        if (!this.selectedEmployee || this.selectedEmployee === 'all') {
            records = [...this.tripRecords];
        } else {
            records = this.tripRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        if (monthFilter !== 'all') {
            records = records.filter(r => r.startDate && r.startDate.startsWith(monthFilter));
        }

        records.sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="7">
                        <div class="empty-message">
                            <span class="empty-icon">✈️</span>
                            <p>尚無出差紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${this.formatDisplayDate(record.startDate)} - ${this.formatDisplayDate(record.endDate)}</td>
                <td>${record.destination}</td>
                <td>${record.days} 天</td>
                <td>NT$ ${record.allowance.toLocaleString()}</td>
                <td>${record.purpose}</td>
                <td>
                    ${this.currentUser.role === 'admin' ? `
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteTrip(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    renderExpenseRecords() {
        const tbody = document.getElementById('expenseRecordsBody');
        if (!tbody) return;

        let records;
        if (!this.selectedEmployee || this.selectedEmployee === 'all') {
            records = [...this.expenseRecords];
        } else {
            records = this.expenseRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        records.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="6">
                        <div class="empty-message">
                            <span class="empty-icon">💰</span>
                            <p>尚無費用申報紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        const categoryNames = {
            transport: '交通費',
            accommodation: '住宿費',
            social: '交際費',
            meals: '膳雜費',
            other: '其他'
        };

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${record.date}</td>
                <td>${categoryNames[record.category] || record.category}</td>
                <td>NT$ ${record.amount.toLocaleString()}</td>
                <td>${record.note}</td>
                <td>
                    ${this.currentUser.role === 'admin' ? `
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteExpense(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>` : ''}
                </td>
            </tr>
        `).join('');
    }

    // ==================== //
    // 月份篩選器
    // ==================== //
    populateMonthFilters() {
        const leaveFilter = document.getElementById('leaveMonthFilter');
        const tripFilter = document.getElementById('tripMonthFilter');

        // 取得所有月份
        const months = new Set();

        // 安全地收集月份
        const allRecords = [
            ...this.leaveRecords,
            ...this.tripRecords,
            ...this.overtimeRecords,
            ...this.expenseRecords
        ];

        allRecords.forEach(record => {
            const date = record.date || record.startDate;
            if (date && typeof date === 'string' && date.length >= 7) {
                const month = date.substring(0, 7);
                months.add(month);
            }
        });

        const sortedMonths = Array.from(months).sort().reverse();

        // 清空並重新填充
        [leaveFilter, tripFilter].forEach(filter => {
            if (!filter) return;
            const currentValue = filter.value;
            filter.innerHTML = '<option value="all">全部月份</option>';

            sortedMonths.forEach(month => {
                const option = document.createElement('option');
                option.value = month;
                const parts = month.split('-');
                if (parts.length === 2) {
                    option.textContent = `${parts[0]}年${parts[1]}月`;
                    filter.appendChild(option);
                }
            });

            // 嘗試恢復選擇，如果失敗則設為 all
            // 這裡有個邏輯問題：如果 currentValue 不在 sortedMonths 裡 (例如當前月還沒紀錄)，會變成空白
            // 所以我們檢查 option 是否存在
            if ([...filter.options].some(o => o.value === currentValue)) {
                filter.value = currentValue;
            } else {
                filter.value = 'all';
            }
        });
    }

    async deleteLeave(id) {
        if (confirm('確定要刪除此請假紀錄嗎？')) {
            if (this.isOffline) {
                this.leaveRecords = this.leaveRecords.filter(r => r.id !== id);
                localStorage.setItem('leaveRecords', JSON.stringify(this.leaveRecords));
                this.renderLeaveRecords();
                this.calculateSalary();
                this.showToast('✅', '請假紀錄已刪除 (離線)');
                return;
            }

            try {
                const response = await fetch(`/api/records/leave/${id}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    this.leaveRecords = this.leaveRecords.filter(r => r.id !== id);
                    this.renderLeaveRecords();
                    this.calculateSalary();
                    this.showToast('✅', '請假紀錄已刪除');
                } else {
                    throw new Error('Delete failed');
                }
            } catch (error) {
                console.error(error);
                this.showToast('❌', '刪除失敗');
            }
        }
    }

    // ==================== //
    // 加班紀錄功能
    // ==================== //
    renderOvertimeRecords() {
        const tbody = document.getElementById('overtimeRecordsBody');
        if (!tbody) return;

        let records;
        if (this.selectedEmployee === 'all') {
            records = [...this.overtimeRecords];
        } else {
            records = this.overtimeRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        records.sort((a, b) => new Date(b.date) - new Date(a.date));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="6">
                        <div class="empty-message">
                            <span class="empty-icon">⏰</span>
                            <p>尚無加班紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${record.date}</td>
                <td>${record.startTime} - ${record.endTime}</td>
                <td>${record.workHours} 小時</td>
                <td>${(record.reason || '加班申請')}</td>
                <td>
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteOvertime(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async deleteOvertime(id) {
        if (confirm('確定要刪除此加班紀錄嗎？')) {
            if (this.isOffline) {
                this.overtimeRecords = this.overtimeRecords.filter(r => r.id !== id);
                localStorage.setItem('overtimeRecords', JSON.stringify(this.overtimeRecords));
                this.renderOvertimeRecords();
                this.calculateSalary();
                this.showToast('✅', '加班紀錄已刪除 (離線)');
                return;
            }

            try {
                const response = await fetch(`/api/records/overtime/${id}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    this.overtimeRecords = this.overtimeRecords.filter(r => r.id !== id);
                    this.renderOvertimeRecords();
                    this.calculateSalary();
                    this.showToast('✅', '加班紀錄已刪除');
                } else {
                    throw new Error('Delete failed');
                }
            } catch (error) {
                console.error(error);
                this.showToast('❌', '刪除失敗');
            }
        }
    }

    saveOvertimeRecords() {
        // Obsolete
    }

    // ==================== //
    // 出差紀錄功能
    // ==================== //
    async submitTrip(e) {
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

        // 管理員可以為其他員工新增紀錄
        let targetUsername = this.currentUser.username;
        const employeeSelect = document.getElementById('tripEmployeeSelect');
        const selectGroup = document.getElementById('tripEmployeeSelectGroup');

        // 如果選擇器存在且可見，優先使用選擇器的值
        if (this.currentUser.role === 'admin' && selectGroup && selectGroup.style.display !== 'none' && employeeSelect && employeeSelect.value) {
            targetUsername = employeeSelect.value;
        } else if (this.currentUser.role === 'admin' && this.selectedEmployee) {
            if (this.selectedEmployee !== 'all') {
                targetUsername = this.selectedEmployee;
            }
        }

        if (this.isOffline) {
            const tripRecord = {
                id: Date.now(),
                username: targetUsername,
                startDate,
                endDate,
                destination,
                days,
                allowance,
                purpose,
                createdAt: new Date().toISOString()
            };
            this.tripRecords.push(tripRecord);
            localStorage.setItem('tripRecords', JSON.stringify(this.tripRecords));
            this.renderTripRecords();
            this.calculateSalary();
            document.getElementById('tripForm').reset();
            this.showToast('✅', '出差紀錄已新增 (離線)');
            return;
        }

        const tripRecord = {
            username: targetUsername,
            startDate,
            endDate,
            destination,
            days,
            allowance,
            purpose
        };

        try {
            const response = await fetch('/api/records/trip', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(tripRecord)
            });

            if (response.ok) {
                const result = await response.json();
                this.tripRecords.push(result.data);
                this.renderTripRecords();
                this.calculateSalary();

                // 重置表單
                document.getElementById('tripForm').reset();
                this.showToast('✅', '出差紀錄已新增');
            } else {
                throw new Error('Failed to create record');
            }
        } catch (error) {
            console.error(error);
            this.showToast('❌', '新增失敗');
        }
    }

    renderTripRecords() {
        const tbody = document.getElementById('tripRecordsBody');
        const monthFilter = document.getElementById('tripMonthFilter').value;

        // 使用 selectedEmployee 而不是 currentUser
        let records;
        if (this.selectedEmployee === 'all') {
            records = [...this.tripRecords];
        } else {
            records = this.tripRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        if (monthFilter !== 'all') {
            records = records.filter(r => r.startDate.startsWith(monthFilter));
        }

        records.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="7">
                        <div class="empty-message">
                            <span class="empty-icon">✈️</span>
                            <p>尚無出差紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${this.formatDisplayDate(record.startDate)} - ${this.formatDisplayDate(record.endDate)}</td>
                <td>${record.destination}</td>
                <td>${record.days} 天</td>
                <td>NT$ ${record.allowance.toLocaleString()}</td>
                <td>${record.purpose}</td>
                <td>
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteTrip(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async deleteTrip(id) {
        if (confirm('確定要刪除此出差紀錄嗎？')) {
            if (this.isOffline) {
                this.tripRecords = this.tripRecords.filter(r => r.id !== id);
                localStorage.setItem('tripRecords', JSON.stringify(this.tripRecords));
                this.renderTripRecords();
                this.calculateSalary();
                this.showToast('✅', '出差紀錄已刪除 (離線)');
                return;
            }

            try {
                const response = await fetch(`/api/records/trip/${id}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    this.tripRecords = this.tripRecords.filter(r => r.id !== id);
                    this.renderTripRecords();
                    this.calculateSalary();
                    this.showToast('✅', '出差紀錄已刪除');
                } else {
                    throw new Error('Delete failed');
                }
            } catch (error) {
                console.error(error);
                this.showToast('❌', '刪除失敗');
            }
        }
    }

    // ==================== //
    // 費用申報功能
    // ==================== //
    loadExpenseRecords() {
        const data = localStorage.getItem('expenseRecords');
        return data ? JSON.parse(data) : [];
    }

    saveExpenseRecords() {
        localStorage.setItem('expenseRecords', JSON.stringify(this.expenseRecords));
    }

    renderExpenseRecords() {
        const tbody = document.getElementById('expenseRecordsBody');
        if (!tbody) return;

        // 使用 selectedEmployee 而不是 currentUser
        let records;
        if (this.selectedEmployee === 'all') {
            records = [...this.expenseRecords];
        } else {
            records = this.expenseRecords.filter(r => r.username.toLowerCase() === this.selectedEmployee.toLowerCase());
        }

        records.sort((a, b) => new Date(b.date) - new Date(a.date));

        if (records.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-state">
                    <td colspan="6">
                        <div class="empty-message">
                            <span class="empty-icon">💰</span>
                            <p>尚無費用申報紀錄</p>
                        </div>
                    </td>
                </tr>
            `;
            return;
        }

        const categoryNames = {
            transport: '交通費',
            accommodation: '住宿費',
            social: '交際費',
            meals: '膳雜費',
            other: '其他'
        };

        tbody.innerHTML = records.map(record => `
            <tr>
                <td><span class="badge badge-info">${this.getUserDisplayName(record.username)}</span></td>
                <td>${record.date}</td>
                <td>${categoryNames[record.category] || record.category}</td>
                <td>NT$ ${record.amount.toLocaleString()}</td>
                <td>${record.note}</td>
                <td>
                    <button class="btn btn-danger btn-sm" onclick="salarySystem.deleteExpense(${record.id})">
                        <span>🗑️</span> 刪除
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async deleteExpense(id) {
        if (confirm('確定要刪除此費用紀錄嗎？')) {
            if (this.isOffline) {
                this.expenseRecords = this.expenseRecords.filter(r => r.id !== id);
                localStorage.setItem('expenseRecords', JSON.stringify(this.expenseRecords));
                this.renderExpenseRecords();
                this.showToast('✅', '費用紀錄已刪除 (離線)');
                return;
            }

            try {
                const response = await fetch(`/api/records/expense/${id}`, {
                    method: 'DELETE'
                });

                if (response.ok) {
                    this.expenseRecords = this.expenseRecords.filter(r => r.id !== id);
                    this.renderExpenseRecords();
                    this.showToast('✅', '費用紀錄已刪除');
                } else {
                    throw new Error('Delete failed');
                }
            } catch (error) {
                console.error(error);
                this.showToast('❌', '刪除失敗');
            }
        }
    }

    // ==================== //
    // 薪資報表功能
    // ==================== //
    generateReport() {
        const year = document.getElementById('reportYearFilter').value;

        // 管理員看所有員工，一般員工只看自己
        if (this.currentUser.role === 'admin') {
            this.generateAllEmployeesReport(year);
        } else {
            this.generateSingleEmployeeReport(year, this.currentUser.username);
        }
    }

    generateSingleEmployeeReport(year, username) {
        const monthlyData = [];

        // 計算每個月的薪資
        for (let month = 1; month <= 12; month++) {
            const monthKey = `${year}-${String(month).padStart(2, '0')}`;
            const salary = this.calculateMonthSalary(monthKey, username);
            monthlyData.push({
                month: `${month}月`,
                monthKey,
                ...salary
            });
        }

        // 更新年度總覽
        const annualTotalSalary = monthlyData.reduce((sum, m) => sum + m.baseSalary, 0);
        const annualTotalBonus = monthlyData.reduce((sum, m) => sum + m.performanceBonus + m.overtimePay + m.tripAllowance, 0);
        const annualTotalDeduction = monthlyData.reduce((sum, m) => sum + m.leaveDeduction, 0);
        const annualNetSalary = annualTotalSalary + annualTotalBonus - annualTotalDeduction;

        document.getElementById('annualTotalSalary').textContent = `NT$ ${Math.round(annualTotalSalary).toLocaleString()}`;
        document.getElementById('annualTotalBonus').textContent = `NT$ ${Math.round(annualTotalBonus).toLocaleString()}`;
        document.getElementById('annualTotalDeduction').textContent = `NT$ ${Math.round(annualTotalDeduction).toLocaleString()}`;
        document.getElementById('annualNetSalary').textContent = `NT$ ${Math.round(annualNetSalary).toLocaleString()}`;

        // 更新圖表
        this.renderChart(monthlyData);

        // 更新報表表格
        this.renderReportTable(monthlyData);
    }

    generateAllEmployeesReport(year) {
        const users = this.getAllUsers();
        const allEmployeesData = [];

        // 計算每個員工的年度薪資
        users.forEach(user => {
            let annualTotal = 0;
            const monthlyData = [];

            for (let month = 1; month <= 12; month++) {
                const monthKey = `${year}-${String(month).padStart(2, '0')}`;
                const salary = this.calculateMonthSalary(monthKey, user.username);
                annualTotal += salary.totalSalary;
                monthlyData.push(salary);
            }

            allEmployeesData.push({
                username: user.username,
                displayName: user.displayName || user.username,
                role: user.role,
                monthlyData,
                annualTotal
            });
        });

        // 計算全公司總計
        const companyTotalSalary = allEmployeesData.reduce((sum, emp) => {
            return sum + emp.monthlyData.reduce((s, m) => s + m.baseSalary, 0);
        }, 0);

        const companyTotalBonus = allEmployeesData.reduce((sum, emp) => {
            return sum + emp.monthlyData.reduce((s, m) => s + m.performanceBonus + m.overtimePay + m.tripAllowance, 0);
        }, 0);

        const companyTotalDeduction = allEmployeesData.reduce((sum, emp) => {
            return sum + emp.monthlyData.reduce((s, m) => s + m.leaveDeduction, 0);
        }, 0);

        const companyNetSalary = companyTotalSalary + companyTotalBonus - companyTotalDeduction;

        // 更新年度總覽（全公司）
        document.getElementById('annualTotalSalary').textContent = `NT$ ${Math.round(companyTotalSalary).toLocaleString()}`;
        document.getElementById('annualTotalBonus').textContent = `NT$ ${Math.round(companyTotalBonus).toLocaleString()}`;
        document.getElementById('annualTotalDeduction').textContent = `NT$ ${Math.round(companyTotalDeduction).toLocaleString()}`;
        document.getElementById('annualNetSalary').textContent = `NT$ ${Math.round(companyNetSalary).toLocaleString()}`;

        // 更新圖表（顯示所有員工）
        this.renderAllEmployeesChart(allEmployeesData, year);

        // 更新報表表格（顯示所有員工）
        this.renderAllEmployeesTable(allEmployeesData, year);
    }

    calculateMonthSalary(monthKey, username) {
        // 載入指定員工的薪資設定
        const settings = localStorage.getItem(`salarySettings_${username}`);
        const salarySettings = settings ? JSON.parse(settings) : {
            baseSalary: 40000,
            hourlyRate: 200,
            overtimeRate: 1.5,
            performanceGrade: 'B'
        };

        const baseSalary = salarySettings.baseSalary;

        // 加班費 - 使用勞基法計算器
        const monthOvertimeRecords = this.overtimeRecords.filter(r =>
            r.username === username && r.date.startsWith(monthKey)
        );
        const overtimeHours = monthOvertimeRecords.reduce((sum, r) => sum + r.workHours, 0);
        const overtimePay = this.laborCalc.calculateOvertimePay(overtimeHours, baseSalary);

        // 績效獎金
        const performanceBonusRate = {
            'A': 0.20,
            'B': 0.10,
            'C': 0.05
        };
        const bonusRate = performanceBonusRate[salarySettings.performanceGrade] || 0.10;
        const performanceBonus = baseSalary * bonusRate;

        // 出差補助
        const monthTripRecords = this.tripRecords.filter(r =>
            r.username === username && r.startDate.startsWith(monthKey)
        );
        const tripAllowance = monthTripRecords.reduce((sum, r) => sum + r.allowance, 0);

        // 請假扣款 - 使用勞基法計算器（根據請假類型計算）
        const monthLeaveRecords = this.leaveRecords.filter(r =>
            r.username === username && r.date.startsWith(monthKey)
        );

        let leaveDeduction = 0;
        monthLeaveRecords.forEach(record => {
            const deduction = this.laborCalc.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );
            leaveDeduction += deduction;
        });

        const totalSalary = baseSalary + overtimePay + performanceBonus + tripAllowance - leaveDeduction;

        return {
            baseSalary,
            overtimePay,
            performanceBonus,
            tripAllowance,
            leaveDeduction,
            totalSalary
        };
    }

    renderChart(monthlyData) {
        const chart = document.getElementById('salaryChart');
        const maxSalary = Math.max(...monthlyData.map(m => m.totalSalary));

        chart.innerHTML = monthlyData.map(data => {
            const height = maxSalary > 0 ? (data.totalSalary / maxSalary) * 100 : 0;
            return `
                <div class="chart-bar" style="height: ${height}%;" title="${data.month}: NT$ ${Math.round(data.totalSalary).toLocaleString()}">
                    <div class="chart-bar-value">NT$ ${Math.round(data.totalSalary / 1000).toLocaleString()}K</div>
                    <div class="chart-bar-label">${data.month}</div>
                </div>
            `;
        }).join('');
    }

    renderReportTable(monthlyData) {
        const tbody = document.getElementById('reportTableBody');

        tbody.innerHTML = monthlyData.map(data => `
            <tr>
                <td>${data.month}</td>
                <td>NT$ ${data.baseSalary.toLocaleString()}</td>
                <td>NT$ ${Math.round(data.overtimePay).toLocaleString()}</td>
                <td>NT$ ${Math.round(data.performanceBonus).toLocaleString()}</td>
                <td>NT$ ${data.tripAllowance.toLocaleString()}</td>
                <td>NT$ ${Math.round(data.leaveDeduction).toLocaleString()}</td>
                <td><strong>NT$ ${Math.round(data.totalSalary).toLocaleString()}</strong></td>
            </tr>
        `).join('');
    }

    renderAllEmployeesChart(allEmployeesData, year) {
        const chart = document.getElementById('salaryChart');

        // 找出最高年度薪資用於比例計算
        const maxAnnualSalary = Math.max(...allEmployeesData.map(emp => emp.annualTotal));

        chart.innerHTML = allEmployeesData.map(emp => {
            const height = maxAnnualSalary > 0 ? (emp.annualTotal / maxAnnualSalary) * 100 : 0;
            return `
                <div class="chart-bar" style="height: ${height}%;" title="${emp.displayName}: NT$ ${Math.round(emp.annualTotal).toLocaleString()}">
                    <div class="chart-bar-value">NT$ ${Math.round(emp.annualTotal / 1000).toLocaleString()}K</div>
                    <div class="chart-bar-label">${emp.displayName}</div>
                </div>
            `;
        }).join('');
    }

    renderAllEmployeesTable(allEmployeesData, year) {
        const tbody = document.getElementById('reportTableBody');

        let html = '';

        // 為每個員工生成12個月的資料行
        allEmployeesData.forEach(emp => {
            // 員工標題行
            html += `
                <tr style="background: var(--color-bg); font-weight: 500;">
                    <td colspan="7">
                        <strong>${emp.displayName}</strong>
                        ${emp.role === 'admin' ? '<span style="color: var(--color-warning); margin-left: 8px;">(管理員)</span>' : ''}
                    </td>
                </tr>
            `;

            // 月度資料行
            emp.monthlyData.forEach((data, index) => {
                html += `
                    <tr>
                        <td>${index + 1}月</td>
                        <td>NT$ ${data.baseSalary.toLocaleString()}</td>
                        <td>NT$ ${Math.round(data.overtimePay).toLocaleString()}</td>
                        <td>NT$ ${Math.round(data.performanceBonus).toLocaleString()}</td>
                        <td>NT$ ${data.tripAllowance.toLocaleString()}</td>
                        <td>NT$ ${Math.round(data.leaveDeduction).toLocaleString()}</td>
                        <td><strong>NT$ ${Math.round(data.totalSalary).toLocaleString()}</strong></td>
                    </tr>
                `;
            });

            // 員工年度小計行
            const empAnnualSalary = emp.monthlyData.reduce((sum, m) => sum + m.baseSalary, 0);
            const empAnnualBonus = emp.monthlyData.reduce((sum, m) => sum + m.performanceBonus + m.overtimePay + m.tripAllowance, 0);
            const empAnnualDeduction = emp.monthlyData.reduce((sum, m) => sum + m.leaveDeduction, 0);

            html += `
                <tr style="background: var(--color-primary); color: white; font-weight: 600;">
                    <td>年度小計</td>
                    <td>NT$ ${Math.round(empAnnualSalary).toLocaleString()}</td>
                    <td colspan="2">獎金: NT$ ${Math.round(empAnnualBonus).toLocaleString()}</td>
                    <td colspan="2">扣款: NT$ ${Math.round(empAnnualDeduction).toLocaleString()}</td>
                    <td>NT$ ${Math.round(emp.annualTotal).toLocaleString()}</td>
                </tr>
                <tr style="height: 10px;"><td colspan="7"></td></tr>
            `;
        });

        tbody.innerHTML = html;
    }

    exportReport() {
        const year = document.getElementById('reportYearFilter').value;

        // 管理員匯出所有員工，一般員工只匯出自己
        if (this.currentUser.role === 'admin') {
            this.exportAllEmployeesReport(year);
        } else {
            this.exportSingleEmployeeReport(year, this.currentUser.username);
        }
    }

    exportSingleEmployeeReport(year, username) {
        const monthlyData = [];

        for (let month = 1; month <= 12; month++) {
            const monthKey = `${year}-${String(month).padStart(2, '0')}`;
            const salary = this.calculateMonthSalary(monthKey, username);
            monthlyData.push({
                月份: `${year}年${month}月`,
                基本薪資: salary.baseSalary,
                加班費: Math.round(salary.overtimePay),
                績效獎金: Math.round(salary.performanceBonus),
                出差補助: salary.tripAllowance,
                請假扣款: Math.round(salary.leaveDeduction),
                實領薪資: Math.round(salary.totalSalary)
            });
        }

        // 轉換為CSV
        const headers = Object.keys(monthlyData[0]);
        const csvContent = [
            headers.join(','),
            ...monthlyData.map(row => headers.map(h => row[h]).join(','))
        ].join('\n');

        // 下載檔案
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `薪資報表_${year}年_${username}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        this.showToast('✅', '報表已匯出');
    }

    exportAllEmployeesReport(year) {
        const users = this.getAllUsers();
        const allData = [];

        // 為每個員工生成資料
        users.forEach(user => {
            for (let month = 1; month <= 12; month++) {
                const monthKey = `${year}-${String(month).padStart(2, '0')}`;
                const salary = this.calculateMonthSalary(monthKey, user.username);

                allData.push({
                    員工姓名: user.displayName || user.username,
                    帳號: user.username,
                    角色: user.role === 'admin' ? '管理員' : '員工',
                    月份: `${year}年${month}月`,
                    基本薪資: salary.baseSalary,
                    加班費: Math.round(salary.overtimePay),
                    績效獎金: Math.round(salary.performanceBonus),
                    出差補助: salary.tripAllowance,
                    請假扣款: Math.round(salary.leaveDeduction),
                    實領薪資: Math.round(salary.totalSalary)
                });
            }
        });

        // 轉換為CSV
        const headers = Object.keys(allData[0]);
        const csvContent = [
            headers.join(','),
            ...allData.map(row => headers.map(h => row[h]).join(','))
        ].join('\n');

        // 下載檔案
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `全員薪資報表_${year}年.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        this.showToast('✅', '全員報表已匯出');
    }

    // ==================== //
    // 月份篩選器
    // ==================== //
    populateMonthFilters() {
        const leaveFilter = document.getElementById('leaveMonthFilter');
        const tripFilter = document.getElementById('tripMonthFilter');

        // 取得所有月份
        const months = new Set();

        [...this.leaveRecords, ...this.tripRecords].forEach(record => {
            const date = record.date || record.startDate;
            if (date) {
                const month = date.substring(0, 7);
                months.add(month);
            }
        });

        const sortedMonths = Array.from(months).sort().reverse();

        // 清空並重新填充
        [leaveFilter, tripFilter].forEach(filter => {
            const currentValue = filter.value;
            filter.innerHTML = '<option value="all">全部月份</option>';

            sortedMonths.forEach(month => {
                const option = document.createElement('option');
                option.value = month;
                const [year, monthNum] = month.split('-');
                option.textContent = `${year}年${monthNum}月`;
                filter.appendChild(option);
            });

            filter.value = currentValue;
        });
    }

    // ==================== //
    // Storage Functions
    // ==================== //
    loadLeaveRecords() {
        const data = localStorage.getItem('leaveRecords');
        return data ? JSON.parse(data) : [];
    }

    saveLeaveRecords() {
        localStorage.setItem('leaveRecords', JSON.stringify(this.leaveRecords));
    }

    loadTripRecords() {
        const data = localStorage.getItem('tripRecords');
        return data ? JSON.parse(data) : [];
    }

    saveTripRecords() {
        localStorage.setItem('tripRecords', JSON.stringify(this.tripRecords));
    }

    loadAttendanceRecords() {
        const data = localStorage.getItem('attendanceRecords');
        return data ? JSON.parse(data) : [];
    }

    loadOvertimeRecords() {
        const data = localStorage.getItem('overtimeRecords');
        return data ? JSON.parse(data) : [];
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
let salarySystem;
document.addEventListener('DOMContentLoaded', () => {
    salarySystem = new SalaryManagementSystem();
});
