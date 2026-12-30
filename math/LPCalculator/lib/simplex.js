// simplex.js
// 自製求解器：兩階段單純形法（Two-Phase Simplex）＋ 分支界限法（Branch and Bound）
// 並從最終單純形表直接算出敏感度分析（影子價格、Reduced Cost、目標係數與右側值的可變範圍）。
//
// 問題格式（P）：
//   { type: 'max' | 'min', c: [n], A: [[n], ...], ops: ['<=' | '>=' | '='], b: [m], free: [n 個 true/false] }
// Simplex.solve(P, opt)      → 線性規劃
// Simplex.solveMIP(P, ints)  → 整數規劃（ints[j] = true 表示 x_j 必須是整數）

var Simplex = (function () {
  var EPS = 1e-9;
  var MAX_ITER = 5000;

  // ---------- 建立初始單純形表 ----------
  // 每一列先讓右側值 ≥ 0（必要時整列乘 −1，記在 flip），再依符號加上：
  //   ≤：差額變數 s（+1，當作初始基底）
  //   ≥：剩餘變數 −s 與人工變數 a（+1，當作初始基底）
  //   =：人工變數 a（+1，當作初始基底）
  function build(P) {
    var n = P.c.length, m = P.b.length;
    var cols = [];          // 每一欄的資訊：{ kind: 'x' | 'xneg' | 's' | 'a', j / i }
    var j, i;
    for (j = 0; j < n; j++) cols.push({ kind: 'x', j: j });
    for (j = 0; j < n; j++) if (P.free && P.free[j]) cols.push({ kind: 'xneg', j: j });
    var nStruct = cols.length;

    var flip = [], op = [];
    for (i = 0; i < m; i++) {
      var o = P.ops[i];
      if (P.b[i] < 0) { flip.push(-1); o = o === '<=' ? '>=' : o === '>=' ? '<=' : '='; }
      else flip.push(1);
      op.push(o);
    }
    var slackCol = [], artCol = [], unit = [];
    for (i = 0; i < m; i++) {
      slackCol.push(-1); artCol.push(-1);
      if (op[i] !== '=') { slackCol[i] = cols.length; cols.push({ kind: 's', i: i, sign: op[i] === '<=' ? 1 : -1 }); }
    }
    for (i = 0; i < m; i++) {
      if (op[i] !== '<=') { artCol[i] = cols.length; cols.push({ kind: 'a', i: i }); }
    }
    var N = cols.length;
    var T = [], basis = [];
    for (i = 0; i < m; i++) {
      var row = new Float64Array(N + 1);
      for (var k = 0; k < nStruct; k++) {
        var cj = cols[k];
        var v = P.A[i][cj.j] || 0;
        row[k] = flip[i] * (cj.kind === 'x' ? v : -v);
      }
      if (slackCol[i] >= 0) row[slackCol[i]] = cols[slackCol[i]].sign;
      if (artCol[i] >= 0) row[artCol[i]] = 1;
      row[N] = flip[i] * P.b[i];
      T.push(row);
      // 初始基底：≤ 用差額變數，其他用人工變數；這一欄正好是 B⁻¹ 的第 i 欄
      unit.push(op[i] === '<=' ? slackCol[i] : artCol[i]);
      basis.push(unit[i]);
    }
    return { n: n, m: m, N: N, nStruct: nStruct, cols: cols, T: T, basis: basis, flip: flip, op: op, unit: unit };
  }

  function pivot(S, obj, r, k) {
    var T = S.T, N = S.N, row = T[r], p = row[k], q, i;
    for (q = 0; q <= N; q++) row[q] /= p;
    for (i = 0; i < T.length; i++) {
      if (i === r) continue;
      var f = T[i][k];
      if (Math.abs(f) > 1e-15) { var ri = T[i]; for (q = 0; q <= N; q++) ri[q] -= f * row[q]; ri[k] = 0; }
    }
    var g = obj[k];
    if (Math.abs(g) > 1e-15) { for (q = 0; q <= N; q++) obj[q] -= g * row[q]; obj[k] = 0; }
    S.basis[r] = k;
  }

  // 以成本向量 cost 算出目標列（Reduced Cost 列）：d_j = c_j − c_B B⁻¹ A_j，最後一格是 −z
  function objRow(S, cost) {
    var N = S.N, obj = new Float64Array(N + 1);
    for (var q = 0; q < N; q++) obj[q] = cost[q];
    for (var i = 0; i < S.m; i++) {
      var cb = cost[S.basis[i]];
      if (cb !== 0) for (var q2 = 0; q2 <= N; q2++) obj[q2] -= cb * S.T[i][q2];
    }
    return obj;
  }

  // 單純形法迭代（求最小化）。allowed(k) 決定哪些欄可以進入基底。
  function iterate(S, obj, allowed, trace, phase) {
    var N = S.N, T = S.T, degen = 0, bland = false;
    for (var it = 0; it < MAX_ITER; it++) {
      // 選入基變數：一般用最負的 Reduced Cost（Dantzig），連續退化時改用 Bland 規則避免循環
      var k = -1, best = -EPS;
      for (var q = 0; q < N; q++) {
        if (!allowed(q) || obj[q] >= -EPS) continue;
        if (bland) { k = q; break; }
        if (obj[q] < best) { best = obj[q]; k = q; }
      }
      if (k < 0) return 'optimal';
      // 最小比值檢定（Ratio Test）選出基變數
      var r = -1, ratio = Infinity;
      for (var i = 0; i < S.m; i++) {
        var a = T[i][k];
        if (a > EPS) {
          var t = T[i][N] / a;
          if (t < ratio - 1e-12 || (Math.abs(t - ratio) <= 1e-12 && S.basis[i] < S.basis[r])) { ratio = t; r = i; }
        }
      }
      if (r < 0) return 'unbounded';
      if (trace) trace.push({ phase: phase, enter: k, leave: S.basis[r], row: r, T: S.T.map(function (x) { return Array.from(x); }), obj: Array.from(obj), basis: S.basis.slice() });
      if (ratio < 1e-12) { if (++degen > 30) bland = true; } else degen = 0;
      pivot(S, obj, r, k);
    }
    return 'limit';
  }

  // ---------- 線性規劃 ----------
  function solve(P, opt) {
    opt = opt || {};
    var S = build(P), N = S.N, m = S.m, cols = S.cols, q, i;
    var trace = opt.trace ? [] : null;
    var isArt = function (k) { return cols[k].kind === 'a'; };

    // 第一階段：最小化人工變數總和，找出一個可行的基底解
    var hasArt = cols.some(function (c) { return c.kind === 'a'; });
    if (hasArt) {
      var c1 = [];
      for (q = 0; q < N; q++) c1.push(isArt(q) ? 1 : 0);
      var o1 = objRow(S, c1);
      var st1 = iterate(S, o1, function () { return true; }, trace, 1);
      if (st1 === 'limit') return { status: 'limit' };
      var scale = 1;
      for (i = 0; i < m; i++) scale = Math.max(scale, Math.abs(P.b[i]));
      if (-o1[N] > 1e-7 * scale) return { status: 'infeasible', trace: trace };
      // 人工變數若還留在基底（值為 0），換成其他變數；換不掉代表這一列是多餘的
      for (i = 0; i < m; i++) {
        if (!isArt(S.basis[i])) continue;
        for (q = 0; q < N; q++) {
          if (!isArt(q) && Math.abs(S.T[i][q]) > 1e-7) { pivot(S, o1, i, q); break; }
        }
      }
    }

    // 第二階段：最佳化原本的目標函數（一律轉成最小化：max 的係數乘 −1）
    var sgn = P.type === 'max' ? -1 : 1;
    var cost = [];
    for (q = 0; q < N; q++) {
      var cq = cols[q];
      cost.push(cq.kind === 'x' ? sgn * P.c[cq.j] : cq.kind === 'xneg' ? -sgn * P.c[cq.j] : 0);
    }
    var obj = objRow(S, cost);
    var st = iterate(S, obj, function (k) { return !isArt(k); }, trace, 2);
    if (st !== 'optimal') return { status: st, trace: trace };

    // 讀出最佳解
    var x = [];
    for (var j = 0; j < S.n; j++) x.push(0);
    for (i = 0; i < m; i++) {
      var cb = cols[S.basis[i]], v = S.T[i][N];
      if (cb.kind === 'x') x[cb.j] += v;
      else if (cb.kind === 'xneg') x[cb.j] -= v;
    }
    var z = 0;
    for (j = 0; j < S.n; j++) z += P.c[j] * x[j];
    var res = { status: 'optimal', x: x, z: z, iterations: trace ? trace.length : undefined, trace: trace };
    if (trace) res.final = { T: S.T.map(function (r) { return Array.from(r); }), obj: Array.from(obj), basis: S.basis.slice(), cols: cols };
    if (opt.sensitivity !== false) res.sens = sensitivity(P, S, obj, cost, sgn);
    return res;
  }

  // ---------- 敏感度分析（由最終單純形表推得） ----------
  function sensitivity(P, S, obj, cost, sgn) {
    var N = S.N, m = S.m, T = S.T, cols = S.cols, i, r, q;
    var inBasis = new Int32Array(N).fill(-1);
    for (r = 0; r < m; r++) inBasis[S.basis[r]] = r;
    var xB = T.map(function (row) { return row[N]; });

    // 影子價格：y = c_B B⁻¹；B⁻¹ 的第 i 欄就是初始基底那一欄在最終表中的樣子
    var shadow = [], rhsRange = [];
    for (i = 0; i < m; i++) {
      var u = S.unit[i], y = 0;
      for (r = 0; r < m; r++) y += cost[S.basis[r]] * T[r][u];
      shadow.push(sgn * S.flip[i] * y);
      // 右側值範圍：x_B + t·B⁻¹e_i ≥ 0 仍成立時，基底（瓶頸結構）不變
      var lo = -Infinity, hi = Infinity;
      for (r = 0; r < m; r++) {
        var a = T[r][u];
        if (a > EPS) lo = Math.max(lo, -xB[r] / a);
        else if (a < -EPS) hi = Math.min(hi, -xB[r] / a);
      }
      if (S.flip[i] < 0) { var t = lo; lo = -hi; hi = -t; }
      rhsRange.push([P.b[i] + lo, P.b[i] + hi]);
    }

    // 目標係數範圍與 Reduced Cost
    var objRange = [], reduced = [];
    for (var j = 0; j < S.n; j++) {
      if (P.free && P.free[j]) { objRange.push(null); reduced.push(null); continue; }
      var p = j; // 結構變數 x_j 在第 j 欄
      var c = P.c[j];
      r = inBasis[p];
      if (r < 0) {
        // 非基變數：係數要改善超過 Reduced Cost 才會進入最佳解
        var d = obj[p];
        reduced.push(sgn * d === 0 ? 0 : sgn * d);
        objRange.push(sgn > 0 ? [c - d, Infinity] : [-Infinity, c + d]);
      } else {
        // 基變數：係數改變 δ 時，所有非基變數的 Reduced Cost 都要維持 ≥ 0
        var dLo = -Infinity, dHi = Infinity;
        for (q = 0; q < N; q++) {
          if (inBasis[q] >= 0 || cols[q].kind === 'a') continue;
          var aq = T[r][q];
          if (aq > EPS) dHi = Math.min(dHi, obj[q] / aq);
          else if (aq < -EPS) dLo = Math.max(dLo, obj[q] / aq);
        }
        reduced.push(0);
        objRange.push(sgn > 0 ? [c + dLo, c + dHi] : [c - dHi, c - dLo]);
      }
    }
    return { shadow: shadow, rhsRange: rhsRange, objRange: objRange, reduced: reduced };
  }

  // ---------- 分支界限法 ----------
  // 每個節點把分枝限制（x_j ≤ ⌊v⌋ 或 x_j ≥ ⌈v⌉）加成新的限制式，再用單純形法求 LP 鬆弛解。
  function solveMIP(P, ints, opt) {
    opt = opt || {};
    var maxNodes = opt.maxNodes || 200000;
    var logMax = opt.logMax || 400;
    var sgn = P.type === 'max' ? 1 : -1;  // 轉成「越大越好」比較
    var best = null, bestVal = -Infinity, nodes = 0, log = [], stack = [], limit = false;
    stack.push({ id: 0, parent: null, extra: [], label: '原問題（LP 鬆弛）', depth: 0 });
    var nextId = 1;

    while (stack.length) {
      if (nodes >= maxNodes) { limit = true; break; }
      var nd = stack.pop();
      nodes++;
      var Q = withRows(P, nd.extra);
      var r = solve(Q, { sensitivity: false });
      var entry = { id: nd.id, parent: nd.parent, label: nd.label, depth: nd.depth };
      if (r.status === 'unbounded' && nd.id === 0) return { status: 'unbounded', nodes: nodes, log: [entry] };
      if (r.status !== 'optimal') { entry.status = 'infeasible'; addLog(entry); continue; }
      entry.z = r.z; entry.x = r.x.slice();
      if (sgn * r.z <= bestVal + 1e-9 * Math.max(1, Math.abs(bestVal))) { entry.status = 'pruned'; addLog(entry); continue; }
      // 找最不像整數的變數來分枝（一樣時選編號小的）
      var bj = -1, frac = 1e-6;
      for (var j = 0; j < r.x.length; j++) {
        if (!ints[j]) continue;
        var f = Math.abs(r.x[j] - Math.round(r.x[j]));
        if (f > frac + 1e-9) { frac = f; bj = j; }
      }
      if (bj < 0) {
        entry.status = 'integer';
        best = r; bestVal = sgn * r.z;
        best.x = r.x.map(function (v, k) { return ints[k] ? Math.round(v) : v; });
        addLog(entry);
        continue;
      }
      entry.status = 'branched';
      entry.branchVar = bj;
      addLog(entry);
      var v = r.x[bj], lo = Math.floor(v), hi = Math.ceil(v);
      var row = [];
      for (var k = 0; k < P.c.length; k++) row.push(k === bj ? 1 : 0);
      // 後放進堆疊的先處理：先探索「≤」分枝（和講義 W2 的分枝順序相同）
      stack.push({ id: nextId + 1, parent: nd.id, extra: nd.extra.concat([{ a: row, op: '>=', b: hi }]), label: { j: bj, op: '≥', v: hi }, depth: nd.depth + 1 });
      stack.push({ id: nextId, parent: nd.id, extra: nd.extra.concat([{ a: row, op: '<=', b: lo }]), label: { j: bj, op: '≤', v: lo }, depth: nd.depth + 1 });
      nextId += 2;
    }
    function addLog(e) { if (log.length < logMax) log.push(e); }
    if (!best) return { status: 'infeasible', nodes: nodes, log: log, limit: limit };
    return { status: 'optimal', x: best.x, z: best.z, nodes: nodes, log: log, limit: limit };
  }

  function withRows(P, extra) {
    if (!extra.length) return P;
    return {
      type: P.type, c: P.c, free: P.free,
      A: P.A.concat(extra.map(function (e) { return e.a; })),
      ops: P.ops.concat(extra.map(function (e) { return e.op; })),
      b: P.b.concat(extra.map(function (e) { return e.b; }))
    };
  }

  return { solve: solve, solveMIP: solveMIP };
})();

if (typeof module !== 'undefined') module.exports = Simplex;
