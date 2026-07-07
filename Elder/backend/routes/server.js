require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const medicinesRouter = require('./routes/medicines');
const sosRouter = require('./routes/sos');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

app.use(cors());
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/eleder';
mongoose.connect(MONGO_URI)
  .then(() => console.log(`✅ Connected to MongoDB (${MONGO_URI})`))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

// ===================================
// socket.io Real-Time Communications
// ===================================

io.on('connection', (socket) => {
    console.log(`🔌 New client connected: ${socket.id}`);

    // Allow clients to join specific rooms (e.g. 'family-room')
    socket.on('join-room', (roomName) => {
        socket.join(roomName);
        console.log(`Client ${socket.id} joined room: ${roomName}`);
    });

    // Listen for SOS Trigger from Elder
    socket.on('trigger-sos', (data) => {
        console.log(`🚨 SOS Triggered! Location: ${data.location.lat}, ${data.location.lng}`);
        // Broadcast the SOS alert to the family room
        io.to('family-room').emit('sos-alert', data);
    });

    socket.on('disconnect', () => {
        console.log(`❌ Client disconnected: ${socket.id}`);
    });
});

// ===================================
// REST API Routes
// ===================================

// Get all medicines
app.get('/api/medicines', async (req, res) => {
    try {
        const medicines = await Medicine.find().sort({ createdAt: -1 });
        res.json(medicines);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch medicines' });
    }
});

// Add a new medicine
app.post('/api/medicines', async (req, res) => {
    try {
        const { name, dosage, time } = req.body;
        const newMedicine = new Medicine({ name, dosage, time });
        await newMedicine.save();
        res.status(201).json(newMedicine);
    } catch (err) {
        res.status(500).json({ error: 'Failed to save medicine' });
    }
});

// Update medicine status (taken/missed)
app.put('/api/medicines/:id', async (req, res) => {
    try {
        const { status } = req.body;
        const updated = await Medicine.findByIdAndUpdate(req.params.id, { status }, { new: true });
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: 'Failed to update status' });
    }
});

// Start Server
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
    console.log(`\n🚀 Server is running on http://localhost:${PORT}`);
});
