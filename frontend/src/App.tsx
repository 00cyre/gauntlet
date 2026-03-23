import { useState, useEffect, useCallback, useRef } from 'react';

interface Game {
  title: string;
  uris: string[];
  fileSize: string;
  uploadDate: string;
}

interface Source {
  id: string;
  name: string;
  url: string;
}

const PAGE_SIZE = 50;

function relativeTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  const now = Date.now();
  const diff = now - date.getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

function gradientForTitle(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = title.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 40) % 360;
  return `linear-gradient(135deg, hsl(${h1}, 60%, 25%), hsl(${h2}, 50%, 15%))`;
}

function GameCard({ game, onClick }: { game: Game; onClick: () => void }) {
  const [cover, setCover] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/artwork?title=${encodeURIComponent(game.title)}`)
      .then(r => r.json())
      .then(data => {
        if (!cancelled && data.cover) setCover(data.cover);
        else if (!cancelled) setFailed(true);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [game.title]);

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    game.uris.forEach(uri => window.open(uri));
  };

  return (
    <div className="game-card" onClick={onClick}>
      {cover && !failed ? (
        <img className="card-cover" src={cover} alt={game.title} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="card-placeholder" style={{ background: gradientForTitle(game.title) }}>
          {game.title.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="card-info">
        <div className="card-title" title={game.title}>{game.title}</div>
        <div className="card-meta">
          {game.fileSize && <span className="card-size">{game.fileSize}</span>}
          <button className="card-download" onClick={handleDownload}>Download</button>
        </div>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="skeleton-card">
      <div className="skeleton-cover" />
      <div className="skeleton-info">
        <div className="skeleton-line" />
        <div className="skeleton-line" />
      </div>
    </div>
  );
}

function GameModal({ game, onClose }: { game: Game; onClose: () => void }) {
  const [artwork, setArtwork] = useState<{ cover: string; background: string }>({ cover: '', background: '' });

  useEffect(() => {
    fetch(`/api/artwork?title=${encodeURIComponent(game.title)}`)
      .then(r => r.json())
      .then(data => setArtwork({ cover: data.cover || '', background: data.background || '' }))
      .catch(() => {});
  }, [game.title]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const displayImage = artwork.background || artwork.cover;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        {displayImage ? (
          <img className="modal-cover" src={displayImage} alt={game.title} />
        ) : (
          <div className="modal-placeholder" style={{ background: gradientForTitle(game.title) }}>
            {game.title.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="modal-body">
          <div className="modal-title">{game.title}</div>
          <div className="modal-meta">
            {game.fileSize && <span>Size: {game.fileSize}</span>}
            {game.uploadDate && <span>Uploaded: {relativeTime(game.uploadDate)}</span>}
          </div>
          <div className="modal-links">
            {game.uris.map((uri, i) => (
              <button key={i} className="modal-link-btn" onClick={() => window.open(uri)}>
                Download Link {game.uris.length > 1 ? i + 1 : ''}
              </button>
            ))}
          </div>
          <button className="modal-close" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [sources, setSources] = useState<Source[]>([]);
  const [selectedSource, setSelectedSource] = useState('fitgirl');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filtered, setFiltered] = useState<Game[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    fetch('/api/sources').then(r => r.json()).then(setSources).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setVisibleCount(PAGE_SIZE);
    const src = selectedSource === 'all' ? '' : selectedSource;
    fetch(`/api/games?source=${src}`)
      .then(r => r.json())
      .then(data => {
        setGames(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedSource]);

  useEffect(() => {
    if (!query) {
      setFiltered(games);
    } else {
      const lower = query.toLowerCase();
      setFiltered(games.filter(g => g.title.toLowerCase().includes(lower)));
    }
    setVisibleCount(PAGE_SIZE);
  }, [query, games]);

  const handleSearch = useCallback((value: string) => {
    setQuery(value);
  }, []);

  const onSearchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => handleSearch(value), 300);
  };

  const visible = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <>
      <header className="header">
        <div className="logo">Gauntlet</div>
        <select
          className="source-select"
          value={selectedSource}
          onChange={e => setSelectedSource(e.target.value)}
        >
          {sources.map(s => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
          <option value="all">All Sources</option>
        </select>
        <input
          className="search-bar"
          type="text"
          placeholder="Search games..."
          onChange={onSearchInput}
        />
      </header>

      {loading ? (
        <div className="game-grid">
          {Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="status-msg">No games found.</div>
      ) : (
        <>
          <div className="game-grid">
            {visible.map((game, i) => (
              <GameCard key={`${game.title}-${i}`} game={game} onClick={() => setSelectedGame(game)} />
            ))}
          </div>
          {hasMore && (
            <div className="load-more-wrap">
              <button className="load-more-btn" onClick={() => setVisibleCount(c => c + PAGE_SIZE)}>
                Load More ({filtered.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}

      {selectedGame && <GameModal game={selectedGame} onClose={() => setSelectedGame(null)} />}
    </>
  );
}
