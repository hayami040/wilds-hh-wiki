/**
 * [INPUT]: 依赖 data/ 下全部 JSON（melodies、horns、combos、moves、pages、alias）
 * [OUTPUT]: 生成 data/pinyin.json（搜索用汉字拼音映射表）
 * [POS]: scripts/ 拼音生成脚本，仅限 macOS（JXA）；新增可搜汉字时运行
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */
// 生成 data/pinyin.json：名字里每个汉字的拼音，搜索用。加了新名字以后重跑一次（只在 Mac 上能跑，用系统自带的转写）：
// osascript -l JavaScript scripts/pinyin.js "$PWD"
ObjC.import('Foundation');
function run(argv) {
  const root = argv[0], read = f => JSON.parse(ObjC.unwrap($.NSString.stringWithContentsOfFileEncodingError(root + '/data/' + f, 4, null)));
  const S = new Set(), add = t => { for (const c of String(t || '')) if (/[\u4e00-\u9fff]/.test(c)) S.add(c); };
  for (const m of read('melodies.json')) { add(m.name); m.alias.concat(m.old).forEach(add); m.lv.forEach(l => add(l.name)); }
  for (const h of read('horns.json')) { add(h.zh); add(h.mon); (h.old || []).forEach(add); h.sk.forEach(s => add(s[0])); }
  for (const c of read('combos.json')) { add(c.c); (c.series || []).forEach(add); }
  const mv = read('moves.json'); mv.groups.forEach(g => { add(g.name); g.rows.forEach(r => add(r.name)); });
  for (const list of Object.values(read('alias.json'))) list.forEach(add);
  for (const p of read('pages.json')) { add(p.name); (p.alias || []).forEach(add); (p.has || []).forEach(add); }
  add('毕业笛巨戟机械笛');
  // 多音字：第一个是名字里的读法，后面是玩家可能会打的
  const FIX = { 长: ['chang'], 率: ['lv', 'lu'], 绿: ['lv', 'lu'], 女: ['nv', 'nu'], 辟: ['pi', 'bi'], 参: ['shen', 'can'], 宿: ['xiu', 'su'], 弹: ['dan', 'tan'], 重: ['chong', 'zhong'], 调: ['diao', 'tiao'], 曲: ['qu'], 色: ['se'], 角: ['jiao'], 血: ['xue'], 解: ['jie'], 号: ['hao'], 骑: ['qi'], 泡: ['pao'], 度: ['du'], 强: ['qiang'], 应: ['ying'], 相: ['xiang'], 晕: ['yun'], 行: ['xing'], 分: ['fen'], 地: ['di'], 上: ['shang'], 叠: ['die'], 般: ['ban'], 轲: ['ke'], 迦: ['jia'], 戍: ['shu'], 琉: ['liu'], 璃: ['li'], 看: ['kan'], 术: ['shu'], 乐: ['yue', 'le'] };
  const out = {};
  for (const c of [...S].sort()) out[c] = FIX[c] || [ObjC.unwrap($.NSString.stringWithString(c).stringByApplyingTransformReverse('Any-Latin; Latin-ASCII; Lower', false)).trim()];
  $.NSString.stringWithString(JSON.stringify(out).replace(/\],/g, '],\n') + '\n').writeToFileAtomicallyEncodingError(root + '/data/pinyin.json', true, 4, null);
  return Object.keys(out).length + ' 个字；' + Object.entries(out).filter(([, v]) => !/^[a-z]+$/.test(v[0])).map(x => x[0]).join('') + ' ← 没转出来的';
}
