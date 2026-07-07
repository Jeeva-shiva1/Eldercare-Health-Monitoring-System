# Eldercare+ Real-Time Health Monitoring System

This system provides secure, real-time connections between elders and their family caregivers with **background push notifications** that work even when the browser is closed.

## Features

- **JWT Authentication**: Secure user authentication with strict role-based access
- **Family Groups**: Isolated data sharing between specific elder-family groups
- **Real-Time SOS Alerts**: Instant emergency notifications via Socket.io with persistent high-priority sound alerts and real-time location tracking
- **Live Medicine Updates**: Real-time medicine adherence tracking with custom audible notification sounds
- **Role-Based Navigation**: Strict session isolation between Elder and Guardian portals preventing navigation conflicts
- **Personalized Dashboard**: Dynamic, user-specific UI data mapping via localStorage
- **🔔 Background Push Notifications**: Medicine reminders sent to your system/phone **even when the browser is closed**

## 🔔 Background Push Notifications (Offline Reminders)

### How It Works

Eldercare+ uses **Web Push Notifications** powered by a Service Worker so that medicine reminders are delivered to your device even after you close the browser.

#### Architecture Flow

```
┌─────────────────────────────────────────────────────┐
│                   BACKEND SERVER                     │
│                                                      │
│  ┌──────────────┐    ┌────────────────────────────┐  │
│  │  Cron Job    │───>│  Check medicines due now   │  │
│  │  (every min) │    │  Send Web Push via VAPID   │  │
│  └──────────────┘    └────────────────────────────┘  │
└──────────────────────────┬──────────────────────────┘
                           │ Push Message
                           ▼
┌─────────────────────────────────────────────────────┐
│              USER'S DEVICE (Browser Closed)          │
│                                                      │
│  ┌──────────────────────────────────────────────┐    │
│  │  Service Worker (sw.js) — runs in background │    │
│  │  Receives push event → shows OS notification │    │
│  └──────────────────────────────────────────────┘    │
│                        │                             │
│                        ▼                             │
│  ┌──────────────────────────────────────────────┐    │
│  │  System Notification with actions:           │    │
│  │    ✅ Taken  |  ⏰ Snooze (10 min)           │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

#### Key Components

| Component | File | Purpose |
|-----------|------|---------|
| Service Worker | `Elder/sw.js` | Runs in background, receives push events, shows system notifications |
| Push Registration | `Elder/js/script.js` | Registers Service Worker & subscribes to push on login |
| Backend Cron Job | `Elder/backend/server.js` | Checks medicines due every minute, sends push via `web-push` |
| Subscribe API | `POST /api/users/subscribe` | Saves the push subscription to the user's DB record |
| User Model | `Elder/backend/models/User.js` | Stores `pushSubscription` object for each user |

#### What Happens Step-by-Step

1. **User logs in** → Browser registers a Service Worker (`sw.js`)
2. **Service Worker subscribes** to push notifications using VAPID public key
3. **Subscription is sent** to the backend via `POST /api/users/subscribe`
4. **Backend stores** the subscription in MongoDB (on the User document)
5. **Every minute**, a cron job checks if any medicines are due right now
6. **If a medicine is due**, the server sends a Web Push notification to the user's device
7. **Service Worker receives** the push event and shows a system-level notification
8. **User sees the notification** on their desktop/phone — even if the browser is closed!
9. **Notification actions**: User can click "✅ Taken" (opens dashboard) or "⏰ Snooze" (re-reminds in 10 min)

### Browser Compatibility

| Browser | Desktop | Mobile |
|---------|---------|--------|
| Chrome | ✅ Full support | ✅ Full support (Android) |
| Edge | ✅ Full support | ✅ Full support |
| Firefox | ✅ Full support | ✅ Full support (Android) |
| Safari | ✅ macOS 13+ | ✅ iOS 16.4+ |
| Opera | ✅ Full support | ✅ Full support |

> **Note**: On iOS (Safari), the user must first "Add to Home Screen" for push notifications to work.

## Setup Instructions

### 1. Install Dependencies
```bash
cd Elder/backend
npm install
```

### 2. Environment Variables
Create a `.env` file in the `Elder/backend` directory:
```
JWT_SECRET=your-super-secret-jwt-key-here
MONGO_URI=mongodb://127.0.0.1:27017/eleder
PORT=5001
VAPID_PUBLIC_KEY=your-vapid-public-key
VAPID_PRIVATE_KEY=your-vapid-private-key
```

#### Generating VAPID Keys
If you need new VAPID keys, run:
```bash
npx web-push generate-vapid-keys
```
Then update:
- `.env` file with both keys
- `Elder/js/script.js` — update the `VAPID_PUBLIC_KEY` constant

### 3. Start MongoDB
Make sure MongoDB is running on your system (or use MongoDB Atlas).

### 4. Start the Server
```bash
cd Elder/backend
npm start
```

### 5. Allow Notifications
When prompted by the browser, click **"Allow"** to enable push notifications. This is required for background reminders to work.

## Testing the Real-Time Connection

### Step 1: Register Users

1. **Register an Elder**:
   - Open `index.html`
   - Click "Elder Login" → "Register"
   - Fill in details:
     - Name: "John Smith"
     - Email: "john@example.com"
     - Password: "password123"
     - Family Group Name: "Smith Family"

2. **Register Family Members**:
   - Click "Family Login" → "Register"
   - Fill in details:
     - Name: "Jane Smith"
     - Email: "jane@example.com"
     - Password: "password123"
     - Family Group Name: "Smith Family"

### Step 2: Test Real-Time Connection

1. **Open Elder Dashboard**:
   - Login as John Smith
   - Go to dashboard and add some medicines
   - Click the SOS button to test emergency alerts

2. **Open Family Dashboard** (in another browser/tab):
   - Login as Jane Smith
   - You should see John's medicine data
   - When John triggers SOS, you should receive instant notification

### Step 3: Test Background Notifications

1. **Login as Elder** and add a medicine with a time 1-2 minutes from now
2. **Close the browser completely**
3. **Wait for the scheduled time** — you should receive a system notification on your desktop/phone!
4. Click the notification to reopen the dashboard

### Step 4: Verify Family Isolation

1. **Create Another Family Group**:
   - Register "Bob Johnson" as elder with "Johnson Family"
   - Register "Alice Johnson" as family member

2. **Test Isolation**:
   - Bob's data should not be visible to Smith family
   - Alice should not see John's SOS alerts

## Architecture

### Database Models
- **User**: Stores user credentials, roles, and `pushSubscription` for offline notifications
- **FamilyGroup**: Links elders with their family members
- **Medicine**: Medicine schedules (linked to users)
- **SOS**: Emergency alerts (linked to users)

### Real-Time Communication
- **Socket.io Authentication**: JWT-based socket authentication
- **Family Rooms**: `family-{familyGroupId}` rooms for isolated communication
- **Event Types**:
  - `authenticate`: Authenticate socket connection
  - `sos-alert`: Emergency notifications
  - `medicine-update`: Medicine status changes

### Background Notification System
- **Service Worker** (`sw.js`): Listens for `push` events in the background
- **Web Push API**: Server sends notifications via VAPID-authenticated push
- **Cron Job**: Runs every minute to check for due medicines
- **Push Subscription**: Stored per-user in MongoDB for targeted delivery

### API Endpoints
- `POST /api/users/register` - User registration
- `POST /api/users/login` - User authentication
- `POST /api/users/subscribe` - Save push notification subscription
- `GET /api/users/family-members` - Get family group members
- `GET /api/medicines` - Get medicines (role-based)
- `POST /api/medicines` - Add new medicine
- `PUT /api/medicines/:id` - Update medicine status
- `POST /api/sos/trigger` - Trigger SOS alert
- `GET /api/health` - Server health check

## Security Features

- **JWT Tokens**: Secure authentication (24h expiry)
- **Role-Based Access**: Elders vs Family permissions
- **Family Group Isolation**: Data separation between families
- **Socket Authentication**: Real-time connection security
- **VAPID Authentication**: Secure push notification delivery
- **Password Hashing**: bcrypt with salt rounds

## Project Structure

```
Carely Project/
├── README.md
├── SETUP_GUIDE.md
├── CONNECTION_VERIFICATION.md
└── Elder/
    ├── index.html              # Landing page
    ├── user-login.html         # Elder login
    ├── family-login.html       # Family login
    ├── register.html           # Registration page
    ├── login.html              # General login
    ├── dashboard.html          # Elder dashboard
    ├── add-medicine.html       # Add medicine form
    ├── reports.html            # Medicine reports
    ├── sos.html                # SOS page
    ├── family-dashboard.html   # Family monitoring dashboard
    ├── family-schedule.html    # Family schedule view
    ├── sw.js                   # 🔔 Service Worker (background notifications)
    ├── css/
    │   ├── dashboard.css
    │   └── features.css
    ├── js/
    │   ├── script.js           # Main app logic + push subscription
    │   └── auth.js             # Authentication helpers
    └── backend/
        ├── server.js           # Express + Socket.io + Cron jobs
        ├── package.json
        ├── .env                # Environment variables (VAPID keys, DB URI)
        ├── check_meds.js       # Medicine check utility
        ├── controllers/
        │   └── userController.js
        ├── middleware/
        │   └── auth.js
        ├── models/
        │   ├── User.js
        │   ├── Medicine.js
        │   ├── FamilyGroup.js
        │   └── SOS.js
        └── routes/
            ├── index.js
            ├── users.js
            ├── medicines.js
            └── sos.js
```

## Troubleshooting

### Common Issues

1. **Not Receiving Background Notifications**:
   - Ensure you clicked "Allow" when the browser asked for notification permission
   - Check that VAPID keys in `.env` match the public key in `script.js`
   - Verify the Service Worker is registered: Chrome DevTools → Application → Service Workers
   - Make sure the backend server is running (cron job sends the notifications)

2. **Socket Connection Failed**:
   - Check if server is running on port 5001
   - Verify JWT token is valid

3. **Family Not Receiving Alerts**:
   - Ensure both users are in the same family group
   - Check browser console for socket errors

4. **Authentication Errors**:
   - Clear localStorage and re-login
   - Check JWT_SECRET in .env file

5. **Push Subscription Failed**:
   - Try clearing the Service Worker: Chrome DevTools → Application → Service Workers → Unregister
   - Re-login to trigger a fresh subscription

### Debug Mode
Open browser console (F12) to check Service Worker and push status:
```javascript
// Check Service Worker status
navigator.serviceWorker.getRegistrations().then(regs => console.log('SW:', regs));

// Check push subscription
navigator.serviceWorker.ready.then(reg => {
    reg.pushManager.getSubscription().then(sub => console.log('Push:', sub));
});

// Debug socket connections
window.socket.on('connect', () => console.log('Connected'));
window.socket.on('disconnect', () => console.log('Disconnected'));
window.socket.on('error', (err) => console.log('Socket error:', err));
```