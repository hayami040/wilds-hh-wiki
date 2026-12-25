# 荒野狩猎笛百科

A Chinese reference for the Hunting Horn in *Monster Hunter Wilds*. Type a melody name and its full effect shows up right away. Unofficial fan project.

『モンスターハンターワイルズ』の狩猟笛を調べる、中国語の非公式ファンサイトです。旋律名を入れると、効果がその場で出ます。

网站：<https://hayami040.github.io/wilds-hh-wiki/>

![首页](docs/home.webp)

打“攻击”，“攻击力提升”的效果、持续时间、谱子和会吹它的狩猎笛马上全部列出来。俗称（耳栓）、怪物名（泡狐龙）、音色（紫红蓝）、拼音（tjbh）都能搜。

![搜“攻击”](docs/search.webp)

另外四页是 47 首旋律、31 把狩猎笛、37 招，和凌越公测的改动；在哪一页都能就地搜，不用回首页。

## 在自己电脑上打开

要先装 [Node](https://nodejs.org/) 18.17 以上（19 和 20.0 不行）。不用装别的依赖。

```sh
npm run dev      # 生成网页，再开一个只有这台电脑能看的预览，打开它打印的网址就行
npm run check    # 跑全部检查，约 20 秒；要用到 Chrome、Edge 或 Chromium
npm run build    # 只生成网页，放在 dist/，双击 dist/index.html 也能看
```

没有这几个浏览器时，可以只核对内容：`npm run build && node checks/text.mjs`。

## 数据错了怎么改

| 哪里错了 | 改哪个文件 |
|---|---|
| 旋律的效果、持续时间、谱子 | `data/melodies.json` |
| 旋律的说明文字 | `data/notes.json` |
| 狩猎笛的数值、技能、响玉、响周波 | `data/horns.json` |
| 招式的按键、动作值、说明 | `data/moves.json` |
| 响玉的效果 | `data/bubbles.json` |
| 哪组音色有哪些系列的笛 | `data/combos.json` |
| 某个俗称搜不到 | 旋律改 `data/melodies.json` 里的 `alias`，招式改 `data/alias.json` |
| 凌越公测那一页 | `content/ascendance.html` |

改完跑 `npm run check`。数据对不上时它会停下来，写明是哪一条。

- 出现以前没有的汉字，会提醒重做拼音：`osascript -l JavaScript scripts/pinyin.js "$PWD"`，**只能在 Mac 上跑**。没有 Mac 的话，在 `data/pinyin.json` 里照样子手动加一行。
- 提醒“粗宋体里没有”某个字，不影响使用，那个字会用系统自带的宋体。想补上，照 `scripts/title-font.py` 开头写的做。
- `scripts/snap.swift` 用 Safari 的引擎截图，**只能在 Mac 上跑**，平时用不到。

不会改文件也没关系，在 Issues 里写明哪一条错了、正确的是什么、从哪里看到的。

## 文件怎么放

- `data/` 全部游戏数据，网页上的数字只从这里来
- `src/` 网页的样式和搜索，`build.mjs` 把数据和它们合成网页
- `checks/` 检查：内容和数据对不对得上、各种宽度下有没有挤出去、真的打字和点击一遍
- `.github/workflows/pages.yml` `main` 分支一更新，GitHub 自动重新生成并发布

## 数据来源和致谢

- 日文 [MHWilds 狩猟笛wiki](https://www.wicurio.com/wildskaripi/index.php?FrontPage)：旋律、谱子、狩猎笛和招式的数值，经站长许可转载，同步到 2026-12-25。每一页的页脚写着对应的原页。说明文字是自己写的，不是翻译。
- [Kiranico](https://mhwilds.kiranico.com/zh/data/weapons)：核对狩猎笛的数值和技能名。
- B 站视频《怪物猎人：荒野 | 全狩猎笛旋律一览（TU4版本）》（[BV1obqnByEkp](https://www.bilibili.com/video/BV1obqnByEkp)）：核对每把笛的谱子、响玉和响周波。
- B 站视频 [BV1Yp9EYEE8g](https://www.bilibili.com/video/BV1Yp9EYEE8g)：核对旋律的官方中文名。
- 大字用的是 [思源宋体](https://github.com/google/fonts/tree/main/ofl/notoserifsc)（Noto Serif SC），许可证在 `src/fonts/OFL.txt`。

## 声明

这是玩家自己做的，和 CAPCOM 没有关系，也没有得到它的认可。《怪物猎人》的名称、游戏数据和图像的权利归 CAPCOM。权利人要求撤下时会照办。

## 许可证

代码是 [MIT](LICENSE)，随便用。自己写的说明文字是 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)，署名就能用。游戏数据不归这个项目授权。哪个文件算哪种，写在 [LICENSE-CONTENT.md](LICENSE-CONTENT.md)。
