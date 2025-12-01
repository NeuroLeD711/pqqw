const http = require('http');
const { URL } = require('url');
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');

const db = new sqlite3.Database('db.db');

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        secret_time_start TEXT,
        secret_message TEXT
    )`);
});

const server = http.createServer((req, res) => {
    const baseURL = `http://${req.headers.host}/`;
    const parsedUrl = new URL(req.url, baseURL);
    const pathname = parsedUrl.pathname;
    
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    if (pathname === '/register' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            try {
                const { username, password } = JSON.parse(body);
                
                db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
                    if (err) {
                        res.writeHead(500);
                        res.end(JSON.stringify({ success: false, message: 'Ошибка сервера' }));
                        return;
                    }
                    
                    if (row) {
                        res.writeHead(400);
                        res.end(JSON.stringify({ success: false, message: 'Пользователь уже существует' }));
                        return;
                    }
                    
                    const startMinute = Math.floor(Math.random() * (24 * 60 - 5));
                    const startTime = `${Math.floor(startMinute / 60).toString().padStart(2, '0')}:${(startMinute % 60).toString().padStart(2, '0')}`;
                    const secretMessage = `Спрятанное сообщение: ${crypto.randomBytes(8).toString('hex')}`;
                    
                    db.run('INSERT INTO users (username, password, secret_time_start, secret_message) VALUES (?, ?, ?, ?)',
                        [username, password, startTime, secretMessage], function(err) {
                        if (err) {
                            res.writeHead(500);
                            res.end(JSON.stringify({ success: false, message: 'Ошибка при регистрации' }));
                            return;
                        }
                        
                        res.writeHead(200);
                        res.end(JSON.stringify({ success: true }));
                    });
                });
            } 
            
            catch (error) {
                res.writeHead(400);
                res.end(JSON.stringify({ success: false, message: 'Неверный формат данных' }));
            }
        });
    }
    else if (pathname === '/login' && req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk.toString());
        req.on('end', () => {
            try {
                const { username, password } = JSON.parse(body);
                
                db.get('SELECT * FROM users WHERE username = ? AND password = ?', [username, password], (err, row) => {
                    if (err) {
                        res.writeHead(500);
                        res.end(JSON.stringify({ success: false, message: 'Ошибка сервера' }));
                        return;
                    }
                    
                    if (!row) {
                        res.writeHead(401);
                        res.end(JSON.stringify({ success: false, message: 'Неверный логин или пароль' }));
                        return;
                    }
                    
                    const token = crypto.randomBytes(16).toString('hex');
                    res.setHeader('Set-Cookie', `authToken=${token}; HttpOnly; Path=/`);
                    res.writeHead(200);
                    res.end(JSON.stringify({ 
                        success: true, 
                        user: row 
                    }));
                });
            } 
            
            catch (error) {
                res.writeHead(400);
                res.end(JSON.stringify({ success: false, message: 'Неверный формат данных' }));
            }
        });
    }
    else if (pathname === '/check-secret' && req.method === 'GET') {
        const username = parsedUrl.searchParams.get('username');
        
        if (!username) {
            res.writeHead(400);
            res.end(JSON.stringify({ success: false, message: 'Не указан пользователь' }));
            return;
        }
        
        db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
            if (err || !row) {
                res.writeHead(404);
                res.end(JSON.stringify({ success: false, message: 'Пользователь не найден' }));
                return;
            }
            
            const now = new Date();
            const currentMinutes = now.getHours() * 60 + now.getMinutes();
            const [startHour, startMinute] = row.secret_time_start.split(':').map(Number);
            const startMinutes = startHour * 60 + startMinute;
            const endMinutes = startMinutes + 5;
            
            const isAvailable = currentMinutes >= startMinutes && currentMinutes <= endMinutes;
            
            res.writeHead(200);
            res.end(JSON.stringify({ 
                success: true, 
                isAvailable,
                message: isAvailable ? row.secret_message : null,
                secretTime: row.secret_time_start
            }));
        });
    }
    else if (pathname === '/get-secret-time' && req.method === 'GET') {
        const username = parsedUrl.searchParams.get('username');
        
        if (!username) {
            res.writeHead(400);
            res.end(JSON.stringify({ success: false, message: 'Не указан пользователь' }));
            return;
        }
        
        db.get('SELECT secret_time_start FROM users WHERE username = ?', [username], (err, row) => {
            if (err || !row) {
                res.writeHead(404);
                res.end(JSON.stringify({ success: false, message: 'Пользователь не найден' }));
                return;
            }
            
            res.writeHead(200);
            res.end(JSON.stringify({ 
                success: true, 
                secretTime: row.secret_time_start
            }));
        });
    }
    
    else {
        res.writeHead(404);
        res.end(JSON.stringify({ success: false, message: 'Страница не найдена' }));
    }
});

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`Сервер запущен на порту ${PORT}`);
});