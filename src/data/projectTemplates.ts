import type { ProjectBlueprint } from '../types';

export const LEGACY_PROJECT_BLUEPRINTS: ProjectBlueprint[] = [
  {
    id: 'proj-1',
    title: 'كۆپ ئىقتىدارلىق شەخسىي ئەقلىي ياردەمچى (Universal AI Assistant)',
    category: 'fullstack',
    description: 'React 19 + Tailwind CSS + Express + Gemini 3.7 Flash ئاساسىدىكى تولۇق كۆپ تىللىق ياردەمچى سىستېما.',
    techStack: ['React 19', 'TypeScript', 'Express', 'Tailwind CSS v4', 'Gemini 3.7 Flash'],
    status: 'in-progress',
    files: [
      {
        path: 'src/App.tsx',
        language: 'typescript',
        content: `// Main Universal Assistant App
import React from 'react';
export default function App() {
  return <div className="p-6">Smart Assistant Hub Active</div>;
}`,
      },
      {
        path: 'server.ts',
        language: 'typescript',
        content: `// Backend Gemini AI Proxy Server
import express from 'express';
const app = express();
app.listen(3000, () => console.log('Server online'));`,
      },
    ],
  },
  {
    id: 'proj-2',
    title: 'تېز سۈرئەتلىك بىلىم ئامبىرى & RAG ھۆججەت سىستېمىسى',
    category: 'ai-agent',
    description: 'ئۆزىڭىزنىڭ ھۆججەتلىرىنى يەرلىكتە يۈكلەپ، Gemini ئارقىلىق دەل جاۋاب ئىزدەيدىغان سىستېما.',
    techStack: ['Vector Embeddings', 'IndexedDB', 'React', 'Gemini API'],
    status: 'planned',
    files: [
      {
        path: 'src/lib/rag.ts',
        language: 'typescript',
        content: `// RAG semantic search helper
export async function queryDocument(doc: string, question: string) {
  // query logic
}`,
      },
    ],
  },
];

export const INITIAL_PROJECT_BLUEPRINTS: ProjectBlueprint[] = [
  {
    id: 'proj-1',
    title: 'يەرلىك ياردەمچى تور ئەپى (Local Assistant)',
    category: 'fullstack',
    description: 'Node.js، HTML ۋە JavaScript بىلەن ئىشلەيدىغان ئاددىي يەرلىك ياردەمچى. سۆز ساناش ۋە سىناق API؛ ھەقىقىي AI مودېلى ئەمەس.',
    techStack: ['Node.js 24', 'TypeScript', 'HTML', 'JavaScript'],
    status: 'planned',
    files: [
      { path: 'README.md', language: 'markdown', content: `# Local Assistant / يەرلىك ياردەمچى
Node.js 24 لازىم. بارلىق ھۆججەتلەرنى نامى ۋە يولى بويىچە بىر قىسقۇچقا ساقلاڭ.
Run: node server.ts
Open http://127.0.0.1:3000 in your browser.
Enter text and click Count words. Stop with Ctrl+C.
No AI, account, API key, external requests, or package install.
Practice: add a new deterministic text operation and test empty input.
` },
      { path: 'server.ts', language: 'typescript', content: String.raw`import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const server = createServer(async (req, res) => {
  if (req.method !== 'GET') {
    res.writeHead(405, { Allow: 'GET' }); res.end(); return;
  }
  if (req.url === '/') {
    try {
      const html = await readFile(new URL('./index.html', import.meta.url));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    } catch { res.writeHead(500); res.end('Missing index.html'); }
    return;
  }
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', mode: 'local-rule-based' })); return;
  }
  res.writeHead(404); res.end('Not found');
});
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port');
server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  if (address && typeof address === 'object') console.log('http://127.0.0.1:' + address.port);
});
` },
      { path: 'index.html', language: 'html', content: String.raw`<!doctype html>
<html lang="ug" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>يەرلىك ياردەمچى</title>
<style>
body{font:18px system-ui;max-width:42rem;margin:2rem auto;padding:1rem}
textarea{display:block;width:100%;box-sizing:border-box;min-height:8rem;font:inherit}
button{padding:.7rem;font:inherit;margin-block:1rem}
</style>
<h1>يەرلىك ياردەمچى</h1>
<p>بۇ سۆز ساناش مىسالى، AI مودېلى ئەمەس.</p>
<label for="text">تېكىست</label>
<textarea id="text"></textarea>
<button id="count">سۆز ساناش / Count words</button>
<p id="result" role="status" aria-live="polite"></p>
<script>
document.getElementById('count').onclick = () => {
  const text = document.getElementById('text').value.trim();
  const count = text ? text.split(/\s+/u).length : 0;
  document.getElementById('result').textContent = String(count);
};
</script>
</html>
` },
    ],
  },
  {
    id: 'proj-2',
    title: 'مەنبەدىن ئىزدەش (RAG Retrieval Starter)',
    category: 'ai-agent',
    description: 'ھۆججەتتىن ئاچقۇچلۇق سۆز بىلەن مۇناسىۋەتلىك قۇرلارنى تېپىش ۋە مەنبە كۆرسىتىش. مودېل، ۋېكتور ئامبىرى ياكى تور تەلەپ قىلمايدۇ.',
    techStack: ['Node.js 24', 'TypeScript', 'Keyword retrieval'],
    status: 'planned',
    files: [
      { path: 'README.md', language: 'markdown', content: `# Retrieval starter / مەنبەدىن ئىزدەش
Node.js 24 لازىم. ھۆججەتلەرنى كۆرسىتىلگەن يول بويىچە ساقلاڭ.
Run: node --test rag.test.ts
Try: node demo.ts "سۈنئىي ئەقىل"
Try a missing word; expect "No matching lines".
The function returns excerpts and line numbers, not a generated answer.
This is keyword retrieval, not semantic embeddings, a full RAG system or an AI agent.
Practice: add an example line to demo.ts and compare matching vs missing queries.
` },
      { path: 'src/lib/rag.ts', language: 'typescript', content: String.raw`export type Hit = { line: number; text: string; score: number };
function words(value: string): string[] {
  return value.normalize('NFKC').replace(/\u0640/g, '').toLowerCase()
    .match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
}
export function queryDocument(doc: string, question: string): Hit[] {
  const terms = [...new Set(words(question))];
  if (!terms.length) return [];
  return doc.split(/\r?\n/).map((text, i) => {
    const lineWords = new Set(words(text));
    return { line: i + 1, text, score: terms.filter(t => lineWords.has(t)).length };
  }).filter(hit => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.line - b.line).slice(0, 3);
}
` },
      { path: 'demo.ts', language: 'typescript', content: String.raw`import { queryDocument } from './src/lib/rag.ts';
const document = [
  'سۈنئىي ئەقىل سانلىق مەلۇماتتىن ئۆگىنىدۇ.',
  'Python پروگرامما تىلى.',
  'مەنبە ۋە قۇر نومۇرىنى تەكشۈرۈڭ.'
].join('\n');
const hits = queryDocument(document, process.argv.slice(2).join(' '));
console.log(hits.length ? JSON.stringify(hits, null, 2) : 'No matching lines');
` },
      { path: 'rag.test.ts', language: 'typescript', content: String.raw`import { test } from 'node:test';
import assert from 'node:assert/strict';
import { queryDocument } from './src/lib/rag.ts';
test('evidence and missing evidence', () => {
  const doc = 'Python programming\nسۈنئىي ئەقىل\nPython data';
  assert.deepEqual(queryDocument(doc, 'Python').map(hit => hit.line), [1, 3]);
  assert.equal(queryDocument(doc, 'سۈنــــئىي ئەقىل')[0]?.line, 2);
  assert.deepEqual(queryDocument(doc, 'unrelated'), []);
  assert.deepEqual(queryDocument(doc, ' '), []);
});
` },
    ],
  },
];

// Upgrade only exact shipped examples (regardless of object key order); never replace edited user projects.
function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, part]) => [key, stableValue(part)]));
  }
  return value;
}
export function upgradeProjectTemplates(projects: ProjectBlueprint[]): ProjectBlueprint[] {
  return projects.map(project => {
    const i = LEGACY_PROJECT_BLUEPRINTS.findIndex(old => JSON.stringify(stableValue(old)) === JSON.stringify(stableValue(project)));
    return i === -1 ? project : INITIAL_PROJECT_BLUEPRINTS[i];
  });
}
