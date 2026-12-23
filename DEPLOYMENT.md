# MathPro 部署、运行与复现验证指南

本文档给出从零安装、运行、验证和打包 MathPro 2.0.0 的完整步骤。所有命令均在 `mathpro/` 目录执行。

## 1. 环境依赖

| 依赖 | 最低要求 | 实测版本 | 用途 |
| --- | --- | --- | --- |
| Windows | Windows 10 / 11 x64 | Windows 11 | 桌面版、便携版与安装包 |
| Edge / Chrome | 较新版本 | Edge Headless | 静态运行与浏览器端到端 |
| Node.js | 20 | 22.23.2 | 单元测试、桌面运行与打包 |
| npm | 10 | 10.9.8 | 安装 Electron 与构建工具 |
| Python | 3.10 | 3.13.7 | 静态检查、浏览器辅助与 ZIP 打包 |
| Electron | 45.x | 45.4.1 | 桌面运行环境 |
| electron-builder | 26.x | 26.18.0 | 便携版与安装包构建 |

说明：

- 静态版不需要 Node.js；桌面版与打包才需要。
- KaTeX 已完整本地化在 `vendor/katex/`，运行时不依赖 CDN。
- 首次安装桌面依赖需要网络，安装脚本会使用国内镜像。

## 2. 一键安装

```bat
cd /d <项目目录>\mathpro
一键安装.cmd
```

脚本会检查 Node.js 版本、核心工程文件、清除 `ELECTRON_RUN_AS_NODE`、配置镜像并执行 `npm install`。

只检查环境、不下载依赖：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -CheckOnly
```

手动安装：

```powershell
cd <项目目录>\mathpro
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm install --no-audit --no-fund
```

安装成功的标志是存在 `node_modules/electron/dist/electron.exe`。

## 3. 运行方式

### 3.1 静态版：直接打开

双击 `index.html`，等待启动页结束，在左侧选择知识点。

### 3.2 静态版：本地 HTTP 服务

```powershell
cd <项目目录>\mathpro
python -m http.server 8765 --bind 127.0.0.1
```

浏览器访问 `http://127.0.0.1:8765/`。浏览器端到端验收固定使用该地址与 8765 端口。

### 3.3 桌面版

```powershell
cd <项目目录>\mathpro
npm run desktop
```

桌面版由 Electron 加载本地页面。若窗口未出现，先确认当前终端没有 `ELECTRON_RUN_AS_NODE=1`：

```powershell
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
npm run desktop
```

### 3.4 窗口自适应

- 默认窗口 1360 × 860，最小 1040 × 680；
- 初始尺寸按主显示器工作区的 86% 宽、88% 高计算，并限制在默认尺寸内、居中显示；
- 小屏会收紧最小尺寸；显示器工作区变化时，窗口自动收缩到可见区域；
- 布局断点：宽度大于 1180px 保持三栏，1180px 及以下收为单栏并显示抽屉，900px 及以下改单列，700px 及以下压缩间距，430px 适配窄屏；高度不足 760px 收紧顶栏；超宽屏限制学习区最大宽度。

## 4. 复现验证

### 4.1 单元自测

```powershell
cd <项目目录>\mathpro
node tools/selftest.js
```

覆盖知识树规模、三阶段讲解、题库字段与答案索引、选项打乱、题目去重、完整教学流程、错题重做、学情画像、存储、公式渲染与出题三阶段拆分。

基线：**19 项通过，0 失败**。

### 4.2 静态工程检查

```powershell
cd <项目目录>\mathpro
python tools/check.py
```

覆盖必需文件、全部 JavaScript 语法、CSS 括号、HTML 标签与 id 唯一性、脚本加载顺序、本地资源引用、KaTeX 字体、四智能体定义、教学状态机、敏感信息扫描与临时产物检查。

基线：**18 项通过，0 失败，3 条既有警告**（`node_modules`、`desktop/release`、出题描述确认）。

### 4.3 浏览器端到端

终端 A，启动静态服务：

```powershell
cd <项目目录>\mathpro
python -m http.server 8765 --bind 127.0.0.1
```

终端 B，启动无头 Edge：

```powershell
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" `
  --headless --disable-gpu --no-first-run --no-default-browser-check `
  --remote-debugging-port=9222 `
  --user-data-dir="$env:TEMP\mathpro-e2e" `
  --window-size=1440,900 `
  "http://127.0.0.1:8765/"
```

终端 C，运行验收：

```powershell
cd <项目目录>\mathpro
npm run test:browser
```

基线：**18 项全部通过**。覆盖启动页、知识树、公式、开课、判卷、追加练习、总结作业、学情、刷新恢复、主题、字号、背景图、430px 窄屏与恢复出厂。

验收结束后清理测试浏览器与截图：

```powershell
Get-CimInstance Win32_Process |
  Where-Object { $_.CommandLine -like "*mathpro-e2e*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Remove-Item -Recurse -Force "$env:TEMP\mathpro-e2e" -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force .\.tmp-shots -ErrorAction SilentlyContinue
```

### 4.4 桌面 EXE 验收

终端 A，启动便携版并开启调试端口：

```powershell
cd <项目目录>
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
.\MathPro-2.0.0.exe --remote-debugging-port=9333
```

终端 B，运行验收：

```powershell
cd <项目目录>\mathpro
node tools/exe-test.js
```

基线：**4 项全部通过**（本地页面与 preload、窗口尺寸自适应、默认本地引擎、开课/公式/答题/判卷）。

验收结束后：

```powershell
taskkill /IM MathPro.exe /F
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
```

## 5. 构建四件交付物

```powershell
cd <项目目录>\mathpro
Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run desktop:dist
npm run zip
```

产物：

| 文件 | 来源 | 说明 |
| --- | --- | --- |
| `desktop/release/MathPro-2.0.0.exe` | electron-builder portable | 便携版 |
| `desktop/release/MathPro-Setup-2.0.0.exe` | electron-builder nsis | 安装包 |
| `desktop/release/win-unpacked/` | electron-builder | 未打包桌面工程 |
| `../MathPro-2.0.0.zip` | `tools/make_zip.py` | 源码包，根目录只含 `mathpro/` |

将便携版与安装包复制到工作目录根：

```powershell
Copy-Item .\desktop\release\MathPro-2.0.0.exe ..\ -Force
Copy-Item .\desktop\release\MathPro-Setup-2.0.0.exe ..\ -Force
```

生成应用本体 ZIP：

```powershell
python -c "import os,zipfile;base='desktop/release/win-unpacked';out='../MathPro-2.0.0-本体.zip';z=zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6);[z.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),base)) for r,d,fs in os.walk(base) for f in fs];z.close()"
```

校验一致性：

```powershell
Get-FileHash ..\MathPro-2.0.0.exe -Algorithm SHA256
Get-FileHash .\desktop\release\MathPro-2.0.0.exe -Algorithm SHA256
Get-FileHash ..\MathPro-Setup-2.0.0.exe -Algorithm SHA256
Get-FileHash .\desktop\release\MathPro-Setup-2.0.0.exe -Algorithm SHA256
```

两组哈希必须一致。源码 ZIP 的审计：

```powershell
python -c "import zipfile;z=zipfile.ZipFile('../MathPro-2.0.0.zip');print(len(z.namelist()));print([n for n in z.namelist() if 'node_modules' in n or 'desktop/release' in n or '.tmp' in n])"
```

输出应无 `node_modules`、`desktop/release` 与临时目录。

## 6. 数据目录与重置

- 设置、会话、学情、画像与题目历史：本地存储；
- 背景图：IndexedDB `mathpro-db/media`，失败时回退内联图片；
- 桌面版用户数据目录：`%APPDATA%\MathPro`；
- 设置页「清空学习记录」：删除会话、学情与画像；
- 设置页「恢复出厂设置」：清除主题、背景、本地设置与学习数据，并重播启动页。

清除桌面版全部用户数据：

```powershell
taskkill /IM MathPro.exe /F
Remove-Item -Recurse -Force "$env:APPDATA\MathPro" -ErrorAction SilentlyContinue
```

## 7. 故障排查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| 双击桌面版无窗口 | 终端存在 `ELECTRON_RUN_AS_NODE=1` | 清除该环境变量后重新启动 |
| `npm install` 下载 Electron 失败 | 默认源不可用 | 设置两个国内镜像后重试 |
| 浏览器验收提示找不到页面 | 静态服务或 Edge 调试端口未启动 | 确认 8765 与 9222 均已监听 |
| 浏览器验收提示等待超时 | 页面脚本异常或端口被占用 | 查看控制台异常，确认端口无冲突后重跑 |
| `.tmp-edge*` 删除失败 | 孤儿 Edge 子进程仍占用目录 | 按命令行匹配测试目录并结束进程树后再删除 |
| 概念阶段不足 3 题 | 30 天历史过滤掉同族相似题 | 已由当前阶段题库补足；若题库耗尽则使用本地回退 |
| 便携版打开后数据为空 | 首次运行或用户数据已清理 | 属正常状态，软件会重新建立本地数据 |

## 8. 验证基线

| 项目 | 基线 |
| --- | --- |
| 单元自测 | 19 项通过，0 失败 |
| 静态工程检查 | 18 项通过，0 失败，3 条既有警告 |
| 浏览器端到端 | 18 项全部通过 |
| 桌面 EXE | 4 项全部通过 |
| 交付一致性 | 根目录与构建目录的 EXE SHA-256 一致 |

以上结果来自 2026-11-20 的实际执行。改动运行时代码后，请按第 4 节重新验证，并按第 5 节重新构建四件交付物。