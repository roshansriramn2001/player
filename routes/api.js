const express = require('express');
const router = express.Router();
const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, '..', process.env.DB_PATH || 'database/plex.db');

function getDb() {
    const db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    return db;
}

// ── GET /api/videos ──
// Query params: category, premium, search, sort
router.get('/videos', (req, res) => {
    const db = getDb();
    try {
        let query = 'SELECT * FROM videos WHERE 1=1';
        const params = [];

        if (req.query.category) {
            query += ' AND category = ?';
            params.push(req.query.category);
        }

        if (req.query.premium !== undefined) {
            query += ' AND is_premium = ?';
            params.push(req.query.premium === 'true' ? 1 : 0);
        }

        if (req.query.search) {
            query += ' AND title LIKE ?';
            params.push(`%${req.query.search}%`);
        }

        // Sort
        const sortMap = {
            'title_asc': 'title ASC',
            'title_desc': 'title DESC',
            'newest': 'created_at DESC',
            'oldest': 'created_at ASC',
            'duration_asc': 'duration_seconds ASC',
            'duration_desc': 'duration_seconds DESC',
            'rating': 'rating DESC',
        };
        const sort = sortMap[req.query.sort] || 'created_at DESC';
        query += ` ORDER BY ${sort}`;

        const videos = db.prepare(query).all(...params);
        res.json({ success: true, data: videos });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── GET /api/videos/:id ──
router.get('/videos/:id', (req, res) => {
    const db = getDb();
    try {
        const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(req.params.id);
        if (!video) {
            return res.status(404).json({ success: false, error: 'Video not found' });
        }

        // Get audio tracks
        video.audioTracks = db.prepare('SELECT * FROM audio_tracks WHERE video_id = ?').all(req.params.id);

        // Get episodes
        video.episodes = db.prepare('SELECT * FROM episodes WHERE video_id = ? ORDER BY season, episode_number').all(req.params.id);

        // Get related videos (same category, excluding current)
        video.related = db.prepare('SELECT * FROM videos WHERE category = ? AND id != ? LIMIT 10').all(video.category, video.id);

        res.json({ success: true, data: video });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── PUT /api/videos/:id ──
router.put('/videos/:id', (req, res) => {
    const db = getDb();
    try {
        const fields = ['title', 'description', 'category', 'thumbnail', 'duration', 'duration_seconds', 'year', 'rating', 'genres', 'is_premium', 'manifest_path', 'status'];
        const updates = [];
        const values = [];

        fields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates.push(`${field} = ?`);
                values.push(req.body[field]);
            }
        });

        if (updates.length === 0) {
            return res.status(400).json({ success: false, error: 'No fields to update' });
        }

        updates.push('updated_at = CURRENT_TIMESTAMP');
        values.push(req.params.id);

        db.prepare(`UPDATE videos SET ${updates.join(', ')} WHERE id = ?`).run(...values);

        const updated = db.prepare('SELECT * FROM videos WHERE id = ?').get(req.params.id);
        res.json({ success: true, data: updated });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── DELETE /api/videos/:id ──
router.delete('/videos/:id', (req, res) => {
    const db = getDb();
    try {
        const result = db.prepare('DELETE FROM videos WHERE id = ?').run(req.params.id);
        if (result.changes === 0) {
            return res.status(404).json({ success: false, error: 'Video not found' });
        }
        res.json({ success: true, message: 'Video deleted' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── GET /api/categories ──
router.get('/categories', (req, res) => {
    const db = getDb();
    try {
        const categories = db.prepare('SELECT DISTINCT category FROM videos ORDER BY category').all();
        res.json({ success: true, data: categories.map(c => c.category) });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── GET /api/servers ──
router.get('/servers', (req, res) => {
    const db = getDb();
    try {
        const servers = db.prepare('SELECT * FROM servers WHERE is_active = 1').all();
        res.json({ success: true, data: servers });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

// ── POST /api/videos ── (Add new video entry)
router.post('/videos', (req, res) => {
    const db = getDb();
    try {
        const { title, description, category, thumbnail, duration, duration_seconds, year, rating, genres, is_premium } = req.body;
        if (!title) {
            return res.status(400).json({ success: false, error: 'Title is required' });
        }

        const result = db.prepare(`
            INSERT INTO videos (title, description, category, thumbnail, duration, duration_seconds, year, rating, genres, is_premium, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
        `).run(title, description || '', category || 'Uncategorized', thumbnail || '', duration || '', duration_seconds || 0, year || '', rating || '', genres || '', is_premium || 0);

        const video = db.prepare('SELECT * FROM videos WHERE id = ?').get(result.lastInsertRowid);
        res.status(201).json({ success: true, data: video });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    } finally {
        db.close();
    }
});

module.exports = router;
