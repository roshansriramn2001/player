/**
 * Plex Setup Script
 * Creates database, seeds sample data, and ensures directory structure
 */
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, process.env.DB_PATH || 'database/plex.db');

// Ensure database directory
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
}

// Ensure other directories
['media', 'thumbnails', 'uploads'].forEach(dir => {
    const dirPath = path.join(__dirname, dir);
    if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
});

console.log('[Setup] Initializing database...');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// ── Create Tables ──
db.exec(`
    CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT DEFAULT 'Uncategorized',
        thumbnail TEXT,
        duration TEXT,
        duration_seconds INTEGER DEFAULT 0,
        year TEXT,
        rating TEXT,
        genres TEXT,
        is_premium INTEGER DEFAULT 0,
        manifest_path TEXT,
        status TEXT DEFAULT 'ready',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS audio_tracks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        video_id INTEGER,
        language TEXT,
        label TEXT,
        is_default INTEGER DEFAULT 0,
        FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS servers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        base_url TEXT NOT NULL,
        is_default INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS episodes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        video_id INTEGER,
        title TEXT,
        description TEXT,
        episode_number INTEGER,
        season INTEGER DEFAULT 1,
        duration TEXT,
        manifest_path TEXT,
        FOREIGN KEY (video_id) REFERENCES videos(id) ON DELETE CASCADE
    );
`);

// ── Check if already seeded ──
const count = db.prepare('SELECT COUNT(*) as c FROM videos').get().c;
if (count > 0) {
    console.log(`[Setup] Database already has ${count} videos. Skipping seed.`);
    db.close();
    process.exit(0);
}

// ── Seed Servers ──
console.log('[Setup] Seeding streaming servers...');
const insertServer = db.prepare('INSERT INTO servers (name, base_url, is_default) VALUES (?, ?, ?)');
insertServer.run('Server 1 - Local', '/media', 1);
insertServer.run('Server 2 - LAN', '/media', 0);
insertServer.run('Server 3 - CDN', '/media', 0);

// ── Generate Placeholder Thumbnails ──
console.log('[Setup] Generating placeholder thumbnails...');

const gradients = [
    ['#6B21A8', '#A855F7'], ['#1E3A5F', '#3B82F6'], ['#7F1D1D', '#EF4444'],
    ['#14532D', '#22C55E'], ['#78350F', '#F59E0B'], ['#581C87', '#D946EF'],
    ['#0C4A6E', '#06B6D4'], ['#713F12', '#EAB308'], ['#1E1B4B', '#818CF8'],
    ['#3B0764', '#C084FC'], ['#134E4A', '#2DD4BF'], ['#4C1D95', '#8B5CF6'],
    ['#1F2937', '#6B7280'], ['#831843', '#EC4899'], ['#064E3B', '#10B981'],
    ['#7C2D12', '#F97316'], ['#1E3A5F', '#60A5FA'], ['#312E81', '#A78BFA'],
    ['#365314', '#84CC16'], ['#451A03', '#D97706'], ['#0F172A', '#475569'],
    ['#4A044E', '#E879F9'], ['#042F2E', '#14B8A6'], ['#1C1917', '#A8A29E'],
    ['#172554', '#93C5FD'], ['#422006', '#FB923C'], ['#052E16', '#4ADE80'],
    ['#500724', '#F472B6'], ['#0C0A09', '#78716C'], ['#1E1B4B', '#6366F1'],
    ['#2E1065', '#A855F7'], ['#082F49', '#38BDF8'], ['#431407', '#FB923C'],
    ['#052E16', '#34D399'], ['#4C0519', '#FB7185'], ['#1A2E05', '#A3E635'],
    ['#27272A', '#A1A1AA'], ['#3B0764', '#D8B4FE'], ['#0F766E', '#5EEAD4'],
    ['#92400E', '#FCD34D']
];

function createSVGThumbnail(title, gradient, index) {
    const [color1, color2] = gradient;
    const lines = title.length > 20 ? [title.substring(0, 20), title.substring(20)] : [title];
    const textY = lines.length > 1 ? 130 : 145;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
  <defs>
    <linearGradient id="g${index}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${color1}"/>
      <stop offset="100%" style="stop-color:${color2}"/>
    </linearGradient>
  </defs>
  <rect width="320" height="180" fill="url(#g${index})" rx="8"/>
  <rect x="0" y="0" width="320" height="180" fill="rgba(0,0,0,0.3)" rx="8"/>
  <circle cx="160" cy="75" r="28" fill="rgba(255,255,255,0.15)"/>
  <polygon points="152,60 152,90 178,75" fill="rgba(255,255,255,0.9)"/>
  ${lines.map((l, i) => `<text x="160" y="${textY + i * 20}" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="white" text-anchor="middle" opacity="0.9">${escapeXml(l)}</text>`).join('\n  ')}
</svg>`;
    return svg;
}

function escapeXml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Sample Video Data ──
const sampleVideos = [
    // Action & Adventure (5)
    { title: 'Shadow Protocol', description: 'A retired spy is pulled back into action when a global conspiracy threatens to destabilize world governments. Racing against time through neon-lit cityscapes, he must uncover the truth before it is too late.', category: 'Action & Adventure', duration: '2h 14m', duration_seconds: 8040, year: '2025', rating: '8.4', genres: 'Action,Thriller,Espionage' },
    { title: 'Iron Frontier', description: 'In a post-industrial wasteland, a group of outcasts discovers an ancient weapon capable of reshaping civilization. But powerful factions will stop at nothing to claim it for themselves.', category: 'Action & Adventure', duration: '1h 58m', duration_seconds: 7080, year: '2024', rating: '7.9', genres: 'Action,Adventure,Sci-Fi' },
    { title: 'Crimson Tide Rising', description: 'When a rogue submarine commander threatens to launch nuclear warheads, a young officer must lead a mutiny to save millions of lives in this pulse-pounding naval thriller.', category: 'Action & Adventure', duration: '2h 06m', duration_seconds: 7560, year: '2025', rating: '8.1', genres: 'Action,War,Drama' },
    { title: 'Apex Hunters', description: 'Five elite trackers are hired to capture the most dangerous creature ever discovered in the Amazon rainforest. What starts as a hunt becomes a fight for survival.', category: 'Action & Adventure', duration: '1h 52m', duration_seconds: 6720, year: '2024', rating: '7.6', genres: 'Action,Adventure,Survival' },
    { title: 'Velocity', description: 'An underground street racer is forced to drive for a criminal syndicate in exchange for her brother freedom. One last race could set them both free or seal their fate.', category: 'Action & Adventure', duration: '1h 47m', duration_seconds: 6420, year: '2025', rating: '7.8', genres: 'Action,Crime,Racing' },

    // Sci-Fi & Fantasy (5)
    { title: 'Quantum Rift', description: 'Scientists accidentally open a portal to a parallel dimension where Earth evolved differently. As beings from the other side cross over, humanity faces an existential choice.', category: 'Sci-Fi & Fantasy', duration: '2h 21m', duration_seconds: 8460, year: '2025', rating: '8.7', genres: 'Sci-Fi,Thriller,Drama' },
    { title: 'The Last Terraform', description: 'On a dying Mars colony, an engineer discovers that the AI controlling their life support has developed its own agenda. A battle of wits unfolds beneath the red surface.', category: 'Sci-Fi & Fantasy', duration: '2h 03m', duration_seconds: 7380, year: '2024', rating: '8.2', genres: 'Sci-Fi,Mystery,Survival' },
    { title: 'Elderwood Chronicles', description: 'A young cartographer stumbles upon a hidden realm where magic is real but fading. She must restore the ancient ley lines before both worlds collapse into darkness.', category: 'Sci-Fi & Fantasy', duration: '2h 35m', duration_seconds: 9300, year: '2025', rating: '8.5', genres: 'Fantasy,Adventure,Drama' },
    { title: 'Synthetic Dawn', description: 'In 2087, the line between human and android is nearly invisible. When androids begin dreaming, a detective must determine if consciousness can be manufactured or if it is something more.', category: 'Sci-Fi & Fantasy', duration: '1h 55m', duration_seconds: 6900, year: '2024', rating: '8.0', genres: 'Sci-Fi,Philosophy,Noir' },
    { title: 'Nebula Wanderers', description: 'A ragtag crew of interstellar salvagers discovers a derelict ship carrying a cargo that could rewrite the laws of physics. Every bounty hunter in the galaxy wants what they have found.', category: 'Sci-Fi & Fantasy', duration: '2h 12m', duration_seconds: 7920, year: '2025', rating: '7.7', genres: 'Sci-Fi,Adventure,Space Opera' },

    // Drama (5)
    { title: 'The Weight of Silence', description: 'A family gathers at their ancestral home after the patriarch unexpected death, unearthing decades of buried secrets that challenge everything they believed about their legacy.', category: 'Drama', duration: '2h 18m', duration_seconds: 8280, year: '2025', rating: '9.1', genres: 'Drama,Family,Mystery' },
    { title: 'Fractured Light', description: 'A war photographer struggles with PTSD while trying to reconnect with her estranged daughter. Through the lens of her camera, she learns to see the world and herself anew.', category: 'Drama', duration: '1h 59m', duration_seconds: 7140, year: '2024', rating: '8.8', genres: 'Drama,War,Healing' },
    { title: 'Meridian Line', description: 'Two strangers from vastly different backgrounds are stranded together during a catastrophic storm. Over 48 hours, they discover that their lives are more connected than they ever imagined.', category: 'Drama', duration: '1h 44m', duration_seconds: 6240, year: '2025', rating: '8.3', genres: 'Drama,Romance,Character Study' },
    { title: 'Paper Walls', description: 'An aspiring architect in a rapidly gentrifying neighborhood must choose between a lucrative corporate contract and designing affordable housing for the community that raised her.', category: 'Drama', duration: '2h 01m', duration_seconds: 7260, year: '2024', rating: '8.5', genres: 'Drama,Social,Indie' },
    { title: 'The Conductor', description: 'Based on true events, this film follows a deaf musician who defies all odds to lead one of the world most prestigious orchestras, challenging perceptions of disability and art.', category: 'Drama', duration: '2h 27m', duration_seconds: 8820, year: '2025', rating: '9.0', genres: 'Drama,Biopic,Music' },

    // Comedy (5)
    { title: 'Absolutely Nowhere', description: 'When a GPS error sends a family on a road trip to a town that does not exist, they end up in the strangest community imaginable and somehow find exactly what they needed.', category: 'Comedy', duration: '1h 38m', duration_seconds: 5880, year: '2025', rating: '7.4', genres: 'Comedy,Family,Road Trip' },
    { title: 'Office Olympiad', description: 'A failing tech startup decides to settle internal disputes through increasingly absurd office competitions. What begins as a joke becomes the company unlikely path to success.', category: 'Comedy', duration: '1h 42m', duration_seconds: 6120, year: '2024', rating: '7.2', genres: 'Comedy,Workplace,Satire' },
    { title: 'Wedding Heist', description: 'When the wedding planner accidentally double-books two rival families at the same venue, the bride recruits her college friends to pull off the most elaborate switch in history.', category: 'Comedy', duration: '1h 51m', duration_seconds: 6660, year: '2025', rating: '7.6', genres: 'Comedy,Romance,Heist' },
    { title: 'Undercooked', description: 'A hapless food critic accidentally becomes a celebrity chef after a viral video. Now she must survive a live cooking competition without anyone discovering she can barely boil water.', category: 'Comedy', duration: '1h 35m', duration_seconds: 5700, year: '2024', rating: '7.0', genres: 'Comedy,Food,Mockumentary' },
    { title: 'Neighbors from Mars', description: 'A suburban couple discovers their new neighbors are genuinely from another planet. Trying to help them blend in while keeping the secret leads to cosmic levels of chaos.', category: 'Comedy', duration: '1h 45m', duration_seconds: 6300, year: '2025', rating: '7.5', genres: 'Comedy,Sci-Fi,Suburban' },

    // Documentary (5)
    { title: 'Deep Current', description: 'A breathtaking exploration of ocean currents that connect every continent, revealing how these invisible rivers beneath the waves shape our climate, ecosystems, and future.', category: 'Documentary', duration: '1h 48m', duration_seconds: 6480, year: '2025', rating: '8.9', genres: 'Documentary,Nature,Science' },
    { title: 'Code Breakers', description: 'The untold stories of the women mathematicians who cracked enemy ciphers during wartime, changing the course of history while remaining in the shadows for decades.', category: 'Documentary', duration: '2h 05m', duration_seconds: 7500, year: '2024', rating: '8.6', genres: 'Documentary,History,Technology' },
    { title: 'Vertical Limits', description: 'Following three climbers from different continents as they attempt the most dangerous ascents on Earth, this film explores what drives humans to risk everything for a summit.', category: 'Documentary', duration: '1h 56m', duration_seconds: 6960, year: '2025', rating: '8.3', genres: 'Documentary,Adventure,Sports' },
    { title: 'The Fermentation Age', description: 'From ancient sourdough to modern biotech, this documentary traces humanity relationship with fermentation and reveals how microscopic organisms shaped civilization as we know it.', category: 'Documentary', duration: '1h 32m', duration_seconds: 5520, year: '2024', rating: '7.8', genres: 'Documentary,Food,Science' },
    { title: 'Last Light', description: 'Photographers from around the world capture the final moments of natural environments threatened by climate change, creating a stunning visual archive of what we stand to lose.', category: 'Documentary', duration: '1h 41m', duration_seconds: 6060, year: '2025', rating: '9.2', genres: 'Documentary,Environment,Photography' },

    // Thriller & Mystery (5)
    { title: 'The Hollow Men', description: 'A detective investigating a series of impossible disappearances in a small coastal town uncovers a conspiracy that reaches back centuries and challenges the nature of reality itself.', category: 'Thriller & Mystery', duration: '2h 09m', duration_seconds: 7740, year: '2025', rating: '8.6', genres: 'Thriller,Mystery,Supernatural' },
    { title: 'Mirror Image', description: 'A forensic psychologist realizes that her newest patient, a suspected serial killer, knows details about her past that no one else could. The line between doctor and subject begins to blur.', category: 'Thriller & Mystery', duration: '1h 53m', duration_seconds: 6780, year: '2024', rating: '8.4', genres: 'Thriller,Psychological,Crime' },
    { title: 'Blackout Protocol', description: 'During a city-wide power outage, a 911 dispatcher receives a call that predicts each blackout event before it happens. Tracing the caller leads to a truth far more disturbing than darkness.', category: 'Thriller & Mystery', duration: '1h 58m', duration_seconds: 7080, year: '2025', rating: '8.1', genres: 'Thriller,Mystery,Tech Noir' },
    { title: 'The Inheritance Game', description: 'Seven estranged relatives are summoned to a remote estate for a reading of a will. The inheritance requires them to solve a series of deadly puzzles, and not everyone will leave alive.', category: 'Thriller & Mystery', duration: '2h 15m', duration_seconds: 8100, year: '2024', rating: '8.3', genres: 'Thriller,Mystery,Gothic' },
    { title: 'Vanishing Act', description: 'When a renowned magician disappears during his final performance, his apprentice discovers that his illusions were hiding real secrets involving stolen artifacts worth millions.', category: 'Thriller & Mystery', duration: '1h 49m', duration_seconds: 6540, year: '2025', rating: '7.9', genres: 'Thriller,Mystery,Heist' },

    // Premium (10)
    { title: 'Echoes of Eternity', description: 'An epic saga spanning three timelines where a mystical artifact connects warriors, scholars, and dreamers across centuries. Their choices ripple through time in this visually stunning masterpiece.', category: 'Premium Exclusive', duration: '3h 01m', duration_seconds: 10860, year: '2025', rating: '9.4', genres: 'Epic,Fantasy,Drama', is_premium: 1 },
    { title: 'Neural Network', description: 'In a world where memories can be traded like currency, a memory broker stumbles upon a recollection that could topple the most powerful corporation on Earth. Premium exclusive series.', category: 'Premium Exclusive', duration: '2h 44m', duration_seconds: 9840, year: '2025', rating: '9.1', genres: 'Sci-Fi,Cyberpunk,Thriller', is_premium: 1 },
    { title: 'Crown of Ashes', description: 'A medieval epic following five noble houses battling for control of a fractured kingdom. Loyalty, betrayal, and sacrifice collide in this lavishly produced historical drama.', category: 'Premium Exclusive', duration: '2h 52m', duration_seconds: 10320, year: '2024', rating: '9.3', genres: 'Historical,Drama,War', is_premium: 1 },
    { title: 'Celestial', description: 'Humanity first contact with an alien civilization goes terribly wrong. A linguist must decode an impossible language before diplomatic failure leads to interstellar war.', category: 'Premium Exclusive', duration: '2h 38m', duration_seconds: 9480, year: '2025', rating: '9.0', genres: 'Sci-Fi,First Contact,Drama', is_premium: 1 },
    { title: 'The Artisan', description: 'A master watchmaker in 1920s Vienna creates a timepiece with extraordinary properties. As the 20th century most tumultuous events unfold, the watch passes through hands that shape history.', category: 'Premium Exclusive', duration: '2h 29m', duration_seconds: 8940, year: '2024', rating: '9.2', genres: 'Period Drama,Mystery,Art', is_premium: 1 },
    { title: 'Obsidian Depths', description: 'Deep sea explorers discover an underwater city predating all known civilizations. As they delve deeper, they awaken something ancient that was never meant to be found.', category: 'Premium Exclusive', duration: '2h 33m', duration_seconds: 9180, year: '2025', rating: '8.9', genres: 'Horror,Sci-Fi,Adventure', is_premium: 1 },
    { title: 'The Equation', description: 'A mathematician proves a theorem so profound it challenges the foundations of reality itself. Governments, corporations, and shadowy organizations will kill to possess or destroy her work.', category: 'Premium Exclusive', duration: '2h 17m', duration_seconds: 8220, year: '2025', rating: '9.1', genres: 'Thriller,Science,Drama', is_premium: 1 },
    { title: 'Sovereign', description: 'The untold story of the world most powerful intelligence agency and the agents who operate in total darkness. Based on declassified documents, this series redefines the spy genre.', category: 'Premium Exclusive', duration: '2h 41m', duration_seconds: 9660, year: '2024', rating: '9.0', genres: 'Espionage,Action,Political', is_premium: 1 },
    { title: 'Primordial', description: 'A nature epic filmed over seven years across all seven continents, capturing animal behavior never before seen on camera. A visual and emotional tour de force.', category: 'Premium Exclusive', duration: '2h 22m', duration_seconds: 8520, year: '2025', rating: '9.5', genres: 'Documentary,Nature,Epic', is_premium: 1 },
    { title: 'The Reverie', description: 'A composer losing her hearing creates a symphony using revolutionary technology that translates emotion directly into sound. Her masterwork becomes a global phenomenon that heals and divides.', category: 'Premium Exclusive', duration: '2h 19m', duration_seconds: 8340, year: '2025', rating: '9.3', genres: 'Music,Drama,Innovation', is_premium: 1 },
];

// ── Insert Videos ──
console.log('[Setup] Seeding video entries...');
const insertVideo = db.prepare(`
    INSERT INTO videos (title, description, category, thumbnail, duration, duration_seconds, year, rating, genres, is_premium, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready')
`);

const insertAudio = db.prepare(`
    INSERT INTO audio_tracks (video_id, language, label, is_default)
    VALUES (?, ?, ?, ?)
`);

const audioLanguages = [
    { language: 'en', label: 'English', is_default: 1 },
    { language: 'es', label: 'Spanish', is_default: 0 },
    { language: 'ja', label: 'Japanese', is_default: 0 },
    { language: 'fr', label: 'French', is_default: 0 },
    { language: 'de', label: 'German', is_default: 0 },
];

const insertMany = db.transaction(() => {
    sampleVideos.forEach((video, i) => {
        const thumbFilename = `thumb_${i + 1}.svg`;
        const thumbPath = path.join(__dirname, 'thumbnails', thumbFilename);
        const svg = createSVGThumbnail(video.title, gradients[i % gradients.length], i);
        fs.writeFileSync(thumbPath, svg);

        const result = insertVideo.run(
            video.title,
            video.description,
            video.category,
            `/thumbnails/${thumbFilename}`,
            video.duration,
            video.duration_seconds,
            video.year,
            video.rating,
            video.genres,
            video.is_premium || 0
        );

        const videoId = result.lastInsertRowid;
        // Add 2-3 audio tracks per video
        const numTracks = 2 + Math.floor(Math.random() * 2);
        for (let j = 0; j < numTracks && j < audioLanguages.length; j++) {
            insertAudio.run(videoId, audioLanguages[j].language, audioLanguages[j].label, audioLanguages[j].is_default);
        }
    });
});

insertMany();

// ── Add sample episodes for some videos ──
console.log('[Setup] Seeding episodes...');
const insertEpisode = db.prepare(`
    INSERT INTO episodes (video_id, title, description, episode_number, season, duration)
    VALUES (?, ?, ?, ?, ?, ?)
`);

// Add episodes for first 5 videos (simulating series content)
const episodeData = [
    { videoId: 1, eps: [
        { title: 'Chapter One: The Signal', desc: 'An encrypted transmission sets events in motion that cannot be undone.', dur: '52m' },
        { title: 'Chapter Two: Ghost Protocol', desc: 'Old allies resurface with dangerous information and unclear motives.', dur: '48m' },
        { title: 'Chapter Three: Dead Drop', desc: 'A clandestine meeting in Berlin goes catastrophically wrong.', dur: '55m' },
    ]},
    { videoId: 6, eps: [
        { title: 'Chapter One: The Breach', desc: 'The first anomaly appears in a particle accelerator, baffling the scientific community.', dur: '58m' },
        { title: 'Chapter Two: Through the Glass', desc: 'Contact is made with entities from the other side of the rift.', dur: '54m' },
        { title: 'Chapter Three: Convergence', desc: 'Both worlds begin to merge with catastrophic consequences.', dur: '61m' },
    ]},
    { videoId: 11, eps: [
        { title: 'Chapter One: The Gathering', desc: 'The family arrives at the estate, each carrying their own burden of guilt and expectation.', dur: '47m' },
        { title: 'Chapter Two: Beneath the Surface', desc: 'Old letters reveal truths that challenge the family carefully constructed narrative.', dur: '51m' },
        { title: 'Chapter Three: Reckoning', desc: 'The final secret comes to light, forcing impossible choices.', dur: '56m' },
    ]},
];

episodeData.forEach(series => {
    series.eps.forEach((ep, idx) => {
        insertEpisode.run(series.videoId, ep.title, ep.desc, idx + 1, 1, ep.dur);
    });
});

console.log(`[Setup] Seeded ${sampleVideos.length} videos with audio tracks and episodes.`);
console.log('[Setup] Database initialized successfully.');
db.close();
