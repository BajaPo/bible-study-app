// Bible study notebook: reader, search, notebook pages, devotional tracker.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view'), sheet = $('#sheet');
const prefs = Object.assign({ t: 'bsb', size: 19 }, Store.ls.get('bsn-prefs', {}));
if (!TRANSLATIONS[prefs.t]) prefs.t = 'bsb';
const savePrefs = () => { Store.ls.set('bsn-prefs', prefs); document.documentElement.style.setProperty('--read', prefs.size + 'px'); };

/* ---------- dates (always local) ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const nice = (s, o = { month: 'short', day: 'numeric', year: 'numeric' }) => /^\d{4}-\d\d-\d\d$/.test(s || '') ? day(s).toLocaleDateString('en-US', o) : '';

/* ---------- Bible text ---------- */
const loaded = {}, wanted = {};     // loaded['bsb42'] = John: an array of chapters, each an array of verses
function part(t, p) {
  const k = `${t}-${p + 1}`;
  return wanted[k] ??= fetch(`bible/${k}.json`).then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
    .then(rows => { for (const [b, ch] of rows) (loaded[t + b] ??= []).push(ch); }).catch(e => { delete wanted[k]; throw e; });
}
const book = (t, b) => part(t, PARTS.findLastIndex(s => s <= b)).then(() => loaded[t + b]);
const index = {};
const flat = s => ' ' + s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim() + ' ';
async function allVerses(t, progress) {
  if (index[t]) return index[t];
  let n = 0;
  await Promise.all(PARTS.map((_, p) => part(t, p).then(() => progress?.(Math.round(++n / PARTS.length * 100)))));
  const out = [];
  BOOKS.forEach(b => loaded[t + b.i].forEach((ch, c) => ch.forEach((x, v) => x && out.push({ b: b.i, c: c + 1, v: v + 1, x, f: flat(x) }))));
  return index[t] = out;
}

/* ---------- references ---------- */
function findBook(s, strict) {
  let k = s.toLowerCase().trim().replace(/^(iii|third|3rd)\b/, '3').replace(/^(ii|second|2nd)\b/, '2').replace(/^(i|first|1st)\b/, '1').replace(/[^a-z0-9]/g, '');
  if (!k) return null;
  return BOOKS.find(b => b.key === k) || (strict === 'full' ? (k === 'psalm' ? BOOKS[18] : null) : BOOKS.find(b => b.ab.includes(k))) ||
    (strict ? null : k.length >= (/^\d/.test(k) ? 4 : 3) ? BOOKS.find(b => b.key.startsWith(k)) : null) || null;
}
function makeRef(b, c, v, e) {
  if (b.ch === 1 && c && !v && c > 1) { v = c; c = 1; }
  c = +c || 1; v = +v || 0; e = +e || 0;
  if (c > b.ch) return null;
  return { b: b.i, c, v, e: e > v ? e : 0 };
}
function parseRef(q) {
  const m = q.trim().match(/^((?:[1-3]|i{1,3}|1st|2nd|3rd|first|second|third)?\s*[a-z][a-z. ]*?)\.?\s*(?:(\d{1,3})(?:\s*[:.,\s]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?)?$/i);
  const b = m && findBook(m[1]);
  return b ? Object.assign(makeRef(b, m[2], m[3], m[4]) || {}, { bookOnly: !m[2] }) : null;
}
const name = b => BOOKS[b].name;
const fmt = r => `${r.b === 18 ? 'Psalm' : name(r.b)} ${r.c}${r.v ? ':' + r.v + (r.e ? '–' + r.e : '') : ''}`;
const refHash = r => `read-${BOOKS[r.b].key}-${r.c}${r.v ? '-' + r.v : ''}`;
function findRefs(text) {
  const out = new Map(), re = /(?:\b([1-3]|i{1,3})\s?)?\b([a-z]+(?:\sof\s[a-z]+)?)\.?\s(\d{1,3})(?:\s?:\s?(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?)?/gi;
  for (const m of String(text || '').matchAll(re)) {
    const how = m[4] ? 'ab' : 'full';
    if (!m[4] && !/^[A-Z]/.test(m[2])) continue;
    const b = (m[1] && findBook(m[1] + ' ' + m[2], how)) || findBook(m[2], how) || (m[4] && /\sof\s/i.test(m[2]) ? null : m[4] && findBook(m[2].split(' ').pop(), how));
    const r = b && makeRef(b, m[3], m[4], m[5]);
    if (r) out.set(fmt(r), r);
  }
  return [...out.values()];
}
async function passage(r, t = prefs.t) {
  const ch = (await book(t, r.b))[r.c - 1]; if (!ch) return '';
  if (!r.v) return ch.slice(0, 3).filter(Boolean).join(' ') + (ch.length > 3 ? ' …' : '');
  return ch.slice(r.v - 1, r.e || r.v).filter(Boolean).join(' ');
}
const T = () => TRANSLATIONS[prefs.t][0];

/* ---------- pages you have written ---------- */
const WRITTEN = Object.keys(TYPES);
const typeOf = id => WRITTEN.find(t => id.startsWith(t + '-'));
const TEXT = ['title', 'passage', 'ref', 'source', 'church', 'key', 'notes', 'deeper', 'note', 'body', 'who', 'answers', 'prayer', 'author', 'themes', 'remember', 'quoted', 'sections', 'learn', 'apply', 'observe', 'application', 'ask', 'emph', 'own', 'other', 'what', 'when', 'where', 'why'];
const words = d => TEXT.map(k => d[k]).filter(Boolean).join('\n');
const refCache = new Map();
function refsOf(id, d) {
  const c = refCache.get(id); if (c && c.u === d.updated) return c.r;
  const r = findRefs(words(d)); refCache.set(id, { u: d.updated, r }); return r;
}
const pages = () => [...Store.items].filter(([, d]) => TYPES[d.type]).map(([id, d]) => ({ id, ...d }));
const order = (a, b) => (b.date || b.start || '').localeCompare(a.date || a.start || '') || (b.created || 0) - (a.created || 0);
const label = d => d.type === 'book' ? name(+d.id.slice(5)) : d.type === 'verse' ? d.ref || 'Verse' : d.type === 'quote' ? d.who || 'Quote' : d.title || (d.passage ? d.passage : TYPES[d.type].one);
function preview(d) {
  const skip = d.type === 'quote' ? ['who'] : ['title', 'date', 'source'];
  const t = TEXT.filter(k => !skip.includes(k) && d[k] && d[k] !== label(d)).map(k => d[k]).join(' ');
  const when = nice(d.date || d.start);
  return [when, d.church].filter(Boolean).join(', ') + (when || d.church ? (t ? '. ' : '') : '') + t.slice(0, 180);
}
function row(d, showType) {
  const go = `data-go="e-${esc(d.id)}"`;
  if (d.type === 'verse' || d.type === 'quote') return `<button class="it" ${go}><span class="scripture">${esc(d.type === 'verse' ? d.text || 'Open to add this verse' : d.body)}</span><strong>${esc(label(d))}${d.type === 'verse' && d.t ? ' ' + esc(TRANSLATIONS[d.t]?.[0]) : ''}</strong>${d.note ? `<span>${esc(d.note)}</span>` : ''}</button>`;
  return `<button class="it" ${go}><strong>${esc(label(d))}</strong><span>${showType ? TYPES[d.type].one + '. ' : ''}${esc(preview(d))}</span></button>`;
}
const list = (a, empty, showType) => a.length ? `<div class="list">${a.map(d => row(d, showType)).join('')}</div>` : `<p class="note">${empty}</p>`;
const count = (n, one, many = one + 's') => n ? `${n} ${n === 1 ? one : many}` : '';

/* ---------- moving around ---------- */
let cur = null, depth = 0; const pos = {};
function go(h) { flush(); if (h === cur) return; pos[cur] = scrollY; depth++; location.hash = h; show(h); }
function back(to = 'notebook') { flush(); if (depth > 0) { depth--; history.back(); } else go(to); }
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== cur) { flush(); show(h, true); } });
const TABS = [['today', 'Today', 'home'], ['read', 'Read', 'book'], ['find', 'Find', 'find'], ['notebook', 'Notebook', 'notes'], ['plans', 'Devotionals', 'cal']];
function show(h, returning) {
  cur = h || 'today'; clearPick(); if (!undo) $('#toast').hidden = true;
  const [root, ...rest] = cur.split('-');
  document.body.classList.toggle('editing', root === 'e');
  const tab = { nb: 'notebook', e: 'notebook', options: 'notebook' }[root] || root;
  $('#tabs div').innerHTML = TABS.map(([id, n, i]) => `<button data-tab="${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon(i)}<span>${n}</span></button>`).join('');
  (VIEWS[root] || VIEWS.today)(rest);
  if (root !== 'read' || returning) scrollTo(0, returning ? pos[cur] || 0 : 0);
}
const slice = n => `--p:0 ${-n * 92}px`;
const headBar = (title, sub, n, to) => `<div class="head grad divbg" style="${slice(n)}"><button class="icon back" data-act="back" data-to="${to || 'notebook'}" aria-label="Back">${icon('back')}</button><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
const status = () => ({ connecting: 'Opening your saved pages…', slow: 'Your saved pages are slow to load. What you write is kept here and will upload.', cloud: Store.waiting ? 'Saving…' : 'Saved to your account', local: 'Saved on this device only', error: 'Couldn’t reach your saved pages. New writing is kept on this device and will upload next time.' }[Store.mode]);
const warn = () => ['slow', 'error'].includes(Store.mode) || (Store.mode === 'local' && window.claude?.use) ? `<section class="s" style="padding-bottom:0"><p class="note">${status()}</p></section>` : '';

/* ---------- days ---------- */
const daysDoc = y => Store.get('days-' + y)?.v || {};
const isDone = s => !!daysDoc(s.slice(0, 4))[s];
function toggleDay(s) {
  const id = 'days-' + s.slice(0, 4), d = Store.get(id) || { type: 'days', v: {} };
  Store.save(id, { ...d, v: { ...d.v, [s]: d.v?.[s] ? 0 : 1 } });
}
function planBits(p) {
  if (!p.start || !p.end || p.end < p.start) return null;
  let total = 0, done = 0;
  for (const d = day(p.start), e = day(p.end); d <= e && total < 1100; d.setDate(d.getDate() + 1)) { total++; if (isDone(iso(d))) done++; }
  return { total, done };
}
const planRow = p => { const b = planBits(p); return `<button class="it" data-go="e-${esc(p.id)}"><strong>${esc(label(p))}</strong>${b ? `<div class="meter"><i style="width:${b.done / b.total * 100}%"></i></div><span>${b.done} of ${b.total} days, ends ${nice(p.end)}</span>` : `<span>${p.start ? 'Started ' + nice(p.start) : 'Add start and end dates to track it'}</span>`}</button>`; };
const activePlans = () => Store.list('plan').filter(p => (p.start || '') <= today() && p.start && (!p.end || p.end >= today()));

/* ---------- views ---------- */
const VIEWS = {
  today() {
    const now = new Date(), t = today(), y = now.getFullYear();
    const r = parseRef(DAILY[Math.floor((day(t) - new Date(y, 0, 1)) / 864e5 + .5) % DAILY.length]);
    const sun = new Date(y, now.getMonth(), now.getDate() - now.getDay());
    const week = [...Array(7)].map((_, i) => new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + i));
    const last = Store.get('state')?.read, lastRef = last && hashRef(last);
    const recent = pages().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 5), plans = activePlans();
    const yearN = Object.values(daysDoc(y)).filter(Boolean).length;
    view.innerHTML = `<div class="cover grad"><p>${now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1>Bible Study</h1>
      <blockquote class="scripture" id="daily">&nbsp;</blockquote><button class="link" data-go="${refHash(r)}">Read ${fmt(r)}</button></div>${warn()}${remind()}
      <section class="s"><h2>${lastRef ? 'Keep reading' : 'Start reading'}</h2><button class="btn wide" data-go="${lastRef ? refHash(lastRef) : 'read-john-1'}">${icon('book')} ${lastRef ? fmt(lastRef) : 'John 1'}</button></section>
      <section class="s"><h2>This week’s devotionals</h2><div class="week">${week.map(d => { const s = iso(d); return `<button data-day="${s}" aria-pressed="${isDone(s)}" ${s === t ? 'class="now"' : ''} ${s > t ? 'disabled' : ''} aria-label="${nice(s, { weekday: 'long', month: 'long', day: 'numeric' })}">${d.toLocaleDateString('en-US', { weekday: 'narrow' })}<b>${d.getDate()}</b></button>`; }).join('')}</div>
      <p class="soft small">${yearN ? `${count(yearN, 'day')} checked off in ${y}.` : 'Tap a day once you’ve done your devotional.'}</p>${plans.length ? `<div class="list">${plans.map(planRow).join('')}</div>` : ''}</section>
      <section class="s"><h2>Write</h2><div class="new">${[['study', 'Bible study'], ['sermon', 'Sermon notes'], ['journal', 'Journal'], ['quote', 'Quote']].map(([k, n]) => `<button data-new="${k}">${icon(k === 'study' ? 'book' : TYPES[k].icon)}${n}</button>`).join('')}</div></section>
      ${recent.length ? `<section class="s"><h2>Recent pages</h2>${list(recent, '', true)}</section>` : ''}`;
    const paint = passage(r).then(x => { const q = $('#daily'); if (q) q.textContent = x; });
    paint.catch(() => { const q = $('#daily'); if (q) q.textContent = 'Today’s verse couldn’t load. Check your connection.'; });
  },

  async read(rest) {
    const at = cur;
    const r = hashRef('read-' + rest.join('-')) || hashRef(Store.get('state')?.read || '') || { b: 42, c: 1, v: 0 };
    reading = r;
    view.innerHTML = `<div class="bar"><button class="where" data-act="books"><h1>${fmt({ ...r, v: 0 })}</h1>${icon('down')}</button><button class="chip" data-act="trans" aria-label="Translation: ${TRANSLATIONS[prefs.t][1]}. Switch">${T()}</button><button class="icon" data-act="type" aria-label="Text size"><span class="aa">Aa</span></button></div><div class="ch scripture" id="ch"><p class="soft">Loading…</p></div>`;
    let ch;
    try { ch = (await book(prefs.t, r.b))[r.c - 1]; } catch { if (at === cur) $('#ch').innerHTML = `<p class="note">This chapter couldn’t load. Check your connection.</p><p><button class="btn" data-act="again">Try again</button></p>`; return; }
    if (at !== cur) return;
    const hl = Store.get(`hl-${r.b}-${r.c}`)?.v || {}, notes = new Map(), linked = [];
    for (const d of pages()) {
      const hits = refsOf(d.id, d).filter(x => x.b === r.b && x.c === r.c); if (!hits.length) continue;
      linked.push(d); hits.forEach(h => { if (h.v) for (let v = h.v; v <= Math.min(h.e || h.v, 200); v++) notes.set(v, 1); });
    }
    const prev = r.c > 1 ? { b: r.b, c: r.c - 1 } : r.b ? { b: r.b - 1, c: BOOKS[r.b - 1].ch } : null, next = r.c < BOOKS[r.b].ch ? { b: r.b, c: r.c + 1 } : r.b < 65 ? { b: r.b + 1, c: 1 } : null;
    $('#ch').innerHTML = ch.map((x, i) => x ? `<button class="v ${hl[i + 1] ? esc(hl[i + 1]) : ''}" data-v="${i + 1}" aria-pressed="false"><sup>${i + 1}</sup>${notes.has(i + 1) ? esc(x).replace(/\S+$/, w => `<span style="white-space:nowrap">${w}<span class="n" title="You wrote about this verse">${icon('pen')}</span></span>`) : esc(x)}</button>` : `<p class="soft small" style="padding-left:30px">Verse ${i + 1} is left out of the ${T()}. Switch translation to read it.</p>`).join('');
    $('#ch').insertAdjacentHTML('afterend', `<div class="turn">${prev ? `<button class="btn line" data-go="${refHash(prev)}">${icon('back')} ${fmt(prev)}</button>` : '<i></i>'}${next ? `<button class="btn line" data-go="${refHash(next)}">${fmt(next)} ${icon('next')}</button>` : ''}</div>
      <section class="s"><h2>Your notes on this chapter</h2>${list(linked.sort(order), `Nothing yet. Tap a verse to highlight it, save it or write about it. Any page where you mention ${fmt({ ...r, v: 0 })} shows up here.`, true)}<p><button class="link" data-go="e-book-${r.b}">Open your ${name(r.b)} page</button></p></section>`);
    const st = Store.get('state') || { type: 'state' }, here = refHash({ ...r, v: 0 });
    if (rest.length && st.read !== here) Store.save('state', { ...st, read: here });
    const v = r.v && $(`[data-v="${r.v}"]`);
    if (pos[at] && !v) return;
    if (v) { v.scrollIntoView({ block: 'center' }); v.classList.add('flash'); } else scrollTo(0, 0);
  },

  find() {
    view.innerHTML = `<div class="pad" style="padding-top:18px"><h1 style="font-size:34px;margin-bottom:14px">Find</h1>
      <label class="search">${icon('find')}<input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="John 3:16, or words like quiet waters" aria-label="Search" value="${esc(find.q)}"></label>
      <div class="row" id="scopes" style="margin-top:8px"></div><div id="res"></div></div>`;
    runFind();
  },

  notebook() {
    const n = {}; for (const d of pages()) n[d.type] = (n[d.type] || 0) + 1;
    const books = Store.list('book').filter(d => words(d)).length;
    const D = [['nb-study', 'Bible Study', count(n.study, 'page')], ['nb-book', 'Books of the Bible', `${books} of 66 started`], ['plans', 'Devotionals & Plans', count(n.plan, 'plan')], ['nb-favorites', 'Favorite Verses & Stories', count((n.verse || 0) + (n.story || 0), 'saved', 'saved')],
      ['nb-sermon', 'Sermon Notes', count(n.sermon, 'sermon')], ['nb-quote', 'Favorite Quotes', count(n.quote, 'quote')], ['nb-guide', 'Study Guides', count(n.guide, 'guide')], ['nb-journal', 'Journal', count(n.journal, 'entry', 'entries')]];
    view.innerHTML = `<div class="pad" style="padding-block:18px 14px;display:flex;align-items:center;justify-content:space-between"><h1 style="font-size:34px">Notebook</h1><button class="icon" data-act="searchnotes" aria-label="Search your notebook">${icon('find')}</button></div>
      <div class="divs">${D.map(([h, t, c], i) => `<button class="grad" style="${slice(i)}" data-go="${h}"><h2>${t}</h2><span>${c}</span></button>`).join('')}</div>${warn()}
      <section class="s"><button class="btn line wide" data-go="options">Text size, translation and backup</button></section>`;
  },

  nb([type]) {
    if (type === 'book') {
      const has = i => { const d = Store.get('book-' + i); return d && words(d); };
      const B = a => `<div class="books">${a.map(b => `<button data-go="e-book-${b.i}"><span>${b.name}</span>${has(b.i) ? '<i title="Started"></i>' : ''}</button>`).join('')}</div>`;
      view.innerHTML = headBar('Books of the Bible', 'Author and audience, themes, and scriptures to remember for each book. A dot marks the ones you’ve started.', 1) + `<section class="s"><h2>Old Testament</h2>${B(BOOKS.slice(0, 39))}</section><section class="s"><h2>New Testament</h2>${B(BOOKS.slice(39))}</section>`;
      return;
    }
    if (type === 'favorites') {
      view.innerHTML = headBar('Favorite Verses & Stories', '', 3) + ['verse', 'story'].map(t => `<section class="s"><h2>${t === 'verse' ? 'Verses' : 'Stories'}</h2>${list(Store.list(t).sort(order), TYPES[t].empty)}<p style="margin-top:14px"><button class="btn line" data-new="${t}">${icon('plus')} ${TYPES[t].add}</button></p></section>`).join('');
      return;
    }
    const T = TYPES[type]; if (!T) return VIEWS.notebook();
    const n = { study: 0, sermon: 4, quote: 5, guide: 6, journal: 7 }[type] || 0;
    view.innerHTML = headBar(T.many, '', n) + `<section class="s"><button class="btn wide" data-new="${type}">${icon('plus')} ${T.add}</button></section>` +
      (type === 'study' ? `<section class="s"><h2>Or start with a method</h2><div class="list">${Object.entries(METHODS).filter(([k]) => k !== 'page').map(([k, m]) => `<button class="it" data-new="study" data-method="${k}"><strong>${m.name}</strong><span>${m.hint}</span></button>`).join('')}</div></section>` : '') +
      `<section class="s"><h2>Your pages</h2>${list(Store.list(type).sort(order), T.empty)}</section>`;
  },

  plans() {
    const all = Store.list('plan').sort(order);
    const now = new Date();
    view.innerHTML = `<div class="head grad divbg" style="${slice(2)}"><h1>Devotionals</h1><p>${count(Object.values(daysDoc(year)).filter(Boolean).length, 'day') || 'No days'} checked off in ${year}</p></div>
      <section class="s"><h2>Plans</h2>${all.length ? `<div class="list">${all.map(planRow).join('')}</div>` : `<p class="note">${TYPES.plan.empty}</p>`}<p style="margin-top:14px"><button class="btn line" data-new="plan">${icon('plus')} ${TYPES.plan.add}</button></p></section>
      <section class="s"><div class="yr"><button class="icon" data-year="-1" aria-label="Previous year">${icon('back')}</button><h2>${year}</h2><button class="icon" data-year="1" aria-label="Next year">${icon('next')}</button></div>
      <div class="year" style="margin-top:10px">${(year === now.getFullYear() ? [...Array(12)].map((_, i) => i <= now.getMonth() ? now.getMonth() - i : i) : [...Array(12)].map((_, i) => i)).map(m => { const f = new Date(year, m, 1), n = new Date(year, m + 1, 0).getDate(), t = today();
        return `<div class="mon" id="mon-${m}"><h3>${f.toLocaleDateString('en-US', { month: 'long' })}</h3><div>${[...'SMTWTFS'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(f.getDay())}${[...Array(n)].map((_, i) => { const s = `${year}-${pad(m + 1)}-${pad(i + 1)}`; return `<button data-day="${s}" aria-label="${nice(s)}" aria-pressed="${isDone(s)}" ${s === t ? 'class="now"' : ''} ${s > t ? 'disabled style="opacity:.45"' : ''}>${i + 1}</button>`; }).join('')}</div></div>`; }).join('')}</div></section>`;
  },

  options() {
    view.innerHTML = headBar('Settings and backup', status(), 6) + `<section class="s"><h2>Translation</h2><div class="row">${Object.entries(TRANSLATIONS).map(([k, [, n]]) => `<button class="chip" data-t="${k}" aria-pressed="${prefs.t === k}">${n}</button>`).join('')}</div></section>
      <section class="s"><h2>Reading size</h2>${sizeRow()}<p class="scripture" style="font-size:var(--read);margin-top:8px">The LORD is my shepherd; I shall not want.</p></section>
      <section class="s"><h2>Backup</h2><div id="backup"></div><p style="margin-top:12px"><label class="btn line" for="imp">Restore a backup</label><input id="imp" type="file" accept=".pdf,.json,application/pdf,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></p></section>${Offline.supported ? '<section class="s" id="offline"></section>' : ''}`;
    backup = null; drawBackup(); drawOffline();
  },

  e(rest) { openEditor(rest.join('-')); }
};
function drawOffline() {
  const el = $('#offline'); if (!el) return;
  const text = { saving: `Saving the Bible to this device: ${Offline.percent}%`, ready: 'Ready. The whole Bible and your notebook open without a connection.', failed: 'The Bible isn’t fully saved to this device yet. Connect to the internet and try again.' }[Offline.state];
  const how = Offline.installed ? '' : Offline.canInstall ? '<p style="margin-top:12px"><button class="btn" data-act="install">Add to Home Screen</button></p>' :
    Offline.apple ? '<p class="note" style="margin-top:12px">To add it to your Home Screen, open this page in Safari, tap Share, then Add to Home Screen. Do this if you plan to keep notes here: Safari can clear a site you haven’t opened in a while. The Home Screen app keeps its own notes, so if you’ve already written some here, save a backup first and restore it there.</p>' :
    '<p class="note" style="margin-top:12px">To add it to your Home Screen, open your browser’s menu and look for Install or Add to Home Screen.</p>';
  el.innerHTML = `<h2>Offline and Home Screen</h2><p>${text}</p>${Offline.state === 'failed' ? '<p style="margin-top:12px"><button class="btn line" data-act="saveoffline">Try again</button></p>' : ''}${how}`;
}

/* ---------- backup ---------- */
let backup = null;              // { busy, n: pages, file }
const canPdf = Pdf.supported && !window.claude?.use;
const backupText = () => JSON.stringify({ app: 'bible-study-notebook', saved: new Date().toISOString(), items: Object.fromEntries(Store.items) }, null, 1);
// A reminder on Today once there is writing that is two weeks past the last backup. "Not now" rests it for a week.
const DAY = 864e5, backedUp = (at = Date.now()) => { prefs.backedUp = at; savePrefs(); };
function remind() {
  if (!canPdf || Date.now() < (prefs.remindAfter || 0)) return '';
  const last = prefs.backedUp || 0, fresh = pages().filter(d => words(d) && (d.updated || 0) > last);
  if (!fresh.length || Date.now() - (last || Math.min(...fresh.map(d => d.created || d.updated))) < 14 * DAY) return '';
  return `<section class="s" id="remind" style="padding-bottom:0"><div class="note"><p>${last ? `Your last backup was ${nice(iso(new Date(last)))}, and you’ve written more since.` : 'You haven’t backed up your notebook yet.'} Your notes are only on this device.</p><div class="row" style="margin-top:8px"><button class="btn" data-act="gobackup">Back up now</button><button class="btn line" data-act="laterbackup">Not now</button></div></div></section>`;
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function saveJson() {
  const data = backupText(), filename = `bible-study-backup-${today()}.json`;
  try {
    const dl = window.claude?.use ? await claude.use('downloads') : null;
    if (dl) await dl.save({ filename, data }); else download(new Blob([data], { type: 'application/json' }), filename);
    backedUp();
  } catch { toast('The backup wasn’t saved'); }
}
function drawBackup() {
  const el = $('#backup'); if (!el) return;
  if (!canPdf) { el.innerHTML = '<p>Keep a copy of everything you’ve written, or bring one back in.</p><p style="margin-top:12px"><button class="btn" data-act="export">Save a backup</button></p>'; return; }
  if (backup?.file) {
    const share = navigator.canShare?.({ files: [backup.file] });
    el.innerHTML = `<p>Your PDF is ready: ${count(backup.n, 'page')}. ${share ? 'Tap Email or share, choose your mail app, and send it to yourself.' : 'Save it, then attach it to an email to yourself.'}</p><div class="row" style="margin-top:12px">${share ? '<button class="btn" data-act="sharepdf">Email or share</button>' : ''}<button class="btn ${share ? 'line' : ''}" data-act="savepdf">Save PDF</button></div>`;
    return;
  }
  el.innerHTML = `<p>Your notes are kept only on this device, so save a copy now and then. The PDF has everything you’ve written, and you can restore your notebook from it.</p><p style="margin-top:12px"><button class="btn" data-act="export" ${backup?.busy ? 'disabled' : ''}>${backup?.busy ? `Making your PDF${backup.n ? `: page ${backup.n}` : '…'}` : 'Make a PDF to email'}</button></p>`;
}
// Everything in the notebook as [style, text] blocks for the PDF.
async function notebookBlocks() {
  const out = [['title', 'Bible Study Notebook'], ['meta', `Notebook saved ${nice(today())}`]], add = (s, t) => t && out.push([s, String(t)]);
  const all = pages(), names = {};
  for (const f of [...Object.values(METHODS), ...Object.values(TYPES)].flatMap(x => x.fields)) { const l = f[1].split('|'); f[0].split('|').forEach((k, i) => { names[k] ??= l[i]; }); }
  for (const type of ['study', 'book', 'plan', 'verse', 'story', 'sermon', 'quote', 'guide', 'journal']) {
    const some = all.filter(d => d.type === type && words(d)).sort(type === 'book' ? (a, b) => a.id.slice(5) - b.id.slice(5) : order); if (!some.length) continue;
    add('section', TYPES[type].many);
    for (const d of some) {
      const fields = type === 'study' && !METHODS[d.method || 'page'] ? TYPES.study.fields : fieldsFor(type, d), done = new Set();
      add('head', label(d) + (type === 'verse' && TRANSLATIONS[d.t] ? ` (${TRANSLATIONS[d.t][0]})` : ''));
      add('text', type === 'verse' && d.text);
      const put = (k, l) => { if (done.has(k)) return; done.add(k); const v = /^(date|start|end)$/.test(k) ? nice(d[k]) : d[k]; if (v && v !== label(d)) { add('label', l); add('text', v); } };
      for (const f of fields) { const l = f[1].split('|'); f[0].split('|').forEach((k, i) => put(k, l[i])); }
      for (const k of TEXT) put(k, names[k]);   // written under another study method
    }
  }
  const marks = [...Store.items].filter(([, d]) => d.type === 'hl').flatMap(([id, d]) => { const [, b, c] = id.split('-').map(Number); return Object.keys(d.v || {}).filter(v => d.v[v]).map(v => ({ b, c, v: +v, e: 0 })); }).filter(r => BOOKS[r.b] && r.c && r.v).sort((a, b) => a.b - b.b || a.c - b.c || a.v - b.v);
  if (marks.length) {
    add('section', `Highlighted Verses (${T()})`);
    for (const r of marks) { add('label', fmt(r)); add('text', await passage(r).catch(() => '')); }
  }
  for (const { id, v } of Store.list('days').sort((a, b) => a.id.localeCompare(b.id))) {
    const days = Object.keys(v || {}).filter(s => v[s] && nice(s)).sort(); if (!days.length) continue;
    add('section', `Devotionals in ${id.slice(5)}`); add('meta', `${count(days.length, 'day')} checked off`);
    const months = new Map(); for (const s of days) { const m = nice(s, { month: 'long' }); months.set(m, [...(months.get(m) || []), day(s).getDate()]); }
    for (const [m, n] of months) { add('label', m); add('text', n.join(', ')); }
  }
  return out;
}

let reading = null, year = new Date().getFullYear();
const sizeRow = () => `<div class="row">${[[17, 'Small'], [19, 'Medium'], [22, 'Large'], [26, 'Extra large']].map(([n, l]) => `<button class="chip" data-size="${n}" aria-pressed="${prefs.size === n}">${l}</button>`).join('')}</div>`;
function hashRef(h) {
  const m = h.match(/^read-([a-z0-9]+)-(\d+)(?:-(\d+))?$/), b = m && BOOKS.find(b => b.key === m[1]);
  return b && +m[2] >= 1 && +m[2] <= b.ch ? { b: b.i, c: +m[2], v: +m[3] || 0, e: 0 } : null;
}

/* ---------- picking verses while reading ---------- */
let picked = new Set();
function clearPick() { picked = new Set(); $('#pickwrap').innerHTML = ''; $$('.v[aria-pressed=true]').forEach(v => v.setAttribute('aria-pressed', 'false')); view.style.paddingBottom = ''; }
function runs() { const a = [...picked].sort((x, y) => x - y), out = []; for (const v of a) { const l = out[out.length - 1]; if (l && v === (l.e || l.v) + 1) l.e = v; else out.push({ b: reading.b, c: reading.c, v, e: 0 }); } return out; }
function drawPick() {
  if (!picked.size) return clearPick();
  const R = runs();
  $('#pickwrap').innerHTML = `<div id="pick" role="region" aria-label="Verse actions"><div><strong style="flex:1">${R.map((r, i) => i ? r.v + (r.e ? '–' + r.e : '') : fmt(r)).join(', ')}</strong><button class="icon" data-act="unpick" aria-label="Clear selection">${icon('x')}</button></div>
    <div>${['lime', 'mint', 'teal', 'violet', 'blush'].map(c => `<button class="sw" style="background:var(--${c})" data-hl="${c}" aria-label="Highlight ${c}"></button>`).join('')}<button class="chip" data-hl="">Clear</button></div>
    <div class="acts"><button class="chip" data-act="saveverse">Save verse</button><button class="chip" data-act="noteverse">Write note</button><button class="chip" data-act="copyverse">Copy</button></div></div>`;
  view.style.paddingBottom = '230px';
}
const pickedText = async () => (await Promise.all(runs().map(r => passage(r)))).join(' … ');
const pickedRef = () => runs().map(fmt).join('; ');

/* ---------- searching ---------- */
const find = { q: '', scope: 'bible', part: 'all', max: 40 };
let findRun = 0;
const refRow = (r, x, act, q) => `<button class="it" ${act} data-ref="${esc(refHash(r))}" data-end="${r.e || ''}"><span class="scripture">${q ? hilite(x, q) : esc(x)}</span><strong>${fmt(r)} ${T()}</strong></button>`;
function hilite(x, q) {
  const w = q.toLowerCase().replace(/[“”"]/g, '').split(/[^a-z0-9'’]+/).filter(Boolean).map(s => s.replace(/['’]/g, "['’]"));
  if (!w.length) return esc(x);
  return x.split(new RegExp(`\\b((?:${w.join('|')})[a-z]*)`, 'i')).map((s, i) => i % 2 ? `<mark>${esc(s)}</mark>` : esc(s)).join('');
}
async function wordHits(q, part, progress) {
  const all = await allVerses(prefs.t, progress), exact = /^\s*["“].+["”]\s*$/.test(q), phrase = flat(q).trimEnd(), ws = phrase.trim().split(' ').filter(Boolean);
  if (!ws.length) return [];
  const inPart = v => part === 'all' || (part === 'ot' ? v.b < 39 : v.b > 38), a = [], b = [];
  for (const v of all) if (inPart(v)) { if (v.f.includes(phrase + (exact ? ' ' : ''))) a.push(v); else if (!exact && ws.every(w => v.f.includes(' ' + w))) b.push(v); }
  return a.concat(b);
}
async function bibleResults(box, q, opt) {
  const run = ++findRun, alive = () => run === findRun && box.isConnected;
  const ref = parseRef(q), act = opt.insert ? 'data-insert' : 'data-open';
  let top = '';
  if (ref && 'b' in ref) {
    if (ref.bookOnly) top = opt.insert ? '' : `<button class="hero grad" data-go="read-${BOOKS[ref.b].key}-1"><h2>${name(ref.b)}</h2><p>Open chapter 1 of ${BOOKS[ref.b].ch}</p></button>`;
    else {
      box.innerHTML = '<p class="soft" style="padding:18px 0">Looking it up…</p>';
      try {
        const x = await passage(ref); if (!alive()) return;
        box.innerHTML = x ? `<button class="hero grad" ${opt.insert && ref.v ? 'data-insert' : opt.insert ? 'data-insert' : 'data-open'} data-ref="${refHash(ref)}" data-end="${ref.e || ''}"><h2>${fmt(ref)}</h2><p class="scripture">${esc(x)}</p><p class="small" style="margin-top:8px">${opt.insert ? 'Add to your page' : 'Open in ' + T()}</p></button>` : `<p class="note" style="margin-top:14px">${name(ref.b)} ${ref.c} doesn’t have a verse ${ref.v} in the ${T()}.</p>`;
      } catch { if (alive()) box.innerHTML = '<p class="note" style="margin-top:14px">That passage couldn’t load. Check your connection and try again.</p>'; }
      return;
    }
  }
  if (flat(q).trim().length < 2) { box.innerHTML = top; return; }
  box.innerHTML = top + '<p class="soft" id="prog" style="padding:18px 0">Searching…</p>';
  let hits;
  try { hits = await wordHits(q, opt.part, n => { const p = alive() && $('#prog', box); if (p) p.textContent = `Opening the ${T()} for search, ${n}%`; }); }
  catch { if (alive()) box.innerHTML = top + '<p class="note" style="margin-top:14px">Search couldn’t load the whole Bible. Check your connection and try again.</p>'; return; }
  if (!alive()) return;
  box.innerHTML = top + (hits.length ? `<p class="soft" style="padding-top:14px">${hits.length.toLocaleString()} ${hits.length === 1 ? 'verse' : 'verses'} in the ${T()}</p><div class="list">${hits.slice(0, opt.max).map(h => refRow({ ...h, e: 0 }, h.x, act, q)).join('')}</div>${hits.length > opt.max ? '<p style="padding-top:14px"><button class="btn line wide" data-act="morehits">Show more verses</button></p>' : ''}`
    : `<p class="note" style="margin-top:14px">No verses in the ${T()} have all of those words. Try fewer words, or another translation, since the wording differs.</p>`)
    + `<p style="padding-top:14px"><button class="link" data-act="trans">Search the ${TRANSLATIONS[prefs.t === 'bsb' ? 'kjv' : 'bsb'][1]} instead</button></p>`;
}
function runFind() {
  const box = $('#res'), q = find.q.trim(); if (!box) return;
  const S = (k, v, l) => `<button class="chip" data-find="${k}:${v}" aria-pressed="${find[k] === v}">${l}</button>`;
  $('#scopes').innerHTML = S('scope', 'bible', 'Bible') + S('scope', 'notes', 'My notebook') + (find.scope === 'bible' ? `<button class="chip" data-act="trans">${T()}</button>` + (q ? S('part', 'ot', 'Old Testament') + S('part', 'nt', 'New Testament') : '') : '');
  if (find.scope === 'notes') {
    findRun++;
    const w = flat(q).trim().split(' ').filter(Boolean), a = q ? pages().filter(d => { const f = flat(label(d) + ' ' + words(d) + ' ' + (d.text || '')); return w.every(x => f.includes(' ' + x)); }) : pages();
    box.innerHTML = `<div style="padding-top:12px">${list(a.sort((x, y) => (y.updated || 0) - (x.updated || 0)), q ? 'Nothing in your notebook has those words.' : 'Pages you write will be searchable here.', true)}</div>`;
    return;
  }
  if (!q) { findRun++; box.innerHTML = `<h2 style="font-size:24px;margin:22px 0 12px">Verses for</h2><div class="topics">${Object.keys(TOPICS).map(t => `<button data-topic="${esc(t)}">${esc(t)}</button>`).join('')}</div>`; return; }
  bibleResults(box, q, find);
}

/* ---------- sheets ---------- */
function openSheet(title, body, short) { sheet.className = short ? 'short' : ''; sheet.innerHTML = `<header><h2 id="sheet-t">${title}</h2><button class="icon" data-act="close" aria-label="Close">${icon('x')}</button></header><div class="body">${body}</div>`; if (!sheet.open) sheet.showModal(); }
const closeSheet = () => sheet.open && sheet.close();
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
function booksSheet() {
  const B = a => `<div class="books">${a.map(b => `<button data-book="${b.i}"><span>${b.name}</span></button>`).join('')}</div>`;
  openSheet('Choose a book', `<h3 style="padding-top:6px">Old Testament</h3>${B(BOOKS.slice(0, 39))}<h3 style="padding-top:24px">New Testament</h3>${B(BOOKS.slice(39))}`);
}
const chapterSheet = b => openSheet(name(b), `<button class="link" data-act="books">All books</button><div class="nums">${[...Array(BOOKS[b].ch)].map((_, i) => `<button data-go="read-${BOOKS[b].key}-${i + 1}">${i + 1}</button>`).join('')}</div>`, BOOKS[b].ch < 40);
async function listSheet(title, refs, act) {
  openSheet(title, '<p class="soft">Loading…</p>');
  try { const x = await Promise.all(refs.map(r => passage(r))); $('.body', sheet).innerHTML = `<div class="list">${refs.map((r, i) => refRow(r, x[i], act)).join('')}</div>`; }
  catch { $('.body', sheet).innerHTML = '<p class="note">These verses couldn’t load. Check your connection and try again.</p>'; }
}
let sq = { q: '', part: 'all', max: 40, insert: true };
function insertSheet() {
  sq.max = 40;
  openSheet('Add a verse', `<label class="search">${icon('find')}<input id="sq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Reference or words" aria-label="Find a verse to add" value="${esc(sq.q)}"></label><div id="sres"></div>`);
  $('#sq').focus(); $('#sq').select(); runInsert();
}
function runInsert() {
  const box = $('#sres'); if (!box) return;
  if (sq.q.trim()) return bibleResults(box, sq.q, sq);
  findRun++; box.innerHTML = '<p class="soft" style="padding-top:16px">Type a reference like Romans 8:28 or a range like Psalm 23:1-3, or search by the words you remember.</p>';
}

/* ---------- writing ---------- */
let ed = null, edT;             // ed: {id, type, d, dirty}
let spot = null;                // last field and cursor, for adding a verse
const fieldsFor = (type, d) => type === 'study' ? [...TYPES.study.fields, ...METHODS[d.method || 'page'].fields] : TYPES[type].fields;
function fieldHTML([keys, labels, kinds, hint], d) {
  const K = keys.split('|');
  const one = (k, l, kind) => { const id = 'f-' + k, v = esc(d[k] || ''); return `<div class="f"><label for="${id}">${l}</label>${hint && K.length === 1 ? `<small>${hint}</small>` : ''}${kind === 'area' || kind === 'big' ? `<textarea id="${id}" data-k="${k}" class="${kind}" rows="${kind === 'big' ? 7 : 3}">${v}</textarea>` : `<input id="${id}" data-k="${k}" class="${kind}" type="${kind === 'date' ? 'date' : 'text'}" value="${v}" autocomplete="off">`}</div>`; };
  const L = labels.split('|'), D = kinds.split('|'), h = K.map((k, i) => one(k, L[i], D[i]));
  return h.length > 1 ? `<div class="two">${h.join('')}</div>` : h[0];
}
function openEditor(id, keep) {
  const type = typeOf(id); if (!type) return VIEWS.notebook();
  const saved = Store.get(id);
  if (!keep) ed = { id, type, dirty: false, d: saved ? { ...saved } : { type, ...(TYPES[type].fields.some(f => f[0].startsWith('date')) ? { date: today() } : {}), ...(newWith?.id === id ? newWith.d : {}) } };
  const d = ed.d, b = type === 'book' ? +id.slice(5) : -1;
  view.innerHTML = `<div class="bar"><button class="icon" style="margin-left:-12px" data-act="back" data-to="${type === 'plan' ? 'plans' : 'nb-' + (type === 'verse' || type === 'story' ? 'favorites' : type)}" aria-label="Back">${icon('back')}</button><div class="grow"><strong>${TYPES[type].one}</strong><div class="soft small" id="saved"></div></div>${type === 'book' ? '' : `<button class="icon" data-act="delete" aria-label="Delete this page">${icon('bin')}</button>`}</div>
    <div class="page pad">${type === 'book' ? `<h1 style="font-size:36px;padding-top:20px">${name(b)}</h1><button class="link" data-go="read-${BOOKS[b].key}-1">Read ${name(b)}</button>` : ''}
    ${type === 'study' ? `<div class="row" style="padding-top:12px">${Object.entries(METHODS).map(([k, m]) => `<button class="chip" data-m="${k}" aria-pressed="${(d.method || 'page') === k}">${m.name}</button>`).join('')}</div>` : ''}
    ${fieldsFor(type, d).map(f => fieldHTML(f, d)).join('')}
    ${type === 'verse' ? '<div class="refs scripture" id="vtext" style="font-size:20px"></div>' : ''}<div class="refs" id="refs"></div></div>
    <div class="tools"><button class="btn" data-act="insert">${icon('find')} ${type === 'verse' ? 'Find a verse' : 'Add a verse'}</button><button class="btn line" data-act="peek">${icon('book')} Open Bible</button></div>`;
  $$('textarea', view).forEach(fit); spot = null; drawSaved(); drawRefs();
}
let newWith = null;
function startNew(type, d) {
  const id = type + '-' + Store.newId(); newWith = { id, d: d || {} };
  if (d && Object.keys(d).some(k => k !== 'method')) Store.save(id, { type, ...(TYPES[type].fields.some(f => f[0].startsWith('date')) ? { date: today() } : {}), ...d });
  closeSheet(); go('e-' + id);
  if (!d) setTimeout(() => $('.f input, .f textarea', view)?.focus({ preventScroll: true }), 0);
}
function fit(t) { t.style.height = 'auto'; t.style.height = Math.ceil(t.scrollHeight / 32) * 32 + 'px'; }
function drawSaved() { const s = $('#saved'); if (s) s.textContent = ed?.dirty ? 'Saving…' : Store.get(ed?.id) ? status() : 'Saves as you type'; }
let refsKey = '';
async function drawRefs() {
  const box = $('#refs'); if (!box || !ed) return;
  const at = ed.id, R = findRefs(words(ed.d));
  if (ed.type === 'verse') {
    const t = $('#vtext'), r = R[0];
    try { const x = r ? await passage(r, ed.d.t || prefs.t) : ''; if (ed?.id !== at || !t.isConnected) return; t.textContent = x;
      if (x && ed.d.text !== x) { ed.d.text = x; ed.d.t ||= prefs.t; if (Store.get(at)) touch(); } } catch { /* text shows next time */ }
  }
  const more = ed.type === 'verse' ? R.slice(1) : R;
  box.innerHTML = more.length ? `<h2>Verses on this page</h2><div class="row" style="flex-wrap:wrap">${more.map(r => `<button class="chip" data-look="${esc(refHash(r))}" data-end="${r.e || ''}">${fmt(r)}</button>`).join('')}</div>` : '';
}
function touch() { ed.dirty = true; drawSaved(); clearTimeout(edT); edT = setTimeout(() => { flush(); drawRefs(); }, 600); }
function flush() { clearTimeout(edT); if (ed?.dirty) { ed.dirty = false; Store.save(ed.id, { ...ed.d, type: ed.type }); drawSaved(); } }
async function insertVerse(r) {
  const x = await passage(r), ref = fmt(r);
  closeSheet(); if (!ed) return;
  let f = spot && $('#' + spot.id) || (ed.type === 'verse' ? $('#f-ref') : $('.f textarea', view));
  if (ed.type === 'verse' && f.id !== 'f-note') { f = $('#f-ref'); f.value = ref; ed.d.t = prefs.t; }
  else {
    const add = f.tagName === 'INPUT' ? ref : `“${x}” ${ref} (${T()})`, v = f.value, p = spot?.id === f.id ? spot.at : v.length;
    const pre = v.slice(0, p), post = v.slice(p), gap = pre && !/\s$/.test(pre) ? (f.tagName === 'INPUT' ? ' ' : '\n') : '';
    f.value = pre + gap + add + (post && !/^\s/.test(post) ? ' ' : '') + post; spot = { id: f.id, at: (pre + gap + add).length };
  }
  ed.d[f.dataset.k] = f.value; if (f.tagName === 'TEXTAREA') fit(f); touch(); flush(); drawRefs();
  f.scrollIntoView({ block: 'center' }); toast(`${ref} added`);
}

/* ---------- toast ---------- */
let toastT, undo;
function toast(msg, fn) { const t = $('#toast'); undo = fn; t.innerHTML = `<span>${esc(msg)}</span>${fn ? '<button data-act="undo">Undo</button>' : ''}`; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; undo = null; }, fn ? 7000 : 2600); }

/* ---------- actions ---------- */
const ACT = {
  back: b => back(b.dataset.to), books: booksSheet, close: closeSheet, unpick: clearPick, insert: insertSheet, again: () => show(cur),
  trans() { prefs.t = prefs.t === 'bsb' ? 'kjv' : 'bsb'; savePrefs(); toast(TRANSLATIONS[prefs.t][1]); if (cur.startsWith('read')) { const y = scrollY; const c = cur; pos[c] = 1; VIEWS.read(c.split('-').slice(1)).then(() => scrollTo(0, y)); } else if (cur === 'find') runFind(); if (sheet.open) runInsert(); },
  type: () => openSheet('Text size', sizeRow(), true),
  morehits() { (sheet.open ? sq : find).max += 60; sheet.open ? runInsert() : runFind(); },
  searchnotes() { find.scope = 'notes'; go('find'); $('#q').focus(); },
  peek() { const r = findRefs(words(ed.d))[0]; go(r ? refHash(r) : Store.get('state')?.read || 'read-john-1'); },
  undo() { const f = undo; undo = null; $('#toast').hidden = true; f?.(); },
  delete() {
    clearTimeout(edT); const { id } = ed; ed = null; const d = Store.get(id);
    if (d) { Store.remove(id); toast('Page deleted', () => { Store.restore(id, d); show(cur); }); }
    back();
  },
  async saveverse() {
    const ref = pickedRef(), x = await pickedText(); clearPick();
    if (Store.list('verse').some(v => v.ref === ref)) return toast(`${ref} is already in your favorites`);
    const id = 'verse-' + Store.newId(); Store.save(id, { type: 'verse', ref, text: x, t: prefs.t }); toast(`${ref} saved to favorites`, () => Store.remove(id));
  },
  async noteverse() { const ref = pickedRef(), x = await pickedText(); startNew('study', { passage: ref, quoted: `“${x}” ${ref} (${T()})` }); },
  async copyverse() { const s = `“${await pickedText()}” ${pickedRef()} (${T()})`; try { await navigator.clipboard.writeText(s); toast('Copied'); clearPick(); } catch { toast('Copying is blocked here'); } },
  install: () => Offline.install(), saveoffline: () => Offline.save(),
  async export() {
    if (!canPdf) return saveJson();
    if (!pages().length && !Store.items.size) return toast('There’s nothing to back up yet');
    const at = Date.now(); backup = { busy: true, n: 0 }; const mine = backup; drawBackup();
    try {
      const name = `bible-study-${today()}`, { blob, pages: n } = await Pdf.make(await notebookBlocks(), backupText(), name + '.json', p => { mine.n = p; if (backup === mine) drawBackup(); });
      if (backup === mine) { backup = { n, at, file: new File([blob], name + '.pdf', { type: 'application/pdf' }) }; drawBackup(); }
    } catch { if (backup === mine) { backup = null; drawBackup(); } toast('The PDF couldn’t be made, so a plain backup was saved'); saveJson(); }
  },
  async sharepdf() { try { await navigator.share({ files: [backup.file], title: 'Bible Study notebook' }); backedUp(backup.at); } catch (e) { if (e.name !== 'AbortError') toast('Sharing didn’t work. Use Save PDF instead.'); } },
  savepdf() { download(backup.file, backup.file.name); backedUp(backup.at); },
  gobackup() { go('options'); $('#backup')?.parentElement.scrollIntoView(); },
  laterbackup() { prefs.remindAfter = Date.now() + 7 * DAY; savePrefs(); $('#remind')?.remove(); }
};
const refFrom = b => { const r = hashRef(b.dataset.ref || b.dataset.look); r.e = +b.dataset.end || 0; return r; };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const s = b.dataset;
  if (s.act) return ACT[s.act]?.(b);
  if (s.go) { closeSheet(); return go(s.go); }
  if (s.tab) { if (s.tab === 'read') return go(Store.get('state')?.read || 'read-john-1'); return go(s.tab); }
  if (s.new) return startNew(s.new, s.method ? { method: s.method } : undefined);
  if (s.day) { toggleDay(s.day); const on = isDone(s.day); b.setAttribute('aria-pressed', on); redraw(); return; }
  if (s.year) { year += +s.year; const y = scrollY; VIEWS.plans(); scrollTo(0, y); return; }
  if (s.v) { const v = +s.v; picked.has(v) ? picked.delete(v) : picked.add(v); b.setAttribute('aria-pressed', picked.has(v)); return drawPick(); }
  if ('hl' in s) { const id = `hl-${reading.b}-${reading.c}`, d = Store.get(id) || { type: 'hl', v: {} }, v = { ...d.v }; for (const n of picked) { v[n] = s.hl || null; const el = $(`[data-v="${n}"]`); el.className = 'v ' + s.hl; } Store.save(id, { ...d, v }); return clearPick(); }
  if (s.book) return chapterSheet(+s.book);
  if (s.size) { prefs.size = +s.size; savePrefs(); $$('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (s.t) { prefs.t = s.t; savePrefs(); $$('[data-t]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
  if (s.find) { const [k, v] = s.find.split(':'); find[k] = find[k] === v && k === 'part' ? 'all' : v; find.max = 40; return runFind(); }
  if (s.topic) return listSheet('Verses for ' + s.topic.toLowerCase(), TOPICS[s.topic].split('; ').map(parseRef), 'data-open');
  if (s.m) { ed.d.method = s.m; if (Store.get(ed.id) || ed.dirty) { ed.dirty = true; flush(); } return openEditor(ed.id, true); }
  if (s.look) { const r = refFrom(b); listSheet(fmt(r), [r], 'data-open'); sheet.className = 'short'; return; }
  if ('insert' in s) return insertVerse(refFrom(b)).catch(() => toast('That verse couldn’t load'));
  if ('open' in s) { closeSheet(); return go(s.ref); }
});
let qT;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { find.q = t.value; find.max = 40; clearTimeout(qT); qT = setTimeout(runFind, 260); }
  else if (t.id === 'sq') { sq.q = t.value; sq.max = 40; clearTimeout(qT); qT = setTimeout(runInsert, 260); }
  else if (t.dataset.k && ed) { ed.d[t.dataset.k] = t.value; if (t.tagName === 'TEXTAREA') fit(t); if (ed.type === 'verse' && t.dataset.k === 'ref') { ed.d.t = prefs.t; ed.d.text = ''; } touch(); }
});
document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a?.dataset?.k && a.type !== 'date') spot = { id: a.id, at: a.selectionStart ?? a.value.length }; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'q' || e.target.id === 'sq')) e.target.blur(); });
document.addEventListener('change', async e => {
  if (e.target.id !== 'imp' || !e.target.files[0]) return;
  try {
    const f = e.target.files[0], j = JSON.parse(await (/\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? Pdf.read(f) : f.text())); let n = 0;
    if (j.app !== 'bible-study-notebook') throw 0;
    const empty = !pages().length;
    for (const [id, d] of Object.entries(j.items)) if (/^[\w-]{1,80}$/.test(id) && d && typeof d === 'object' && (TYPES[d.type] || ['hl', 'days', 'state'].includes(d.type)) && (Store.get(id)?.updated || 0) < (d.updated || 1)) { Store.restore(id, d); n++; }
    if (n && empty) backedUp(Date.parse(j.saved) || 0);   // everything here is in that file
    toast(n ? `${count(n, 'item')} restored` : 'Everything in that backup is already here');
  } catch { toast('That file isn’t a backup from this app'); }
  e.target.value = '';
});
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());

/* ---------- start ---------- */
function redraw() {
  const root = cur.split('-')[0];
  if (root === 'e') {
    const d = Store.get(ed?.id);
    if (d && !ed.dirty && !view.contains(document.activeElement) && d.updated !== ed.d.updated && JSON.stringify(d) !== JSON.stringify(ed.d)) { const y = scrollY; openEditor(ed.id); scrollTo(0, y); }
    return drawSaved();
  }
  if (root === 'find') return find.scope === 'notes' && runFind();
  if (root === 'read') { if (picked.size) return; const y = scrollY; pos[cur] = 1; VIEWS.read(cur.split('-').slice(1)).then(() => scrollTo(0, y)); return; }
  const y = scrollY, a = document.activeElement?.dataset?.day; show(cur); scrollTo(0, y); if (a) $(`[data-day="${a}"]`)?.focus({ preventScroll: true });
}
let drawT;
savePrefs();
Offline.start(drawOffline);
const boot = d => {
  if (d?.find) Object.assign(find, d.find);
  Store.start(why => { clearTimeout(drawT); drawT = setTimeout(why === 'mode' ? () => cur.startsWith('e-') ? drawSaved() : ['today', 'notebook', 'options'].includes(cur) && redraw() : redraw, 60); });
  show(location.hash.slice(1), true);
};
window.claude?.hot?.snapshot?.(() => { flush(); return { find }; });
window.claude?.hot?.ready ? claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
