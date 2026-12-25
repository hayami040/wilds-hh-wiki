/**
 * [INPUT]: 依赖 data/*.json、src/core.js 与 dist/*.html
 * [OUTPUT]: 校验静态页面、条目详情、链接、旧称、404 base 与搜索排序是否完整一致
 * [POS]: checks/ 无浏览器静态核对脚本，同时在 GitHub Actions 部署前执行
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
// 不开浏览器：数据和生成的页面逐条对，链接都通，没有漏出来的 undefined，没有旧叫法
import { readFileSync as rd, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { F } from './lib.mjs';
// 拆页面用的标签，页面结构变了只改这里：旋律页的一行、它的谱子列表、列表里的一条；一把笛从哪起到哪止、里面的一首旋律；一个招式从哪起到哪止
const TAG = { row: '<article ', list: ['<ul class="c5">', '</ul>'], li: '<li', horn: id => [`id="${id}"`, '</tbody>'], song: '<li data-n', move: id => [`id="v-${id}"`, '</tbody>'] };
const root = new URL('../', import.meta.url), J = f => JSON.parse(rd(new URL('data/' + f + '.json', root), 'utf8')), HH = createRequire(import.meta.url)('../src/core.js');
const { _说明, ...notes } = J('notes'), data = { mel: J('melodies'), horns: J('horns'), combos: J('combos'), bubbles: J('bubbles'), moves: J('moves'), notes, pinyin: J('pinyin'), pages: J('pages'), alias: J('alias') };
HH.init(structuredClone(data)); const bad = [], no = (c, t) => { if (!c) bad.push(t); };
const plain = h => h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/[\s\u202f]/g, ''), flat = s => String(s).replace(/\{(\w+)\}/g, '').replace(/[\s\u202f]/g, ''), part = s => s.split(/\{\w+\}/).map(flat).sort((a, b) => b.length - a.length)[0];   // part：按键图标之间最长的一段
const files = readdirSync(fileURLToPath(new URL('dist', root)), { recursive: true }).map(f => f.replaceAll('\\', '/')), P = Object.fromEntries(files.filter(f => f.endsWith('.html')).map(f => [f, rd(new URL('dist/' + f, root), 'utf8')]));
// 切不出来，或者切多了（混进别的条目，少了东西也看不出来），就停下来说明，不拿整页去凑
const stop = t => { console.log(t + '。页面结构改过的话，把 checks/text.mjs 开头的 TAG 一起改掉'); process.exit(1); };
const cut = (h, [a, b], where) => { const i = h.indexOf(a), j = h.indexOf(b, i + a.length); if (i < 0 || j < 0) stop(`${where}找不到 ${i < 0 ? a : b}`); return h.slice(i + a.length, j); };
const item = (f, tag, id, ids) => { const t = cut(P[f], tag(id), f + ' 里'); if (ids.some(x => x !== id && t.includes(tag(x)[0]))) stop(`${f} 里 ${id} 那一段混进了别的条目`); return t; };
// 1 旋律页：每首的名字、效果、叠加后、三档时间、每条谱子和音色，都要在
let lines = 0; const mel = P['melody.html'].split(TAG.row).slice(1), rows = data.mel.reduce((a, m) => a + m.lv.length, 0); if (mel.length !== rows) stop(`旋律页有 ${mel.length} 行，数据里是 ${rows} 行`);
data.mel.flatMap(m => m.lv.map(l => ({ m, l }))).forEach(({ m, l }, i) => {
  const h = mel[i], t = plain(h); for (const x of [l.name, l.eff, l.up, ...(l.t || [])]) if (x) no(t.includes(flat(x)), `旋律页少了：${l.name} ${x}`);
  const li = cut(h, TAG.list, `旋律页的 ${l.name} 里`).split(TAG.li).slice(1); const combo = li.map(y => (y.match(/^ data-c="([^"]*)"/)?.[1] ?? '').split(',')), many = combo.flat().length; no(many === l.lines.length, `${l.name} 谱子条数 ${many}≠${l.lines.length}`);      // 音符一样的几条合成一格，data-c 里写着是哪几组音色
  for (const x of l.lines) { lines++; const all = x.n.map(n => `aria-label="${n.join(' ')}"`); const hit = li.find((y, k) => all.every(a => y.includes(a)) && combo[k].includes(x.c)); no(hit, `${l.name} 少一条谱子 ${x.c} ${x.n}`);
    // 音符的形状就是第几个键：白紫是 1，音色里第二个是 2，第三个是 3
    if (hit && x.c) { const want = x.n.flatMap(n => n.map(c => HH.slotOf(c, HH.split(x.c)))).join(''); no([...hit.matchAll(/<use href="#n(\d)"/g)].map(y => y[1]).join('') === want, `${l.name} ${x.c} 音符形状不对`); const names = data.combos.find(c => c.c === x.c).series || data.horns.filter(y => y.c === x.c).map(y => y.zh); for (const y of names) no(plain(hit).includes(flat(y)), `${l.name} ${x.c} 少了笛 ${y}`); } }
});
// 2 狩猎笛页、招式页：每把、每招的数值都要在
const hid = data.horns.map(h => h.id), vid = data.moves.groups.flatMap(g => g.rows.map(r => r.id));
for (const h of data.horns) { const t = item('horns.html', TAG.horn, h.id, hid), s = plain(t); for (const x of [h.zh, h.atk, h.el + (h.ev || ''), h.aff + '%', h.bub, h.wave, h.sp, h.mon, Math.round(h.atk * 4.2), ...h.sk.map(k => k[0] + (k[1] || ''))]) if (x) no(s.includes(flat(x)), `狩猎笛页少了：${h.zh} ${x}`);
  if (h.c) { const n = data.mel.flatMap(m => m.lv.flatMap(l => l.lines.filter(x => x.c === h.c))).length; no(t.split(TAG.song).length - 1 === n && n >= 4, `${h.zh} 的旋律 ${n} 首没列全`); } }
for (const r of data.moves.groups.flatMap(g => g.rows)) { const s = plain(item('moves.html', TAG.move, r.id, vid)); for (const x of [r.name, r.n, r.a, r.ko, r.ex, r.note]) if (x && x !== '—') no(s.includes(flat(x)), `招式页少了：${r.name} ${x}`); const n = typeof r.text === 'string' ? notes[r.text.slice(1)] : r.text || []; for (const x of n) no(s.includes(part(x)), `招式页少了说明：${r.name}`); }
// 凌越页：公测里改过的数和两个新招都在
{ const s = plain(P['ascendance.html']); for (const x of ['12＋20＋12', '20→75', '100', '(35)', '10×6＋(45)', '(10)×0～3＋10＋15＋15＋(27)＋80', '60＋80＋100', '增幅响轰击', '追击回旋敲打', '能用两次', '回避判定']) no(s.includes(flat(x)), `凌越页少了：${x}`); }
// 3 首页的每一条完整内容
const ids = { ...HH.ids(), c: data.combos.map(c => c.c) }, all = []; for (const t of 'mhvc') for (const id of ids[t]) all.push([t + ' ' + id, HH.answer(t, id)]);
for (const t of 'mhvc') for (const id of ids[t]) { const h = HH.options([{ t, id, name: HH.name(t, id) }], 0); all.push(['名单 ' + id, h]); no(plain(h).length > plain(HH.name(t, id)).length + 2, `名单里的 ${HH.name(t, id)} 后面没有那句话`); }
all.push(['首页空着的时候', HH.contents()]); for (const p of data.pages) all.push(['搜到 ' + p.name, HH.page(p.file)]); for (const f in P) all.push([f, P[f]]);
for (const m of data.mel) { const s = plain(HH.answer('m', m.id)); for (const l of m.lv) for (const x of [l.eff, m.id === 'wave' ? '状态异常456585' : l.up, ...(l.t || [])]) if (x) no(s.includes(flat(x)), `首页的 ${m.name} 少了 ${x}`); for (const x of notes[m.id] || notes.resist) no(s.includes(part(x)), `首页的 ${m.name} 少了说明`); }
// 4 漏出来的程序字样、旧叫法、不通的链接
const NAMES = [...data.horns.map(h => h.zh), ...data.mel.map(m => m.name)].filter(x => x.includes('·'));
const OLD = /重奏|响鸣之曲|挥击|偷袭|加百利|异常状态|水场|攀爬者|眩晕|硬直无效|精灵王的|音之屏障|锐利度/;
for (const [n, h] of all) { const t = h.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|'); no(!/undefined|NaN|\[object|null/.test(h), n + ' 漏出程序字样'); const o = t.match(OLD); no(!o, `${n} 有旧叫法：${o}`); no(!NAMES.reduce((s, x) => s.replaceAll(x, ''), t).includes('·'), n + ' 有分隔用的“·”'); no(!/\{\w+\}/.test(t), n + ' 按键没换成图标');
  for (const [, u] of h.matchAll(/(?<!<base )(?:href|src)="([^"#]+)"/g)) { if (/^https?:/.test(u)) continue; const [f, q] = u.replace(/&amp;/g, '&').split('?'); no(files.includes(f), `${n} 的链接不通：${u}`); if (q && f === 'index.html') { const [t2, v] = q.split('='); no(HH.name(t2, decodeURIComponent(v)), `${n} 指向不存在的条目：${u}`); } } }
// 404.html 会出现在任何网址上，开头要用 <base> 写明网站放在哪个路径下，不然深一层的网址找不到样式和链接
const base = decodeURI(new URL(F).pathname), has = P['404.html'].match(/<head>\s*<base href="([^"]*)">/)?.[1]; no(has === base, `404.html 开头的 <base> 写的是 ${has ?? '（没写）'}，按环境变量 BASE 应该是 ${base}`);
// 5 搜索：每首、每把、每招、每组音色，打全名都排第一；拼音首字母能找到
for (const x of [...data.mel.map(m => ['m', m.id, m.name]), ...data.horns.map(h => ['h', h.id, h.zh]), ...data.combos.map(c => ['c', c.c, c.c]), ...data.moves.groups.flatMap(g => g.rows.map(r => ['v', r.id, r.name, r]))]) { if (typeof x[3]?.text === 'string') continue; const dup = HH.search(x[2], 99).filter(y => y.name === HH.name(x[0], x[1])); no(dup.length === 1, `搜“${x[2]}”有 ${dup.length} 条同名结果`); const r = HH.search(x[2]); no(r[0] && r[0].t === x[0] && r[0].id === x[1], `搜“${x[2]}”第一个是 ${r[0]?.name}`); const py = [...x[2]].map(c => (data.pinyin[c] || [''])[0][0] || '').join(''); if (py.length >= 3 && !/[a-z0-9]/i.test(x[2])) no(HH.search(py, 99).some(y => y.id === x[1]), `搜 ${py} 找不到 ${x[2]}`); }
for (const m of data.mel) for (const o of [...m.old, ...m.alias, ...m.lv.map(l => l.name)]) no(HH.search(o).slice(0, 4).some(y => y.id === m.id), `搜“${o}”前四个里没有 ${m.name}：${HH.search(o).map(y => y.name)}`);
// 技能、招式别名、机械笛别称的拼音首字母与多词技能归因
for (const [q, id] of [['cdmr', 'g-galahad'], ['dry', 'white-rathalos'], ['psk', 'focus'], ['byd', 'onyx-attack'], ['yp', 'melody.html']]) no(HH.search(q, 20).some(y => y.id === id), `搜拼音 ${q} 找不到 ${id}`);
no(HH.search('吹笛名人 锁刃', 10).every(y => y.why === '吹笛名人2'), '多词搜“吹笛名人 锁刃”丢了技能归因');
no(HH.horns(new URLSearchParams('wave=火')).includes('omiltika-element'), '响周波筛火属性漏了太古音响（属性）');
no(HH.horns(new URLSearchParams('wave=麻痹')).includes('omiltika-status'), '响周波筛麻痹漏了太古音响（状态异常）');
console.log(bad.length ? [...new Set(bad)].join('\n') : `内容：${lines} 条谱子、${data.horns.length} 把笛、${ids.v.length} 招、${all.length} 份页面内容都对得上`); process.exitCode = bad.length ? 1 : 0;
