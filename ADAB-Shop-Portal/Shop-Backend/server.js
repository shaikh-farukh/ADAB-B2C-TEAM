const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '.env') });

const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 5003;

// Middleware
app.use(cors());
app.use(express.json());

const rateLimit = require('express-rate-limit');
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5000, // Generous limit so active portal usage & tests never get 429 throttled
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', apiLimiter);

const sellerRoutes = require('./src/routes/seller');
const listingRoutes = require('./src/routes/listing');
const marketingRoutes = require('./src/routes/marketing');
const pricingRoutes = require('./src/routes/pricing');
const paymentsRoutes = require('./src/routes/payments');
const assistantRoutes = require('./src/routes/assistant');
const catalogRoutes = require('./src/routes/catalog');

// Initialize Background Jobs
require('./src/jobs/bulkUploadJob');
require('./src/jobs/pgListener');

// Swagger API Documentation
const { setupSwagger } = require('./src/docs/swagger');
setupSwagger(app);

// Health / Sample API Route with DB check
app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() as db_time');
    res.json({
      status: 'ok',
      service: 'ADAB-Shop-Portal Backend',
      db_time: result.rows[0].db_time
    });
  } catch (err) {
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
      error: err.message
    });
  }
});

// Domain Routes
app.use('/api/v1/shop/catalog', catalogRoutes);
app.use('/api/v1/seller/catalog', catalogRoutes);
app.use(['/api/v1/seller/listings', '/api/v1/seller/inventory'], listingRoutes);
app.use('/api/v1/seller/pricing', pricingRoutes);
app.use('/api/v1/seller/payments', paymentsRoutes);
app.use('/api/v1/seller', sellerRoutes);
app.use('/api/v1/seller', marketingRoutes);
app.use('/api/v1/seller/marketing', marketingRoutes);
app.use('/api/v1/assistant', assistantRoutes);

// Start Server
const server = app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`📖 Swagger API Docs available at http://localhost:${PORT}/api/docs`);
});

// Initialize Socket.io (with JWT Handshake Authentication & Room Scoping)
const socket = require('./src/config/socket');
const io = socket.init(server);

const sellerService = require('./src/services/seller');

io.on('connection', (clientSocket) => {
  const authUserId = clientSocket.userId || clientSocket.user?.userId;
  console.log(`Client connected to socket: ${clientSocket.id} (user: ${authUserId})`);

  // Handle incoming messages from the frontend via Socket
  clientSocket.on('send_message', async (data) => {
    try {
      const { threadId, content } = data;
      const newMsg = await sellerService.sendThreadMessage(authUserId, threadId, {
        content: content
      });

      // Broadcast back to the seller's room (so other tabs sync)
      io.to(authUserId).emit('receive_message', newMsg);
    } catch (err) {
      console.error('Socket send_message error:', err);
    }
  });

  clientSocket.on('mark_read', async (data) => {
    try {
      const { threadId } = data;
      const updatedMsg = await sellerService.markThreadRead(authUserId, threadId);
      io.to(authUserId).emit('message_read_status', updatedMsg);
    } catch (err) {
      console.error('Socket mark_read error:', err);
    }
  });

  clientSocket.on('disconnect', () => {
    console.log('Client disconnected:', clientSocket.id);
  });
});
