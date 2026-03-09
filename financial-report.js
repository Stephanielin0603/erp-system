// ==================== //
// 財務分析報表 JavaScript
// ==================== //

class FinancialReport {
    constructor() {
        this.currentYear = new Date().getFullYear();
        this.currentQuarter = 'Q1';
        this.charts = {};

        // 先初始化模擬數據結構
        this.mockData = {
            expenses: { transport: 0, accommodation: 0, social: 0, meals: 0 },
            projects: [],
            employees: []
        };

        // 嘗試從 LocalStorage 讀取真實數據
        this.loadDataFromStorage();

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.updatePrintDate();
        this.renderAll();
    }

    loadDataFromStorage() {
        // 1. 讀取專案數據
        const projects = JSON.parse(localStorage.getItem('projects'));
        if (projects) {
            this.mockData.projects = projects;
        }

        // 2. 讀取並計算費用申報數據 (expenses)
        const expenseRecords = JSON.parse(localStorage.getItem('expenseRecords')) || [];
        const expenses = { transport: 0, accommodation: 0, social: 0, meals: 0 };

        expenseRecords.forEach(record => {
            if (expenses[record.category] !== undefined) {
                expenses[record.category] += parseFloat(record.amount || 0);
            }
        });

        // 如果有數據則覆蓋，否則保持預設(0)
        if (expenseRecords.length > 0) {
            this.mockData.expenses = expenses;
        }

        // 3. 計算員工花費排行數據 (employees)
        // 這裡需要匯總 專案營收(by owner) 和 專案成本/費用(by owner)
        // 為了演示簡單，我們假設專案的 cost 等於該 owner 的 spend
        const users = JSON.parse(localStorage.getItem('users')) || [];
        const employeeStats = {};

        // 初始化員工
        users.forEach(u => {
            employeeStats[u.username] = { name: u.displayName, spend: 0, revenue: 0 };
        });

        // 累加專案成本與營收
        if (projects) {
            projects.forEach(p => {
                if (employeeStats[p.owner]) {
                    employeeStats[p.owner].spend += p.cost;
                    employeeStats[p.owner].revenue += p.revenue;
                }
            });
        }

        // 累加費用申報
        expenseRecords.forEach(e => {
            if (employeeStats[e.username]) {
                employeeStats[e.username].spend += parseFloat(e.amount);
            }
        });

        // 轉換為陣列
        this.mockData.employees = Object.values(employeeStats)
            .filter(e => e.spend > 0 || e.revenue > 0)
            .map(e => ({
                name: e.name,
                spend: e.spend,
                revenue: e.revenue,
                roi: e.spend > 0 ? (e.revenue - e.spend) / e.spend : 0
            }));
    }

    setupEventListeners() {
        document.getElementById('reportYear').addEventListener('change', () => this.refreshData());
        document.getElementById('reportQuarter').addEventListener('change', () => this.refreshData());
    }

    updatePrintDate() {
        const now = new Date();
        document.getElementById('printDate').textContent = now.toLocaleDateString('zh-TW');
    }

    refreshData() {
        // 在這裡加入獲取新數據的邏輯
        // 暫時使用模擬數據重繪
        this.renderAll();
    }

    renderAll() {
        this.renderKPIs();
        this.renderExpenseChart();
        this.renderRankingChart();
    }

    calculateKPIs() {
        // Calculate total expenses from all sources
        const expenseTotal = Object.values(this.mockData.expenses).reduce((a, b) => a + b, 0);
        const tripTotal = (JSON.parse(localStorage.getItem('tripRecords')) || []).reduce((sum, r) => sum + (r.allowance || 0), 0);
        const totalExpense = expenseTotal + tripTotal;

        // Calculate average per employee
        const users = JSON.parse(localStorage.getItem('users')) || [];
        const avgExpense = users.length > 0 ? totalExpense / users.length : 0;

        // Calculate travel expense ratio
        const travelRatio = totalExpense > 0 ? (tripTotal / totalExpense * 100).toFixed(1) : 0;

        return {
            totalExpense,
            avgExpense,
            travelRatio
        };
    }

    renderKPIs() {
        const kpis = this.calculateKPIs();

        document.getElementById('kpiTotalExpense').textContent = `NT$ ${Math.round(kpis.totalExpense).toLocaleString()}`;
        document.getElementById('kpiAvgExpense').textContent = `NT$ ${Math.round(kpis.avgExpense).toLocaleString()}`;
        document.getElementById('kpiTravelRatio').textContent = `${kpis.travelRatio}%`;
    }



    renderExpenseChart() {
        const ctx = document.getElementById('expenseChart').getContext('2d');
        const data = this.mockData.expenses;

        if (this.charts.expense) this.charts.expense.destroy();

        this.charts.expense = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['交通費', '住宿費', '交際費', '膳雜費'],
                datasets: [{
                    data: [data.transport, data.accommodation, data.social, data.meals],
                    backgroundColor: [
                        '#FF6384',
                        '#36A2EB',
                        '#FFCE56',
                        '#4BC0C0'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: '費用結構分析',
                        font: { size: 16 }
                    },
                    legend: {
                        position: 'right'
                    }
                }
            }
        });
    }

    renderRankingChart() {
        const ctx = document.getElementById('rankingChart').getContext('2d');

        // Sort by spend descending
        const sortedEmployees = [...this.mockData.employees].sort((a, b) => b.spend - a.spend);

        const labels = sortedEmployees.map(e => e.name);
        const data = sortedEmployees.map(e => e.spend);

        // Color logic: Spend lot but low ROI -> Red
        const backgroundColors = sortedEmployees.map(e => {
            if (e.spend > 30000 && e.revenue < e.spend) return 'rgba(244, 67, 54, 0.8)'; // Red: 花多賺少
            if (e.revenue > e.spend * 2) return 'rgba(76, 175, 80, 0.8)'; // Green: 高回報
            return 'rgba(54, 162, 235, 0.8)'; // Blue: 一般
        });

        if (this.charts.ranking) this.charts.ranking.destroy();

        this.charts.ranking = new Chart(ctx, {
            type: 'bar',
            indexAxis: 'y', // Horizontal bar chart
            data: {
                labels: labels,
                datasets: [{
                    label: '總支出金額',
                    data: data,
                    backgroundColor: backgroundColors,
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    title: {
                        display: true,
                        text: '部門/人員 花費排行榜',
                        font: { size: 16 }
                    }
                }
            }
        });
    }
}

// 模擬數據生成器
function generateRandomData() {
    if (confirm('這將會重置所有系統數據並匯入一組演示資料，確定嗎？')) {
        localStorage.clear(); // 清除現有數據
        if (window.DemoData) {
            window.DemoData.init(); // 初始化會自動重新整理頁面
        } else {
            alert('找不到數據生成器模組');
        }
    }
}

// 初始化
let financialReport;
document.addEventListener('DOMContentLoaded', () => {
    financialReport = new FinancialReport();
});
