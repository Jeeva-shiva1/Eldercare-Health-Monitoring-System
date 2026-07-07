// ================= CONFIG =================
var BASE_URL = window.BASE_URL || "http://127.0.0.1:5001";
var API_MEDICINES = `${BASE_URL}/api/medicines`;

const FAMILY_SOS_SOUND_URL = 'https://www.soundjay.com/alert/siren-01.mp3';
const MEDICINE_REMINDER_SOUND_URL = 'https://www.soundjay.com/misc/sounds/magic-chime-01.mp3';

function isLoggedIn() {
    return !!sessionStorage.getItem("authToken");
}

// ================= INIT =================
document.addEventListener('DOMContentLoaded', () => {
    const publicPages = ['login.html', 'register.html', 'user-login.html', 'family-login.html', 'index.html', ''];
    const currentPage = window.location.pathname.split('/').pop();

    if (!isLoggedIn() && !publicPages.includes(currentPage)) {
        window.location.href = 'index.html';
        return;
    }

    highlightActiveNav();
    initializeSOSPulse();
    applyGlobalRoleLogic();
    initializeMedicineReminders();
    initializeSockets();
    requestNotificationPermission();
    registerServiceWorker();
    updateUIWithUserData();
    
    // Initialize audio on first click to bypass browser autoplay restrictions
    document.addEventListener('click', () => {
        initAudio();
    }, { once: true });
});

// ================= SOCKET =================
function initializeSockets() {

    const socketScript = document.createElement('script');

    socketScript.src = `${BASE_URL}/socket.io/socket.io.js`;

    socketScript.onload = () => {

        window.socket = io(BASE_URL);

        const token = sessionStorage.getItem('authToken');
        const role = sessionStorage.getItem('userRole');
        const familyGroupId = sessionStorage.getItem('familyGroupId');

        if (token) {
            window.socket.emit('authenticate', token);
        }

        if (role === 'family') {
            window.socket.on('sos-alert', showSOSAlert);
        }

        if (role === 'elder' && familyGroupId) {
            window.socket.emit('join-family-room', familyGroupId);
        }
    };

    document.head.appendChild(socketScript);
}

// ================= REGISTER =================
async function handleRegistration(event) {

    event.preventDefault();

    try {

        const name = document.getElementById("name").value;
        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;
        const familyGroupName = document.getElementById("familyGroupName").value;

        // Default role
        const role = "elder";

        await registerUser(
            name,
            email,
            password,
            role,
            familyGroupName
        );

        alert("✅ Registration successful!");

        window.location.href = "login.html";

    } catch (error) {

        console.error(error);

        alert(error.message || "Registration failed");
    }
}

// ================= LOGIN =================
async function handleLogin(event) {

    event.preventDefault();

    try {

        const email = document.getElementById("email").value;
        const password = document.getElementById("password").value;

        await loginUser(email, password);

        alert("✅ Login successful!");

        window.location.href = "dashboard.html";

    } catch (error) {

        console.error(error);

        alert(error.message || "Login failed");
    }
}

// ================= SOS =================
function triggerSOS() {

    const token = sessionStorage.getItem("authToken");

    function send(location) {

        fetch(`${BASE_URL}/api/sos/trigger`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },

            body: JSON.stringify({ location })
        })

        .then(async res => {
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                
                if (res.status === 401 || res.status === 403) {
                    sessionStorage.removeItem("authToken");
                    sessionStorage.removeItem("userRole");
                    alert("Your session has expired. Please log in again.");
                    window.location.href = "index.html";
                    return;
                }
                
                throw new Error(errorData.error || `Server error: ${res.status}`);
            }

            const title = "🚨 SOS SENT!";
            const body = "Your family members have been notified of your location.";
            sendSystemNotification(title, body);
            playConfirmationSound();
            showCustomAlert("SOS SENT!", body, "sos");
        })
        .catch((err) => {
            if (err && err.message) {
                console.error("SOS Trigger Error:", err);
                alert(`Failed to send SOS: ${err.message}\n\nPlease ensure the backend server is running.`);
            }
        });
    }

    if (navigator.geolocation) {

        navigator.geolocation.getCurrentPosition(

            pos => send({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude
            }),

            () => send({
                lat: 0,
                lng: 0
            })
        );

    } else {

        send({
            lat: "Unknown",
            lng: "Unknown"
        });
    }
}

function initializeSOSPulse() {

    const btn = document.querySelector(".btn-sos");

    if (btn) {
        btn.addEventListener("click", triggerSOS);
    }
}

// ================= MEDICINES =================
async function getSOSEvents() {
    const token = sessionStorage.getItem("authToken");
    try {
        const res = await fetch(`${BASE_URL}/api/sos`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (!res.ok) throw new Error("Failed to fetch SOS events");
        return await res.json();
    } catch (err) {
        console.error(err);
        return [];
    }
}

async function getMedicines() {

    try {

        const token = sessionStorage.getItem("authToken");

        const res = await fetch(API_MEDICINES, {

            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!res.ok) {
            throw new Error();
        }

        return await res.json();

    } catch (err) {

        console.error("Fetch medicines error:", err);

        throw err;
    }
}

async function saveMedicine(medicine) {

    try {

        const token = sessionStorage.getItem("authToken");

        const res = await fetch(API_MEDICINES, {

            method: "POST",

            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },

            body: JSON.stringify(medicine)
        });

        if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.error || "Failed to save medicine");
        }
        return true;
    } catch (err) {
        console.error("Save medicine error:", err);
        throw err;
    }
}

async function updateMedicineStatus(id, status) {

    try {

        const token = sessionStorage.getItem("authToken");

        const res = await fetch(`${API_MEDICINES}/${id}`, {

            method: "PUT",

            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },

            body: JSON.stringify({ status })
        });

        if (res.ok && window.socket) {

            window.socket.emit("medicine-updated", {
                id,
                status
            });
        }

        return res.ok;

    } catch {

        return false;
    }
}

async function deleteMedicine(id) {
    if (!confirm("Are you sure you want to remove this medicine?")) return false;

    try {
        const token = sessionStorage.getItem("authToken");
        const res = await fetch(`${API_MEDICINES}/${id}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (res.ok) {
            alert("Medicine removed successfully.");
            location.reload(); // Refresh to update list
        }
        return res.ok;
    } catch (err) {
        console.error("Delete medicine error:", err);
        return false;
    }
}

// ================= REMINDERS =================
const sent = new Set();

function initializeMedicineReminders() {

    setInterval(async () => {

        const meds = await getMedicines();
        const now = Date.now();

        meds.forEach(med => {

            if (!med.time) return;

            const today = new Date();
            
            // Frequency Check
            if (med.frequency === 'weekly' && med.dayOfWeek !== null && med.dayOfWeek !== undefined) {
                if (today.getDay() !== parseInt(med.dayOfWeek)) {
                    return; // Not the scheduled day
                }
            } else if (med.frequency === 'needed') {
                return; // As needed medications do not trigger automated scheduled reminders
            }

            const [h, m] = med.time.split(":");

            const due = new Date();

            due.setHours(h, m, 0, 0);

            const diff = due - now;

            // Check if the medicine time is within a 2-minute window (1 min before to 1 min after)
            // This makes the reminder more reliable if the interval hits slightly late.
            if (Math.abs(diff) < 60000) {

                const key = med._id + due.toDateString();

                if (!sent.has(key)) {
                    sent.add(key);
                    const title = "💊 Medicine Reminder";
                    const body = `It's time to take ${med.name}. Dosage: ${med.dosage || 'As prescribed'}`;
                    
                    console.log("Triggering notification for:", med.name);
                    sendSystemNotification(title, body);
                    playNotificationSound();
                    
                    // Always show custom alert if on screen, or as fallback
                    showCustomAlert("Medicine Time", `Take ${med.name}`, "info");
                }
            }
        });

    }, 15000);
}

// ================= CUSTOM ALERTS =================
function showCustomAlert(title, message, type = 'info') {
    if (!document.getElementById('custom-alert-style')) {
        const style = document.createElement('style');
        style.id = 'custom-alert-style';
        style.innerHTML = `
            .custom-alert-overlay {
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0,0,0,0.6); backdrop-filter: blur(8px);
                display: flex; justify-content: center; align-items: center;
                z-index: 10000; opacity: 0; transition: opacity 0.3s ease;
            }
            .custom-alert-box {
                background: white; border-radius: 24px; padding: 2.5rem 2rem;
                width: 90%; max-width: 420px; text-align: center;
                box-shadow: 0 25px 50px rgba(0,0,0,0.25);
                transform: scale(0.8) translateY(20px); transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            }
            .custom-alert-overlay.show { opacity: 1; }
            .custom-alert-overlay.show .custom-alert-box { transform: scale(1) translateY(0); }
            .custom-alert-icon { font-size: 5rem; margin-bottom: 1.5rem; }
            .custom-alert-title { font-size: 2rem; font-weight: 800; margin-bottom: 0.5rem; color: #0f172a; }
            .custom-alert-msg { font-size: 1.3rem; color: #475569; margin-bottom: 2rem; line-height: 1.5; }
            .custom-alert-btn {
                background: #2a9d8f; color: white; border: none; padding: 1.2rem;
                border-radius: 16px; font-size: 1.3rem; font-weight: 700; cursor: pointer; width: 100%;
                transition: transform 0.2s, box-shadow 0.2s;
            }
            .custom-alert-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 20px rgba(42,157,143,0.3); }
            
            /* SOS Style */
            .custom-alert-box.sos { border: 5px solid #e63946; background: #fff5f5; }
            .custom-alert-box.sos .custom-alert-icon { color: #e63946; animation: pulse 1s infinite alternate; }
            .custom-alert-box.sos .custom-alert-title { color: #e63946; }
            .custom-alert-box.sos .custom-alert-btn { background: #e63946; box-shadow: 0 10px 20px rgba(230,57,70,0.3); }
            .custom-alert-box.sos .custom-alert-btn:hover { box-shadow: 0 15px 30px rgba(230,57,70,0.4); }
        `;
        document.head.appendChild(style);
    }

    const overlay = document.createElement('div');
    overlay.className = 'custom-alert-overlay';
    
    let icon = type === 'sos' ? '<i class="fas fa-exclamation-triangle"></i>' : '<i class="fas fa-pills" style="color:#2a9d8f"></i>';

    overlay.innerHTML = `
        <div class="custom-alert-box ${type}">
            <div class="custom-alert-icon">${icon}</div>
            <div class="custom-alert-title">${title}</div>
            <div class="custom-alert-msg">${message.replace(/\\n/g, '<br>')}</div>
            <button class="custom-alert-btn">Got it</button>
        </div>
    `;

    document.body.appendChild(overlay);

    setTimeout(() => overlay.classList.add('show'), 10);

    overlay.querySelector('.custom-alert-btn').addEventListener('click', () => {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 300);
    });
}

// ================= AUDIO ALERTS =================
let audioCtx;
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playConfirmationSound() {
    try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        const now = audioCtx.currentTime;
        
        // 5 seconds of success chime pulses
        for (let i = 0; i < 10; i++) {
            osc.frequency.setValueAtTime(523.25, now + (i * 0.5)); // C5
            osc.frequency.setValueAtTime(659.25, now + (i * 0.5) + 0.25); // E5
        }
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.1, now + 0.1);
        gainNode.gain.setValueAtTime(0.1, now + 4.9);
        gainNode.gain.linearRampToValueAtTime(0, now + 5.0);
        
        osc.start(now);
        osc.stop(now + 5.0);
    } catch(e) { console.log("Audio error", e); }
}

function playNotificationSound() {
    try {
        const audio = new Audio(MEDICINE_REMINDER_SOUND_URL);
        audio.play().catch(err => {
            console.log("Audio playback blocked, falling back to synthesizer");
            playSynthesizedNotification();
        });
    } catch(e) { console.log("Audio error", e); }
}

function playSynthesizedNotification() {
    try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        const now = audioCtx.currentTime;
        
        // 5 seconds of soft gentle pulses
        for (let i = 0; i < 5; i++) {
            osc.frequency.setValueAtTime(659.25, now + i);
            osc.frequency.setValueAtTime(523.25, now + i + 0.5);
            
            gainNode.gain.setValueAtTime(0, now + i);
            gainNode.gain.linearRampToValueAtTime(0.1, now + i + 0.1);
            gainNode.gain.linearRampToValueAtTime(0, now + i + 0.9);
        }
        
        osc.start(now);
        osc.stop(now + 5.0);
    } catch(e) { console.log("Synthesizer error", e); }
}

function playSirenSound() {
    try {
        initAudio();
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'square';
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        const now = audioCtx.currentTime;
        
        // 5 seconds of high-low siren
        for (let i = 0; i < 10; i++) {
            osc.frequency.setValueAtTime(800, now + (i * 0.5));
            osc.frequency.setValueAtTime(600, now + (i * 0.5) + 0.25);
        }
        
        gainNode.gain.setValueAtTime(0, now);
        gainNode.gain.linearRampToValueAtTime(0.15, now + 0.1);
        gainNode.gain.setValueAtTime(0.15, now + 4.9);
        gainNode.gain.linearRampToValueAtTime(0, now + 5.0);
        
        osc.start(now);
        osc.stop(now + 5.0);
    } catch(e) { console.log("Audio error", e); }
}

// ================= NOTIFICATIONS =================
function requestNotificationPermission() {
    if ("Notification" in window) {
        if (Notification.permission !== "granted" && Notification.permission !== "denied") {
            Notification.requestPermission();
        }
    }
}

function sendSystemNotification(title, body) {
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, {
            body: body,
            icon: "https://cdn-icons-png.flaticon.com/512/1043/1043424.png"
        });
    }
}

// ================= SERVICE WORKER & PUSH =================
const VAPID_PUBLIC_KEY = 'BCnvtu58GldeilL0YJ0nKSvZ-PRyDIUuF5eH8HtdqxakQ3QPhTe_RgFJnCyxUWfyKSk6syKhu197fC49i4AGn-I';

function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

async function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        console.log('Push notifications not supported in this browser.');
        return;
    }

    try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('✅ Service Worker registered:', registration.scope);

        // Only subscribe if the user is logged in
        if (isLoggedIn()) {
            await subscribeToPushNotifications(registration);
        }
    } catch (err) {
        console.error('❌ Service Worker registration failed:', err);
    }
}

async function subscribeToPushNotifications(registration) {
    try {
        // Check if already subscribed
        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
            console.log('✅ Push subscription created');
        }

        // Send subscription to backend
        const token = sessionStorage.getItem('authToken');
        const res = await fetch(`${BASE_URL}/api/users/subscribe`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(subscription)
        });

        if (res.ok) {
            console.log('✅ Push subscription saved to server');
        } else {
            console.error('❌ Failed to save push subscription to server');
        }
    } catch (err) {
        console.error('❌ Push subscription failed:', err);
    }
}

// ================= UI =================
function highlightActiveNav() {

    const current = window.location.pathname.split("/").pop();

    document.querySelectorAll(".nav-item").forEach(item => {

        item.classList.toggle(
            "active",
            item.getAttribute("href") === current
        );
    });
}

function applyGlobalRoleLogic() {
    const role = sessionStorage.getItem("userRole");
    const elderFeatures = document.querySelectorAll(".elder-feature");
    const familyFeatures = document.querySelectorAll(".family-feature");

    if (role === "family") {
        elderFeatures.forEach(el => el.style.display = "none");
        familyFeatures.forEach(el => el.style.display = "flex");
    } else {
        familyFeatures.forEach(el => el.style.display = "none");
        elderFeatures.forEach(el => {
            if (el.classList.contains('nav-item')) {
                el.style.display = "flex";
            } else {
                el.style.display = "block";
            }
        });
    }
}

function updateUIWithUserData() {
    const userName = sessionStorage.getItem("userName");
    if (!userName) return;

    // Update all elements with class 'user-name-display'
    document.querySelectorAll(".user-name-display").forEach(el => {
        el.innerText = userName;
    });

    // Update elder name display (for family dashboard)
    const elderName = sessionStorage.getItem("elderName") || "Your Loved One";
    document.querySelectorAll(".elder-name-display").forEach(el => {
        el.innerText = elderName;
    });

    // Update specific greetings if they exist
    const greeting = document.getElementById("user-greeting");
    if (greeting) {
        const hour = new Date().getHours();
        let timeGreet = "Morning";
        if (hour >= 12 && hour < 17) timeGreet = "Afternoon";
        if (hour >= 17) timeGreet = "Evening";
        greeting.innerText = `Good ${timeGreet}, ${userName}`;
    }
}

function testMedicineAlert() {
    initAudio(); // Ensure audio is ready
    const title = "💊 Test Medicine Reminder";
    const body = "This is a test to verify your notification and sound settings are working correctly.";
    
    sendSystemNotification(title, body);
    playNotificationSound();
    showCustomAlert("Test Alert", "Your medicine reminder system is working!", "info");
}

// ================= SOS ALERT =================
// ================= AUDIO FOR FAMILY SOS =================

function playFamilySOSSound() {
    try {
        const audio = new Audio(FAMILY_SOS_SOUND_URL);
        audio.play().catch(err => console.error('Audio playback error:', err));
    } catch (e) {
        console.error('Failed to play family SOS sound', e);
    }
}

// ================= SOS ALERT =================
function showSOSAlert(data) {
    const title = "🚨 EMERGENCY SOS";
    const body = `Elder ${data.elderName} needs help! Location: ${data.location.lat}, ${data.location.lng}`;
    
    sendSystemNotification(title, body);
    playSirenSound();
    // Play distinct family alert sound
    playFamilySOSSound();

    // Update family dashboard UI if present
    const timeEl = document.getElementById("last-sos-time");
    const locEl = document.getElementById("last-sos-loc");
    if (timeEl) timeEl.innerHTML = `<span style="color:red; font-weight:bold;">Just now</span> from ${data.elderName}`;
    if (locEl) locEl.innerText = `Location: ${data.location.lat}, ${data.location.lng}`;

    // Also show a high-visibility modal or alert
    showCustomAlert(
        "EMERGENCY SOS", 
        `Elder ${data.elderName} needs help!<br><br><b>Location:</b> ${data.location.lat}, ${data.location.lng}`,
        "sos"
    );
}

// ================= UTILS =================
function getDashboardUrl() {
    const role = sessionStorage.getItem("userRole");
    return role === "family" ? "family-dashboard.html" : "dashboard.html";
}

function navigateTo(url) {
    if (!url || url === 'dashboard.html') {
        window.location.href = getDashboardUrl();
    } else {
        window.location.href = url;
    }
}