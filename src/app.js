/**
 * [INPUT]: 依赖 window.DATA 与 src/core.js 暴露的全局 HH
 * [OUTPUT]: 注册全站搜索（首页与浮层）、首页谱子墙排布、内页筛选排序、按键偏好与手机底栏交互
 * [POS]: src/ 浏览器端唯一交互脚本，不负责首屏静态内容生成
 */
/* 浏览器里的行为。每页的静态内容已经在网页里，这里只管搜索、筛选、展开和手机底栏。 */
(function () {
'use strict';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const safeDecode = s => { try { return decodeURIComponent(s); } catch { return s; } };
const H = HH.init(window.DATA), page = document.body.dataset.page, main = $('main');
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('hh-' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('hh-' + k, JSON.stringify(v)); } catch { /* 存不了就只管这一次 */ } } };

/* ---------- 按键图标：PlayStation / Xbox，全站记住 ---------- */
const pad = v => { document.documentElement.dataset.pad = v; $$('[data-pad]').forEach(b => b.tagName === 'BUTTON' && b.setAttribute('aria-pressed', b.dataset.pad === v)); };
pad(store.get('pad', 'ps'));

/* ---------- 搜索：输入就出结果 ----------
   首页的搜索栏在正文里，查到哪一条，网址跟着变。别的页是同一条搜索栏，放在浮层里：点右上角的搜索、按 /、点正文里的笛名旋律名，都在当前页上面打开，网址不变 */
function search() {
  const here = page === 'index', d = $('#sd'), row = $('.line'), q = $('#q'), box = $('#opts'), ans = $('#ans'), say = $('#say'), gh = $('#gh'), bn = $('#bn'), res = $('#res');
  // 框底下的色带：照这一条的谱子分段；空着的时候是全部八种音色
  const ALL = bn.innerHTML, stage = { set(N) { bn.innerHTML = N.length ? N.map(n => `<i class="k-${n.color || '无'}"></i>`).join('') : q.value ? '<i class="k-无"></i>' : ALL; } };
  // 框里的字就是标题：打了半截，后半截用灰字补上；打的是俗称或拼音，后面跟上正式的名字
  const wide = !CSS.supports('field-sizing', 'content') && document.createElement('canvas').getContext('2d');
  const title = x => { const v = q.value.trim(), n = x ? HH.name(x.t, x.id) : ''; gh.textContent = !v || !n || v === n ? '' : n.startsWith(v) ? n.slice(v.length) : n; gh.classList.toggle('to', !!gh.textContent && !n.startsWith(v)); if (wide) { wide.font = getComputedStyle(q).font; q.style.width = Math.ceil(wide.measureText(q.value || q.placeholder).width) + 4 + 'px'; } };
  let list = [], on = 0, shown = '', composing = false, timer = 0, done = false, fresh = false, all = false, later = 0, hov = 0;
  const seqOf = s => s.slot ? [{ color: '', slot: s.slot }] : s.n.map(c => ({ color: c, slot: HH.slotOf(c, HH.split(s.c)) }));
  const touch = matchMedia('(pointer:coarse)'), clr = $('#cl');
  // 有没有在查：首页的大字和墙要让开
  const asking = () => { clr.hidden = !q.value; if (here) document.body.classList.toggle('asking', !!q.value.trim()); };
  const recent = () => store.get('recent', []).filter(x => HH.name(x.t, x.id));
  const opens = x => 'mhvc'.includes(x.t);
  const remember = x => { if (opens(x)) store.set('recent', [{ t: x.t, id: x.id }, ...recent().filter(y => y.t + y.id !== x.t + x.id)].slice(0, 6)); };
  // 正在打字时等手停一下再换谱子，免得一路闪
  const play = (N, wait) => { clearTimeout(later); if (wait) later = setTimeout(() => stage.set(N), wait); else stage.set(N); };
  // 放一条完整内容
  function show(x, wait) {
    clearTimeout(hov); title(x);
    const k = x.t + x.id; if (k === shown) return; shown = k;
    ans.innerHTML = HH.answer(x.t, x.id); play(seqOf(HH.stage(x.t, x.id)), wait);
  }
  const preview = (x, wait) => {
    if (opens(x)) show(x, wait);
    else { clearTimeout(hov); shown = ''; title(); ans.innerHTML = HH.page(x.id); play([]); }
  };
  function idle() {
    clearTimeout(timer); clearTimeout(hov); done = all = false; asking();
    shown = ''; title(); ans.innerHTML = ''; play([]);      // 空着时露出大字和墙（HH.contents，在 build.mjs 里直接写进网页）
    const R = recent(); list = (R.length ? R : TRY).map(x => ({ ...x, name: HH.name(x.t, x.id) })); on = -1; paint(R.length ? '最近查过' : '试试'); say.textContent = '';
  }
  const TRY = [{ t: 'm', id: 'earplugs' }, { t: 'm', id: 'attack' }, { t: 'h', id: 'gariel' }, { t: 'v', id: 'encore' }, { t: 'c', id: '紫红蓝' }];
  const seen = () => $$('[role=option]:not([hidden])', box).length;
  // 名单太长时先放前几条，末尾写还有几个，点了全部摊开
  const narrow = matchMedia('(max-width:1099px)');
  function fit() {
    const O = $$('[role=option]', box), n = narrow.matches ? 4 : 9; if (O.length <= n + 1) return;
    O.forEach((o, i) => { o.hidden = i >= n; }); $$('.ty', box).forEach(t => { t.hidden = t.nextElementSibling.hidden; });
    const m = document.createElement('li'); m.className = 'mr'; m.setAttribute('role', 'presentation'); m.textContent = `还有\u202f${O.length - n}\u202f个`; box.append(m);
  }
  function paint(label) {
    box.innerHTML = list.length ? H.options(list, on, label) : ''; box.classList.toggle('has', list.length > 0); box.classList.toggle('rec', !!label); box.classList.toggle('all', all); res.classList.toggle('two', !label && list.length > 1); if (!all && !label) fit();
    q.setAttribute('aria-expanded', !label && list.length > 0); on >= 0 && !label ? q.setAttribute('aria-activedescendant', 'o' + on) : q.removeAttribute('aria-activedescendant');
  }
  function typed() {
    const v = q.value.trim(); clearTimeout(timer); done = all = false; asking();
    if (!v) { idle(); return; }
    const L = HH.search(v, 40);
    if (!L.length) { if (composing) return; list = []; paint(); shown = ''; title(); play([]); ans.innerHTML = `<p class="none">没有找到“${HH.esc(v)}”</p>`; say.textContent = '没有找到'; return; }
    list = HH.group(L); on = 0; const x = list[0]; paint();
    preview(x, 140);
    say.textContent = `${L.length}个结果，当前是${x.name}`;
    // 手机上把搜索框顶到最上面，键盘上方留给结果
    if (here && touch.matches) { const y = $('.ask').getBoundingClientRect().top + scrollY; if (scrollY < y) scrollTo(0, y); }
    // 停下来看了一会儿，就算查过，网址也换成这一条，刷新和分享都还在
    timer = setTimeout(() => commit(x), 1200);
  }
  // 从一条查到另一条，后退能回到上一条；从空白开始查的第一条，后退就离开搜索页
  function commit(x) {
    if (!opens(x)) return; remember(x); if (!here) return; const u = HH.href(x); if (location.search === '?' + u.split('?')[1]) return;
    try { history[/^\?[mhvc]=/.test(location.search) ? 'pushState' : 'replaceState'](null, '', u); } catch { /* 双击打开的本地文件，有的浏览器不让改网址 */ }
  }
  // 点选或回车：名字填进框里，收起键盘，看完整内容
  function choose(i) { clearTimeout(timer); const x = list[i]; if (!x) return; if (!opens(x)) { location.href = HH.href(x); return; } commit(x); open(x); touch.matches ? q.blur() : q.select(); }
  // 电脑上点名单里的一条：名单留着，右边换成它，可以接着点下一条比较
  function pick(i) { const x = list[i]; if (!x || !opens(x) || narrow.matches || !res.classList.contains('two')) return choose(i); clearTimeout(timer); on = i; paint(); show(x); commit(x); say.textContent = x.name; }
  function open(x) { clearTimeout(timer); clearTimeout(hov); q.value = HH.name(x.t, x.id); done = true; all = false; asking(); list = []; paint(); show(x); remember(x); if (d?.open) d.scrollTop = 0; say.textContent = q.value; }
  // 网址里写的是哪一条
  const item = p => { for (const t of 'mhvc') { const id = p.get(t); if (id && HH.name(t, id)) return { t, id }; } };
  function route() {
    const p = new URLSearchParams(location.search), x = item(p); if (x) return open(x);
    q.value = p.get('q') || ''; q.value ? typed() : idle();
  }
  // 浮层：空着打开，光标在框里；带着一条打开，直接看它，光标不进框，手机上就不弹键盘
  function pop(x) {
    if (x) open(x); else if (!d.open) { q.value = ''; idle(); }
    if (!d.open) { d.autofocus = !!x; d.showModal(); } d.scrollTop = 0; x ? read() : (q.focus(), q.select());
  }
  const read = () => { const h = $('h2', ans); if (!h) return; h.tabIndex = -1; h.focus({ preventScroll: true }); };
  if (d) d.addEventListener('close', () => { clearTimeout(timer); clearTimeout(hov); clearTimeout(later); });
  q.addEventListener('compositionstart', () => { composing = true; });
  q.addEventListener('compositionend', () => { composing = false; typed(); });
  q.addEventListener('input', typed);
  q.addEventListener('keydown', e => {
    if (e.isComposing) return; const n = list.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); const c = seen(), lab = !!$('.lb', box); on += e.key === 'ArrowDown' ? 1 : -1; if (on < 0) on = c - 1; else if (on >= c) { if (c < n) all = true; else on = 0; } paint(lab ? $('.lb', box).textContent : ''); $('#o' + on, box)?.scrollIntoView({ block: 'nearest' }); clearTimeout(timer); preview(list[on], 140); }
    else if (e.key === 'Enter') { e.preventDefault(); if (n) choose(Math.max(0, on)); }
    else if (e.key === 'Escape' && q.value) { q.value = ''; typed(); }   // 不拦默认动作：内页的浮层按一次 Esc 就关
  });
  // 整条搜索栏都算框：点放大镜、灰字、右边的空白，和点在字上一样。按下时就进框，不等松手；不让浏览器先把光标收走再放回来，免得闪
  row.addEventListener('pointerdown', () => { fresh = document.activeElement !== q; });
  row.addEventListener('mousedown', e => { if (composing || e.target === q || e.target.closest('button')) return; e.preventDefault(); q.focus(); q.setSelectionRange(q.value.length, q.value.length); });
  // 查完一条以后再点进来，整段选中，直接打下一个
  row.addEventListener('click', () => { if (fresh && done) q.select(); fresh = false; });
  clr.addEventListener('click', () => { q.value = ''; typed(); q.focus(); });
  $('.ask').addEventListener('submit', e => e.preventDefault());
  box.addEventListener('pointerdown', e => e.preventDefault());
  box.addEventListener('click', e => { if (e.target.closest('.mr')) { all = true; paint($('.lb', box)?.textContent || ''); return; } const o = e.target.closest('[data-i]'); if (o) pick(+o.dataset.i); });
  // 鼠标在哪条谱子上停一下，右端就放哪条；路过不算
  const line = (e, wait) => { clearTimeout(hov); const li = e.target.closest('[data-n]'); if (!li) return; hov = setTimeout(() => stage.set(li.dataset.n.split(',').map(c => ({ color: c, slot: HH.slotOf(c, HH.split(li.dataset.c)) }))), wait); };
  ans.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') line(e, 140); }); ans.addEventListener('pointerleave', () => clearTimeout(hov)); ans.addEventListener('click', e => line(e, 0));
  // 空着的时候，光标和灰字提示一起出现、一起消失，都看 .tip（样式在 home.css）。只有首页刚打开、或点站名回到开头时两样都不显示：
  // 焦点已经在框里，直接打就行。点进来、按键进来、打过字再清空，都算在用，两样都显示
  let inside = false; const tip = on => row.classList.toggle('tip', on);
  q.addEventListener('focus', () => { if (!inside) tip(true); inside = true; });
  q.addEventListener('blur', () => { if (document.activeElement === q) return; inside = false; tip(false); });   // 切到别的窗口时焦点还在框里，回来要和走的时候一样
  row.addEventListener('click', () => tip(true)); q.addEventListener('input', () => tip(true));
  // 按 / 去搜索
  document.addEventListener('keydown', e => { const a = document.activeElement; if (e.key !== '/' || e.isComposing || (/INPUT|SELECT|OPTION|TEXTAREA/.test(a.tagName) && (a !== q || q.value))) return; e.preventDefault(); if (!here) return pop(); q.focus(); q.select(); tip(true); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="index.html"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; const u = a.getAttribute('href');
    if (!here) { const x = item(new URLSearchParams(u.split('?')[1])); if (x) { e.preventDefault(); pop(x); } return; }
    try { history.pushState(null, '', u); } catch { return; } e.preventDefault(); route(); scrollTo(0, 0); done ? read() : focus();
  });
  if (!here) { $('#fd').addEventListener('click', () => pop()); return; }
  addEventListener('popstate', route);
  const focus = () => { if (!matchMedia('(pointer:fine)').matches) return; inside = true; tip(false); q.focus({ preventScroll: true }); };
  route(); if (!done) focus();
}

/* ---------- 首页的墙：全部谱子和四个大字 ----------
   同时只亮一首，每次打开随便挑一首，放在空得开的地方。鼠标停一下，光就移过去，离开后回来；整面墙只占一个 Tab 位，方向键在里面走。
   点一下就是点链接，由 search() 接手；除此之外这里和搜索互不相干，墙收起、再出现，都是自己看出来的 */
function wall() {
  const I = $('.idle'), nav = $('.big', I), w = $('#wall'), g = w.firstElementChild, A = $$('a', g), S = A.map(a => +a.style.getPropertyValue('--s')), cap = $('.cap', w), pen = document.createElement('canvas').getContext('2d');
  const stacked = () => getComputedStyle(nav).flexDirection === 'column';   // 窄屏上大字叠成四行，什么时候叠写在 home.css 里
  let V = A, hole = [], step = 40, base = $('.on', g), lit = base, wait = 0, gone = true, lastW = 0, lastH = 0;
  // 一条谱子的音符占的范围，不算两边的空；大字真正有墨的范围，不算行高
  const box = a => { const Q = $$('svg', a), p = Q[0].getBoundingClientRect(); return { x: p.left, r: Q.at(-1).getBoundingClientRect().right, y: p.top, b: p.bottom }; };
  const ink = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const m = pen.measureText(e.textContent), y = r.top + (r.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2; return { l: r.left - m.actualBoundingBoxLeft, r: r.left + m.actualBoundingBoxRight, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent }; };
  const say = a => { const s = a.getAttribute('aria-label'), k = s.indexOf('，'); cap.firstChild.textContent = s.slice(0, k); cap.lastChild.textContent = s.slice(k + 1); };

  // 排一遍：量这一块有多高、大字有多大，算位置，摆上去。again 是换一首亮
  function lay(again) {
    if (!w.offsetWidth || document.body.classList.contains('asking')) return; lastW = w.offsetWidth; lastH = w.offsetHeight; I.style.setProperty('--at', I.offsetTop + 'px'); I.style.setProperty('--tall', I.offsetHeight + 'px'); const o = w.getBoundingClientRect(), up = stacked();
    I.classList.add('set'); const L = $$('a', nav).map(a => { const n = a.lastElementChild.getBoundingClientRect(); return { y: a.getBoundingClientRect().top, b: [ink(a.firstElementChild), { l: n.left, r: n.right, t: n.top, b: n.bottom }] }; });
    const half = (Math.min(...L.map(x => x.b[0].t - x.y)) + Math.max(...L.map(x => x.b[0].b - x.y))) / 2, word = L.map(x => x.b.map(b => ({ l: b.l - o.left, r: b.r - o.left, t: b.t - x.y - half, b: b.b - x.y - half })));   // half：大字的中线离这一行顶边多远，四个名字用同一条
    const line = up ? word : [word.flat()], t = HH.lay(o.width, o.height, line, S, up && parseFloat(getComputedStyle($('strong', nav)).fontSize) * 1.14);
    I.classList.toggle('set', !!t); if (!t) { for (const a of A) a.hidden = false; cap.style.cssText = ''; return; }
    const mid = q => (t.r0 + (q + .5) * t.k) * t.y; step = t.y; hole = line.flatMap((L, q) => L.map(b => ({ l: b.l, r: b.r, t: mid(q) + b.t, b: mid(q) + b.b })));
    nav.style.setProperty('--pitch', t.k * t.y + 'px'); nav.style.top = w.offsetTop + mid(0) - half + 'px';
    g.style.setProperty('--c', t.C); g.style.setProperty('--r', t.R); base = A[seat(t, line, o, again)];
    A.forEach((a, i) => { const p = t.at[i]; a.hidden = !p; if (p) a.style.gridArea = `${p[0] + 1} / ${p[1] + 1} / span 1 / span ${S[i]}`; });
    const at = new Map(A.map((a, i) => [a, t.at[i]])); V = A.filter(a => at.get(a)).sort((a, b) => at.get(a)[0] - at.get(b)[0] || at.get(a)[1] - at.get(b)[1]);
    for (const a of A) a.tabIndex = a === base ? 0 : -1; light(base);
  }
  // 平时亮哪一首：随机挑，再和合适位置上同样宽的一首对调。电脑上放在大字上面、不超出内容的左右边；叠成四行时放在大字下面，靠左对齐
  function seat(t, line, { width: W, height: H }, again) {
    const up = stacked(), c = W / t.C, end = t.r0 + t.k * line.length, B = line.flat(), l = Math.min(...B.map(b => b.l)), r = up ? W - 16 : Math.max(...B.map(b => b.r)), x = i => (t.at[i][1] + 1) * c;
    const low = Math.max(...hole.map(b => b.b)) + 6, high = i => { const m = (t.at[i][0] + .5) * t.y, h = Math.min(t.y * .7, c * .9), ch = cap.offsetHeight; return [m - ch / 2, m - h / 2 - 4, m + h / 2 + 4 - ch].some(y => y >= low && y + ch <= H); };   // 大字下面这一行，旁边放不放得开两行字
    const fits = (i, s) => t.at[i] && S[i] === s && (up ? t.at[i][1] === 0 && t.at[i][0] >= end && high(i) : (t.r0 > 2 ? t.at[i][0] > 0 && t.at[i][0] < t.r0 - 1 : t.at[i][0] >= end) && x(i) - c / 2 >= l);
    for (let n = 0; n < 40; n++) {
      const i = n || again ? Math.floor(Math.random() * A.length) : A.indexOf(base); say(A[i]);
      const spot = S.flatMap((_, j) => fits(j, S[i]) && x(j) + (S[i] - 2) * c + c / 2 + 24 + cap.offsetWidth <= r ? [j] : []); if (!spot.length) continue;
      const j = spot[Math.floor(Math.random() * spot.length)]; [t.at[i], t.at[j]] = [t.at[j], t.at[i]]; return i;
    }
    return Math.max(0, t.at.findIndex(Boolean));
  }
  function light(a) {
    clearTimeout(wait); if (!w.offsetWidth) return;
    say(a); lit.classList.remove('on'); a.classList.add('on'); if (a !== lit || cap.parentElement !== a) a.append(cap); lit = a;
    // 名字和效果先试同一行的右边、左边，再试上下隔几行：不出墙、不碰大字、不盖自己的音符。哪里都放不下就不写
    cap.style.left = cap.style.top = '0'; const o = w.getBoundingClientRect(), n = box(a), cw = cap.offsetWidth, ch = cap.offsetHeight, l = n.x - o.left, r = n.r - o.left, t = n.y - o.top, b = n.b - o.top, m = (t + b) / 2;
    const ok = ([x, y]) => x >= 12 && x + cw <= o.width - 12 && y >= 0 && y + ch <= o.height && !(x < r + 12 && x + cw > l - 12 && y < b && y + ch > t) && !hole.some(h => x < h.r + 12 && x + cw > h.l - 12 && y < h.b + 6 && y + ch > h.t - 6);
    const X = [r + 24, l - 24 - cw], Y = [m - ch / 2, t - 4, b + 4 - ch].map(y => Math.max(0, Math.min(y, o.height - ch))), near = Math.max(16, Math.min(l, o.width - 16 - cw)), try1 = X.flatMap(x => Y.map(y => [x, y]));
    for (let d = 1; d < 24; d++) try1.push([near, m + d * step - ch / 2], [near, m - d * step - ch / 2]);
    const spot = try1.find(ok), p = spot || [near, m - ch / 2], q = a.getBoundingClientRect(); cap.style.visibility = spot ? '' : 'hidden'; cap.style.left = p[0] - q.left + o.left + 'px'; cap.style.top = p[1] - q.top + o.top + 'px';
    // 盖到的谱子整条让开
    for (const e of V) { const k = box(e); e.classList.toggle('off', !!spot && e !== a && k.x - o.left < p[0] + cw + 16 && k.r - o.left > p[0] - 16 && k.y - o.top < p[1] + ch - 2 && k.b - o.top > p[1] + 2); }
  }
  w.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; clearTimeout(wait); const a = e.target.closest('a'); if (a && a !== lit) wait = setTimeout(light, 140, a); });
  w.addEventListener('pointerleave', () => { clearTimeout(wait); wait = setTimeout(() => light(w.contains(document.activeElement) ? document.activeElement : base), 300); });
  w.addEventListener('focusin', e => { for (const a of A) a.tabIndex = a === e.target ? 0 : -1; if (e.target.matches(':focus-visible')) light(e.target); });   // 点按的不用，马上就打开了
  w.addEventListener('focusout', e => { if (!w.contains(e.relatedTarget)) light(base); });
  w.addEventListener('keydown', e => {
    const k = e.key, i = V.indexOf(e.target); if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return; let to;
    if (k === 'ArrowRight') to = V[i + 1]; else if (k === 'ArrowLeft') to = V[i - 1]; else if (k === 'Escape') to = $('#q');
    else if (/^(ArrowUp|ArrowDown|Home|End)$/.test(k)) {
      const P = V.map(box), p = P[i], mid = q => (q.x + q.r) / 2, row = y => V.map((_, j) => j).filter(j => Math.abs(P[j].y - y) < 4);
      if (k === 'Home' || k === 'End') to = V[row(p.y).at(k === 'Home' ? 0 : -1)];
      else { const up = k === 'ArrowUp', Y = P.map(q => q.y).filter(y => up ? y < p.y - 4 : y > p.y + 4); if (Y.length) to = V[row(up ? Math.max(...Y) : Math.min(...Y)).sort((m, n) => Math.abs(mid(P[m]) - mid(p)) - Math.abs(mid(P[n]) - mid(p)))[0]]; }
    } else return;
    e.preventDefault(); if (to) to.focus();
  });
  // 窗口变了、大字的字体到了，都重排一遍；收起来过，再出现时换一首
  new ResizeObserver(() => { if (!w.offsetWidth) { gone = true; return; } if (document.body.classList.contains('asking')) return; if (!gone && w.offsetWidth === lastW && w.offsetHeight === lastH) return; lay(gone); gone = false; }).observe(w);
  if (!document.fonts.check('900 20px "HH Title"', '旋律')) document.fonts.load('900 20px "HH Title"', '旋律').then(() => lay());
  lay(true); gone = false; I.classList.remove('wait');
}

/* ---------- 旋律、狩猎笛、招式：筛选 ---------- */
const VIEW = { melody: H.melody, horns: H.horns, moves: H.moves };
function table() {
  const wrap = $('.wrap', main); let st = new URLSearchParams(location.search);
  // 选项由页面自己画的时候，去掉 label，第一条才显示“全部”；用系统菜单时把名目写进去，不靠浏览器认不认 label，不然框上只剩“全部”两个字
  const plain = () => $$('.fb option[label]', wrap).forEach(o => { if (getComputedStyle(o.parentNode).appearance === 'base-select') o.removeAttribute('label'); else o.text = o.label; });
  const draw = () => {
    const at = document.activeElement, a = at?.closest('select') || at, id = a && a.id, key = a && ['c', 'f', 'o'].map(k => a.dataset && a.dataset[k] != null && `[data-${k}="${a.dataset[k]}"]`).find(Boolean);
    wrap.innerHTML = VIEW[page](st); plain(); pad(document.documentElement.dataset.pad); bar();
    const n = (id && document.getElementById(id)) || (key && $(key, wrap)); if (n) n.focus({ preventScroll: true });
    spy();
  };
  const go = f => { f(st); for (const k of [...st.keys()]) if (!st.get(k)) st.delete(k); try { history.replaceState(null, '', page + '.html' + (st.size ? '?' + st : '')); } catch { /* 同上 */ } draw(); };
  main.addEventListener('change', e => { const f = e.target.dataset.f; if (f) go(s => s.set(f, e.target.value)); });
  main.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.c) go(s => { const S = new Set(HH.split(s.get('c'))); S.has(d.c) ? S.delete(d.c) : S.add(d.c); s.set('c', $$('#fb [data-c]', main).map(x => x.dataset.c).filter(x => S.has(x)).join('')); });
    else if (d.o) go(s => s.set('o', s.get('o') === d.o + '.d' ? d.o + '.a' : s.get('o') === d.o + '.a' ? '' : d.o + '.d'));
    else if (d.pad) { store.set('pad', d.pad); pad(d.pad); }
    else if (b.id === 'clr') go(s => { for (const k of [...s.keys()]) s.delete(k); });
    else if (b.classList.contains('ex')) { const r = b.closest('.row,tbody'), f = $('.full', r), o = f.hidden; f.hidden = !o; r.classList.toggle('open', o); b.setAttribute('aria-expanded', o); }
  });
  addEventListener('popstate', () => { st = new URLSearchParams(location.search); draw(); });
  if (st.size) draw(); else { plain(); bar(); }
  if (location.hash) document.getElementById(safeDecode(location.hash.slice(1)))?.scrollIntoView();
}
// 吸顶的筛选条有多高，表头和锚点就让开多少
const bar = () => { const f = $('#fb'); document.documentElement.style.setProperty('--bar', f && getComputedStyle(f).position === 'sticky' ? f.offsetHeight + 'px' : '0px'); };
addEventListener('resize', bar);

/* ---------- 目录高亮、手机底栏 ---------- */
const tl = $('#tl'), tb = $('#tc');
function spy() {
  const T = $$('.toc a'); if (tb) tb.hidden = !T.length; if (!T.length) return;
  const y = innerHeight * .2 + 60; let c = T[0]; for (const a of T) { const e = document.getElementById(a.hash.slice(1)); if (e && e.getBoundingClientRect().top <= y) c = a; }
  if (scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2) c = T.at(-1);
  for (const a of $$('.toc a,#tl a')) a.hash === c.hash ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'); if (tb) tb.textContent = c.textContent;
}
let tick = 0; addEventListener('scroll', () => { tick ||= requestAnimationFrame(() => { tick = 0; spy(); }); }, { passive: true });
const sheet = (b, d, f) => b && (b.onclick = () => { f && f(); d.showModal(); $('[aria-current]', d)?.scrollIntoView({ block: 'center' }); });
sheet($('#pg'), $('#pd')); sheet(tb, $('#td'), () => { tl.innerHTML = $$('.toc a').map(a => a.outerHTML).join(''); });
$$('dialog').forEach(d => {
  $('[data-close]', d).onclick = () => d.close();
  if (!('closedBy' in HTMLDialogElement.prototype)) d.addEventListener('click', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) d.close(); });
});
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const t = document.getElementById(safeDecode(a.hash.slice(1))); if (!t) return; e.preventDefault(); $$('dialog[open]').forEach(d => d.close()); try { history.replaceState(null, '', a.hash); } catch { /* 本地文件或受限环境跳过 */ } t.scrollIntoView(); });

search(); if (page === 'index') wall(); else if (VIEW[page]) table();
spy();
})();
