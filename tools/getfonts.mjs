// downloads OFL Google Fonts once and writes fonts/fonts.css (self-hosted, no request to Google at runtime)
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// [family, axis spec, subsets to keep]
const fams = [
  ['Shippori Mincho', 'wght@500', ['latin', 'latin-ext']],
  ['Noto Serif', 'wght@500', ['cyrillic', 'cyrillic-ext']],
  ['Frank Ruhl Libre', 'wght@500', ['hebrew', 'latin']],
  ['Amiri', 'wght@400', ['arabic']],
  ['Inter', 'wght@400;500', ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']],
  ['Heebo', 'wght@400;500', ['hebrew']],
  ['Noto Sans Arabic', 'wght@400;500', ['arabic']],
];
let out = '/* self-hosted Google Fonts (OFL), no request to Google at runtime */\n';
for (const [f, spec, keep] of fams) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:${spec}&display=swap`, { headers: { 'user-agent': UA } })).text();
  const re = /\/\* ([\w-]+) \*\/\s*@font-face \{([^}]+)\}/g; let m, n = 0;
  while ((m = re.exec(css))) {
    const sub = m[1]; if (!keep.includes(sub)) continue;
    const body = m[2]; const wt = body.match(/font-weight: (\d+)/)[1]; const st = body.match(/font-style: (\w+)/)[1];
    const url = body.match(/url\((https:[^)]+)\)/)[1];
    const name = `${f.replace(/ /g, '')}-${wt}${st === 'italic' ? 'i' : ''}-${sub}.woff2`;
    fs.writeFileSync('fonts/' + name, Buffer.from(await (await fetch(url)).arrayBuffer())); n++;
    const ur = body.match(/unicode-range: ([^;]+);/)[1];
    out += `@font-face{font-family:'${f}';font-style:${st};font-weight:${wt};font-display:swap;src:url(${name}) format('woff2');unicode-range:${ur}}\n`;
  }
  console.log(f, n);
}
fs.writeFileSync('fonts/fonts.css', out);
