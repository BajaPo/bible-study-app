# Bible study notebook

Free phone-first web app that anyone can use, with no account. It began as a replacement for Baja's printed notebook (designed in Affinity), plus separate Bible, notes and devotional apps. Keep personal names out of the app itself. Live at https://bible-study-app-azure.vercel.app (Vercel publishes `main`). Plain HTML, CSS and JavaScript. No build step: serve the folder and open `index.html`.

## Files
- `index.html`: page shell and all styles. Colors are the custom properties at the top (light and dark).
- `data.js`: fixed content. Books, study methods (`METHODS`), page templates (`TYPES`), topics, verse of the day. To add a field to a page, add a line here.
- `store.js`: saving. In Claude it uses the artifact database; anywhere else it uses this browser's localStorage. Swap `connect()` and `push()` for a real backend.
- `app.js`: views, reference parser, search, editor.
- `pdf.js`: makes the backup PDF on the device and reads one back. The backup data is attached inside the PDF, so never change its `MARK`. `notebookBlocks()` in `app.js` decides what is printed.
- `offline.js`: Home Screen install and the offline copy of the Bible text. If text in `bible/` changes, raise the number in its `CACHE` name.
- `sw.js`: service worker that opens the app offline. Add any new file the app loads to its `SHELL` list. If a font or icon changes, give it a new file name.
- `manifest.webmanifest`, `icons/`: name and icon for the Home Screen.
- `bible/`: BSB and KJV text, 8 files each, one chapter per line as `[bookIndex, [verses]]`. `PARTS` in `data.js` lists the first book of each file.

- `fonts/study-display.woff2`: title font. Gloock narrowed to 87%, a free stand-in for Black Mango (paid, by Creativemedialab), under the license in `fonts/OFL.txt`. To use real Black Mango, buy a web license, change the `@font-face` at the top of `index.html`, and set `--thick` to 0.
- Everything else is Quicksand Light (300), with heavier weights for labels and buttons. It is from Google Fonts, kept in `fonts/` with its license so it works offline. The "B" on the icons is Yellowtail.

## Rules
- Keep field keys and document ids stable, or convert old pages. People's notes depend on them.
- People's notes stay on their device. Never upload them: the PDF goes out through the phone's share menu, by the person's own choice.
- Escape everything the user typed with `esc()` before it goes into HTML.
- BSB is public domain (CC0). KJV is public domain in the US. NIV, ESV, NLT and similar need a license or an API key from the publisher; do not paste their text in.
- KJV "LORD" capitals were restored from the American King James Version, because the source file had lost them.
- Check every change at 360 to 390px wide, in light and dark.

## To run as its own site (partly built)
1. Sign-in and a database, so notes sync between phone and computer. Without this, notes stay in one browser.
2. Done: installs on the Home Screen and works offline. Needs https (or localhost). On iPhone the Home Screen app keeps its own notes, separate from Safari.
3. Bring notes over: Notebook > Text size, translation and backup > Save a backup, then Restore a backup on the new site.

## From the printed notebook
Dividers: Bible Study, Devotionals & Plans, Favorite Verses & Stories, Sermon Notes. Book pages: Author & Audience, Themes & Major Stories, Scriptures to Remember. Study insert: Date, Source, Passage Quoted, Sections Read, Themes / Message, Learnings, Application & Prayer. Sermon insert: Date, Church & Pastor, Sermon Title, Key Points, Sermon Notes, Scripture References / Deeper Study. Methods: SOAP, REAP, AEIOU, the 5 W's. Year tracker and devotional plans.
Added for the app: quotes, study guides, journal, highlights, search.
