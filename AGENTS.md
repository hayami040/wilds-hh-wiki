# 荒野狩猎笛百科 - 零依赖静态资料站

Node.js (>=18.17 / >=20.1, ESM + CJS 同构核心) + 原生 HTML/CSS/JS + 自研 CDP 无头浏览器检查套件

<directory>
src/ - 同构核心逻辑、浏览器交互、分模块 CSS 与字体子集（2 个子目录：css、fonts）
data/ - 唯一事实来源 JSON（旋律、狩猎笛、音色、招式、响玉、别名、拼音、页面元数据）
content/ - 长文静态 HTML 正文（凌越公测改动）
checks/ - 无依赖内容核对、多宽度布局检测与端到端交互测试
scripts/ - 本地预览服务器、macOS 拼音/截图工具与字体子集化脚本
docs/ - README 展示截图
.github/ - GitHub Pages 自动构建与发布流水线
</directory>

<config>
package.json - Node 版本约束与 build/dev/check 命令入口
build.mjs - 数据完整性校验、资源哈希与 dist/ 静态站生成
.gitignore - 排除 dist/ 与本机私有参考/草稿目录
LICENSE - 代码 MIT 许可证
LICENSE-CONTENT.md - 文本（CC BY 4.0）、字体（OFL）与游戏数据版权边界
</config>

[PROTOCOL]: 变更时更新此文档，然后核对各模块 AGENTS.md
