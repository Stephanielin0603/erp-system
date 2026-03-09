// ==================== //
// 勞基法薪資計算模組
// ==================== //

/**
 * 符合勞基法的薪資計算工具
 * 參考：勞動基準法、勞動部相關函釋
 * 更新日期：2026-01-26
 */

class LaborStandardCalculator {
    constructor() {
        // 2025年基本工資
        this.MINIMUM_MONTHLY_WAGE = 28590;  // 月薪
        this.MINIMUM_HOURLY_WAGE = 190;     // 時薪

        // 標準工時
        this.STANDARD_WORK_HOURS_PER_DAY = 8;
        this.STANDARD_WORK_HOURS_PER_WEEK = 40;
        this.STANDARD_WORK_DAYS_PER_MONTH = 30;  // 用於計算日薪

        // 加班費倍率（勞基法第24條）
        this.OVERTIME_RATES = {
            weekday_first_2h: 4 / 3,      // 平日前2小時：1.34倍
            weekday_after_2h: 5 / 3,      // 平日第3小時起：1.67倍
            rest_day: 4 / 3,              // 休息日：1.34倍起
            holiday: 2                  // 例假日/國定假日：2倍
        };

        // 請假規定
        this.LEAVE_RULES = {
            sick: {
                name: '病假',
                paid: 0.5,              // 半薪（普通傷病假）
                description: '未住院普通傷病假，一年內合計不得超過30日'
            },
            personal: {
                name: '事假',
                paid: 0,                // 不給薪
                description: '因有事故必須親自處理者，一年內合計不得超過14日'
            },
            annual: {
                name: '特休',
                paid: 1,                // 全薪
                description: '年度特別休假，依年資給予'
            },
            unpaid: {
                name: '無薪假',
                paid: 0,                // 不給薪
                description: '經勞資雙方協商同意之無薪假'
            },
            menstrual: {
                name: '生理假',
                paid: 0.5,              // 半薪
                description: '女性勞工每月得請生理假1日，併入病假計算'
            },
            marriage: {
                name: '婚假',
                paid: 1,                // 全薪
                description: '勞工結婚者給予婚假8日'
            },
            funeral: {
                name: '喪假',
                paid: 1,                // 全薪
                description: '父母、配偶喪亡者，給予喪假8日'
            },
            maternity: {
                name: '產假',
                paid: 1,                // 全薪
                description: '分娩前後，應停止工作，給予產假8星期'
            }
        };
    }

    /**
     * 計算日薪（用於請假扣款）
     * 勞基法：月薪 ÷ 30 = 日薪
     */
    calculateDailySalary(monthlySalary) {
        return monthlySalary / this.STANDARD_WORK_DAYS_PER_MONTH;
    }

    /**
     * 計算時薪（用於請假扣款）
     * 勞基法：月薪 ÷ 30 ÷ 8 = 時薪
     * 或：月薪 ÷ 240 = 時薪（每月工時240小時）
     */
    calculateHourlySalary(monthlySalary) {
        // 方法1：月薪 ÷ 30 ÷ 8
        return monthlySalary / this.STANDARD_WORK_DAYS_PER_MONTH / this.STANDARD_WORK_HOURS_PER_DAY;

        // 方法2（較常用）：月薪 ÷ 240
        // return monthlySalary / 240;
    }

    /**
     * 計算請假扣款
     * @param {string} leaveType - 請假類型
     * @param {number} hours - 請假時數
     * @param {number} monthlySalary - 月薪
     * @returns {number} 扣款金額
     */
    calculateLeaveDeduction(leaveType, hours, monthlySalary) {
        const leaveRule = this.LEAVE_RULES[leaveType];

        if (!leaveRule) {
            console.error('未知的請假類型:', leaveType);
            return 0;
        }

        // 計算時薪
        const hourlyRate = this.calculateHourlySalary(monthlySalary);

        // 計算應扣款金額
        // 扣款 = 請假時數 × 時薪 × (1 - 給薪比例)
        const deduction = hours * hourlyRate * (1 - leaveRule.paid);

        return Math.round(deduction);
    }

    /**
     * 計算加班費（平日）
     * 勞基法第24條：
     * - 前2小時：平日每小時工資額 × 4/3
     * - 第3小時起：平日每小時工資額 × 5/3
     */
    calculateOvertimePay(overtimeHours, monthlySalary) {
        const hourlyRate = this.calculateHourlySalary(monthlySalary);
        let totalPay = 0;

        if (overtimeHours <= 2) {
            // 前2小時：1.34倍
            totalPay = overtimeHours * hourlyRate * this.OVERTIME_RATES.weekday_first_2h;
        } else {
            // 前2小時：1.34倍
            totalPay += 2 * hourlyRate * this.OVERTIME_RATES.weekday_first_2h;
            // 第3小時起：1.67倍
            totalPay += (overtimeHours - 2) * hourlyRate * this.OVERTIME_RATES.weekday_after_2h;
        }

        return Math.round(totalPay);
    }

    /**
     * 計算平均工資（用於資遣費、退休金等）
     * 勞基法第2條：謂計算事由發生之當日前6個月內所得工資總額除以該期間之總日數所得之金額
     */
    calculateAverageWage(last6MonthsWages, last6MonthsDays = 180) {
        return last6MonthsWages / last6MonthsDays;
    }

    /**
     * 驗證月薪是否符合基本工資
     */
    validateMinimumWage(monthlySalary) {
        if (monthlySalary < this.MINIMUM_MONTHLY_WAGE) {
            return {
                valid: false,
                message: `月薪 ${monthlySalary} 元低於基本工資 ${this.MINIMUM_MONTHLY_WAGE} 元`,
                minimumWage: this.MINIMUM_MONTHLY_WAGE
            };
        }
        return {
            valid: true,
            message: '符合基本工資規定'
        };
    }

    /**
     * 計算破月薪資
     * 適用於：到職日非月初、離職日非月底
     * 計算方式：月薪 ÷ 30 × 實際工作天數
     */
    calculateProRatedSalary(monthlySalary, workDays) {
        const dailySalary = this.calculateDailySalary(monthlySalary);
        return Math.round(dailySalary * workDays);
    }

    /**
     * 取得請假規則說明
     */
    getLeaveRuleDescription(leaveType) {
        const rule = this.LEAVE_RULES[leaveType];
        if (!rule) return '未知的請假類型';

        return `${rule.name}：${rule.description}（給薪比例：${rule.paid * 100}%）`;
    }

    /**
     * 計算完整月薪資
     * @param {Object} params - 薪資參數
     * @returns {Object} 薪資明細
     */
    calculateMonthlySalary(params) {
        const {
            baseSalary,           // 基本月薪
            overtimeHours = 0,    // 加班時數
            leaveRecords = [],    // 請假紀錄 [{type, hours}]
            allowances = 0,       // 其他津貼（全勤、職務津貼等）
            bonuses = 0           // 獎金
        } = params;

        // 驗證基本工資
        const validation = this.validateMinimumWage(baseSalary);
        if (!validation.valid) {
            console.warn(validation.message);
        }

        // 1. 基本薪資
        const salary = baseSalary;

        // 2. 加班費
        const overtimePay = this.calculateOvertimePay(overtimeHours, baseSalary);

        // 3. 請假扣款
        let totalLeaveDeduction = 0;
        leaveRecords.forEach(record => {
            const deduction = this.calculateLeaveDeduction(
                record.type,
                record.hours,
                baseSalary
            );
            totalLeaveDeduction += deduction;
        });

        // 4. 應發工資（稅前）
        const grossPay = salary + overtimePay + allowances + bonuses;

        // 5. 實領工資
        const netPay = grossPay - totalLeaveDeduction;

        return {
            baseSalary: salary,
            overtimePay: overtimePay,
            allowances: allowances,
            bonuses: bonuses,
            grossPay: grossPay,
            leaveDeduction: totalLeaveDeduction,
            netPay: netPay,
            breakdown: {
                hourlyRate: this.calculateHourlySalary(baseSalary),
                dailyRate: this.calculateDailySalary(baseSalary),
                overtimeHours: overtimeHours,
                leaveHours: leaveRecords.reduce((sum, r) => sum + r.hours, 0)
            }
        };
    }
}

// 匯出供其他模組使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LaborStandardCalculator;
}
