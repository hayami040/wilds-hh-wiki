/**
 * [INPUT]: 依赖 build.mjs、scripts/serve.mjs 与 checks/{text,widths,flow}.mjs
 * [OUTPUT]: 执行完整构建与三项并发检查并输出汇总退出码
 * [POS]: checks/ 总入口，由 npm run check 调用
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
// 一条命令跑完全部检查：npm run check。先生成 dist/，再自己开一个预览，三项同时跑，最后汇总；有一项不过，退出码就不是 0
// 想看放在子路径下会不会出错：BASE=/wilds-hh-wiki/ npm run check。想看操作的每一条：npm run check -- -v
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from '../scripts/serve.mjs';
const t0 = Date.now(), kids = new Set();
process.on('exit', () => { for (const c of kids) c.kill(); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
// 跑一个脚本，把它打印的话收齐，返回过没过
const run = (file, env, ...args) => new Promise(done => {
  let out = ''; const c = spawn(process.execPath, [fileURLToPath(new URL(file, import.meta.url)), ...args], { env: { ...process.env, ...env } }); kids.add(c);
  for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', d => { out += d; });
  c.on('close', code => { kids.delete(c); done({ ok: code === 0, out: out.trim() }); });
});
const built = await run('../build.mjs'); if (!built.ok) { console.error(built.out + '\n没生成出来，后面的检查没有跑'); process.exit(1); }
const site = await serve(0, process.env.BASE), no = [];
try {
  await Promise.all([['内容', 'text.mjs'], ['宽度', 'widths.mjs'], ['操作', 'flow.mjs']].map(async ([name, file]) => { const r = await run(file, { BASE: site.url }, ...process.argv.slice(2)); console.log(r.out); if (!r.ok) no.push(name); }));
} finally {
  site.close();
}
console.log(`${no.length ? '没过：' + no.join('、') : '全部通过'}，一共 ${((Date.now() - t0) / 1000).toFixed(1)} 秒`); process.exitCode = no.length ? 1 : 0;
