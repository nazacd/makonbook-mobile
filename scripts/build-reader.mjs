// Builds assets/reader/reader.html: the Library's reader page, shown in a web
// view (src/app/(app)/library/read/[id].tsx). It is one self-contained file,
// pdf.js and its worker included, so a book already on the phone opens with no
// connection. Run it again only to move to another pdf.js version:
//
//   node scripts/build-reader.mjs [path/to/node_modules/pdfjs-dist]
//
// pdf.js (pdfjs-dist, the legacy build) is Mozilla's, under the Apache License
// 2.0. It isn't a dependency of the app: only this page carries it. The default
// path is the web app's copy, so the phone and the web read with the same version.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pdfjs = process.argv[2] ?? join(process.env.HOME, 'nazacd/2026/makonbook-web/node_modules/pdfjs-dist');
const version = JSON.parse(readFileSync(join(pdfjs, 'package.json'), 'utf8')).version;
const b64 = (file) => readFileSync(join(pdfjs, 'legacy/build', file)).toString('base64');

// The page's own script. It gets `window.BOOK` ({ file, page, bg }) from the
// app before it runs, and tells the app what happens with postMessage:
// { type: 'ready', pages }, { type: 'page', page }, { type: 'tap' }, { type: 'error', message }.
// The app turns pages with window.go(n).
const script = String.raw`
(async function () {
  const post = (m) => window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m));
  try {
    const cfg = window.BOOK || {};
    document.documentElement.style.setProperty('--bg', cfg.bg || '#17151c');
    // The library and its worker travel inside this page as text: a module is made of each.
    const url = (id) => URL.createObjectURL(new Blob([Uint8Array.from(atob(document.getElementById(id).textContent), (c) => c.charCodeAt(0))], { type: 'text/javascript' }));
    const pdfjs = await import(url('lib'));
    pdfjs.GlobalWorkerOptions.workerSrc = url('worker');

    // The book is a file beside this page. fetch() refuses file addresses; XMLHttpRequest reads them.
    const data = await new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('GET', cfg.file);
      x.responseType = 'arraybuffer';
      x.onload = () => (x.response && x.response.byteLength ? resolve(x.response) : reject(new Error('The book’s file is empty.')));
      x.onerror = () => reject(new Error('The book’s file couldn’t be read.'));
      x.send();
    });
    const doc = await pdfjs.getDocument({ data }).promise;
    const stage = document.getElementById('stage');
    const canvas = document.getElementById('page');
    const ctx = canvas.getContext('2d');
    let at = 0;
    let task = null;

    async function show(n) {
      n = Math.min(doc.numPages, Math.max(1, Math.round(n) || 1));
      at = n;
      const page = await doc.getPage(n);
      if (at !== n) return; // another page was asked for meanwhile
      const base = page.getViewport({ scale: 1 });
      // The page fills the width; a tall one scrolls. Drawn finer than the screen, so pinching in stays sharp,
      // but never so large that the phone runs out of memory.
      const fit = window.innerWidth / base.width;
      const fine = Math.min((window.devicePixelRatio || 1) * 1.5, Math.sqrt(12e6 / (base.width * fit * base.height * fit)));
      const view = page.getViewport({ scale: fit * fine });
      if (task) task.cancel();
      canvas.width = Math.floor(view.width);
      canvas.height = Math.floor(view.height);
      canvas.style.width = Math.floor(base.width * fit) + 'px';
      canvas.style.height = Math.floor(base.height * fit) + 'px';
      stage.scrollTop = 0;
      task = page.render({ canvasContext: ctx, viewport: view });
      try {
        await task.promise;
      } catch (e) {
        return; // cancelled for the next page
      }
      post({ type: 'page', page: n });
    }
    window.go = show;

    // A press at either side turns the page, in the middle it is the app's (its bars come and go); a swipe
    // sideways turns it too. Not while pinched in: then a finger moves the page about.
    let down = null;
    const pinched = () => window.visualViewport && window.visualViewport.scale > 1.05;
    stage.addEventListener('touchstart', (e) => { down = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!down || pinched()) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - down.x;
      const dy = t.clientY - down.y;
      const quick = Date.now() - down.t < 500;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) show(at + (dx < 0 ? 1 : -1));
      else if (quick && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        if (t.clientX < window.innerWidth * 0.25) show(at - 1);
        else if (t.clientX > window.innerWidth * 0.75) show(at + 1);
        else post({ type: 'tap' });
      }
      down = null;
    }, { passive: true });
    window.addEventListener('resize', () => at && show(at));

    post({ type: 'ready', pages: doc.numPages });
    await show(cfg.page || 1);
  } catch (e) {
    post({ type: 'error', message: String((e && e.message) || e) });
  }
})();
`;

const html = `<!doctype html>
<!-- The Library's reader. Built by scripts/build-reader.mjs: edit that, not this file.
     pdf.js ${version} (pdfjs-dist, legacy build) is included below as text.
     Copyright Mozilla Foundation, licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0 -->
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=5, user-scalable=yes">
<style>
html, body { margin: 0; height: 100%; background: var(--bg, #17151c); -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
#stage { position: absolute; top: 0; right: 0; bottom: 0; left: 0; overflow: auto; display: flex; }
#page { display: block; margin: auto; background: #fff; }
</style>
</head>
<body>
<div id="stage"><canvas id="page"></canvas></div>
<script type="text/plain" id="lib">${b64('pdf.min.mjs')}</script>
<script type="text/plain" id="worker">${b64('pdf.worker.min.mjs')}</script>
<script>${script}</script>
</body>
</html>
`;
const out = join(here, '../assets/reader/reader.html');
writeFileSync(out, html);
console.log(`reader.html: pdf.js ${version}, ${(html.length / 1e6).toFixed(1)} MB`);
