#!/usr/bin/env bash
set -e

REPO_URL="${DAILY_BRIEF_REPO:-https://github.com/asheshthakur/morningbrief.git}"
INSTALL_DIR="$HOME/MorningBrief"

echo ""
echo "=== Daily Brief Agent Installer (macOS / Linux) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is required (v18+). Install it from https://nodejs.org or via: brew install node"
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "Error: Git is required. Install it via: xcode-select --install"
  exit 1
fi

if [ -d "$INSTALL_DIR/.git" ]; then
  echo "Updating existing installation in $INSTALL_DIR..."
  git -C "$INSTALL_DIR" pull --ff-only
else
  echo "Cloning Daily Brief Agent into $INSTALL_DIR..."
  git clone "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"
if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

echo "Installing dependencies..."
npm install --no-audit --no-fund

echo "Building application..."
npm run build

# Create Desktop launcher for macOS
if [ -d "$HOME/Desktop" ]; then
  LAUNCHER="$HOME/Desktop/Daily Brief.command"
  cat > "$LAUNCHER" <<EOF
#!/usr/bin/env bash
cd "$INSTALL_DIR"
npm run app
EOF
  chmod +x "$LAUNCHER"
  echo "Created Desktop launcher: $LAUNCHER"
fi

echo "Starting Daily Brief Agent..."
npm run app
