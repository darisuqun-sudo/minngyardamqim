import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';

process.env.GEMINI_API_KEY = '';
delete process.env.APP_RUNTIME;
const { default: handler } = await import('../api/index.js');

const server = http.createServer(handler);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
try {
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, payload) => fetch(base + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
  });
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.equal(health.headers.get('x-powered-by'), null);
  assert.equal((await health.json()).hasApiKey, false);
  const unavailable = await post('/api/chat', { messages: [{role: 'user', content: 'Fixture greeting'}] });
  assert.equal(unavailable.status, 503);
  assert.equal('reply' in await unavailable.json(), false);
  assert.equal((await post('/api/code/run-python', {})).status, 410);
  assert.equal((await post('/api/analyze-web-article', { url: 'https://example.com/' })).status, 400);
  assert.equal((await post('/api/analyze-web-article', { articleText: 'Example article.' })).status, 503);
  assert.equal((await post('/api/image/generate', {prompt: 'Example.', aspectRatio: 'not-a-ratio'})).status, 400);
  assert.equal((await post('/api/image/generate', {prompt: 'Example.', aspectRatio: '1:1'})).status, 503);
  assert.equal((await fetch(base + '/api/unknown')).status, 404);
  for (const path of ['.dockerignore', 'DEPLOYMENT_GUIDE.md', 'src/components/ImageStudioView.tsx', 'src/components/LiveCanvasSandbox.tsx']) {
    const contents = await readFile(path, 'utf8');
    assert.doesNotMatch(contents, /AQ\.[a-zA-Z0-9_-]{30,}|dangerouslySetInnerHTML|allow-scripts allow-modals allow-same-origin/);
  }
  console.log('PASS: release health, API headers, disabled server execution, article and image errors, JSON 404, and defensive source checks.');
} finally {
  await new Promise((resolve) => server.close(resolve));
}
