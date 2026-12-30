// lp.js
// 把畫面上的模型交給自製求解器（lib/simplex.js）求解，並整理限制式分析與敏感度分析
//
// 模型格式：
// model = {
//   type: 'max' 或 'min',
//   vars: [{ name: 'x1', label: '產品A', c: 20, nonneg: true, kind: 'cont' / 'int' / 'bin' }],
//   cons: [{ name: '機器工時', a: [2, 1], op: '<=' / '>=' / '=', rhs: 20 }]
// }

// 四捨五入到小數第 4 位
function round4(v) {
  var r = Math.round(v * 10000) / 10000;
  if (r === 0) r = 0; // 避免顯示 -0
  return r;
}

// 轉成求解器的矩陣格式 { type, c, A, ops, b, free }
// changeIdx / delta：把第 changeIdx 條限制式的右側值加上 delta（What-if 用）
// 0-1 變數另外加上 x ≤ 1 的限制式（排在原本的限制式後面）
function toSolverModel(model, changeIdx, delta) {
  var n = model.vars.length;
  var P = { type: model.type, c: [], A: [], ops: [], b: [], free: [] };
  model.vars.forEach(function (v) {
    P.c.push(Number(v.c) || 0);
    P.free.push(!v.nonneg && v.kind !== 'bin');
  });
  model.cons.forEach(function (con, i) {
    var row = [];
    for (var j = 0; j < n; j++) row.push(Number(con.a[j]) || 0);
    P.A.push(row);
    P.ops.push(con.op);
    P.b.push((Number(con.rhs) || 0) + (i === changeIdx ? delta : 0));
  });
  model.vars.forEach(function (v, j) {
    if (v.kind !== 'bin') return;
    var row = [];
    for (var k = 0; k < n; k++) row.push(k === j ? 1 : 0);
    P.A.push(row);
    P.ops.push('<=');
    P.b.push(1);
  });
  return P;
}

function hasInteger(model) {
  for (var j = 0; j < model.vars.length; j++) {
    if (model.vars[j].kind !== 'cont') return true;
  }
  return false;
}

// 求解一次，回傳 { status, x, z }（useInt = true 時用分支界限法求整數解）
function runSolver(model, useInt, changeIdx, delta) {
  var P = toSolverModel(model, changeIdx, delta);
  var t0 = performance.now();
  var r;
  if (useInt) {
    r = Simplex.solveMIP(P, model.vars.map(function (v) { return v.kind !== 'cont'; }));
  } else {
    r = Simplex.solve(P);
    if (r.sens) {
      // 0-1 上限是自動加的限制式，不列入敏感度分析
      var m = model.cons.length;
      r.sens.shadow = r.sens.shadow.slice(0, m);
      r.sens.rhsRange = r.sens.rhsRange.slice(0, m);
    }
  }
  if (r.status === 'limit') r.status = 'infeasible';
  r.ms = performance.now() - t0;
  return r;
}

// 主要的求解函式
function solveLP(model) {
  var isInt = hasInteger(model);

  // 先解不含整數限制的 LP，判斷是否無可行解或無界
  var r = runSolver(model, false);
  if (r.status !== 'optimal') {
    r.isInt = isInt;
    return r;
  }
  // 有整數變數時再用分支界限法求整數解；先把 LP 鬆弛解留下來做比較
  var relax = null;
  if (isInt) {
    relax = { x: r.x.map(round4), z: round4(r.z), ms: r.ms };
    r = runSolver(model, true);
    if (r.status !== 'optimal') {
      r.isInt = true;
      return r;
    }
  }

  // 限制式分析：左側值、鬆弛量、是否為 Binding
  r.lhs = [];
  r.slack = [];
  r.binding = [];
  for (var i = 0; i < model.cons.length; i++) {
    var con = model.cons[i];
    var lhs = 0;
    for (var j = 0; j < model.vars.length; j++) lhs += con.a[j] * r.x[j];
    var s = 0;
    if (con.op === '<=') s = con.rhs - lhs;
    else if (con.op === '>=') s = lhs - con.rhs;
    r.lhs.push(round4(lhs));
    r.slack.push(round4(s));
    r.binding.push(Math.abs(s) < 1e-6);
  }

  // 影子價格與可變範圍：由最終單純形表直接算出（y = c_B B⁻¹）
  // （整數規劃的影子價格沒有意義，所以不算）
  r.shadow = null;
  if (!isInt && r.sens) {
    r.shadow = r.sens.shadow.map(round4);
  }

  for (var k = 0; k < r.x.length; k++) r.x[k] = round4(r.x[k]);
  r.z = round4(r.z);
  r.isInt = isInt;
  r.relax = relax;
  return r;
}

// ---------- What-if 情境分析（講義 W3：參數改變後最佳解是否改變） ----------
// ch = { kind: 'rhs' | 'obj', idx: 第幾條限制式 / 第幾個變數, value: 新的數值 }
function whatIfSolve(model, ch) {
  var before = solveLP(model);
  var m2 = JSON.parse(JSON.stringify(model));
  var old;
  if (ch.kind === 'rhs') { old = Number(m2.cons[ch.idx].rhs) || 0; m2.cons[ch.idx].rhs = ch.value; }
  else { old = Number(m2.vars[ch.idx].c) || 0; m2.vars[ch.idx].c = ch.value; }
  var after = solveLP(m2);
  var res = { kind: ch.kind, idx: ch.idx, old: old, value: ch.value, before: before, after: after, model2: m2 };
  if (before.status === 'optimal' && before.sens && !before.isInt) {
    var rg = ch.kind === 'rhs' ? before.sens.rhsRange[ch.idx] : before.sens.objRange[ch.idx];
    if (rg) {
      res.range = rg;
      res.inRange = ch.value >= rg[0] - 1e-9 && ch.value <= rg[1] + 1e-9;
      // 範圍內的預測：右側值 → 影子價格 × Δb；目標係數 → 最佳解不變，Δc × x_j
      res.predicted = ch.kind === 'rhs'
        ? round4(before.z + before.shadow[ch.idx] * (ch.value - old))
        : round4(before.z + (ch.value - old) * before.x[ch.idx]);
    }
  }
  return res;
}

// ---------- 顯示用 ----------

var OP_TEXT = { '<=': '≤', '>=': '≥', '=': '=' };

// x1 -> x<sub>1</sub>；x_OI -> x<sub>OI</sub>（底線後面整段當下標）
function varName(name) {
  var u = name.indexOf('_');
  if (u > 0) return '<i>' + name.slice(0, u) + '</i><sub>' + name.slice(u + 1) + '</sub>';
  var m = /^([A-Za-z]+)(\d+)$/.exec(name);
  if (m) return '<i>' + m[1] + '</i><sub>' + m[2] + '</sub>';
  return '<i>' + name + '</i>';
}

// 把係數組成 2x1 + x2 - 3x3 的樣子
function exprHTML(coefs, vars) {
  var s = '';
  for (var j = 0; j < coefs.length; j++) {
    var c = coefs[j];
    if (c === 0) continue;
    var abs = Math.abs(c);
    var cText = abs === 1 ? '' : round4(abs);
    if (s === '') s += (c < 0 ? '−' : '') + cText + varName(vars[j].name);
    else s += (c < 0 ? ' − ' : ' + ') + cText + varName(vars[j].name);
  }
  return s === '' ? '0' : s;
}

// 顯示完整數學模型
function modelHTML(model) {
  var h = '<div class="model">';
  h += '<p><b>' + model.type + '</b> <i>Z</i> = ' + exprHTML(model.vars.map(function (v) { return v.c; }), model.vars) + '</p>';
  h += '<p>subject to</p><table class="model-table">';
  for (var i = 0; i < model.cons.length; i++) {
    var c = model.cons[i];
    h += '<tr><td class="cname">' + c.name + '</td><td>' + exprHTML(c.a, model.vars) + '</td><td>' + OP_TEXT[c.op] + '</td><td>' + c.rhs + '</td></tr>';
  }
  h += '</table>';

  // 非負、整數、0-1 限制
  var nonneg = [], free = [], ints = [], bins = [];
  model.vars.forEach(function (v) {
    if (v.kind === 'bin') bins.push(varName(v.name));
    else {
      if (v.nonneg) nonneg.push(varName(v.name));
      else free.push(varName(v.name));
      if (v.kind === 'int') ints.push(varName(v.name));
    }
  });
  if (nonneg.length) h += '<p>' + nonneg.join(', ') + ' ≥ 0</p>';
  if (free.length) h += '<p>' + free.join(', ') + ' 無正負限制</p>';
  if (ints.length) h += '<p>' + ints.join(', ') + ' ∈ ℤ（整數）</p>';
  if (bins.length) h += '<p>' + bins.join(', ') + ' ∈ {0, 1}</p>';
  h += '</div>';
  return h;
}

// 無可行解 / 無界解的訊息
function errorHTML(r) {
  if (r.status === 'infeasible') {
    return '<div class="msg error"><b>無可行解（Infeasible）</b><br>沒有任何解可以同時滿足所有限制式，請檢查限制式是否互相矛盾。</div>';
  }
  if (r.status === 'unbounded') {
    return '<div class="msg error"><b>無界解（Unbounded）</b><br>目標函數可以無限變好，沒有有限的最佳解，可能少了某些限制式。</div>';
  }
  return '';
}

// 限制式分析表
function constraintTableHTML(model, r) {
  var h = '<table class="result"><tr><th>限制式</th><th>內容</th><th>左側值</th><th>右側值</th><th>Slack / Surplus</th><th>狀態</th></tr>';
  for (var i = 0; i < model.cons.length; i++) {
    var c = model.cons[i];
    var state = r.binding[i] ? '<span class="bind">Binding（等號成立）</span>' : 'Nonbinding（' + (c.op === '>=' ? 'Surplus' : 'Slack') + ' = ' + r.slack[i] + '）';
    h += '<tr><td>' + c.name + '</td><td>' + exprHTML(c.a, model.vars) + ' ' + OP_TEXT[c.op] + ' ' + c.rhs + '</td><td>' + r.lhs[i] + '</td><td>' + c.rhs + '</td><td>' + r.slack[i] + '</td><td>' + state + '</td></tr>';
  }
  return h + '</table>';
}

// 範圍顯示：[25, 100]，無限大寫成 ∞
function fmtNum(v) {
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '−∞';
  return String(round4(v));
}
function fmtRange(rg) {
  if (!rg) return '—';
  return '[' + fmtNum(rg[0]) + ', ' + fmtNum(rg[1]) + ']';
}

// 敏感度分析表（右側值）：影子價格與右側值可變範圍
function sensitivityTableHTML(model, r) {
  if (!r.shadow) return '<p class="note">整數規劃問題不提供影子價格。</p>';
  var rg = r.sens.rhsRange;
  var h = '<table class="result"><tr><th>限制式</th><th>右側值</th><th>Shadow Price（影子價格）</th><th>右側值可變範圍</th><th>可增加</th><th>可減少</th><th>狀態</th></tr>';
  for (var i = 0; i < model.cons.length; i++) {
    var b = model.cons[i].rhs;
    h += '<tr><td>' + model.cons[i].name + '</td><td>' + b + '</td><td><b>' + r.shadow[i] + '</b></td><td>' + fmtRange(rg[i]) + '</td><td>' + fmtNum(rg[i][1] - b) + '</td><td>' + fmtNum(b - rg[i][0]) + '</td><td>' + (r.binding[i] ? 'Binding' : 'Nonbinding') + '</td></tr>';
  }
  return h + '</table>';
}

// 敏感度分析表（目標係數）：可變範圍與 Reduced Cost
function objRangeTableHTML(model, r) {
  if (!r.sens) return '';
  var h = '<table class="result"><tr><th>變數</th><th>名稱</th><th>最佳值</th><th>目前係數</th><th>係數可變範圍（最佳解不變）</th><th>Reduced Cost</th></tr>';
  model.vars.forEach(function (v, j) {
    var rc = r.sens.reduced[j];
    h += '<tr><td>' + varName(v.name) + '</td><td>' + (v.label || '-') + '</td><td>' + r.x[j] + '</td><td>' + v.c + '</td><td>' + fmtRange(r.sens.objRange[j]) + '</td><td>' + (rc === null ? '—' : round4(rc)) + '</td></tr>';
  });
  return h + '</table>';
}
