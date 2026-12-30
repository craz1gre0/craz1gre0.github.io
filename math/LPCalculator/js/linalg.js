// linalg.js
// 線性代數工具（講義 1-1 ～ 2-4）
// 全部用分數（BigInt）精確計算，不會出現 0.30000000004 這種誤差；列運算的每一步都記錄下來。

// ---------- 分數 ----------
function bgcd(a, b) { if (a < 0n) a = -a; if (b < 0n) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }

function Fraction(n, d) {
  if (d === undefined) d = 1n;
  if (d < 0n) { n = -n; d = -d; }
  var g = bgcd(n, d) || 1n;
  this.n = n / g; this.d = d / g;
}
Fraction.from = function (v) {
  if (v instanceof Fraction) return v;
  var s = String(v).trim();
  var m = /^([+-]?\d+)\/(\d+)$/.exec(s);
  if (m) return new Fraction(BigInt(m[1]), BigInt(m[2]));
  m = /^([+-]?)(\d*)(?:\.(\d+))?$/.exec(s);
  if (!m || (m[2] === '' && !m[3])) throw new Error('看不懂的數字：' + s);
  var dec = m[3] || '', den = 10n ** BigInt(dec.length);
  var num = BigInt((m[2] || '0') + dec);
  return new Fraction(m[1] === '-' ? -num : num, den);
};
Fraction.prototype = {
  add: function (o) { return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d); },
  sub: function (o) { return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d); },
  mul: function (o) { return new Fraction(this.n * o.n, this.d * o.d); },
  div: function (o) { return new Fraction(this.n * o.d, this.d * o.n); },
  neg: function () { return new Fraction(-this.n, this.d); },
  isZero: function () { return this.n === 0n; },
  isOne: function () { return this.n === 1n && this.d === 1n; },
  toNumber: function () { return Number(this.n) / Number(this.d); },
  toString: function () { return this.d === 1n ? String(this.n) : this.n + '/' + this.d; }
};
var F0 = new Fraction(0n), F1 = new Fraction(1n);

// ---------- 矩陣工具 ----------
// 每列一行；數字用空白或逗號分開；可用分數 2/3 或小數 0.15
function laParse(text) {
  var rows = String(text).trim().split(/\n|;/).map(function (r) { return r.trim(); }).filter(Boolean);
  var M = rows.map(function (r) { return r.split(/[\s,]+/).filter(Boolean).map(Fraction.from); });
  if (!M.length) throw new Error('矩陣是空的');
  M.forEach(function (r) { if (r.length !== M[0].length) throw new Error('每一列的數字個數要一樣'); });
  return M;
}
// 用空白行分開的多個矩陣（連乘用）
function laParseList(text) {
  return String(text).trim().split(/\n\s*\n/).map(laParse);
}
function laCopy(M) { return M.map(function (r) { return r.slice(); }); }
function laIdentity(n) { var I = []; for (var i = 0; i < n; i++) { I.push([]); for (var j = 0; j < n; j++) I[i].push(i === j ? F1 : F0); } return I; }
function laMul(A, B) {
  if (A[0].length !== B.length) throw new Error('矩陣乘法維度不合：' + A.length + '×' + A[0].length + ' 乘 ' + B.length + '×' + B[0].length);
  return A.map(function (r) {
    return B[0].map(function (_, j) { return r.reduce(function (s, a, k) { return s.add(a.mul(B[k][j])); }, F0); });
  });
}
function laAdd(A, B) { return A.map(function (r, i) { return r.map(function (a, j) { return a.add(B[i][j]); }); }); }
function laHcat(A, B) { return A.map(function (r, i) { return r.concat(B[i]); }); }

// Gauss-Jordan 化成 RREF，記錄每一步列運算
// 回傳 { R, pivots: [欄], steps: [{ ops: [文字], M }] }
function laRREF(M0, ncols) {
  var M = laCopy(M0), m = M.length, n = ncols === undefined ? M[0].length : ncols;
  var steps = [], pivots = [], r = 0;
  function R(i) { return '<i>R</i><sub>' + (i + 1) + '</sub>'; }
  for (var c = 0; c < n && r < m; c++) {
    var p = -1;
    for (var i = r; i < m; i++) if (!M[i][c].isZero()) { p = i; break; }
    if (p < 0) continue;
    var ops = [];
    if (p !== r) { var t = M[p]; M[p] = M[r]; M[r] = t; ops.push(R(p) + ' ↔ ' + R(r)); }
    var pv = M[r][c];
    if (!pv.isOne()) { M[r] = M[r].map(function (a) { return a.div(pv); }); ops.push('(' + laFmt(F1.div(pv)) + ')' + R(r) + ' → ' + R(r)); }
    if (ops.length) steps.push({ ops: ops, M: laCopy(M), pivot: [r, c] });
    ops = [];
    for (i = 0; i < m; i++) {
      if (i === r || M[i][c].isZero()) continue;
      var f = M[i][c];
      M[i] = M[i].map(function (a, j) { return a.sub(f.mul(M[r][j])); });
      var fs = f.n < 0n ? ' + ' + laFmt(f.neg()) : ' − ' + laFmt(f);
      ops.push(R(i) + fs.replace(/ 1$/, ' ') + R(r) + ' → ' + R(i));
    }
    if (ops.length) steps.push({ ops: ops, M: laCopy(M), pivot: [r, c] });
    pivots.push(c); r++;
  }
  return { R: M, pivots: pivots, steps: steps };
}

function laDet(A) {
  var M = laCopy(A), n = M.length, det = F1;
  for (var c = 0; c < n; c++) {
    var p = -1;
    for (var i = c; i < n; i++) if (!M[i][c].isZero()) { p = i; break; }
    if (p < 0) return F0;
    if (p !== c) { var t = M[p]; M[p] = M[c]; M[c] = t; det = det.neg(); }
    det = det.mul(M[c][c]);
    for (i = c + 1; i < n; i++) {
      var f = M[i][c].div(M[c][c]);
      if (!f.isZero()) M[i] = M[i].map(function (a, j) { return a.sub(f.mul(M[c][j])); });
    }
  }
  return det;
}

// 解 Ax = b：唯一解 / 無限多解（參數式）/ 無解
function laSolveSystem(A, b) {
  var n = A[0].length;
  var rr = laRREF(laHcat(A, b), n);
  var R = rr.R, piv = rr.pivots, rank = piv.length;
  var augRank = R.filter(function (row) { return row.some(function (a) { return !a.isZero(); }); }).length;
  var res = { steps: rr.steps, R: R, pivots: piv, rank: rank, augRank: augRank, n: n };
  if (augRank > rank) { res.kind = 'none'; return res; }
  var free = [];
  for (var j = 0; j < n; j++) if (piv.indexOf(j) < 0) free.push(j);
  var nb = b[0].length;
  // 特解：自由變數 = 0
  var xp = []; for (j = 0; j < n; j++) { xp.push([]); for (var k = 0; k < nb; k++) xp[j].push(F0); }
  piv.forEach(function (c, i) { for (var k = 0; k < nb; k++) xp[c][k] = R[i][n + k]; });
  res.particular = xp;
  res.free = free;
  // 齊次解的基底：每個自由變數一個向量
  res.basis = free.map(function (fj) {
    var v = []; for (var j = 0; j < n; j++) v.push(F0);
    v[fj] = F1;
    piv.forEach(function (c, i) { v[c] = R[i][fj].neg(); });
    return v;
  });
  res.kind = free.length ? 'infinite' : 'unique';
  return res;
}

// ---------- 主入口 ----------
// op：rref / solve / inverse / AinvB / span / independence / multiply / power / adjacency
function laRun(op, A, B, k) {
  k = Math.max(1, Math.min(50, parseInt(k) || 1));
  var m = A.length, n = A[0].length, r;
  function needSquare() { if (m !== n) throw new Error('A 必須是方陣（目前 ' + m + '×' + n + '）'); }
  function needB(rows) { if (!B) throw new Error('這個功能需要第二個矩陣或向量'); if (rows !== undefined && B.length !== rows) throw new Error('第二個矩陣的列數要等於 ' + rows); }
  switch (op) {
    case 'rref':
      r = laRREF(A); r.rank = r.pivots.length; r.nullity = n - r.rank; return r;
    case 'solve':
      needB(m); return laSolveSystem(A, B);
    case 'inverse':
      needSquare();
      r = laRREF(laHcat(A, laIdentity(n)), n);
      r.det = laDet(A);
      r.invertible = r.pivots.length === n;
      if (r.invertible) r.inverse = r.R.map(function (row) { return row.slice(n); });
      return r;
    case 'AinvB':
      needSquare(); needB(n);
      r = laRREF(laHcat(A, B), n);
      r.invertible = r.pivots.length === n;
      if (r.invertible) r.X = r.R.map(function (row) { return row.slice(n); });
      return r;
    case 'span':
      needB(m);
      if (B[0].length !== 1) throw new Error('v 要是一個行向量（每列一個數字）');
      r = laSolveSystem(A, B);
      r.inSpan = r.kind !== 'none';
      return r;
    case 'independence':
      r = laRREF(A); r.rank = r.pivots.length;
      r.independent = r.rank === n;
      // 行對應定理：非樞紐行 = 樞紐行的線性組合，係數就是 RREF 該行的數字
      r.combos = [];
      for (var j = 0; j < n; j++) {
        if (r.pivots.indexOf(j) >= 0) continue;
        r.combos.push({ col: j, coef: r.pivots.map(function (pc, i) { return { col: pc, c: r.R[i][j] }; }).filter(function (t) { return !t.c.isZero(); }) });
      }
      return r;
    case 'multiply':
      needB(); return { C: laMul(A, B) };
    case 'power':
      needSquare(); needB(n);
      var states = [B];
      for (var t = 1; t <= k; t++) states.push(laMul(A, states[t - 1]).map(function (row) { return [row[0]]; }));
      return { states: states.map(function (s) { return s.map(function (row) { return row[0]; }); }), k: k };
    case 'adjacency':
      needSquare();
      var P = A, S = A, pows = [A];
      for (t = 2; t <= k; t++) { P = laMul(P, A); pows.push(P); S = laAdd(S, P); }
      return { pows: pows, S: S, k: k };
  }
  throw new Error('未知的運算：' + op);
}

// ---------- 範例（講義） ----------
var LA_OPS = {
  rref: { label: '列運算化簡 RREF（高斯-喬登消去法）', b: null },
  solve: { label: '解聯立方程式 Ax = b', b: '右側向量 b（每列一個數字）' },
  inverse: { label: '反矩陣 A⁻¹（[A | I] 化簡）', b: null },
  AinvB: { label: '直接計算 A⁻¹B（[A | B] 化簡）', b: '矩陣 B' },
  span: { label: 'v 是否在 Span(S) 中（S 的向量放在 A 的各行）', b: '向量 v（每列一個數字）' },
  independence: { label: '線性獨立判斷 / 行對應定理（向量放在 A 的各行）', b: null },
  multiply: { label: '矩陣乘法（可連乘：A 欄用空白行分開多個矩陣）', b: '右乘的矩陣或向量（可空白）' },
  power: { label: '遞推 xₖ = A xₖ₋₁（馬可夫鏈、Leslie 族群模型）', b: '初始向量 x₀', k: '期數 k' },
  adjacency: { label: '鄰接矩陣 Aᵏ 與可達矩陣 A + A² + … + Aᵏ', b: null, k: '步數 k' }
};

var LA_EXAMPLES = {
  sys: { title: '1-4 高斯消去法：x + y − z = 2、2x + 3y + z = 8、x − y + 2z = 3', op: 'solve', A: '1 1 -1\n2 3 1\n1 -1 2', B: '2\n8\n3', desc: '唯一解 (x, y, z) = (2, 1, 1)。' },
  nosol: { title: '1-4 無解：第三式改成 3x + 4y = 11', op: 'solve', A: '1 1 -1\n2 3 1\n3 4 0', B: '2\n8\n11', desc: '前兩式相加得 3x + 4y = 10，和第三式矛盾 → rank(A) < rank([A|b])，方程組不一致（inconsistent）。' },
  inf: { title: '1-4 無限多解：基本變數與自由變數', op: 'solve', A: '1 -3 0 2 0\n0 0 1 6 0\n0 0 0 0 1\n0 0 0 0 0', B: '7\n9\n2\n0', desc: 'x₂、x₄ 是自由變數，解寫成向量形式 x = p + s·v₁ + t·v₂。' },
  inv: { title: '2-4 反矩陣：[A | I] → [I | A⁻¹]', op: 'inverse', A: '1 2 3\n2 5 6\n3 4 8', desc: '講義答案 A⁻¹ = [[−16, 4, 3], [−2, 1, 0], [7, −2, −1]]。' },
  ainvb: { title: '2-4 直接計算 A⁻¹B：[A | B] → [I | A⁻¹B]', op: 'AinvB', A: '1 2 1\n2 5 1\n2 4 1', B: '2 -1\n1 3\n0 2', desc: '不必先算出 A⁻¹，一次化簡就得到 A⁻¹B = [[−4, 1], [1, 1], [4, −4]]。' },
  tea: { title: '1-6 Span：手搖飲風味調配（紅茶、奶茶、果茶）', op: 'span', A: '5 1 0\n1 4 1\n0 1 4', B: '12\n8\n9', desc: '三種基底飲料 u₁ = (5,1,0)、u₂ = (1,4,1)、u₃ = (0,1,4)，能不能調出風味 v = (12, 8, 9)？' },
  spanslide: { title: '1-6 Span 講義例題（含勘誤）', op: 'span', A: '1 1 1\n2 -1 -2\n1 1 -1\n1 8 5', B: '0\n-1\n5\n3', desc: '依題目數據 rank([A|v]) = 4 > rank(A) = 3，v 不在 Span(S) 中；投影片的 RREF 與數據不一致。' },
  indep: { title: '1-7 線性獨立練習：S = {(−1,0,2,1), (1,1,−1,−1), (0,2,−1,1), (−1,3,1,2)}', op: 'independence', A: '-1 1 0 -1\n0 1 2 3\n2 -1 -1 1\n1 -1 1 2', desc: '把四個向量放在 A 的各行，RREF 的樞紐數 = 向量個數就線性獨立。' },
  colcorr: { title: '2-3 行對應定理：找出多餘的向量', op: 'independence', A: '1 2 -1 2 1 2\n-1 -2 1 2 3 6\n2 4 -3 2 0 3\n-3 -6 2 0 3 9', desc: 'RREF 的非樞紐行告訴我們原矩陣哪幾行是其他行的線性組合，以及組合係數。' },
  markov: { title: '1-2 馬可夫鏈：Apple / Samsung / 小米市占率', op: 'power', A: '0.8 0.1 0.15\n0.15 0.75 0.2\n0.05 0.15 0.65', B: '500000\n300000\n200000', k: 3, desc: '轉移矩陣的每一行加總為 1。一年後 (460000, 340000, 200000)。' },
  leslie: { title: '2-2 Leslie 族群模型（三個年齡層）', op: 'power', A: '0 2 1\n0.4 0 0\n0 0.5 0', B: '1000\n1000\n1000', k: 10, desc: '第一列是生育率、次對角線是存活率。p₁ = (3000, 400, 500)，p₁₀ ≈ (1987, 851, 387)。' },
  traffic: { title: '2-2 交通流量：w = C B A x', op: 'multiply', A: '1 0.3 0\n0 0.2 0\n0 0.35 0.7\n0 0.15 0.3\n\n0.5 0 0\n0.5 1 0.6\n0 0 0.4\n\n0.3 0\n0.14 0\n0.56 1', B: '1000\n2000', desc: '三個路口的分流矩陣連乘，再乘上入口車流 x = (1000, 2000)。答案 w ≈ (697.8, 365.2, 1355.9, 581.1)。' },
  adj: { title: '2-2 鄰接矩陣：兩步可達的路徑數', op: 'adjacency', A: '0 0 1\n0 0 1\n1 1 0', k: 2, desc: 'A² 的 (i, j) 元素 = 從 i 走兩步到 j 的路徑數；S = A + A² 不為 0 的位置代表兩步內可達。' }
};

// ---------- 顯示 ----------
function laFmt(f) {
  if (f.d === 1n) return String(f.n).replace('-', '−');
  return (f.n < 0n ? '−' : '') + '<span class="frac"><sup>' + (f.n < 0n ? -f.n : f.n) + '</sup>⁄<sub>' + f.d + '</sub></span>';
}
function laDec(f, dp) { var v = f.toNumber(), p = Math.pow(10, dp === undefined ? 4 : dp); return String(Math.round(v * p) / p).replace('-', '−'); }

// 顯示矩陣；bar = 增廣線位置；pivot = [列, 欄] 標示樞紐
function laMatHTML(M, opt) {
  opt = opt || {};
  var h = '<table class="mat' + (opt.bar ? ' aug' : '') + '">';
  M.forEach(function (row, i) {
    h += '<tr>';
    row.forEach(function (a, j) {
      var cls = [];
      if (opt.bar && j === opt.bar) cls.push('bar');
      if (opt.pivot && opt.pivot[0] === i && opt.pivot[1] === j) cls.push('pv');
      if (opt.hl && opt.hl.indexOf(j) >= 0) cls.push('hl');
      h += '<td' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>' + (opt.dec ? laDec(a, opt.dec) : laFmt(a)) + '</td>';
    });
    h += '</tr>';
  });
  return h + '</table>';
}
function laVecHTML(v, dec) { return laMatHTML(v.map(function (a) { return [a]; }), { dec: dec }); }

function laStepsHTML(steps, bar) {
  if (!steps.length) return '<p class="note">矩陣已經是 RREF，不需要列運算。</p>';
  var h = '<details class="la-steps"' + (steps.length <= 8 ? ' open' : '') + '><summary>列運算過程（' + steps.length + ' 步）</summary><div class="la-steplist">';
  steps.forEach(function (s, i) {
    h += '<div class="la-step"><div class="la-op">' + (i + 1) + '. ' + s.ops.join('<br>') + '</div>' + laMatHTML(s.M, { bar: bar, pivot: s.pivot }) + '</div>';
  });
  return h + '</div></details>';
}

function laXName(j) { return '<i>x</i><sub>' + (j + 1) + '</sub>'; }

function laResultHTML(op, A, B, r) {
  var n = A[0].length, h = '';
  switch (op) {
    case 'rref':
      h += '<h3>RREF</h3>' + laMatHTML(r.R, { hl: r.pivots });
      h += '<p>樞紐欄：' + r.pivots.map(function (c) { return '第 ' + (c + 1) + ' 欄'; }).join('、') + '　rank(A) = <b>' + r.rank + '</b>，nullity = ' + n + ' − ' + r.rank + ' = <b>' + r.nullity + '</b></p>';
      h += laStepsHTML(r.steps);
      break;
    case 'solve':
      var head = { unique: '唯一解（Unique Solution）', infinite: '無限多解（Infinitely Many Solutions）', none: '無解（Inconsistent）' }[r.kind];
      h += '<div class="msg ' + (r.kind === 'none' ? 'error' : 'ok') + '"><b>' + head + '</b>　rank(A) = ' + r.rank + '，rank([A | b]) = ' + r.augRank + '，變數 ' + n + ' 個</div>';
      h += '<h3>增廣矩陣的 RREF</h3>' + laMatHTML(r.R, { bar: n, hl: r.pivots });
      if (r.kind === 'none') h += '<p>RREF 出現「0 = 非零」的列，方程組不一致，沒有任何解。</p>';
      else if (r.kind === 'unique') h += '<p>' + r.particular.map(function (v, j) { return laXName(j) + ' = <b>' + laFmt(v[0]) + '</b>'; }).join('，') + '</p>';
      else {
        h += '<p>基本變數：' + r.pivots.map(laXName).join('、') + '；自由變數：' + r.free.map(laXName).join('、') + '</p>';
        h += '<p>通解（向量形式）：</p><div class="la-row"><span><b>x</b> =</span>' + laVecHTML(r.particular.map(function (v) { return v[0]; }));
        r.basis.forEach(function (v, i) { h += '<span>+ ' + laXName(r.free[i]) + '</span>' + laVecHTML(v); });
        h += '</div>';
      }
      h += laStepsHTML(r.steps, n);
      break;
    case 'inverse':
      h += '<p>det(A) = <b>' + laFmt(r.det) + '</b></p>';
      if (r.invertible) h += '<div class="msg ok"><b>A 可逆</b>，[A | I] 化簡成 [I | A⁻¹]</div><h3>A⁻¹</h3>' + laMatHTML(r.inverse) +
        '<p class="note">檢查：A × A⁻¹ = I。可逆矩陣定理：A 可逆 ⇔ det(A) ≠ 0 ⇔ rank(A) = n ⇔ Ax = 0 只有零解。</p>';
      else h += '<div class="msg error"><b>A 不可逆（奇異矩陣）</b>：左半邊化不成單位矩陣，rank(A) = ' + r.pivots.length + ' < ' + n + '。</div>';
      h += laStepsHTML(r.steps, n);
      break;
    case 'AinvB':
      if (r.invertible) h += '<div class="msg ok"><b>[A | B] 化簡成 [I | A⁻¹B]</b></div><h3>A⁻¹B</h3>' + laMatHTML(r.X);
      else h += '<div class="msg error"><b>A 不可逆</b>，A⁻¹B 不存在。</div>';
      h += laStepsHTML(r.steps, n);
      break;
    case 'span':
      h += '<div class="msg ' + (r.inSpan ? 'ok' : 'error') + '"><b>' + (r.inSpan ? 'v 在 Span(S) 中' : 'v 不在 Span(S) 中') + '</b>　rank(A) = ' + r.rank + '，rank([A | v]) = ' + r.augRank + '</div>';
      if (r.inSpan) {
        var terms = r.particular.map(function (c, j) { return laFmt(c[0]) + '<b>u</b><sub>' + (j + 1) + '</sub>'; });
        h += '<p><b>v</b> = ' + terms.join(' + ') + (r.kind === 'infinite' ? '　（組合方式不唯一，這是其中一組）' : '') + '</p>';
      } else h += '<p>方程組 c₁u₁ + … + cₖuₖ = v 不一致，找不到任何係數組合。</p>';
      h += '<h3>[A | v] 的 RREF</h3>' + laMatHTML(r.R, { bar: n, hl: r.pivots }) + laStepsHTML(r.steps, n);
      break;
    case 'independence':
      h += '<div class="msg ' + (r.independent ? 'ok' : 'error') + '"><b>' + (r.independent ? '線性獨立（Linearly Independent）' : '線性相依（Linearly Dependent）') + '</b>　rank = ' + r.rank + '，向量個數 = ' + n + '</div>';
      h += '<h3>RREF</h3>' + laMatHTML(r.R, { hl: r.pivots });
      if (!r.independent) {
        h += '<p>樞紐行 ' + r.pivots.map(function (c) { return '<b>a</b><sub>' + (c + 1) + '</sub>'; }).join('、') + ' 構成 Span 的基底；其他向量是多餘的（行對應定理）：</p><ul>';
        r.combos.forEach(function (cb) {
          h += '<li><b>a</b><sub>' + (cb.col + 1) + '</sub> = ' + (cb.coef.map(function (t) { return laFmt(t.c) + '<b>a</b><sub>' + (t.col + 1) + '</sub>'; }).join(' + ') || '0') + '</li>';
        });
        h += '</ul>';
      }
      h += laStepsHTML(r.steps);
      break;
    case 'multiply':
      h += '<h3>乘積（' + r.C.length + '×' + r.C[0].length + '）</h3><div class="la-row">' + laMatHTML(r.C) + '<span>≈</span>' + laMatHTML(r.C, { dec: 1 }) + '</div>';
      break;
    case 'power':
      h += '<h3>各期狀態</h3><table class="result"><tr><th>期數</th>' + r.states[0].map(function (_, i) { return '<th>第 ' + (i + 1) + ' 項</th>'; }).join('') + '<th>合計</th></tr>';
      r.states.forEach(function (s, t) {
        var sum = s.reduce(function (a, b) { return a.add(b); }, F0);
        h += '<tr><td>' + t + '</td>' + s.map(function (v) { return '<td>' + laDec(v, 2) + '</td>'; }).join('') + '<td>' + laDec(sum, 2) + '</td></tr>';
      });
      h += '</table><p class="note">xₖ = A xₖ₋₁ = Aᵏ x₀。轉移矩陣每行加總為 1 時（馬可夫鏈）合計不變；Leslie 矩陣則會讓族群總數成長或衰退。</p>';
      break;
    case 'adjacency':
      h += '<div class="la-row">';
      r.pows.forEach(function (P, i) { h += '<div><p>A' + (i ? '<sup>' + (i + 1) + '</sup>' : '') + '</p>' + laMatHTML(P) + '</div>'; });
      h += '<div><p>S = A' + (r.k > 1 ? ' + … + A<sup>' + r.k + '</sup>' : '') + '</p>' + laMatHTML(r.S) + '</div></div>';
      h += '<p class="note">Aᵏ 的 (i, j) 元素是「從 i 剛好走 k 步到 j」的路徑數；S 中為 0 的位置表示 ' + r.k + ' 步內到不了。</p>';
      break;
  }
  return h;
}

// ---------- 頁面 ----------
function buildLAMenus() {
  var h = '';
  for (var k in LA_OPS) h += '<option value="' + k + '">' + LA_OPS[k].label + '</option>';
  document.getElementById('laOp').innerHTML = h;
  h = '';
  for (k in LA_EXAMPLES) h += '<option value="' + k + '">' + LA_EXAMPLES[k].title + '</option>';
  document.getElementById('laExample').innerHTML = h;
}

function updateLAFields() {
  var o = LA_OPS[document.getElementById('laOp').value];
  document.getElementById('laBBox').style.display = o.b ? '' : 'none';
  document.getElementById('laBLabel').textContent = o.b || '';
  document.getElementById('laKBox').style.display = o.k ? '' : 'none';
  document.getElementById('laKLabel').textContent = o.k || '';
}

function loadLAExample(key) {
  key = key || document.getElementById('laExample').value;
  var ex = LA_EXAMPLES[key];
  document.getElementById('laExample').value = key;
  document.getElementById('laOp').value = ex.op;
  document.getElementById('laA').value = ex.A;
  document.getElementById('laB').value = ex.B || '';
  document.getElementById('laK').value = ex.k || 1;
  document.getElementById('laDesc').innerHTML = ex.desc;
  updateLAFields();
  document.getElementById('laResult').innerHTML = '<p class="note">按下「計算」後顯示結果。</p>';
}

function runLA() {
  var op = document.getElementById('laOp').value, out = document.getElementById('laResult');
  try {
    var t0 = performance.now();
    var As = laParseList(document.getElementById('laA').value);
    var A = As[0];
    if (op === 'multiply') for (var i = 1; i < As.length; i++) A = laMul(A, As[i]);
    else if (As.length > 1) throw new Error('A 欄只能有一個矩陣（連乘只在矩陣乘法使用）');
    var bt = document.getElementById('laB').value.trim();
    var B = LA_OPS[op].b && bt ? laParse(bt) : null;
    var r;
    if (op === 'multiply') r = { C: B ? laMul(A, B) : A };
    else r = laRun(op, A, B, document.getElementById('laK').value);
    var h = '<div class="la-input"><div><p>A（' + A.length + '×' + A[0].length + '）</p>' + laMatHTML(A) + '</div>' +
      (B ? '<div><p>' + (LA_OPS[op].b || '').split('（')[0] + '</p>' + laMatHTML(B) + '</div>' : '') + '</div>';
    h += laResultHTML(op, A, B, r);
    h += '<p class="note">分數精確計算，' + (performance.now() - t0).toFixed(1) + ' ms。</p>';
    out.innerHTML = h;
  } catch (e) {
    out.innerHTML = '<div class="msg error"><b>無法計算</b><br>' + esc(e.message) + '</div>';
  }
}

function initLA() {
  buildLAMenus();
  document.getElementById('laOp').addEventListener('change', updateLAFields);
  loadLAExample('sys');
}
