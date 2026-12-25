// 检查脚本共用的东西。全部检查用 npm run check；只跑其中一个时，先开着 npm run dev
import { launch, sleep } from './chrome.mjs';
export { sleep };
// 网站在哪：不写就是 npm run dev 开的那个。放在子路径下时用环境变量 BASE 说明，写 /wilds-hh-wiki/ 或整个网址都行
export const F = new URL(process.env.BASE || '/', 'http://127.0.0.1:8792/').href.replace(/\/*$/, '/'), enc = encodeURIComponent;
// 拼成在页面里跑的代码。one：必须有，没有就报错写明是哪个；may：可以没有；all：全部
export const may = s => `document.querySelector(${JSON.stringify(s)})`, all = s => `[...document.querySelectorAll(${JSON.stringify(s)})]`, one = s => `(${may(s)}||(()=>{throw Error(${JSON.stringify('页面上没有 ' + s)})})())`;
const VK = { ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, Tab: 9, '/': 191, ' ': 32 };
export const press = async (p, k, mod = 0) => { const code = k === '/' ? 'Slash' : k === ' ' ? 'Space' : k, base = { key: k, code, windowsVirtualKeyCode: VK[k] || 0, modifiers: mod }; await p.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(k.length === 1 ? { text: k } : k === 'Enter' ? { text: '\r' } : {}) }); await p.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base }); };
export const ins = (p, s) => p.send('Input.insertText', { text: s });
export const ime = (p, s) => p.send('Input.imeSetComposition', { text: s, selectionStart: s.length, selectionEnd: s.length });
export const click = async (p, sel, touch) => {
  const [x, y] = await p.eval(`(()=>{const e=${one(sel)};const r=e.getBoundingClientRect();if(!e.closest('.top')&&(r.top<60||r.bottom>innerHeight-60))e.scrollIntoView({block:'center'});const b=e.getClientRects()[0];if(!b)throw Error(${JSON.stringify(sel + ' 在页面上，但是看不见，点不到')});return [b.left+Math.min(b.width/2,40),b.top+b.height/2]})()`);
  if (touch) { await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
  else for (const t of ['mouseMoved', 'mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type: t, x, y, button: t === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  await sleep(120);
};
// n 个浏览器分头跑，互不影响
export async function pool(jobs, n, make, run) {
  await fetch(F).catch(() => { console.log(`打不开 ${F}。先开着 npm run dev，或者直接用 npm run check`); process.exit(1); });
  let k = 0; await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { const b = await launch(); try { const ctx = await make(b); while (k < jobs.length) await run(jobs[k++], b, ctx); } finally { await b.close(); } }));
}
