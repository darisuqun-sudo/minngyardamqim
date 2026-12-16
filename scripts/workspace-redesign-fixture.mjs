import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OverviewDashboard } from '../src/components/OverviewDashboard.tsx';
import { SiteNavigation } from '../src/components/SiteNavigation.tsx';

const noop = () => {};
const data = {
  setActiveTab: noop, onQuickAsk: noop, onSelectPillar: noop, onOpenMorningBriefing: noop,
  roadmapPhases: [{ tasks: [{ done: true }, { done: false }] }],
  tasks: [{ id: 'task', title: 'A saved task', completed: false }],
  notes: [{ id: 'note', title: 'A saved note', content: 'Do not expose the body on the dashboard.', tags: [] }],
};

for (const lang of ['ug', 'en', 'tr', 'ar']) {
  const html = renderToStaticMarkup(createElement(OverviewDashboard, { ...data, lang }));
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(html, /id="hero-quick-ai-input"/);
  assert.match(html, /id="hero-quick-ai-submit-btn"/);
  assert.equal((html.match(/class="studio-shortcut"/g) || []).length, 3);
  assert.doesNotMatch(html, /Do not expose the body/);
  const nav = renderToStaticMarkup(createElement(SiteNavigation, { lang, activeTab: 'dashboard', onSelectTab: noop }));
  assert.match(nav, /nav-group-0" aria-controls="nav-group-0-items" aria-expanded="true"/);
  assert.match(nav, /id="nav-tab-dashboard" type="button" aria-current="page"/);
}
const css = await fs.readFile(new URL('../src/workspace.css', import.meta.url), 'utf8');
assert.match(css, /@container \(width < 28rem\)/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.match(css, /focus-visible/);
console.log('PASS: four dashboard languages, saved data and privacy, module visibility, navigation and responsive CSS gates.');
