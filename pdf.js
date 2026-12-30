// Makes the backup PDF on this device: nothing is uploaded. No library.
// Pages are drawn on a canvas, so any language or emoji the device can show comes out right, with an
// invisible text layer (Latin letters) for searching and copying. The backup itself is attached inside
// the PDF, which is how "Restore a backup" can read it. Keep the MARK text stable, or old PDFs stop restoring.
const Pdf = (() => {
  const W = 612, H = 792, M = 58, S = 2.5, INK = [16, 50, 75], MARK = '/BSNBackup 1';
  const supported = 'CompressionStream' in window && 'DecompressionStream' in window;
  const STYLE = {   // font, size, line height, space before, space needed below to start here
    title: ['400', '"Study Display",Georgia,serif', 38, 44, 0, 0], section: ['400', '"Study Display",Georgia,serif', 26, 32, 30, 110],
    head: ['400', '"Study Display",Georgia,serif', 17, 22, 20, 70], label: ['600', 'Quicksand,sans-serif', 9.5, 14, 9, 34],
    meta: ['500', 'Quicksand,sans-serif', 10, 15, 2, 0], text: ['400', 'Quicksand,sans-serif', 11, 17, 0, 0]
  };
  const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));   // one byte per character
  const pipe = async (data, stream) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer());
  const deflate = d => pipe(d, new CompressionStream('deflate'));
  const CP = {}; [...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'].forEach((c, i) => { CP[c] = [128, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 142, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 158, 159][i]; });
  const literal = s => '(' + [...s].map(c => { const n = CP[c] || c.codePointAt(0); return n > 255 || n < 32 ? '' : /[()\\]/.test(c) ? '\\' + c : String.fromCharCode(n); }).join('') + ')';

  function wrap(cx, text, width) {
    const out = [];
    for (const para of String(text).replace(/\r/g, '').replace(/\t/g, '    ').split('\n')) {
      let line = '';
      for (const word of para.split(/(?<=\s)/)) {
        if (cx.measureText(line + word.trimEnd()).width <= width) { line += word; continue; }
        if (line) out.push(line.trimEnd());
        line = '';
        if (cx.measureText(word.trimEnd()).width <= width) { line = word; continue; }
        for (const c of word) { if (line && cx.measureText(line + c).width > width) { out.push(line); line = ''; } line += c; }   // long link, or a language without spaces
      }
      out.push(line.trimEnd());
    }
    return out;
  }

  // blocks: [style name, text]. backup: the text to attach. Resolves to { blob, pages }.
  async function make(blocks, backup, name, onPage) {
    const all = blocks.map(b => b[1]).join('');
    await Promise.all(Object.values(STYLE).map(([w, f, s]) => document.fonts.load(`${w} ${s}px ${f}`, all).catch(() => {})));
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const parts = [bytes('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')], at = []; let size = parts[0].length;
    const put = b => { parts.push(b); size += b.length; };
    const obj = (n, dict, stream) => { at[n] = size; put(bytes(`${n} 0 obj\n${dict}`)); if (stream) { put(bytes('\nstream\n')); put(stream); put(bytes('\nendstream')); } put(bytes('\nendobj\n')); };
    // Objects 1 to 6 are fixed; every page after that takes three.
    const kids = []; let y = 0, layer = '', used = false;
    const clear = () => { cx.setTransform(S, 0, 0, S, 0, 0); cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#000'; cx.textBaseline = 'alphabetic'; y = M; layer = 'BT 3 Tr\n'; used = false; };
    async function finish() {
      const n = 7 + kids.length * 3;
      cx.font = '500 9px Quicksand,sans-serif'; cx.direction = 'ltr'; cx.textAlign = 'center'; cx.fillText(kids.length + 1, W / 2, H - 28);
      const px = cx.getImageData(0, 0, cv.width, cv.height).data, img = new Uint8Array(cv.width * cv.height / 2);   // 16 shades, two pixels a byte
      for (let i = 0, p = 0; i < img.length; i++, p += 8) img[i] = Math.round((255 - (px[p] + px[p + 1] + px[p + 2]) / 3) / 17) << 4 | Math.round((255 - (px[p + 4] + px[p + 5] + px[p + 6]) / 3) / 17);
      const zi = await deflate(img), zc = await deflate(bytes(`q ${W} 0 0 ${H} 0 0 cm /I Do Q\n${layer}ET`));
      const shades = [...Array(16)].map((_, i) => INK.map(c => Math.round(255 + (c - 255) * i / 15).toString(16).padStart(2, '0')).join('')).join('');
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /Font << /F 3 0 R >> /XObject << /I ${n + 2} 0 R >> >> >>`);
      obj(n + 1, `<< /Filter /FlateDecode /Length ${zc.length} >>`, zc);
      obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /BitsPerComponent 4 /ColorSpace [/Indexed /DeviceRGB 15 <${shades}>] /Filter /FlateDecode /Length ${zi.length} >>`, zi);
      kids.push(`${n} 0 R`); onPage?.(kids.length);
    }
    const next = async () => { await finish(); clear(); };
    clear();
    for (const [style, text] of blocks) {
      const [weight, font, px, lh, before, need] = STYLE[style];
      if (used) y += before;
      if (used && y + Math.max(need, lh) > H - M) await next();
      const type = `${weight} ${px}px ${font}`; cx.font = type;
      for (const line of wrap(cx, text, W - M * 2)) {
        if (y + lh > H - M) await next();
        cx.font = type;
        const rtl = /^[^A-Za-z]*[\u0590-\u08ff\ufb1d-\ufefc]/.test(line);
        cx.direction = rtl ? 'rtl' : 'ltr'; cx.textAlign = rtl ? 'right' : 'left';
        cx.fillText(line, rtl ? W - M : M, y + px); used = true;
        if (line) layer += `/F ${px} Tf 1 0 0 1 ${M} ${(H - y - px).toFixed(1)} Tm ${literal(line)} Tj\n`;
        y += lh;
      }
    }
    await finish();
    const zb = await deflate(new TextEncoder().encode(backup));
    obj(1, `<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [${literal(name)} 4 0 R] >> >> >>`);
    obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`);
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    obj(4, `<< /Type /Filespec /F ${literal(name)} /UF ${literal(name)} /Desc (Bible Study backup) /EF << /F 5 0 R >> >>`);
    obj(5, `<< /Type /EmbeddedFile /Subtype /application#2Fjson ${MARK} /Filter /FlateDecode /Length ${zb.length} >>`, zb);
    obj(6, '<< /Title (Bible Study notebook) /Producer (Bible Study) >>');
    const start = size, count = 7 + kids.length * 3;
    put(bytes(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${start}\n%%EOF\n`));
    return { blob: new Blob(parts, { type: 'application/pdf' }), pages: kids.length };
  }

  // The backup text attached to one of our PDFs. Throws for any other PDF.
  async function read(file) {
    const b = new Uint8Array(await file.arrayBuffer());
    const s = new TextDecoder('latin1').decode(b), m = new RegExp(MARK + ' /Filter /FlateDecode /Length (\\d+) >>\\nstream\\n').exec(s);
    if (!m) throw Error('not ours');
    const from = m.index + m[0].length;
    return new TextDecoder().decode(await pipe(b.slice(from, from + +m[1]), new DecompressionStream('deflate')));
  }
  return { supported, make, read };
})();
