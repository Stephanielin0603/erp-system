const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 連線到 SQLite 資料庫 (檔案不存在會自動建立)
const dbPath = path.resolve(__dirname, 'salary_system.db');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('❌ 無法連線到資料庫:', err.message);
    } else {
        console.log('✅ 已連線到 SQLite 資料庫');
    }
});

// 初始化資料庫表格
db.serialize(() => {
    // 1. 使用者資料表
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        displayName TEXT,
        role TEXT DEFAULT 'employee',
        baseSalary INTEGER DEFAULT 30000,
        hourlyRate INTEGER DEFAULT 150,
        overtimeRate REAL DEFAULT 1.33,
        performanceGrade TEXT DEFAULT 'B'
    )`);

    // 2. 請假紀錄表
    db.run(`CREATE TABLE IF NOT EXISTS leave_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        type TEXT NOT NULL,
        date TEXT NOT NULL,
        startTime TEXT,
        endTime TEXT,
        hours REAL,
        reason TEXT,
        createdAt TEXT
    )`);

    // 3. 加班紀錄表
    db.run(`CREATE TABLE IF NOT EXISTS overtime_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        date TEXT NOT NULL,
        startTime TEXT,
        endTime TEXT,
        workHours REAL,
        reason TEXT,
        createdAt TEXT
    )`);

    // 4. 出差紀錄表
    db.run(`CREATE TABLE IF NOT EXISTS trip_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        startDate TEXT NOT NULL,
        endDate TEXT NOT NULL,
        destination TEXT,
        days INTEGER,
        allowance INTEGER,
        purpose TEXT,
        createdAt TEXT
    )`);

    // 5. 費用申報表
    db.run(`CREATE TABLE IF NOT EXISTS expense_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        date TEXT NOT NULL,
        category TEXT,
        amount INTEGER,
        note TEXT,
        createdAt TEXT
    )`);

    // 預設資料注入
    const insertUser = db.prepare(`INSERT OR IGNORE INTO users (username, password, displayName, role) VALUES (?, ?, ?, ?)`);
    insertUser.run('admin', 'admin123', '系統管理員', 'admin');
    insertUser.run('user1', '123456', '張大山', 'employee');
    insertUser.run('LIN', '123456', 'Lin', 'employee'); // 解決大小寫問題，統一用 LIN
    insertUser.finalize();
});

module.exports = db;
