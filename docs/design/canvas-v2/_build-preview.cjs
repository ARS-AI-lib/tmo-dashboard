// Builds a static, browser-openable preview of the v2 design canvas.
// Expands each *.dc.html (sc-for / sc-if + DCLogic.renderVals) into standalone
// HTML, then writes index.html: a contact sheet of live scaled iframes.
// Output goes to _preview/ which is git-ignored. Run: node _build-preview.js
const fs = require('fs');
const path = require('path');

const DIR = __dirname;
const OUT = path.join(DIR, '_preview');
const ORDER = JSON.parse(fs.readFileSync(path.join(DIR, 'canvas.json'), 'utf8'));
const BOARDS = ORDER.order; // board order from canvas.json

class DCLogic {}

// matching close tag, honoring nesting of the same tag name
function findClose(tpl, tag, from) {
  let depth = 1, i = from;
  const openRe = new RegExp('<' + tag + '(?=[\\s>])', 'g');
  const closeRe = new RegExp('</' + tag + '>', 'g');
  while (depth > 0) {
    openRe.lastIndex = i; closeRe.lastIndex = i;
    const o = openRe.exec(tpl), c = closeRe.exec(tpl);
    if (!c) throw new Error('unclosed <' + tag + '>');
    if (o && o.index < c.index) { depth++; i = o.index + o[0].length; }
    else { depth--; if (depth === 0) return c.index; i = c.index + c[0].length; }
  }
}
function resolve(p, ctx) { return p.split('.').reduce((a, k) => (a == null ? a : a[k]), ctx); }
function sub(s, ctx) {
  return s.replace(/\{\{([^}]+)\}\}/g, (m, p) => {
    const v = resolve(p, ctx);
    if (v === undefined) throw new Error('undefined placeholder: ' + p);
    return v;
  });
}
function expand(tpl, ctx) {
  let out = '', i = 0;
  while (i < tpl.length) {
    const f = tpl.indexOf('<sc-for', i), g = tpl.indexOf('<sc-if', i);
    let next = -1, kind = null;
    if (f !== -1 && (g === -1 || f < g)) { next = f; kind = 'for'; }
    else if (g !== -1) { next = g; kind = 'if'; }
    if (next === -1) { out += sub(tpl.slice(i), ctx); break; }
    out += sub(tpl.slice(i, next), ctx);
    const tag = kind === 'for' ? 'sc-for' : 'sc-if';
    const openEnd = tpl.indexOf('>', next);
    const attrs = tpl.slice(next, openEnd);
    const close = findClose(tpl, tag, openEnd + 1);
    const body = tpl.slice(openEnd + 1, close);
    if (kind === 'for') {
      const list = /\{\{([^}]+)\}\}/.exec(attrs)[1];
      const as = /as="([^"]+)"/.exec(attrs)[1];
      const arr = resolve(list, ctx);
      if (!Array.isArray(arr)) throw new Error('list not array: ' + list);
      for (const item of arr) out += expand(body, { ...ctx, [as]: item });
    } else {
      const val = /value="\{\{([^}]+)\}\}"/.exec(attrs)[1];
      if (resolve(val, ctx)) out += expand(body, ctx);
    }
    i = close + ('</' + tag + '>').length;
  }
  return out;
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const cards = [];
for (const file of BOARDS) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const meta = ORDER.boards[file];
  const body = /<script type="text\/x-dc".*?>([\s\S]*?)<\/script>/.exec(src)[1];
  const helmet = /<helmet>([\s\S]*?)<\/helmet>/.exec(src);
  const inner = src.slice(src.indexOf('<x-dc>') + 6, src.lastIndexOf('</x-dc>')).replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const vals = new Function('DCLogic', body + '; return new Component().renderVals();')(DCLogic);
  const html = expand(inner, vals);
  const name = file.replace('.dc.html', '');
  const page = '<!doctype html><html lang="th"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>' + meta.title + '</title>'
    + (helmet ? helmet[1] : '')
    + '</head><body>' + html + '</body></html>';
  fs.writeFileSync(path.join(OUT, name + '.html'), page);
  cards.push({ file: name + '.html', title: meta.title, w: meta.w, h: meta.h, bytes: html.length });
  console.log('OK  ' + file.padEnd(22) + html.length + ' bytes -> _preview/' + name + '.html');
}

// contact sheet: live scaled iframes, click opens full size
const SHEET = `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TMO Dashboard — Redesign v2 (preview)</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0F1B2D;color:#E6ECF4;font-family:'Anuphan','Inter',system-ui,sans-serif;padding:32px 28px 60px}
h1{font-size:22px;font-weight:700;margin:0 0 4px}
.sub{font-size:13.5px;color:#9AA7BA;margin:0 0 6px;max-width:80ch;line-height:1.6}
.legend{font-size:12.5px;color:#B79BEF;background:#1A2540;border:1px solid #2A355A;border-radius:10px;padding:9px 14px;margin:14px 0 26px;max-width:96ch;line-height:1.6}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:24px}
.cell{background:#16213B;border:1px solid #263252;border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
.bar{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:11px 14px;border-bottom:1px solid #263252}
.bar b{font-size:13.5px;font-weight:600;color:#E6ECF4}
.bar a{font-size:12px;color:#7FA8FF;text-decoration:none;white-space:nowrap}
.bar a:hover{text-decoration:underline}
.frame{position:relative;background:#F3F6FB;overflow:hidden}
.frame iframe{border:0;transform-origin:top left;position:absolute;top:0;left:0}
.dim{font-size:11px;color:#8392A8;font-variant-numeric:tabular-nums}
</style></head><body>
<h1>TMO Dashboard · Redesign v2</h1>
<p class="sub">พรีวิวบอร์ดทั้ง ${cards.length} — ภาพในกรอบคือ render จริง (iframe สด ไม่ใช่ screenshot) คลิก “เปิดเต็ม” เพื่อขยายทีละบอร์ด</p>
<p class="legend">ม่วง = โหมดเทียบรอบและรอบที่บันทึกไว้ (identity) ไม่ใช่สีของข้อมูล · ส้ม = สถานะ In Progress และสิ่งที่ต้องติดตามเท่านั้น · Legend สถานะใช้สีเดียวกับ AI Agent Library</p>
<div class="grid">
${cards.map((c, i) => {
  const THUMB_W = 360, scale = THUMB_W / c.w, frameH = Math.round(c.h * scale);
  return `<div class="cell">
    <div class="bar"><b>${i + 1}. ${c.title.replace(/^\d+\s*·\s*/, '')}</b><a href="${c.file}" target="_blank">เปิดเต็ม ↗</a></div>
    <div class="frame" style="height:${frameH}px">
      <iframe src="${c.file}" width="${c.w}" height="${c.h}" style="width:${c.w}px;height:${c.h}px;transform:scale(${scale.toFixed(4)})" scrolling="no" title="${c.title}" loading="lazy"></iframe>
    </div>
    <div class="bar" style="border-top:1px solid #263252;border-bottom:0"><span class="dim">${c.w} × ${c.h} px</span><span class="dim">${(c.bytes / 1024).toFixed(1)} KB</span></div>
  </div>`;
}).join('\n')}
</div>
</body></html>`;
fs.writeFileSync(path.join(OUT, 'index.html'), SHEET);
console.log('\nOK  contact sheet -> _preview/index.html');
console.log('\nOpen with:');
console.log('  open "' + path.join(OUT, 'index.html') + '"');
