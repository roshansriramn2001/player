/**
 * ═══════════════════════════════════════════
 * PLEX PLAYER - Standalone HLS Video Player
 * ═══════════════════════════════════════════
 * 
 * A professional-grade, reusable HLS video player.
 * Requires: hls.js (loaded via CDN or bundled)
 * 
 * Usage:
 *   const player = new PlexPlayer('#container', {
 *       src: '/media/video-id/master.m3u8',
 *       title: 'Video Title',
 *       servers: [...],
 *       audioTracks: [...],
 *       onBack: () => history.back()
 *   });
 */

class PlexPlayer {
    constructor(containerSelector, options = {}) {
        this.container = typeof containerSelector === 'string'
            ? document.querySelector(containerSelector)
            : containerSelector;

        if (!this.container) throw new Error('PlexPlayer: Container not found');

        this.options = {
            src: '',
            title: '',
            servers: [],
            audioTracks: [],
            onBack: null,
            autoplay: false,
            ...options
        };

        this.hls = null;
        this.isPlaying = false;
        this.isMuted = false;
        this.isFullscreen = false;
        this.volume = 1;
        this.currentQuality = -1; // auto
        this.currentSpeed = 1;
        this.currentServer = 0;
        this.currentAudioTrack = 0;
        this.controlsTimeout = null;
        this.localSubtitleTrack = null;

        this._buildDOM();
        this._bindEvents();
        this._initHLS();
    }

    // ═══════════ DOM Construction ═══════════
    _buildDOM() {
        this.container.classList.add('plex-player', 'controls-visible');
        this.container.innerHTML = `
            <!-- Video Element -->
            <video class="plex-player__video" playsinline></video>
            
            <!-- Large Center Play -->
            <button class="plex-player__big-play" aria-label="Play">
                <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            </button>
            
            <!-- Loading Spinner -->
            <div class="plex-player__loader"></div>
            
            <!-- Top Bar -->
            <div class="plex-player__top-bar">
                <div class="plex-player__top-left">
                    <button class="plex-player__back-btn" aria-label="Go back">
                        <svg viewBox="0 0 24 24"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
                    </button>
                </div>
                <div class="plex-player__top-right">
                    <button class="plex-player__info-btn" aria-label="Info">
                        <svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
                    </button>
                    <div class="plex-player__server-select" role="button" aria-label="Server selection">
                        <span class="plex-player__server-dot"></span>
                        <span class="plex-player__server-label">Server: 1</span>
                        <svg viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
                        <div class="plex-player__server-dropdown"></div>
                    </div>
                </div>
            </div>
            
            <!-- Bottom Controls -->
            <div class="plex-player__controls">
                <!-- Progress Bar -->
                <div class="plex-player__progress-container">
                    <div class="plex-player__progress-bar">
                        <div class="plex-player__progress-buffered"></div>
                        <div class="plex-player__progress-played"></div>
                        <div class="plex-player__progress-thumb"></div>
                    </div>
                    <div class="plex-player__progress-tooltip">0:00</div>
                </div>
                
                <!-- Controls Row -->
                <div class="plex-player__controls-row">
                    <div class="plex-player__controls-left">
                        <!-- Play/Pause -->
                        <button class="plex-player__btn plex-player__btn--play" aria-label="Play">
                            <svg viewBox="0 0 24 24" class="plex-icon-play"><path d="M8 5v14l11-7z"/></svg>
                            <svg viewBox="0 0 24 24" class="plex-icon-pause" style="display:none"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                        </button>
                        <!-- Skip Back 10 -->
                        <button class="plex-player__btn plex-player__btn--skip-back" aria-label="Rewind 10 seconds">
                            <svg viewBox="0 0 24 24"><path d="M11.99 5V1l-5 5 5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6h-2c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/><text x="10" y="16" font-size="7" font-weight="bold" text-anchor="middle" font-family="Arial" fill="currentColor">10</text></svg>
                        </button>
                        <!-- Skip Forward 10 -->
                        <button class="plex-player__btn plex-player__btn--skip-forward" aria-label="Forward 10 seconds">
                            <svg viewBox="0 0 24 24"><path d="M18 13c0 3.31-2.69 6-6 6s-6-2.69-6-6 2.69-6 6-6v4l5-5-5-5v4c-4.42 0-8 3.58-8 8s3.58 8 8 8 8-3.58 8-8h-2z"/><text x="13" y="16" font-size="7" font-weight="bold" text-anchor="middle" font-family="Arial" fill="currentColor">10</text></svg>
                        </button>
                        <!-- Volume -->
                        <div class="plex-player__volume-wrap">
                            <button class="plex-player__btn plex-player__btn--volume" aria-label="Volume">
                                <svg viewBox="0 0 24 24" class="plex-icon-vol-high"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
                                <svg viewBox="0 0 24 24" class="plex-icon-vol-mute" style="display:none"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>
                            </button>
                            <div class="plex-player__volume-slider-wrap">
                                <input type="range" class="plex-player__volume-slider" min="0" max="1" step="0.01" value="1" aria-label="Volume level">
                            </div>
                        </div>
                        <!-- Time -->
                        <span class="plex-player__time">
                            <span class="plex-player__time-current">0:00</span> / <span class="plex-player__time-total">0:00</span>
                        </span>
                    </div>
                    
                    <div class="plex-player__controls-right">
                        <!-- Subtitles -->
                        <button class="plex-player__btn plex-player__btn--subtitles" aria-label="Subtitles">
                            <svg viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V6h16v12zm-6-2h2v-2h-2v2zm-8 0h6v-2H6v2zm8-4h4v-2h-4v2zm-8 0h6v-2H6v2z"/></svg>
                        </button>
                        <!-- Settings -->
                        <button class="plex-player__btn plex-player__btn--settings" aria-label="Settings">
                            <svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
                        </button>
                        <!-- PiP -->
                        <button class="plex-player__btn plex-player__btn--pip" aria-label="Picture in Picture">
                            <svg viewBox="0 0 24 24"><path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z"/></svg>
                        </button>
                        <!-- Fullscreen -->
                        <button class="plex-player__btn plex-player__btn--fullscreen" aria-label="Fullscreen">
                            <svg viewBox="0 0 24 24" class="plex-icon-fs-enter"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
                            <svg viewBox="0 0 24 24" class="plex-icon-fs-exit" style="display:none"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>
                        </button>
                    </div>
                </div>
            </div>
            
            <!-- Settings Panel -->
            <div class="plex-player__settings-panel">
                <!-- Main Menu -->
                <div class="plex-player__settings-main">
                    <button class="plex-player__settings-item" data-panel="speed">
                        <span class="plex-player__settings-item-left">
                            <svg viewBox="0 0 24 24"><path d="M20.38 8.57l-1.23 1.85a8 8 0 01-.22 7.58H5.07A8 8 0 0115.58 6.85l1.85-1.23A10 10 0 003.35 19a2 2 0 001.72 1h13.85a2 2 0 001.74-1 10 10 0 00-.27-10.44z"/><path d="M10.59 15.41a2 2 0 002.83 0l5.66-8.49-8.49 5.66a2 2 0 000 2.83z"/></svg>
                            Playback speed
                        </span>
                        <span class="plex-player__settings-item-right">
                            <span class="plex-speed-label">Normal</span>
                            <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        </span>
                    </button>
                    <button class="plex-player__settings-item" data-panel="subtitles">
                        <span class="plex-player__settings-item-left">
                            <svg viewBox="0 0 24 24"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H4V6h16v12zm-6-2h2v-2h-2v2zm-8 0h6v-2H6v2zm8-4h4v-2h-4v2zm-8 0h6v-2H6v2z"/></svg>
                            Subtitles
                        </span>
                        <span class="plex-player__settings-item-right">
                            <span class="plex-subtitle-label">Off</span>
                            <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        </span>
                    </button>
                    <button class="plex-player__settings-item" data-panel="quality">
                        <span class="plex-player__settings-item-left">
                            <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 12H9.5v-2h-2v2H6V9h1.5v2.5h2V9H11v6zm7-1c0 .55-.45 1-1 1h-.75v1.5h-1.5V15H14c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v4zm-3.5-.5h2v-3h-2v3z"/></svg>
                            Quality
                        </span>
                        <span class="plex-player__settings-item-right">
                            <span class="plex-quality-label">Auto</span>
                            <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        </span>
                    </button>
                    <button class="plex-player__settings-item" data-panel="audio">
                        <span class="plex-player__settings-item-left">
                            <svg viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55C7.79 13 6 14.79 6 17s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
                            Audio
                        </span>
                        <span class="plex-player__settings-item-right">
                            <span class="plex-audio-label">English</span>
                            <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        </span>
                    </button>
                </div>
                
                <!-- Speed Sub-panel -->
                <div class="plex-player__settings-sub" data-sub="speed">
                    <button class="plex-player__settings-sub-header">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        Playback speed
                    </button>
                    <button class="plex-player__settings-option" data-speed="0.5">0.5x</button>
                    <button class="plex-player__settings-option" data-speed="0.75">0.75x</button>
                    <button class="plex-player__settings-option active" data-speed="1">Normal</button>
                    <button class="plex-player__settings-option" data-speed="1.25">1.25x</button>
                    <button class="plex-player__settings-option" data-speed="1.5">1.5x</button>
                    <button class="plex-player__settings-option" data-speed="2">2x</button>
                    <button class="plex-player__settings-option" data-speed="3">3x</button>
                </div>
                
                <!-- Subtitles Sub-panel -->
                <div class="plex-player__settings-sub" data-sub="subtitles">
                    <button class="plex-player__settings-sub-header">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        Subtitles
                    </button>
                    <button class="plex-player__settings-option active" data-subtitle="off">Off</button>
                    <div class="plex-player__subtitles-list"></div>
                    <button class="plex-player__subtitle-upload" aria-label="Upload subtitle file">
                        <svg viewBox="0 0 24 24"><path d="M9 16h6v-6h4l-7-7-7 7h4v6zm-4 2h14v2H5v-2z"/></svg>
                        Upload .srt / .vtt file
                    </button>
                    <input type="file" class="plex-player__subtitle-file-input" accept=".srt,.vtt" style="display:none">
                </div>
                
                <!-- Quality Sub-panel -->
                <div class="plex-player__settings-sub" data-sub="quality">
                    <button class="plex-player__settings-sub-header">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        Quality
                    </button>
                    <button class="plex-player__settings-option active" data-quality="-1">Auto</button>
                    <div class="plex-player__quality-list"></div>
                </div>
                
                <!-- Audio Sub-panel -->
                <div class="plex-player__settings-sub" data-sub="audio">
                    <button class="plex-player__settings-sub-header">
                        <svg viewBox="0 0 24 24"><path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>
                        Audio
                    </button>
                    <div class="plex-player__audio-list"></div>
                </div>
            </div>
        `;

        // Cache DOM refs
        this.video = this.container.querySelector('.plex-player__video');
        this.bigPlayBtn = this.container.querySelector('.plex-player__big-play');
        this.loader = this.container.querySelector('.plex-player__loader');
        this.topBar = this.container.querySelector('.plex-player__top-bar');
        this.controlBar = this.container.querySelector('.plex-player__controls');
        this.progressContainer = this.container.querySelector('.plex-player__progress-container');
        this.progressBar = this.container.querySelector('.plex-player__progress-bar');
        this.progressBuffered = this.container.querySelector('.plex-player__progress-buffered');
        this.progressPlayed = this.container.querySelector('.plex-player__progress-played');
        this.progressThumb = this.container.querySelector('.plex-player__progress-thumb');
        this.progressTooltip = this.container.querySelector('.plex-player__progress-tooltip');
        this.playBtn = this.container.querySelector('.plex-player__btn--play');
        this.skipBackBtn = this.container.querySelector('.plex-player__btn--skip-back');
        this.skipForwardBtn = this.container.querySelector('.plex-player__btn--skip-forward');
        this.volumeBtn = this.container.querySelector('.plex-player__btn--volume');
        this.volumeSlider = this.container.querySelector('.plex-player__volume-slider');
        this.timeCurrent = this.container.querySelector('.plex-player__time-current');
        this.timeTotal = this.container.querySelector('.plex-player__time-total');
        this.fullscreenBtn = this.container.querySelector('.plex-player__btn--fullscreen');
        this.pipBtn = this.container.querySelector('.plex-player__btn--pip');
        this.settingsBtn = this.container.querySelector('.plex-player__btn--settings');
        this.settingsPanel = this.container.querySelector('.plex-player__settings-panel');
        this.settingsMain = this.container.querySelector('.plex-player__settings-main');
        this.backBtn = this.container.querySelector('.plex-player__back-btn');
        this.serverSelect = this.container.querySelector('.plex-player__server-select');
        this.serverLabel = this.container.querySelector('.plex-player__server-label');
        this.serverDropdown = this.container.querySelector('.plex-player__server-dropdown');

        // Build servers
        this._buildServers();
        // Build audio tracks
        this._buildAudioTracks();
    }

    // ═══════════ Event Binding ═══════════
    _bindEvents() {
        const v = this.video;

        // Play / Pause
        this.bigPlayBtn.addEventListener('click', () => this.togglePlay());
        this.playBtn.addEventListener('click', () => this.togglePlay());
        v.addEventListener('click', () => this.togglePlay());

        // Video events
        v.addEventListener('play', () => this._onPlay());
        v.addEventListener('pause', () => this._onPause());
        v.addEventListener('timeupdate', () => this._onTimeUpdate());
        v.addEventListener('loadedmetadata', () => this._onMetadata());
        v.addEventListener('waiting', () => this.container.classList.add('buffering'));
        v.addEventListener('canplay', () => this.container.classList.remove('buffering'));
        v.addEventListener('ended', () => this._onEnded());
        v.addEventListener('progress', () => this._updateBuffer());

        // Progress bar
        this.progressContainer.addEventListener('click', (e) => this._seek(e));
        this.progressContainer.addEventListener('mousemove', (e) => this._seekHover(e));

        // Drag seeking
        let isSeeking = false;
        this.progressContainer.addEventListener('mousedown', (e) => {
            isSeeking = true;
            this._seek(e);
        });
        document.addEventListener('mousemove', (e) => {
            if (isSeeking) this._seek(e);
        });
        document.addEventListener('mouseup', () => { isSeeking = false; });

        // Touch seeking
        this.progressContainer.addEventListener('touchstart', (e) => {
            isSeeking = true;
            this._seekTouch(e);
        }, { passive: true });
        this.progressContainer.addEventListener('touchmove', (e) => {
            if (isSeeking) this._seekTouch(e);
        }, { passive: true });
        this.progressContainer.addEventListener('touchend', () => { isSeeking = false; });

        // Skip buttons
        this.skipBackBtn.addEventListener('click', () => { v.currentTime = Math.max(0, v.currentTime - 10); });
        this.skipForwardBtn.addEventListener('click', () => { v.currentTime = Math.min(v.duration || 0, v.currentTime + 10); });

        // Volume
        this.volumeBtn.addEventListener('click', () => this.toggleMute());
        this.volumeSlider.addEventListener('input', (e) => this.setVolume(parseFloat(e.target.value)));

        // Fullscreen
        this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
        document.addEventListener('fullscreenchange', () => this._onFullscreenChange());

        // PiP
        this.pipBtn.addEventListener('click', () => this.togglePiP());

        // Settings
        this.settingsBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._toggleSettings();
        });

        // Settings items
        this.container.querySelectorAll('.plex-player__settings-item').forEach(item => {
            item.addEventListener('click', () => {
                const panel = item.dataset.panel;
                this._showSubPanel(panel);
            });
        });

        // Sub-panel back buttons
        this.container.querySelectorAll('.plex-player__settings-sub-header').forEach(header => {
            header.addEventListener('click', () => this._showMainSettings());
        });

        // Speed options
        this.container.querySelectorAll('[data-speed]').forEach(opt => {
            opt.addEventListener('click', () => this.setSpeed(parseFloat(opt.dataset.speed)));
        });

        // Quality options - handled dynamically in _onManifestParsed

        // Subtitle file upload
        const subtitleUploadBtn = this.container.querySelector('.plex-player__subtitle-upload');
        const subtitleFileInput = this.container.querySelector('.plex-player__subtitle-file-input');
        subtitleUploadBtn.addEventListener('click', () => subtitleFileInput.click());
        subtitleFileInput.addEventListener('change', (e) => this._handleSubtitleUpload(e));

        // Subtitle off
        this.container.querySelector('[data-subtitle="off"]').addEventListener('click', () => {
            this._disableSubtitles();
        });

        // Back button
        this.backBtn.addEventListener('click', () => {
            if (this.options.onBack) this.options.onBack();
            else window.history.back();
        });

        // Server selector
        this.serverSelect.addEventListener('click', (e) => {
            e.stopPropagation();
            this.serverDropdown.classList.toggle('open');
        });

        // Keyboard controls
        document.addEventListener('keydown', (e) => this._onKeydown(e));

        // Mouse idle for controls auto-hide
        this.container.addEventListener('mousemove', () => this._showControls());
        this.container.addEventListener('mouseleave', () => this._startControlsTimer());

        // Touch: tap to toggle controls
        let lastTap = 0;
        this.container.addEventListener('touchstart', (e) => {
            const now = Date.now();
            if (now - lastTap < 300) {
                this.toggleFullscreen();
                e.preventDefault();
            }
            lastTap = now;
        }, { passive: false });

        this.container.addEventListener('touchend', () => {
            if (this.container.classList.contains('controls-visible')) {
                this._startControlsTimer();
            } else {
                this._showControls();
            }
        });

        // Close menus on outside click
        document.addEventListener('click', (e) => {
            if (!this.container.contains(e.target)) {
                this.settingsPanel.classList.remove('open');
                this.serverDropdown.classList.remove('open');
            }
        });
    }

    // ═══════════ HLS Initialization ═══════════
    _initHLS() {
        if (!this.options.src) return;

        if (typeof Hls !== 'undefined' && Hls.isSupported()) {
            this.hls = new Hls({
                maxBufferLength: 60,
                maxMaxBufferLength: 120,
                maxBufferSize: 60 * 1000 * 1000,
                maxBufferHole: 0.5,
                lowBufferWatchdogPeriod: 0.5,
                highBufferWatchdogPeriod: 3,
                enableWorker: true,
                startLevel: -1,
                capLevelToPlayerSize: true,
                autoStartLoad: true,
                fragLoadingTimeOut: 20000,
                fragLoadingMaxRetry: 6,
                fragLoadingRetryDelay: 1000,
                manifestLoadingTimeOut: 10000,
                manifestLoadingMaxRetry: 4,
                levelLoadingTimeOut: 10000,
                levelLoadingMaxRetry: 4,
            });

            this.hls.loadSource(this.options.src);
            this.hls.attachMedia(this.video);

            this.hls.on(Hls.Events.MANIFEST_PARSED, (event, data) => {
                this._onManifestParsed(data);
                if (this.options.autoplay) this.play();
            });

            this.hls.on(Hls.Events.LEVEL_SWITCHED, (event, data) => {
                this._updateQualityLabel(data.level);
            });

            this.hls.on(Hls.Events.ERROR, (event, data) => {
                this._onHLSError(data);
            });

            this.hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (event, data) => {
                this._updateAudioLabel(data.id);
            });

        } else if (this.video.canPlayType('application/vnd.apple.mpegurl')) {
            // Native HLS (Safari)
            this.video.src = this.options.src;
            this.video.addEventListener('loadedmetadata', () => {
                if (this.options.autoplay) this.play();
            });
        }
    }

    // ═══════════ HLS Events ═══════════
    _onManifestParsed(data) {
        const qualityList = this.container.querySelector('.plex-player__quality-list');
        qualityList.innerHTML = '';

        if (data.levels && data.levels.length > 0) {
            data.levels.forEach((level, idx) => {
                const label = level.height ? `${level.height}p` : `Level ${idx}`;
                const btn = document.createElement('button');
                btn.className = 'plex-player__settings-option';
                btn.dataset.quality = idx;
                btn.textContent = label;
                btn.addEventListener('click', () => this.setQuality(idx));
                qualityList.appendChild(btn);
            });
        }

        // Setup HLS audio tracks if available
        if (this.hls && this.hls.audioTracks && this.hls.audioTracks.length > 0) {
            const audioList = this.container.querySelector('.plex-player__audio-list');
            audioList.innerHTML = '';
            this.hls.audioTracks.forEach((track, idx) => {
                const btn = document.createElement('button');
                btn.className = 'plex-player__settings-option' + (idx === 0 ? ' active' : '');
                btn.dataset.audiotrack = idx;
                btn.textContent = track.name || track.lang || `Track ${idx + 1}`;
                btn.addEventListener('click', () => this.setAudioTrack(idx));
                audioList.appendChild(btn);
            });
        }
    }

    _onHLSError(data) {
        console.warn('[PlexPlayer] HLS Error:', data.type, data.details);
        if (data.fatal) {
            switch (data.type) {
                case Hls.ErrorTypes.NETWORK_ERROR:
                    console.error('[PlexPlayer] Fatal network error, attempting recovery...');
                    this.hls.startLoad();
                    break;
                case Hls.ErrorTypes.MEDIA_ERROR:
                    console.error('[PlexPlayer] Fatal media error, attempting recovery...');
                    this.hls.recoverMediaError();
                    break;
                default:
                    console.error('[PlexPlayer] Fatal error, cannot recover');
                    this.hls.destroy();
                    break;
            }
        }
    }

    // ═══════════ Playback Controls ═══════════
    play() {
        const p = this.video.play();
        if (p && p.catch) p.catch(() => {});
    }

    pause() {
        this.video.pause();
    }

    togglePlay() {
        if (this.video.paused || this.video.ended) {
            this.play();
        } else {
            this.pause();
        }
    }

    _onPlay() {
        this.isPlaying = true;
        this.container.classList.add('playing');
        this.container.querySelector('.plex-icon-play').style.display = 'none';
        this.container.querySelector('.plex-icon-pause').style.display = '';
        this._startControlsTimer();
    }

    _onPause() {
        this.isPlaying = false;
        this.container.classList.remove('playing');
        this.container.querySelector('.plex-icon-play').style.display = '';
        this.container.querySelector('.plex-icon-pause').style.display = 'none';
        this._showControls();
        clearTimeout(this.controlsTimeout);
    }

    _onEnded() {
        this.container.classList.remove('playing');
        this.container.querySelector('.plex-icon-play').style.display = '';
        this.container.querySelector('.plex-icon-pause').style.display = 'none';
        this._showControls();
    }

    _onMetadata() {
        this.timeTotal.textContent = this._formatTime(this.video.duration);
    }

    _onTimeUpdate() {
        if (!this.video.duration) return;
        const pct = (this.video.currentTime / this.video.duration) * 100;
        this.progressPlayed.style.width = pct + '%';
        this.progressThumb.style.left = pct + '%';
        this.timeCurrent.textContent = this._formatTime(this.video.currentTime);
    }

    _updateBuffer() {
        if (!this.video.buffered.length || !this.video.duration) return;
        const bufferedEnd = this.video.buffered.end(this.video.buffered.length - 1);
        const pct = (bufferedEnd / this.video.duration) * 100;
        this.progressBuffered.style.width = pct + '%';
    }

    // ═══════════ Seeking ═══════════
    _seek(e) {
        const rect = this.progressContainer.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        if (this.video.duration) {
            this.video.currentTime = pct * this.video.duration;
        }
    }

    _seekTouch(e) {
        if (!e.touches.length) return;
        const rect = this.progressContainer.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.touches[0].clientX - rect.left) / rect.width));
        if (this.video.duration) {
            this.video.currentTime = pct * this.video.duration;
        }
    }

    _seekHover(e) {
        const rect = this.progressContainer.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const time = this.video.duration ? pct * this.video.duration : 0;
        this.progressTooltip.textContent = this._formatTime(time);
        this.progressTooltip.style.left = (pct * 100) + '%';
    }

    // ═══════════ Volume ═══════════
    setVolume(val) {
        this.volume = val;
        this.video.volume = val;
        this.volumeSlider.value = val;
        this.isMuted = val === 0;
        this.video.muted = this.isMuted;
        this._updateVolumeIcon();
        this._updateVolumeSliderBackground();
    }

    toggleMute() {
        if (this.isMuted) {
            this.video.muted = false;
            this.isMuted = false;
            this.video.volume = this.volume || 1;
            this.volumeSlider.value = this.volume || 1;
        } else {
            this.video.muted = true;
            this.isMuted = true;
            this.volumeSlider.value = 0;
        }
        this._updateVolumeIcon();
        this._updateVolumeSliderBackground();
    }

    _updateVolumeIcon() {
        const high = this.container.querySelector('.plex-icon-vol-high');
        const mute = this.container.querySelector('.plex-icon-vol-mute');
        if (this.isMuted || this.video.volume === 0) {
            high.style.display = 'none';
            mute.style.display = '';
        } else {
            high.style.display = '';
            mute.style.display = 'none';
        }
    }

    _updateVolumeSliderBackground() {
        const val = this.isMuted ? 0 : this.volumeSlider.value;
        const pct = val * 100;
        this.volumeSlider.style.background = `linear-gradient(to right, #a855f7 ${pct}%, rgba(255,255,255,0.2) ${pct}%)`;
    }

    // ═══════════ Fullscreen ═══════════
    toggleFullscreen() {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else {
            const el = this.container;
            (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        }
    }

    _onFullscreenChange() {
        this.isFullscreen = !!(document.fullscreenElement || document.webkitFullscreenElement);
        const enter = this.container.querySelector('.plex-icon-fs-enter');
        const exit = this.container.querySelector('.plex-icon-fs-exit');
        if (this.isFullscreen) {
            enter.style.display = 'none';
            exit.style.display = '';
        } else {
            enter.style.display = '';
            exit.style.display = 'none';
        }
    }

    // ═══════════ PiP ═══════════
    async togglePiP() {
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
            } else if (document.pictureInPictureEnabled) {
                await this.video.requestPictureInPicture();
            }
        } catch (err) {
            console.warn('[PlexPlayer] PiP error:', err);
        }
    }

    // ═══════════ Quality ═══════════
    setQuality(level) {
        const savedTime = this.video.currentTime;
        const wasPlaying = !this.video.paused;

        if (this.hls) {
            this.hls.currentLevel = level;
            this.currentQuality = level;
        }

        // Update UI
        this.container.querySelectorAll('[data-quality]').forEach(opt => {
            opt.classList.toggle('active', parseInt(opt.dataset.quality) === level);
        });

        const label = level === -1 ? 'Auto' : (this.hls.levels[level]?.height + 'p' || `Level ${level}`);
        this.container.querySelector('.plex-quality-label').textContent = label;

        // Restore position
        this.video.currentTime = savedTime;
        if (wasPlaying) this.play();

        this._showMainSettings();
    }

    _updateQualityLabel(level) {
        if (this.currentQuality === -1 && this.hls && this.hls.levels[level]) {
            this.container.querySelector('.plex-quality-label').textContent = `Auto (${this.hls.levels[level].height}p)`;
        }
    }

    // ═══════════ Speed ═══════════
    setSpeed(speed) {
        this.video.playbackRate = speed;
        this.currentSpeed = speed;

        this.container.querySelectorAll('[data-speed]').forEach(opt => {
            opt.classList.toggle('active', parseFloat(opt.dataset.speed) === speed);
        });

        this.container.querySelector('.plex-speed-label').textContent = speed === 1 ? 'Normal' : speed + 'x';
        this._showMainSettings();
    }

    // ═══════════ Audio Track ═══════════
    setAudioTrack(trackIndex) {
        const savedTime = this.video.currentTime;
        const wasPlaying = !this.video.paused;

        if (this.hls && this.hls.audioTracks.length > trackIndex) {
            this.hls.audioTrack = trackIndex;
            this.currentAudioTrack = trackIndex;
        }

        this.container.querySelectorAll('[data-audiotrack]').forEach(opt => {
            opt.classList.toggle('active', parseInt(opt.dataset.audiotrack) === trackIndex);
        });

        const trackName = this.hls?.audioTracks[trackIndex]?.name || 
                          this.options.audioTracks[trackIndex]?.label || 
                          `Track ${trackIndex + 1}`;
        this.container.querySelector('.plex-audio-label').textContent = trackName;

        this.video.currentTime = savedTime;
        if (wasPlaying) this.play();

        this._showMainSettings();
    }

    _updateAudioLabel(id) {
        if (this.hls && this.hls.audioTracks[id]) {
            this.container.querySelector('.plex-audio-label').textContent = this.hls.audioTracks[id].name || `Track ${id + 1}`;
        }
    }

    // ═══════════ Server Switching ═══════════
    switchServer(serverIndex) {
        const savedTime = this.video.currentTime;
        const wasPlaying = !this.video.paused;
        const server = this.options.servers[serverIndex];

        if (!server) return;
        this.currentServer = serverIndex;

        // Update label
        this.serverLabel.textContent = `Server: ${serverIndex + 1}`;
        this.serverDropdown.classList.remove('open');

        // Update active state
        this.serverDropdown.querySelectorAll('.plex-player__server-option').forEach((opt, i) => {
            opt.classList.toggle('active', i === serverIndex);
        });

        // Rebuild source with new server base URL
        const manifestPath = this.options.src.replace(/^.*\/media\//, '/media/');
        const newSrc = server.base_url + manifestPath.replace('/media', '');

        // Reinitialize HLS
        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }

        this.options.src = newSrc || this.options.src;
        this._initHLS();

        // Restore position after manifest loads
        const restorePosition = () => {
            this.video.currentTime = savedTime;
            if (wasPlaying) this.play();
        };

        if (this.hls) {
            this.hls.on(Hls.Events.MANIFEST_PARSED, restorePosition);
        } else {
            this.video.addEventListener('loadedmetadata', restorePosition, { once: true });
        }
    }

    // ═══════════ Subtitles ═══════════
    _handleSubtitleUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            let content = event.target.result;

            // Remove existing local subtitle track
            if (this.localSubtitleTrack) {
                this.video.removeChild(this.localSubtitleTrack);
            }

            // Convert SRT to VTT if needed
            if (file.name.endsWith('.srt')) {
                content = this._srtToVtt(content);
            }

            const blob = new Blob([content], { type: 'text/vtt' });
            const url = URL.createObjectURL(blob);

            const track = document.createElement('track');
            track.kind = 'subtitles';
            track.label = file.name.replace(/\.(srt|vtt)$/, '');
            track.default = true;
            track.src = url;
            this.video.appendChild(track);
            this.localSubtitleTrack = track;

            // Enable the track
            setTimeout(() => {
                for (let i = 0; i < this.video.textTracks.length; i++) {
                    this.video.textTracks[i].mode = (i === this.video.textTracks.length - 1) ? 'showing' : 'hidden';
                }
            }, 100);

            // Update UI
            this.container.querySelector('.plex-subtitle-label').textContent = track.label;
            this.container.querySelectorAll('[data-subtitle]').forEach(opt => opt.classList.remove('active'));

            // Add to subtitles list
            const list = this.container.querySelector('.plex-player__subtitles-list');
            const btn = document.createElement('button');
            btn.className = 'plex-player__settings-option active';
            btn.textContent = track.label;
            btn.addEventListener('click', () => {
                for (let i = 0; i < this.video.textTracks.length; i++) {
                    this.video.textTracks[i].mode = (this.video.textTracks[i].label === track.label) ? 'showing' : 'hidden';
                }
                list.querySelectorAll('.plex-player__settings-option').forEach(o => o.classList.remove('active'));
                btn.classList.add('active');
                this.container.querySelector('[data-subtitle="off"]').classList.remove('active');
                this.container.querySelector('.plex-subtitle-label').textContent = track.label;
            });
            list.appendChild(btn);
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    _disableSubtitles() {
        for (let i = 0; i < this.video.textTracks.length; i++) {
            this.video.textTracks[i].mode = 'hidden';
        }
        this.container.querySelector('.plex-subtitle-label').textContent = 'Off';
        this.container.querySelectorAll('.plex-player__subtitles-list .plex-player__settings-option').forEach(o => o.classList.remove('active'));
        this.container.querySelector('[data-subtitle="off"]').classList.add('active');
    }

    _srtToVtt(srt) {
        let vtt = 'WEBVTT\n\n';
        vtt += srt
            .replace(/\r\n/g, '\n')
            .replace(/(\d{2}):(\d{2}):(\d{2}),(\d{3})/g, '$1:$2:$3.$4');
        return vtt;
    }

    // ═══════════ Settings Panel ═══════════
    _toggleSettings() {
        const isOpen = this.settingsPanel.classList.contains('open');
        this.settingsPanel.classList.toggle('open');
        this.serverDropdown.classList.remove('open');
        if (!isOpen) this._showMainSettings();
    }

    _showMainSettings() {
        this.settingsMain.style.display = '';
        this.container.querySelectorAll('.plex-player__settings-sub').forEach(sub => {
            sub.classList.remove('open');
        });
    }

    _showSubPanel(panel) {
        this.settingsMain.style.display = 'none';
        this.container.querySelectorAll('.plex-player__settings-sub').forEach(sub => {
            sub.classList.toggle('open', sub.dataset.sub === panel);
        });
    }

    // ═══════════ Build Dynamic Elements ═══════════
    _buildServers() {
        this.serverDropdown.innerHTML = '';
        const servers = this.options.servers.length > 0 ? this.options.servers : [
            { name: 'Server 1 - Local', base_url: '/media' }
        ];

        servers.forEach((server, i) => {
            const btn = document.createElement('button');
            btn.className = 'plex-player__server-option' + (i === 0 ? ' active' : '');
            btn.textContent = server.name;
            btn.addEventListener('click', () => this.switchServer(i));
            this.serverDropdown.appendChild(btn);
        });
    }

    _buildAudioTracks() {
        const audioList = this.container.querySelector('.plex-player__audio-list');
        audioList.innerHTML = '';

        const tracks = this.options.audioTracks || [];
        if (tracks.length === 0) {
            const btn = document.createElement('button');
            btn.className = 'plex-player__settings-option active';
            btn.dataset.audiotrack = '0';
            btn.textContent = 'Default';
            audioList.appendChild(btn);
            return;
        }

        tracks.forEach((track, i) => {
            const btn = document.createElement('button');
            btn.className = 'plex-player__settings-option' + (track.is_default ? ' active' : '');
            btn.dataset.audiotrack = i;
            btn.textContent = track.label;
            btn.addEventListener('click', () => this.setAudioTrack(i));
            audioList.appendChild(btn);
        });

        const defaultTrack = tracks.find(t => t.is_default) || tracks[0];
        if (defaultTrack) {
            this.container.querySelector('.plex-audio-label').textContent = defaultTrack.label;
        }
    }

    // ═══════════ Controls Visibility ═══════════
    _showControls() {
        this.container.classList.add('controls-visible');
        clearTimeout(this.controlsTimeout);
        if (this.isPlaying) this._startControlsTimer();
    }

    _startControlsTimer() {
        clearTimeout(this.controlsTimeout);
        this.controlsTimeout = setTimeout(() => {
            if (this.isPlaying && !this.settingsPanel.classList.contains('open') && !this.serverDropdown.classList.contains('open')) {
                this.container.classList.remove('controls-visible');
            }
        }, 3000);
    }

    // ═══════════ Keyboard Controls ═══════════
    _onKeydown(e) {
        // Only handle if player or its children are focused, or if no other input is focused
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) {
            return;
        }

        switch (e.key) {
            case ' ':
            case 'k':
                e.preventDefault();
                this.togglePlay();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                this.video.currentTime = Math.max(0, this.video.currentTime - 10);
                break;
            case 'ArrowRight':
                e.preventDefault();
                this.video.currentTime = Math.min(this.video.duration || 0, this.video.currentTime + 10);
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.setVolume(Math.min(1, this.video.volume + 0.1));
                break;
            case 'ArrowDown':
                e.preventDefault();
                this.setVolume(Math.max(0, this.video.volume - 0.1));
                break;
            case 'f':
                e.preventDefault();
                this.toggleFullscreen();
                break;
            case 'm':
                e.preventDefault();
                this.toggleMute();
                break;
            case 'Escape':
                this.settingsPanel.classList.remove('open');
                this.serverDropdown.classList.remove('open');
                break;
        }
    }

    // ═══════════ Utilities ═══════════
    _formatTime(seconds) {
        if (!seconds || isNaN(seconds)) return '0:00';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    // ═══════════ Public API ═══════════
    loadSource(src, options = {}) {
        const savedTime = options.resumeAt || 0;

        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }

        this.options.src = src;
        if (options.title) this.options.title = options.title;
        if (options.servers) {
            this.options.servers = options.servers;
            this._buildServers();
        }
        if (options.audioTracks) {
            this.options.audioTracks = options.audioTracks;
            this._buildAudioTracks();
        }

        this._initHLS();

        if (savedTime > 0 && this.hls) {
            this.hls.on(Hls.Events.MANIFEST_PARSED, () => {
                this.video.currentTime = savedTime;
            });
        }
    }

    destroy() {
        if (this.hls) {
            this.hls.destroy();
            this.hls = null;
        }
        clearTimeout(this.controlsTimeout);
        this.container.innerHTML = '';
        this.container.classList.remove('plex-player', 'controls-visible', 'playing', 'buffering');
    }
}

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PlexPlayer;
}
