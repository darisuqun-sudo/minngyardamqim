import 'dotenv/config';
import path from 'node:path';
import express from 'express';

async function start() {
  if (path.basename(process.argv[1] || '') === 'server.cjs') process.env.NODE_ENV = 'production';
  const { app } = await import('../server');
  const production = process.env.NODE_ENV === 'production';
  const course = path.join(process.cwd(), production ? 'dist' : 'public', 'assets', 'ustaz');
  app.get(/^\/ustaz(?:\/learn)?\/$|^\/ustaz$/, (req, res) => {
    const queryAt = req.originalUrl.indexOf('?');
    res.redirect(308, '/ustaz/learn' + (queryAt < 0 ? '' : req.originalUrl.slice(queryAt)));
  });
  app.get(/^\/ustaz\/learn$/, (_req, res) => res.sendFile(path.join(course, 'index.html')));
  const prompts = path.join(path.dirname(course), 'prompt');
  app.get(/^\/prompt\/learn$/, (_req, res) => res.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; script-src-attr 'none'").set('Content-Security-Policy-Report-Only', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; script-src-attr 'none'").set('Referrer-Policy','no-referrer').sendFile(path.join(prompts, 'index.html')));
  app.get(/^\/prompt\/sw\.js$/, (_req, res) => res.set('Cache-Control','no-cache').sendFile(path.join(prompts, 'sw.js')));
  app.get(/^\/ustaz\/projects$/, (_req, res) => res.sendFile(path.join(course, 'projects.html')));
  app.get(/^\/ustaz\/(manifest\.webmanifest|sw\.js|icon-192\.png|icon-512\.png|progress-transfer\.js)$/, (req, res) => {
    const name = path.basename(req.path);
    if (name === 'sw.js') res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(course, name));
  });
  app.get(/^\/admin\/?$/, (_req, res) => res.status(404).type('text').send('Not found'));
  app.use((req, res, next) => {
    if (/^\/yusuf\/?$/.test(req.path)) {
      res.set('Cache-Control', 'no-store');
      res.set('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist, { index: false }));
    app.get(['/', '/yusuf'], (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, process.env.HOST || '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${port}`);
  });
  server.on('error', (error: NodeJS.ErrnoException) => {
    console.error('Could not listen on port', port, error.code);
    process.exitCode = 1;
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

void start().catch(() => {
  console.error('Failed to start server');
  process.exitCode = 1;
});
