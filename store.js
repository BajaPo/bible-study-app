// Saving. One JSON document per page you write, keyed by id.
// Inside Claude: private per-person cloud documents (data/users/<you>/<id>), so phone and computer match.
// Anywhere else (your own Vercel site, say): this browser's localStorage. To add your own
// backend later, replace connect() and push(); nothing in app.js touches storage directly.
const Store = (() => {
  const items = new Map();          // id -> document
  let pending = {};                 // id -> document, or null for a delete; not yet confirmed by the cloud
  let col = null, synced = false, mode = 'connecting', onChange = () => {};
  const busy = new Set();
  const ls = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  let cacheT; const cache = () => { clearTimeout(cacheT); cacheT = setTimeout(flushCache, 400); };
  const flushCache = () => ls.set('bsn-items', Object.fromEntries(items));
  const savePending = () => ls.set('bsn-pending', pending);

  // Documents with a fixed id (highlights, tracker years, book pages) can be edited here before
  // the cloud copy arrives, so combine the two rather than replacing what is there.
  function merge(remote, local) {
    if (local === null || !remote) return local;
    if (remote.type === 'hl' || remote.type === 'days') return { ...remote, ...local, v: { ...remote.v, ...local.v } };
    if (remote.type === 'book') { const m = { ...remote }; for (const k in local) if (local[k] !== '' && local[k] != null) m[k] = local[k]; return m; }
    return (remote.updated || 0) > (local.updated || 0) ? remote : local;
  }

  async function push(id) {
    if (!col || !synced || busy.has(id) || !(id in pending)) return;
    busy.add(id);
    const doc = pending[id];
    try {
      if (doc === null) await col.doc(id).delete(); else await col.doc(id).set(doc);
      if (pending[id] === doc) { delete pending[id]; savePending(); }
      if (mode === 'error') setMode('cloud');
    } catch (e) {
      setMode('error');
      if (['unavailable', 'resource_exhausted'].includes(e?.code)) setTimeout(() => push(id), 4000 + Math.random() * 3000);
      busy.delete(id); return;
    }
    busy.delete(id);
    if (id in pending) push(id);
  }
  function setMode(m) { if (m !== mode) { mode = m; onChange('mode'); } }

  function put(id, doc) {
    if (doc === null) items.delete(id); else items.set(id, doc);
    cache();
    if (!window.claude?.use) return;   // on your own site, localStorage above is the store
    pending[id] = doc; savePending(); push(id);
  }

  async function connect() {
    let db = null, uid = null;
    try {
      if (window.claude?.use) {
        const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]);
        db = d; uid = d && u ? await u.id() : null;
      }
    } catch { /* fall through to this device */ }
    if (!db || !uid) { setMode('local'); return; }   // edits stay queued and upload next time the cloud is there
    col = db.collection('data/users/' + uid);
    const slow = setTimeout(() => { if (!synced) setMode('slow'); }, 10000);
    col.onSnapshot(snap => {
      const remote = new Map(snap.docs.map(d => [d.id, d.data()]));
      if (snap.metadata.fromCache && !synced) { for (const [id, d] of remote) if (!(id in pending) && !items.has(id)) items.set(id, d); onChange('data'); return; }
      const first = !synced;
      if (!snap.metadata.fromCache) { synced = true; clearTimeout(slow); if (mode !== 'error') setMode('cloud'); }
      if (first) for (const id in pending) if (remote.has(id)) pending[id] = merge(remote.get(id), pending[id]);
      items.clear();
      for (const [id, d] of remote) items.set(id, d);
      for (const id in pending) if (pending[id] === null) items.delete(id); else items.set(id, pending[id]);
      cache(); onChange('data');
      if (first) { savePending(); for (const id in pending) push(id); }
    }, () => { clearTimeout(slow); setMode('error'); });
  }

  return {
    items, ls,
    get mode() { return mode; },
    get waiting() { return Object.keys(pending).length; },
    get: id => items.get(id),
    list: type => [...items].filter(([, d]) => d.type === type).map(([id, d]) => ({ id, ...d })),
    save(id, doc) { const now = Date.now(); put(id, { created: now, ...doc, updated: now }); },
    remove(id) { const d = items.get(id); put(id, null); return d; },
    restore(id, doc) { put(id, doc); },
    retry() { for (const id in pending) push(id); },
    newId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    start(cb) {
      onChange = cb;
      for (const [id, d] of Object.entries(ls.get('bsn-items', {}))) items.set(id, d);
      pending = ls.get('bsn-pending', {});
      for (const id in pending) if (pending[id] === null) items.delete(id); else items.set(id, pending[id]);
      addEventListener('pagehide', flushCache);
      connect();
    }
  };
})();
