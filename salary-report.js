// ==================== //
// 薪資印領清冊 JavaScript
// ==================== //

class SalaryReport {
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
        yearSelect.value = this.currentYear;
        yearSelect.addEventListener('change', (e) => {
            this.currentYear = parseInt(e.target.value);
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

    loadOvertimeRecords() {
        const data = localStorage.getItem('overtimeRecords');
        return data ? JSON.parse(data) : [];
    }

    loadLeaveRecords() {
        const data = localStorage.getItem('leaveRecords');
        return data ? JSON.parse(data) : [];
    }

    loadTripRecords() {
        const data = localStorage.getItem('tripRecords');
        return data ? JSON.parse(data) : [];
    }

    calculateMonthSalary(username, monthKey) {
        // 載入員工薪資設定
        const settings = localStorage.getItem(`salarySettings_${username}`);
        const salarySettings = settings ? JSON.parse(settings) : {
            baseSalary: 40000,
            hourlyRate: 200,
            overtimeRate: 1.5,
            performanceGrade: 'B'
        };

        const baseSalary = salarySettings.baseSalary;

        // 加班費 - 使用勞基法計算器
        const overtimeRecords = this.loadOvertimeRecords();
        const monthOvertimeRecords = overtimeRecords.filter(r =>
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
        const tripRecords = this.loadTripRecords();
        const monthTripRecords = tripRecords.filter(r =>
            r.username === username && r.startDate.startsWith(monthKey)
        );
        const tripAllowance = monthTripRecords.reduce((sum, r) => sum + r.allowance, 0);

        // 請假扣款 - 使用勞基法計算器（根據請假類型計算）
        const leaveRecords = this.loadLeaveRecords();
        const monthLeaveRecords = leaveRecords.filter(r =>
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

    generateReport() {
        let users = this.getAllUsers();

        // 如果不是管理員，只顯示自己的資料
        if (!this.isAdmin) {
            users = users.filter(u => u.username === this.currentUser.username);
        }

        const tbody = document.getElementById('salaryTableBody');
        const tfoot = document.getElementById('salaryTableFoot');

        if (users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="16" class="text-center">尚無員工資料</td></tr>';
            return;
        }

        let html = '';
        let yearlyTotals = {
            baseSalary: Array(12).fill(0),
            overtimePay: Array(12).fill(0),
            performanceBonus: Array(12).fill(0),
            tripAllowance: Array(12).fill(0),
            leaveDeduction: Array(12).fill(0),
            totalSalary: Array(12).fill(0)
        };

        // 為每個員工生成資料
        users.forEach((user, index) => {
            const employeeData = {
                baseSalary: [],
                overtimePay: [],
                performanceBonus: [],
                tripAllowance: [],
                leaveDeduction: [],
                totalSalary: []
            };

            // 計算12個月的資料
            for (let month = 1; month <= 12; month++) {
                const monthKey = `${this.currentYear}-${String(month).padStart(2, '0')}`;
                const salary = this.calculateMonthSalary(user.username, monthKey);

                employeeData.baseSalary.push(salary.baseSalary);
                employeeData.overtimePay.push(salary.overtimePay);
                employeeData.performanceBonus.push(salary.performanceBonus);
                employeeData.tripAllowance.push(salary.tripAllowance);
                employeeData.leaveDeduction.push(salary.leaveDeduction);
                employeeData.totalSalary.push(salary.totalSalary);

                // 累加到年度總計
                yearlyTotals.baseSalary[month - 1] += salary.baseSalary;
                yearlyTotals.overtimePay[month - 1] += salary.overtimePay;
                yearlyTotals.performanceBonus[month - 1] += salary.performanceBonus;
                yearlyTotals.tripAllowance[month - 1] += salary.tripAllowance;
                yearlyTotals.leaveDeduction[month - 1] += salary.leaveDeduction;
                yearlyTotals.totalSalary[month - 1] += salary.totalSalary;
            }

            // 生成員工區塊
            html += this.generateEmployeeBlock(user, employeeData, index + 1);
        });

        tbody.innerHTML = html;

        // 生成總計
        tfoot.innerHTML = this.generateGrandTotal(yearlyTotals, users.length);
    }

    generateEmployeeBlock(user, data, employeeNumber) {
        const displayName = user.displayName || user.username;
        const employeeId = String(employeeNumber).padStart(3, '0');

        // 計算每個類別的年度總計
        const baseSalaryTotal = data.baseSalary.reduce((a, b) => a + b, 0);
        const overtimePayTotal = data.overtimePay.reduce((a, b) => a + b, 0);
        const performanceBonusTotal = data.performanceBonus.reduce((a, b) => a + b, 0);
        const tripAllowanceTotal = data.tripAllowance.reduce((a, b) => a + b, 0);
        const leaveDeductionTotal = data.leaveDeduction.reduce((a, b) => a + b, 0);
        const totalSalaryTotal = data.totalSalary.reduce((a, b) => a + b, 0);

        let html = '';

        // 員工標題行
        html += `
            <tr class="employee-row">
                <td class="text-center">${employeeId}</td>
                <td class="text-left">${displayName}</td>
                <td class="text-center">員工</td>
                <td colspan="12"></td>
                <td></td>
                <td></td>
            </tr>
        `;

        // 薪資類別行
        html += this.generateCategoryRow('', '', '薪資', data.baseSalary, baseSalaryTotal, 'category-row-salary');
        html += this.generateCategoryRow('', '', '加班費', data.overtimePay, overtimePayTotal, 'category-row-allowance');
        html += this.generateCategoryRow('', '', '績效獎金', data.performanceBonus, performanceBonusTotal, 'category-row-allowance');
        html += this.generateCategoryRow('', '', '出差補助', data.tripAllowance, tripAllowanceTotal, 'category-row-allowance');
        html += this.generateCategoryRow('', '', '請假扣款', data.leaveDeduction, leaveDeductionTotal, 'category-row-deduction');

        // 小計行
        html += `
            <tr class="subtotal-row">
                <td colspan="3" class="text-center">小計</td>
                ${data.totalSalary.map(amount => `<td class="amount">${this.formatAmount(amount)}</td>`).join('')}
                <td class="amount">${this.formatAmount(totalSalaryTotal)}</td>
                <td></td>
            </tr>
        `;

        return html;
    }

    generateCategoryRow(col1, col2, category, monthlyData, total, className = '') {
        return `
            <tr class="${className}">
                <td class="text-center">${col1}</td>
                <td class="text-left">${col2}</td>
                <td class="text-center">${category}</td>
                ${monthlyData.map(amount => `<td class="amount">${this.formatAmount(amount)}</td>`).join('')}
                <td class="amount">${this.formatAmount(total)}</td>
                <td></td>
            </tr>
        `;
    }

    generateGrandTotal(totals, employeeCount) {
        const grandTotal = totals.totalSalary.reduce((a, b) => a + b, 0);

        let html = `
            <tr class="grand-total-row">
                <td colspan="3" class="text-center">總計</td>
                ${totals.totalSalary.map(amount => `<td class="amount">${this.formatAmount(amount)}</td>`).join('')}
                <td class="amount">${this.formatAmount(grandTotal)}</td>
                <td></td>
            </tr>
            <tr>
                <td colspan="3" class="text-center">申報人數：${employeeCount}</td>
                <td colspan="12"></td>
                <td></td>
                <td></td>
            </tr>
        `;

        return html;
    }

    formatAmount(amount) {
        if (amount === 0) {
            return '0';
        }
        return Math.round(amount).toLocaleString();
    }
}

// ==================== //
// 匯出 Excel 功能
// ==================== //
function exportToExcel() {
    const table = document.getElementById('salaryTable');
    const year = document.getElementById('reportYear').value;

    // 複製表格
    const clonedTable = table.cloneNode(true);

    // 移除不需要的欄位（備註欄）
    const rows = clonedTable.querySelectorAll('tr');
    rows.forEach(row => {
        const lastCell = row.lastElementChild;
        if (lastCell) lastCell.remove();
    });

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
            <h2>薪資印領清冊 - ${year}年</h2>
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
    link.download = `薪資印領清冊_${year}年.xls`;
    link.click();

    alert('✅ Excel 檔案已匯出');
}

// ==================== //
// 初始化
// ==================== //
let salaryReport;
document.addEventListener('DOMContentLoaded', () => {
    salaryReport = new SalaryReport();
});
