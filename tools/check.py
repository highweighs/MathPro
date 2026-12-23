#!/usr/bin/env python3
"""MathPro 静态工程检查：文件、语法、HTML 结构、资源、KaTeX 与安全约束。"""
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OK = []
WARN = []
ERR = []

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


def ok(msg):
    OK.append(msg)
    print("PASS  " + msg)


def warn(msg):
    WARN.append(msg)
    print("WARN  " + msg)


def fail(msg):
    ERR.append(msg)
    print("FAIL  " + msg)


class Checker(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.stack = []
        self.errors = []
        self.ids = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for key in ("src", "href"):
            if attrs.get(key):
                self.links.append(attrs[key])
        if tag not in VOID:
            self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for key in ("src", "href"):
            if attrs.get(key):
                self.links.append(attrs[key])

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if tag not in self.stack:
            self.errors.append("未匹配的结束标签 </%s>" % tag)
            return
        while self.stack:
            top = self.stack.pop()
            if top == tag:
                break
            self.errors.append("</%s> 之前有未闭合标签 <%s>" % (tag, top))


def check_files():
    required = [
        "index.html", "css/app.css",
"js/tree-data.js", "js/banks.js", "js/notes-ch1.js", "js/notes-ch2.js", "js/notes-ch3.js", "js/notes-ch4.js", "js/knowledge.js", "js/mathfmt.js",
        "js/storage.js", "js/profile.js", "js/question-history.js", "js/api.js", "js/agent.js", "js/tutor.js", "js/app.js",
        "assets/logo-full.png", "assets/logo-mark.png",
        "vendor/katex/katex.min.js", "vendor/katex/katex.min.css", "vendor/katex/fonts",
        "desktop/main.cjs", "desktop/preload.cjs", "desktop/icon-black.ico",
        "tools/selftest.js", "README.md", "package.json",
    ]
    missing = [name for name in required if not (ROOT / name).exists()]
    if missing:
        fail("缺少必需文件：" + "、".join(missing))
    else:
        ok("%d 个必需文件存在" % len(required))


def check_js():
    files = sorted((ROOT / "js").glob("*.js")) + sorted((ROOT / "desktop").glob("*.cjs")) + sorted((ROOT / "tools").glob("*.js"))
    failed = []
    for file in files:
        result = subprocess.run(["node", "--check", str(file)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if result.returncode:
            failed.append(file.name + "：" + (result.stderr or "").strip().splitlines()[-1])
    if failed:
        fail("JavaScript 语法错误：" + "；".join(failed))
    else:
        ok("%d 个 JavaScript 文件通过 node --check" % len(files))


def check_css():
    text = (ROOT / "css/app.css").read_text(encoding="utf-8")
    if text.count("{") != text.count("}"):
        fail("CSS 花括号不平衡：%d 个 {，%d 个 }" % (text.count("{"), text.count("}")))
    else:
        ok("CSS 花括号平衡（%d 组）" % text.count("{"))
    if "--fs" not in text:
        fail("CSS 未定义字号缩放变量 --fs")
    else:
        ok("CSS 支持字号缩放 --fs")


def check_html():
    text = (ROOT / "index.html").read_text(encoding="utf-8")
    parser = Checker()
    parser.feed(text)
    if parser.errors or parser.stack:
        fail("HTML 标签配对错误：" + ("；".join(parser.errors) or ("未闭合：" + "、".join(parser.stack))))
    else:
        ok("HTML 主要标签全部配对")

    duplicated = sorted({x for x in parser.ids if parser.ids.count(x) > 1})
    if duplicated:
        fail("HTML 存在重复 id：" + "、".join(duplicated))
    else:
        ok("HTML 的 %d 个 id 均唯一" % len(parser.ids))

    checks = {
        'lang="zh-CN"': "HTML 声明中文界面",
        'data-theme="dark"': "默认深色主题",
        'href="assets/logo-mark.png"': "favicon 使用品牌徽标",
        'src="assets/logo-full.png"': "启动页与左下角使用横版品牌 Logo",
        'class="brand-plate"': "学习界面左下角展示品牌 Logo",
        'id="splash"': "启动遮罩存在",
        'id="treeBody"': "知识树容器存在",
        'id="messages"': "对话消息区存在",
        'id="quizBody"': "答题区存在",
        'id="calendarGrid"': "学情日历存在",
        'data-view-panel="settings"': "设置视图存在",
        'data-nav="progress"': "学情导航存在",
    }
    missing = [label for token, label in checks.items() if token not in text]
    if missing:
        fail("HTML 缺少结构：" + "、".join(missing))
    else:
        ok("HTML 核心结构齐全")

    order = ["js/tree-data.js", "js/banks.js", "js/notes-ch1.js", "js/notes-ch2.js", "js/notes-ch3.js", "js/notes-ch4.js", "js/knowledge.js", "js/mathfmt.js", "js/storage.js", "js/profile.js", "js/question-history.js",
             "js/api.js", "js/agent.js", "js/tutor.js", "js/app.js"]
    last = -1
    wrong = []
    for item in order:
        idx = text.find('src="' + item + '"')
        if idx < 0:
            wrong.append("缺少 " + item)
        elif idx < last:
            wrong.append(item + " 顺序错误")
        else:
            last = idx
    if wrong:
        fail("脚本加载顺序错误：" + "、".join(wrong))
    else:
        ok("脚本加载顺序符合依赖关系")

    missing_assets = []
    for link in parser.links:
        if not link or link.startswith("#") or link.startswith("data:") or link.startswith("http"):
            continue
        path = link.split("?")[0].split("#")[0]
        if not (ROOT / path).exists():
            missing_assets.append(link)
    if missing_assets:
        fail("HTML 引用的本地资源不存在：" + "、".join(missing_assets))
    else:
        ok("HTML 的本地资源引用均存在")


def check_no_cdn():
    bad_hosts = ["cdn.jsdelivr", "unpkg.com", "cdnjs.cloudflare.com", "fonts.googleapis", "cdn.bootcdn", "staticfile.org"]
    hits = []
    for pattern in ("*.html", "css/*.css", "js/*.js", "desktop/*.cjs", "README.md"):
        for file in ROOT.glob(pattern):
            text = file.read_text(encoding="utf-8", errors="replace")
            for host in bad_hosts:
                if host in text:
                    hits.append(file.name + " -> " + host)
    if hits:
        fail("发现 CDN 依赖：" + "、".join(hits))
    else:
        ok("未发现 CDN 依赖，全部使用本地资源")


def check_katex():
    css = (ROOT / "vendor/katex/katex.min.css").read_text(encoding="utf-8")
    refs = re.findall(r"url\(fonts/([^)]+)\)", css)
    missing = []
    for ref in refs:
        name = ref.strip("'\"")
        if not (ROOT / "vendor/katex/fonts" / name).exists():
            missing.append(name)
    if not refs:
        fail("KaTeX CSS 未找到字体引用")
    elif missing:
        fail("KaTeX 字体缺失：" + "、".join(sorted(set(missing))))
    else:
        ok("KaTeX CSS 的 %d 条字体引用全部存在" % len(refs))


def check_tree():
    tree_file = ROOT / "tools" / "tree.json"
    if not tree_file.exists():
        fail("缺少知识树数据 tools/tree.json")
        return
    tree = json.loads(tree_file.read_text(encoding="utf-8"))
    chapters = len(tree)
    sections = sum(len(c.get("sections", [])) for c in tree)
    points = sum(len(s.get("points", [])) for c in tree for s in c.get("sections", []))
    if (chapters, sections, points) != (4, 20, 85):
        fail("知识树规模异常：%d 章 / %d 节 / %d 点（期望 4/20/85）" % (chapters, sections, points))
    else:
        ok("知识树规模正确：4 章 / 20 节 / 85 个知识点")


def check_agents():
    agent = (ROOT / "js/agent.js").read_text(encoding="utf-8")
    tutor = (ROOT / "js/tutor.js").read_text(encoding="utf-8")
    required = ["教学内容智能体", "评审与讲解智能体", "答疑智能体", "学情分析智能体"]
    missing = [x for x in required if x not in agent]
    if missing:
        fail("多智能体角色缺失：" + "、".join(missing))
    else:
        ok("教学内容 / 出题 / 评审与讲解 / 学情分析四个智能体已定义")
    if "analyzeLearning" not in agent or "recordQuiz" not in (ROOT / "js/profile.js").read_text(encoding="utf-8"):
        fail("学情分析反馈闭环缺失（analyzeLearning / recordQuiz）")
    else:
        ok("学情分析结果会反馈给教学、出题与评审链路")
    stages = ["concept", "basics", "deepen", "summary"]
    missing_stages = [x for x in stages if "'" + x + "'" not in tutor]
    if missing_stages:
        fail("教学状态机阶段缺失：" + "、".join(missing_stages))
    else:
        ok("教学状态机包含概念、性质、进阶定理、总结四阶段")
    if "生成" in agent and "题目" in agent:
        warn("agent.js 中包含出题相关描述，请确认题目结构仍由本地题库固定")


def check_secrets():
    pattern = re.compile(r"sk-[A-Za-z0-9_-]{16,}")
    hits = []
    for pattern_glob in ("*.html", "css/*.css", "js/*.js", "desktop/*.cjs", "tools/*.js", "README.md", "package.json"):
        for file in ROOT.glob(pattern_glob):
            if pattern.search(file.read_text(encoding="utf-8", errors="replace")):
                hits.append(file.name)
    if hits:
        fail("源码中出现疑似明文 API Key：" + "、".join(hits))
    else:
        ok("源码、README 与工具中未发现明文 API Key")



def check_desktop():
    main = (ROOT / "desktop/main.cjs").read_text(encoding="utf-8")
    required = ["loadFile", "contextIsolation: true", "nodeIntegration: false", "preload"]
    missing = [x for x in required if x not in main]
    if missing:
        fail("Electron 主进程配置不完整：" + "、".join(missing))
    else:
        ok("Electron 主进程使用本地页面且开启上下文隔离")


def check_temp():
    temp = [p.name for p in ROOT.iterdir() if p.name.startswith(".tmp")]
    if temp:
        fail("存在临时产物：" + "、".join(temp))
    else:
        ok("未发现 .tmp 临时产物")
    if (ROOT / "node_modules").exists():
        warn("交付包中仍存在临时目录：node_modules（打包前需清理）")
    if (ROOT / "desktop/release").exists():
        warn("交付包中仍存在打包产物：desktop/release")


def main():
    print("MathPro 工程检查")
    print("=" * 48)
    check_files()
    check_js()
    check_css()
    check_html()
    check_no_cdn()
    check_katex()
    check_tree()
    check_agents()
    check_secrets()

    check_desktop()
    check_temp()
    print("=" * 48)
    print("结果：%d 项通过，%d 项警告，%d 项失败" % (len(OK), len(WARN), len(ERR)))
    if ERR:
        sys.exit(1)


if __name__ == "__main__":
    main()