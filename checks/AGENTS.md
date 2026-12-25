# checks/
> L2 | Parent: ../AGENTS.md

成员清单
- all.mjs: 总检查入口，串联构建、本地预览与 text/widths/flow 三项并发执行
- chrome.mjs: 零依赖 CDP 管道浏览器控制器，支持多实例隔离与临时目录清理
- lib.mjs: 检查共享工具，封装地址解析、选择器辅助、键鼠/输入法模拟与并发浏览器池
- text.mjs: 无浏览器静态核对，校验数据覆盖、链接有效性、旧称禁忌、404 base 与检索排序
- widths.mjs: 24 种页面状态 × 15 种视口宽度的溢出与单元格越界检测
- flow.mjs: 真实无头 Chrome 端到端交互测试，覆盖搜索、输入法、浮层、谱子墙、表格与手机端

[PROTOCOL]: 变更时更新此文档，然后检查 ../AGENTS.md
