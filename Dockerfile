# ═══════════════════════════════════════════
# PLEX Streaming Platform - Docker Build
# Multi-stage build for minimal production image
# ═══════════════════════════════════════════

# Stage 1: Dependencies
FROM node:22-alpine AS deps
WORKDIR /app

# Copy package files for layer caching
COPY package.json package-lock.json* ./

# Install production dependencies only
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev

# Stage 2: Production Runner
FROM node:22-alpine AS runner
WORKDIR /app

# Install FFmpeg for video transcoding
RUN apk add --no-cache ffmpeg

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DB_PATH=./database/plex.db
ENV MEDIA_PATH=./media
ENV THUMBNAILS_PATH=./thumbnails
ENV UPLOADS_PATH=./uploads

# Create non-root user for security
RUN addgroup -g 1001 -S plex && \
    adduser -S plex -u 1001 -G plex

# Create data directories with correct ownership
RUN mkdir -p database media thumbnails uploads && \
    chown -R plex:plex /app

# Copy production dependencies from deps stage
COPY --from=deps --chown=plex:plex /app/node_modules ./node_modules

# Copy application source
COPY --chown=plex:plex package.json ./
COPY --chown=plex:plex .env* ./
COPY --chown=plex:plex server.js ./
COPY --chown=plex:plex setup.js ./
COPY --chown=plex:plex routes/ ./routes/
COPY --chown=plex:plex public/ ./public/

# Switch to non-root user
USER plex

# Initialize database and seed data on first run
RUN node setup.js

# Expose the server port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/categories || exit 1

# Start the server
CMD ["node", "server.js"]
