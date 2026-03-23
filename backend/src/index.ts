import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { sourcesRouter } from './routes/sources.js';
import { gamesRouter } from './routes/games.js';
import { artworkRouter } from './routes/artwork.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use('/api/sources', sourcesRouter);
app.use('/api/games', gamesRouter);
app.use('/api/artwork', artworkRouter);

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
