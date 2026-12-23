/* 第四章逐知识点精讲补充：常微分方程与线性微分方程组。 */
(function (root) {
  'use strict';
  root.TOPIC_NOTES = Object.assign(root.TOPIC_NOTES || {}, {
    p70: {
      idea: String.raw`微分方程是含未知函数及其导数的方程；通解含与阶数相同个数的独立常数，初始条件用于确定特解。`,
      formula: String.raw`$n$ 阶方程通解含 $n$ 个独立常数；代入初始条件可确定特解。`,
      example: { q: String.raw`说明 $y'=2x$ 的通解与满足 $y(0)=1$ 的特解。`, a: String.raw`通解 $y=x^2+C$；代入 $y(0)=1$ 得 $C=1$，特解 $y=x^2+1$。` },
      pitfall: String.raw`通解中常数个数与阶数不一致；忘记用初始条件确定常数。`,
      takeaway: String.raw`先辨阶数，再求通解，最后代初值。`,
    },
    p71: {
      idea: String.raw`可分离变量方程把含 $y$ 与含 $x$ 的项分到两边，再分别积分；注意检查 $g(y)=0$ 的常数解。`,
      formula: String.raw`$\frac{dy}{dx}=f(x)g(y)\Rightarrow\frac{dy}{g(y)}=f(x)dx$（$g(y)\ne0$）`,
      example: { q: String.raw`求 $y'=2x$ 的通解。`, a: String.raw`$dy=2x\,dx$，积分得 $y=x^2+C$。` },
      pitfall: String.raw`分离时漏掉 $g(y)=0$ 的常数解；积分后忘记加常数。`,
      takeaway: String.raw`分离变量后两边积分，再单独检查零解。`,
    },
    p72: {
      idea: String.raw`一阶线性方程 $y'+P(x)y=Q(x)$ 用积分因子把左边化为一个乘积的导数。`,
      formula: String.raw`$\mu(x)=e^{\int Pdx}$，$y=e^{-\int Pdx}\left(\int Qe^{\int Pdx}dx+C\right)$`,
      example: { q: String.raw`求 $y'+y=e^{-x}$ 的通解。`, a: String.raw`积分因子 $e^x$，$(e^xy)'=1$，故 $y=(x+C)e^{-x}$。` },
      pitfall: String.raw`积分因子的指数符号写反；把齐次解当作非齐次通解。`,
      takeaway: String.raw`一阶线性：先算积分因子，再把左边合成一个导数。`,
    },
    p73: {
      idea: String.raw`变量代换把非线性方程化为可分离或线性方程；齐次方程常用 $y=vx$，伯努利方程常用 $z=y^{1-n}$。`,
      formula: String.raw`齐次方程 $y'=f(y/x)$ 令 $y=vx$，则 $y'=v+xv'$。`,
      example: { q: String.raw`解 $y'=(x+y)/x$。`, a: String.raw`$y'=1+y/x$，令 $y=vx$，得 $v+xv'=1+v$，即 $v'=1/x$，$v=\ln|x|+C$，故 $y=x\ln|x|+Cx$。` },
      pitfall: String.raw`代换后忘记 $y'=v+xv'$ 中的 $xv'$ 项；漏掉绝对值与常数。`,
      takeaway: String.raw`先识别方程类型，再选代换；代换后要完整改写导数。`,
    },
    p74: {
      idea: String.raw`可降阶方程通过代换降低阶数：$y''=f(x)$ 直接积分两次；$y''=f(x,y')$ 令 $p=y'$。`,
      formula: String.raw`$y''=f(x)\Rightarrow y'=\int f(x)dx+C_1$，$y=\int y'dx+C_2$。`,
      example: { q: String.raw`求 $y''=6x$ 的通解。`, a: String.raw`$y'=3x^2+C_1$，$y=x^3+C_1x+C_2$。` },
      pitfall: String.raw`积分时漏掉一个常数；代换后没有回代。`,
      takeaway: String.raw`每降一阶就多一个常数，最后回代原变量。`,
    },
    p75: {
      idea: String.raw`微分方程建模把变化率写成当前状态的函数；指数增长/衰减是最基本的模型。`,
      formula: String.raw`$y'=ky$ 的通解 $y=Ce^{kt}$；$k>0$ 增长，$k<0$ 衰减。`,
      example: { q: String.raw`某种细菌数量满足 $N'=0.5N$，$N(0)=100$，求 $N(t)$。`, a: String.raw`$N=Ce^{0.5t}$，由 $N(0)=100$ 得 $N=100e^{0.5t}$。` },
      pitfall: String.raw`把增长率常数与初始值混淆；忘记用初始条件确定 $C$。`,
      takeaway: String.raw`建模先写变化率，再解方程，最后代初值。`,
    },
    p76: {
      idea: String.raw`高阶线性方程的解具有叠加结构；齐次方程的解空间是向量空间，非齐次通解由齐次通解加一个特解组成。`,
      formula: String.raw`$y''+\omega^2y=0$ 的通解 $y=C_1\cos\omega x+C_2\sin\omega x$。`,
      example: { q: String.raw`求 $y''+4y=0$ 的通解。`, a: String.raw`特征根 $\pm2i$，故 $y=C_1\cos2x+C_2\sin2x$。` },
      pitfall: String.raw`把非齐次方程的通解写成齐次通解；忽略复根对应的三角函数形式。`,
      takeaway: String.raw`先解齐次，再找非齐次特解；线性方程的解可以叠加。`,
    },
    p77: {
      idea: String.raw`非齐次线性方程的通解 = 齐次通解 + 非齐次特解；任意两个齐次解线性组合仍是齐次解。`,
      formula: String.raw`$y=y_h+y_p$；$y_h=C_1y_1+C_2y_2$（$y_1,y_2$ 线性无关）。`,
      example: { q: String.raw`已知 $y_1=e^x,y_2=e^{2x}$ 是 $y''-3y'+2y=0$ 的基础解系，写出通解。`, a: String.raw`$y=C_1e^x+C_2e^{2x}$。` },
      pitfall: String.raw`把两个线性相关的解当作基础解系；漏掉特解。`,
      takeaway: String.raw`先找齐次基础解系，再加一个非齐次特解。`,
    },
    p78: {
      idea: String.raw`常系数齐次线性方程用特征方程求通解；特征根分相异实根、重根、共轭复根三种情况。`,
      formula: String.raw`$y''+py'+qy=0$ 的特征方程 $r^2+pr+q=0$；相异实根 $C_1e^{r_1x}+C_2e^{r_2x}$，重根 $(C_1+C_2x)e^{rx}$，复根 $e^{\alpha x}(C_1\cos\beta x+C_2\sin\beta x)$。`,
      example: { q: String.raw`求 $y''-3y'+2y=0$ 的通解。`, a: String.raw`特征根 $1,2$，故 $y=C_1e^x+C_2e^{2x}$。` },
      pitfall: String.raw`重根时仍写两个相同指数解；复根时漏掉 $e^{\alpha x}$。`,
      takeaway: String.raw`先写特征方程，再按根的类型套通解形式。`,
    },
    p79: {
      idea: String.raw`常系数非齐次方程用待定系数法找特解；右端项类型决定特解形式，遇到与齐次解重复时要乘 $x$。`,
      formula: String.raw`$y''+py'+qy=P_m(x)e^{\lambda x}$ 时特解设为 $x^kQ_m(x)e^{\lambda x}$，$k$ 为 $\lambda$ 作为特征根的重数。`,
      example: { q: String.raw`求 $y''-y=e^x$ 的一个特解。`, a: String.raw`$e^x$ 对应特征根 $1$，设 $y_p=axe^x$，代入得 $a=\frac12$，故 $y_p=\frac12xe^x$。` },
      pitfall: String.raw`未判断共振而漏乘 $x$；待定系数代入后方程整理错误。`,
      takeaway: String.raw`非齐次特解先看右端类型，再检查是否与齐次解共振。`,
    },
    p80: {
      idea: String.raw`变系数线性方程一般没有初等解法；Euler 方程可通过 $x=e^t$ 化为常系数方程。`,
      formula: String.raw`$x^2y''+axy'+by=0$ 令 $x=e^t$，化为 $(D(D-1)+aD+b)y=0$。`,
      example: { q: String.raw`解 $x^2y''-2y=0$（$x>0$）。`, a: String.raw`令 $x=e^t$，特征方程 $r(r-1)-2=0$，$r=2,-1$，故 $y=C_1x^2+C_2x^{-1}$。` },
      pitfall: String.raw`换元后忘记 $y'$、$y''$ 的链式变换；忽略 $x>0$ 的定义域。`,
      takeaway: String.raw`Euler 方程用 $x=e^t$ 化常系数，最后回代 $t=\ln x$。`,
    },
    p81: {
      idea: String.raw`线性微分方程组用向量和矩阵统一表示：$\\mathbf{x}'=A\\mathbf{x}+\\mathbf{b}$；解的结构与单个方程类似。`,
      formula: String.raw`$\mathbf{x}'=A\mathbf{x}$，其中 $\mathbf{x}=(x_1,\dots,x_n)^T$；$A$ 为系数矩阵。`,
      example: { q: String.raw`把 $x'=x+2y,y'=3x+4y$ 写成矩阵形式。`, a: String.raw`$\begin{pmatrix}x\\y\end{pmatrix}'=\begin{pmatrix}1&2\\3&4\end{pmatrix}\begin{pmatrix}x\\y\end{pmatrix}$。` },
      pitfall: String.raw`矩阵元素排列与方程变量顺序不一致；把非齐次项漏掉。`,
      takeaway: String.raw`方程组先写成矩阵形式，再研究特征值。`,
    },
    p82: {
      idea: String.raw`齐次线性方程组的解空间由基础解矩阵张成；非齐次通解 = 齐次通解 + 特解。`,
      formula: String.raw`$\mathbf{x}_h=\Phi(t)\mathbf{C}$，$\Phi'=A\Phi$；$\mathbf{x}=\Phi(t)\mathbf{C}+\mathbf{x}_p$。`,
      example: { q: String.raw`若 $x'=x,y'=2y$，写出基础解矩阵。`, a: String.raw`$\Phi(t)=\begin{pmatrix}e^t&0\\0&e^{2t}\end{pmatrix}$。` },
      pitfall: String.raw`基础解矩阵的列不是线性无关解；忘记非齐次特解。`,
      takeaway: String.raw`先找 $n$ 个线性无关解组成基础解矩阵，再加特解。`,
    },
    p83: {
      idea: String.raw`常系数齐次线性方程组用矩阵特征值求通解；相异实特征值对应指数解，复特征值对应三角解。`,
      formula: String.raw`$\mathbf{x}'=A\mathbf{x}$：$A\mathbf{v}=\lambda\mathbf{v}$ 时 $\mathbf{x}=e^{\lambda t}\mathbf{v}$ 是解。`,
      example: { q: String.raw`解 $x'=x,y'=2y$。`, a: String.raw`$x=C_1e^t,y=C_2e^{2t}$。` },
      pitfall: String.raw`特征向量求错；重特征值时仍只写一个指数解。`,
      takeaway: String.raw`先求特征值与特征向量，再按实/复/重根组合通解。`,
    },
    p84: {
      idea: String.raw`非齐次线性方程组用常数变易法或待定系数法求特解；通解为齐次通解加特解。`,
      formula: String.raw`$\mathbf{x}'=A\mathbf{x}+\mathbf{f}(t)$；$\mathbf{x}=\Phi(t)\mathbf{C}+\mathbf{x}_p(t)$。`,
      example: { q: String.raw`解 $x'=x+1$。`, a: String.raw`齐次 $x_h=Ce^t$，特解 $x_p=-1$，故 $x=Ce^t-1$。` },
      pitfall: String.raw`忘记非齐次项；特解形式与齐次解共振时未乘 $t$。`,
      takeaway: String.raw`先齐次、再特解、最后叠加。`,
    },
    p85: {
      idea: String.raw`微分方程组常用于描述多个相互影响的量，例如捕食者-猎物、药物代谢、耦合振动。`,
      formula: String.raw`$\mathbf{x}'=A\mathbf{x}$ 的解由特征值与特征向量决定；初值决定常数。`,
      example: { q: String.raw`两室药物浓度满足 $x'=-x,y'=x-2y$，说明其耦合关系。`, a: String.raw`第二室受第一室输入影响，第一室独立衰减；可写成矩阵形式后求特征值。` },
      pitfall: String.raw`建模时符号方向写反；忘记初值条件。`,
      takeaway: String.raw`应用建模先列守恒/变化关系，再用矩阵方法求解。`,
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);