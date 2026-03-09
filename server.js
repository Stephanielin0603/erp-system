const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
// 讓後端也能 Serve 前端網頁 (這樣您只要開 localhost:3000 就能用)
app.use(express.static(path.join(__dirname, '.')));

// ================= API Routes ================= //

// 1. 取得所有使用者 (用於員工與管理員)
app.get('/api/users', (req, res) => {
    db.all("SELECT * FROM users", [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": rows
        });
    });
});

// 2. 登入驗證
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    // 使用 CASE INSENSITIVE 比較 username
    const sql = "SELECT * FROM users WHERE usernameStr = ? COLLATE NOCASE AND password = ?";
    // 修正: SQLite 預設不支援可以直接用 alias，我們用 lower()
    db.get("SELECT * FROM users WHERE lower(username) = lower(?) AND password = ?", [username, password], (err, row) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        if (row) {
            res.json({ "message": "success", "user": row });
        } else {
            res.status(401).json({ "message": "帳號或密碼錯誤" });
        }
    });
});

// 3. 取得所有紀錄 (通用 API)
// 類型: leave, overtime, trip, expense
app.get('/api/records/:type', (req, res) => {
    const type = req.params.type;
    let tableName = '';

    switch (type) {
        case 'leave': tableName = 'leave_records'; break;
        case 'overtime': tableName = 'overtime_records'; break;
        case 'trip': tableName = 'trip_records'; break;
        case 'expense': tableName = 'expense_records'; break;
        default: return res.status(400).json({ error: "Invalid type" });
    }

    db.all(`SELECT * FROM ${tableName} ORDER BY id DESC`, [], (err, rows) => {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "success", "data": rows });
    });
});

// 4. 新增紀錄 (通用 API)
app.post('/api/records/:type', (req, res) => {
    const type = req.params.type;
    const body = req.body;
    let sql = '';
    let params = [];

    switch (type) {
        case 'leave':
            sql = `INSERT INTO leave_records (username, type, date, startTime, endTime, hours, reason, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
            params = [body.username, body.type, body.date, body.startTime, body.endTime, body.hours, body.reason, new Date().toISOString()];
            break;
        case 'overtime':
            sql = `INSERT INTO overtime_records (username, date, startTime, endTime, workHours, reason, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)`;
            params = [body.username, body.date, body.startTime, body.endTime, body.workHours, body.reason, new Date().toISOString()];
            break;
        case 'trip':
            sql = `INSERT INTO trip_records (username, startDate, endDate, destination, days, allowance, purpose, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
            params = [body.username, body.startDate, body.endDate, body.destination, body.days, body.allowance, body.purpose, new Date().toISOString()];
            break;
        case 'expense':
            sql = `INSERT INTO expense_records (username, date, category, amount, note, createdAt) VALUES (?, ?, ?, ?, ?, ?)`;
            params = [body.username, body.date, body.category, body.amount, body.note, new Date().toISOString()];
            break;
        default:
            return res.status(400).json({ error: "Invalid type" });
    }

    db.run(sql, params, function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({
            "message": "success",
            "data": { id: this.lastID, ...body }
        });
    });
});

// 5. 刪除紀錄
app.delete('/api/records/:type/:id', (req, res) => {
    const type = req.params.type;
    const id = req.params.id;
    let tableName = '';

    switch (type) {
        case 'leave': tableName = 'leave_records'; break;
        case 'overtime': tableName = 'overtime_records'; break;
        case 'trip': tableName = 'trip_records'; break;
        case 'expense': tableName = 'expense_records'; break;
        default: return res.status(400).json({ error: "Invalid type" });
    }

    db.run(`DELETE FROM ${tableName} WHERE id = ?`, id, function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "deleted", changes: this.changes });
    });
});

// 6. 更新使用者薪資設定
app.put('/api/users/:username/salary-settings', (req, res) => {
    const { baseSalary, hourlyRate, overtimeRate, performanceGrade } = req.body;
    const username = req.params.username;

    const sql = `UPDATE users SET baseSalary = ?, hourlyRate = ?, overtimeRate = ?, performanceGrade = ? WHERE username = ?`;

    db.run(sql, [baseSalary, hourlyRate, overtimeRate, performanceGrade, username], function (err) {
        if (err) {
            res.status(400).json({ "error": err.message });
            return;
        }
        res.json({ "message": "success", changes: this.changes });
    });
});


// 啟動伺服器
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Please visit http://localhost:${PORT}/salary.html`);
});
