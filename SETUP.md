# Prep — Deploy to GitHub Pages

## Quick Setup (5 minutes)

### 1. Create a GitHub repo

Go to https://github.com/new and create a new repository called `prep` (public or private — both work with GitHub Pages).

### 2. Push the code

Open Terminal, `cd` into this folder, and run:

```bash
cd /path/to/prep-github
git init
git add -A
git commit -m "Initial commit — Prep interview app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/prep.git
git push -u origin main
```

### 3. Enable GitHub Pages

1. Go to your repo on GitHub → **Settings** → **Pages**
2. Under "Source", select **Deploy from a branch**
3. Branch: **main**, folder: **/ (root)**
4. Click **Save**
5. Wait 1-2 minutes for the deploy

### 4. Your URL

Your app will be live at:
```
https://YOUR_USERNAME.github.io/prep/
```

### 5. Install on iPhone

1. Open Safari on your iPhone
2. Go to `https://YOUR_USERNAME.github.io/prep/`
3. Tap the **Share** button (box with arrow)
4. Tap **Add to Home Screen**
5. Name it "Prep" and tap **Add**

The app will now work offline — the Service Worker caches everything on first visit.

## Updating Content

Edit `content/topics.json`, commit, and push. The Service Worker will pick up changes next time you open the app with internet access.

## How Offline Works

The Service Worker uses a **cache-first** strategy:
- On first visit, it downloads and caches all files
- On subsequent visits, it serves from cache instantly
- In the background, it checks for updates
- If you're offline, it serves everything from cache
- Topics are also backed up to localStorage as a safety net

This is much more reliable than the old single-HTML approach because:
- GitHub Pages gives iOS a real HTTPS origin (not localhost)
- iOS doesn't aggressively purge Service Worker caches for real domains
- The SW properly caches each file individually
