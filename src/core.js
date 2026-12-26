/**
 * [INPUT]: 依赖 data/ 结构化数据对象（通过 HH.init 注入）
 * [OUTPUT]: 导出全局 HH / module.exports，提供搜索、条目详情、页面渲染与谱子墙排版算法
 * [POS]: src/ 同构核心，构建期（build.mjs）与浏览器（src/app.js）共享同一套渲染与检索逻辑
 */
/* 搜索和页面内容。构建时在 Node 里跑一遍，生成静态网页；浏览器里搜索、筛选时用的是同一套函数。
   数据全部来自 data/ 里的 JSON，这里不写死任何游戏数值。 */
(function (root) {
'use strict';
const C = {};
let D, FAM, HORN, MOVE, INDEX;
const CAT = ['能力强化', '体力与耐力', '状态无效', '其他', '特殊演奏'];
const COLORS = ['白', '紫', '红', '蓝', '绿', '天蓝', '黄', '橙'];
const T3 = ['不带名人', '名人1\u202f级', '名人2\u202f级'];

/* ---------- 小工具 ---------- */
const NB = '\u202f';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 数字和单位之间放窄的不换行空格；百分号不动
const nb = s => String(s).replace(/(\d)\s*(倍|点|秒|个|把|首|次|组|级|种|条|格|音|手|处|下|年|月|日|跳)/g, '$1' + NB + '$2');
const PS = { Y: '△', B: '○', A: '✕', RT: 'R2', RB: 'R1', LT: 'L2', LS: 'L3', RS: 'R3' };
const keys = s => esc(s).replace(/\{(\w+)\}/g, (m, k) => `<kbd class="k"><span class="ps">${PS[k] || k}</span><span class="xb">${k}</span></kbd>`);
const txt = s => keys(nb(s));
// 答案那一行里，只有数字和单位加重，扫一眼先看到多少；动作值后面附带的冲击波“＋(27)”退到灰色
const eff = s => txt(s).replace(/[＋-]?(?:Lv)?\d+(?:[./]\d+)?(?:%|\u202f(?:倍|点|次))?/g, '<b>$&</b>');
const hits = s => nb(esc(s)).replace(/(?:＋\([^)]*\))+$/, '<span class="dim">$&</span>');
const split = c => String(c || '').match(/天蓝|./g) || [];
const spaced = c => split(c).join(' ');
const uniq = a => [...new Set(a)];
const ic = (p, c) => `<svg class="i${c ? ' ' + c : ''}" viewBox="0 0 16 16" aria-hidden="true">${p}</svg>`;
const LENS = ic('<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3.5 3.5"/>'), CHEV = ic('<path d="m6 3 5 5-5 5"/>', 'chev'), CROSS = ic('<path d="m4 4 8 8M12 4l-8 8"/>');

/* ---------- 音符 ---------- */
const slotOf = (n, S) => n === '白' || n === '紫' ? 1 : Math.max(1, S.indexOf(n) + 1);
const VB = ['', '0 0 12 24', '0 0 15 24', '0 0 22 24'];
function seq(notes, combo, digits = true) {
  const S = split(combo), K = notes.map(n => slotOf(n, S));
  return `<span class="seq" role="img" aria-label="${notes.join(' ')}">${notes.map((n, i) => `<i class="nt k-${n}"><svg viewBox="${VB[K[i]]}">${n === '白' ? `<use class="o" href="#n${K[i]}"/>` : ''}<use href="#n${K[i]}"/></svg></i>`).join('')}</span>${digits ? `<span class="kn" aria-hidden="true">${K.map(k => `<b>${k}</b>`).join('')}</span>` : ''}`;
}
const chips = c => seq(split(c), c, false);

/* ---------- 数据索引 ---------- */
C.init = data => {
  D = data; FAM = {}; HORN = {}; MOVE = {};
  const by = {}; for (const h of D.horns) { HORN[h.id] = h; if (h.c) (by[h.c] ??= []).push(h); }
  const series = Object.fromEntries(D.combos.map(c => [c.c, c.series || null]));
  for (const m of D.mel) { FAM[m.id] = m; for (const l of m.lv) for (const x of l.lines) x.who = x.c ? series[x.c] || by[x.c] : null; }
  for (const g of D.moves.groups) for (const r of g.rows) { r.g = g.name; MOVE[r.id] = r; }
  INDEX = buildIndex();
  return C;
};
const isFinal = l => l.c && split(l.c)[0] !== '白';
const notesOf = id => D.notes[id] || (id.startsWith('resist-') ? D.notes.resist : []);
const own = lv => { const L = lv.flatMap(l => l.lines), h = uniq(L.filter(isFinal).flatMap(l => l.who)).length;
  return h ? h + NB + '把' : uniq(L.filter(l => l.c).flatMap(l => l.who)).length + NB + '个系列'; };
// 一首旋律拿哪条谱子当门面：最高档里，能吹的笛最多的那条
function lead(m) {
  for (const l of [...m.lv].reverse()) {
    const L = l.lines.filter(isFinal).sort((a, b) => b.who.length - a.who.length)[0];
    if (L) return { lv: l, n: L.n[L.n.length - 1], c: L.c };
  }
  const l = m.lv[0], L = l.lines[0]; return { lv: l, n: L.n[L.n.length - 1], c: L.c };
}

/* ---------- 搜索 ---------- */
const norm = s => String(s).toLowerCase().replace(/[\s【】\[\]（）()·＆&'’・,，。.]/g, '');
function buildIndex() {
  const I = [], put = (t, id, name, keys, w) => I.push({ t, id, name, w, keys: keys.filter(Boolean).map(([s, k, why, head]) => ({ s: norm(s), k, why, head })).filter(x => x.s) });
  for (const m of D.mel) put('m', m.id, m.name, [[m.name, 0], ...m.lv.map(l => [l.name, 0]), ...m.old.map(x => [x, .2]), ...m.alias.map(x => [x, .3])], 0);
  for (const h of D.horns) put('h', h.id, h.zh, [[h.zh, 0], [h.ja, .2], [h.mon + '笛', .1], [h.mon, .2], ...(h.mon === '巨戟龙' ? [['毕业笛', .2], ['巨戟机械笛', .2]] : []), ...(h.old || []).map(x => [x, .2]), ...h.sk.map(x => [x[0], 4, x[0] + (x[1] || '')])], .3);
  // 抵消、鸣响、生命既是旋律也是招式：只留旋律那条，动作值和按键放在它里面
  for (const g of D.moves.groups) for (const r of g.rows) if (typeof r.text !== 'string') put('v', r.id, r.name, [[r.name, 0], ...(D.alias[r.id] || []).map(x => [x, .3])], .4);
  for (const c of D.combos) put('c', c.c, spaced(c.c), [[c.c, 0]], .2);
  // has：这一页里讲到的招式，从头打才算找到，免得搜“敲打”也带出这一页
  for (const p of D.pages) put('p', p.file, p.name, [[p.name, 0], ...p.alias.map(x => [x, .3]), ...(p.has || []).map(x => [x, .3, '', true])], .6);
  return I;
}
// 从名字第 i 个字起，q 能不能被一路吃完：每个字可以打汉字、全拼、首字母；最后一个字的拼音可以没打完
function py(s, start, q) {
  const sn = s.length, qn = q.length, seen = new Uint8Array((sn + 1) * (qn + 1));
  return (function go(i, qi) {
    if (qi >= qn) return true;
    if (i >= sn) return false;
    const key = i * (qn + 1) + qi;
    if (seen[key]) return false;
    seen[key] = 1;
    const c = s[i], ch = q[qi];
    if (ch === c && go(i + 1, qi + 1)) return true;
    for (const r of D.pinyin[c] || []) {
      const rl = r.length, rem = qn - qi;
      if (rem >= rl && q.startsWith(r, qi) && go(i + 1, qi + rl)) return true;
      if (rem <= rl && r.startsWith(q.slice(qi))) return true;
      if (ch === r[0] && go(i + 1, qi + 1)) return true;
      if (rl > 1 && r[1] === 'h' && (r[0] === 'z' || r[0] === 'c' || r[0] === 's') && rem >= 2 && ch === r[0] && q[qi + 1] === 'h' && go(i + 1, qi + 2)) return true;
    }
    return false;
  })(start, 0);
}
function hit(s, q) {
  if (s === q) return 0; if (s.startsWith(q)) return 1; if (s.includes(q)) return 2;
  if (/[a-z]/.test(q)) { if (py(s, 0, q)) return 1.5; for (let i = 1; i < s.length; i++) if (py(s, i, q)) return 2.5; }
  return 99;
}
C.search = (raw, max = 12) => {
  // 输入法还没选字时，框里是“ting jue”这样带空格或撇号的拼音，连起来当一个词；全是汉字时，空格分开的词要都命中
  const terms = (/[a-z]/i.test(raw) ? [raw] : raw.split(/\s+/)).map(norm).filter(Boolean);
  if (!terms.length) return [];
  const out = [];
  for (const x of INDEX) {
    let sum = 0, why = '', ok = true;
    for (const q of terms) {
      let best = 99, bw = '';
      for (const k of x.keys) {
        let n = hit(k.s, q) + k.k; if (k.head && n >= 2) n = 99;
        if (n < best) { best = n; bw = k.why || ''; }
      }
      if (best >= 90) { ok = false; break; }
      sum += best; if (bw) why = bw;
    }
    if (ok) out.push([sum + x.w, why ? { ...x, why } : x]);
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, max).map(o => o[1]);
};
C.name = (t, id) => t === 'm' ? FAM[id]?.name : t === 'h' ? HORN[id]?.zh : t === 'v' ? MOVE[id]?.name : t === 'c' && D.combos.some(c => c.c === id) ? spaced(id) : null;
C.href = x => x.t === 'p' ? x.id : `index.html?${x.t}=${encodeURIComponent(x.id)}`;

/* ---------- 一首旋律、一把笛、一个招式的完整内容 ----------
   三种内容一副骨架：左边主栏放要查的，右边窄栏放补充。旋律：谱子 | 说明，效果和时间横跨两栏放最上面；笛：能吹什么 | 数值；招式：数值 | 说明 */
const sheet = (head, top, main, side) => `<article class="a"><header>${head}</header>${top}<div class="am">${main}</div>${side ? `<div class="ax">${side}</div>` : ''}</article>`;
// 名目和数值一行一条
const kv = R => `<dl class="kv num">${R.filter(([, v]) => v !== '' && v != null).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const hornLink = (h, wave) => typeof h === 'string' ? `<span class="dim">${esc(h)}</span>` : `<a href="index.html?h=${h.id}">${esc(h.zh)}</a>${wave && h.wave ? `<span class="dim">【${esc(h.wave)}】</span>` : ''}`;
const who = (l, wave) => l.who ? l.who.map(h => hornLink(h, wave)).join('、') : '<span class="dim">全部狩猎笛</span>';
const sec = x => x.replace(/^\d+/, '<i>$&</i>');
const times = t => t ? `<dl class="t num">${t.map((x, i) => `<div><dt>${T3[i]}</dt><dd>${sec(x)}</dd></div>`).join('')}</dl>` : '';
const score = l => l.n.map(x => seq(x, l.c)).join('<span class="or">或</span>');
const tag = l => l.tag ? `【${l.tag}】` : '';
const doubt = l => l.doubt ? `<p class="dbt"><span class="q">存疑</span>${txt(l.doubt)}</p>` : '';

C.answer = (t, id) => t === 'm' ? ansMelody(FAM[id]) : t === 'h' ? ansHorn(HORN[id]) : t === 'v' ? ansMove(MOVE[id]) : ansCombo(D.combos.find(c => c.c === id));
// 首页弦上要放的音符
C.stage = (t, id) => {
  if (t === 'm') { const l = lead(FAM[id]); return { n: l.n, c: l.c }; }
  if (t === 'h' || t === 'c') { const c = t === 'h' ? HORN[id].c : id; return { n: split(c), c }; }
  // 招式：有谱子的放谱子；普通攻击放它存进去的那个音符，颜色随笛子变，所以画成黑的
  const r = MOVE[id], m = typeof r.text === 'string' ? r.text.slice(1) : id.startsWith('wave-') ? 'wave' : '';
  return m ? C.stage('m', m) : { n: [], c: '', slot: /^[123]/.test(r.n) ? +r.n[0] : 0 };
};
/* ---------- 首页空着的时候：全部谱子铺成一面墙，四个页面的名字是印在墙里的大字 ----------
   一条谱子占“音符数＋1”格，多的一格空着，左右各分一半。大字占整数行，音符整条整条地绕着它走，每一段都从整条开始、到整条结束。
   窗口大小不一样，格子的大小就不一样，所以在浏览器里现算：C.lay 只管算，量大字、摆位置在 app.js 的 wall() */
const COUNT = { 'melody.html': () => D.mel.reduce((a, m) => a + m.lv.length, 0) + '首', 'horns.html': () => D.horns.length + '把', 'moves.html': () => Object.keys(MOVE).length + NB + '招', 'ascendance.html': () => '公测改动' };
const sum = a => a.reduce((x, y) => x + y, 0), sq = x => x * x;
/* 铺墙。W、H 是墙的宽和高；line 是大字的几行，每行几个方框 { l, r, t, b }，左右从墙的左边量，上下从这一行的中线量；S 是每条谱子占几格；
   pitch 是大字叠成几行时的行距，只有一行写 0。
   先定格子：大字占整数行，被它挡住的格子空出来，每行剩下几段。再像排文字一样一段一段放谱子，放不满的空当匀到谱子之间，所以每段两头都对齐。
   返回列数 C、行数 R、行高 y、大字从第几行开始 r0、一行大字占几行 k，和每条谱子的 [行, 列]（没放下的是空）。墙太矮、放不进大字时是 null */
C.lay = (W, H, line, S, pitch) => {
  const N = sum(S), all = S.map((_, i) => i), kind = uniq(S).sort((a, b) => a - b), B = line.flat(), th = Math.max(...B.map(b => b.b)) - Math.min(...B.map(b => b.t));
  function cells(C, R) {
    const y = H / R, w = W / C, h = Math.min(y * .7, w * .9), k = Math.max(1, pitch ? Math.round(pitch / y) : Math.ceil((th + 20 + h) / y - 1)), K = k * line.length, r0 = pitch ? (R - K > 4 ? 1 : 0) : R - K > 3 ? Math.round((R - K) * .58) : 0, seg = [];
    if (K > R) return null;
    for (let i = 0; i < R; i++) {
      const c = (i + .5) * y; let free = [[0, W]];
      line.forEach((g, q) => { const m = (r0 + (q + .5) * k) * y; for (const b of g) if (c + h / 2 + 4 > m + b.t && c - h / 2 - 4 < m + b.b) free = free.flatMap(([l, r]) => [[l, Math.min(r, b.l - 12)], [Math.max(l, b.r + 12), r]]).filter(([l, r]) => r > l); });
      for (const [l, r] of free) { const p = Math.max(0, Math.ceil((l + h / 2) / w - 1)), q = Math.min(C, Math.floor((r - h / 2) / w + 1)); if (q - p >= kind[0]) seg.push([i, p, q]); }
    }
    return { C, R, y, r0, k, seg, room: sum(seg.map(([, p, q]) => q - p)), gap: (k * y + y - h - th) / 2 };
  }
  function fill({ seg, room }, pool) {
    const Q = kind.map(s => pool.filter(i => S[i] === s)), at = S.map(() => null); let todo = [...pool].sort((a, b) => a - b), rest = sum(todo.map(i => S[i]));
    seg.forEach(([row, p, q], n) => {
      const L = q - p, want = L * Math.min(1, rest / room), next = kind.map(() => 0); let best = [], low = 1e9, n1 = 0;
      for (const i of todo) { if (n1 + S[i] / 2 > want) break; n1 += S[i]; next[kind.indexOf(S[i])]++; }
      // 每种宽度用几条：加起来接近这一段该放的，又尽量是排在最前面的那几条
      const cur = new Array(kind.length).fill(0);
      (function go(i, left) {
        if (i === kind.length) {
          let e = Math.abs(L - left - want); for (let j = 0; j < kind.length; j++) e += Math.abs(cur[j] - next[j]);
          if (e < low) { low = e; best = cur.slice(); }
          return;
        }
        const lim = Math.min(Q[i].length, Math.floor(left / kind[i]));
        for (let v = 0; v <= lim; v++) { cur[i] = v; go(i + 1, left - v * kind[i]); }
      })(0, L);
      const put = best.flatMap((v, i) => Q[i].splice(0, v)).sort((a, b) => a - b), used = sum(put.map(i => S[i])), spare = L - used, more = put.map(() => 0); rest -= used; room -= L;
      const putSet = new Set(put); todo = todo.filter(i => !putSet.has(i));
      if (put.length > 1) for (let j = 0; j < spare; j++) more[Math.floor((n * .618 + j / spare) % 1 * (put.length - 1))]++;   // 每行空在不同的地方，免得上下连成一条缝
      let c = put.length > 1 || !p ? p : q - used; put.forEach((i, j) => { at[i] = [row, c]; c += S[i] + more[j]; });
    });
    return Q.every(q => !q.length) || pool.length < S.length ? at : null;
  }
  // 全部谱子都放得下：试各种格子，挑空得匀、不胖不瘦的；叠成几行时，行距也要接近 pitch
  const T = []; for (let R = Math.ceil(H / 96); R <= H / (pitch ? 34 : 26); R++) for (let C = Math.ceil(W * R / H); C <= W * R / H / .56; C++) {
    const t = cells(C, R), more = t ? t.room / N - 1 : -1, near = pitch && t ? t.k * t.y / pitch : 1.02; if (more >= 0 && more < .15 && near > .96 && near < 1.2) T.push({ ...t, cost: sq((more - .04) / .04) + sq((W / C / t.y - .68) / .1) + sq((near - 1.02) / .06) + (pitch ? 0 : sq((t.gap - 18) / 12)) });
  }
  for (const t of T.sort((a, b) => a.cost - b.cost).slice(0, 60)) { const at = fill(t, all); if (at) return { ...t, at }; }
  // 放不下：格子定成看得清的大小（叠成几行时，一行大字占一到三行谱子），每种宽度隔几条取一条，各种形状都有
  const y = pitch ? pitch / (pitch < 48 ? 1 : pitch < 96 ? 2 : 3) : 34; let R = Math.max(1, Math.round(H / y)); if (pitch && H / R < y * .965) R--;
  const t = cells(Math.round(W * R / H / .64), R); if (!t) return null;
  const part = Math.min(1, t.room * .97 / N); return { ...t, at: fill(t, kind.flatMap(s => { const q = all.filter(i => S[i] === s), m = Math.floor(q.length * part); return q.filter((_, j) => Math.floor((j + 1) * m / q.length) > Math.floor(j * m / q.length)); })) };
};
// 页面里的谱子按形状排，一样的挨着，从上到下由疏到密。开头两句脚本：带着要查的东西打开时，这一块还没出现就先记上“在查”，一帧都不画；空着打开时先藏着，等排好了再出现
C.contents = () => {
  const T = D.mel.flatMap(m => m.lv.flatMap(l => l.lines.map(x => { const S = split(x.c), K = x.n.map(n => n.map(c => slotOf(c, S))); return { m, l, x, K, k: K.map(k => k.join('')).join('-') }; }))).sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0), best = lead(FAM.attack);
  const note = (c, k) => `<svg class="n${k} k-${c}">${c === '白' ? `<use class="o" href="#n${k}"/>` : ''}<use href="#n${k}"/></svg>`;
  return `<script>/^\\?[mhvcq]=./.test(location.search)&&document.body.classList.add('asking')</script><div class="idle"><script>{const e=document.currentScript.parentElement;e.classList.add('set','wait');addEventListener('load',()=>{if(e.classList.contains('wait'))e.classList.remove('set','wait')})}</script>
<nav class="big wrap" aria-label="全部页面">${D.pages.map(p => `<a href="${p.file}"><strong>${p.name}</strong><span class="num">${nb(COUNT[p.file]())}</span></a>`).join('')}</nav>
<div class="wall" id="wall" role="toolbar" aria-label="谱子" aria-description="方向键换一首，回车查看"><div>${T.map(t => { const nm = esc(t.l.name), ef = nb(esc(t.l.eff)), on = t.l === best.lv && t.x.c === best.c;
    return `<a${on ? ' class="on"' : ''} style="--s:${t.K.flat().length + t.K.length}" href="index.html?m=${t.m.id}" tabindex="${on ? 0 : -1}" aria-label="${nm}，${ef}">${t.x.n.map((a, j) => a.map((x, q) => note(x, t.K[j][q])).join('')).join('<i></i>')}${on ? `<span class="cap"><strong>${nm}</strong><span>${ef}</span></span>` : ''}</a>`; }).join('')}</div></div></div>`;
};
C.page = id => { const p = D.pages.find(p => p.file === id); return `<p class="to"><a href="${p.file}">${p.name}<span class="num">${nb(COUNT[p.file]())}</span></a></p>`; };

// 响周波：叠加时几首合成一发，各打多少
const waveTable = () => `<table class="wv num"><thead><tr><th scope="col">动作值</th>${[1, 2, 3].map(n => `<th scope="col">${nb(n + '首')}</th>`).join('')}</tr></thead><tbody>${D.moves.groups.find(g => g.id === 'wave').rows.map(r => `<tr><th scope="row"><a href="index.html?v=${r.id}">${r.name.match(/【(.+)】/)[1]}</a></th>${r.a.split('／').map(x => `<td>${x.replace(/[()]/g, '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const up = l => eff(l.up).replace('见招式', '<a class="u" href="moves.html#s-wave">见招式</a>');
const tier = l => l.tag || l.name.slice(-2);      // 档名。风压无效、风压完全无效没有【大】【小】，写成“无效”“完全”
// 效果、叠加后、时间排成一张表，几档上下对着看；没有的列不画
function facts(m, L) {
  const multi = L.length > 1, U = L.some(l => l.up) && m.id !== 'wave', T = L.some(l => l.t);
  const same = T && multi && L.every(l => String(l.t) === String(L[0].t));      // 几档时间都一样，合成一格写一遍
  return `<table class="fx num${multi ? ' multi' : ''}${same ? ' same' : ''}"><thead><tr>${multi ? '<td></td>' : ''}<th scope="col"${U || T ? '' : ' class="vh"'}>效果</th>${U ? '<th scope="col" class="h2">叠加后</th>' : ''}${T ? T3.map((t, i) => `<th scope="col" class="r">${i ? '' : '<span class="over">持续秒数，首次＋叠加</span>'}${t}</th>`).join('') : ''}</tr></thead><tbody>${L.map((l, k) => `<tr>${multi ? `<th scope="row">${tier(l)}</th>` : ''}<td class="e">${eff(l.eff)}</td>${U ? `<td class="up"${l.up ? ' data-l="叠加后"' : ''}>${l.up ? eff(l.up) : ''}</td>` : ''}${T && !(same && k) ? `<td class="cap" aria-hidden="true">持续秒数，首次＋叠加</td>` + (l.t || ['', '', '']).map((t, i) => `<td class="r" data-l="${T3[i]}"${same ? ` rowspan="${L.length}"` : ''}>${sec(t)}</td>`).join('') : ''}</tr>`).join('')}</tbody></table>`;
}
function ansMelody(m) {
  const L = [...m.lv].reverse(), wave = m.id === 'wave', multi = L.length > 1, mv = Object.values(MOVE).find(r => r.text === '@' + m.id);
  const list = l => `<ul class="ls">${[...l.lines].sort((a, b) => (!b.c || isFinal(b)) - (!a.c || isFinal(a))).map(x => `<li data-n="${x.n[x.n.length - 1].join()}" data-c="${x.c}"><span class="sc">${score(x)}</span><span class="wh">${who(x, wave)}</span></li>`).join('')}</ul>`;
  return sheet(`<h2>${esc(m.name)}</h2>`, facts(m, L),
    `${mv ? moveTop(mv) + moveStats(mv) : ''}${wave ? waveTable() : ''}${L.map(l => multi ? `<section class="tier"><h3>${tier(l)}</h3>${list(l)}</section>` : list(l)).join('')}`,
    uniq(L.map(doubt)).join('') + notesOf(m.id).map(p => `<p>${txt(p)}</p>`).join(''));
}
const SL = ['', '①', '②', '③'];
const sharp = x => x ? x[0] + (x[1] ?? '') : '';
const songs = h => D.mel.flatMap(m => m.lv.flatMap(l => l.lines.filter(x => x.c === h.c).map(x => ({ m, l, x }))));
function songList(h) {
  if (!h.c) return `<p>音色、响周波和特殊演奏跟着机械武器的属性走：无属性是紫 蓝 橙，属性是紫 黄 橙，状态异常是紫 天蓝 橙。旋律和同色的<a href="index.html?h=omiltika-raw">太古音响</a>一样。</p>`;
  return `<ul class="sg">${songs(h).map(({ m, l, x }) => `<li data-n="${x.n[x.n.length - 1].join()}" data-c="${x.c}"><span class="sc">${seq(x.n[x.n.length - 1], x.c)}</span><a href="index.html?m=${m.id}">${esc(l.name)}${m.id === 'wave' && h.wave ? `【${esc(h.wave)}】` : ''}</a><span class="dim">${txt(l.eff)}</span></li>`).join('')}</ul>`;
}
// 一组音色：哪些笛是它，能吹什么
function ansCombo(k) {
  return sheet(`<h2>${spaced(k.c)}</h2><p>${(k.series || D.horns.filter(h => h.c === k.c)).map(h => hornLink(h)).join('、')}</p>`, '', songList({ c: k.c, wave: '' }), '');
}
// 最上面一行大字：要查的几个数，名目小、数字大
const lead1 = R => `<dl class="top3 num">${R.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function ansHorn(h) {
  return sheet(`<h2>${esc(h.zh)}</h2><p>${esc(h.mon)}</p>`, lead1([['攻击力', `<b>${h.atk}</b>`], ['属性', h.el ? esc(h.el) + (h.ev ? `<b>${h.ev}</b>` : '') : '无'], ['会心率', `<b>${h.aff}%</b>`], ['锋利度', `${sharp(h.s0)}${h.s5 && h.s5[1] != null ? `<small>匠5${NB}级 ${sharp(h.s5)}</small>` : ''}`]]), songList(h),
    kv([['音色', h.c ? chips(h.c) + spaced(h.c) : ''], ['插槽', h.slots.map(x => SL[x]).join('')], ['武器技能', h.sk.map(x => esc(x[0]) + (x[1] || '')).join('、')], ['响玉', esc(h.bub)], ['响周波', esc(h.wave) || '无'], ['特殊演奏', /随/.test(h.sp) ? esc(h.sp) : esc(h.sp) + '之曲'], ['面板攻击力', Math.round(h.atk * 4.2)], ['其他', esc(h.note)]]));
}
const moveText = r => typeof r.text === 'string' ? D.notes[r.text.slice(1)] || [] : r.text || [];
const dash = x => !x || x === '—' ? '' : hits(x);
const moveTop = r => lead1([...(r.a.startsWith('回复') ? [] : [['动作值', `<b>${hits(r.a)}</b>`]]), ...(r.in && !r.id.startsWith('wave-') ? [['输入', keys(r.in)]] : [])]);
const moveStats = r => kv([[r.id.startsWith('wave-') ? '叠加时合成' : '也可以', r.id.startsWith('wave-') ? r.in : keys(r.alt || '')], ['音符', r.n === '—' ? '' : r.n], ['昏厥', dash(r.ko)], ['减气', dash(r.ex)]]);
function ansMove(r) {
  const T = [r.note, ...moveText(r)].filter(Boolean);
  return sheet(`<h2>${nb(esc(r.name))}</h2>${r.name.includes(r.g) ? '' : `<p>${r.g}</p>`}`, moveTop(r), moveStats(r), T.map(p => `<p>${txt(p)}</p>`).join(''));
}

/* ---------- 搜索结果的名单：名字后面一句话，不点开也知道是什么 ---------- */
const KIND = { m: '旋律', h: '狩猎笛', v: '招式', c: '音色', p: '页面' };
// 笛是按武器技能找到的，就写上那个技能，不然看不出它为什么在这里
const brief = x => {
  if (x.t === 'm') return txt(FAM[x.id].sum);
  if (x.t === 'h') { const h = HORN[x.id]; return `${x.why ? x.why + '，' : ''}攻击力${h.atk}${h.el ? '，' + h.el + (h.ev || '') : ''}`; }
  if (x.t === 'v') { const a = MOVE[x.id].a; return a.startsWith('回复') ? nb(a) : '动作值' + (a.includes('／') ? a.replace(/[()]/g, '') : hits(a)); }
  return x.t === 'c' ? (D.combos.find(c => c.c === x.id).series || D.horns.filter(h => h.c === x.id).map(h => h.zh)).join('、') : '';
};
// 同一类排在一起，各类的先后照第一条的名次
C.group = L => uniq(L.map(x => x.t)).flatMap(t => L.filter(x => x.t === t));
C.options = (L, on, label) => { const li = (x, i, s) => `<li role="option" id="o${i}" aria-selected="${i === on}" data-i="${i}"><b>${nb(esc(x.name))}</b>${s}</li>`;
  return label ? `<li class="lb" role="presentation">${label}</li>` + L.map((x, i) => li(x, i, '')).join('') : L.map((x, i) => (i && x.t === L[i - 1].t ? '' : `<li class="ty" role="presentation">${KIND[x.t]}</li>`) + li(x, i, `<span class="num">${brief(x)}</span>`)).join(''); };

/* ---------- 旋律页 ---------- */
// 一列里最常见的值。和它一样的退成灰色，不一样的才写黑
const most = a => { const n = {}; for (const x of a) n[x] = (n[x] || 0) + 1; return Object.keys(n).sort((x, y) => n[y] - n[x])[0]; };
// 第二层的格子：音符、吹得出来的笛。同一首里音符和键位都一样的并成一格，笛名接着写；紫音符的是笛，白音符的是系列，两种不并。
// data-c 写明这一格是哪几组音色，逗号隔开。one：筛到只剩一组音色，不写笛名，写键位数字
function cells(L, wave, one) {
  const G = new Map();
  for (const x of L) { const S = split(x.c), k = !!isFinal(x) + x.n.map(n => n.map(c => c + slotOf(c, S)).join('')).join('/'); G.has(k) ? G.get(k).push(x) : G.set(k, [x]); }
  // 每把笛连着后面的顿号包成一块，换行时整块走
  const names = X => X[0].who ? X.flatMap(x => x.who).map((h, i, a) => `<span>${hornLink(h, wave)}${i < a.length - 1 ? '、' : ''}</span>`).join('') : who(X[0]);
  return [...G.values()].map(X => `<li data-c="${X.map(x => x.c)}"><span class="sc">${X[0].n.map(n => seq(n, X[0].c, one)).join('<span class="or">或</span>')}</span>${one ? '' : `<span class="wh${X[0].c && !isFinal(X[0]) ? ' dim' : ''}">${names(X)}</span>`}</li>`).join('');
}
C.melody = p => {
  const sel = split(p.get('c')), ok = D.combos.map(c => c.c).filter(c => sel.every(x => split(c).includes(x))), R = [];
  for (const m of D.mel) for (const l of m.lv) { const L = l.lines.filter(x => !x.c || ok.includes(x.c)); if (L.length) R.push({ m, l, L: L.sort((a, b) => isFinal(b) - isFinal(a)) }); }
  const exact = sel.length === 3 && ok.length === 1 ? ok[0] : '';
  const few = R.length <= 12, WAVE = /^白红/, usual = most(D.mel.flatMap(m => m.lv.map(l => l.up).filter(Boolean)));
  let cat = -1;
  const rows = R.map(({ m, l, L }) => {
    const d = l.doubt && (m.id !== 'wave' || L.some(x => WAVE.test(x.c))) && (l.name !== '耐力节约【长】' || L.some(x => x.c === '紫蓝黄'));
    const head = m.cat !== cat && !exact ? `<h2 class="grp">${CAT[cat = m.cat]}</h2>` : '';
    const ti = l.tag ? '小中大短长完'.indexOf(l.tag[0]) : -1;
    const open = R.length === 1, id = `${m.id}${l.tag ? '-' + (ti >= 0 ? 'ABC'[ti % 3] : l.tag) : ''}`;
    const X = exact && m.id === 'self' ? [{ ...L[0], n: L[0].n.filter(n => (n[0] === '白') === (exact[0] === '白')) }] : L;
    return `${head}<article class="row${open ? ' open' : ''}" id="${id}"><h3 class="c1"><button class="ex" aria-expanded="${open}">${CHEV}<span>${esc(l.name)}${d ? '<span class="q">存疑</span>' : ''}</span><span class="rt dim num">${m.id === 'self' ? '全部' : own([l])}</span></button></h3><p class="c2">${eff(l.eff)}</p><p class="c3">${l.up ? `<span class="lb">叠加后</span>${l.up === usual ? `<span class="dim">${up(l)}</span>` : up(l)}` : ''}</p><div class="c4">${times(l.t)}</div><ul class="c5">${cells(X, m.id === 'wave', !!exact)}</ul><div class="full"${open ? '' : ' hidden'}>${d ? doubt(l) : ''}${notesOf(m.id).map(t => `<p>${txt(t)}</p>`).join('')}</div></article>`;
  }).join('');
  const W = exact ? (D.combos.find(c => c.c === exact).series || D.horns.filter(h => h.c === exact)) : [];
  const total = D.mel.reduce((a, m) => a + m.lv.length, 0);
  return `<div class="ph"><h1>旋律</h1><p class="num" role="status">${R.length === total ? '' : '筛出'}${nb(R.length + '首')}</p></div>
  <div class="fb" id="fb"><fieldset class="keys"><legend class="vh">音色</legend>${COLORS.map(c => { const on = sel.includes(c), can = on || D.combos.some(k => [...sel, c].every(x => split(k.c).includes(x))); return `<button type="button" aria-pressed="${on}" data-c="${c}"${can ? '' : ' disabled'}><i class="dot k-${c}"></i>${c}</button>`; }).join('')}</fieldset><button type="button" class="clr" id="clr"${sel.length ? '' : ' hidden'}>清除</button></div>
  ${W.length ? `<p class="for">${spaced(exact)}：${W.map(h => hornLink(h)).join('、')}</p>` : ''}
  ${R.length ? `<div class="rows mel${exact ? ' one' : ''}${few ? ' few' : ''}"><div class="rh" aria-hidden="true"><span>旋律</span>${exact ? '<span>谱子</span>' : ''}<span>效果</span><span>叠加后</span><span class="t"><b>持续秒数，首次＋叠加</b>${T3.map(t => `<i>${t}</i>`).join('')}</span></div>${rows}</div>` : NONE}
  ${few ? '' : `<section class="rule"><h2 id="rule">叠加怎么延长时间</h2><p>${txt('叠加补的是剩余时间，上限是首次时间加一次叠加时间。')}</p><p>${txt('自我强化不带名人是180＋90，最多存到270秒。还剩60秒时叠加，变成150秒；还剩200秒时叠加，只补到270秒。')}</p></section>`}`;
};
const NONE = '<p class="none">没有符合的内容</p>';

/* ---------- 狩猎笛页 ---------- */
const EL5 = ['火', '水', '雷', '冰', '龙'], ST3 = ['毒', '麻痹', '爆破'];
// 字和数分两格对齐：火 300、白 70；没有数的，字横跨两格
const pair = (a, b) => a ? `<span class="pr"><span>${esc(a)}</span>${b ? `<span>${esc(b)}</span>` : ''}</span>` : '';
C.horns = p => {
  const f = {}; for (const k of ['el', 'bub', 'wave', 'sp', 'o']) f[k] = p.get(k) || '';
  const [ok, od] = f.o.split('.');
  const el = h => !f.el || (f.el === '无' ? !h.el && h.wave !== '随属性' : f.el === '异常' ? h.el && !EL5.includes(h.el) && h.el !== '五种属性' : h.el === f.el || (EL5.includes(f.el) && h.el === '五种属性'));
  const wv = h => !f.wave || h.wave === f.wave || (EL5.includes(f.wave) && h.wave === '同武器属性') || (ST3.includes(f.wave) && h.wave === '同武器状态异常');
  let R = D.horns.filter(h => el(h) && (!f.bub || h.bub === f.bub) && wv(h) && (!f.sp || h.sp === f.sp));
  const w = x => x ? (x[0] === '白' ? 1000 : 0) + (x[1] || 0) : 0, V = { atk: h => h.atk, ev: h => h.ev || 0, aff: h => h.aff, s0: h => w(h.s0), s5: h => w(h.s5) };
  if (V[ok]) R = [...R].sort((a, b) => (od === 'a' ? 1 : -1) * (V[ok](a) - V[ok](b)));
  // 筛选框：没选时框上写名目，选项里那一条写“全部”。框上的字放在 button 里；用系统菜单的浏览器和手机，框上的名目取自 label（app.js 的 plain）
  const opt = (k, n, a) => { const L = a.map(x => Array.isArray(x) ? x : [x, x]), now = L.find(([v]) => v === f[k]);
    return `<select data-f="${k}" aria-label="${n}"><button type="button">${now ? now[1] : n}</button><option value="" label="${n}">全部</option>${L.map(x => `<option value="${x[0]}"${x === now ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`; };
  // 表头：一格里最多两个名目，和格子里的两行对着；能排序的是按钮
  const btn = (k, t) => `<button type="button" class="s${ok === k ? ' on' : ''}" data-o="${k}" aria-description="可排序">${t}</button>`;
  const th = (c, L) => { const on = L.some(([k]) => k && k === ok); return `<th scope="col" class="${c}"${on ? ` aria-sort="${od === 'a' ? 'ascending' : 'descending'}"` : ''}>${L.map(([k, t]) => k ? btn(k, t) : `<span>${t}</span>`).join('')}</th>`; };
  const usual = most(D.horns.map(h => String(h.slots)));
  // 一把两行：第一行黑字，第二行是灰的补充（来源、匠 5 级、响周波），技能一行一个；只有两把没有响周波，“无”写黑
  const body = R.map(h => { const open = R.length === 1;
    return `<tbody class="g${open ? ' open' : ''}" id="${h.id}"><tr class="r1"><th scope="row"><button class="ex" aria-expanded="${open}">${CHEV}<span>${esc(h.zh)}</span></button><span class="mon dim">${esc(h.mon)}</span></th><td class="cc">${h.c ? chips(h.c) : ''}<span class="dim">${h.c ? spaced(h.c) : '随属性'}</span></td><td class="atk r num" data-l="攻击">${h.atk}</td><td class="el num">${pair(h.el, h.ev)}</td><td class="aff r num${h.aff ? '' : ' dim'}" data-l="会心">${h.aff}%</td><td class="sharp num">${pair(...h.s0)}${h.s5 ? `<span class="s5 dim" data-l="匠5${NB}级">${pair(...h.s5)}</span>` : ''}</td><td class="sl${String(h.slots) === usual ? ' dim' : ''}">${h.slots.map(x => SL[x]).join('')}</td><td class="sk">${h.sk.map(([n, v]) => `<span>${esc(n)}${v ? `<i>${v}</i>` : ''}</span>`).join(' ')}</td><td class="bub" data-l="响玉">${esc(h.bub).replace('＆', '$&<wbr>')}</td><td class="pl"><span class="sp" data-l="特殊演奏">${esc(h.sp)}</span><span class="wave${h.wave ? ' dim' : ''}" data-l="响周波">${(esc(h.wave) || '无').replace('同武器', '$&<wbr>')}</span></td></tr><tr class="full"${open ? '' : ' hidden'}><td colspan="10"><div class="fd">${songList(h)}${kv([['面板攻击力', Math.round(h.atk * 4.2)], ['其他', esc(h.note)]])}</div></td></tr></tbody>`; }).join('');
  return `<div class="ph"><h1>狩猎笛</h1><p class="num" role="status">${nb(R.length + '把')}</p></div>
  <div class="fb" id="fb">${opt('el', '属性', [...EL5.map(x => [x, x + '属性']), ['异常', '状态异常'], ['无', '无属性']])}${opt('wave', '响周波', ['打', '斩', '火', '水', '雷', '冰', '龙', '毒', '麻痹', '爆破'])}${opt('sp', '特殊演奏', ['抵消', '鸣响', '生命'].map(x => [x, x + '之曲']))}${opt('bub', '响玉', D.bubbles.map(b => b.name))}<button type="button" class="clr" id="clr"${Object.values(f).some(Boolean) ? '' : ' hidden'}>清除</button></div>
  ${R.length ? `<table class="tb hn"><caption class="vh">最终强化的狩猎笛和数值</caption><colgroup>${'<col>'.repeat(10)}</colgroup><thead><tr>${th('nm', [['', '名称'], ['', '来源']])}${th('cc', [['', '音色']])}${th('atk r', [['atk', '攻击']])}${th('el', [['ev', '属性']])}${th('aff r', [['aff', '会心']])}${th('sharp', [['s0', '锋利度'], ['s5', nb('匠5级')]])}${th('sl', [['', '插槽']])}${th('sk', [['', '武器技能']])}${th('bub', [['', '响玉']])}${th('pl', [['', '特殊演奏'], ['', '响周波']])}</tr></thead>${body}</table>` : NONE}`;
};

/* ---------- 招式页 ----------
   一招一块：名字和输入叠在左边，动作值在中间，说明在右边。说明只在手机上收起来，点那一招展开 */
const nw = L => L.map(x => `<span class="nw">${x}</span>`).join('<wbr>');   // 分成几段，只在段和段之间折行
// 数字：只在加号、箭头前面折行；夹在里面的字不加重
const bits = s => nw(nb(esc(s)).split(/(?=[＋→])/).map(x => x.replace(/(\u202f?)([\u4e00-\u9fff；，]+)/g, (m, u, w) => u ? m : `<i>${w}</i>`)));
const three = (s, f) => s.includes('／') ? `<span class="n3">${s.split('／').map(f).join('<i class="vh">／</i>')}</span>` : f(s);   // 1、2、3 首的三个数排成三小列
// 动作值：后面固定附带的“＋(27)＋(10)”退成灰的
const amt = s => three(s, x => { const t = x.match(/(?:＋\([^)]*\))*$/)[0]; return `<b>${bits(x.slice(0, x.length - t.length))}${t && `<wbr><span class="dim">${bits(t)}</span>`}</b>`; });
const minor = x => x === '—' ? '' : three(x, y => `<span>${bits(y)}</span>`);
// 存进去的音符：1、2、3 画成那个键的音符，别的照写
const stored = n => n === '—' ? '' : /^[123]/.test(n) ? `<svg class="nk" viewBox="${VB[n[0]]}" aria-hidden="true"><use href="#n${n[0]}"/></svg><i class="vh">${n[0]}</i>${n[1] ? '<wbr>' + nw([n.slice(1)]) : ''}` : nw([n]);
// 输入：太长时只在标点后面、方向和按键前面折行；开头是图标或箭头的，往左收一点对齐
const press = s => `<span${s[0] === '{' ? ' class="k0"' : s[0] === '↑' ? ' class="k1"' : ''}>${nw(s.replace(/[，、]|[\u4e00-\u9fff](?=[↑↓←→{])/g, '$&\n').split('\n').map(keys))}</span>`;
const say = s => txt(s).replace(/<kbd.*?<\/kbd>(＋<kbd.*?<\/kbd>)+/g, '<span class="nw">$&</span>');   // 说明里同时按的几个键不拆到两行
C.moves = () => {
  const row = (r, g) => {
    const t = moveText(r), wave = g === 'wave', nm = nb(esc(r.name));
    return `<tbody class="g" id="v-${r.id}"><tr class="r1"><th scope="row">${wave ? nm.replace(/^(.+【)(.+)(】)$/, '<i class="vh">$1</i>$2<i class="vh">$3</i>') : nm}</th>`
      + `<td class="in">${wave ? `<i class="vh">${nb(esc(r.in))}</i>` : r.in && press(r.in)}${r.alt ? `<span class="alt">${r.alt.split('；').map(press).join('；')}</span>` : ''}</td>`
      + `<td class="mv num">${amt(r.a)}${t.length && r.note ? ` <span class="rm">${nb(esc(r.note))}</span>` : ''}</td>`
      + `<td class="ko num">${minor(r.ko)}</td><td class="xh num">${minor(r.ex)}</td><td class="no">${stored(r.n)}</td>`
      + (t.length ? `<td class="tg"><button type="button" class="ex" aria-expanded="false" aria-label="${nm}的说明">${CHEV}</button></td><td class="full" hidden>${t.map(x => `<p>${say(x)}</p>`).join('')}</td>` : `<td class="tg"></td><td class="tx">${nb(esc(r.note))}</td>`) + '</tr></tbody>';
  };
  const cat = (id, t, x = '') => `<tbody class="cat" id="${id}"><tr><th scope="colgroup">${t}</th>${x}</tr></tbody>`, th = (t, c) => `<th scope="col"${c ? ` class="${c}"` : ''}>${t}</th>`;
  const G = D.moves.groups, toc = [...G.map(g => ['s-' + g.id, g.name]), ['s-effect', '响玉效果']];
  return `<div class="ph"><h1>招式</h1><div class="seg pad" role="group" aria-label="按键"><button type="button" data-pad="ps">PlayStation</button><button type="button" data-pad="xb">Xbox</button></div></div>
  <div class="doc mvd"><nav class="toc" aria-label="本页目录">${toc.map(([i, t]) => `<a href="#${i}">${t}</a>`).join('')}</nav><div>
  <table class="tb mvt"><caption class="vh">招式、输入和动作值</caption><thead><tr>${th('招式') + th('输入', 'in') + th('动作值＋(冲击波)', 'mv') + th('昏厥', 'ko') + th('减气', 'xh') + th('音符', 'no') + th('展开', 'vh tg') + th('说明', 'vh')}</tr></thead>
  ${G.map(g => cat('s-' + g.id, g.name, g.id === 'wave' ? `<td class="n3" aria-hidden="true">${g.rows[0].in.split('／').map(x => `<span>${nb(x)}</span>`).join('')}</td>` : '') + g.rows.map(r => row(r, g.id)).join('')).join('')}</table>
  <section class="sub"><h2 id="s-effect">响玉效果</h2><table class="tb be"><thead><tr>${th('效果') + th('数值') + th('区域颜色') + th('狩猎笛')}</tr></thead><tbody>${D.bubbles.map(b => `<tr class="r1"><th scope="row">${esc(b.name)}</th><td class="num">${eff(b.eff)}</td><td>${esc(b.color)}</td><td><a class="u" href="horns.html?bub=${encodeURIComponent(b.name)}">${nb(D.horns.filter(h => h.bub === b.name).length + '把')}</a></td></tr>`).join('')}</tbody></table></section>
  </div></div>`;
};

Object.assign(C, { VB, LENS, CROSS, CHEV, esc, nb, keys, txt, norm, split, slotOf, ids: () => ({ m: Object.keys(FAM), h: Object.keys(HORN), v: Object.keys(MOVE) }) });
root.HH = C; if (typeof module !== 'undefined') module.exports = C;
})(typeof globalThis !== 'undefined' ? globalThis : this);
