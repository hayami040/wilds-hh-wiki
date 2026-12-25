/**
 * [INPUT]: 依赖 data/*.json、content/*.html、src/core.js、src/app.js、src/css/*.css、src/fonts/*
 * [OUTPUT]: 在 dist/ 生成全部静态页面、样式、脚本、字体、图标与 _headers
 * [POS]: 根目录零依赖静态站构建入口；校验数据完整性并复用 src/core.js 预渲染
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
// 生成 dist/：node build.mjs。没有任何依赖。数据在 data/，文章在 content/，样式和脚本在 src/
import { readFileSync as rd, writeFileSync as wr, mkdirSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
const HH = createRequire(import.meta.url)('./src/core.js');
const J = f => JSON.parse(rd(new URL('./data/' + f + '.json', import.meta.url), 'utf8')), T = f => rd(new URL('./' + f, import.meta.url), 'utf8');
const out = new URL('./dist/', import.meta.url); mkdirSync(out, { recursive: true });
const { _说明, ...notes } = J('notes');
const data = { mel: J('melodies'), horns: J('horns'), combos: J('combos'), bubbles: J('bubbles'), moves: J('moves'), notes, pinyin: J('pinyin'), pages: J('pages'), alias: J('alias') };
const SYNC = '2026-12-25', SITE = '荒野狩猎笛百科', REPO = 'https://github.com/hayami040/wilds-hh-wiki', SRC = 'https://www.wicurio.com/wildskaripi/index.php?';

// 数据先查一遍，有问题就停：编号不重复、笛和音色/响玉对得上、别名有效、名字都有拼音、说明没有落下
const bad = [], dup = a => a.filter((x, i) => a.indexOf(x) !== i);
const allMoves = data.moves.groups.flatMap(g => g.rows);
for (const [n, a] of [['旋律', data.mel], ['笛', data.horns], ['招式', allMoves]]) { const d = dup(a.map(x => x.id)); if (d.length) bad.push(n + '编号重复：' + d); }
{ const d = dup(data.combos.map(c => c.c)); if (d.length) bad.push('音色组合重复：' + d); }
const CB = new Set(data.combos.map(c => c.c)), BUB = new Set(data.bubbles.map(b => b.name)), MVID = new Set(allMoves.map(r => r.id));
for (const h of data.horns) { if (h.c && !CB.has(h.c)) bad.push('笛的音色不在音色表里：' + h.zh); if (!BUB.has(h.bub)) bad.push('笛的响玉不在响玉表里：' + h.zh + ' ' + h.bub); }
for (const k of Object.keys(data.alias)) if (!MVID.has(k)) bad.push('招式别名指向不存在的招式：' + k);
for (const m of data.mel) { if (!(notes[m.id] || (m.id.startsWith('resist-') && notes.resist))) bad.push('没有说明：' + m.name); for (const l of m.lv) for (const x of l.lines) { if (x.c && !CB.has(x.c)) bad.push('谱子的音色不对：' + l.name + x.c); for (const n of x.n) for (const c of n) if (x.c && !(x.c.includes(c))) bad.push(`谱子里有这组音色没有的音：${l.name} ${x.c} ${n}`); } }
const searchable = [
  ...data.mel.flatMap(m => [m.name, ...m.alias, ...m.old, ...m.lv.map(l => l.name)]),
  ...data.horns.flatMap(h => [h.zh, h.mon, ...(h.old || []), ...h.sk.map(s => s[0])]),
  ...data.combos.flatMap(c => [c.c, ...(c.series || [])]),
  ...allMoves.map(r => r.name),
  ...Object.values(data.alias).flat(),
  ...data.pages.flatMap(p => [p.name, ...(p.alias || []), ...(p.has || [])]),
  '毕业笛巨戟机械笛',
];
for (const t of searchable) for (const c of t) if (/[\u4e00-\u9fff]/.test(c) && !data.pinyin[c]) bad.push(`“${c}”没有拼音，重跑 scripts/pinyin.js`);
if (bad.length) { console.error([...new Set(bad)].join('\n')); process.exit(1); }
// 大字用的粗宋体只切了名字里的字，缺了不影响使用（用系统宋体顶上），只提醒一句
const cut = new Set(T('src/fonts/title.txt')), miss = new Set([...data.mel.map(m => m.name), ...data.horns.map(h => h.zh), ...allMoves.map(r => r.name), ...data.pages.map(p => p.name)].join('').replace(/\s/g, '')); for (const c of cut) miss.delete(c);
if (miss.size) console.warn(`粗宋体里没有“${[...miss].join('')}”，这几个字会用系统自带的宋体。想补上，看 scripts/title-font.py 开头的说明`);

HH.init(structuredClone(data));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 8), V = {};
const put = (name, s) => { wr(new URL(name, out), s); V[name] = hash(s); };
mkdirSync(new URL('fonts/', out), { recursive: true });
for (const f of ['title.woff2', 'OFL.txt']) { const b = rd(new URL('./src/fonts/' + f, import.meta.url)); wr(new URL('fonts/' + f, out), b); V['fonts/' + f] = hash(b); }
put('data.js', 'window.DATA=' + JSON.stringify(data).replace(/</g, '\\u003c') + ';\n');
for (const f of ['core.js', 'app.js']) put(f, T('src/' + f));
const css = ['base', 'answer', 'home', 'page', 'melody', 'horns', 'moves', 'article'].map(f => T('src/css/' + f + '.css')).join('\n').replace('url(fonts/title.woff2)', `url(fonts/title.woff2?v=${V['fonts/title.woff2']})`);
put('style.css', css);   // 样式按页分开写，这里拼成一个文件
put('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#161616"/><g fill="#fff"><ellipse cx="10.4" cy="22.4" rx="4" ry="3" transform="rotate(-20 10.4 22.4)"/><ellipse cx="21.4" cy="20.4" rx="4" ry="3" transform="rotate(-20 21.4 20.4)"/><path d="M12.8 8.6 25 6.2v14h-1.6V11l-9 1.8v9.6h-1.6z"/></g></svg>\n');

const SYM = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="n1" viewBox="0 0 12 24"><ellipse cx="5" cy="19.6" rx="4.4" ry="3.3" transform="rotate(-20 5 19.6)"/><rect x="7.6" y="2" width="1.7" height="17"/></symbol><symbol id="n2" viewBox="0 0 15 24"><ellipse cx="5" cy="19.6" rx="4.4" ry="3.3" transform="rotate(-20 5 19.6)"/><path d="M7.6 2h1.7c.4 3.2 4.7 4.4 4.7 8.6 0 1.7-.6 3-1.4 4 .3-3.6-1.7-5-3.3-5.7V19H7.6z"/></symbol><symbol id="n3" viewBox="0 0 22 24"><ellipse cx="4.6" cy="20" rx="4" ry="3" transform="rotate(-20 4.6 20)"/><ellipse cx="16.4" cy="17.8" rx="4" ry="3" transform="rotate(-20 16.4 17.8)"/><path d="M6.8 4.6 20.3 2v15.2h-1.7V6.9L8.5 8.8v10.6H6.8z"/></symbol></svg>';
const PAST = [['KARIKARIP', 'http://www33.atwiki.jp/karipi/'], ['MHP3', 'http://www43.atwiki.jp/mhp3_karipi/'], ['MH3G', 'http://www18.atwiki.jp/mh3g_karipi/'], ['MH4', 'http://www55.atwiki.jp/mh4_karipi/'], ['MH4G', 'http://seesaawiki.jp/mh4g_karipi/'], ['MHX', 'http://www33.atwiki.jp/mhx_karipi/'], ['MHW', 'http://seesaawiki.jp/karikaripi_world/'], ['MHRise', 'https://www.wicurio.com/risekaripi/']];
const links = data.pages.map(p => [p.file, p.name]);
// 搜索栏和结果，全站同一份：首页直接放在正文里；别的页放在浮层里，点右上角的搜索就地打开，不换页
const seek = (close = '') => `<form class="ask" role="search"><div class="bar"><label class="line">${HH.LENS.replace('class="i"', 'class="i lens"')}<span class="vh">搜索旋律、笛名、招式</span><input id="q" type="search" role="combobox" aria-controls="opts" aria-expanded="false" aria-autocomplete="list" placeholder="旋律、笛名、招式" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><span class="gh" id="gh" aria-hidden="true"></span><button type="button" class="x" id="cl" aria-label="清除" hidden>${HH.CROSS}</button></label>${close}</div><div class="band" id="bn" aria-hidden="true">${['白', '紫', '红', '蓝', '绿', '天蓝', '黄', '橙'].map(c => `<i class="k-${c}"></i>`).join('')}</div></form>
<p class="vh" id="say" role="status"></p><div class="res" id="res"><ul class="opts" id="opts" role="listbox" aria-label="搜索结果"></ul><div class="ans" id="ans"></div></div>`;
function shell(id, title, desc, body, { src, prev, next } = {}) {
  const file = id + '.html', home = id === 'index';
  return `<!doctype html>
<html lang="zh-CN" data-pad="ps">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="icon" href="favicon.svg?v=${V['favicon.svg']}" type="image/svg+xml">
<link rel="preload" href="fonts/title.woff2?v=${V['fonts/title.woff2']}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css?v=${V['style.css']}">
</head>
<body data-page="${id}">
${SYM}
<header class="top"><div class="wrap"><a class="logo" href="index.html">${SITE}</a><nav class="nav" aria-label="页面">${links.map(([f, n]) => `<a href="${f}"${f === file ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>${home ? '' : `<button type="button" class="find" id="fd" aria-label="搜索" aria-haspopup="dialog">${HH.LENS}<span>搜索</span><kbd aria-hidden="true">/</kbd></button>`}</div></header>
<main>${body}</main>
${prev ? `<div class="wrap"><nav class="pn2" aria-label="前后页"><a href="${prev[0]}">← ${prev[1]}</a>${next ? `<a href="${next[0]}">${next[1]} →</a>` : ''}</nav></div>` : ''}
<footer class="end"><div class="wrap">${src ? `<p>这一页对应的日文原页：${src.map(([p, d]) => `<a href="${SRC}${encodeURIComponent(p)}" lang="ja">${p}</a>（${d}）`).join('，')}</p>` : ''}
<p>玩家自己做的，不是官方网站。资料来自日文<a href="${SRC}FrontPage" lang="ja">MHWilds 狩猟笛wiki</a>，同步到<span class="nw">${SYNC}</span>。游戏数据和图像的权利归CAPCOM。</p>
<p>纠错和源文件在<a href="${REPO}">GitHub</a>。</p>
<p class="old">历代狩猎笛wiki：${PAST.map(([n, u]) => `<a href="${u}">${n}</a>`).join(' ')}</p></div></footer>
<div class="dock"><button type="button" id="pg">页面</button><button type="button" id="tc" hidden>目录</button></div>
<dialog id="pd" class="sheet" closedby="any" aria-label="页面"><div class="sh"><strong>页面</strong><button type="button" class="x" data-close aria-label="关闭">${HH.CROSS}</button></div><a href="index.html"${home ? ' aria-current="page"' : ''}>首页</a>${links.map(([f, n]) => `<a href="${f}"${f === file ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</dialog>
<dialog id="td" class="sheet" closedby="any" aria-label="目录"><div class="sh"><strong>目录</strong><button type="button" class="x" data-close aria-label="关闭">${HH.CROSS}</button></div><div id="tl"></div></dialog>
${home ? '' : `<dialog id="sd" class="seek" closedby="any" aria-label="搜索">${seek('<button type="button" class="no" data-close>关闭</button>')}</dialog>
`}<script src="data.js?v=${V['data.js']}"></script><script src="core.js?v=${V['core.js']}"></script><script src="app.js?v=${V['app.js']}"></script>
</body>
</html>
`;
}
// 首页：空着的时候那一段（大字和墙）是现成的网页内容，不开脚本也在。墙要铺到屏幕两边，所以放在 .wrap 外面
put('index.html', shell('index', SITE, '怪物猎人荒野狩猎笛的旋律、谱子、笛子数值和招式动作值，输入名字就能查。', `<div class="wrap"><h1 class="vh">${SITE}</h1>${seek()}</div>${HH.contents()}`));
const E = new URLSearchParams(), D = { melody: '荒野全部旋律的效果、持续时间、谱子和能吹的狩猎笛，可以按音色筛选。', horns: '荒野狩猎笛最终强化的攻击、属性、锋利度、插槽、技能、响玉和响周波。', moves: '荒野狩猎笛每个招式的按键、动作值、昏厥值和减气值。', ascendance: '怪物猎人荒野凌越公测里狩猎笛的改动和动作值。' };
data.pages.forEach((p, i) => {
  const id = p.file.replace('.html', ''), nav = { src: p.src, prev: i ? links[i - 1] : ['index.html', '首页'], next: links[i + 1] };
  let body, title = p.name;
  if (HH[id]) body = `<div class="wrap">${HH[id](E)}</div>`;
  else {
    const raw = T('content/' + id + '.html'), tm = raw.match(/<!-- 标题\|(.+?) -->/);
    if (!tm) { console.error(`content/${id}.html 缺少 <!-- 标题|... -->`); process.exit(1); }
    title = tm[1]; const toc = [];
    const h = raw.replace(/<!--[\s\S]*?-->\n?/, '').replace(/<h2>(.+?)<\/h2>/g, (m, t) => { toc.push(t); return `<h2 id="a${toc.length}">${t}</h2>`; }).split(/(<[^>]+>)/).map(x => x[0] === '<' ? x : HH.nb(x).replace(/\{\w+\}/g, k => HH.keys(k))).join('');
    body = `<div class="wrap"><div class="ph"><h1>${title}</h1>${h.replace(/<\/p>/, `</p></div><div class="art"><nav class="toc" aria-label="本页目录">${toc.map((t, j) => `<a href="#a${j + 1}">${t}</a>`).join('')}</nav>`)}</div></div>`;   // 开头第一段放在页名旁边；目录只给手机底栏用
  }
  put(p.file, shell(id, title + '，' + SITE, D[id], body, nav));
});
// 打不开的网址都会显示 404.html，深一层的（如 /a/b/c）也是，所以要写明网站放在哪个路径下：环境变量 BASE，如 /wilds-hh-wiki/，没给就是 /
const BASE = `/${process.env.BASE || ''}/`.replace(/\/+/g, '/');
put('404.html', shell('404', '没有这一页，' + SITE, '没有这一页', `<div class="wrap"><div class="ph"><h1>没有这一页</h1></div><p><a class="u" href="index.html">去搜索</a></p></div>`).replace('<head>', `<head>\n<base href="${BASE}">`));
put('_headers', '/*\n  X-Content-Type-Options: nosniff\n');
let raw = 0, gz = 0; const rows = [];
for (const f of readdirSync(out)) { if (f.startsWith('.') || !statSync(new URL(f, out)).isFile()) continue; const b = rd(new URL(f, out)); raw += b.length; const z = gzipSync(b).length; gz += z; rows.push(`${f} ${(b.length / 1024).toFixed(0)}KB → ${(z / 1024).toFixed(1)}KB`); }
const first = ['index.html', 'style.css', 'data.js', 'core.js', 'app.js'].reduce((a, f) => a + gzipSync(rd(new URL(f, out))).length, 0);
console.log(rows.join('\n')); const kb = f => (statSync(new URL(f, out)).size / 1024).toFixed(0);
console.log(`首页第一次打开要下载 ${(first / 1024).toFixed(0)}KB（压缩后），加字体 ${kb('fonts/title.woff2')}KB`);
