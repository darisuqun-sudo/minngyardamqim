import 'dotenv/config';
import path from 'node:path';
import express from 'express';

async function start() {
  if (path.basename(process.argv[1] || '') === 'server.cjs') process.env.NODE_ENV = 'production';
  const { app } = await import('../server');
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist, { index: false }));
    app.get(['/', '/admin'], (_req, res) => res.sendFile(path.join(dist, 'index.html')));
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
