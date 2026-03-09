// ==================== //
// 系統演示數據生成器
// ==================== //

const DemoData = {
    // 初始化演示數據
    init() {
        if (!localStorage.getItem('users')) {
            console.log('正在初始化演示數據...');
            this.createUsers();
            this.createRecords();
            this.createProjects(); // 新增專案數據
            alert('✅ 演示數據已成功匯入！\n現在您可以體驗完整的報表分析功能。');
            location.reload();
        }
    },

    createUsers() {
        const users = [
            { username: 'admin', password: 'password', displayName: '管理員', role: 'admin', baseSalary: 50000, hourlyRate: 250, performanceGrade: 'A' },
            { username: 'user1', password: 'password', displayName: '張大山', role: 'employee', baseSalary: 45000, hourlyRate: 225, performanceGrade: 'B' },
            { username: 'user2', password: 'password', displayName: '李小美', role: 'employee', baseSalary: 42000, hourlyRate: 210, performanceGrade: 'A' },
            { username: 'user3', password: 'password', displayName: '王大力', role: 'employee', baseSalary: 48000, hourlyRate: 240, performanceGrade: 'C' },
            { username: 'user4', password: 'password', displayName: '趙小雲', role: 'employee', baseSalary: 40000, hourlyRate: 200, performanceGrade: 'B' }
        ];

        // Generate 50 random employees
        const firstNames = ['伟', '强', '磊', '洋', '勇', '军', '杰', '涛', '明', '超', '秀英', '丽', '艳', '玉', '敏', '静', '婷', '红', '芳', '梅'];
        const lastNames = ['李', '王', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗'];

        for (let i = 1; i <= 50; i++) {
            const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
            const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
            const displayName = lastName + firstName;
            const username = `emp${String(i).padStart(2, '0')}`;
            const baseSalary = 30000 + Math.floor(Math.random() * 40000); // 30k - 70k
            const hourlyRate = Math.round(baseSalary / 240); // Approx hourly rate
            const grades = ['A', 'B', 'B', 'C', 'B']; // Weighted grades
            const performanceGrade = grades[Math.floor(Math.random() * grades.length)];

            users.push({
                username: username,
                password: 'password',
                displayName: displayName,
                role: 'employee',
                baseSalary: baseSalary,
                hourlyRate: hourlyRate,
                performanceGrade: performanceGrade
            });
        }

        localStorage.setItem('users', JSON.stringify(users));

        // Also setup salarySettings for each user (for report consistency)
        users.forEach(user => {
            const settings = {
                baseSalary: user.baseSalary,
                hourlyRate: user.hourlyRate,
                overtimeRate: 1.5,
                performanceGrade: user.performanceGrade || 'B'
            };
            localStorage.setItem(`salarySettings_${user.username}`, JSON.stringify(settings));
        });
    },

    createProjects() {
        // 這是財務報表 ROI 分析所需的專案數據
        const projects = [
            { id: 1, name: 'A 客戶 - 企業轉型專案', cost: 120000, revenue: 360000, owner: 'user1', status: 'completed' },
            { id: 2, name: 'B 客戶 - 行動 App 開發', cost: 250000, revenue: 150000, owner: 'user2', status: 'ongoing' }, // 虧損範例
            { id: 3, name: 'C 客戶 - 雲端遷移', cost: 80000, revenue: 420000, owner: 'user1', status: 'completed' },
            { id: 4, name: 'D 內部 - 系統升級', cost: 150000, revenue: 0, owner: 'user3', status: 'internal' },
            { id: 5, name: 'E 客戶 - 年度維護', cost: 50000, revenue: 250000, owner: 'user2', status: 'ongoing' }
        ];
        localStorage.setItem('projects', JSON.stringify(projects));
    },

    createRecords() {
        // 產生最近 3 個月的紀錄
        const today = new Date();
        const expenseRecords = [];
        const tripRecords = [];
        const leaveRecords = [];
        const overtimeRecords = [];

        // 費用申報模擬 (用於費用結構分析)
        // 特別為 user1 (張大山) 建立一組完整數據，方便測試圖表
        expenseRecords.push(
            { id: Date.now() + 1, username: 'user1', category: 'transport', date: this.randomDate(today, 5), amount: 3000, note: '高鐵往返台北高雄', createdAt: new Date().toISOString() },
            { id: Date.now() + 2, username: 'user1', category: 'accommodation', date: this.randomDate(today, 5), amount: 6000, note: '漢來大飯店兩晚', createdAt: new Date().toISOString() },
            { id: Date.now() + 3, username: 'user1', category: 'social', date: this.randomDate(today, 5), amount: 8500, note: '招待 A 客戶晚餐', createdAt: new Date().toISOString() },
            { id: Date.now() + 4, username: 'user1', category: 'meals', date: this.randomDate(today, 5), amount: 1500, note: '出差期間膳食', createdAt: new Date().toISOString() }
        );

        // 其他隨機數據
        const categories = ['transport', 'accommodation', 'social', 'meals'];
        const leaveTypes = ['sick', 'personal', 'annual'];

        // Get all users (assuming they have been created by createUsers already if we are here)
        // Since we write to localStorage in createUsers, we can read it back or assume the array structure.
        // For simplicity, we regenerate the loop range for 'emp01' to 'emp50'
        const allUsernames = ['user1', 'user2', 'user3', 'user4'];

        for (let i = 1; i <= 50; i++) {
            allUsernames.push(`emp${String(i).padStart(2, '0')}`);
        }

        // Generate records for random users
        for (let i = 0; i < 200; i++) {
            const randomUser = allUsernames[Math.floor(Math.random() * allUsernames.length)];
            const randomDate = this.randomDate(today, 90);

            // 1. Expense
            if (Math.random() > 0.7) {
                const category = categories[Math.floor(Math.random() * categories.length)];
                expenseRecords.push({
                    id: Date.now() + i * 4 + 1,
                    username: randomUser,
                    category: category,
                    date: randomDate,
                    amount: Math.floor(Math.random() * 5000) + 500,
                    note: `模擬費用 ${i + 1}`,
                    createdAt: new Date().toISOString()
                });
            }

            // 2. Leave
            if (Math.random() > 0.8) {
                const type = leaveTypes[Math.floor(Math.random() * leaveTypes.length)];
                leaveRecords.push({
                    id: Date.now() + i * 4 + 2,
                    username: randomUser,
                    type: type,
                    date: randomDate,
                    startTime: '09:00',
                    endTime: '18:00',
                    hours: 8,
                    reason: '模擬請假',
                    createdAt: new Date().toISOString()
                });
            }

            // 3. Overtime
            if (Math.random() > 0.8) {
                overtimeRecords.push({
                    id: Date.now() + i * 4 + 3,
                    username: randomUser,
                    date: randomDate,
                    startTime: '18:00',
                    endTime: '20:00',
                    workHours: 2,
                    reason: '專案趕工',
                    createdAt: new Date().toISOString()
                });
            }

            // 4. Trip
            if (Math.random() > 0.95) {
                tripRecords.push({
                    id: Date.now() + i * 4 + 4,
                    username: randomUser,
                    startDate: randomDate,
                    endDate: randomDate, // Simplified 1 day trip
                    destination: '台中辦事處',
                    days: 1,
                    allowance: 1000,
                    purpose: '客戶拜訪',
                    createdAt: new Date().toISOString()
                });
            }
        }

        localStorage.setItem('expenseRecords', JSON.stringify(expenseRecords));
        localStorage.setItem('leaveRecords', JSON.stringify(leaveRecords));
        localStorage.setItem('overtimeRecords', JSON.stringify(overtimeRecords));
        localStorage.setItem('tripRecords', JSON.stringify(tripRecords));
    },

    randomDate(start, daysBack) {
        const date = new Date(start);
        date.setDate(date.getDate() - Math.floor(Math.random() * daysBack));
        return date.toISOString().split('T')[0];
    }
};

// 自動執行
if (typeof window !== 'undefined') {
    window.DemoData = DemoData;
}
