# 重切大字用的字体：从思源宋体（Noto Serif SC，开源，许可在 src/fonts/OFL.txt）最粗的一档里，只留名字里用到的字。
# 平时不用跑。数据里出现新名字、构建提醒“粗宋体里没有”时才要重切：
#   pip install fonttools brotli
#   python3 scripts/title-font.py 下载好的NotoSerifSC[wght].ttf
# 字体在 https://github.com/google/fonts/tree/main/ofl/notoserifsc 。生成 src/fonts/title.woff2，和里面有哪些字的清单 title.txt
import json
import sys
from pathlib import Path

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parent.parent
read = lambda name: json.loads((root / 'data' / f'{name}.json').read_text('utf-8'))

words = ['荒野狩猎笛百科', '旋律、笛名、招式', '凌越的狩猎笛改动', '没有这一页', '首把招公测改动']
for m in read('melodies'):
    words += [m['name'], *m['alias'], *m['old'], *[lv['name'] for lv in m['lv']]]
for h in read('horns'):
    words += [h['zh'], h['mon'], *h.get('old', []), *[s[0] for s in h['sk']]]
moves = read('moves')
for g in moves['groups']:
    words += [g['name'], *[r['name'] for r in g['rows']]]
for c in read('combos'):
    words += [c['c'], *(c.get('series') or [])]
for p in read('pages'):
    words += [p['name'], *p.get('alias', [])]
words += sum(read('alias').values(), [])
chars = {c for c in ''.join(words) if not c.isspace()} | {chr(c) for c in range(0x20, 0x7F)} | set('【】（）＆·、，。“”？！＋×→\u202f')

font = instantiateVariableFont(TTFont(sys.argv[1]), {'wght': 900})
opt = Options()
opt.flavor, opt.hinting, opt.desubroutinize, opt.name_IDs = 'woff2', False, True, ['*']
opt.layout_features = ['kern', 'halt', 'palt', 'chws', 'ccmp', 'locl', 'mark']
cut = Subsetter(opt)
cut.populate(unicodes=[ord(c) for c in chars])
cut.subset(font)
# 原来自带的行高是 1.44 倍，Safari 的输入框会因此把字往下推、切掉底边。收到 1.2 倍，汉字仍在正中
up, down = 980, 220
font['hhea'].ascent, font['hhea'].descent, font['hhea'].lineGap = up, -down, 0
o = font['OS/2']
o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap, o.usWinAscent, o.usWinDescent = up, -down, 0, up, down
font.flavor = 'woff2'
out = root / 'src' / 'fonts'
font.save(out / 'title.woff2')
have = font.getBestCmap()
(out / 'title.txt').write_text(''.join(sorted(c for c in chars if ord(c) in have)) + '\n', 'utf-8')
print(f'{len(have)} 个字，{(out / "title.woff2").stat().st_size // 1024} KB；原字体里没有的：{"".join(sorted(c for c in chars if ord(c) not in have)) or "无"}')
