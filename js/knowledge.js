/* MathPro 知识树与本地教学内容引擎。
   知识树来自知识分级.txt（4 章 / 20 节 / 85 个最低级知识点）；
   教学内容按 12 个知识族组织，保证每个最低级知识点都能独立开课。 */
(function () {
  'use strict';

  const SRC = window.MATH_TREE || [];
  const chapters = [];
  const points = [];
  const pointMap = new Map();
  let seq = 0;

  function familyOf(ci, si) {
    if (ci === 0) return ['foundation', 'seqlimit', 'funclimit', 'infinitesimal', 'continuity'][si] || 'continuity';
    if (ci === 1) {
      if (si <= 1) return 'derivative';
      if (si === 2) return 'differential';
      if (si === 3) return 'mvt';
      return 'taylor';
    }
    if (ci === 2) return si <= 2 ? 'integral' : 'integralApp';
    return 'ode';
  }

  SRC.forEach(function (ch, ci) {
    const chapter = { id: 'ch' + (ci + 1), title: ch.title, sections: [] };
    (ch.sections || []).forEach(function (sec, si) {
      const section = { id: chapter.id + '-s' + (si + 1), title: sec.title, points: [] };
      (sec.points || []).forEach(function (title) {
        seq += 1;
        const point = {
          id: 'p' + seq,
          no: seq,
          title: title,
          chapter: ch.title,
          chapterIndex: ci,
          section: sec.title,
          sectionIndex: si,
          sectionId: section.id,
          family: familyOf(ci, si)
        };
        points.push(point);
        pointMap.set(point.id, point);
        section.points.push(point.id);
      });
      chapter.sections.push(section);
    });
    chapters.push(chapter);
  });

  const list = function (arr) { return arr.map(function (s) { return '- ' + s; }).join('\n'); };
  const examplesBlock = function (arr) {
    return arr.map(function (e, i) { return '**例 ' + (i + 1) + '** ' + e.q + '\n\n> 解：' + e.a; }).join('\n\n');
  };

  /* ---------------------------------------------------------------------
     教学内容模板：definition / formulas / examples / pitfalls / properties
     / theorems / summary。String.raw 保证 LaTeX 反斜杠不做 JS 转义。
     --------------------------------------------------------------------- */
  const T = {
    foundation: {
      definition: function (p) {
        if (/集合及其运算/.test(p.title)) {
          return String.raw`集合是确定的一类对象的全体。本讲讨论集合的基本运算：并集 $A\cup B$、交集 $A\cap B$、差集 $A\setminus B$ 与补集 $A^c$。

判断两个集合相等用**双向包含**：$A=B$ 当且仅当 $A\subseteq B$ 且 $B\subseteq A$。区间端点是否可取，由不等式是否含等号决定。`;
        }
        if (/确界/.test(p.title)) {
          return String.raw`设 $S\subseteq\mathbb{R}$ 非空。若存在 $M$ 使一切 $x\in S$ 满足 $x\le M$，则称 $S$ **有上界**；所有上界中最小的一个称为**上确界** $\sup S$。

上确界不要求属于 $S$。实数集的完备性保证：非空有上界的实数集必有上确界。`;
        }
        if (/线性函数/.test(p.title)) {
          return String.raw`线性函数 $f(x)=kx+b$（$k\ne 0$）是最基本的函数模型。$k$ 决定增减与变化快慢，$b$ 是纵轴截距。

它的图像是一条直线，且满足叠加性质：$f(x_1+x_2)=f(x_1)+f(x_2)-b$；当 $b=0$ 时，$f$ 是线性映射。`;
        }
        return String.raw`本讲围绕「${p.title}」建立集合、映射与函数的基本语言。

- **映射** $f:X\to Y$ 要求 $X$ 中每个元素都有唯一的像；
- **函数**是定义域与值域都是实数子集的映射；
- 讨论函数先看**定义域**，再看对应法则与值域；
- 复合与反函数是后续极限、求导与积分的基本操作。`;
      },
      formulas: function () {
        return [
          String.raw`$A\cap B=\{x\mid x\in A\text{ 且 }x\in B\}$，$A\cup B=\{x\mid x\in A\text{ 或 }x\in B\}$`,
          String.raw`$A\setminus B=\{x\mid x\in A,\ x\notin B\}$，$(A\cap B)^c=A^c\cup B^c$`,
          String.raw`复合：$(f\circ g)(x)=f(g(x))$，反函数：$y=f^{-1}(x)\iff x=f(y)$`,
          String.raw`幂集元素个数：$|P(A)|=2^{|A|}$`,
          String.raw`双曲函数：$\cosh^2 x-\sinh^2 x=1$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`设 $A=\{x\mid x^2+x-6<0\}$，$B=\{x\mid x^2-2x-3\le 0\}$，求 $A\cap B$。`, a: String.raw`$A=(-3,2)$，$B=[-1,3]$，故 $A\cap B=(-1,2)$。` },
          { q: String.raw`求 $S=(0,1)$ 的上确界。`, a: String.raw`$S$ 的上界集合为 $[1,+\infty)$，最小上界为 $1$，即 $\sup S=1$。` },
          { q: String.raw`设 $f(x)=x^2-1$，$g(x)=\sqrt{x}$，求 $f(g(x))$ 及其定义域。`, a: String.raw`$f(g(x))=(\sqrt{x})^2-1=x-1$，定义域为 $x\ge 0$。` },
          { q: String.raw`求 $y=2x+1$ 的反函数。`, a: String.raw`由 $y=2x+1$ 解得 $x=(y-1)/2$，交换字母得 $y=(x-1)/2$。` },
          { q: String.raw`验证 $\cosh^2 x-\sinh^2 x=1$。`, a: String.raw`代入 $\cosh x=(e^x+e^{-x})/2$、$\sinh x=(e^x-e^{-x})/2$，分子展开后相减得 $4/4=1$。` }
        ];
      },
      pitfalls: function () {
        return [
          '解不等式后忘记检查区间端点是否可取。',
          '把上确界误认为必须属于集合，或与最大值混淆。',
          '复合函数写反顺序（$f(g(x))$ 与 $g(f(x))$ 不同），并忽略内层函数的值域限制。'
        ];
      },
      properties: function (p) {
        return String.raw`### 性质与运算规律

- 集合运算满足交换律、结合律与分配律：$A\cap(B\cup C)=(A\cap B)\cup(A\cup C)$。
- 映射复合满足结合律：$(f\circ g)\circ h=f\circ(g\circ h)$，但一般**不满足交换律**。
- 函数 $f$ 存在反函数的充要条件是 $f$ 为单射；严格单调函数必有反函数。
- 初等函数由幂、指数、对数、三角、反三角与双曲函数经有限次四则运算和复合得到，在其定义区间内连续。

结合「${p.title}」：先明确对象与定义域，再使用运算律，不要跳步。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **确界存在定理**：非空有上界的实数集必有上确界；非空有下界的实数集必有下确界。
- **De Morgan 律**：$(A\cup B)^c=A^c\cap B^c$，$(A\cap B)^c=A^c\cup B^c$。
- **反函数导数预备**：若 $f$ 严格单调且连续，则 $f^{-1}$ 也连续；若 $f$ 可导且 $f'(x)\ne 0$，则 $(f^{-1})'(y)=1/f'(x)$。
- **双曲函数与指数函数**：$\cosh x+\sinh x=e^x$，$\cosh x-\sinh x=e^{-x}$。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的主线是：**对象 → 运算 → 定义域 → 复合与反函数**。

考试与作业中，先写清集合或函数的定义域，再进行运算；证明集合相等时优先使用双向包含。`;
      }
    },

    seqlimit: {
      definition: function (p) {
        if (/数列极限的概念/.test(p.title)) {
          return String.raw`数列 $\{a_n\}$ 以 $a$ 为极限的 $\varepsilon$-$N$ 定义：对任意 $\varepsilon>0$，存在正整数 $N$，当 $n>N$ 时都有

$$|a_n-a|<\varepsilon.$$

记作 $\lim\limits_{n\to\infty}a_n=a$。$\varepsilon$ 是任意给定的精度，$N$ 依赖于 $\varepsilon$，但**不能依赖于 $n$**。`;
        }
        if (/判别准则/.test(p.title)) {
          return String.raw`判断数列收敛常用三类准则：

1. **单调有界准则**：单调递增且有上界（或单调递减且有下界）的数列必收敛；
2. **夹逼准则**：若 $b_n\le a_n\le c_n$ 且 $b_n,c_n\to a$，则 $a_n\to a$；
3. **子列准则**：若数列收敛，则一切子列收敛于同一极限；若两个子列极限不同，则原数列发散。`;
        }
        return String.raw`本讲讨论「${p.title}」。数列是定义在正整数集上的函数 $a_n=f(n)$，极限刻画 $n$ 充分大时项的变化趋势。

收敛数列的极限唯一；改变有限项不影响收敛性与极限。`;
      },
      formulas: function () {
        return [
          String.raw`$\lim\limits_{n\to\infty}\left(1+\frac1n\right)^n=e$`,
          String.raw`$\lim\limits_{n\to\infty}\sqrt[n]{n}=1$，$\lim\limits_{n\to\infty}\frac1{n!}=0$`,
          String.raw`$|q|<1$ 时 $\lim\limits_{n\to\infty}q^n=0$；$q=1$ 时为 $1$；$|q|>1$ 或 $q=-1$ 时发散`,
          String.raw`若 $a_n\to a$，则 $\frac{a_1+\cdots+a_n}{n}\to a$`,
          String.raw`夹逼：$b_n\le a_n\le c_n$ 且 $b_n,c_n\to a$ $\Longrightarrow$ $a_n\to a$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`用 $\varepsilon$-$N$ 定义证明 $\lim\limits_{n\to\infty}\frac{n+1}{2n+1}=\frac12$。`, a: String.raw`$\left|\frac{n+1}{2n+1}-\frac12\right|=\frac{1}{2(2n+1)}\le\frac{1}{4n}$。取 $N=\lceil 1/(4\varepsilon)\rceil$，当 $n>N$ 时误差小于 $\varepsilon$。` },
          { q: String.raw`证明 $a_n=(-1)^n$ 发散。`, a: String.raw`偶子列恒为 $1$，奇子列恒为 $-1$，子列极限不同，故原数列发散（但有界）。` },
          { q: String.raw`求 $\lim\limits_{n\to\infty}\sqrt[n]{n}$。`, a: String.raw`$\ln\sqrt[n]{n}=\frac{\ln n}{n}\to 0$，故 $n^{1/n}=e^{\ln n/n}\to e^0=1$。` },
          { q: String.raw`用夹逼准则求 $\lim\limits_{n\to\infty}\frac1{n!}$。`, a: String.raw`$n\ge 1$ 时 $n!\ge n$，故 $0<\frac1{n!}\le\frac1n\to 0$，极限为 $0$。` },
          { q: String.raw`说明 $(1+1/n)^n$ 为什么收敛。`, a: String.raw`二项式展开可证其单调递增；又 $a_n<1+1+\frac1{2!}+\cdots+\frac1{n!}<3$，有上界，由单调有界准则收敛，极限记为 $e$。` }
        ];
      },
      pitfalls: function () {
        return [
          '在 ε-N 证明中把 N 写成依赖 n 的量，或只验证有限项。',
          '看到数列有界就误判为收敛（如有界但交错发散的数列）。',
          '使用等价无穷小或四则运算法则时忽略前提：只有各项极限都存在且分母极限不为零才能拆分。'
        ];
      },
      properties: function () {
        return String.raw`### 收敛数列的性质

- **唯一性**：收敛数列的极限唯一。
- **有界性**：收敛数列必有界；有界不一定收敛。
- **保号性**：若 $a_n\to a>0$，则存在 $N$，当 $n>N$ 时 $a_n>a/2>0$。
- **四则运算**：若 $a_n\to a$、$b_n\to b$，则 $a_n\pm b_n\to a\pm b$、$a_nb_n\to ab$，且当 $b\ne 0$ 时 $a_n/b_n\to a/b$。
- **子列**：收敛数列的任意子列收敛于同一极限。`;
      },
      theorems: function () {
        return String.raw`### 进阶定理与判别法

- **单调有界准则**：单调递增且有上界的数列收敛；单调递减且有下界的数列收敛。
- **夹逼准则**：若存在 $N_0$，当 $n>N_0$ 时 $b_n\le a_n\le c_n$，且 $b_n\to a$、$c_n\to a$，则 $a_n\to a$。
- **Cauchy 收敛准则**：$\{a_n\}$ 收敛的充要条件是对任意 $\varepsilon>0$，存在 $N$，当 $m,n>N$ 时 $|a_m-a_n|<\varepsilon$。
- **Stolz 定理**（离散型 L'Hospital）：在适当条件下，$\lim\frac{x_n}{y_n}=\lim\frac{x_n-x_{n-1}}{y_n-y_{n-1}}$。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的核心是**用有限精度刻画无限趋势**：ε-N 定义给出严格语言，单调有界、夹逼与子列准则给出可操作的判别工具。

做题顺序建议：先判断单调性与有界性；再用夹逼或重要极限；涉及递推式时优先考虑单调有界与压缩思想。`;
      }
    },

    funclimit: {
      definition: function (p) {
        if (/两个重要极限/.test(p.title)) {
          return String.raw`本讲的两个基础极限是整个微积分计算的起点：

$$\lim_{x\to 0}\frac{\sin x}{x}=1,\qquad \lim_{x\to 0}(1+x)^{1/x}=e.$$

第一个由单位圆面积不等式夹逼得到；第二个由数列 $(1+1/n)^n$ 的极限推广到实数情形。`;
        }
        return String.raw`本讲讨论「${p.title}」。$\lim\limits_{x\to x_0}f(x)=A$ 的 $\varepsilon$-$\delta$ 定义：对任意 $\varepsilon>0$，存在 $\delta>0$，当 $0<|x-x_0|<\delta$ 时，$|f(x)-A|<\varepsilon$。

注意 $x\to x_0$ 是**去心**的：函数在 $x_0$ 是否有定义不影响极限。`;
      },
      formulas: function () {
        return [
          String.raw`$\lim\limits_{x\to 0}\frac{\sin x}{x}=1$，$\lim\limits_{x\to 0}\frac{\tan x}{x}=1$`,
          String.raw`$\lim\limits_{x\to 0}\frac{1-\cos x}{x^2}=\frac12$`,
          String.raw`$\lim\limits_{x\to 0}(1+x)^{1/x}=e$，$\lim\limits_{x\to\infty}\left(1+\frac1x\right)^x=e$`,
          String.raw`$\lim\limits_{x\to 0}\frac{e^x-1}{x}=1$，$\lim\limits_{x\to 0}\frac{\ln(1+x)}{x}=1$`,
          String.raw`极限存在 $\iff$ 左极限与右极限都存在且相等`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{\sin 3x}{x}$。`, a: String.raw`$\frac{\sin 3x}{x}=3\cdot\frac{\sin 3x}{3x}\to 3$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{1-\cos x}{x^2}$。`, a: String.raw`$1-\cos x=2\sin^2(x/2)\sim 2\cdot\frac{x^2}{4}=\frac{x^2}{2}$，故极限为 $\frac12$。` },
          { q: String.raw`讨论 $f(x)=\frac{|x|}{x}$ 在 $x=0$ 处的极限。`, a: String.raw`右极限为 $1$，左极限为 $-1$，左右不相等，故极限不存在（为跳跃型）。` },
          { q: String.raw`求 $\lim\limits_{x\to\infty}\frac{2x^2+1}{x^2-x}$。`, a: String.raw`分子分母同除以 $x^2$，得 $\frac{2+1/x^2}{1-1/x}\to 2$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}(1+2x)^{1/x}$。`, a: String.raw`$(1+2x)^{1/x}=\left[(1+2x)^{1/(2x)}\right]^2\to e^2$。` }
        ];
      },
      pitfalls: function () {
        return [
          '把 $1^\infty$ 型直接算成 $1$，没有使用第二个重要极限或取对数。',
          '忽略左右极限：分段函数、绝对值、取整函数在分界点必须先看两侧。',
          '在极限不存在的条件下滥用四则运算法则，或未经检查就拆分分式。'
        ];
      },
      properties: function () {
        return String.raw`### 函数极限的性质

- **唯一性**：极限若存在则唯一。
- **局部有界性**：若 $f(x)\to A$（有限），则 $f$ 在 $x_0$ 的某去心邻域内有界。
- **局部保号性**：若 $A>0$，则在某去心邻域内 $f(x)>0$。
- **四则运算**：与数列极限一致，但要求参与运算的极限都存在，且分母极限不为零。
- **复合运算法则**：在内外层极限存在且外层函数连续时，可以交换极限与函数符号。`;
      },
      theorems: function () {
        return String.raw`### 进阶定理

- **夹逼定理（函数版）**：若在去心邻域内 $g(x)\le f(x)\le h(x)$，且 $g,h\to A$，则 $f\to A$。
- **Heine 定理**：$\lim\limits_{x\to x_0}f(x)=A$ 当且仅当对任意 $x_n\to x_0$（$x_n\ne x_0$），都有 $f(x_n)\to A$。
- **两个重要极限**：$\frac{\sin x}{x}\to 1$ 与 $(1+x)^{1/x}\to e$。
- **等价无穷小替换**：在乘除结构中，可将因子替换为等价无穷小；在加减结构中需谨慎，避免主项抵消。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的关键是**先判类型，再选工具**。

看到 $0/0$ 或 $1^\infty$ 未定式，优先考虑重要极限、等价无穷小或因式分解；遇到分段点，先分别计算左右极限。`;
      }
    },

    infinitesimal: {
      definition: function (p) {
        if (/比较/.test(p.title)) {
          return String.raw`设 $\alpha,\beta$ 都是同一极限过程中的无穷小，且 $\beta\ne 0$。

- 若 $\lim\frac{\alpha}{\beta}=0$，称 $\alpha$ 是 $\beta$ 的**高阶无穷小**，记 $\alpha=o(\beta)$；
- 若 $\lim\frac{\alpha}{\beta}=c\ne 0$，称二者**同阶**；
- 若 $\lim\frac{\alpha}{\beta}=1$，称二者**等价**，记 $\alpha\sim\beta$。

等价无穷小是计算极限时最高效的工具，但必须检查使用条件。`;
        }
        return String.raw`本讲讨论「${p.title}」。若在某一极限过程中 $\alpha\to 0$，则称 $\alpha$ 为**无穷小量**；若 $|\alpha|\to+\infty$，则称**无穷大量**。

无穷小不是“很小的数”，而是极限为零的变量。$1/x^2\sin(1/x)$ 在 $x\to 0$ 时无界，却不是无穷大量：它存在趋于零的零点子列。`;
      },
      formulas: function () {
        return [
          String.raw`$x\to 0$：$\sin x\sim x$，$\tan x\sim x$，$\arcsin x\sim x$，$\arctan x\sim x$`,
          String.raw`$1-\cos x\sim\frac{x^2}{2}$，$\tan x-\sin x\sim\frac{x^3}{2}$`,
          String.raw`$e^x-1\sim x$，$\ln(1+x)\sim x$，$(1+x)^\alpha-1\sim\alpha x$`,
          String.raw`$\alpha=o(\beta)$ 表示 $\lim\frac{\alpha}{\beta}=0$；$\alpha\sim\beta$ 表示 $\lim\frac{\alpha}{\beta}=1$`,
          String.raw`非零无穷小的倒数是无穷大；非零无穷大的倒数是无穷小`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`$x\to 0$ 时，$\frac1{x^2}\sin\frac1x$ 是无穷大量吗？`, a: String.raw`不是。沿 $x_n=1/(n\pi)$ 函数值为 $0$；沿 $y_n=1/(2n\pi+\pi/2)$ 函数值趋于 $+\infty$。故无界但不是无穷大量。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{\tan x-\sin x}{x^3}$。`, a: String.raw`$\tan x-\sin x=\tan x(1-\cos x)\sim x\cdot\frac{x^2}{2}=\frac{x^3}{2}$，极限为 $\frac12$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{1-\cos x}{x\sin x}$。`, a: String.raw`$1-\cos x\sim\frac{x^2}{2}$，$\sin x\sim x$，原式 $\sim\frac{x^2/2}{x^2}=\frac12$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{e^{2x}-1}{x}$。`, a: String.raw`$e^{2x}-1\sim 2x$，故极限为 $2$。` },
          { q: String.raw`判断 $x^2$ 与 $x$ 在 $x\to 0$ 时的阶。`, a: String.raw`$\frac{x^2}{x}=x\to 0$，故 $x^2=o(x)$，即 $x^2$ 是比 $x$ 高阶的无穷小。` }
        ];
      },
      pitfalls: function () {
        return [
          '把无穷小当成一个固定的小数，忽略它是随自变量变化的量。',
          '在加减结构中随意等价替换，导致主项被抵消后得到错误极限。',
          '看到某个因子趋于无穷就判整体为无穷大，忽略另一个因子的零点。'
        ];
      },
      properties: function () {
        return String.raw`### 无穷小的运算性质

- 有限个无穷小的和仍是无穷小。
- 有界函数与无穷小的乘积仍是无穷小（例如 $\sin(1/x)$ 有界，$x\to 0$ 时 $x\sin(1/x)\to 0$）。
- 有限个无穷小的乘积仍是无穷小。
- 无穷小与无穷大的关系：在同一过程中，非零无穷小的倒数是无穷大，反之亦然。`;
      },
      theorems: function () {
        return String.raw`### 等价代换与阶的估计

- **等价代换定理**：若 $\alpha\sim\alpha'$、$\beta\sim\beta'$，且 $\lim\frac{\beta'}{\alpha'}=L$，则 $\lim\frac{\beta}{\alpha}=L$。
- 常用等价量：$\sin x\sim\tan x\sim\arcsin x\sim\arctan x\sim x$，$1-\cos x\sim x^2/2$，$e^x-1\sim x$，$\ln(1+x)\sim x$。
- **主部法**：多项之和在 $x\to 0$ 时，最低次幂项为主部；在 $x\to\infty$ 时，最高次幂项为主部。
- 高阶无穷小可继续比较：$o(x^2)$ 比 $o(x)$ 更高阶。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」要抓住两点：**无穷小是变量**，**阶的比较看比值极限**。

计算极限时，乘除结构可放心使用等价无穷小；加减结构先通分、因式分解或提取主部，再决定是否替换。`;
      }
    },

    continuity: {
      definition: function (p) {
        if (/间断点/.test(p.title)) {
          return String.raw`若 $f$ 在 $x_0$ 的某去心邻域内有定义但不连续，则 $x_0$ 为**间断点**。

- **第一类（左右极限都存在）**：左右极限相等但不等于函数值或无定义 → 可去间断点；左右极限不相等 → 跳跃间断点。
- **第二类（至少一个单侧极限不存在）**：极限为无穷 → 无穷间断点；函数值振荡无极限 → 振荡间断点。`;
        }
        if (/一致连续/.test(p.title)) {
          return String.raw`$f$ 在区间 $I$ 上**一致连续**：对任意 $\varepsilon>0$，存在 $\delta>0$，只要 $x,y\in I$ 且 $|x-y|<\delta$，就有 $|f(x)-f(y)|<\varepsilon$。

与普通连续的区别是：$\delta$ 只依赖于 $\varepsilon$，不依赖于具体点。闭区间上的连续函数必一致连续（Cantor 定理）。`;
        }
        return String.raw`本讲讨论「${p.title}」。$f$ 在 $x_0$ 连续的定义是

$$\lim_{x\to x_0}f(x)=f(x_0).$$

它同时要求：函数在 $x_0$ 有定义、极限存在、且极限等于函数值。`;
      },
      formulas: function () {
        return [
          String.raw`连续：$\lim\limits_{x\to x_0}f(x)=f(x_0)$；左连续：$f(x_0^-)=f(x_0)$；右连续：$f(x_0^+)=f(x_0)$`,
          String.raw`可去间断点：左右极限存在且相等；跳跃间断点：左右极限存在但不相等`,
          String.raw`闭区间连续函数：有界、取得最值、具有介值性`,
          String.raw`零点定理：$f(a)f(b)<0$ $\Longrightarrow$ 存在 $\xi\in(a,b)$ 使 $f(\xi)=0$`,
          String.raw`压缩映射：$|F(x)-F(y)|\le k|x-y|$（$0<k<1$）必有唯一不动点`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`判断 $f(x)=\frac{\sin x}{x}$（$x\ne 0$）在 $0$ 处的间断类型。`, a: String.raw`$\lim\limits_{x\to 0}\frac{\sin x}{x}=1$，为可去间断点；补充 $f(0)=1$ 后连续。` },
          { q: String.raw`判断 $f(x)=1/x$ 在 $0$ 处的间断类型。`, a: String.raw`单侧极限为无穷，属于第二类无穷间断点。` },
          { q: String.raw`讨论 $f(x)=\begin{cases}x,&x\ge 0\\ x+1,&x<0\end{cases}$ 在 $0$ 处。`, a: String.raw`右极限 $0$，左极限 $1$，左右不等，为跳跃间断点。` },
          { q: String.raw`证明 $x^3-3x+1=0$ 在 $(0,1)$ 内有根。`, a: String.raw`$f(0)=1>0$，$f(1)=-1<0$，由零点定理存在 $\xi\in(0,1)$ 使 $f(\xi)=0$。` },
          { q: String.raw`说明 $f(x)=x^2$ 在 $[0,1]$ 上一致连续。`, a: String.raw`$[0,1]$ 上连续，由 Cantor 定理一致连续；也可直接取 $\delta=\varepsilon/2$：$|x^2-y^2|\le 2|x-y|$。` }
        ];
      },
      pitfalls: function () {
        return [
          '把“函数有定义”或“极限存在”单独当作连续的充分条件。',
          '在分界点只算一侧极限，未比较左右极限。',
          '把闭区间上的连续性与开区间上的连续性混同，误用最值定理或 Cantor 定理。'
        ];
      },
      properties: function () {
        return String.raw`### 连续函数的运算

- 连续函数的和、差、积、商（分母不为零）仍连续。
- 连续函数的复合仍连续。
- 严格单调连续函数的反函数连续。
- 初等函数在其定义区间内连续。
- 连续函数在闭区间上整体性质良好：有界、可取最值、具有介值性。`;
      },
      theorems: function () {
        return String.raw`### 闭区间上的三大定理

- **有界性定理**：$f\in C[a,b]$，则 $f$ 在 $[a,b]$ 上有界。
- **最值定理**：$f\in C[a,b]$，则 $f$ 在 $[a,b]$ 上取得最大值与最小值。
- **介值定理**：若 $f\in C[a,b]$，$f(a)<c<f(b)$，则存在 $\xi\in(a,b)$ 使 $f(\xi)=c$。
- **Cantor 一致连续性定理**：闭区间上的连续函数一致连续。
- **压缩映射原理**：完备度量空间上的压缩映射存在唯一不动点，可用迭代 $x_{n+1}=F(x_n)$ 逼近。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的判定链是：**先看定义域 → 再算左右极限 → 比较函数值 → 判断间断类型**。

证明方程有根优先使用零点定理；证明整体性质优先使用闭区间三大定理。`;
      }
    },

    derivative: {
      definition: function (p) {
        if (/导数的定义/.test(p.title)) {
          return String.raw`函数 $f$ 在 $x_0$ 处的导数定义为差商的极限：

$$f'(x_0)=\lim_{h\to 0}\frac{f(x_0+h)-f(x_0)}{h}=\lim_{x\to x_0}\frac{f(x)-f(x_0)}{x-x_0}.$$

导数存在时称 $f$ 在 $x_0$ **可导**。可导必连续，连续不一定可导。`;
        }
        if (/复合函数的求导法则/.test(p.title)) {
          return String.raw`**链式法则**：若 $u=g(x)$ 在 $x$ 可导，$y=f(u)$ 在 $u=g(x)$ 可导，则

$$(f\circ g)'(x)=f'(g(x))\,g'(x).$$

多层复合逐层相乘，从外到内，不要漏掉最内层导数。`;
        }
        return String.raw`本讲讨论「${p.title}」。导数是函数增量与自变量增量之比的极限，刻画瞬时变化率。

- 几何意义：曲线在点 $(x_0,f(x_0))$ 处切线的斜率；
- 物理意义：位置关于时间的导数是速度，速度的导数是加速度；
- 可导与连续：可导 $\Longrightarrow$ 连续，反之不成立。`;
      },
      formulas: function () {
        return [
          String.raw`$(x^n)'=nx^{n-1}$，$(e^x)'=e^x$，$(\ln x)'=\frac1x$`,
          String.raw`$(\sin x)'=\cos x$，$(\cos x)'=-\sin x$，$(\tan x)'=\sec^2 x$`,
          String.raw`$(uv)'=u'v+uv'$，$\left(\frac uv\right)'=\frac{u'v-uv'}{v^2}$`,
          String.raw`$\frac{dy}{dx}=\frac{dy}{du}\cdot\frac{du}{dx}$（链式法则）`,
          String.raw`参数方程：$\frac{dy}{dx}=\frac{dy/dt}{dx/dt}$；反函数：$(f^{-1})'(y)=\frac1{f'(x)}$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`用定义求 $f(x)=x^3$ 在 $x=1$ 处的导数。`, a: String.raw`$f'(1)=\lim\limits_{h\to 0}\frac{(1+h)^3-1}{h}=\lim\limits_{h\to 0}(3+3h+h^2)=3$。` },
          { q: String.raw`求 $y=\ln\ln\sqrt{x^2-1}$ 的导数。`, a: String.raw`$y'=\frac1{\ln\sqrt{x^2-1}}\cdot\frac1{\sqrt{x^2-1}}\cdot\frac{x}{\sqrt{x^2-1}}=\frac{x}{(x^2-1)\ln\sqrt{x^2-1}}$。` },
          { q: String.raw`求 $y=x\sin x$ 的导数。`, a: String.raw`$(x\sin x)'=\sin x+x\cos x$。` },
          { q: String.raw`求参数方程 $x=t^2,y=t^3$ 的 $\frac{dy}{dx}$。`, a: String.raw`$\frac{dy}{dx}=\frac{3t^2}{2t}=\frac{3t}{2}$（$t\ne 0$）。` },
          { q: String.raw`求隐函数 $x^2+y^2=1$ 的 $y'$。`, a: String.raw`两边对 $x$ 求导得 $2x+2yy'=0$，故 $y'=-x/y$（$y\ne 0$）。` }
        ];
      },
      pitfalls: function () {
        return [
          '复合函数求导漏乘内层导数（链式法则断链）。',
          '可导与连续混淆：$|x|$ 在 $0$ 连续但不可导。',
          '隐函数求导时忘记 $y$ 是 $x$ 的函数，漏写 $y\'$；参数方程直接对 $t$ 求导后忘记相除。'
        ];
      },
      properties: function () {
        return String.raw`### 求导运算体系

- 基本初等函数导数表必须熟记。
- 四则运算法则：和差直接求导，乘积用 $(uv)'$，商用 $\left(\frac uv\right)'$。
- 复合函数用链式法则，多层复合逐层相乘。
- 反函数、隐函数、参数方程分别用相应公式。
- 高阶导数逐阶求导，注意符号与系数。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **可导与连续**：可导必连续；连续不一定可导；左右导数存在且相等才可导。
- **Fermat 定理**：可导极值点处导数为零。
- **Darboux 定理**：导数具有介值性（即使导函数不连续）。
- **相关变化率**：若 $y=y(x)$ 且 $x=x(t)$，则 $\frac{dy}{dt}=\frac{dy}{dx}\cdot\frac{dx}{dt}$。
- **对数求导法**：对幂指函数 $u(x)^{v(x)}$ 先取对数再求导。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的求解流程：**识别结构 → 选公式 → 逐层求导 → 化简**。

遇到幂指函数、多个因子乘除或根式，优先使用对数求导法；参数方程与隐函数先写关系式，再代公式。`;
      }
    },

    differential: {
      definition: function (p) {
        return String.raw`本讲讨论「${p.title}」。若函数增量可写成

$$\Delta y=f'(x)\Delta x+o(\Delta x),$$

则称 $f$ 在 $x$ 可微，线性主部 $dy=f'(x)\Delta x$ 称为**微分**。

一元函数可微与可导等价。微分形式不变性：$dy=f'(u)\,du$，无论 $u$ 是自变量还是中间变量。`;
      },
      formulas: function () {
        return [
          String.raw`$dy=f'(x)\,dx$；$\Delta y\approx dy$（$|\Delta x|$ 很小时）`,
          String.raw`$d(uv)=v\,du+u\,dv$，$d\left(\frac uv\right)=\frac{v\,du-u\,dv}{v^2}$`,
          String.raw`$d^2y=f''(x)\,dx^2$（$x$ 为自变量）`,
          String.raw`$f(x_0+\Delta x)\approx f(x_0)+f'(x_0)\Delta x$`,
          String.raw`$d(\sin x)=\cos x\,dx$，$d(\ln x)=\frac{dx}{x}$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`用微分近似计算 $\sqrt{1.02}$。`, a: String.raw`取 $f(x)=\sqrt x$，$x_0=1$，$\Delta x=0.02$，$f'(1)=1/2$，故 $\sqrt{1.02}\approx 1+0.01=1.01$。` },
          { q: String.raw`用微分近似计算 $\ln 1.01$。`, a: String.raw`取 $f(x)=\ln x$，$f'(1)=1$，故 $\ln 1.01\approx 0+0.01=0.01$。` },
          { q: String.raw`求 $d(x^2\sin x)$。`, a: String.raw`$d(x^2\sin x)=(2x\sin x+x^2\cos x)\,dx$。` },
          { q: String.raw`说明 $d(uv)=v\,du+u\,dv$。`, a: String.raw`由乘积求导 $(uv)'=u'v+uv'$，两边乘 $dx$ 即得。` },
          { q: String.raw`求 $y=e^{x^2}$ 的微分。`, a: String.raw`$dy=e^{x^2}\cdot 2x\,dx=2xe^{x^2}dx$。` }
        ];
      },
      pitfalls: function () {
        return [
          '把导数与微分混淆：$dy=f\'(x)dx$，不能漏写 $dx$。',
          '近似计算中 $\Delta x$ 取得过大，线性近似误差不可控。',
          '高阶微分中把 $dx^2$ 误解为 $d(x^2)$。'
        ];
      },
      properties: function () {
        return String.raw`### 微分法则

- 微分的四则运算法则与求导法则一一对应。
- 复合函数微分保持形式不变：$dy=f'(u)du$。
- 微分可用于估计误差：若 $x$ 的测量误差为 $\Delta x$，则 $y$ 的绝对误差约 $|f'(x)|\Delta x$，相对误差约 $|f'(x)/f(x)|\Delta x$。
- 高阶微分在 $x$ 为自变量时形式简单；若 $x$ 是中间变量，高阶微分形式会变化。`;
      },
      theorems: function () {
        return String.raw`### 可微性与近似

- **可微与可导等价**：一元函数在一点可微当且仅当可导。
- **线性近似误差**：$\Delta y-dy=o(\Delta x)$，因此 $|\Delta x|$ 越小时近似越精确。
- **微分形式不变性**：一阶微分形式不依赖变量的选取。
- **近似公式**：$(1+x)^\alpha\approx 1+\alpha x$，$\sin x\approx x$，$e^x\approx 1+x$（$x$ 充分小）。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的核心是**用线性函数局部替代非线性函数**。

计算微分时先求导再乘 $dx$；做近似时选好基点 $x_0$，控制 $\Delta x$ 足够小。`;
      }
    },

    mvt: {
      definition: function (p) {
        if (/L'Hospital/.test(p.title)) {
          return String.raw`L'Hospital 法则处理 $\frac00$ 或 $\frac{\infty}{\infty}$ 型未定式：

$$\lim_{x\to x_0}\frac{f(x)}{g(x)}=\lim_{x\to x_0}\frac{f'(x)}{g'(x)},$$

前提是右侧极限存在（或为 $\pm\infty$），且 $f,g$ 在去心邻域内可导、$g'(x)\ne 0$。每次使用前都要重新确认未定式类型。`;
        }
        if (/微分中值定理/.test(p.title)) {
          return String.raw`本讲的中值定理链：

- **Rolle**：$f\in C[a,b]$，在 $(a,b)$ 可导，$f(a)=f(b)$，则存在 $\xi\in(a,b)$ 使 $f'(\xi)=0$；
- **Lagrange**：$f(b)-f(a)=f'(\xi)(b-a)$；
- **Cauchy**：$\frac{f(b)-f(a)}{g(b)-g(a)}=\frac{f'(\xi)}{g'(\xi)}$。

Rolle 是基础，Lagrange 由辅助函数化归得到，Cauchy 是一般化。`;
        }
        return String.raw`本讲讨论「${p.title}」。可导函数在内部极值点处导数为零（Fermat 定理），这是中值定理与单调性判别的起点。

极值必要条件只是“候选点”，还需用一阶导数变号或二阶导数符号确认。`;
      },
      formulas: function () {
        return [
          String.raw`Rolle：$f(a)=f(b)$ $\Longrightarrow$ $\exists\xi\in(a,b)$，$f'(\xi)=0$`,
          String.raw`Lagrange：$f(b)-f(a)=f'(\xi)(b-a)$`,
          String.raw`Cauchy：$\frac{f(b)-f(a)}{g(b)-g(a)}=\frac{f'(\xi)}{g'(\xi)}$`,
          String.raw`L'Hospital：$\frac00$ 或 $\frac\infty\infty$ 型可对分子分母分别求导`,
          String.raw`单调性：$f'(x)>0$ $\Longrightarrow$ 严格递增；$f'(x)<0$ $\Longrightarrow$ 严格递减`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`验证 $f(x)=x^2$ 在 $[0,2]$ 上满足 Lagrange 中值定理，并求 $\xi$。`, a: String.raw`$f(2)-f(0)=4=f'(\xi)\cdot 2=2\xi\cdot 2$，故 $\xi=1\in(0,2)$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{e^x-1-x}{x^2}$。`, a: String.raw`两次 L'Hospital：$\frac{e^x-1}{2x}\to\frac{e^x}{2}\to\frac12$。` },
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{x-\sin x}{x^3}$。`, a: String.raw`三次求导或 Taylor：$\frac{1-\cos x}{3x^2}\to\frac{\sin x}{6x}\to\frac16$。` },
          { q: String.raw`判断 $f(x)=x^3-3x$ 的单调区间。`, a: String.raw`$f'(x)=3(x^2-1)$。$x<-1$ 或 $x>1$ 时递增；$-1<x<1$ 时递减。` },
          { q: String.raw`求 $f(x)=x^3-3x$ 的极值。`, a: String.raw`驻点 $x=\pm1$。$f''(x)=6x$，$f''(1)>0$ 极小值 $f(1)=-2$；$f''(-1)<0$ 极大值 $f(-1)=2$。` }
        ];
      },
      pitfalls: function () {
        return [
          '使用 L\'Hospital 前没有确认是否为 $0/0$ 或 $\\infty/\\infty$ 型。',
          '连续求导时忘记每步重新检查未定式，或在极限已存在时继续求导。',
          '把 $f\'(x_0)=0$ 当作极值的充分条件（如 $x^3$ 在 $0$ 处）。'
        ];
      },
      properties: function () {
        return String.raw`### 中值定理的应用

- 证明函数不等式：把差写成 $f(b)-f(a)$，用 Lagrange 定理放大或缩小。
- 讨论根的个数：结合单调性与零点定理。
- 判断单调性与极值：先求驻点，再看导数变号。
- 求极限：未定式可考虑 L'Hospital、Taylor 或等价无穷小，三者按题目结构选择。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **Rolle / Lagrange / Cauchy 中值定理**：微分学的三大存在性定理。
- **L'Hospital 法则**：适用于 $\frac00$、$\frac\infty\infty$ 型，也可处理 $0\cdot\infty$、$\infty-\infty$、$0^0$、$1^\infty$ 等经变形后的未定式。
- **单调性判别**：$f'>0$ 严格递增，$f'<0$ 严格递减；$f'\ge 0$ 只能推出单调不减。
- **极值判别**：一阶变号法最稳妥；二阶导数法要求 $f''(x_0)\ne 0$。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的答题顺序：**先验证条件 → 再套定理 → 最后解出 $\xi$ 或极限**。

证明题优先构造辅助函数，把目标化成 Rolle 定理的形式。`;
      }
    },

    taylor: {
      definition: function (p) {
        if (/Taylor定理/.test(p.title)) {
          return String.raw`若 $f$ 在 $x_0$ 的某邻域内有 $n$ 阶导数，则

$$f(x)=\sum_{k=0}^{n}\frac{f^{(k)}(x_0)}{k!}(x-x_0)^k+R_n(x).$$

$R_n$ 可取 **Peano 余项** $o((x-x_0)^n)$（局部逼近）或 **Lagrange 余项** $\frac{f^{(n+1)}(\xi)}{(n+1)!}(x-x_0)^{n+1}$（定量估计）。`;
        }
        if (/曲率/.test(p.title)) {
          return String.raw`曲率刻画曲线弯曲程度：

$$k=\frac{|y''|}{(1+y'^2)^{3/2}}.$$

曲率半径 $\rho=1/k$。直线曲率为 $0$；圆上各点曲率恒为半径的倒数。`;
        }
        return String.raw`本讲讨论「${p.title}」。Taylor 公式用多项式逼近函数，是计算极限、估计误差与研究函数性态的统一工具。

Maclaurin 公式是 $x_0=0$ 的特例，常用展开必须熟记。`;
      },
      formulas: function () {
        return [
          String.raw`$e^x=1+x+\frac{x^2}{2!}+\cdots+\frac{x^n}{n!}+o(x^n)$`,
          String.raw`$\sin x=x-\frac{x^3}{3!}+\frac{x^5}{5!}-\cdots$，$\cos x=1-\frac{x^2}{2!}+\frac{x^4}{4!}-\cdots$`,
          String.raw`$\ln(1+x)=x-\frac{x^2}{2}+\frac{x^3}{3}-\cdots$`,
          String.raw`$(1+x)^\alpha=1+\alpha x+\frac{\alpha(\alpha-1)}{2!}x^2+\cdots$`,
          String.raw`曲率 $k=\frac{|y''|}{(1+y'^2)^{3/2}}$；曲率半径 $\rho=1/k$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`求 $\lim\limits_{x\to 0}\frac{\cos x-1+x^2/2}{x^4}$。`, a: String.raw`$\cos x=1-\frac{x^2}{2}+\frac{x^4}{24}+o(x^4)$，分子 $=\frac{x^4}{24}+o(x^4)$，极限为 $\frac1{24}$。` },
          { q: String.raw`求 $y=x^2$ 在 $x=1$ 处的曲率。`, a: String.raw`$y'=2$，$y''=2$，$k=\frac{2}{(1+4)^{3/2}}=\frac{2}{5\sqrt5}$。` },
          { q: String.raw`讨论 $f(x)=x^3-3x$ 的凹凸性与拐点。`, a: String.raw`$f''(x)=6x$。$x<0$ 上凸，$x>0$ 下凸；$(0,0)$ 为拐点。` },
          { q: String.raw`求 $f(x)=x^2e^{-x}$ 的最大值。`, a: String.raw`$f'(x)=x(2-x)e^{-x}$，驻点 $0,2$。比较得最大值 $f(2)=4e^{-2}$。` },
          { q: String.raw`用 Taylor 公式估计 $e^{0.1}$ 的近似值。`, a: String.raw`$e^{0.1}\approx 1+0.1+\frac{0.01}{2}=1.105$，余项约 $0.00017$。` }
        ];
      },
      pitfalls: function () {
        return [
          'Taylor 展开阶数不足，导致主项抵消后误判极限为 $0$。',
          '混淆 Peano 余项与 Lagrange 余项的适用范围：前者用于局部极限，后者用于误差估计。',
          '凹凸性命名因教材约定不同而写反；答题时同时写出 $f\'\'$ 的符号与“凹向上/向下”的描述。'
        ];
      },
      properties: function () {
        return String.raw`### Taylor 公式的应用

- **求极限**：展开到分母同阶，消去低阶项。
- **近似计算**：取有限项，余项给出误差界。
- **函数性态**：用 $f'$ 判单调与极值，用 $f''$ 判凹凸与拐点。
- **不等式证明**：利用 Lagrange 余项的符号估计。
- **曲率**：用一阶、二阶导数计算弯曲程度。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **Taylor 定理**：带 Peano 余项与带 Lagrange 余项两种形式。
- **常用 Maclaurin 展开**：$e^x,\sin x,\cos x,\ln(1+x),(1+x)^\alpha$。
- **极值第二判别法**：$f'(x_0)=0$ 且 $f''(x_0)>0$ 为极小；$f''(x_0)<0$ 为极大。
- **拐点判别**：$f''$ 变号的点；$f''(x_0)=0$ 本身不足以判定拐点。
- **曲率公式**：直角坐标、参数方程与极坐标各有对应形式。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的万能钥匙是**展开到足够阶数**。

遇到复杂极限先想 Taylor；遇到最值与凹凸先求一阶、二阶导数；遇到曲率直接代公式并检查绝对值。`;
      }
    },

    integral: {
      definition: function (p) {
        if (/定积分的定义/.test(p.title)) {
          return String.raw`定积分是黎曼和的极限：将 $[a,b]$ 分成 $n$ 份，任取 $\xi_i\in[x_{i-1},x_i]$，作和

$$\sum_{i=1}^{n}f(\xi_i)\Delta x_i.$$

当最大子区间长度趋于 $0$ 时，若和的极限存在且与分法、取点无关，则记为 $\int_a^b f(x)\,dx$。`;
        }
        if (/换元积分法/.test(p.title)) {
          return String.raw`**换元积分法**：若 $x=\varphi(t)$ 可导且 $\varphi'(t)$ 连续，则

$$\int f(\varphi(t))\varphi'(t)\,dt=\int f(x)\,dx\Big|_{x=\varphi(t)}.$$

定积分换元时，**上下限必须同步换成新变量**；求出原函数后不必回代。`;
        }
        return String.raw`本讲讨论「${p.title}」。不定积分是求原函数的全体 $\int f(x)dx=F(x)+C$；定积分是黎曼和的极限。

二者由微积分基本公式连接：

$$\int_a^b f(x)\,dx=F(b)-F(a),\qquad F'(x)=f(x).$$`;
      },
      formulas: function () {
        return [
          String.raw`$\int x^n dx=\frac{x^{n+1}}{n+1}+C$（$n\ne -1$），$\int\frac{dx}{x}=\ln|x|+C$`,
          String.raw`$\int e^xdx=e^x+C$，$\int\sin xdx=-\cos x+C$，$\int\cos xdx=\sin x+C$`,
          String.raw`$\int_a^b f(x)dx=F(b)-F(a)$（Newton-Leibniz 公式）`,
          String.raw`换元：$\int f(\varphi(x))\varphi'(x)dx=\int f(u)du$`,
          String.raw`分部：$\int u\,dv=uv-\int v\,du$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`求 $\int_0^1 x^2dx$。`, a: String.raw`原函数 $x^3/3$，代入得 $1/3$。` },
          { q: String.raw`求 $\int 2x\cos(x^2)dx$。`, a: String.raw`令 $u=x^2$，$du=2xdx$，得 $\int\cos u\,du=\sin(x^2)+C$。` },
          { q: String.raw`求 $\int xe^xdx$。`, a: String.raw`分部积分：$u=x,dv=e^xdx$，得 $xe^x-e^x+C=(x-1)e^x+C$。` },
          { q: String.raw`求 $\int_0^\pi\sin xdx$。`, a: String.raw`$[-\cos x]_0^\pi=1+1=2$。` },
          { q: String.raw`求 $\int\ln xdx$。`, a: String.raw`分部积分：$u=\ln x,dv=dx$，得 $x\ln x-x+C$。` }
        ];
      },
      pitfalls: function () {
        return [
          '不定积分漏写任意常数 $C$。',
          '定积分换元后忘记更换上下限，或换元后仍代入原变量。',
          '分部积分的符号写错（$uv-\\int v\\,du$），或选错 $u$ 与 $dv$。'
        ];
      },
      properties: function () {
        return String.raw`### 定积分的性质

- 线性性：$\int(\alpha f+\beta g)=\alpha\int f+\beta\int g$。
- 区间可加性：$\int_a^b=\int_a^c+\int_c^b$。
- 保号性：$f\ge 0$ 时 $\int_a^b f\ge 0$。
- 估值定理：$m(b-a)\le\int_a^b f\le M(b-a)$。
- 积分中值定理：存在 $\xi\in[a,b]$ 使 $\int_a^b f=f(\xi)(b-a)$。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **微积分基本定理**：若 $f$ 连续，则 $\Phi(x)=\int_a^x f(t)dt$ 可导且 $\Phi'(x)=f(x)$。
- **Newton-Leibniz 公式**：连续函数可用原函数计算定积分。
- **换元与分部**：定积分同样适用，但换元要同步换限。
- **可积条件**：闭区间上连续函数可积；有有限个第一类间断点的有界函数也可积。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的解题主线：**看结构选方法**。

多项式与基本初等函数直接套表；复合结构用换元；乘积结构用分部；定积分记得上下限与几何意义。`;
      }
    },

    integralApp: {
      definition: function (p) {
        if (/反常积分|无穷区间|无界函数/.test(p.title)) {
          return String.raw`**反常积分**分两类：

- 无穷区间：$\int_a^{+\infty}f(x)dx=\lim\limits_{t\to+\infty}\int_a^t f(x)dx$；
- 无界函数（瑕积分）：在瑕点附近取极限。

极限存在则收敛，否则发散。不能直接套用 Newton-Leibniz 公式而不检查收敛性。`;
        }
        return String.raw`本讲讨论「${p.title}」。定积分的应用统一使用**微元法**：

1. 选取积分变量并确定范围；
2. 在局部写出微元 $dQ$（面积、体积、功等）；
3. 积分得到总量 $Q=\int dQ$。`;
      },
      formulas: function () {
        return [
          String.raw`面积：$S=\int_a^b|f(x)-g(x)|dx$`,
          String.raw`旋转体体积：$V=\pi\int_a^b f^2(x)dx$（绕 $x$ 轴）`,
          String.raw`弧长：$s=\int_a^b\sqrt{1+y'^2}dx$`,
          String.raw`$p$-积分：$\int_1^{+\infty}\frac{dx}{x^p}$ 收敛 $\iff p>1$；$\int_0^1\frac{dx}{x^p}$ 收敛 $\iff p<1$`,
          String.raw`$\Gamma(s)=\int_0^{+\infty}x^{s-1}e^{-x}dx$，$\Gamma(n+1)=n!$，$\Gamma(1/2)=\sqrt\pi$`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`求 $y=x^2$ 与 $y=x$ 围成的面积。`, a: String.raw`交点 $0,1$，面积 $\int_0^1(x-x^2)dx=\frac12-\frac13=\frac16$。` },
          { q: String.raw`求 $y=\sqrt x$ 绕 $x$ 轴在 $[0,1]$ 上旋转的体积。`, a: String.raw`$V=\pi\int_0^1 x\,dx=\frac{\pi}{2}$。` },
          { q: String.raw`计算 $\int_1^{+\infty}\frac{dx}{x^2}$。`, a: String.raw`$\lim\limits_{t\to\infty}(1-1/t)=1$，收敛。` },
          { q: String.raw`计算 $\int_0^1\frac{dx}{\sqrt x}$。`, a: String.raw`$[2\sqrt x]_0^1=2$，收敛。` },
          { q: String.raw`判断 $\int_0^1\ln x\,dx$ 是否收敛。`, a: String.raw`$\int\ln xdx=x\ln x-x$，取极限得 $-1$，收敛。` }
        ];
      },
      pitfalls: function () {
        return [
          '求面积时直接用 $\int(f-g)$，没有取绝对值或判断上下函数。',
          '反常积分不先判断收敛性就代入上下限，导致错误。',
          '旋转体体积漏乘 $\\pi$ 或忘记对半径平方。'
        ];
      },
      properties: function () {
        return String.raw`### 应用与审敛

- 面积、体积、弧长、功、压力都可用微元法统一处理。
- 无穷区间与瑕积分都按极限定义。
- 比较判别法：$0\le f\le g$ 且 $\int g$ 收敛，则 $\int f$ 收敛；$\int f$ 发散则 $\int g$ 发散。
- $\Gamma$ 函数由含参反常积分定义，具有递推 $\Gamma(s+1)=s\Gamma(s)$。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **微元法**：$dQ=q(x)dx$，总量为积分。
- **旋转体体积**：圆盘法 $V=\pi\int f^2dx$；壳层法 $V=2\pi\int xf(x)dx$。
- **$p$-积分判据**：无穷区间与瑕点两种情形方向相反。
- **比较判别法**与**极限比较判别法**是判断反常积分收敛性的主力。
- **$\Gamma$ 函数**：$\Gamma(s+1)=s\Gamma(s)$，$\Gamma(n+1)=n!$，$\Gamma(1/2)=\sqrt\pi$。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的关键是**先画图定范围，再写微元，最后积分**。

反常积分先找瑕点或无穷限，判断收敛后再计算；面积与体积注意绝对值、平方和 $\pi$。`;
      }
    },

    ode: {
      definition: function (p) {
        if (/可分离变量/.test(p.title)) {
          return String.raw`可分离变量方程形如

$$\frac{dy}{dx}=f(x)g(y).$$

当 $g(y)\ne 0$ 时，分离为 $\frac{dy}{g(y)}=f(x)dx$，两边积分得隐式通解；再单独检查 $g(y)=0$ 的常数解是否遗漏。`;
        }
        if (/高阶常系数齐次/.test(p.title)) {
          return String.raw`二阶常系数齐次方程 $y''+py'+qy=0$ 的特征方程为 $r^2+pr+q=0$。

- 两个相异实根 $r_1,r_2$：$y=C_1e^{r_1x}+C_2e^{r_2x}$；
- 二重根 $r$：$y=(C_1+C_2x)e^{rx}$；
- 共轭复根 $\alpha\pm\beta i$：$y=e^{\alpha x}(C_1\cos\beta x+C_2\sin\beta x)$。`;
        }
        return String.raw`本讲讨论「${p.title}」。微分方程是含未知函数及其导数的方程；阶数是最高阶导数的阶数。

通解含与阶数相同个数的独立任意常数；代入初始条件可确定特解。`;
      },
      formulas: function () {
        return [
          String.raw`可分离：$\frac{dy}{g(y)}=f(x)dx$`,
          String.raw`一阶线性：$y'+P(x)y=Q(x)$，$y=e^{-\int Pdx}\left(\int Qe^{\int Pdx}dx+C\right)$`,
          String.raw`齐次方程特征方程：$r^2+pr+q=0$`,
          String.raw`相异实根：$C_1e^{r_1x}+C_2e^{r_2x}$；重根：$(C_1+C_2x)e^{rx}$；复根：$e^{\alpha x}(C_1\cos\beta x+C_2\sin\beta x)$`,
          String.raw`方程组：$\mathbf{x}'=A\mathbf{x}$ 的解由 $A$ 的特征值与特征向量给出`
        ];
      },
      examples: function () {
        return [
          { q: String.raw`求 $y'=2x$ 的通解。`, a: String.raw`$y=\int 2xdx=x^2+C$。` },
          { q: String.raw`求 $y''-y=0$ 的通解。`, a: String.raw`特征方程 $r^2-1=0$，根 $\pm1$，故 $y=C_1e^x+C_2e^{-x}$。` },
          { q: String.raw`求 $y''+y=0$ 的通解。`, a: String.raw`特征根 $\pm i$，故 $y=C_1\cos x+C_2\sin x$。` },
          { q: String.raw`求 $y'+y=e^{-x}$ 的通解。`, a: String.raw`积分因子 $e^x$，$(e^xy)'=1$，故 $y=(x+C)e^{-x}$。` },
          { q: String.raw`解 $x'=x$，$y'=2y$。`, a: String.raw`分别解得 $x=C_1e^t$，$y=C_2e^{2t}$。` }
        ];
      },
      pitfalls: function () {
        return [
          '分离变量时漏掉 $g(y)=0$ 的常数解。',
          '一阶线性方程的积分因子指数符号写反。',
          '特征根为复根或重根时，仍套用相异实根的通解形式。'
        ];
      },
      properties: function () {
        return String.raw`### 解的结构

- 一阶线性非齐次方程的通解 = 齐次通解 + 非齐次特解。
- 二阶线性齐次方程的解空间是二维向量空间，任意两个线性无关解构成基础解系。
- 高阶常系数齐次方程按特征根的重数与实复情况写出通解。
- 线性微分方程组的解可由矩阵指数 $e^{At}$ 或特征向量法给出。`;
      },
      theorems: function () {
        return String.raw`### 进阶结论

- **解的存在唯一性**：在满足 Lipschitz 条件时，初值问题有唯一解。
- **线性方程解的结构**：齐次通解 + 非齐次特解。
- **常系数齐次方程**：特征根决定解的形式（相异实根、重根、共轭复根）。
- **常系数非齐次方程**：特解按右端项类型用待定系数法或常数变易法。
- **线性方程组**：$\mathbf{x}'=A\mathbf{x}$ 的通解由 $A$ 的特征值、特征向量与若尔当块决定。`;
      },
      summary: function (p) {
        return String.raw`本讲「${p.title}」的解题流程：**辨类型 → 写方程 → 求通解 → 代初值**。

先分离变量或写特征方程；一阶线性方程记牢积分因子；高阶方程按特征根分类讨论。`;
      }
    }
  };

  function stageSlice(stage, examples) {
    if (stage === 'concept') return examples.slice(0, 3);
    if (stage === 'basics') return examples.slice(2, 4);
    return examples.slice(3, 5);
  }

  function buildLesson(pointId, stage) {
    const p = pointMap.get(pointId);
    if (!p) throw new Error('未知知识点：' + pointId);
    const t = T[p.family] || T.foundation;
    const note = (window.TOPIC_NOTES && window.TOPIC_NOTES[p.id]) || null;
    const ex = stageSlice(stage, t.examples(p));
    const noteExample = note && note.example ? [note.example] : [];
    const pitfalls = note && note.pitfall ? [note.pitfall].concat(t.pitfalls(p)) : t.pitfalls(p);
    if (stage === 'concept') {
      const parts = ['## 概念与定义', t.definition(p)];
      if (note && note.idea) parts.push('### 本讲核心\n\n' + note.idea);
      parts.push('### 基础公式', list(note && note.formula ? [note.formula].concat(t.formulas(p)) : t.formulas(p)));
      parts.push('### 例题', examplesBlock(noteExample.concat(ex)));
      parts.push('### 易错点', list(pitfalls));
      return parts.join('\n\n');
    }
    if (stage === 'basics') {
      const parts = ['## 性质与常用结论', t.properties(p)];
      if (note && note.idea) parts.push('### 本讲核心\n\n' + note.idea);
      if (note && note.formula) parts.push('### 关键公式', list([note.formula]));
      parts.push('### 深化例题', examplesBlock(noteExample.concat(ex)));
      parts.push('### 易错点', list(pitfalls));
      return parts.join('\n\n');
    }
    const parts = ['## 进阶定理与公式结论', t.theorems(p)];
    if (note && note.formula) parts.push('### 关键公式', list([note.formula]));
    parts.push('### 进阶例题', examplesBlock(noteExample.concat(ex)));
    return parts.join('\n\n');
  }

  function buildSummary(pointId) {
    const p = pointMap.get(pointId);
    const t = T[p.family] || T.foundation;
    const note = (window.TOPIC_NOTES && window.TOPIC_NOTES[p.id]) || null;
    const pitfalls = note && note.pitfall ? [note.pitfall].concat(t.pitfalls(p)) : t.pitfalls(p);
    const parts = ['## 本讲总结', t.summary(p)];
    if (note && note.takeaway) parts.push('### 一句话抓住\n\n' + note.takeaway);
    parts.push('### 易错点回顾', list(pitfalls));
    return parts.join('\n\n');
  }

  function rand(seed) {
    let s = (seed >>> 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function prepare(item, seed) {
    const rnd = rand(seed);
    const opts = item.options.map(function (text, i) { return { text: text, ok: i === item.answer }; });
    for (let i = opts.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = opts[i];
      opts[i] = opts[j];
      opts[j] = tmp;
    }
    return {
      stem: item.stem,
      options: opts.map(function (o) { return o.text; }),
      answer: opts.findIndex(function (o) { return o.ok; }),
      hint: item.hint,
      solution: item.solution,
      error: item.error
    };
  }

  function lessonExampleTexts(pointId, stage) {
    const p = pointMap.get(pointId);
    if (!p) return [];
    const t = T[p.family] || T.foundation;
    const note = window.TOPIC_NOTES && window.TOPIC_NOTES[p.id];
    const ex = stageSlice(stage, t.examples(p));
    return (note && note.example ? [note.example] : []).concat(ex).map(function (e) { return e.q; });
  }

  function buildQuiz(pointId, stage, count, usedStems, seedBase, options) {
    const p = pointMap.get(pointId);
    const bank = (window.MathBanks && window.MathBanks[p.family]) || {};
    const used = new Set(usedStems || []);
    const examples = lessonExampleTexts(pointId, stage);
    const history = window.QuestionHistory;
    const quizStages = ['concept', 'basics', 'deepen'];
    const requested = (options && Array.isArray(options.stages) && options.stages.length)
      ? options.stages.slice()
      : [stage].concat(quizStages);
    const order = [];
    requested.forEach(function (s) {
      if (quizStages.indexOf(s) >= 0 && order.indexOf(s) === -1) order.push(s);
    });
    if (quizStages.indexOf(stage) >= 0 && order.indexOf(stage) === -1) order.unshift(stage);
    const pool = [];
    order.forEach(function (s) {
      (bank[s] || []).forEach(function (item) {
        if (used.has(item.stem)) return;
        if (pool.some(function (x) { return x.stem === item.stem; })) return;
        pool.push(item);
      });
    });
    const exampleSafe = pool.filter(function (item) {
      return !history || !history.isSimilarToTexts(item.stem, examples, 0.3);
    });
    const fresh = exampleSafe.filter(function (item) {
      return !history || !history.isSimilarToHistory(item.stem, 0.3);
    });
    const ordered = fresh.concat(exampleSafe.filter(function (item) {
      return !fresh.some(function (x) { return x.stem === item.stem; });
    }));
    const chosen = ordered.slice();
    if (chosen.length < count) {
      pool.forEach(function (item) {
        if (chosen.length >= count) return;
        if (chosen.some(function (x) { return x.stem === item.stem; })) return;
        chosen.push(item);
      });
    }
    return chosen.slice(0, count).map(function (item, i) {
      const prepared = prepare(item, (seedBase || 17) + i * 29 + p.no);
      prepared.id = p.id + '-' + stage + '-' + i + '-' + (seedBase || 0);
      prepared.type = 'choice';
      prepared.focus = !!(options && options.focus);
      return prepared;
    });
  }

  function buildHomework(pointId) {
    const p = pointMap.get(pointId);
    const bank = (window.MathBanks && window.MathBanks[p.family]) || {};
    return (bank.homework || []).slice(0, 2).map(function (item, i) {
      return { id: p.id + '-hw-' + i, type: 'proof', stem: item.stem, hint: item.hint, solution: item.solution };
    });
  }

  window.MathKnowledge = {
    chapters: chapters,
    points: points,
    totalChapters: chapters.length,
    totalSections: chapters.reduce(function (n, c) { return n + c.sections.length; }, 0),
    totalPoints: points.length,
    getPoint: function (id) { return pointMap.get(id) || null; },
    breadcrumb: function (id) {
      const p = pointMap.get(id);
      return p ? (p.chapter + ' / ' + p.section) : '';
    },
    path: function (id) {
      const p = pointMap.get(id);
      return p ? (p.chapter + ' / ' + p.section + ' / ' + p.title) : '';
    },
    buildLesson: buildLesson,
    buildSummary: buildSummary,
    buildQuiz: buildQuiz,
    buildHomework: buildHomework,
    keyFormulas: function (id) {
      const p = pointMap.get(id);
      if (!p) return [];
      const t = T[p.family] || T.foundation;
      return t.formulas(p).slice(0, 3);
    },
    overview: function (id) {
      const p = pointMap.get(id);
      if (!p) return { summary: '', pitfalls: [] };
      const t = T[p.family] || T.foundation;
      return {
        summary: p.title + '：' + p.chapter + ' / ' + p.section,
        pitfalls: t.pitfalls(p)
      };
    },
    familyOf: function (id) { const p = pointMap.get(id); return p ? p.family : ''; }
  };
})();