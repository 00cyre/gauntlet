import { Router } from 'express';

export const sourcesRouter = Router();

const SOURCES = [
  { id: 'fitgirl', name: 'FitGirl Repacks', url: 'https://hydralinks.cloud/sources/fitgirl.json' },
  { id: 'steamrip', name: 'SteamRip', url: 'https://hydralinks.cloud/sources/steamrip.json' },
];

sourcesRouter.get('/', (_req, res) => {
  res.json(SOURCES);
});
