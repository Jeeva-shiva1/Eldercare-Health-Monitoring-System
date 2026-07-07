// ================= SERVICE WORKER =================
// This runs in the background even when the browser tab/window is closed.
// It receives push notifications from the server and shows them as system notifications.

const FAMILY_SOS_SOUND_URL = 'https://www.soundjay.com/alert/siren-01.mp3';
const MEDICINE_REMINDER_SOUND_URL = 'https://www.soundjay.com/button/button-3.mp3';

self.addEventListener('push', (event) => {
    let data = { title: '💊 Medicine Reminder', body: 'Time to take your medicine!', type: 'medicine' };
    
    try {
        if (event.data) {
            data = event.data.json();
        }
    } catch (e) {
        console.error('Push data parse error:', e);
    }

    const isSOS = data.type === 'sos' || data.title.includes('SOS') || data.title.includes('EMERGENCY');

    const options = {
        body: data.body,
        icon: isSOS 
            ? 'https://cdn-icons-png.flaticon.com/512/1043/1043424.png' // You can change this to an SOS icon
            : 'https://cdn-icons-png.flaticon.com/512/1043/1043424.png',
        badge: 'https://cdn-icons-png.flaticon.com/512/1043/1043424.png',
        vibrate: isSOS ? [500, 200, 500, 200, 500] : [200, 100, 200, 100, 200],
        tag: (isSOS ? 'sos-alert-' : 'medicine-reminder-') + Date.now(),
        requireInteraction: true,
        data: {
            url: isSOS ? '/family-dashboard.html' : '/dashboard.html',
            type: data.type
        }
    };

    // Note: 'sound' property in Notification options is not supported by most browsers (Chrome/FF)
    // but we include it just in case of future support or specific platforms.
    if (isSOS) {
        options.actions = [{ action: 'open', title: '🚨 Open Dashboard' }];
        // We can't play sound directly in SW on all browsers, but some handle it via options.
        options.sound = FAMILY_SOS_SOUND_URL;
    } else {
        options.actions = [
            { action: 'take', title: '✅ Taken' },
            { action: 'snooze', title: '⏰ Snooze' }
        ];
        options.sound = MEDICINE_REMINDER_SOUND_URL;
    }

    event.waitUntil(
        self.registration.showNotification(data.title, options)
    );
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data?.url || '/dashboard.html';

    if (event.action === 'take') {
        // Open the dashboard to mark medicine as taken
        event.waitUntil(
            clients.openWindow('/dashboard.html')
        );
    } else if (event.action === 'snooze') {
        // Snooze — re-notify in 10 minutes
        setTimeout(() => {
            self.registration.showNotification('💊 Reminder (Snoozed)', {
                body: 'You snoozed this reminder. Please take your medicine now!',
                icon: 'https://cdn-icons-png.flaticon.com/512/1043/1043424.png',
                vibrate: [200, 100, 200],
                requireInteraction: true
            });
        }, 10 * 60 * 1000);
    } else {
        // Default click or 'Open Dashboard' action
        event.waitUntil(
            clients.matchAll({ type: 'window' }).then(windowClients => {
                // Check if there is already a window open and focus it
                for (let i = 0; i < windowClients.length; i++) {
                    const client = windowClients[i];
                    if (client.url.includes(urlToOpen) && 'focus' in client) {
                        return client.focus();
                    }
                }
                // If no window is open, open a new one
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
        );
    }
});

// Activate event — claim clients immediately
self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});
