import { Router, Request, Response } from 'express';

export const gamesRouter = Router();

interface GameEntry {
  title: string;
  uris: string[];
  fileSize: string;
  uploadDate: string;
}

interface CacheEntry {
  data: GameEntry[];
  timestamp: number;
}

const SOURCES: Record<string, string> = {
  fitgirl: 'https://hydralinks.cloud/sources/fitgirl.json',
  steamrip: 'https://hydralinks.cloud/sources/steamrip.json',
};

const cache = new Map<string, CacheEntry>();
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

async function fetchSource(sourceId: string): Promise<GameEntry[]> {
  const cached = cache.get(sourceId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  const url = SOURCES[sourceId];
  if (!url) throw new Error(`Unknown source: ${sourceId}`);

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!res.ok) throw new Error(`Failed to fetch ${sourceId}: ${res.status}`);

  const raw = await res.json() as any[];
  const data: GameEntry[] = raw.map((g: any) => ({
    title: g.title || '',
    uris: g.uris || [],
    fileSize: g.fileSize || '',
    uploadDate: g.uploadDate || '',
  }));

  cache.set(sourceId, { data, timestamp: Date.now() });
  return data;
}

gamesRouter.get('/', async (req: Request, res: Response) => {
  try {
    const source = (req.query.source as string) || '';
    const q = (req.query.q as string) || '';

    let games: GameEntry[] = [];

    if (source && SOURCES[source]) {
      games = await fetchSource(source);
    } else {
      // Fetch all sources
      const results = await Promise.allSettled(
        Object.keys(SOURCES).map(id => fetchSource(id))
      );
      for (const r of results) {
        if (r.status === 'fulfilled') games.push(...r.value);
      }
    }

    if (q) {
      const lower = q.toLowerCase();
      games = games.filter(g => g.title.toLowerCase().includes(lower));
    }

    res.json(games);
  } catch (err: any) {
    console.error('Error fetching games:', err.message);
    res.status(500).json({ error: err.message });
  }
});
