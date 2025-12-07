import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import compression from 'compression';
import cors from 'cors';
import bodyParser from 'body-parser';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import userRoute from './routes/auth.js';
import { Server } from 'socket.io';
import msgpackParser from "socket.io-msgpack-parser";
import http from 'http';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import busRoutes from './routes/busRoutes.js';
import trackingRoutes from './routes/trackingRoutes.js';
import socketHandler from './socket/socketHandler.js';
import zlib from 'zlib';

// ES6 module compatibility
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports:["websocket"],
  pingInterval: 30000,
  pingTimeout: 60000,
  parser: msgpackParser,
  perMessageDeflate: {
    threshold: 1024, // Only compress messages > 1kb
    zlibDeflateOptions: {
      level: 6                  // balance speed vs compression ratio
    },
  },
});
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdn.jsdelivr.net"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:", "blob:", "https://*.tile.openstreetmap.org", "https://*.basemaps.cartocdn.com", "https://*.ssl.fastly.net"],
      connectSrc: ["'self'", "ws:", "wss:", "https://*.tile.openstreetmap.org", "https://*.basemaps.cartocdn.com", "https://*.ssl.fastly.net"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdn.jsdelivr.net"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN || "http://localhost:5173",
  credentials: true
}));

// app.use(cors(corsOptions));
// Rate limiting
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
app.use('/api/auth', userRoute);
app.use('/api/bus', busRoutes);
app.use('/api/tracking', trackingRoutes);

// PWA Routes
app.get('/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 24 hours
  res.sendFile(path.join(__dirname, '../client/dist/manifest.json'));
});

app.get('/sw.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Cache-Control', 'public, max-age=0'); // No cache for service worker
  res.sendFile(path.join(__dirname, '../client/dist/sw.js'));
});

app.get('/offline.html', (req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, '../client/dist/offline.html'));
});

// Serve PWA icons
app.get('/icons/:filename', (req, res) => {
  const filename = req.params.filename;
  const iconPath = path.join(__dirname, '../client/dist/icons', filename);
  
  // Check if file exists
  if (fs.existsSync(iconPath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
    res.sendFile(iconPath);
  } else {
    // Fallback to buslogo.png if icon doesn't exist
    const fallbackPath = path.join(__dirname, '../client/dist/buslogo.png');
    if (fs.existsSync(fallbackPath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      res.sendFile(fallbackPath);
    } else {
      res.status(404).json({ error: 'Icon not found' });
    }
  }
});

// Serve Leaflet icons
app.get('/leaflet-icons/:filename', (req, res) => {
  const filename = req.params.filename;
  const iconPath = path.join(__dirname, '../client/dist/leaflet-icons', filename);
  
  // Check if file exists
  if (fs.existsSync(iconPath)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
    res.sendFile(iconPath);
  } else {
    res.status(404).json({ error: 'Leaflet icon not found' });
  }
});

// Serve static files from React build
app.use(express.static(path.join(__dirname, '../client/dist'), {
  maxAge: '1d', // Cache static assets for 1 day
  etag: true,
  lastModified: true
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    pwa: {
      manifest: '/manifest.json',
      serviceWorker: '/sw.js',
      offline: '/offline.html'
    }
  });
});

// Fallback route for SPA - serve index.html for all non-API routes
app.use((req, res, next) => {
  // Don't serve index.html for API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  
  // Serve index.html for all other routes (SPA routing)
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// Socket.io connection handling
socketHandler(io);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.stack);
  res.status(500).json({
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal Server Error'
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5005;
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    console.error('Please check your MongoDB credentials in the .env file');
    process.exit(1);
  });

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`🌍 CORS enabled for: "http://localhost:5173"}`);
  console.log(`📡 Socket.io server ready for real-time communication`);
});
