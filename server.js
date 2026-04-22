require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const apiRoutes = require('./routes/api');
const uploadRoutes = require('./routes/upload');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

// ── Middleware ──
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static Files ──
app.use(express.static(path.join(__dirname, 'public')));

// Serve HLS media with correct MIME types
app.use('/media', express.static(path.join(__dirname, process.env.MEDIA_PATH || 'media'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.m3u8')) {
            res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
        } else if (filePath.endsWith('.ts')) {
            res.setHeader('Content-Type', 'video/mp2t');
        }
        res.setHeader('Access-Control-Allow-Origin', '*');
    }
}));

// Serve thumbnails
app.use('/thumbnails', express.static(path.join(__dirname, process.env.THUMBNAILS_PATH || 'thumbnails')));

// ── API Routes ──
app.use('/api', apiRoutes);
app.use('/api', uploadRoutes);

// ── SPA Fallback ──
app.get('/watch', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'watch.html'));
});

// ── Ensure directories exist ──
const dirs = ['database', 'media', 'thumbnails', 'uploads'];
dirs.forEach(dir => {
    const dirPath = path.join(__dirname, dir);
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
});

// ── Start Server ──
app.listen(PORT, HOST, () => {
    const os = require('os');
    const interfaces = os.networkInterfaces();
    let lanIP = 'unknown';
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                lanIP = iface.address;
                break;
            }
        }
    }
    console.log('');
    console.log('  ╔══════════════════════════════════════════╗');
    console.log('  ║        PLEX Streaming Platform           ║');
    console.log('  ╠══════════════════════════════════════════╣');
    console.log(`  ║  Local:   http://localhost:${PORT}          ║`);
    console.log(`  ║  Network: http://${lanIP}:${PORT}    ║`);
    console.log('  ╚══════════════════════════════════════════╝');
    console.log('');
});
