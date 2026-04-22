/**
 * ═══════════════════════════════════════════
 * PLEX - Browse Page Logic
 * ═══════════════════════════════════════════
 */

(function () {
    'use strict';

    let allVideos = [];
    let isPremiumUser = localStorage.getItem('plex_premium') === 'true';

    // ── Init ──
    async function init() {
        try {
            const res = await fetch('/api/videos');
            const json = await res.json();
            if (json.success) {
                allVideos = json.data;
                renderHero();
                renderContentRows();
            }
        } catch (err) {
            console.error('[Browse] Failed to load videos:', err);
        }

        bindHeaderEvents();
        bindSearchEvents();
        bindModalEvents();
    }

    // ── Hero Slider ──
    let heroSlideIndex = 0;
    let heroTimer = null;
    const HERO_INTERVAL = 7000; // 7 seconds per slide

    function renderHero() {
        // Pick 4 top-rated non-premium videos for the slider
        const heroVideos = allVideos
            .filter(v => !v.is_premium && v.thumbnail)
            .sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating))
            .slice(0, 4);

        if (heroVideos.length === 0) return;

        const slidesContainer = document.getElementById('hero-slides');
        const dotsContainer = document.getElementById('hero-dots');
        slidesContainer.innerHTML = '';
        dotsContainer.innerHTML = '';

        heroVideos.forEach((video, i) => {
            // Create slide
            const slide = document.createElement('div');
            slide.className = 'hero__slide' + (i === 0 ? ' active' : '');
            slide.innerHTML = `
                <div class="hero__slide-backdrop" style="background-image: url('${video.thumbnail}')"></div>
                <div class="hero__slide-content">
                    <h2 class="hero__title">${escapeHtml(video.title)}</h2>
                    <div class="hero__meta">
                        <span class="hero__meta-badge hero__meta-badge--rating">
                            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill="currentColor"/></svg>
                            ${video.rating}
                        </span>
                        <span class="hero__meta-badge hero__meta-badge--year">${video.year}</span>
                        <span>${video.duration}</span>
                        <span>${video.genres ? video.genres.split(',').slice(0, 3).join(' / ') : ''}</span>
                    </div>
                    <p class="hero__description">${escapeHtml(video.description)}</p>
                    <div class="hero__actions">
                        <a class="hero__btn hero__btn--play" href="/watch?id=${video.id}">
                            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>
                            Play
                        </a>
                        <a class="hero__btn hero__btn--info" href="/watch?id=${video.id}">
                            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" fill="currentColor"/></svg>
                            More Info
                        </a>
                    </div>
                </div>
            `;
            slidesContainer.appendChild(slide);

            // Create dot
            const dot = document.createElement('button');
            dot.className = 'hero__dot' + (i === 0 ? ' active' : '');
            dot.setAttribute('aria-label', `Slide ${i + 1}`);
            dot.addEventListener('click', () => goToSlide(i));
            dotsContainer.appendChild(dot);
        });

        // Start auto-rotation
        startHeroTimer();
    }

    function goToSlide(index) {
        const slides = document.querySelectorAll('.hero__slide');
        const dots = document.querySelectorAll('.hero__dot');
        if (!slides.length) return;

        slides.forEach(s => s.classList.remove('active'));
        dots.forEach(d => d.classList.remove('active'));

        heroSlideIndex = index;
        slides[heroSlideIndex].classList.add('active');
        dots[heroSlideIndex].classList.add('active');

        // Reset timer
        startHeroTimer();
    }

    function nextSlide() {
        const slides = document.querySelectorAll('.hero__slide');
        const nextIndex = (heroSlideIndex + 1) % slides.length;
        goToSlide(nextIndex);
    }

    function startHeroTimer() {
        clearInterval(heroTimer);
        heroTimer = setInterval(nextSlide, HERO_INTERVAL);
    }

    // ── Content Rows ──
    function renderContentRows() {
        const container = document.getElementById('content-rows');
        container.innerHTML = '';

        // Group by category
        const categories = {};
        allVideos.forEach(v => {
            if (!categories[v.category]) categories[v.category] = [];
            categories[v.category].push(v);
        });

        // Top 10 (highest rated non-premium)
        const top10 = allVideos
            .filter(v => !v.is_premium)
            .sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating))
            .slice(0, 10);
        if (top10.length > 0) {
            container.appendChild(createTop10Row(top10));
        }

        // Trending (most recent)
        const trending = allVideos
            .filter(v => !v.is_premium)
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .slice(0, 15);
        if (trending.length > 0) {
            container.appendChild(createRow('Trending Now', trending, 'accent'));
        }

        // Premium Collection (3rd row)
        const premium = allVideos.filter(v => v.is_premium);
        if (premium.length > 0) {
            container.appendChild(createRow('Premium Collection', premium, 'premium'));
        }

        // Category rows (non-premium)
        const categoryOrder = ['Action & Adventure', 'Sci-Fi & Fantasy', 'Drama', 'Comedy', 'Documentary', 'Thriller & Mystery'];
        categoryOrder.forEach(cat => {
            if (categories[cat] && categories[cat].length > 0) {
                const nonPremium = categories[cat].filter(v => !v.is_premium);
                if (nonPremium.length > 0) {
                    container.appendChild(createRow(cat, nonPremium, 'accent'));
                }
            }
        });
    }

    function createRow(title, videos, type = 'accent') {
        const row = document.createElement('section');
        row.className = 'content-row';
        if (title === 'Premium Collection') row.id = 'premium';

        const accentBar = type === 'premium'
            ? '<span class="content-row__title-premium"></span>'
            : '<span class="content-row__title-accent"></span>';

        row.innerHTML = `
            <div class="content-row__header">
                <h2 class="content-row__title">${accentBar} ${title}</h2>
                <div class="content-row__arrows">
                    <button class="content-row__arrow content-row__arrow--left" aria-label="Scroll left">
                        <svg viewBox="0 0 24 24"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
                    </button>
                    <button class="content-row__arrow content-row__arrow--right" aria-label="Scroll right">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                    </button>
                </div>
            </div>
            <div class="carousel"></div>
        `;

        const carousel = row.querySelector('.carousel');
        videos.forEach(v => {
            carousel.appendChild(createCard(v));
        });

        // Carousel scroll arrows
        const leftBtn = row.querySelector('.content-row__arrow--left');
        const rightBtn = row.querySelector('.content-row__arrow--right');
        leftBtn.addEventListener('click', () => { carousel.scrollBy({ left: -400, behavior: 'smooth' }); });
        rightBtn.addEventListener('click', () => { carousel.scrollBy({ left: 400, behavior: 'smooth' }); });

        return row;
    }

    function createTop10Row(videos) {
        const row = document.createElement('section');
        row.className = 'content-row';
        row.id = 'trending';

        row.innerHTML = `
            <div class="content-row__header">
                <h2 class="content-row__title"><span class="content-row__title-accent"></span> Top 10 Today</h2>
                <div class="content-row__arrows">
                    <button class="content-row__arrow content-row__arrow--left" aria-label="Scroll left">
                        <svg viewBox="0 0 24 24"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
                    </button>
                    <button class="content-row__arrow content-row__arrow--right" aria-label="Scroll right">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                    </button>
                </div>
            </div>
            <div class="carousel"></div>
        `;

        const carousel = row.querySelector('.carousel');
        videos.forEach((v, i) => {
            const card = document.createElement('div');
            card.className = 'card card--top10';
            card.innerHTML = `
                <span class="card__number">${i + 1}</span>
                <div class="card__thumb">
                    <img src="${v.thumbnail}" alt="${escapeHtml(v.title)}" loading="lazy">
                    <div class="card__thumb-overlay">
                        <div class="card__play-icon">
                            <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                        </div>
                    </div>
                </div>
            `;
            card.addEventListener('click', () => navigateToVideo(v));
            carousel.appendChild(card);
        });

        const leftBtn = row.querySelector('.content-row__arrow--left');
        const rightBtn = row.querySelector('.content-row__arrow--right');
        leftBtn.addEventListener('click', () => { carousel.scrollBy({ left: -400, behavior: 'smooth' }); });
        rightBtn.addEventListener('click', () => { carousel.scrollBy({ left: 400, behavior: 'smooth' }); });

        return row;
    }

    function createCard(video) {
        const card = document.createElement('div');
        card.className = 'card' + (video.is_premium ? ' card--premium' : '');

        let premiumBadge = '';
        let lockIcon = '';
        if (video.is_premium) {
            premiumBadge = `
                <div class="card__premium-badge">
                    <svg viewBox="0 0 24 24"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/></svg>
                    PREMIUM
                </div>
            `;
            lockIcon = `
                <div class="card__lock-icon">
                    <svg viewBox="0 0 24 24"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
                </div>
            `;
        }

        card.innerHTML = `
            <div class="card__thumb">
                <img src="${video.thumbnail}" alt="${escapeHtml(video.title)}" loading="lazy">
                <div class="card__thumb-overlay">
                    <div class="card__play-icon">
                        <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    </div>
                </div>
                ${premiumBadge}
                ${lockIcon}
            </div>
            <div class="card__info">
                <div class="card__title">${escapeHtml(video.title)}</div>
                <div class="card__meta">
                    <span class="card__rating">
                        <svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
                        ${video.rating}
                    </span>
                    <span>${video.year}</span>
                    <span>${video.duration}</span>
                </div>
            </div>
        `;

        card.addEventListener('click', () => navigateToVideo(video));
        return card;
    }

    function navigateToVideo(video) {
        if (video.is_premium && !isPremiumUser) {
            document.getElementById('premium-modal').classList.add('active');
            return;
        }
        window.location.href = `/watch?id=${video.id}`;
    }

    // ── Header Scroll ──
    function bindHeaderEvents() {
        const header = document.getElementById('header');
        window.addEventListener('scroll', () => {
            header.classList.toggle('scrolled', window.scrollY > 50);
        });
    }

    // ── Search ──
    function bindSearchEvents() {
        const toggleBtn = document.getElementById('search-toggle');
        const closeBtn = document.getElementById('search-close');
        const container = document.getElementById('search-container');
        const input = document.getElementById('search-input');
        const overlay = document.getElementById('search-overlay');
        const sortSelect = document.getElementById('search-sort');

        toggleBtn.addEventListener('click', () => {
            container.classList.add('active');
            overlay.classList.add('active');
            setTimeout(() => input.focus(), 300);
        });

        closeBtn.addEventListener('click', () => {
            container.classList.remove('active');
            overlay.classList.remove('active');
            input.value = '';
        });

        input.addEventListener('input', () => {
            performSearch(input.value, sortSelect.value);
        });

        sortSelect.addEventListener('change', () => {
            performSearch(input.value, sortSelect.value);
        });
    }

    function performSearch(query, sortBy) {
        const resultsContainer = document.getElementById('search-results');
        const countEl = document.getElementById('search-count');

        if (!query.trim()) {
            resultsContainer.innerHTML = '';
            countEl.textContent = '';
            return;
        }

        // Fuzzy search with Levenshtein distance
        let results = allVideos.map(v => {
            const score = fuzzyScore(query.toLowerCase(), v.title.toLowerCase());
            return { ...v, score };
        }).filter(v => v.score > 0.3) // Threshold
            .sort((a, b) => b.score - a.score);

        // Apply sorting
        if (sortBy !== 'relevance') {
            results = sortResults(results, sortBy);
        }

        countEl.textContent = `${results.length} result${results.length !== 1 ? 's' : ''}`;

        if (results.length === 0) {
            resultsContainer.innerHTML = '<div class="search-overlay__no-results">No matching titles found. Try a different search term.</div>';
            return;
        }

        resultsContainer.innerHTML = '';
        results.forEach(v => {
            resultsContainer.appendChild(createCard(v));
        });
    }

    function sortResults(results, sortBy) {
        const sorted = [...results];
        switch (sortBy) {
            case 'title_asc': return sorted.sort((a, b) => a.title.localeCompare(b.title));
            case 'title_desc': return sorted.sort((a, b) => b.title.localeCompare(a.title));
            case 'duration_asc': return sorted.sort((a, b) => a.duration_seconds - b.duration_seconds);
            case 'duration_desc': return sorted.sort((a, b) => b.duration_seconds - a.duration_seconds);
            case 'newest': return sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            case 'oldest': return sorted.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            case 'rating': return sorted.sort((a, b) => parseFloat(b.rating) - parseFloat(a.rating));
            default: return sorted;
        }
    }

    // ── Fuzzy Search (Levenshtein-based) ──
    function fuzzyScore(search, target) {
        if (!search || !target) return 0;

        // Exact substring match - high score
        if (target.includes(search)) return 1;

        // Check each word
        const searchWords = search.split(/\s+/);
        const targetWords = target.split(/\s+/);
        let totalScore = 0;

        for (const sw of searchWords) {
            let bestWordScore = 0;
            for (const tw of targetWords) {
                // Substring check
                if (tw.includes(sw) || sw.includes(tw)) {
                    bestWordScore = Math.max(bestWordScore, 0.9);
                    continue;
                }
                // Levenshtein
                const dist = levenshtein(sw, tw);
                const maxLen = Math.max(sw.length, tw.length);
                const similarity = 1 - dist / maxLen;
                bestWordScore = Math.max(bestWordScore, similarity);
            }
            totalScore += bestWordScore;
        }

        return totalScore / searchWords.length;
    }

    function levenshtein(a, b) {
        const m = a.length, n = b.length;
        const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;
        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                dp[i][j] = Math.min(
                    dp[i - 1][j] + 1,
                    dp[i][j - 1] + 1,
                    dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
                );
            }
        }
        return dp[m][n];
    }

    // ── Modal ──
    function bindModalEvents() {
        const modal = document.getElementById('premium-modal');
        const closeBtn = document.getElementById('modal-close');
        const backdrop = modal.querySelector('.modal__backdrop');
        const subscribeBtn = document.getElementById('subscribe-btn');

        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
        backdrop.addEventListener('click', () => modal.classList.remove('active'));

        subscribeBtn.addEventListener('click', () => {
            isPremiumUser = true;
            localStorage.setItem('plex_premium', 'true');
            modal.classList.remove('active');
            // Re-render to remove locks
            renderContentRows();
        });
    }

    // ── Utility ──
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ── Start ──
    document.addEventListener('DOMContentLoaded', init);
})();
