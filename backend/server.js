require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || '*',
    methods: ['GET', 'POST']
  }
});

// Security middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.static('../frontend'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 100
});
app.use('/api/', limiter);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/config', require('./routes/config'));

// ── WebRTC Signaling via Socket.io ──────────────────────
const rooms = new Map(); // roomId → { camera, viewers }

io.on('connection', (socket) => {
  console.log(`[SOCKET] Connected: ${socket.id}`);

  // Camera registers itself
  socket.on('register-camera', ({ roomId, userId }) => {
    socket.join(roomId);
    if (!rooms.has(roomId)) rooms.set(roomId, { camera: null, viewers: [] });
    rooms.get(roomId).camera = socket.id;
    console.log(`[CAMERA] Room ${roomId} active`);
    socket.to(roomId).emit('camera-online');
  });

  // Viewer joins room
  socket.on('join-room', ({ roomId }) => {
    socket.join(roomId);
    const room = rooms.get(roomId);
    if (room?.camera) {
      socket.emit('camera-online');
      // Notify camera a viewer connected
      io.to(room.camera).emit('viewer-joined', { viewerId: socket.id });
    }
  });

  // WebRTC signaling relay
  socket.on('offer', ({ roomId, offer, targetId }) => {
    socket.to(targetId || roomId).emit('offer', { offer, from: socket.id });
  });

  socket.on('answer', ({ answer, targetId }) => {
    socket.to(targetId).emit('answer', { answer, from: socket.id });
  });

  socket.on('ice-candidate', ({ candidate, targetId, roomId }) => {
    socket.to(targetId || roomId).emit('ice-candidate', {
      candidate, from: socket.id
    });
  });

  // Motion detection event
  socket.on('motion-detected', async ({ roomId, imageData, userId }) => {
    const timestamp = new Date().toISOString();
    console.log(`[MOTION] Detected in room ${roomId} at ${timestamp}`);

    // Broadcast to all viewers in room
    socket.to(roomId).emit('motion-alert', { timestamp, roomId });

    // Save to Supabase + send WhatsApp
    try {
      const { saveEvent } = require('./services/supabase');
      const { sendAlert } = require('./services/whatsapp');
      await saveEvent({ roomId, userId, imageData, timestamp });
      await sendAlert(userId, timestamp);
    } catch (err) {
      console.error('[MOTION EVENT ERROR]', err.message);
    }
  });

  socket.on('disconnect', () => {
    rooms.forEach((room, roomId) => {
      if (room.camera === socket.id) {
        room.camera = null;
        io.to(roomId).emit('camera-offline');
      }
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🔐 ShadowWatch Server running on port ${PORT}\n`);
});