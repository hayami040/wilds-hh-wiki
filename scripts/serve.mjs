// 本地预览 dist/：node scripts/serve.mjs [端口] [子路径]，再打开它打印的网址。不用装别的东西，按 Ctrl+C 停掉
// 端口不写就是 8792。子路径用来模仿 GitHub Pages：写 /wilds-hh-wiki/，网站就只在这个路径下面，别的地方一律 404
import { createServer } from 'node:http';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const TYPE = { html: 'text/html', css: 'text/css', js: 'text/javascript', txt: 'text/plain', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2' };
const type = f => { const t = TYPE[f.split('.').pop()] || 'application/octet-stream'; return /text|json|svg/.test(t) ? t + '; charset=utf-8' : t; };
// 拿 dist/ 里的一个文件，没有就是 null。先列出 dist/ 里有什么，对得上名字才读：路径里写 .. 的对不上，跑不出去；大小写写错的也对不上，和 GitHub 一样
const read = f => { try { return readdirSync(dist, { recursive: true }).some(x => x.replaceAll('\\', '/') === f) ? readFileSync(join(dist, f)) : null; } catch { return null; } };

// 开预览，返回网址和关掉它的办法。端口写 0 就自己找一个空闲的。只有这台电脑能打开
export const serve = (port, sub = '') => new Promise((done, fail) => {
  const base = `/${sub}/`.replace(/\/+/g, '/');
  const app = createServer((q, r) => {
    const send = (code, kind, body, more) => r.writeHead(code, { 'Content-Type': kind, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-cache', ...more }).end(body);
    let path = q.url.split('?')[0]; try { path = decodeURIComponent(path); } catch { /* 网址里的 % 写坏了，原样去找，找不到就是 404 */ }
    if (path + '/' === base) return send(301, type('txt'), '', { Location: q.url.replace(/(?=\?|$)/, '/') });   // 子路径少写了末尾的 /，补上再来
    if (!path.startsWith(base)) return send(404, type('txt'), `这里没有东西，网站在 ${base} 下面`);
    const f = path.slice(base.length).replace(/(^|\/)$/, '$1index.html'), body = read(f);
    body ? send(200, type(f), body) : send(404, type('html'), read('404.html') || '没有这一页');
  });
  app.once('error', fail).listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${app.address().port}${base}`, close: () => app.close() }));
});

// 直接运行这个文件才走下面；检查脚本只拿上面的 serve 去用
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), num = x => /^\d+$/.test(x), port = +(a.find(num) ?? 8792), sub = a.find(x => !num(x)) ?? process.env.BASE;
  if (!read('index.html')) { console.error('还没有 dist/，先运行 npm run build'); process.exit(1); }
  serve(port, sub).then(s => console.log(`预览开好了：${s.url}（按 Ctrl+C 停掉）`), e => { console.error(e.code === 'EADDRINUSE' ? `端口 ${port} 正被别的程序用着。换一个：npm run dev -- ${port + 1}` : e.message); process.exit(1); });
}
