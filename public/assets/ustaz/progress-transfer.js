(function (root) {
  'use strict';
  const WIDTH = 32, PASS = 98, LIMIT = 4096;
  const FORMAT = 'ustaz-progress', NAME = 'ustaz-progress.json';
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const validLesson = n => Number.isInteger(n) && n >= 0 && n < WIDTH;
  const validScore = n => Number.isInteger(n) && n >= 0 && n <= 100;
  const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  function unlocked(n, done) {
    if (!validLesson(n)) return false;
    for (let i = n >= 28 ? 28 : 0; i < n; i++) if (!done.has(i)) return false;
    if (n >= 28) for (let i = 0; i < 24; i++) if (!done.has(i)) return false;
    return true;
  }
  function provenDone(candidates, scores) {
    const out = new Set();
    for (let i = 0; i < WIDTH; i++) {
      if (candidates.has(i) && scores[i] >= PASS && unlocked(i, out)) out.add(i);
    }
    return out;
  }
  function scoresFrom(v) {
    const best = {};
    if (record(v)) for (let i = 0; i < WIDTH; i++) {
      if (own(v, i) && validScore(v[i])) best[i] = v[i];
    }
    return best;
  }
  function encode(state) {
    const scores = scoresFrom(state?.best);
    const candidates = new Set(Array.isArray(state?.done) ? state.done.filter(validLesson) : []);
    const done = provenDone(candidates, scores);
    const best = Object.fromEntries(Object.entries(scores).filter(([i]) => unlocked(Number(i), done)));
    return JSON.stringify({ format: FORMAT, version: 1, done: [...done], best }, null, 2);
  }
  function decode(source) {
    if (typeof source !== 'string' || source.length > LIMIT) throw Error('size');
    const v = JSON.parse(source.charCodeAt(0) === 0xfeff ? source.slice(1) : source);
    if (!record(v) || Object.keys(v).length !== 4 || !own(v,'format') || !own(v,'version')
      || !own(v,'done') || !own(v,'best') || v.format !== FORMAT || v.version !== 1
      || !Array.isArray(v.done) || v.done.length > WIDTH || !record(v.best)) throw Error('format');
    const done = new Set(v.done);
    if (done.size !== v.done.length || !v.done.every(validLesson)) throw Error('lesson');
    for (const [id, score] of Object.entries(v.best)) {
      if (!/^\d{1,2}$/.test(id) || String(Number(id)) !== id || !validLesson(Number(id)) || !validScore(score)
        || !unlocked(Number(id),done)) throw Error('score');
    }
    if (provenDone(done, v.best).size !== done.size) throw Error('prerequisite');
    return { done: [...done].sort((a,b)=>a-b), best: scoresFrom(v.best) };
  }
  function merge(state, source) {
    const incoming = decode(source);
    const done = new Set(Array.isArray(state?.done) ? state.done.filter(validLesson) : []);
    const best = scoresFrom(state?.best);
    let added = 0, improved = 0;
    for (const i of incoming.done) if (!done.has(i)) { done.add(i); added++; }
    for (const [i, value] of Object.entries(incoming.best)) {
      if (!own(best, i) || value > best[i]) { best[i] = value; improved++; }
    }
    return { state: { ...state, done: [...done].sort((a,b)=>a-b), best }, added, improved };
  }
  function attach({container, getState, applyState, native}) {
    if (!container || typeof getState !== 'function' || typeof applyState !== 'function') return;
    const doc = container.ownerDocument;
    const make = (tag, text) => { const node = doc.createElement(tag); if (text) node.textContent = text; return node; };
    const title = make('strong', 'ئۆگىنىش ئىلگىرىلىشىنى ھۆججەت بىلەن يۆتكەش');
    const info = make('p', 'پەقەت ئۆتكەن دەرس نومۇرى ۋە ئەڭ يۇقىرى سىناق نومۇرى يۆتكىلىدۇ. خاتىرە ۋە مەشىق جاۋابلىرى يۆتكەلمەيدۇ؛ تورغا يوللانمايدۇ.');
    const actions = make('div'); actions.className = 'steps';
    const status = make('p'); status.setAttribute('role', 'status');
    const input = make('input'); input.type = 'file'; input.accept = '.json,application/json'; input.hidden = true;
    const button = label => { const b = make('button', label); b.type = 'button'; actions.append(b); return b; };
    const save = button('ھۆججەت چىقىرىش'), open = button('ھۆججەت تاللاش'), confirm = button('بىرلەشتۈرۈش'), dismiss = button('بىكار قىلىش');
    let pending = null;
    function describe(result) {
      const { added, improved } = result;
      return added + ' يېڭى دەرس، ' + improved + ' يېڭى ياكى يۇقىرى نومۇر.';
    }
    function clear() { pending = null; confirm.hidden = true; dismiss.hidden = true; }
    function showError() { clear(); status.textContent = 'ھۆججەتنى ئوقۇش ياكى ساقلاش مۇمكىن بولمىدى. توغرا ئۆگىنىش ھۆججىتىنى تاللاڭ.'; }
    function receive(raw) {
      try {
        const result = merge(getState(), raw);
        clear(); pending = raw;
        confirm.hidden = false; dismiss.hidden = false;
        status.textContent = describe(result) + ' خالىسىڭىز بىرلەشتۈرۈڭ. بۇرۇنقى نەتىجە تۆۋەنلىمەيدۇ.';
        confirm.focus();
      } catch { showError(); }
    }
    save.onclick = () => {
      try {
        const raw = encode(getState());
        if (native) { native.exportProgress(raw); return; }
        const url = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
        const link = make('a'); link.href = url; link.download = NAME;
        doc.body.append(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      } catch { showError(); }
    };
    open.onclick = () => {
      clear(); status.textContent = '';
      try { if (native) native.importProgress(); else input.click(); }
      catch { showError(); }
    };
    input.onchange = async () => {
      const file = input.files && input.files[0]; input.value = '';
      if (!file) return;
      try { if (file.size > LIMIT) throw Error('size'); receive(await file.text()); }
      catch { showError(); }
    };
    confirm.onclick = () => {
      if (pending === null) return;
      try {
        const result = merge(getState(), pending);
        if (applyState(result.state) === false) throw Error('storage');
        clear(); status.textContent = 'بىرلەشتۈرۈلدى: ' + describe(result);
      } catch { showError(); }
    };
    dismiss.onclick = () => { clear(); status.textContent = 'بىرلەشتۈرۈلمىدى.'; open.focus(); };
    if (native) {
      root.UstazReceiveProgress = receive;
      root.UstazProgressPickerResult = ok => {
        if (ok) status.textContent = 'ئۆگىنىش ھۆججىتى ساقلاندى.';
        else showError();
      };
    }
    clear(); container.append(title, info, actions, input, status);
  }
  const api = { encode, decode, merge, attach };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UstazProgressTransfer = api;
}(typeof window === 'undefined' ? globalThis : window));
