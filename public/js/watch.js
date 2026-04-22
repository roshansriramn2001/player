/**
 * ═══════════════════════════════════════════
 * PLEX - Watch Page Logic
 * ═══════════════════════════════════════════
 */

(function () {
    'use strict';

    let player = null;
    let videoData = null;
    let servers = [];
    let isPremiumUser = localStorage.getItem('plex_premium') === 'true';

    async function init() {
        const params = new URLSearchParams(window.location.search);
        const videoId = params.get('id');

        if (!videoId) {
            window.location.href = '/';
            return;
        }

        try {
            // Fetch video data and servers in parallel
            const [videoRes, serversRes] = await Promise.all([
                fetch(`/api/videos/${videoId}`),
                fetch('/api/servers')
            ]);

            const videoJson = await videoRes.json();
            const serversJson = await serversRes.json();

            if (!videoJson.success || !videoJson.data) {
                window.location.href = '/';
                return;
            }

            videoData = videoJson.data;
            servers = serversJson.success ? serversJson.data : [];

            // Premium gate check
            if (videoData.is_premium && !isPremiumUser) {
                showPremiumGate();
                return;
            }

            document.title = `${videoData.title} - Plex`;

            renderVideoInfo();
            initPlayer();
            renderEpisodes();
            renderRelated();

        } catch (err) {
            console.error('[Watch] Failed to load:', err);
        }
    }

    // Public HLS demo streams for sample playback
    const DEMO_STREAMS = [
        'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',                                                              // Big Buck Bunny
        'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8',                                                 // Sintel
        'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',             // Tears of Steel
        'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_adv_example_hevc/master.m3u8',                 // Apple HEVC Reference
        'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8',               // Apple TS Reference
    ];

    function initPlayer() {
        const container = document.getElementById('player-container');

        // Use actual manifest if available, otherwise rotate through demo streams by video ID
        const src = videoData.manifest_path || DEMO_STREAMS[(videoData.id - 1) % DEMO_STREAMS.length];

        player = new PlexPlayer(container, {
            src: src,
            title: videoData.title,
            servers: servers,
            audioTracks: videoData.audioTracks || [],
            autoplay: false,
            onBack: () => {
                window.location.href = '/';
            }
        });
    }

    function renderVideoInfo() {
        const title = document.getElementById('watch-title');
        const meta = document.getElementById('watch-meta');
        const tags = document.getElementById('watch-tags');
        const desc = document.getElementById('watch-description');

        title.textContent = videoData.title;

        let metaHTML = '';
        if (videoData.is_premium) {
            metaHTML += `
                <span class="watch-info__meta-badge watch-info__meta-badge--premium">
                    <svg viewBox="0 0 24 24" width="12" height="12"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" fill="currentColor"/></svg>
                    PREMIUM
                </span>
            `;
        }
        metaHTML += `
            <span class="watch-info__meta-badge watch-info__meta-badge--rating">
                <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill="currentColor"/></svg>
                ${videoData.rating}
            </span>
            <span>${videoData.year}</span>
            <span>${videoData.duration}</span>
        `;
        meta.innerHTML = metaHTML;

        // Genre tags
        if (videoData.genres) {
            tags.innerHTML = videoData.genres.split(',').map(g =>
                `<span class="watch-info__tag">${g.trim()}</span>`
            ).join('');
        }

        desc.textContent = videoData.description;
    }

    function renderEpisodes() {
        if (!videoData.episodes || videoData.episodes.length === 0) return;

        const section = document.getElementById('watch-episodes-section');
        const list = document.getElementById('episodes-list');
        section.style.display = '';

        videoData.episodes.forEach(ep => {
            const card = document.createElement('div');
            card.className = 'episode-card';
            card.innerHTML = `
                <span class="episode-card__number">${ep.episode_number}</span>
                <div class="episode-card__thumb">
                    <img src="${videoData.thumbnail}" alt="${escapeHtml(ep.title)}" loading="lazy">
                    <div class="episode-card__thumb-play">
                        <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    </div>
                </div>
                <div class="episode-card__info">
                    <div class="episode-card__title">${escapeHtml(ep.title)}</div>
                    <div class="episode-card__duration">${ep.duration || ''}</div>
                    <div class="episode-card__desc">${escapeHtml(ep.description || '')}</div>
                </div>
            `;

            card.addEventListener('click', () => {
                // Load episode source if available
                if (ep.manifest_path) {
                    player.loadSource(ep.manifest_path, { resumeAt: 0 });
                }
                // Scroll to player
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });

            list.appendChild(card);
        });
    }

    function renderRelated() {
        if (!videoData.related || videoData.related.length === 0) return;

        const section = document.getElementById('watch-related-section');
        const grid = document.getElementById('related-grid');
        section.style.display = '';

        videoData.related.forEach(v => {
            const card = document.createElement('div');
            card.className = 'related-card';
            card.innerHTML = `
                <div class="related-card__thumb">
                    <img src="${v.thumbnail}" alt="${escapeHtml(v.title)}" loading="lazy">
                </div>
                <div class="related-card__info">
                    <div class="related-card__title">${escapeHtml(v.title)}</div>
                    <div class="related-card__meta">
                        <span>${v.rating}</span>
                        <span>${v.year}</span>
                        <span>${v.duration}</span>
                    </div>
                </div>
            `;

            card.addEventListener('click', () => {
                window.location.href = `/watch?id=${v.id}`;
            });

            grid.appendChild(card);
        });
    }

    function showPremiumGate() {
        const gate = document.getElementById('premium-gate');
        gate.style.display = 'flex';

        const subscribeBtn = document.getElementById('gate-subscribe-btn');
        subscribeBtn.addEventListener('click', () => {
            isPremiumUser = true;
            localStorage.setItem('plex_premium', 'true');
            gate.style.display = 'none';
            renderVideoInfo();
            initPlayer();
            renderEpisodes();
            renderRelated();
        });
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    document.addEventListener('DOMContentLoaded', init);
})();
