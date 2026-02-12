# Authentication Guide

## Create GitHub PAT
Go to GitHub Settings > Developer settings > Personal access tokens
Add scopes: read:packages, write:packages

## Login
pnpm login --registry=https://npm.pkg.github.com --scope=@rangechow

Username: YOUR_GITHUB_USERNAME
Password: YOUR_PAT (not password)

