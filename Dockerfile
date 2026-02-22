# Use official Puppeteer image - has Chromium pre-installed already
FROM ghcr.io/puppeteer/puppeteer:21.6.0

# Set environment variables - skip any download attempts
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable \
    NODE_ENV=production

# Set working directory
WORKDIR /app

# Copy package files first (for layer caching)
COPY package*.json ./

# Install only production deps - chromium already in image so very fast
RUN npm ci --omit=dev

# Copy rest of code
COPY . .

# Expose port
EXPOSE 3000

# Start
CMD ["node", "server.js"]
