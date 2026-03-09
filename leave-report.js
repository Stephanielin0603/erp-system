// ==================== //
// 請假報表 JavaScript
// ==================== //

class LeaveReport {
    constructor() {
        // 取得當前登入使用者
        this.currentUser = this.getCurrentUser();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        // 判斷是否為管理員（管理員可查看所有人，員工只能查看自己）
        this.isAdmin = this.currentUser.role === 'admin';

        // 初始化勞基法計算器
        this.laborCalc = new LaborStandardCalculator();

        this.currentYear = new Date().getFullYear();
        this.currentMonth = 'all';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updatePrintDate();
        this.generateReport();
    }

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

    setupEventListeners() {
        const yearSelect = document.getElementById('reportYear');
        const monthSelect = document.getElementById('reportMonth');

        yearSelect.value = this.currentYear;

        yearSelect.addEventListener('change', (e) => {
            this.currentYear = parseInt(e.target.value);
            this.generateReport();
        });

        monthSelect.addEventListener('change', (e) => {
            this.currentMonth = e.target.value;
            this.generateReport();
        });
    }

    updatePrintDate() {
        const now = new Date();
        const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
        document.getElementById('printDate').textContent = dateStr;
    }

    getAllUsers() {
        const data = localStorage.getItem('users');
        return data ? JSON.parse(data) : [];
    }

    loadLeaveRecords() {
        const data = localStorage.getItem('leaveRecords');
        return data ? JSON.parse(data) : [];
    }

    getUserDisplayName(username) {
        const users = this.getAllUsers();
        const user = users.find(u => u.username === username);
        return user ? (user.displayName || user.username) : username;
    }

    getUserSalary(username) {
        const settings = localStorage.getItem(`salarySettings_${username}`);
        const salarySettings = settings ? JSON.parse(settings) : {
            baseSalary: 40000
        };
        return salarySettings.baseSalary;
    }

    generateReport() {
        const allRecords = this.loadLeaveRecords();

        // 篩選資料
        let filteredRecords = allRecords.filter(record => {
            // 如果不是管理員，只顯示自己的資料
            if (!this.isAdmin && record.username !== this.currentUser.username) {
                return false;
            }
            const recordYear = record.date.substring(0, 4);
            if (recordYear !== String(this.currentYear)) {
                return false;
            }

            if (this.currentMonth !== 'all') {
                const recordMonth = record.date.substring(5, 7);
                if (recordMonth !== this.currentMonth) {
                    return false;
                }
            }

            return true;
        });

        // 排序（最新的在前）
        filteredRecords.sort((a, b) => new Date(b.date) - new Date(a.date));

        // 更新統計摘要
        this.updateSummary(filteredRecords);

        // 更新表格
        this.renderTable(filteredRecords);

        // 更新類型統計
        this.renderTypeStats(filteredRecords);
    }

    updateSummary(records) {
        const totalCount = records.length;
        const totalHours = records.reduce((sum, r) => sum + r.hours, 0);

        // 計算總扣款
        let totalDeduction = 0;
        records.forEach(record => {
            const baseSalary = this.getUserSalary(record.username);
            const deduction = this.laborCalc.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );
            totalDeduction += deduction;
        });

        // 找出最常請假類型
        const typeCount = {};
        records.forEach(record => {
            typeCount[record.type] = (typeCount[record.type] || 0) + 1;
        });

        let mostCommonType = '-';
        let maxCount = 0;
        for (const [type, count] of Object.entries(typeCount)) {
            if (count > maxCount) {
                maxCount = count;
                mostCommonType = this.getLeaveTypeName(type);
            }
        }

        // 更新UI
        document.getElementById('totalLeaveCount').textContent = totalCount;
        document.getElementById('totalLeaveHours').textContent = totalHours.toFixed(1) + ' 小時';
        document.getElementById('totalDeduction').textContent = 'NT$ ' + Math.round(totalDeduction).toLocaleString();
        document.getElementById('mostCommonType').textContent = mostCommonType;
    }

    renderTable(records) {
        const tbody = document.getElementById('leaveTableBody');
        const tfoot = document.getElementById('leaveTableFoot');

        if (records.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center">此期間無請假紀錄</td></tr>';
            tfoot.innerHTML = '';
            return;
        }

        let totalHours = 0;
        let totalDeduction = 0;

        const html = records.map(record => {
            const displayName = this.getUserDisplayName(record.username);
            const baseSalary = this.getUserSalary(record.username);
            const deduction = this.laborCalc.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );

            totalHours += record.hours;
            totalDeduction += deduction;

            const typeName = this.getLeaveTypeName(record.type);
            const typeClass = this.getLeaveTypeClass(record.type);

            return `
                <tr>
                    <td class="text-left">${displayName}</td>
                    <td class="text-center">${this.formatDate(record.date)}</td>
                    <td class="text-center"><span class="leave-type-badge ${typeClass}">${typeName}</span></td>
                    <td class="text-center">${record.startTime || '-'}</td>
                    <td class="text-center">${record.endTime || '-'}</td>
                    <td class="text-right">${record.hours.toFixed(1)}</td>
                    <td class="text-right amount">NT$ ${Math.round(deduction).toLocaleString()}</td>
                    <td class="text-left">${record.reason || '-'}</td>
                </tr>
            `;
        }).join('');

        tbody.innerHTML = html;

        // 總計
        tfoot.innerHTML = `
            <tr class="grand-total-row">
                <td colspan="5" class="text-center"><strong>總計</strong></td>
                <td class="text-right"><strong>${totalHours.toFixed(1)}</strong></td>
                <td class="text-right amount"><strong>NT$ ${Math.round(totalDeduction).toLocaleString()}</strong></td>
                <td></td>
            </tr>
        `;
    }

    renderTypeStats(records) {
        const typeStats = {};
        const typeHours = {};
        const typeDeduction = {};

        records.forEach(record => {
            const type = record.type;
            typeStats[type] = (typeStats[type] || 0) + 1;
            typeHours[type] = (typeHours[type] || 0) + record.hours;

            const baseSalary = this.getUserSalary(record.username);
            const deduction = this.laborCalc.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );
            typeDeduction[type] = (typeDeduction[type] || 0) + deduction;
        });

        const container = document.getElementById('typeStats');

        if (Object.keys(typeStats).length === 0) {
            container.innerHTML = '<p class="text-center">無統計資料</p>';
            return;
        }

        const maxCount = Math.max(...Object.values(typeStats));

        const html = Object.entries(typeStats).map(([type, count]) => {
            const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0;
            const typeName = this.getLeaveTypeName(type);
            const typeClass = this.getLeaveTypeClass(type);
            const hours = typeHours[type] || 0;
            const deduction = typeDeduction[type] || 0;

            return `
                <div class="type-stat-item">
                    <div class="type-stat-header">
                        <span class="leave-type-badge ${typeClass}">${typeName}</span>
                        <span class="type-stat-count">${count} 次</span>
                    </div>
                    <div class="type-stat-bar">
                        <div class="type-stat-fill ${typeClass}" style="width: ${percentage}%"></div>
                    </div>
                    <div class="type-stat-details">
                        <span>總時數：${hours.toFixed(1)} 小時</span>
                        <span>扣款：NT$ ${Math.round(deduction).toLocaleString()}</span>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
    }

    getLeaveTypeName(type) {
        const names = {
            sick: '病假',
            personal: '事假',
            annual: '特休',
            unpaid: '無薪假',
            menstrual: '生理假',
            marriage: '婚假',
            funeral: '喪假',
            maternity: '產假'
        };
        return names[type] || type;
    }

    getLeaveTypeClass(type) {
        const classes = {
            sick: 'type-sick',
            personal: 'type-personal',
            annual: 'type-annual',
            unpaid: 'type-unpaid',
            menstrual: 'type-menstrual',
            marriage: 'type-marriage',
            funeral: 'type-funeral',
            maternity: 'type-maternity'
        };
        return classes[type] || '';
    }

    formatDate(dateStr) {
        const date = new Date(dateStr);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}/${month}/${day}`;
    }
}

// ==================== //
// 匯出 Excel 功能
// ==================== //
function exportToExcel() {
    const table = document.getElementById('leaveTable');
    const year = document.getElementById('reportYear').value;
    const month = document.getElementById('reportMonth').value;
    const period = month === 'all' ? `${year}年全年` : `${year}年${month}月`;

    // 複製表格
    const clonedTable = table.cloneNode(true);

    // 轉換為 HTML
    let html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head>
            <meta charset="UTF-8">
            <style>
                table { border-collapse: collapse; width: 100%; }
                th, td { border: 1px solid #000; padding: 5px; text-align: center; }
                .amount { text-align: right; }
            </style>
        </head>
        <body>
            <h2>員工請假統計報表 - ${period}</h2>
            ${clonedTable.outerHTML}
        </body>
        </html>
    `;

    // 建立 Blob 並下載
    const blob = new Blob(['\ufeff' + html], {
        type: 'application/vnd.ms-excel;charset=utf-8'
    });

    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `請假統計報表_${period}.xls`;
    link.click();

    alert('✅ Excel 檔案已匯出');
}

// ==================== //
// 初始化
// ==================== //
let leaveReport;
document.addEventListener('DOMContentLoaded', () => {
    leaveReport = new LeaveReport();
});
