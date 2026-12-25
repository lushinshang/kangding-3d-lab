FROM node:22-trixie-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

# Install headless Blender and numpy (required for glTF/GLB export)
RUN apt-get update && apt-get install -y --no-install-recommends \
    blender \
    python3-numpy \
    ca-certificates \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace

# Install pinned Node dependencies first for reproducible layer caching
COPY workspace/package.json workspace/package-lock.json ./
RUN npm ci --no-audit --no-fund

# Install Playwright Chromium and its Linux runtime dependencies (SwiftShader capable)
RUN npx playwright install --with-deps chromium

# Copy workspace source (bind-mounted at runtime via docker-compose)
COPY workspace/ ./

EXPOSE 5173

CMD ["npx", "vite", "--host", "0.0.0.0", "--port", "5173"]
