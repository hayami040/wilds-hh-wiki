/**
 * [INPUT]: 依赖 checks/lib.mjs 与运行中的 dist/ 预览服务
 * [OUTPUT]: 在真实无头 Chrome 中执行端到端搜索、浮层、谱子墙、筛选、排序与移动端交互测试
 * [POS]: checks/ 交互行为回归测试，页面选择器集中在顶部的 AT 映射
 */
// 真实操作：首页打字、输入法组字、键盘、鼠标、后退、手机、减少动态效果；内页的筛选、排序、展开；10 个真实问题
import { F, enc, sleep, press, ins, ime, click, may, one, all, pool } from './lib.mjs';
// 靠这些选择器在页面上找东西。页面结构变了只改这里；找不到的会报错写明是哪个，不会悄悄跳过
const AT = {
  // 每页都有：站名、正文、手机底栏的“页面”和“目录”、页面弹层里的狩猎笛、目录弹层、目录弹层里的响周波、响周波那一节
  logo: '.logo', main: 'main', pages: '#pg', toc: '#tc', toHorns: '#pd a[href="horns.html"]', sheet: '#tl', toWave: '#tl a[href="#s-wave"]', wave: '#s-wave',
  // 首页：搜索框、它那一行、补在后面的灰字、清除；全部名字、它们的外框、选中的、第几个、“还有几个”
  q: '#q', line: '.line', ghost: '#gh', clear: '#cl', opt: '#opts [role=option]', opts: '#opts', on: '#opts [aria-selected=true]', nth: i => `#opts [data-i="${i}"]`, more: '.mr',
  // 首页的结果：整块、名字、效果、旋律里的一条谱子、旋律里的笛、笛里的旋律；色带的一段；空着时的大字和墙、四个大字、通往旋律页的那个、墙上全部谱子、亮着的那首、它旁边的名字和效果；顶栏的四个页名
  ans: '#ans', name: '#ans h2', fx: '.fx .e', score: '.ls [data-n]', horn: '.ls .wh a', song: '.sg a', band: '.band i', idle: '.idle', words: '.big a', toMelody: '.big a[href="melody.html"]', tune: '#wall a', lit: '#wall .on', cap: '#wall .cap', nav: '.nav',
  // 旋律页：音色按钮、清除、有几首、每一行、点开的行、展开按钮、这组音色有哪些笛
  color: c => `[data-c="${c}"]`, reset: '#clr', count: '.ph p', row: '.row', rowOpen: '.row.open', rowMore: '.row .ex', combo: '.for',
  // 狩猎笛页：笛名、攻击、按攻击排序的按钮、正在排序的那列、选响周波、展开按钮、展开后的旋律；四个筛选框、其中一个、它的第几个选项
  hName: '.hn tbody th .ex span', hAtk: '.hn td[data-l=攻击]', byAtk: '[data-o=atk]', sorted: '[aria-sort]', byWave: '[data-f=wave]', hMore: '.hn .ex', hSongs: '.g.open .sg li', picks: '#fb select', pick: k => `[data-f=${k}]`, item: (k, i) => `[data-f=${k}] option:nth-of-type(${i})`,
  // 招式页：换按键、有按键的一招、目录里的响玉效果、响玉效果那一节；右上角的搜索、它打开的浮层、搜索栏里的放大镜；旋律页表里的笛名
  search: '.find', seek: '#sd', lens: '.line .lens', rowHorn: '.c5 .wh a', pad: k => `[data-pad=${k}]`, key: '#v-left .in .k', toBub: '.toc a[href="#s-effect"]', bub: '#s-effect',
};
const t0 = Date.now(), log = []; const ok = (n, c, x = '') => log.push((c ? '通过 ' : '不对 ') + n + (c ? '' : '  → ' + x)); const T = [], test = (n, m, f) => T.push([n, m, f]);
// 首页现在的样子：q 框里的字，g 后面补的灰字，h 结果的名字，a 结果全文，o 全部名字，on 选中的，u 网址，f 光标在不在框里，sel 选中几个字，b 色带的颜色，n 谱子有几条
const st = p => p.eval(`(()=>{const q=${one(AT.q)};return JSON.stringify({q:q.value,g:${one(AT.ghost)}.textContent,h:${may(AT.name)}?.textContent||'',a:${one(AT.ans)}.innerText.replace(/\\s+/g,' '),o:${all(AT.opt)}.map(x=>x.querySelector('b').textContent),on:${may(AT.on)}?.querySelector('b').textContent||'',u:decodeURIComponent(location.search),f:document.activeElement===q,sel:q.selectionEnd-q.selectionStart,b:${all(AT.band)}.map(x=>x.className.slice(2)).join(''),n:${all(AT.score)}.length})})()`).then(JSON.parse);
test('打字就出完整效果', 0, async p => {
  for (const [q, n] of [['听觉保护', '听觉保护'], ['耳栓', '听觉保护'], ['觉保', '听觉保护'], ['体力回复', '体力回复'], ['攻击力提升大', '攻击力提升'], ['攻击', '攻击力提升'], ['音之屏障', '音之防壁'], ['精灵王', '精灵王加护'], ['硬直无效', '后仰无效'], ['tjbh', '听觉保护'], ['防御', '防御力提升'], ['紫红蓝', '紫 红 蓝']]) { await p.goto(F, 60); await ins(p, q); await sleep(60); const r = await st(p); ok('“' + q + '” → ' + n, r.h === n, r.h + ' | ' + r.o); }
  await p.goto(F, 60); await ins(p, '防御'); await sleep(60); const r = await st(p); ok('效果、时间、谱子、狩猎笛都在', /防具防御力/.test(r.a) && /不带名人/.test(r.a) && r.n > 8 && /1331/.test(r.a) && /笛/.test(r.a), r.n + r.a.slice(0, 200));
});
test('输入法组字', 0, async p => {
  await p.goto(F, 60); let flash = 0, L = []; for (const s of ['t', 'ti', 'tin', 'ting', 'ting j', 'ting ju', 'ting jue']) { await ime(p, s); await sleep(25); const r = await st(p); if (/没有找到/.test(r.a)) flash++; L.push(s + ':' + r.h); }
  ok('组字时不闪“没有找到”', !flash, flash); ok('“ting jue”没选字就出结果', L.at(-1) === 'ting jue:听觉保护', L.join(' / ')); await ins(p, '听觉'); await sleep(60); let r = await st(p); ok('选完字结果不变', r.h === '听觉保护' && r.q === '听觉', r.q + '|' + r.h);
  await p.goto(F, 60); await ime(p, 'xyzzy'); await sleep(40); r = await st(p); ok('组字中没匹配时保持原样', !/没有找到/.test(r.a), r.a); await ins(p, '没这个'); await sleep(60); r = await st(p); ok('选完字没结果才说没有找到', /没有找到“没这个”/.test(r.a) && r.b === '无', r.b + r.a);
});
test('键盘和后退', 0, async p => {
  await p.goto(F, 60); ok('打开就在搜索框里', (await st(p)).f); await ins(p, '攻击'); await sleep(50); await press(p, 'ArrowDown'); await sleep(40); let r = await st(p); ok('↓ 换到第二个并显示内容', r.on === r.o[1] && r.h === r.o[1], r.on + '|' + r.h);
  await press(p, 'ArrowUp'); await press(p, 'ArrowUp'); await sleep(40); r = await st(p); ok('↑ 从头绕到最后一个看得见的', r.o.indexOf(r.on) > 4, r.on); await press(p, 'ArrowDown'); await sleep(40); r = await st(p); ok('再按 ↓ 把收起来的也摊开，接着往下走', r.o.indexOf(r.on) > 5 && await p.eval(`!${all(AT.opt)}.some(o=>o.hidden)`), r.on); for (let i = r.o.indexOf(r.on); i < r.o.length; i++) await press(p, 'ArrowDown'); await sleep(40); await press(p, 'Enter'); await sleep(60); r = await st(p); ok('回车：网址、框里的字、整段选中', r.u === '?m=attack' && r.q === '攻击力提升' && r.sel === 5 && !r.o.length, JSON.stringify([r.u, r.q, r.sel, r.o.length]));
  await ins(p, '响周波'); await sleep(1350); r = await st(p); ok('接着打下一个，会替换掉上一个', r.q === '响周波' && r.h === '响周波' && r.u === '?m=wave', r.q + '|' + r.h + '|' + r.u); await p.eval('history.back()'); await sleep(150); r = await st(p); ok('没按回车，只停下来看，后退也能回到上一条', r.h === '攻击力提升' && r.q === '攻击力提升', r.h);
  await p.eval('history.forward()'); await sleep(150); r = await st(p); ok('前进', r.h === '响周波', r.h); await press(p, 'Escape'); await sleep(60); r = await st(p); ok('Esc 清空，出现最近查过', r.q === '' && r.o[0] === '响周波' && r.o.includes('攻击力提升'), r.o.join());
  await ins(p, '耳栓'); await press(p, 'Enter'); await sleep(60); await p.eval('history.back()'); await sleep(150); r = await st(p); ok('清空后再查，后退还是上一条', r.h === '响周波', r.h); await press(p, 'Escape'); await press(p, 'ArrowDown'); await sleep(40); r = await st(p); ok('空着按 ↓ 走最近查过', r.on === r.o[0] && r.h === r.o[0], r.h + '|' + r.o);
  await p.goto(F + 'index.html?q=' + enc('耳栓'), 1400); r = await st(p); ok('?q= 链接能用', r.h === '听觉保护' && r.u === '?m=earplugs', r.u);
  await p.goto(F, 60); await ins(p, '笛'); await sleep(60); await press(p, 'ArrowDown'); await sleep(40); const h1 = (await st(p)).h; await press(p, 'ArrowUp'); await sleep(40); r = await st(p); ok('方向键移到页面结果时同步更新右栏', !!h1 && r.on === '狩猎笛' && !r.h && /狩猎笛/.test(r.a) && r.g === '', JSON.stringify([h1, r.on, r.h, r.g, r.a.slice(0, 40)]));
});
test('鼠标', 0, async p => {
  await p.goto(F, 60); await ins(p, '攻击'); await sleep(50); await click(p, AT.nth(1)); let r = await st(p); ok('点名单里的一条：右边换成它，名单和打的字都还在', r.u === '?m=atkdef' && r.h === '攻击＆防御强化' && r.o.length > 9 && r.q === '攻击', r.u + r.h + r.o.length + r.q); await click(p, AT.clear); r = await st(p); ok('点 × 清除并留在框里', r.q === '' && r.f, r.q + r.f); await click(p, AT.nth(0)); r = await st(p); ok('点最近查过，看完整内容', /^\?m=/.test(r.u) && r.h && r.a.length > 40, r.u + r.a); await click(p, AT.logo); r = await st(p); ok('点站名回到开头', r.u === '' && r.q === '' && r.f, r.u + '|' + r.q);
  await p.goto(F + 'index.html?m=earplugs', 100); await click(p, AT.horn); r = await st(p); ok('从旋律点到笛', /^\?h=/.test(r.u) && /攻击力/.test(r.a), r.u); await press(p, '/'); r = await st(p); ok('再按 / 整段选中，接着打下一个', r.f && r.sel === r.q.length, r.f + '|' + r.sel); await click(p, AT.song); r = await st(p); ok('从笛点到旋律', /^\?m=/.test(r.u), r.u);
});
test('别的页就地搜索，不换页', 0, async p => {
  // o 浮层开没开，u 整个网址，y 滚到哪，c 光标在哪，g 灰字提示看不看得见
  const S = () => p.eval(`JSON.stringify({o:${one(AT.seek)}.open,u:location.href,y:Math.round(scrollY),c:(e=>e===${one(AT.q)}?'框':e===${one(AT.search)}?'按钮':e.tagName)(document.activeElement),g:getComputedStyle(${one(AT.q)},'::placeholder').color})`).then(JSON.parse), J = JSON.stringify;
  for (const f of ['melody', 'horns', 'moves', 'ascendance', '404']) {
    await p.goto(F + f + '.html', 80); await p.eval('scrollTo(0,300)'); await sleep(40); const a = await S(); await click(p, AT.search); let b = await S(); ok(f + '：点搜索就地打开，光标在框里，有灰字提示', !a.o && b.o && b.c === '框' && b.u === a.u && b.y === a.y && !/, 0\)$/.test(b.g), J([a, b]));
    await ins(p, '攻击'); await sleep(200); let r = await st(p); ok(f + '：打字出完整结果', r.h === '攻击力提升' && r.o.length > 9 && /武器攻击力/.test(r.a) && r.g === '力提升', r.h + r.o.length); await click(p, AT.nth(1)); r = await st(p); ok(f + '：点名单里的一条，换成它', r.h === '攻击＆防御强化', r.h);
    await press(p, 'Escape'); await sleep(60); b = await S(); ok(f + '：打了字按一次 Esc 就关掉，还在原来的地方，网址没变', !b.o && b.u === a.u && b.y === a.y && b.c === '按钮', J([a, b]));
  }
  await p.goto(F + 'horns.html', 80); await press(p, '/'); ok('按 / 也是就地打开', (await S()).o && (await S()).c === '框'); await ins(p, '耳栓'); await press(p, 'Enter'); await sleep(80); let r = await st(p); ok('回车看听觉保护', r.h === '听觉保护' && !r.o.length, r.h); await click(p, AT.horn); r = await st(p); const u = await S(); ok('在浮层里点笛名，还在浮层里', u.o && /horns\.html$/.test(u.u) && /攻击力/.test(r.a) && r.h !== '听觉保护', J(u) + r.h);
  await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 20, y: 700, button: 'left', clickCount: 1 }); await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 20, y: 700, button: 'left', clickCount: 1 }); await sleep(80); ok('点浮层外面就关掉', !(await S()).o); await click(p, AT.search); r = await st(p); ok('再打开是空的，名单换成最近查过', r.q === '' && r.o.includes('听觉保护'), r.q + r.o);
  await p.goto(F + 'melody.html', 80); await click(p, AT.rowHorn); const w = await S(); r = await st(p); ok('点表里的笛名，就地看这把笛，光标不进框', w.o && w.c === 'H2' && /melody\.html$/.test(w.u) && r.h && /攻击力/.test(r.a), J(w) + r.h);
  await p.goto(F + 'moves.html', 80); await click(p, AT.search); await ins(p, '凌越'); await sleep(60); await p.turn(() => press(p, 'Enter')); ok('搜到的是一整页，就打开那一页', /ascendance\.html$/.test(await p.eval('location.href')));
});
test('首页搜索栏：有图标，灰字点了才出现', 0, async p => {
  const S = () => p.eval(`JSON.stringify([getComputedStyle(${one(AT.q)},'::placeholder').color,${one(AT.lens)}.getBoundingClientRect().width,document.activeElement===${one(AT.q)}])`).then(JSON.parse), no = c => /, 0\)$/.test(c);
  await p.goto(F, 200); const a = await S(); ok('平时有放大镜，没有灰字；光标在框里，能直接打', no(a[0]) && a[1] > 30 && a[2], a); await click(p, AT.line); const b = await S(); ok('点了搜索栏，灰字出现', !no(b[0]) && b[2], b); await p.eval('document.activeElement.blur()'); ok('离开以后又没有了', no((await S())[0])); await press(p, '/'); ok('按 / 过来也出现', !no((await S())[0]));
});
test('首页搜索栏：空着时光标和灰字同进同退，整条都能点', 0, async p => {
  // f 焦点在不在框里，c 光标看不看得见，g 灰字看不看得见，q 框里的字，s 选中从哪到哪
  const S = () => p.eval(`(()=>{const q=${one(AT.q)},see=c=>!/, 0\\)$/.test(c),f=document.activeElement===q;return JSON.stringify({f,c:f&&see(getComputedStyle(q).caretColor),g:!q.value&&see(getComputedStyle(q,'::placeholder').color),q:q.value,s:q.selectionStart+'-'+q.selectionEnd})})()`).then(JSON.parse), J = JSON.stringify;
  const both = async n => { const r = await S(); ok(n + '：光标和灰字都在', r.f && r.c && r.g, J(r)); }, none = async n => { const r = await S(); ok(n + '：光标和灰字都不在，但能直接打', r.f && !r.c && !r.g, J(r)); };
  // 点搜索栏右边的空白；按下和松手分开，中间也能看一眼。切走窗口没法在这里真做，照浏览器的顺序发两个事件：焦点还在框里，先 blur 再 focus
  const at = async (...T) => { const [x, y] = await p.eval(`(()=>{const r=${one(AT.line)}.getBoundingClientRect();return[r.right-200,r.top+r.height/2]})()`); for (const type of T) await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); await sleep(60); }, blank = () => at('mousePressed', 'mouseReleased');
  const away = () => p.eval(`for(const t of ['blur','focus'])${one(AT.q)}.dispatchEvent(new FocusEvent(t))`);
  await p.goto(F, 200); await none('刚打开'); await away(); await none('刚打开，切走窗口再回来'); await press(p, '/'); await both('刚打开就按 /'); await away(); await both('切走窗口再回来'); await at('mousePressed'); await both('按住空白处不闪'); await at('mouseReleased');
  await click(p, AT.logo); await none('点站名回到开头'); await ins(p, '耳'); await sleep(40); ok('打了字，光标就看得见', (await S()).c); await press(p, 'Escape'); await sleep(40); await both('Esc 清空'); await click(p, AT.logo); await ins(p, '耳'); await p.eval(`${one(AT.q)}.select();document.execCommand('delete')`); await sleep(40); await both('一个个删光');
  await p.goto(F, 200); await p.eval(`${one(AT.lit)}.focus()`); await press(p, 'Escape'); await sleep(40); await both('在墙里按 Esc 回来');
  await p.goto(F + 'index.html?m=earplugs', 200); await blank(); let r = await S(); ok('查完一条，点右边空白也整段选中', r.s === '0-4', J(r)); await blank(); r = await S(); ok('再点一次，光标到末尾', r.s === '4-4', J(r));
});
test('手机', 1, async p => {
  await p.goto(F, 80); let r = await st(p); ok('不自动弹键盘', !r.f, r.f); await click(p, AT.q, 1); await ins(p, '攻击'); await sleep(200); const e = await p.eval(`[${one(AT.line)},${one(AT.opts)},${one(AT.fx)}].map(e=>Math.round(e.getBoundingClientRect().top))`); ok('键盘弹着时，搜索框顶到最上面，效果在屏幕上半截', e[0] < 40 && e[2] < 340, e); await click(p, AT.nth(2), 1); await sleep(100); r = await st(p); ok('点名字后收起键盘看详情', r.h === '属性攻击力提升' && !r.f, r.h + '|' + r.f); await click(p, AT.q, 1); r = await st(p); ok('再点框整段选中', r.sel === r.q.length && r.sel > 0, r.sel);
  // 别的页：点图标，浮层盖在原来的页上，顶上露出一条；点“关闭”、点露出来的那条都能回来
  await p.goto(F + 'moves.html', 80); await click(p, AT.search, 1); const s1 = await p.eval(`JSON.stringify((b=>[${one(AT.seek)}.open,Math.round(b.width)===innerWidth&&b.top>=40&&b.top<=64&&b.bottom<innerHeight/2,document.activeElement===${one(AT.q)}])(${one(AT.seek)}.getBoundingClientRect()))`); ok('手机上点搜索图标，盖在原来的页上，顶上露一条，能直接打字', s1 === '[true,true,true]', s1); await click(p, '#sd [data-close]', 1); ok('点“关闭”回到原来的页', await p.eval(`!${one(AT.seek)}.open&&/moves\.html$/.test(location.href)`)); await click(p, AT.search, 1); for (const type of ['touchStart', 'touchEnd']) await p.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 120, y: 20 }] : [] }); await sleep(150); ok('点顶上露出来的那条也关掉', await p.eval(`!${one(AT.seek)}.open`));
  // 名字排不下时要说还有几个，点了能全部看到
  for (const w of ['属性', '防御', '无效', '攻击', '响']) { await p.goto(F + 'index.html?q=' + enc(w), 200); const V = () => p.eval(`JSON.stringify([HH.search(${JSON.stringify(w)},40).length,${all(AT.opt)}.filter(o=>!o.hidden).length,+(${may(AT.more)}?.textContent.replace(/[^0-9]/g,'')||0),(m=>!m||m.getBoundingClientRect().bottom<=${one(AT.opts)}.getBoundingClientRect().bottom+1)(${may(AT.more)})])`).then(JSON.parse); const a = await V(); ok(`手机搜“${w}”：看得见的加“还有几个”等于全部`, a[1] + a[2] === a[0] && a[1] < a[0] && a[3], a); await click(p, AT.more, 1); const b = await V(); ok(`点开“${w}”剩下的`, b[1] === b[0], b); }
  // 筛选条不压着上面的页名、下面的内容；“清除”出现时下面不往下掉，也不碰到页名
  for (const [f, on] of [['melody.html', 'melody.html?c=' + enc('紫红')], ['horns.html', 'horns.html?el=' + enc('火')]]) { const B = () => p.eval(`JSON.stringify((()=>{const r=e=>e.getBoundingClientRect(),f=${one('.fb')},h=r(${one('.ph')}),c=${one(AT.reset)},n=${one(AT.count)};return [r(f).top>=h.bottom-1,r(f).bottom<=r(f.nextElementSibling).top+1,Math.round(r(f).bottom),c.hidden||r(c).left>=r(n).right+8&&r(c).bottom<=r(f).top+1]})())`).then(JSON.parse); await p.goto(F + f, 80); const a = await B(); await p.goto(F + on, 80); const b = await B(); ok('手机上 ' + f + ' 的筛选条不压内容，清除不顶人', a[0] && a[1] && b[0] && b[1] && b[3] && a[2] === b[2], JSON.stringify([a, b])); }
  await p.goto(F + 'moves.html', 80); await click(p, AT.toc, 1); await click(p, AT.toWave, 1); await sleep(250); const m = await p.eval(`[${one(AT.sheet)}.getClientRects().length,Math.round(${one(AT.wave)}.getBoundingClientRect().top)]`); ok('目录弹层跳到响周波', !m[0] && m[1] > 0 && m[1] < 200, m); await click(p, AT.pages, 1); await p.turn(() => click(p, AT.toHorns, 1)); ok('页面弹层能换页', /horns\.html/.test(await p.eval('location.href')));
});
test('框里的字当标题，色带跟着谱子走', 0, async p => {
  for (const [q, g, b] of [['攻击', '力提升', '紫红蓝紫'], ['耳栓', '听觉保护', '橙橙绿紫'], ['泡狐龙', '雷鸣音铃之乙鸣', '紫绿橙'], ['叠加', '', '无'], ['白红蓝', '白 红 蓝', '白红蓝']]) { await p.goto(F, 60); await ins(p, q); await sleep(220); const r = await st(p); ok(`“${q}”后面补“${g}”，色带是${b}`, r.g === g && r.b === b, r.g + '|' + r.b); }
  const edge = await p.eval(`getComputedStyle(${one(AT.band + '.k-白')}).boxShadow`); ok('白的那一段有描边，看得见', /inset/.test(edge), edge);
  await p.goto(F + 'index.html?m=attack', 200); const at = await p.eval(`(()=>{const b=${all(AT.score)}[1].getBoundingClientRect();return [b.left+20,b.top+b.height/2]})()`); await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1] }); await sleep(260); ok('鼠标停在哪条谱子上，色带换成哪条', (await st(p)).b === '紫红绿紫', (await st(p)).b);
});
test('大字和谱子墙', 0, async p => {
  // y 搜索框在哪，s 大字和墙看得见多少，e 效果在哪，n 亮着几首，c 亮着那首的名字和效果，v 顶栏四个页名看不看得见
  const S = () => p.eval(`(()=>{const w=${may(AT.idle)},c=${may(AT.cap)};return JSON.stringify({y:Math.round(${one(AT.q)}.getBoundingClientRect().top),s:w&&w.getClientRects().length?+getComputedStyle(w).opacity:0,e:Math.round(${may(AT.fx)}?.getBoundingClientRect().top||0),n:${all(AT.lit)}.length,c:c?.textContent||'',v:getComputedStyle(${one(AT.nav)}).visibility,t:scrollY})})()`).then(JSON.parse), J = JSON.stringify;
  await p.goto(F, 500); const a = await S(); ok('空着时看得到大字和墙，墙上只亮一首', a.s === 1 && a.n === 1 && a.c.length > 4, J(a)); ok('空着时顶栏不重复四个页名', a.v === 'hidden', J(a)); const lb = await p.eval(`${one(AT.opts + ' .lb')}.getBoundingClientRect().width`); ok('名单前面的“试试”看得见', lb > 10, lb);
  await ins(p, '听觉保护'); await sleep(500); const b = await S(); ok('打字以后大字和墙让开，搜索框不动，效果在上半屏，顶栏的页名回来', !b.s && b.y === a.y && b.e > 0 && b.e < 400 && !b.t && b.v === 'visible', J(a) + ' → ' + J(b)); await press(p, 'Escape'); await sleep(500); const c = await S(); ok('清空后大字和墙回来', c.s === 1 && c.y === a.y && c.n === 1 && c.c.length > 4, J(c));
  await ins(p, ' '); await sleep(300); ok('只打一个空格不算在查', (await S()).s === 1, J(await S()));
  const seen = new Set(); for (let i = 0; i < 6; i++) { await p.goto(F, 120); seen.add((await S()).c); } ok('每次打开随机亮一首', seen.size > 1, [...seen].join());
  // 鼠标停一下换一首，移开回到原来那首
  const base = (await S()).c, spot = await p.eval(`(()=>{const L=${all(AT.tune)},a=L.filter(a=>!a.matches('.on,.off'))[70],b=a.getBoundingClientRect();return JSON.stringify([a.getAttribute('aria-label').replace('，',''),b.left+b.width/2,b.top+b.height/2,a.getAttribute('href')])})()`).then(JSON.parse), move = (x, y) => p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await move(spot[1], spot[2]); await sleep(60); ok('鼠标路过时不换', (await S()).c === base, (await S()).c); await sleep(300); ok('停一下就亮它', (await S()).c === spot[0], (await S()).c + ' ≠ ' + spot[0]); await move(720, 160); await sleep(700); ok('移开以后回到原来那首', (await S()).c === base, (await S()).c);
  await p.eval(`${all(AT.tune)}.find(a=>!a.tabIndex).focus()`); await press(p, 'ArrowRight'); await sleep(60); const k = await p.eval(`JSON.stringify([document.activeElement.getAttribute('aria-label')?.replace('，',''),document.activeElement===${one(AT.lit)},${all(AT.tune)}.filter(a=>!a.tabIndex).length])`).then(JSON.parse); ok('方向键在墙里换一首，整面墙只占一个 Tab 位', k[1] && k[0] === (await S()).c && k[2] === 1, J(k)); await press(p, 'Escape'); ok('Esc 回到搜索框', await p.eval(`document.activeElement===${one(AT.q)}`));
  await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: spot[1], y: spot[2] }); for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, x: spot[1], y: spot[2], button: 'left', clickCount: 1 }); await sleep(300); ok('点墙上的一首，直接看它', (await p.eval('location.search')) === spot[3].slice(10) && !(await S()).s, await p.eval('location.href'));
  await p.goto(F + 'index.html?m=attack', 300); const d = await S(); ok('带着查询打开，大字和墙不出现', !d.s && d.e > 0, J(d)); await click(p, AT.clear); await sleep(500); const e = await S(); ok('清空后大字和墙出来，也亮着一首', e.s === 1 && e.n === 1 && e.c.length > 4 && await p.eval(`${one(AT.cap)}.getBoundingClientRect().width>40&&+getComputedStyle(${one(AT.lit)}).opacity===1`), J(e));
  await p.turn(() => click(p, AT.toMelody)); ok('点大字“旋律”进旋律页', /melody\.html/.test(await p.eval('location.href')));
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await p.goto(F, 300); await ins(p, '攻击'); await sleep(40); const f = await S(); ok('减少动态效果时直接切换', !f.s, J(f)); await p.send('Emulation.setEmulatedMedia', { features: [] });
});
test('大字和谱子墙：各种窗口', 0, async p => {
  // 大字和数目（字的上下留白不算）、亮着的那首、墙上露面的音符，哪两样碰到了；t 是音符离大字最近能到多近
  const LOOK = `(()=>{const R=(e,k=0)=>{const b=e.getBoundingClientRect(),d=b.height*k;return{l:b.left,r:b.right,t:b.top+d,b:b.bottom-d}},hit=(a,b,g=0)=>a.l<b.r+g&&b.l<a.r+g&&a.t<b.b+g&&b.t<a.b+g,W=${all(AT.words)},w=R(${one('#wall')}),y=${one(AT.opts)}.getBoundingClientRect().bottom,r=[],
B=W.flatMap(e=>[[e.firstElementChild.textContent,R(e.firstElementChild,.08)],[e.lastElementChild.textContent,R(e.lastElementChild,.2)]]),c=R(${one(AT.cap)}),N=${all(AT.tune)}.filter(a=>!a.hidden&&!a.classList.contains('off')).flatMap(a=>[...a.querySelectorAll('svg')].map(e=>R(e)));
if(W.length<4)r.push('只有'+W.length+'个大字');B.forEach(([n,b],i)=>{if(b.r<=b.l)r.push(n+'没显示');if(b.l<0||b.r>innerWidth+1)r.push(n+'在屏幕外');if(b.b>innerHeight+1)r.push(n+'第一屏看不全');if(b.t<y)r.push(n+'压到上面');if(hit(b,c))r.push(n+'碰到亮着的那首');B.slice(i+1).forEach(([m,d])=>{if(hit(b,d))r.push(n+'碰到'+m)});const k=N.filter(q=>hit(q,b,2)).length;if(k)r.push(n+'旁边有'+k+'个音符太近')});
if([...${one(AT.lit)}.querySelectorAll('svg')].some(e=>hit(R(e),c)))r.push('亮着的那首名字盖住了自己的音符');if(c.l<w.l||c.r>w.r||c.t<w.t-.5||c.b>w.b+.5||getComputedStyle(${one(AT.cap)}).visibility!=='visible')r.push('亮着的那首看不全');if(document.documentElement.scrollWidth>innerWidth)r.push('整页横向溢出');return JSON.stringify([r.join('，'),${all(AT.tune)}.filter(a=>!a.hidden).length])})()`;
  const V = [[2560, 1300], [2400, 1480], [1920, 950], [1440, 900], [1280, 640], [1100, 900], [1024, 1073], [1000, 800], [999, 800], [768, 1024], [600, 900], [430, 932], [390, 844], [390, 664], [375, 547], [360, 640], [320, 568], [844, 390]];
  for (const [w, h] of V) { await p.size(w, h, { phone: w < 768 }); await p.goto(F, 200); const [bad, n] = await p.eval(LOOK).then(JSON.parse); ok(`${w}×${h}：大字、音符、亮着的那首互不相碰，都看得全`, !bad, bad); if (w >= 1100) ok(`${w}×${h}：139 条谱子一条不少`, n === 139, n); else ok(`${w}×${h}：墙上不少于 12 条`, n >= 12, n); }
  // 回头客：“最近查过”换成名字最长的六条，手机上大字和亮着的那首还要在第一屏里
  await p.eval(`{const L=[...DATA.horns.map(h=>['h',h.id,h.zh]),...DATA.mel.map(m=>['m',m.id,m.name])].sort((a,b)=>b[2].length-a[2].length).slice(0,6);localStorage.setItem('hh-recent',JSON.stringify(L.map(x=>({t:x[0],id:x[1]}))))}`);
  for (const [w, h] of V.filter(v => v[0] < 1000 && v[1] > v[0])) { await p.size(w, h, { phone: w < 768 }); await p.goto(F, 200); const [bad] = await p.eval(LOOK).then(JSON.parse); ok(`查过六条长名字以后，${w}×${h} 也都看得全`, !bad, bad); }
  // 打开以后拉窗口，不重新载入，也要跟着重排；排一次不能让页面卡住
  await p.size(1440, 900); await p.goto(F, 200); await p.eval(`{const f=HH.lay;window.slow=0;HH.lay=(...a)=>{const t=performance.now(),r=f(...a);slow=Math.max(slow,performance.now()-t);return r}}`);
  for (const [w, h] of [[390, 844], [2400, 1480], [768, 1024], [1280, 640], [844, 390], [1440, 900]]) { await p.size(w, h, { phone: w < 768 }); await sleep(250); const [bad] = await p.eval(LOOK).then(JSON.parse); ok(`拉到 ${w}×${h} 会重排`, !bad, bad); }
  const ms = await p.eval('Math.round(slow)'); ok('排一次不超过 100 毫秒', ms < 100, ms);
  // 墙上每一首逐条亮起来，名字和效果都不被墙边切掉、不压大字
  for (const w of [600, 768, 1100, 1440]) { await p.size(w, 800); await p.goto(F, 200); const bad = await p.eval(`(()=>{const w=${one('#wall')}.getBoundingClientRect(),B=${all(AT.words)}.flatMap(e=>[...e.children]).map(e=>{const b=e.getBoundingClientRect(),d=b.height*.08;return{left:b.left,right:b.right,top:b.top+d,bottom:b.bottom-d}}),r=[];for(const a of ${all(AT.tune)}.filter(a=>!a.hidden)){a.focus({preventScroll:true});const c=${one(AT.cap)},b=c.getBoundingClientRect();if(getComputedStyle(c).visibility!=='visible'||b.left<w.left||b.right>w.right||b.top<w.top-.5||b.bottom>w.bottom+.5||B.some(d=>d.left<b.right&&b.left<d.right&&d.top<b.bottom&&b.top<d.bottom))r.push(c.textContent)}return r.join('，')})()`); ok(`${w} 宽，墙上每一首亮起来都看得全`, !bad, bad); }
});
test('旋律页', 0, async p => {
  const S = () => p.eval(`JSON.stringify({n:${one(AT.count)}.textContent,u:decodeURIComponent(location.search),r:${all(AT.row)}.length,open:${all(AT.rowOpen)}.length,t:${may(AT.combo)}?.textContent||''})`).then(JSON.parse);
  await p.goto(F + 'melody.html', 80); for (const c of ['紫', '绿', '橙']) await click(p, AT.color(c)); let r = await S(); ok('按紫绿橙：只剩这组音色', r.u === '?c=紫绿橙' && /音色of悲痛、雷鸣音铃之乙鸣/.test(r.t), JSON.stringify(r)); await click(p, AT.reset); r = await S(); ok('清除', r.r === 47 && r.u === '', JSON.stringify(r));
  await click(p, AT.rowMore); r = await S(); ok('点开一行看说明', r.open === 1, r.open);
});
test('每一页只有一个搜索，公测内容只在凌越页', 0, async p => {
  for (const f of ['melody', 'horns', 'moves', 'ascendance']) { await p.goto(F + f + '.html', 60); const n = await p.eval(`${all('input,[type=search]')}.filter(e=>e.getClientRects().length).length+'|'+${all(AT.search)}.length`); ok(f + ' 只有右上角一个搜索', n === '0|1', n); if (f !== 'ascendance') { const t = await p.eval(`${one(AT.main)}.innerText`); ok(f + ' 不提凌越', !/凌越|公测|增幅/.test(t), t.match(/.{0,12}(凌越|公测|增幅).{0,12}/)?.[0]); } }
  for (const w of ['凌越', '增幅响轰击', '追击回旋敲打', '增幅']) { await p.goto(F, 60); await ins(p, w); await sleep(60); await p.turn(() => press(p, 'Enter')); ok(`搜“${w}”进凌越页`, /ascendance\.html/.test(await p.eval('location.href')), await p.eval('location.href')); }
  await p.goto(F, 60); await ins(p, '敲打'); await sleep(60); ok('搜“敲打”不带出凌越', !(await st(p)).o.includes('凌越'), (await st(p)).o.join());
  await p.goto(F + 'index.html?v=encore', 200); ok('招式的详情里也不写公测的数', !/公测|增幅/.test((await st(p)).a), (await st(p)).a);
});
test('狩猎笛页', 0, async p => {
  const S = () => p.eval(`JSON.stringify({u:decodeURIComponent(location.search),n:${all(AT.hName)}.map(x=>x.textContent),a:${all(AT.hAtk)}.map(x=>+x.textContent),s:${may(AT.sorted)}?.getAttribute('aria-sort')||''})`).then(JSON.parse);
  await p.goto(F + 'horns.html', 80); await click(p, AT.byAtk); let r = await S(); ok('按攻击从大到小', r.s === 'descending' && r.a.every((x, i) => !i || r.a[i - 1] >= x) && r.a.length === 31, r.a.join()); await click(p, AT.byAtk); r = await S(); ok('再点从小到大', r.s === 'ascending' && r.a.every((x, i) => !i || r.a[i - 1] <= x)); await click(p, AT.byAtk); r = await S(); ok('第三下回到原来的顺序', !r.s && !r.u, r.u);
  await p.eval(`(()=>{const s=${one(AT.byWave)};s.value='麻痹';s.dispatchEvent(new Event('change',{bubbles:true}))})()`); r = await S(); ok('响周波选麻痹', r.n.length >= 1 && r.u === '?wave=麻痹', r.n.join()); await p.goto(F + 'horns.html?el=' + enc('火'), 80); r = await S(); ok('网址带筛选能直接打开', r.n.length > 1 && r.n.length < 31, r.n.length); await p.goto(F + 'horns.html', 60); await p.eval(`${one(AT.hMore)}.focus()`); await press(p, 'Enter'); await sleep(50); ok('键盘回车展开一把', (await p.eval(`${all(AT.hSongs)}.length`)) >= 4);
});
test('狩猎笛页的筛选框', 0, async p => {
  const S = () => p.eval(`JSON.stringify((()=>{const L=${all(AT.picks)},a=document.activeElement;return {x:L.map(e=>Math.round(e.getBoundingClientRect().x)),w:L.map(e=>Math.round(e.getBoundingClientRect().width)),h:document.querySelector('#fb').offsetHeight,t:L.map(e=>e.querySelector('button').textContent),o:L.map(e=>e.matches(':open')).indexOf(true),f:a.dataset.f||a.tagName,ring:a.matches(':focus-visible'),u:decodeURIComponent(location.search),d:!!document.querySelector('dialog[open]')}})())`).then(JSON.parse), J = JSON.stringify;
  await p.goto(F + 'horns.html', 80); const a = await S(); ok('四个框一样宽', new Set(a.w).size === 1, a.w.join()); ok('第一条写“全部”，不重复名目', await p.eval(`${all(AT.picks)}.every(e=>{const o=e.options[0];return o.text==='全部'&&!o.hasAttribute('label')})`));
  await click(p, AT.pick('bub')); let r = await S(); ok('点一下打开', r.o === 3, J(r)); await click(p, AT.item('bub', 7)); r = await S(); ok('点最长的一条：选中、关上、焦点回到框上、没有焦点圈', r.u === '?bub=状态异常＆属性异常无效' && r.t[3] === '状态异常＆属性异常无效' && r.o < 0 && r.f === 'bub' && !r.ring, J(r)); ok('变宽时前三个框不动，筛选条不变高', r.x.join() === a.x.join() && r.w.slice(0, 3).join() === a.w.slice(0, 3).join() && r.h === a.h, J([a, r]));
  await click(p, AT.pick('bub')); await click(p, AT.item('bub', 1)); r = await S(); ok('选“全部”就取消', !r.u && r.t[3] === '响玉', J(r));
  await p.eval(`${one(AT.pick('el'))}.focus()`); await press(p, ' '); await sleep(80); r = await S(); ok('空格打开', r.o === 0, J(r)); await press(p, '/'); await sleep(60); ok('选项开着时按 / 不弹搜索', !(await S()).d); await press(p, 'ArrowDown'); await press(p, 'Enter'); await sleep(80); r = await S(); ok('方向键加回车选中，焦点还在框上', r.u === '?el=火' && r.t[0] === '火属性' && r.f === 'el' && r.o < 0, J(r)); await press(p, ' '); await sleep(60); await press(p, 'ArrowDown'); await press(p, 'Escape'); await sleep(60); r = await S(); ok('Esc 关上，不改选择', r.o < 0 && r.u === '?el=火' && r.f === 'el', J(r));
});
test('手机上的筛选框', 1, async p => {
  const S = () => p.eval(`JSON.stringify(${all(AT.picks)}.map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.x),Math.round(b.y),Math.round(b.width),b.height,getComputedStyle(e).appearance,e.selectedOptions[0].text]}))`).then(JSON.parse);
  await p.goto(F + 'horns.html', 80); const a = await S(); await p.goto(F + 'horns.html?bub=' + enc('状态异常＆属性异常无效'), 80); const b = await S();
  ok('手机上两行两列、一样大，选了长的也不变', new Set(a.map(x => x[2] + 'x' + x[3])).size === 1 && new Set(a.map(x => x[1])).size === 2 && a.every((x, i) => x.slice(0, 4).join() === b[i].slice(0, 4).join()), JSON.stringify([a, b])); ok('手机上用系统菜单，没选时框上写名目', a.every(x => x[4] === 'none') && a.map(x => x[5]).join() === '属性,响周波,特殊演奏,响玉', JSON.stringify(a));
});
test('招式页', 0, async p => {
  await p.goto(F + 'moves.html', 80); await click(p, AT.pad('xb')); const k = () => p.eval(`${all(AT.key)}.map(x=>x.innerText).join()`); ok('换成 Xbox 按键', /^Y/.test(await k()), await k()); await p.goto(F + 'moves.html', 80); ok('按键记得住', /^Y/.test(await k())); await click(p, AT.pad('ps')); ok('换回来', /^△/.test(await k())); await click(p, AT.toBub); await sleep(200); const y = await p.eval(`${one(AT.bub)}.getBoundingClientRect().top`); ok('目录跳转不被顶栏挡住', y > 100 && y < 900, y);
});
const Q = [['耳栓旋律谁有', '耳栓', 0, ['耳塞Lv2', '巨大风笛']], ['泡狐龙笛能吹什么、怎么按', '泡狐龙', 0, ['会心率提升', '听觉保护【大】', '生命之曲']], ['哪几把笛有听觉保护【大】', '听觉保护大', 0, ['狂暴护辟轰笛', '音色of悲痛', '雷鸣音铃之乙鸣']], ['攻击力提升【大】叠加后多少、名人2级多久', '攻击力提升大', 0, ['1.1', '150＋90']], ['叠加的动作值、怎么按', '叠加', 0, ['20→75', '演奏中']], ['炽光笛的数值', '加百列', 0, ['220', '体力持续回复', '抵消']], ['毕业笛三种激化差在哪', '暗黑舞姬', 2, ['攻击激化', '会心激化', '属性激化', '200', '180']], ['哪把笛带吹笛名人', '吹笛名人', 0, ['吹笛名人']], ['抵消之曲怎么用', '抵消之曲', 0, ['抵消']]];
test('10 个真实问题，从打开网站开始（前 8 个和线框那次一样）', 0, async p => { await p.goto(F, 60); await ins(p, '凌越'); await sleep(60); await p.turn(() => press(p, 'Enter')); const x = await p.eval(`${one(AT.main)}.innerText`); ok('凌越的抵消叠加', /抵消叠加/.test(x) && /100/.test(x) && x.includes('(35)'), x.slice(0, 80)); for (const [n, q, more, want] of Q) { await p.goto(F, 60); await ins(p, q); await sleep(60); let a = ''; for (let i = 0; i <= more; i++) { const r = await st(p); a += r.h + r.a; if (i < more) { await press(p, 'ArrowDown'); await sleep(40); } } const miss = want.filter(x => !a.replace(/\s/g, '').includes(x.replace(/\s/g, ''))); ok(n, !miss.length, '缺 ' + miss + ' | ' + a.slice(0, 160)); } });
await pool(T, 5, async b => b, async ([n, m, f], b) => {
  const p = await b.page(m ? { width: 375, height: 812, scale: 2, phone: true } : {}); p.on('Runtime.exceptionThrown', x => ok(n + ' 脚本报错', false, JSON.stringify(x.exceptionDetails).slice(0, 300)));
  try { await p.goto(F, 30); await p.eval('localStorage.clear()'); await f(p); } catch (x) { ok(n, false, x.message.split('\n')[0]); } await p.eval('localStorage.clear()').catch(() => {}); await p.close();
});
const no = log.filter(x => x.startsWith('不对')); if (process.argv.includes('-v')) console.log(log.join('\n')); else if (no.length) console.log(no.join('\n')); console.log(`操作：${log.length - no.length} 处通过，${no.length} 处不对，${((Date.now() - t0) / 1000).toFixed(1)} 秒`); process.exitCode = no.length ? 1 : 0;
