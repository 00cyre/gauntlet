# Gauntlet — Game Launcher Web App

Mobile-friendly web app for browsing and downloading games via magnet links. Same monorepo pattern as claudetree (frontend + backend workspaces).

## Stack
- **Backend**: Node.js + Express + TypeScript (port 3001)
- **Frontend**: Vite + React + TypeScript (port 5173)
- **Styling**: Plain CSS — dark theme, mobile-first, clean grid layout

---

## Backend (`backend/`)

### Routes

#### `GET /api/sources`
Returns list of available sources:
```json
[
  { "id": "fitgirl", "name": "FitGirl Repacks", "url": "https://hydralinks.cloud/sources/fitgirl.json" },
  { "id": "steamrip", "name": "SteamRip", "url": "https://hydralinks.cloud/sources/steamrip.json" }
]
```

#### `GET /api/games?source=fitgirl&q=cyberpunk`
- Fetches the source JSON from hydralinks.cloud (server-side, bypasses CORS/Cloudflare)
- Sends a browser-like User-Agent header to avoid Cloudflare blocks
- Caches each source in memory for 30 minutes
- Filters by query `q` if provided (case-insensitive title match)
- Returns array of game objects: `{ title, uris, fileSize, uploadDate }`

#### `GET /api/artwork?title=Cyberpunk+2077`
- First tries Steam store search to get appid:
  `https://store.steampowered.com/api/storesearch/?term={title}&cc=US&l=english`
  Then fetches cover from Steam CDN:
  `https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900_2x.jpg`
- If Steam lookup fails, try Hydra public API:
  `https://api.hydralauncher.gg/games/steam/{appid}/assets`
- If env var `STEAMGRIDDB_API_KEY` is set, also try SteamGridDB as fallback:
  - Search: `GET https://www.steamgriddb.com/api/v2/search/autocomplete/{title}` Bearer token
  - Grid: `GET https://www.steamgriddb.com/api/v2/grids/game/{id}?dimensions=600x900`
- Cache results in memory for 24 hours by title
- Return: `{ cover: "url", background: "url", title: "string" }`

---

## Frontend (`frontend/`)

### Layout
- Header: "Gauntlet" logo + source selector dropdown (FitGirl, SteamRip, All)
- Search bar (debounced 300ms, filters locally once loaded)
- Game grid — responsive CSS grid, 2 cols on mobile, 4-5 on desktop

### Game Card
- Cover art (lazy loaded via loading="lazy", fallback = gradient placeholder with first letter of title)
- Game title (truncated)
- File size badge
- "Download" button — opens ALL uris for that game via window.open(uri) so the device handles magnet links

### Game Detail Modal (click card)
- Larger cover art or background image
- Full title, file size, upload date (relative: "2 days ago")
- All download links listed, each clickable to open magnet

### UX
- Mobile-first, works on 7" Android screen
- Touch-friendly tap targets (min 44px height)
- Loading skeleton cards while fetching
- Infinite scroll OR load-more button (50 per page)
- No login required
- Graceful degradation: no artwork = colored gradient placeholder

---

## Root package.json
```json
{
  "name": "gauntlet",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "workspaces": ["frontend", "backend"],
  "scripts": {
    "dev": "concurrently \"npm run dev -w backend\" \"npm run dev -w frontend\"",
    "install:all": "npm install"
  },
  "devDependencies": {
    "concurrently": "^9.1.0",
    "typescript": "^5.7.0"
  }
}
```

## backend/.env.example
```
STEAMGRIDDB_API_KEY=your_key_here
PORT=3001
```

## README.md
Short readme: what it is, how to run (npm install && npm run dev from root), env vars, how to add sources.

---

Build everything fully working. Run npm install after creating package.json files. Make sure `npm run dev` from root starts both frontend and backend.
