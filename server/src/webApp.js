import { existsSync } from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import express from 'express';
import { notFound } from './middleware/notFound.js';

/**
 * Serves the React application built by "npm run build". Used in production only: during
 * development Vite does this work and rebuilds the files after every change.
 *
 * Page and API get one address, so there is no CORS and the login cookie stays strict.
 */
export function createWebApp(folder) {
  const indexFile = path.join(folder, 'index.html');

  // Better a clear message at the start than a white page for the first visitor
  if (!existsSync(indexFile)) {
    throw new Error(`${indexFile} does not exist. Run "npm run build" first`);
  }

  const webApp = express.Router();
  webApp.use(compression());

  // Vite puts a hash of the content into these names: index-B2c8PZZG.js. A changed file gets
  // a new name, so the browser may keep the old one forever and never ask about it again.
  webApp.use(
    '/assets',
    express.static(path.join(folder, 'assets'), { immutable: true, maxAge: '1y' }),
    // Without this line a missing script would be answered with index.html
    notFound,
  );
  webApp.use(express.static(folder, { index: false }));

  // Addresses such as /campaigns/5 exist only inside React Router. The server sends the
  // same page for all of them, and the script on the page decides what to show.
  webApp.get('/{*path}', (req, res, next) => {
    const isApi = /^\/api(\/|$)/i.test(req.path);
    const isFile = path.basename(req.path).includes('.');

    if (isApi || isFile) {
      next();
      return;
    }
    // no-cache means "ask the server every time". This file names the current scripts, so
    // an old copy would look for files that disappeared with the previous version.
    res.set('Cache-Control', 'no-cache');
    res.sendFile(indexFile);
  });

  return webApp;
}
