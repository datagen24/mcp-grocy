# Icon Creation and Local Testing Instructions

## Icon Conversion (SVG → PNG)

I've created `icon.svg` which needs to be converted to `icon.png` (256x256) for HomeAssistant.

### Option 1: Using ImageMagick (Recommended)
```bash
# Install ImageMagick if not already installed
# macOS: brew install imagemagick
# Linux: sudo apt-get install imagemagick

# Convert SVG to PNG
convert -background none -resize 256x256 icon.svg icon.png
```

### Option 2: Using Inkscape
```bash
# Install Inkscape if not already installed
# macOS: brew install --cask inkscape

# Convert SVG to PNG
inkscape icon.svg --export-type=png --export-filename=icon.png --export-width=256 --export-height=256
```

### Option 3: Using rsvg-convert
```bash
# Install librsvg if not already installed
# macOS: brew install librsvg
# Linux: sudo apt-get install librsvg2-bin

# Convert SVG to PNG
rsvg-convert -w 256 -h 256 icon.svg -o icon.png
```

### Option 4: Online Tool
- Upload `icon.svg` to https://cloudconvert.com/svg-to-png
- Set dimensions to 256x256
- Download as `icon.png`

### Verify the Icon
```bash
# Check dimensions
file icon.png
# Should show: PNG image data, 256 x 256

# macOS: Preview the icon
open icon.png

# Linux: Preview with default viewer
xdg-open icon.png
```

## Local Testing Setup

### Test Build Process

#### 1. Local Docker Build Test
```bash
# Build the add-on locally using Docker
docker build \
  --build-arg BUILD_FROM="ghcr.io/home-assistant/amd64-base:3.23" \
  -t local/mcp-grocy-test:latest \
  .

# Verify build succeeded
docker images | grep mcp-grocy-test
```

#### 2. Test Run Locally
```bash
# Create test environment file
cat > .env.test << 'EOF'
GROCY_BASE_URL=http://your-grocy-instance:9283
GROCY_API_KEY=your_test_api_key_here
GROCY_ENABLE_SSL_VERIFY=false
REST_RESPONSE_SIZE_LIMIT=10000
ENABLE_HTTP_SERVER=true
HTTP_SERVER_PORT=8080
EOF

# Run container locally
docker run --rm -it \
  --env-file .env.test \
  -p 8080:8080 \
  local/mcp-grocy-test:latest

# Test the HTTP endpoint (in another terminal)
curl http://localhost:8080/
```

#### 3. Verify S6-Overlay Services
```bash
# Check if S6 services are running correctly
docker run --rm -it \
  --env-file .env.test \
  local/mcp-grocy-test:latest \
  bash

# Inside container:
s6-rc -a list
# Should show app service running

# Check logs
cat /run/s6/legacy-services/app/log/main/current
```

### Test Multi-Architecture Builds

#### Test ARM64 Build (if on Mac with Apple Silicon)
```bash
# Build for ARM64
docker build \
  --build-arg BUILD_FROM="ghcr.io/home-assistant/aarch64-base:3.23" \
  --platform linux/arm64 \
  -t local/mcp-grocy-test:arm64 \
  .
```

#### Test AMD64 Build
```bash
# Build for AMD64
docker build \
  --build-arg BUILD_FROM="ghcr.io/home-assistant/amd64-base:3.23" \
  --platform linux/amd64 \
  -t local/mcp-grocy-test:amd64 \
  .
```

## HomeAssistant Server Deployment

### SSH Deployment Process

#### 1. Setup SSH Access to HA Server
```bash
# Test SSH connection
ssh root@your-ha-server.local

# If using SSH keys (recommended):
ssh-copy-id root@your-ha-server.local
```

#### 2. Prepare Add-on Repository Structure
```bash
# On your local machine, create add-on repository structure
mkdir -p ha-addon-repo/mcp-grocy
cd ha-addon-repo

# Copy add-on files
cp -r /path/to/mcp-grocy/* mcp-grocy/

# Create repository.yaml
cat > repository.yaml << 'EOF'
name: MCP Grocy Add-ons
url: https://github.com/miguelangel-nubla/mcp-grocy
maintainer: miguelangel-nubla
EOF
```

#### 3. Transfer to HA Server
```bash
# Method A: SCP transfer
scp -r ha-addon-repo/ root@your-ha-server.local:/addons/

# Method B: Rsync (preserves symlinks, more efficient)
rsync -avz --progress ha-addon-repo/ root@your-ha-server.local:/addons/mcp-grocy/
```

#### 4. Build on HA Server
```bash
# SSH into HA server
ssh root@your-ha-server.local

# Navigate to add-ons directory
cd /addons/mcp-grocy/mcp-grocy

# Use HA CLI to build and install
ha addons reload
ha addons install local_mcp-grocy-api
```

#### 5. Configure and Start
```bash
# Set configuration via CLI
ha addons options local_mcp-grocy-api --option grocy_base_url=http://a0d7b954-grocy:80
ha addons options local_mcp-grocy-api --option grocy_api_key=your_api_key

# Start the add-on
ha addons start local_mcp-grocy-api

# Check logs
ha addons logs local_mcp-grocy-api
```

### Alternative: Local Repository Method

#### 1. Create Git Repository
```bash
# Initialize git repo for add-on
cd ha-addon-repo
git init
git add .
git commit -m "Initial add-on repository"

# Push to GitHub (or local Git server)
git remote add origin https://github.com/miguelangel-nubla/ha-addons.git
git push -u origin main
```

#### 2. Add Repository to HA
1. In HomeAssistant UI: Settings → Add-ons → Add-on Store
2. Click three dots (⋮) → Repositories
3. Add repository URL: `https://github.com/miguelangel-nubla/ha-addons`
4. Find "MCP Grocy API" in add-on store
5. Click Install

### Quick Test Checklist

- [ ] Icon converted to PNG (256x256)
- [ ] Local Docker build succeeds
- [ ] Container runs and responds on port 8080
- [ ] S6-Overlay services start correctly
- [ ] Environment variables properly mapped
- [ ] HTTP/SSE endpoints respond
- [ ] Grocy API calls work correctly
- [ ] Logs show no errors
- [ ] Multi-architecture builds tested (aarch64 + amd64)

### Troubleshooting

#### Build Fails
```bash
# Check base image availability
docker pull ghcr.io/home-assistant/amd64-base:3.23

# Verify Dockerfile syntax
docker build --no-cache --progress=plain .
```

#### Service Won't Start
```bash
# Check S6 logs
docker run --rm -it --env-file .env.test local/mcp-grocy-test:latest bash
cat /run/s6-rc/*/run
```

#### Environment Variables Not Working
```bash
# Verify bashio config reading
docker exec -it container_name bashio::config 'grocy_base_url'
```

## Next Steps

1. Convert `icon.svg` to `icon.png` using one of the methods above
2. Test local Docker build
3. Test multi-architecture builds
4. Deploy to HA server via SSH or repository method
5. Monitor logs and validate functionality
