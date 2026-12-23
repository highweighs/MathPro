# MathPro 2.0 · 数学分析学习伴侣

MathPro 是一个面向大学数学分析学习者的本地学习工作台。它把「知识树 → 智能体讲解 → 随堂测试 → 逐题解析 → 学情日历」放在同一个三栏界面里，默认离线可用。

本版本为 2026-11-19 从零重建的 2.0.0，使用原生 HTML/CSS/JavaScript，无前端框架、无 CDN、无构建步骤。

## 快速开始

- 静态版：直接双击 `index.html`；需要完整本地能力时执行 `python -m http.server 8765`，访问 `http://127.0.0.1:8765/`。
- 桌面版：执行 `install.ps1` 或双击 `一键安装.cmd` 完成依赖安装，然后执行 `npm run desktop`。
- Windows 便携版与安装包：见「打包与交付」。
- 完整环境依赖、复现验证与故障排查：见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 学习流程

1. 左侧按「章 → 节 → 知识点」选择，点击最低级知识点自动开课。
2. 课程固定按四轮推进：**概念 → 性质 → 进阶定理 → 总结与作业**。
3. 每轮讲解包含定义、公式、例题与易错点；右侧自动生成 3 道选择题。
4. 提交后逐题给出涉及知识点、关键公式、正确答案、解题步骤与可能错因。
5. 若本轮错题率超过 50%，或请求提示达到 3 次，安排 2 道题重做；追加轮结束无论结果如何都进入下一阶段。
6. 最后一轮结束后给出总结与 2 道课后思考题，可单独请求提示或解析；完成时自动写入学情日历。
7. 等待推进阶段输入文字会作为「继续」信号；答题期间也可以在对话区提问。

## 外观

- 背景主题统一为 6 套完整配色：**石墨黑、深海蓝、暖夜棕、纸白、雾灰、樱木**。选择一套即同时决定背景、面板、文字与强调色，不再分开设置「深浅」与「主题色」。
- 字号 3 档；可上传背景图并调节模糊与遮罩强度。
- 背景主题切换使用柔和的颜色渐变过渡（0.55s），视图切换为淡入；主面板圆角 26px、卡片 24px。
- 学习界面左下角、启动页与空态使用透明背景 Logo；桌面图标使用黑色背景。

## 窗口与自适应

- 默认窗口 1360 × 860（约 1.58:1），最小 1040 × 680。
- 桌面版按当前显示器工作区的 86% 宽、88% 高计算初始尺寸，限制在设计尺寸内并居中；小屏会自动收紧最小尺寸，避免窗口超出屏幕。
- 显示器分辨率或工作区变化时，窗口会自动收缩到可见区域；窗口被拖到屏幕边缘时保留可抓取区域。
- 布局断点：宽度大于 1180px 保持三栏；1180px 及以下收为单栏并显示左右抽屉；900px 及以下学情与设置改单列；700px 及以下进一步压缩间距；430px 适配窄屏；高度不足 760px 时收紧顶栏与留白；超宽屏限制学习区最大宽度，避免三栏被过度拉伸。

## 多智能体

- **教学内容智能体**：在本地讲解基础上补充更直观的解释，并接收学情分析结果，优先补充薄弱点。
- **出题智能体**：按概念、性质、进阶三个阶段独立生成题目；每阶段 3 题，单阶段失败只回退该阶段。
- **评审与讲解智能体**：针对错题补充错因分析，并结合薄弱点给出更聚焦的讲解。
- **学情分析智能体**：根据答题、提示与提问事件分析薄弱点，写入本地学习画像，并反馈给上述三个智能体。
- 四个角色独立调用、不共享对话历史；智能体能力未启用或调用失败时，讲解、出题、判分、解析与学情分析全部由本地引擎完成。
- 为保证判分可靠，选择题的结构与标准答案由本地题库固定；生成题目必须通过本地校验后才能进入答题区。

## 数据与隐私

- 设置：`localStorage['mathpro.settings']`。
- 会话：按知识点保存到 `localStorage['mathpro.session.<id>']`，索引在 `localStorage['mathpro.sessions']`。切换知识点或刷新页面后可恢复上次进度、题目与已选答案。
- 学情：按天保存到 `localStorage['mathpro.days']`；学习画像保存在 `localStorage['mathpro.profile']`，记录薄弱点与答题/提示/提问事件。
- 题目历史：`localStorage['mathpro.questionHistory']`，用于 30 天内题目去重。
- 背景图：优先存入 IndexedDB（`mathpro-db/media`），不可用时回退为 localStorage 内联图片。
- 导出功能只生成学习数据 JSON；「清空学习记录」删除会话、学情与画像；「恢复出厂设置」还会清除主题、背景与本地设置，并重播启动页。
- 所有数据均保存在本机，不依赖云端账号。

## 验证

```bash
npm test                 # 单元自测 + 静态工程检查
npm run test:browser     # 真实浏览器端到端（需先启动本地服务与 Edge 调试端口）
node tools/exe-test.js   # 桌面 EXE 验收（需先启动便携版并开启调试端口）
```

当前基线：

- 单元自测：19 项通过，0 失败；
- 静态工程检查：18 项通过，0 失败（3 条既有目录/提示警告）；
- 浏览器端到端：18 项全部通过。

完整的启动参数、端口约定、验证步骤与故障排查见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 打包与交付

```bash
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
set ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
npm run desktop:dist
npm run zip
```

四件交付物：

| 文件 | 说明 |
| --- | --- |
| `MathPro-2.0.0.exe` | Windows 便携版 |
| `MathPro-Setup-2.0.0.exe` | Windows NSIS 安装包 |
| `MathPro-2.0.0-本体.zip` | 未打包的桌面工程压缩包 |
| `MathPro-2.0.0.zip` | 源码压缩包，根目录只含 `mathpro/` |

安装包与 ZIP 平铺在工作目录根下，安装包不放进源码 ZIP。构建与哈希校验步骤见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 架构

| 层 | 模块 | 职责 |
| --- | --- | --- |
| 数据层 | `js/tree-data.js`、`js/banks.js`、`js/notes-ch1.js` ~ `notes-ch4.js` | 知识树、题库与 85 条逐点精讲 |
| 内容层 | `js/knowledge.js` | 知识族讲解、课程组装、题目组装与选项打乱 |
| 逻辑层 | `js/tutor.js`、`js/profile.js`、`js/question-history.js` | 教学状态机、判卷、学情画像与题目去重 |
| 智能体层 | `js/api.js`、`js/agent.js` | 智能体请求封装、四角色编排、课程与出题生成、本地回退 |
| 界面层 | `js/app.js`、`css/app.css`、`index.html` | 三栏界面、学情、设置与交互控制 |
| 桌面层 | `desktop/main.cjs`、`desktop/preload.cjs` | Electron 窗口、隔离与只读运行环境信息 |
| 测试层 | `tools/selftest.js`、`tools/check.py`、`tools/cdp.js`、`tools/browser-test.js`、`tools/exe-test.js` | 单元、静态、浏览器与桌面验收；CDP 客户端统一复用 |

## 已知限制

- 未启用智能体能力时全部使用本地引擎，讲解、出题、判分与解析均可离线完成。
- 安装包未签名；首次运行可能出现 SmartScreen 提示。
- `file://` 下的 IndexedDB 背景与导出能力已在 Edge/Electron 验证，其他浏览器可能存在差异。
- 题库按 12 个知识族组织，同一族内不同知识点会共享部分题型；题库保持本地可判分，不依赖生成答案。
- 题目历史按 30 天窗口过滤；若某阶段历史相似题过多，会优先使用本阶段题库补足 3 题，避免题量不足。

## 目录

```text
index.html            三栏学习 / 学情 / 设置
css/app.css           背景主题、布局与组件样式
js/tree-data.js       知识分级生成的 4 章 / 20 节 / 85 点
js/knowledge.js       知识族教学内容、课程组装与题目组装
js/banks.js           本地题库与课后作业
js/notes-ch1.js ~ notes-ch4.js   85 个知识点的逐点精讲
js/question-history.js            30 天题目历史与相似度过滤
js/mathfmt.js         KaTeX 与 Markdown 渲染
js/storage.js         设置、会话、学情、画像与背景存储
js/profile.js         学情画像与薄弱点反馈
js/api.js             智能体请求封装与本地回退
js/agent.js           四智能体编排、课程生成与出题
js/tutor.js           教学状态机、判卷、解析与追加练习
js/app.js             界面控制器
desktop/              Electron 主进程、preload 与图标
tools/                自测、静态检查、CDP 客户端、浏览器与桌面验收、ZIP
vendor/katex/         本地化 KaTeX 0.16.22
DEPLOYMENT.md         部署、运行与复现验证指南
```