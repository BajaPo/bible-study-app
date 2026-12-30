// Installing on the Home Screen and working offline. Does nothing inside Claude, which has no service worker.
// sw.js keeps the app files; this keeps the Bible text, one file at a time, picking up where it left off.
const Offline = (() => {
  const CACHE = 'bsn-bible-1';   // raise the number if the text in bible/ ever changes
  const supported = !window.claude?.use && 'serviceWorker' in navigator && 'caches' in window;
  const files = Object.keys(TRANSLATIONS).flatMap(t => PARTS.map((_, p) => `bible/${t}-${p + 1}.json`));
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let state = 'saving', done = 0, prompt = null, busy = false, onChange = () => {};
  const set = s => { state = s; onChange(); };

  async function save() {
    if (!supported || busy || state === 'ready') return;
    busy = true; set('saving');
    try {
      await navigator.serviceWorker.register('sw.js');
      const c = await caches.open(CACHE);
      done = 0;
      for (const f of files) { if (!await c.match(f, { ignoreVary: true })) await c.add(f); done++; onChange(); }
      await navigator.serviceWorker.ready;
      for (const k of await caches.keys()) if (k.startsWith('bsn-bible-') && k !== CACHE) await caches.delete(k);
      set('ready');
    } catch { set('failed'); }
    busy = false;
  }
  async function install() {
    const p = prompt; if (!p) return;
    prompt = null; await p.prompt(); onChange();
  }

  return {
    supported, installed, apple, install, save,
    get state() { return state; },
    get percent() { return Math.round(done / files.length * 100); },
    get canInstall() { return !!prompt; },
    start(cb) {
      onChange = cb;
      if (!supported) return;
      addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; onChange(); });
      addEventListener('appinstalled', () => { prompt = null; onChange(); });
      addEventListener('online', save);
      if (installed) navigator.storage?.persist?.().catch(() => {});   // ask the browser not to clear notes when space runs low
      document.readyState === 'complete' ? save() : addEventListener('load', save);
    }
  };
})();
