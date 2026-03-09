// ==================== //
// 出差報表 JavaScript
// ==================== //

class TripReport {
    constructor() {
        // 取得當前登入使用者
        this.currentUser = this.getCurrentUser();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        // 判斷是否為管理員（管理員可查看所有人，員工只能查看自己）
        this.isAdmin = this.currentUser.role === 'admin';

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

    loadTripRecords() {
        const data = localStorage.getItem('tripRecords');
        return data ? JSON.parse(data) : [];
    }

    getUserDisplayName(username) {
        const users = this.getAllUsers();
        const user = users.find(u => u.username === username);
        return user ? (user.displayName || user.username) : username;
    }

    calculateDays(startDate, endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // 包含起始日
        return diffDays;
    }

    generateReport() {
        const allRecords = this.loadTripRecords();

        // 篩選資料
        let filteredRecords = allRecords.filter(record => {
            // 如果不是管理員，只顯示自己的資料
            if (!this.isAdmin && record.username !== this.currentUser.username) {
                return false;
            }
            const recordYear = record.startDate.substring(0, 4);
            if (recordYear !== String(this.currentYear)) {
                return false;
            }

            if (this.currentMonth !== 'all') {
                const recordMonth = record.startDate.substring(5, 7);
                if (recordMonth !== this.currentMonth) {
                    return false;
                }
            }

            return true;
        });

        // 排序（最新的在前）
        filteredRecords.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

        // 更新統計摘要
        this.updateSummary(filteredRecords);

        // 更新表格
        this.renderTable(filteredRecords);

        // 更新員工統計
        this.renderEmployeeStats(filteredRecords);

        // 更新地點統計
        this.renderDestinationStats(filteredRecords);
    }

    updateSummary(records) {
        const totalCount = records.length;

        // 計算總天數
        let totalDays = 0;
        records.forEach(record => {
            const days = this.calculateDays(record.startDate, record.endDate);
            totalDays += days;
        });

        // 計算總補助
        const totalAllowance = records.reduce((sum, r) => sum + r.allowance, 0);

        // 找出最常出差地點
        const destinationCount = {};
        records.forEach(record => {
            destinationCount[record.destination] = (destinationCount[record.destination] || 0) + 1;
        });

        let mostCommonDestination = '-';
        let maxCount = 0;
        for (const [destination, count] of Object.entries(destinationCount)) {
            if (count > maxCount) {
                maxCount = count;
                mostCommonDestination = destination;
            }
        }

        // 更新UI
        document.getElementById('totalTripCount').textContent = totalCount + ' 次';
        document.getElementById('totalTripDays').textContent = totalDays + ' 天';
        document.getElementById('totalAllowance').textContent = 'NT$ ' + totalAllowance.toLocaleString();
        document.getElementById('mostCommonDestination').textContent = mostCommonDestination;
    }

    renderTable(records) {
        const tbody = document.getElementById('tripTableBody');
        const tfoot = document.getElementById('tripTableFoot');

        if (records.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center">此期間無出差紀錄</td></tr>';
            tfoot.innerHTML = '';
            return;
        }

        let totalDays = 0;
        let totalAllowance = 0;

        const html = records.map(record => {
            const displayName = this.getUserDisplayName(record.username);
            const days = this.calculateDays(record.startDate, record.endDate);

            totalDays += days;
            totalAllowance += record.allowance;

            return `
                <tr>
                    <td class="text-left">${displayName}</td>
                    <td class="text-center">${record.destination}</td>
                    <td class="text-center">${this.formatDate(record.startDate)}</td>
                    <td class="text-center">${this.formatDate(record.endDate)}</td>
                    <td class="text-right">${days}</td>
                    <td class="text-right amount">NT$ ${record.allowance.toLocaleString()}</td>
                    <td class="text-left">${record.purpose || '-'}</td>
                </tr>
            `;
        }).join('');

        tbody.innerHTML = html;

        // 總計
        tfoot.innerHTML = `
            <tr class="grand-total-row">
                <td colspan="4" class="text-center"><strong>總計</strong></td>
                <td class="text-right"><strong>${totalDays}</strong></td>
                <td class="text-right amount"><strong>NT$ ${totalAllowance.toLocaleString()}</strong></td>
                <td></td>
            </tr>
        `;
    }

    renderEmployeeStats(records) {
        const employeeStats = {};
        const employeeDays = {};
        const employeeAllowance = {};

        records.forEach(record => {
            const username = record.username;
            employeeStats[username] = (employeeStats[username] || 0) + 1;

            const days = this.calculateDays(record.startDate, record.endDate);
            employeeDays[username] = (employeeDays[username] || 0) + days;
            employeeAllowance[username] = (employeeAllowance[username] || 0) + record.allowance;
        });

        const container = document.getElementById('employeeStats');

        if (Object.keys(employeeStats).length === 0) {
            container.innerHTML = '<p class="text-center">無統計資料</p>';
            return;
        }

        const maxCount = Math.max(...Object.values(employeeStats));

        const html = Object.entries(employeeStats).map(([username, count]) => {
            const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0;
            const displayName = this.getUserDisplayName(username);
            const days = employeeDays[username] || 0;
            const allowance = employeeAllowance[username] || 0;

            return `
                <div class="type-stat-item">
                    <div class="type-stat-header">
                        <span class="employee-name">${displayName}</span>
                        <span class="type-stat-count">${count} 次</span>
                    </div>
                    <div class="type-stat-bar">
                        <div class="type-stat-fill type-trip" style="width: ${percentage}%"></div>
                    </div>
                    <div class="type-stat-details">
                        <span>總天數：${days} 天</span>
                        <span>補助：NT$ ${allowance.toLocaleString()}</span>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
    }

    renderDestinationStats(records) {
        const destinationStats = {};
        const destinationDays = {};
        const destinationAllowance = {};

        records.forEach(record => {
            const destination = record.destination;
            destinationStats[destination] = (destinationStats[destination] || 0) + 1;

            const days = this.calculateDays(record.startDate, record.endDate);
            destinationDays[destination] = (destinationDays[destination] || 0) + days;
            destinationAllowance[destination] = (destinationAllowance[destination] || 0) + record.allowance;
        });

        const container = document.getElementById('destinationStats');

        if (Object.keys(destinationStats).length === 0) {
            container.innerHTML = '<p class="text-center">無統計資料</p>';
            return;
        }

        const maxCount = Math.max(...Object.values(destinationStats));

        // 排序（次數多的在前）
        const sortedDestinations = Object.entries(destinationStats).sort((a, b) => b[1] - a[1]);

        const html = sortedDestinations.map(([destination, count]) => {
            const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0;
            const days = destinationDays[destination] || 0;
            const allowance = destinationAllowance[destination] || 0;

            return `
                <div class="type-stat-item">
                    <div class="type-stat-header">
                        <span class="destination-name">📍 ${destination}</span>
                        <span class="type-stat-count">${count} 次</span>
                    </div>
                    <div class="type-stat-bar">
                        <div class="type-stat-fill type-destination" style="width: ${percentage}%"></div>
                    </div>
                    <div class="type-stat-details">
                        <span>總天數：${days} 天</span>
                        <span>補助：NT$ ${allowance.toLocaleString()}</span>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = html;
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
    const table = document.getElementById('tripTable');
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
            <h2>員工出差統計報表 - ${period}</h2>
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
    link.download = `出差統計報表_${period}.xls`;
    link.click();

    alert('✅ Excel 檔案已匯出');
}

// ==================== //
// 初始化
// ==================== //
let tripReport;
document.addEventListener('DOMContentLoaded', () => {
    tripReport = new TripReport();
});
