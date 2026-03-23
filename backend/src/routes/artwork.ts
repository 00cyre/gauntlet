import { Router, Request, Response } from 'express';

export const artworkRouter = Router();

interface ArtworkResult {
  cover: string;
  background: string;
  title: string;
}

interface ArtworkCache {
  data: ArtworkResult;
  timestamp: number;
}

const cache = new Map<string, ArtworkCache>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function searchSteam(title: string): Promise<{ appid: number; name: string } | null> {
  try {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(title)}&cc=US&l=english`;
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) return null;
    const data = await res.json() as any;
    if (data.items && data.items.length > 0) {
      return { appid: data.items[0].id, name: data.items[0].name };
    }
  } catch {}
  return null;
}

async function tryHydraAssets(appid: number): Promise<{ cover: string; background: string } | null> {
  try {
    const res = await fetch(`https://api.hydralauncher.gg/games/steam/${appid}/assets`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) return null;
    const data = await res.json() as any;
    return {
      cover: data.cover || data.grid || '',
      background: data.background || data.hero || '',
    };
  } catch {}
  return null;
}

async function trySteamGridDB(title: string): Promise<{ cover: string } | null> {
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey || apiKey === 'your_key_here') return null;

  try {
    const searchRes = await fetch(
      `https://www.steamgriddb.com/api/v2/search/autocomplete/${encodeURIComponent(title)}`,
      { headers: { Authorization: `Bearer ${apiKey}`, 'User-Agent': USER_AGENT } }
    );
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json() as any;
    if (!searchData.data || searchData.data.length === 0) return null;

    const gameId = searchData.data[0].id;
    const gridRes = await fetch(
      `https://www.steamgriddb.com/api/v2/grids/game/${gameId}?dimensions=600x900`,
      { headers: { Authorization: `Bearer ${apiKey}`, 'User-Agent': USER_AGENT } }
    );
    if (!gridRes.ok) return null;
    const gridData = await gridRes.json() as any;
    if (gridData.data && gridData.data.length > 0) {
      return { cover: gridData.data[0].url };
    }
  } catch {}
  return null;
}

artworkRouter.get('/', async (req: Request, res: Response) => {
  try {
    const title = (req.query.title as string) || '';
    if (!title) {
      res.status(400).json({ error: 'title parameter required' });
      return;
    }

    const cacheKey = title.toLowerCase();
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      res.json(cached.data);
      return;
    }

    let cover = '';
    let background = '';

    // Try Steam
    const steamResult = await searchSteam(title);
    if (steamResult) {
      cover = `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamResult.appid}/library_600x900_2x.jpg`;
      background = `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamResult.appid}/header.jpg`;

      // Try Hydra for better assets
      const hydra = await tryHydraAssets(steamResult.appid);
      if (hydra) {
        if (hydra.cover) cover = hydra.cover;
        if (hydra.background) background = hydra.background;
      }
    }

    // Fallback to SteamGridDB
    if (!cover) {
      const sgdb = await trySteamGridDB(title);
      if (sgdb) cover = sgdb.cover;
    }

    const result: ArtworkResult = { cover, background, title };
    cache.set(cacheKey, { data: result, timestamp: Date.now() });
    res.json(result);
  } catch (err: any) {
    console.error('Error fetching artwork:', err.message);
    res.status(500).json({ error: err.message });
  }
});
