const API_BASE = 'http://localhost:3000';

async function registerUser(username, password) {
    try {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const result = await response.json();
        
        if (result.success) {
            alert('Регистрация успешна!');
            window.location.href = 'login.html';
        } 
        
        else {
            alert(result.message);
        }
    } 
    
    catch (error) {
        alert('Ошибка соединения с сервером');
    }
}

async function loginUser(username, password) {
    try {
        const response = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const result = await response.json();
        
        if (result.success) {
            localStorage.setItem('userData', JSON.stringify(result.user));
            window.location.href = 'main.html';
        } 
        
        else {
            alert(result.message);
        }
    } 
    
    catch (error) {
        alert('Ошибка соединения с сервером');
    }
}

async function checkSecretMessage() {
    try {
        const userData = JSON.parse(localStorage.getItem('userData'));
        if (!userData) return null;
        
        const response = await fetch(`${API_BASE}/check-secret?username=${encodeURIComponent(userData.username)}`);
        const result = await response.json();
        return result;
    } 
    
    catch (error) {
        console.error('Ошибка:', error);
        return null;
    }
}

function checkAuth() {
    const userData = localStorage.getItem('userData');
    const currentPage = window.location.pathname.split('/').pop();
    
    if (!userData && currentPage === 'main.html') {
        window.location.href = 'index.html';
    }
}

checkAuth();

// Функция для получения времени начала показа сообщения
async function getSecretTime() {
    try {
        const userData = JSON.parse(localStorage.getItem('userData'));
        if (!userData) return null;
        
        const response = await fetch(`${API_BASE}/get-secret-time?username=${encodeURIComponent(userData.username)}`);
        const result = await response.json();
        return result;
    } 
    
    catch (error) {
        console.error('Ошибка:', error);
        return null;
    }
}

// Функция для расчета времени до показа сообщения
function calculateTimeUntilSecret(secretTimeStart) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const [startHour, startMinute] = secretTimeStart.split(':').map(Number);
    const startMinutes = startHour * 60 + startMinute;
    
    return startMinutes - currentMinutes;
}

// Функция для планирования проверки сообщения
async function scheduleSecretCheck() {
    const timeResult = await getSecretTime();
    if (!timeResult || !timeResult.success) return;
    
    const timeUntilSecret = calculateTimeUntilSecret(timeResult.secretTime);
    
    if (timeUntilSecret <= 0) {
        checkSecretMessageTime();
    } 
    
    else {
        console.log(`Сообщение будет показано через ${timeUntilSecret} минут`);
        setTimeout(() => {
            checkSecretMessageTime();
            startPeriodicCheck();
        }, timeUntilSecret * 60 * 1000);
    }
}

// Функция для запуска периодической проверки
function startPeriodicCheck() {
    setInterval(checkSecretMessageTime, 60000);
}