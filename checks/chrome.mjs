/**
 * [INPUT]: 依赖本地 Chrome/Edge/Chromium 可执行文件与 Node child_process/fs
 * [OUTPUT]: 导出 launch 与 sleep，通过 CDP 管道提供无依赖无头浏览器控制
 * [POS]: checks/ 底层浏览器驱动，供 lib.mjs、widths.mjs、flow.mjs 调用
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
// 遥控一个没有窗口的 Chrome：检查和截图都用它。不装任何东西，电脑上有 Chrome、Edge 或 Chromium 就行。
// 走的是 Chrome 自带的调试协议（CDP），用两根管道收发，一条消息一个 JSON，以 \0 结尾；不开端口，几个同时跑也不会撞。
// 协议说明：https://chromedevtools.github.io/devtools-protocol/
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = ms => new Promise(done => setTimeout(done, ms));

// 装在哪：先看环境变量 CHROME，再按系统找常见的位置
const APPS = {
  darwin: ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser'].flatMap(n => ['/Applications', join(homedir(), 'Applications')].map(d => `${d}/${n}.app/Contents/MacOS/${n}`)),
  linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap(n => ['/usr/bin/', '/usr/local/bin/', '/snap/bin/'].map(d => d + n)),
  win32: ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(n => [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => join(d, n))),
};
function find() {
  const app = [process.env.CHROME, ...(APPS[process.platform] || APPS.linux)].find(p => p && existsSync(p));
  if (!app) { console.error('没找到 Chrome。装一个，或者用环境变量 CHROME 写明它在哪，例如 CHROME=/usr/bin/chromium npm run check'); process.exit(1); }
  return app;
}

// 启动参数。blink-settings：没接鼠标的电脑（比如服务器）也当成接了。MacAppCodeSignClone：Mac 上每次启动都会给 Chrome 做一份替身，同时开几个会互相删，偶尔有一个起不来，关掉。no-sandbox：自动运行的服务器上、用管理员身份跑时，不加这个起不来。三个 disable…background：窗口被别的窗口挡住时照样刷新画面，不然偶尔量到的是没重排的旧版面
const FLAGS = ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-features=Translate,MacAppCodeSignClone', '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4', ...(process.env.CI || process.getuid?.() === 0 ? ['--no-sandbox'] : [])];

// 每个浏览器用一个临时的用户资料夹，关掉时删；脚本中途被停掉也删
const open = new Set();
process.on('exit', () => { for (const b of open) b.drop(); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

export async function launch(flags = []) {
  const at = find(), dir = mkdtempSync(join(tmpdir(), 'hh-chrome-'));
  const app = spawn(at, [...FLAGS, `--user-data-dir=${dir}`, ...flags, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  const wait = new Map(), hear = new Map(); let n = 0, rest = '', gone = false;
  // 上面的 detached 让 Chrome 和它的子进程自成一组，在这里一起停掉再删文件夹：子进程晚走一步，会把文件夹又写回来
  const drop = () => { open.delete(browser); try { process.kill(-app.pid, 'SIGKILL'); } catch { if (!gone) app.kill('SIGKILL'); } try { rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 60 }); } catch { /* 临时文件夹，系统自己会清 */ } };
  const browser = { drop, page, close };
  open.add(browser);
  app.on('exit', () => { gone = true; for (const { fail } of wait.values()) fail(new Error('Chrome 自己退出了')); wait.clear(); });
  app.on('error', e => { gone = true; for (const { fail } of wait.values()) fail(e); wait.clear(); });
  app.stdio[3].on('error', () => {}); app.stdio[4].setEncoding('utf8');
  app.stdio[4].on('data', chunk => {
    const parts = (rest + chunk).split('\0'); rest = parts.pop();
    for (const raw of parts) {
      if (!raw) continue;
      const m = JSON.parse(raw);
      if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (w) m.error ? w.fail(new Error(`${w.what}：${m.error.message}`)) : w.done(m.result); }
      else for (const f of hear.get(`${m.sessionId || ''} ${m.method}`) || []) f(m.params);
    }
  });
  // 发一条指令，等它回话；30 秒没回话算失败
  function send(what, params = {}, sessionId) {
    if (gone) return Promise.reject(new Error('Chrome 已经关了'));
    const id = ++n; let t;
    return new Promise((done, fail) => { wait.set(id, { what, done, fail }); t = setTimeout(() => { wait.delete(id); fail(new Error(what + '：30 秒没有回话')); }, 30000); app.stdio[3].write(JSON.stringify({ id, method: what, params, sessionId }) + '\0'); }).finally(() => clearTimeout(t));
  }
  // 每 10 毫秒看一次条件成立没有，成立就往下走；30 秒还不成立算失败
  async function until(ok, what) { for (const t = Date.now(); !await ok(); await sleep(10)) if (gone || Date.now() - t > 30000) throw new Error((gone ? 'Chrome 自己退出了，没等到' : '30 秒没等到') + what); }
  async function close() { await send('Browser.close').catch(() => {}); for (let i = 0; i < 40 && !gone; i++) await sleep(25); drop(); }

  // 开一个标签页。phone：当成手机，窄屏加触屏
  async function page({ width = 1440, height = 900, scale = 1, phone = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    let now = '';   // 最近加载完的是哪一页，用 Chrome 给每次加载编的号来认
    const p = {
      send: (what, params) => send(what, params, sessionId),
      on(event, f) { const k = `${sessionId} ${event}`, S = hear.get(k) || new Set(); hear.set(k, S.add(f)); return () => S.delete(f); },
      size: (w, h = height, o = {}) => p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: o.scale ?? scale, mobile: o.phone ?? phone }),
      // 打开一个网址，等它加载完，再多等 rest 毫秒
      async goto(url, rest = 0) {
        const r = await p.send('Page.navigate', { url }); if (r.errorText) throw new Error(`打不开 ${url}：${r.errorText}`);
        await until(() => !r.loaderId || now === r.loaderId, '加载完：' + url); await sleep(rest);
      },
      // 做一件会换页的事（点链接、按键），等新的一页加载完
      async turn(act) { const was = now; await act(); await until(() => now !== was, '换页'); },
      // 在页面里算一个表达式，把结果拿回来
      async eval(js) {
        const r = await p.send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error('页面里出错：' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        return r.result.value;
      },
      // 截图存成 PNG。full：整页；clip：只截一块 {x, y, width, height}
      async shot(file, { full = false, clip } = {}) {
        if (full) { const { cssContentSize: s } = await p.send('Page.getLayoutMetrics'); clip = { x: 0, y: 0, width: s.width, height: Math.min(s.height, 16000) }; }
        const { data } = await p.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!clip, ...(clip ? { clip: { scale: 1, ...clip } } : {}) });
        writeFileSync(file, Buffer.from(data, 'base64'));
      },
      close: () => send('Target.closeTarget', { targetId }).catch(() => {}),
    };
    p.on('Page.lifecycleEvent', e => { if (e.name === 'load' && e.frameId === targetId) now = e.loaderId; });
    await Promise.all([p.send('Page.enable'), p.send('Page.setLifecycleEventsEnabled', { enabled: true }), p.send('Runtime.enable'), p.size(width), p.send('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: 5 }), p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })]);   // 这台电脑开了“减少动态效果”的话，这里不跟
    p.on('Page.javascriptDialogOpening', () => p.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {}));
    return p;
  }
  await send('Browser.getVersion');
  return browser;
}
