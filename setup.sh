#!/bin/bash

# Setup and publish game-shared package to GitHub Packages

echo "=== Game-Shared Package Setup ==="
echo ""

if [ ! -d ".git" ]; then
    echo "Initializing git repository..."
    git init
    echo "Please provide your GitHub repository URL:"
    read -p "Repository URL: " REPO_URL
    if [ -n "$REPO_URL" ]; then
        git remote add origin "$REPO_URL"
    fi
fi

echo "Installing dependencies..."
npm install
echo ""

echo "Building protocol package..."
npm run build
echo ""

git add .
git commit -m "chore: initial commit of shared protocol package" || true

echo "=== Next Steps ==="
echo "1. Push to GitHub: git push -u origin main"
echo "2. Create version tag: git tag v0.1.0 && git push origin v0.1.0"
echo "3. Install in client: cd /Users/zhouyuan/Develop/wechatgame/NetDemo && npm install"
