require('dotenv').config();
console.log('URI:', process.env.MONGO_URI);
const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
 
const medicinesRouter = require('./routes/medicines');
const sosRouter = require('./routes/sos');
const apiRouter = require('./routes/index');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const User = require('./models/User');
const Medicine = require('./models/Medicine');
const webpush = require('web-push');
const cron = require('node-cron');
 
const app = express();
const server = http.createServer(app);
 
// ===================================
// Socket.io Setup
// ===================================
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});
app.set('io', io);
 
// ===================================
// Middleware
// ===================================
app.use(cors());
app.use(express.json());
 
// ===================================
// MongoDB Connection
// ===================================
const MONGO_URI = process.env.MONGO_URI;
 
if (!MONGO_URI) {
  console.error('❌ MONGO_URI is not defined in your .env file!');
  console.error('   Make sure your .env file has: MONGO_URI=mongodb+srv://...');
  process.exit(1); // Stop the server if no DB URI
}
 
mongoose.connect(MONGO_URI, {
  serverSelectionTimeoutMS: 15000,
  socketTimeoutMS: 45000,
  family: 4, // Force IPv4
})
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch(err => {
    console.error('❌ MongoDB Connection Error:', err.message);
    console.error('\n🔧 Troubleshooting Tips:');
    console.error('   1. Check your MONGO_URI in .env file');
    console.error('   2. Whitelist your IP in MongoDB Atlas → Network Access');
    console.error('   3. Verify your Atlas username and password');
    process.exit(1);
  });
 
// ===================================
// Socket.io Real-Time Communications
// ===================================
io.on('connection', (socket) => {
  console.log(`🔌 New client connected: ${socket.id}`);
 
  // Authenticate socket connection
  socket.on('authenticate', async (token) => {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      socket.userId = decoded.userId;
      socket.role = decoded.role;
      socket.familyGroupId = decoded.familyGroupId;
 
      console.log(`✅ Socket authenticated: ${socket.userId} (${socket.role})`);
 
      // Auto-join family room for family members
      if (socket.role === 'family' && socket.familyGroupId) {
        socket.join(`family-${socket.familyGroupId}`);
        console.log(`👨‍👩‍👧‍👦 Family member ${socket.userId} joined room: family-${socket.familyGroupId}`);
      }
 
      socket.emit('authenticated', { success: true, role: socket.role });
    } catch (err) {
      console.log(`❌ Socket authentication failed: ${err.message}`);
      socket.emit('authentication-error', 'Invalid token');
      socket.disconnect();
    }
  });
 
  // Allow clients to join their family room
  socket.on('join-family-room', (familyGroupId) => {
    if (socket.familyGroupId === familyGroupId) {
      socket.join(`family-${familyGroupId}`);
      console.log(`✅ Client ${socket.id} joined family room: family-${familyGroupId}`);
      socket.emit('joined-family-room', { familyGroupId });
    } else {
      socket.emit('error', 'Unauthorized: Cannot join this family room');
    }
  });
 
  // SOS Trigger from Elder
  socket.on('trigger-sos', async (data) => {
    if (socket.role !== 'elder') {
      socket.emit('error', 'Unauthorized: Only elders can trigger SOS');
      return;
    }
 
    if (!data.location || data.location.lat === undefined || data.location.lng === undefined) {
      socket.emit('error', 'Invalid SOS data: location is required');
      return;
    }
 
    console.log(`🚨 SOS Triggered by ${socket.userId}! Location: ${data.location.lat}, ${data.location.lng}`);
 
    try {
      const user = await User.findById(socket.userId);
 
      if (!user) {
        socket.emit('error', 'User not found');
        return;
      }
 
      const alertData = {
        ...data,
        elderName: user.name,
        elderId: socket.userId,
        timestamp: new Date(),
        familyGroupId: socket.familyGroupId
      };
 
      // Broadcast SOS alert to the specific family room
      io.to(`family-${socket.familyGroupId}`).emit('sos-alert', alertData);
      socket.emit('sos-sent', { success: true, timestamp: alertData.timestamp });

      // Send background push to family members
      try {
          const family = await User.find({ familyGroupId: socket.familyGroupId, role: 'family', pushSubscription: { $ne: null } });
          const payload = JSON.stringify({
              title: '🚨 EMERGENCY SOS',
              body: `${user.name} needs help!`,
              type: 'sos'
          });
          family.forEach(m => {
              webpush.sendNotification(m.pushSubscription, payload).catch(e => {
                  if (e.statusCode === 410) User.findByIdAndUpdate(m._id, { pushSubscription: null }).exec();
              });
          });
      } catch (e) { console.error('Push SOS error:', e); }

 
      console.log(`📡 SOS alert sent to family group: ${socket.familyGroupId}`);
    } catch (err) {
      console.error('❌ Error processing SOS trigger:', err.message);
      socket.emit('error', 'Failed to process SOS alert');
    }
  });
 
  // Medicine updates — notify family members
  socket.on('medicine-updated', (data) => {
    if (socket.role === 'elder' && socket.familyGroupId) {
      socket.to(`family-${socket.familyGroupId}`).emit('medicine-update', {
        ...data,
        elderId: socket.userId,
        timestamp: new Date()
      });
      console.log(`💊 Medicine update sent to family-${socket.familyGroupId}`);
    }
  });
 
  // Test ping for connection verification
  socket.on('test-ping', (data) => {
    console.log(`📡 Test ping from ${socket.role || 'unknown'} in family ${socket.familyGroupId}`);
 
    const pongData = {
      ...data,
      responder: socket.role,
      responderId: socket.userId,
      timestamp: new Date()
    };
 
    socket.emit('test-pong', pongData);
 
    if (socket.familyGroupId) {
      socket.to(`family-${socket.familyGroupId}`).emit('test-pong', pongData);
    }
  });
 
  socket.on('disconnect', (reason) => {
    console.log(`❌ Client disconnected: ${socket.id} (reason: ${reason})`);
  });
});
 
// ===================================
// REST API Routes
// ===================================
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});
 
app.use('/api', apiRouter);
 
// ===================================
// Error Handlers (must be last)
// ===================================
app.use(notFound);
app.use(errorHandler);
 
// ===================================
// Start Server & Background Jobs
// ===================================
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`\n🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health\n`);
  
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
      webpush.setVapidDetails(
          'mailto:support@eldercare.com',
          process.env.VAPID_PUBLIC_KEY,
          process.env.VAPID_PRIVATE_KEY
      );
      console.log('✅ Web Push configured');
      
      cron.schedule('* * * * *', async () => {
          const now = new Date();
          const currentTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
          const currentDay = now.getDay(); // 0 = Sunday
          
          try {
              // Find medicines for this exact time
              const meds = await Medicine.find({ time: currentTime });
              
              for (const med of meds) {
                  // Only notify if it's daily, OR if it's weekly and today is the correct day
                  const shouldNotify = med.frequency === 'daily' || 
                                     (med.frequency === 'weekly' && med.dayOfWeek === currentDay) ||
                                     med.frequency === 'needed';

                  if (shouldNotify) {
                      const user = await User.findById(med.userId);
                      if (user && user.pushSubscription) {
                          const payload = JSON.stringify({
                              title: '💊 Medicine Time',
                              body: `It's time to take ${med.name} (${med.dosage || 'As prescribed'})`
                          });
                          webpush.sendNotification(user.pushSubscription, payload).catch(err => {
                              if (err.statusCode === 410) {
                                  User.findByIdAndUpdate(user._id, { pushSubscription: null }).exec();
                              }
                          });
                      }
                  }
              }
          } catch(err) {
              console.error("Cron Error:", err);
          }
      });

      // Midnight Reset Job
      cron.schedule('0 0 * * *', async () => {
          try {
              const now = new Date();
              const currentDay = now.getDay();
              
              // 1. Always reset Daily medicines at midnight
              await Medicine.updateMany(
                  { frequency: 'daily' },
                  { $set: { status: 'pending' } }
              );
              
              // 2. Reset Weekly medicines on their specific day
              await Medicine.updateMany(
                  { frequency: 'weekly', dayOfWeek: currentDay },
                  { $set: { status: 'pending' } }
              );
              
              console.log('✅ Daily/Weekly medicines reset for the new day');
          } catch (err) {
              console.error('❌ Error in reset job:', err);
          }
      });
      console.log('✅ Background notification & reset cron jobs started');
  }
});