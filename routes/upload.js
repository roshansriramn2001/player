const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, '..', process.env.DB_PATH || 'database/plex.db');
const UPLOADS_PATH = path.join(__dirname, '..', process.env.UPLOADS_PATH || 'uploads');
const MEDIA_PATH = path.join(__dirname, '..', process.env.MEDIA_PATH || 'media');
const THUMBNAILS_PATH = path.join(__dirname, '..', process.env.THUMBNAILS_PATH || 'thumbnails');

// Configure multer for video uploads
const videoStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (!fs.existsSync(UPLOADS_PATH)) fs.mkdirSync(UPLOADS_PATH, { recursive: true });
        cb(null, UPLOADS_PATH);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const videoUpload = multer({
    storage: videoStorage,
    fileFilter: (req, file, cb) => {
        const allowed = ['.mp4', '.mkv', '.avi', '.mov', '.webm'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Allowed: ' + allowed.join(', ')));
        }
    },
    limits: { fileSize: 10 * 1024 * 1024 * 1024 } // 10GB limit
});

// Configure multer for thumbnail uploads
const thumbStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (!fs.existsSync(THUMBNAILS_PATH)) fs.mkdirSync(THUMBNAILS_PATH, { recursive: true });
        cb(null, THUMBNAILS_PATH);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'thumb_' + uniqueSuffix + path.extname(file.originalname));
    }
});

const thumbUpload = multer({
    storage: thumbStorage,
    fileFilter: (req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.svg'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid image type. Allowed: ' + allowed.join(', ')));
        }
    }
});

function getDb() {
    const db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    return db;
}

// ── POST /api/upload/video ──
router.post('/upload/video', videoUpload.single('video'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, error: 'No video file provided' });
    }

    const db = getDb();
    try {
        const { title, description, category, year, rating, genres, is_premium } = req.body;
        const videoId = Date.now().toString(36);
        const outputDir = path.join(MEDIA_PATH, videoId);

        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        // Create DB entry with processing status
        const result = db.prepare(`
            INSERT INTO videos (title, description, category, duration, year, rating, genres, is_premium, manifest_path, status)
            VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, 'processing')
        `).run(
            title || req.file.originalname,
            description || '',
            category || 'Uncategorized',
            year || '',
            rating || '',
            genres || '',
            is_premium || 0,
            `/media/${videoId}/master.m3u8`
        );

        // FFmpeg transcoding (async - runs in background)
        const inputPath = req.file.path;
        try {
            const ffmpeg = require('fluent-ffmpeg');
            
            // Create quality variants
            const qualities = [
                { name: '360p', width: 640, height: 360, bitrate: '800k' },
                { name: '720p', width: 1280, height: 720, bitrate: '2500k' },
                { name: '1080p', width: 1920, height: 1080, bitrate: '5000k' },
            ];

            let completed = 0;
            const manifests = [];

            for (const q of qualities) {
                const qDir = path.join(outputDir, q.name);
                if (!fs.existsSync(qDir)) fs.mkdirSync(qDir, { recursive: true });

                await new Promise((resolve, reject) => {
                    ffmpeg(inputPath)
                        .outputOptions([
                            `-vf scale=${q.width}:${q.height}`,
                            '-c:v libx264',
                            '-preset fast',
                            `-b:v ${q.bitrate}`,
                            '-c:a aac',
                            '-b:a 128k',
                            '-hls_time 6',
                            '-hls_list_size 0',
                            '-hls_segment_filename', path.join(qDir, 'segment_%03d.ts'),
                            '-f hls'
                        ])
                        .output(path.join(qDir, 'index.m3u8'))
                        .on('end', () => {
                            manifests.push({ name: q.name, bandwidth: parseInt(q.bitrate) * 1000, resolution: `${q.width}x${q.height}` });
                            completed++;
                            resolve();
                        })
                        .on('error', reject)
                        .run();
                });
            }

            // Create master playlist
            let masterPlaylist = '#EXTM3U\n#EXT-X-VERSION:3\n';
            manifests.forEach(m => {
                masterPlaylist += `#EXT-X-STREAM-INF:BANDWIDTH=${m.bandwidth},RESOLUTION=${m.resolution},NAME="${m.name}"\n`;
                masterPlaylist += `${m.name}/index.m3u8\n`;
            });
            fs.writeFileSync(path.join(outputDir, 'master.m3u8'), masterPlaylist);

            // Update status to ready
            db.prepare('UPDATE videos SET status = ? WHERE id = ?').run('ready', result.lastInsertRowid);

            // Cleanup uploaded file
            fs.unlinkSync(inputPath);

        } catch (ffmpegErr) {
            console.error('[Transcode Error]', ffmpegErr);
            db.prepare('UPDATE videos SET status = ? WHERE id = ?').run('error', result.lastInsertRowid);
        }

        res.json({
            success: true,
            data: {
                id: result.lastInsertRowid,
                message: 'Video uploaded and transcoding started',
                status: 'processing'
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── POST /api/upload/thumbnail ──
router.post('/upload/thumbnail', thumbUpload.single('thumbnail'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, error: 'No thumbnail file provided' });
    }

    const db = getDb();
    try {
        const thumbnailPath = `/thumbnails/${req.file.filename}`;

        if (req.body.video_id) {
            db.prepare('UPDATE videos SET thumbnail = ? WHERE id = ?').run(thumbnailPath, req.body.video_id);
        }

        res.json({
            success: true,
            data: { path: thumbnailPath }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

module.exports = router;
