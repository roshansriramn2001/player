<div align="center">
  <br />
  <img src="https://img.shields.io/badge/PLEX-Streaming%20Platform-7c3aed?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48cmVjdCB3aWR0aD0iMTAwIiBoZWlnaHQ9IjEwMCIgcng9IjIwIiBmaWxsPSIjN2MzYWVkIi8+PHBvbHlnb24gcG9pbnRzPSIzOCwyNSAzOCw3NSA3OCw1MCIgZmlsbD0id2hpdGUiLz48L3N2Zz4=" alt="Plex" />
  <br /><br />
  <h1>PLEX</h1>
  <p><strong>Open Web Cloud Streaming Platform</strong></p>
  <p>
    A professional-grade, self-hosted video streaming platform with a custom HLS player,<br />
    Netflix-inspired UI, and full backend for video management and transcoding.
  </p>
  <br />
  <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/express-4.x-000000?style=flat-square&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/hls.js-latest-a855f7?style=flat-square" alt="HLS.js" />
  <img src="https://img.shields.io/badge/sqlite-3-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/docker-ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" />
</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Docker Deployment](#docker-deployment)
- [Network Access Guide](#network-access-guide)
- [Uploading Videos](#uploading-videos)
- [API Reference](#api-reference)
- [Player Integration](#player-integration)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Running on Another System (Step-by-Step)](#running-on-another-system-step-by-step)
- [Uploading Videos & Creating HLS Streams](#uploading-videos--creating-hls-streams)
- [Setting Up a CDN for Video Delivery](#setting-up-a-cdn-for-video-delivery)
- [Making Plex Accessible Like Netflix](#making-plex-accessible-like-netflix-public-internet-access)
- [Backend & Database Management](#backend--database-management)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Overview

Plex is a fully self-hosted streaming platform designed to run on your local machine and serve content to any device on your network or the public internet. It features:

- A **standalone, reusable HLS video player** (`plex-player.js`) that can be dropped into any web project
- A **Netflix-style browsing interface** with carousels, fuzzy search, and premium content gating
- A **Node.js backend** with SQLite for metadata, file uploads, and FFmpeg-powered HLS transcoding
- **Adaptive bitrate streaming** that automatically adjusts quality based on network conditions

---

## Features

### Custom Video Player

| Feature | Details |
|:---|:---|
| Adaptive Streaming | HLS.js with 60-second forward buffer for uninterrupted playback |
| Quality Switching | Auto / 360p / 720p / 1080p with seamless position preservation |
| Playback Speed | 0.5x, 0.75x, Normal, 1.25x, 1.5x, 2x, 3x |
| Audio Languages | Dynamic audio track switching with position sync |
| Server Switching | Switch between streaming servers without losing playback position |
| Subtitles | Upload local `.srt` / `.vtt` files (SRT auto-converted to VTT) |
| Volume Control | Horizontal expanding slider on hover |
| Keyboard Shortcuts | Space/K (play), F (fullscreen), M (mute), Arrows (seek/volume) |
| Picture-in-Picture | Native browser PiP support |
| Error Recovery | Automatic recovery from network and media errors |
| Touch Support | Mobile-optimized with tap-to-toggle controls, double-tap fullscreen |

### Browse Interface

- Hero section with featured content
- Top 10, Trending, and category-based carousels
- Premium collection with gold crown badges and lock overlays
- Fuzzy search with Levenshtein distance (tolerates typos)
- Sort by title, duration, date, or rating
- Full mobile-responsive design

### Backend

- RESTful API for video CRUD operations
- FFmpeg HLS transcoding (360p / 720p / 1080p)
- Video and thumbnail upload endpoints
- SQLite database (zero configuration, no external DB server)
- LAN-accessible by default (binds to `0.0.0.0`)

---

## Architecture

```
                     +-------------------+
                     |    Web Browser     |
                     |  (Any device on    |
                     |   network or web)  |
                     +---------+---------+
                               |
                          HTTP / HTTPS
                               |
                     +---------v---------+
                     |   Express Server   |
                     |   (Port 3000)      |
                     +---------+---------+
                               |
              +----------------+----------------+
              |                |                |
     +--------v------+  +-----v------+  +------v-------+
     |  Static Files  |  |  REST API  |  | Media Server |
     |  (public/)     |  | (routes/)  |  | (HLS .m3u8   |
     |  Browse Page   |  | CRUD ops   |  |  .ts files)  |
     |  Watch Page    |  | Upload     |  +--------------+
     |  Player JS/CSS |  | Transcode  |
     +---------------+  +-----+------+
                               |
                        +------v------+
                        |   SQLite    |
                        | (plex.db)   |
                        +-------------+
```

---

## Prerequisites

### Required

| Software | Version | Purpose |
|:---|:---|:---|
| **Node.js** | >= 18.0.0 | Runtime for the backend server |
| **npm** | >= 9.0.0 | Package manager (bundled with Node.js) |

### Optional (for video transcoding)

| Software | Version | Purpose |
|:---|:---|:---|
| **FFmpeg** | >= 5.0 | Transcoding uploaded videos to HLS segments |
| **Docker** | >= 24.0 | Containerized deployment (includes FFmpeg) |

> **Note:** FFmpeg is only needed if you plan to upload and transcode video files through the platform. The player and browsing interface work fully without it.

### Installing FFmpeg

**Windows:**
```powershell
# Using winget
winget install Gyan.FFmpeg

# Or using Chocolatey
choco install ffmpeg

# Verify installation
ffmpeg -version
```

**macOS:**
```bash
brew install ffmpeg
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt update && sudo apt install ffmpeg -y
```

---

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/plex.git
cd plex
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Initialize the Database

This creates the SQLite database, seeds 40 sample videos (30 free + 10 premium), generates placeholder thumbnails, and sets up streaming servers.

```bash
node setup.js
```

**Expected output:**
```
[Setup] Initializing database...
[Setup] Seeding streaming servers...
[Setup] Generating placeholder thumbnails...
[Setup] Seeding video entries...
[Setup] Seeding episodes...
[Setup] Seeded 40 videos with audio tracks and episodes.
[Setup] Database initialized successfully.
```

### 4. Start the Server

```bash
node server.js
```

**Expected output:**
```
  +==========================================+
  |        PLEX Streaming Platform           |
  +==========================================+
  |  Local:   http://localhost:3000          |
  |  Network: http://192.168.1.100:3000     |
  +==========================================+
```

### 5. Open in Browser

Navigate to `http://localhost:3000` to access the platform.

---

## Docker Deployment

Docker is the **recommended approach** for production deployments. It bundles Node.js, FFmpeg, and all dependencies into a single container with zero configuration.

### Option 1: Docker Compose (Recommended)

```bash
# Build and start the container
docker compose up -d

# View logs
docker compose logs -f

# Stop the container
docker compose down
```

The platform will be available at `http://localhost:3000`.

### Option 2: Docker CLI

```bash
# Build the image
docker build -t plex-streaming .

# Run the container
docker run -d \
  --name plex \
  -p 3000:3000 \
  -v plex-database:/app/database \
  -v plex-media:/app/media \
  -v plex-thumbnails:/app/thumbnails \
  -v plex-uploads:/app/uploads \
  --restart unless-stopped \
  plex-streaming
```

### Option 3: Pre-built Image (Docker Hub)

```bash
# Pull and run (if published)
docker run -d \
  --name plex \
  -p 3000:3000 \
  -v plex-database:/app/database \
  -v plex-media:/app/media \
  --restart unless-stopped \
  yourusername/plex-streaming:latest
```

### Docker Volumes

| Volume | Container Path | Purpose |
|:---|:---|:---|
| `plex-database` | `/app/database` | SQLite database (persistent) |
| `plex-media` | `/app/media` | Transcoded HLS video segments |
| `plex-thumbnails` | `/app/thumbnails` | Video thumbnail images |
| `plex-uploads` | `/app/uploads` | Temporary upload storage |

### Docker Environment Variables

| Variable | Default | Description |
|:---|:---|:---|
| `PORT` | `3000` | Server port |
| `HOST` | `0.0.0.0` | Bind address |
| `DB_PATH` | `./database/plex.db` | Database file path |
| `MEDIA_PATH` | `./media` | Media storage directory |
| `NODE_ENV` | `production` | Environment mode |

---

## Network Access Guide

### Access from the Same PC

```
http://localhost:3000
```

### Access from Another Device on the Same Network (LAN)

The server binds to `0.0.0.0` by default, making it accessible to any device on your local network.

**Step 1:** Find your PC's local IP address.

```powershell
# Windows
ipconfig
# Look for "IPv4 Address" under your active network adapter
# Example: 192.168.1.100

# macOS / Linux
ifconfig
# Or: ip addr show
```

**Step 2:** On the other device, open a browser and navigate to:

```
http://192.168.1.100:3000
```

> Replace `192.168.1.100` with your actual IP address. The server prints this URL when it starts.

**Step 3 (if needed):** Allow port 3000 through your firewall.

```powershell
# Windows - Run as Administrator
netsh advfirewall firewall add rule name="Plex Streaming" dir=in action=allow protocol=TCP localport=3000

# Linux
sudo ufw allow 3000/tcp
```

### Access from Outside the Network (Public Internet)

There are three approaches, ordered from simplest to most robust:

---

#### Approach A: Cloudflare Tunnel (Recommended - Free, Persistent, Secure)

Best for long-term, stable public access. Does NOT require opening router ports.

**Step 1:** Install `cloudflared`

```powershell
# Windows
winget install Cloudflare.cloudflared

# macOS
brew install cloudflared

# Linux
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o cloudflared
chmod +x cloudflared
sudo mv cloudflared /usr/local/bin/
```

**Step 2:** Authenticate and create a tunnel

```bash
# Login to Cloudflare (opens browser)
cloudflared tunnel login

# Create a named tunnel
cloudflared tunnel create plex-streaming

# Route your domain to the tunnel
cloudflared tunnel route dns plex-streaming stream.yourdomain.com
```

**Step 3:** Create config file (`~/.cloudflared/config.yml`)

```yaml
tunnel: <your-tunnel-id>
credentials-file: ~/.cloudflared/<your-tunnel-id>.json

ingress:
  - hostname: stream.yourdomain.com
    service: http://localhost:3000
  - service: http_status:404
```

**Step 4:** Start the tunnel

```bash
cloudflared tunnel run plex-streaming
```

Now anyone can access your platform at `https://stream.yourdomain.com`.

---

#### Approach B: ngrok (Quick Setup - Free Tier Has Limits)

Best for quick demos and testing. No domain required.

**Step 1:** Install ngrok

```bash
# Windows
winget install ngrok.ngrok

# macOS
brew install ngrok

# Or download from https://ngrok.com/download
```

**Step 2:** Sign up at [ngrok.com](https://ngrok.com) and add your auth token

```bash
ngrok config add-authtoken <your-token>
```

**Step 3:** Expose your server

```bash
ngrok http 3000
```

ngrok will provide a public URL like `https://abc123.ngrok-free.app`. Share this URL with anyone to give them access.

> **Free tier limitations:** URL changes on every restart, bandwidth is capped.

---

#### Approach C: Port Forwarding (Advanced - Router Access Required)

Direct exposure through your router. Only recommended if you understand networking security.

**Step 1:** Set a static local IP for your PC in router settings (DHCP reservation).

**Step 2:** Forward port 3000 (or 80/443 with a reverse proxy) to your PC's local IP in your router's admin panel.

**Step 3:** Find your public IP:

```bash
curl ifconfig.me
```

**Step 4:** Access from anywhere:

```
http://<your-public-ip>:3000
```

> **Security warning:** Direct port forwarding exposes your machine to the internet. Use a reverse proxy like Nginx or Caddy with HTTPS for production use.

---

### Comparison of Public Access Methods

| Method | Setup Time | Cost | Persistent URL | Security | Best For |
|:---|:---|:---|:---|:---|:---|
| **Cloudflare Tunnel** | 15 min | Free (need domain) | Yes | Excellent | Production, long-term |
| **ngrok** | 2 min | Free (limited) | Paid only | Good | Quick demos, testing |
| **Port Forward** | 10 min | Free | Yes (static IP) | Manual | Full control, advanced users |

---

## Uploading Videos

### Via API

```bash
# Upload a video file for transcoding
curl -X POST http://localhost:3000/api/upload/video \
  -F "video=@/path/to/your-video.mp4" \
  -F "title=My Awesome Video" \
  -F "description=A great video about interesting things" \
  -F "category=Action & Adventure" \
  -F "year=2025" \
  -F "rating=8.5" \
  -F "genres=Action,Thriller"

# Upload a thumbnail
curl -X POST http://localhost:3000/api/upload/thumbnail \
  -F "thumbnail=@/path/to/thumbnail.jpg" \
  -F "video_id=1"
```

### Manual Transcoding with FFmpeg

If you prefer to transcode videos manually before uploading:

```bash
# Create output directory
mkdir -p media/my-video/{360p,720p,1080p}

# Transcode to multiple qualities
ffmpeg -i input.mp4 \
  -filter_complex "[0:v]split=3[v1][v2][v3]; \
    [v1]scale=640:360[v360]; \
    [v2]scale=1280:720[v720]; \
    [v3]scale=1920:1080[v1080]" \
  -map "[v360]" -c:v:0 libx264 -b:v:0 800k -c:a aac -b:a 128k \
    -hls_time 6 -hls_list_size 0 -hls_segment_filename media/my-video/360p/seg_%03d.ts \
    media/my-video/360p/index.m3u8 \
  -map "[v720]" -c:v:1 libx264 -b:v:1 2500k -c:a aac -b:a 128k \
    -hls_time 6 -hls_list_size 0 -hls_segment_filename media/my-video/720p/seg_%03d.ts \
    media/my-video/720p/index.m3u8 \
  -map "[v1080]" -c:v:2 libx264 -b:v:2 5000k -c:a aac -b:a 192k \
    -hls_time 6 -hls_list_size 0 -hls_segment_filename media/my-video/1080p/seg_%03d.ts \
    media/my-video/1080p/index.m3u8
```

Then create a master playlist (`media/my-video/master.m3u8`):

```m3u8
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,NAME="360p"
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720,NAME="720p"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,NAME="1080p"
1080p/index.m3u8
```

Update the video entry in the database:

```bash
curl -X PUT http://localhost:3000/api/videos/1 \
  -H "Content-Type: application/json" \
  -d '{"manifest_path": "/media/my-video/master.m3u8", "status": "ready"}'
```

---

## API Reference

### Videos

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/videos` | List all videos |
| `GET` | `/api/videos?category=Drama` | Filter by category |
| `GET` | `/api/videos?premium=true` | Filter premium only |
| `GET` | `/api/videos?search=shadow&sort=rating` | Search and sort |
| `GET` | `/api/videos/:id` | Get video with audio tracks, episodes, related |
| `POST` | `/api/videos` | Create a new video entry |
| `PUT` | `/api/videos/:id` | Update video metadata |
| `DELETE` | `/api/videos/:id` | Delete a video |

### Sort Parameters

| Value | Description |
|:---|:---|
| `title_asc` | Title A to Z |
| `title_desc` | Title Z to A |
| `newest` | Most recent first |
| `oldest` | Oldest first |
| `duration_asc` | Shortest first |
| `duration_desc` | Longest first |
| `rating` | Highest rated first |

### Other Endpoints

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/categories` | List all video categories |
| `GET` | `/api/servers` | List streaming servers |
| `POST` | `/api/upload/video` | Upload and transcode a video |
| `POST` | `/api/upload/thumbnail` | Upload a thumbnail image |

---

## Player Integration

The Plex Player is a **standalone component** that can be used in any web project independently of the platform.

### Minimal Example

```html
<!DOCTYPE html>
<html>
<head>
    <link rel="stylesheet" href="player/plex-player.css">
    <script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>
</head>
<body>
    <div id="my-player" style="width:100%; max-width:900px;"></div>

    <script src="player/plex-player.js"></script>
    <script>
        const player = new PlexPlayer('#my-player', {
            src: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
            title: 'Demo Video',
            autoplay: false,
            servers: [
                { name: 'Server 1', base_url: '/media' },
                { name: 'Server 2', base_url: 'https://cdn.example.com' }
            ],
            audioTracks: [
                { label: 'English', language: 'en', is_default: 1 },
                { label: 'Spanish', language: 'es', is_default: 0 }
            ],
            onBack: () => window.history.back()
        });
    </script>
</body>
</html>
```

### Player API

```javascript
// Create player
const player = new PlexPlayer('#container', options);

// Control playback
player.play();
player.pause();
player.togglePlay();

// Change settings
player.setVolume(0.8);          // 0 to 1
player.toggleMute();
player.setSpeed(1.5);           // 0.5 to 3
player.setQuality(2);           // level index or -1 for auto
player.setAudioTrack(1);        // track index
player.switchServer(0);         // server index

// Load a new source
player.loadSource('/media/new-video/master.m3u8', {
    resumeAt: 120,              // resume at 2 minutes
    title: 'New Video',
    servers: [...],
    audioTracks: [...]
});

// Fullscreen and PiP
player.toggleFullscreen();
player.togglePiP();

// Cleanup
player.destroy();
```

---

## Project Structure

```
plex/
├── package.json                 # Dependencies and scripts
├── .env                         # Environment configuration
├── server.js                    # Express server entry point
├── setup.js                     # Database initialization and seeding
├── Dockerfile                   # Multi-stage Docker build
├── docker-compose.yml           # Docker Compose configuration
├── .dockerignore                # Docker build exclusions
│
├── database/
│   └── plex.db                  # SQLite database (auto-created)
│
├── public/                      # Static frontend files
│   ├── index.html               # Browse / Home page
│   ├── watch.html               # Video player page
│   ├── css/
│   │   ├── global.css           # Design tokens, fonts, resets
│   │   ├── browse.css           # Browse page styles
│   │   └── watch.css            # Watch page styles
│   ├── js/
│   │   ├── browse.js            # Browse logic + fuzzy search
│   │   └── watch.js             # Watch page + player init
│   ├── player/
│   │   ├── plex-player.css      # Standalone player styles
│   │   └── plex-player.js       # Standalone player engine
│   └── assets/
│       └── icons.svg            # SVG sprite sheet (30+ icons)
│
├── routes/
│   ├── api.js                   # REST API (videos, categories, servers)
│   └── upload.js                # Upload + FFmpeg transcoding
│
├── media/                       # Transcoded HLS output
│   └── {video-id}/
│       ├── master.m3u8
│       ├── 360p/  720p/  1080p/
│
├── thumbnails/                  # Video thumbnail images
└── uploads/                     # Temporary upload storage
```

---

## Configuration

### Environment Variables (`.env`)

```env
PORT=3000          # Server port
HOST=0.0.0.0      # Bind address (0.0.0.0 for LAN access)
DB_PATH=./database/plex.db
MEDIA_PATH=./media
THUMBNAILS_PATH=./thumbnails
UPLOADS_PATH=./uploads
```

### Adding / Updating Content via API

```bash
# Add a new video
curl -X POST http://localhost:3000/api/videos \
  -H "Content-Type: application/json" \
  -d '{
    "title": "New Release",
    "description": "An exciting new film.",
    "category": "Action & Adventure",
    "year": "2025",
    "rating": "8.7",
    "genres": "Action,Drama",
    "is_premium": 0
  }'

# Update an existing video
curl -X PUT http://localhost:3000/api/videos/5 \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated Title", "description": "New description"}'
```

---

## Running on Another System (Step-by-Step)

This section walks you through setting up Plex on a **fresh machine** from scratch.

### Step 1: Install Node.js

Download and install Node.js (v18+) from [nodejs.org](https://nodejs.org/).

```bash
# Verify installation
node --version   # Should show v18.x.x or higher
npm --version    # Should show v9.x.x or higher
```

**Windows users:** If you get `npm.ps1 cannot be loaded`, run this once in an **Admin PowerShell**:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

Or prefix all npm commands with:

```powershell
powershell -ExecutionPolicy Bypass -Command "npm install"
```

### Step 2: Clone & Install

```bash
git clone https://github.com/yourusername/plex.git
cd plex
npm install
```

### Step 3: Initialize the Database

```bash
node setup.js
```

This creates the SQLite database, seeds 40 sample videos (30 free + 10 premium), generates SVG placeholder thumbnails, and configures streaming servers.

### Step 4: Start the Server

```bash
node server.js
```

You'll see the server URLs printed. Open `http://localhost:3000` in your browser.

> **Tip:** Use `npm start` or `npm run dev` as shortcuts (both run `node server.js`).

### Step 5 (Optional): Install FFmpeg

FFmpeg is **only needed** if you plan to upload raw video files and have the server transcode them to HLS. The platform works fully without it for browsing and playing.

```powershell
# Windows
winget install Gyan.FFmpeg

# macOS
brew install ffmpeg

# Linux
sudo apt install ffmpeg -y
```

---

## Uploading Videos & Creating HLS Streams

There are **two approaches** to adding your own video content to Plex.

### Approach A: Upload via API (Automatic Transcoding)

> **Requires FFmpeg installed on the server.**

**1. Upload a video file:**

```bash
curl -X POST http://localhost:3000/api/upload/video \
  -F "video=@/path/to/movie.mp4" \
  -F "title=My Movie" \
  -F "description=An awesome film" \
  -F "category=Action & Adventure" \
  -F "year=2025" \
  -F "rating=8.5" \
  -F "genres=Action,Thriller"
```

**What happens behind the scenes:**
1. The file is saved to `uploads/`
2. A database entry is created with `status: 'processing'`
3. FFmpeg transcodes the video into **3 quality levels** (360p, 720p, 1080p)
4. HLS segments (`.ts`) and playlists (`.m3u8`) are generated in `media/<video-id>/`
5. A master playlist is created at `media/<video-id>/master.m3u8`
6. The database entry is updated to `status: 'ready'`
7. The original upload file is deleted

**2. Upload a thumbnail:**

```bash
curl -X POST http://localhost:3000/api/upload/thumbnail \
  -F "thumbnail=@/path/to/poster.jpg" \
  -F "video_id=41"
```

Supported image formats: `.jpg`, `.jpeg`, `.png`, `.webp`, `.svg`

### Approach B: Manual Transcoding + Database Entry

If you prefer to transcode videos yourself or already have HLS content:

**1. Transcode with FFmpeg:**

```bash
mkdir -p media/my-movie/{360p,720p,1080p}

# 360p
ffmpeg -i input.mp4 -vf scale=640:360 -c:v libx264 -b:v 800k \
  -c:a aac -b:a 128k -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename media/my-movie/360p/seg_%03d.ts \
  media/my-movie/360p/index.m3u8

# 720p
ffmpeg -i input.mp4 -vf scale=1280:720 -c:v libx264 -b:v 2500k \
  -c:a aac -b:a 128k -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename media/my-movie/720p/seg_%03d.ts \
  media/my-movie/720p/index.m3u8

# 1080p
ffmpeg -i input.mp4 -vf scale=1920:1080 -c:v libx264 -b:v 5000k \
  -c:a aac -b:a 192k -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename media/my-movie/1080p/seg_%03d.ts \
  media/my-movie/1080p/index.m3u8
```

**2. Create a master playlist** (`media/my-movie/master.m3u8`):

```m3u8
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,NAME="360p"
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2500000,RESOLUTION=1280x720,NAME="720p"
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080,NAME="1080p"
1080p/index.m3u8
```

**3. Add the video entry to the database:**

```bash
# Create video entry
curl -X POST http://localhost:3000/api/videos \
  -H "Content-Type: application/json" \
  -d '{
    "title": "My Movie",
    "description": "An awesome film",
    "category": "Action & Adventure",
    "year": "2025",
    "rating": "8.5",
    "genres": "Action,Thriller"
  }'
# Note the returned video ID (e.g., 41)

# Set the manifest path and mark as ready
curl -X PUT http://localhost:3000/api/videos/41 \
  -H "Content-Type: application/json" \
  -d '{"manifest_path": "/media/my-movie/master.m3u8", "status": "ready"}'
```

---

## Setting Up a CDN for Video Delivery

For production or public-facing deployments, serving video segments from a **CDN** dramatically improves streaming performance.

### What is a CDN?

A Content Delivery Network caches your HLS video segments (`.ts` files) and playlists (`.m3u8`) on edge servers worldwide, so viewers stream from the closest server instead of your origin machine.

### Option 1: Cloudflare R2 + Workers (Free Tier Available)

**1. Upload your `media/` folder to Cloudflare R2:**

```bash
# Install wrangler CLI
npm install -g wrangler
wrangler login

# Create a bucket
wrangler r2 bucket create plex-media

# Upload all media files
wrangler r2 object put plex-media/my-movie/master.m3u8 --file media/my-movie/master.m3u8
wrangler r2 object put plex-media/my-movie/720p/index.m3u8 --file media/my-movie/720p/index.m3u8
# ... upload all .ts segment files
```

**2. Create a public bucket or Worker to serve files.**

**3. Update the video entry to use the CDN URL:**

```bash
curl -X PUT http://localhost:3000/api/videos/41 \
  -H "Content-Type: application/json" \
  -d '{"manifest_path": "https://cdn.yourdomain.com/my-movie/master.m3u8"}'
```

### Option 2: AWS S3 + CloudFront

```bash
# Upload media to S3
aws s3 sync media/my-movie/ s3://your-bucket/my-movie/ \
  --content-type "application/vnd.apple.mpegurl" \
  --exclude "*" --include "*.m3u8"

aws s3 sync media/my-movie/ s3://your-bucket/my-movie/ \
  --content-type "video/mp2t" \
  --exclude "*" --include "*.ts"

# Create a CloudFront distribution pointing to your S3 bucket
# Then update the video's manifest_path to the CloudFront URL
```

### Option 3: Use Plex's Built-in Server Switching

Plex supports multiple streaming servers. You can configure the CDN as an alternate server in the database:

```bash
# The servers table is seeded with 3 entries by default.
# Update Server 3 to point to your CDN:
sqlite3 database/plex.db "UPDATE servers SET base_url='https://cdn.yourdomain.com' WHERE id=3;"
```

The player UI lets users switch between servers (Local → LAN → CDN) without losing playback position.

### How the Player Uses Manifest Paths

- If `manifest_path` starts with `http`, it's used as an **absolute URL** directly
- If it starts with `/media/`, the player prepends the selected server's `base_url`
- Example: Server base URL `https://cdn.example.com` + manifest `/media/my-movie/master.m3u8` = `https://cdn.example.com/my-movie/master.m3u8`

---

## Making Plex Accessible Like Netflix (Public Internet Access)

By default, Plex only works on your local network. Here's how to make it accessible from **anywhere in the world**.

### Method 1: Cloudflare Tunnel (Recommended — Free, Secure)

No port forwarding needed. Cloudflare handles SSL/HTTPS automatically.

```bash
# 1. Install cloudflared
winget install Cloudflare.cloudflared   # Windows
brew install cloudflared                 # macOS

# 2. Login to Cloudflare
cloudflared tunnel login

# 3. Create a tunnel
cloudflared tunnel create plex-streaming

# 4. Route your domain
cloudflared tunnel route dns plex-streaming stream.yourdomain.com

# 5. Create ~/.cloudflared/config.yml
```

```yaml
tunnel: <your-tunnel-id>
credentials-file: ~/.cloudflared/<your-tunnel-id>.json
ingress:
  - hostname: stream.yourdomain.com
    service: http://localhost:3000
  - service: http_status:404
```

```bash
# 6. Start the tunnel
cloudflared tunnel run plex-streaming
```

Anyone can now access your platform at `https://stream.yourdomain.com`.

### Method 2: ngrok (Quick Testing — 2 Minutes Setup)

```bash
# Install
winget install ngrok.ngrok

# Auth (sign up at ngrok.com)
ngrok config add-authtoken <your-token>

# Expose your server
ngrok http 3000
```

ngrok gives you a URL like `https://abc123.ngrok-free.app`. Share it with anyone.

> **Limitation:** Free tier URL changes on every restart.

### Method 3: VPS Deployment (Full Production)

Deploy Plex on a cloud server (DigitalOcean, AWS, Hetzner, etc.):

```bash
# 1. SSH into your VPS
ssh user@your-server-ip

# 2. Clone and setup
git clone https://github.com/yourusername/plex.git
cd plex && npm install && node setup.js

# 3. Use PM2 for process management
npm install -g pm2
pm2 start server.js --name plex
pm2 startup    # Auto-start on reboot
pm2 save

# 4. Setup Nginx reverse proxy with SSL
sudo apt install nginx certbot python3-certbot-nginx
```

**Nginx config** (`/etc/nginx/sites-available/plex`):

```nginx
server {
    server_name stream.yourdomain.com;
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Increase max upload size for video files
    client_max_body_size 10G;
}
```

```bash
# Enable site and get SSL certificate
sudo ln -s /etc/nginx/sites-available/plex /etc/nginx/sites-enabled/
sudo certbot --nginx -d stream.yourdomain.com
sudo systemctl restart nginx
```

### Method 4: Docker on VPS

```bash
# On your VPS
git clone https://github.com/yourusername/plex.git
cd plex
docker compose up -d
```

Then set up Nginx + SSL as shown in Method 3.

### Public Access Comparison

| Method | Setup | Cost | Persistent URL | SSL/HTTPS | Best For |
|:---|:---|:---|:---|:---|:---|
| **Cloudflare Tunnel** | 15 min | Free (need domain) | ✅ | ✅ Auto | Home server |
| **ngrok** | 2 min | Free (limited) | ❌ Free tier | ✅ | Quick demos |
| **VPS + Nginx** | 30 min | $5-10/mo | ✅ | ✅ Certbot | Full production |
| **Docker on VPS** | 20 min | $5-10/mo | ✅ | ✅ Certbot | Easy deployment |

---

## Backend & Database Management

### Database Schema

Plex uses SQLite (zero-config, single file at `database/plex.db`). Four tables:

| Table | Purpose |
|:---|:---|
| `videos` | All video metadata (title, description, category, rating, manifest path, etc.) |
| `audio_tracks` | Audio language tracks per video (English, Spanish, Japanese, etc.) |
| `servers` | Streaming server configurations (Local, LAN, CDN) |
| `episodes` | Episode data for series-style content |

### Managing Videos via API

```bash
# List all videos
curl http://localhost:3000/api/videos

# Filter by category
curl "http://localhost:3000/api/videos?category=Drama"

# Search + sort
curl "http://localhost:3000/api/videos?search=shadow&sort=rating"

# Get single video (includes audio tracks, episodes, related)
curl http://localhost:3000/api/videos/1

# Create a video
curl -X POST http://localhost:3000/api/videos \
  -H "Content-Type: application/json" \
  -d '{"title":"New Film","category":"Drama","rating":"8.0","year":"2025"}'

# Update a video
curl -X PUT http://localhost:3000/api/videos/1 \
  -H "Content-Type: application/json" \
  -d '{"title":"Updated Title","rating":"9.0"}'

# Delete a video
curl -X DELETE http://localhost:3000/api/videos/1
```

### Direct Database Access

```bash
# Open the database
sqlite3 database/plex.db

# Useful queries
.tables                                    -- List all tables
SELECT id, title, status FROM videos;      -- List videos
SELECT * FROM servers;                     -- List servers
SELECT * FROM audio_tracks WHERE video_id=1;  -- Audio tracks

# Add a CDN server
INSERT INTO servers (name, base_url, is_default, is_active)
VALUES ('CDN Server', 'https://cdn.yourdomain.com', 0, 1);

# Mark a video as premium
UPDATE videos SET is_premium=1 WHERE id=5;

# Reset database (delete and re-seed)
.quit
```

```bash
# To fully reset:
del database\plex.db      # Windows
rm database/plex.db        # Linux/Mac
node setup.js              # Re-create and seed
```

### Environment Variables (`.env`)

```env
PORT=3000                      # Server port
HOST=0.0.0.0                   # Bind address (0.0.0.0 = all interfaces)
DB_PATH=./database/plex.db     # SQLite database location
MEDIA_PATH=./media             # HLS video segments
THUMBNAILS_PATH=./thumbnails   # Video poster images
UPLOADS_PATH=./uploads         # Temporary upload storage
```

### File Storage Layout

```
media/
└── <video-id>/
    ├── master.m3u8          ← Master playlist (lists all qualities)
    ├── 360p/
    │   ├── index.m3u8       ← Quality-specific playlist
    │   ├── segment_000.ts   ← 6-second video chunks
    │   ├── segment_001.ts
    │   └── ...
    ├── 720p/
    │   └── ...
    └── 1080p/
        └── ...

thumbnails/
├── thumb_1.svg              ← Auto-generated placeholder thumbnails
├── thumb_custom.jpg         ← Uploaded custom thumbnails
└── ...
```

---

## Troubleshooting

### "npm.ps1 cannot be loaded" (Windows PowerShell)

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

Or use `node server.js` directly instead of `npm start`.

### Port 3000 Already in Use

```bash
# Change port in .env
PORT=8080

# Or kill existing process — Windows:
netstat -ano | findstr :3000
taskkill /PID <pid> /F

# Linux/Mac:
lsof -i :3000 && kill -9 <pid>
```

### Cannot Access from Other Devices

1. Both devices must be on the same Wi-Fi/network
2. Server must bind to `0.0.0.0` (check `.env` → `HOST=0.0.0.0`)
3. Allow port through firewall:
   ```powershell
   # Windows (Admin)
   netsh advfirewall firewall add rule name="Plex" dir=in action=allow protocol=TCP localport=3000
   ```
4. Use the **Network URL** printed at server startup

### Video Shows "No playback source"

- Sample videos use public demo HLS streams (requires internet)
- For your own videos: ensure `manifest_path` is set and `status` is `'ready'`
- Check: `curl http://localhost:3000/api/videos/<id>` — verify `manifest_path` exists

### Docker Container Won't Start

```bash
docker compose logs -f                    # Check logs
docker compose down                       # Stop
docker compose build --no-cache           # Rebuild
docker compose up -d                      # Restart
```

---

## License

MIT License. See [LICENSE](LICENSE) for details.

---

<div align="center">
  <br />
  <p>Built with Node.js, Express, HLS.js, and SQLite</p>
  <p>Designed for self-hosting on your local network or the public internet</p>
</div>
