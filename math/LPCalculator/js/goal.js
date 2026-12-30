// goal.js
// 目標規劃（講義 W10 多目標決策：Goal Programming）
// 每個目標寫成「左側 + d⁻ − d⁺ = 目標值」，依優先順序 P1 > P2 > … 逐層求解（Preemptive Goal Programming）：
// 先求 P1 的最佳值並固定，再在不犧牲 P1 的前提下改善 P2，依此類推。
//
// data = {
//   vars:  [{ name: 'x1', label: '碗' }],
//   goals: [{ name, lhs: 'x' 或 { goal: k, dev: '+' | '-' }, a: [係數], target,
//             under: { p, w } 或 null（最小化 d⁻）, over: { p, w } 或 null（最小化 d⁺） }],
//   hard:  [{ name, a, op, rhs }]   （系統限制，不可違反，可省略）
// }

var GP_EXAMPLES = {
  beaver: {
    title: 'W10 Beaver Creek 陶器公司（4 個優先目標）',
    desc: 'P1 勞力工時盡量不低於 40 小時、P2 每日利潤至少 $1,600、P3 陶土盡量不超過 120 磅、P4 加班時間越少越好。講義答案：x₁ = 15、x₂ = 20。',
    data: {
      vars: [{ name: 'x1', label: '碗' }, { name: 'x2', label: '杯子' }],
      goals: [
        { name: '勞力工時', lhs: 'x', a: [1, 2], target: 40, under: { p: 1, w: 1 }, over: { p: 4, w: 1 } },
        { name: '利潤', lhs: 'x', a: [40, 50], target: 1600, under: { p: 2, w: 1 }, over: null },
        { name: '陶土', lhs: 'x', a: [4, 3], target: 120, under: null, over: { p: 3, w: 1 } }
      ],
      hard: []
    }
  },
  beaver2: {
    title: 'W10 Beaver Creek 延伸：加班上限與加權生產目標',
    desc: '把 P4 改成「加班不超過 10 小時」：這是建立在離差變數上的目標 d₁⁺ + d₄⁻ − d₄⁺ = 10；再加上 P5 盡量生產 30 個碗、20 個杯子，依單位利潤 4 : 5 加權。',
    data: {
      vars: [{ name: 'x1', label: '碗' }, { name: 'x2', label: '杯子' }],
      goals: [
        { name: '勞力工時', lhs: 'x', a: [1, 2], target: 40, under: { p: 1, w: 1 }, over: null },
        { name: '利潤', lhs: 'x', a: [40, 50], target: 1600, under: { p: 2, w: 1 }, over: null },
        { name: '陶土', lhs: 'x', a: [4, 3], target: 120, under: null, over: { p: 3, w: 1 } },
        { name: '加班至多 10 小時', lhs: { goal: 0, dev: '+' }, a: [0, 0], target: 10, under: null, over: { p: 4, w: 1 } },
        { name: '碗 30 個', lhs: 'x', a: [1, 0], target: 30, under: { p: 5, w: 4 }, over: null },
        { name: '杯子 20 個', lhs: 'x', a: [0, 1], target: 20, under: { p: 5, w: 5 }, over: null }
      ],
      hard: []
    }
  },
  ruckle: {
    title: 'W10 Rucklehouse 公關公司民意調查',
    desc: '電話訪員每天 80 通、成本 $50；親自訪員每天 40 人次、成本 $70。P1 至少完成 3,000 位受訪者、P2 每天預算最多 $2,500、P3 至少 1,000 位來自電話訪問。決策變數為兩種訪員的人數。',
    data: {
      vars: [{ name: 'x1', label: '電話訪員' }, { name: 'x2', label: '親自訪員' }],
      goals: [
        { name: '完成訪問人數', lhs: 'x', a: [80, 40], target: 3000, under: { p: 1, w: 1 }, over: null },
        { name: '每日預算', lhs: 'x', a: [50, 70], target: 2500, under: null, over: { p: 2, w: 1 } },
        { name: '電話訪問人數', lhs: 'x', a: [80, 0], target: 1000, under: { p: 3, w: 1 }, over: null }
      ],
      hard: []
    }
  },
  clinic: {
    title: 'W10 診所人力配置（每週值班時數）',
    desc: '一般醫生 $40/時、護士 $20/時、內科醫生 $150/時。P1 護士至少 30 小時、P2 每週預算 $1,200 不可超過、P3 一般醫生與內科醫生合計至少 20 小時、P4 內科醫生至少 6 小時。',
    data: {
      vars: [{ name: 'x1', label: '一般醫生（時）' }, { name: 'x2', label: '護士（時）' }, { name: 'x3', label: '內科醫生（時）' }],
      goals: [
        { name: '護士時數', lhs: 'x', a: [0, 1, 0], target: 30, under: { p: 1, w: 1 }, over: null },
        { name: '每週預算', lhs: 'x', a: [40, 20, 150], target: 1200, under: null, over: { p: 2, w: 1 } },
        { name: 'GP＋內科時數', lhs: 'x', a: [1, 0, 1], target: 20, under: { p: 3, w: 1 }, over: null },
        { name: '內科醫生時數', lhs: 'x', a: [0, 0, 1], target: 6, under: { p: 4, w: 1 }, over: null }
      ],
      hard: []
    }
  }
};

// ---------- 求解 ----------
// 變數順序：x_1..x_n，然後每個目標的 d⁻、d⁺
function goalModel(data) {
  var n = data.vars.length, G = data.goals.length, nv = n + 2 * G;
  var A = [], ops = [], b = [], names = [];
  function zeroRow() { var r = []; for (var q = 0; q < nv; q++) r.push(0); return r; }
  data.goals.forEach(function (g, k) {
    var row = zeroRow();
    if (g.lhs === 'x' || !g.lhs) for (var j = 0; j < n; j++) row[j] = Number(g.a[j]) || 0;
    else row[n + 2 * g.lhs.goal + (g.lhs.dev === '-' ? 0 : 1)] = 1;
    row[n + 2 * k] += 1;      // + d⁻
    row[n + 2 * k + 1] -= 1;  // − d⁺
    A.push(row); ops.push('='); b.push(Number(g.target) || 0); names.push(g.name);
  });
  (data.hard || []).forEach(function (h) {
    var row = zeroRow();
    for (var j = 0; j < n; j++) row[j] = Number(h.a[j]) || 0;
    A.push(row); ops.push(h.op); b.push(Number(h.rhs) || 0); names.push(h.name);
  });
  // 各優先層級要最小化的離差：{ p: [{ idx, w }] }
  var levels = {};
  data.goals.forEach(function (g, k) {
    [['under', 0], ['over', 1]].forEach(function (d) {
      var s = g[d[0]];
      if (s && s.p) (levels[s.p] = levels[s.p] || []).push({ idx: n + 2 * k + d[1], w: Number(s.w) || 1, goal: k, dev: d[1] ? '+' : '-' });
    });
  });
  var ps = Object.keys(levels).map(Number).sort(function (x, y) { return x - y; });
  return { n: n, nv: nv, A: A, ops: ops, b: b, names: names, levels: levels, ps: ps };
}

function solveGoal(data) {
  var M = goalModel(data);
  var A = M.A.slice(), ops = M.ops.slice(), b = M.b.slice();
  var steps = [], r = null, t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
  if (!M.ps.length) return { status: 'nogoal' };
  for (var li = 0; li < M.ps.length; li++) {
    var p = M.ps[li], c = [];
    for (var q = 0; q < M.nv; q++) c.push(0);
    M.levels[p].forEach(function (e) { c[e.idx] += e.w; });
    r = Simplex.solve({ type: 'min', c: c, A: A, ops: ops, b: b }, { sensitivity: false });
    if (r.status !== 'optimal') return { status: r.status, steps: steps, model: M };
    var best = Math.max(0, r.z);
    steps.push({ p: p, value: best, terms: M.levels[p] });
    // 固定這一層的最佳值，下一層不能讓它變差
    A = A.concat([c]); ops = ops.concat(['<=']); b = b.concat([best + 1e-7 * Math.max(1, best)]);
  }
  var x = r.x.map(round4);
  return {
    status: 'optimal', model: M, steps: steps, ms: (typeof performance !== 'undefined' ? performance.now() : 0) - t0,
    x: x.slice(0, M.n),
    dev: data.goals.map(function (g, k) { return { minus: x[M.n + 2 * k], plus: x[M.n + 2 * k + 1] }; })
  };
}

// ---------- 畫面 ----------
function gpDevName(k, dev) { return '<i>d</i><sub>' + (k + 1) + '</sub><sup>' + (dev === '-' ? '−' : '+') + '</sup>'; }

function buildGoalExampleMenu() {
  var h = '';
  for (var k in GP_EXAMPLES) h += '<option value="' + k + '">' + GP_EXAMPLES[k].title + '</option>';
  document.getElementById('gpExample').innerHTML = h;
}

function loadGoalExample(key) {
  key = key || document.getElementById('gpExample').value;
  var ex = GP_EXAMPLES[key];
  document.getElementById('gpExample').value = key;
  document.getElementById('gpDesc').innerHTML = ex.desc;
  buildGoalTables(JSON.parse(JSON.stringify(ex.data)));
  document.getElementById('gpResult').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
}

// 依目前資料產生「決策變數」與「目標」表格
function buildGoalTables(data) {
  document.getElementById('gpNumVars').value = data.vars.length;
  document.getElementById('gpNumGoals').value = data.goals.length;
  var n = data.vars.length;
  var h = '<tr><th>變數</th><th>名稱</th></tr>';
  data.vars.forEach(function (v, j) {
    h += '<tr><td class="vn" data-name="' + esc(v.name) + '">' + varName(v.name) + '</td><td><input type="text" class="gp-vlabel" value="' + esc(v.label) + '"></td></tr>';
  });
  document.getElementById('gpVars').innerHTML = h;

  h = '<tr><th>#</th><th>目標名稱</th><th>左側</th>';
  data.vars.forEach(function (v) { h += '<th>' + varName(v.name) + '</th>'; });
  h += '<th></th><th>目標值</th><th>最小化 d⁻（不足）<br>優先 P／權重</th><th>最小化 d⁺（超過）<br>優先 P／權重</th></tr>';
  data.goals.forEach(function (g, k) {
    var lhsOpts = '<option value="x">決策變數</option>';
    for (var q = 0; q < data.goals.length; q++) {
      if (q === k) continue;
      ['+', '-'].forEach(function (d) {
        var sel = g.lhs !== 'x' && g.lhs && g.lhs.goal === q && g.lhs.dev === d;
        lhsOpts += '<option value="' + q + d + '"' + (sel ? ' selected' : '') + '>目標' + (q + 1) + ' 的 d' + (d === '+' ? '⁺' : '⁻') + '</option>';
      });
    }
    h += '<tr><td>' + (k + 1) + '</td><td><input type="text" class="gp-name" value="' + esc(g.name) + '"></td><td><select class="gp-lhs">' + lhsOpts + '</select></td>';
    for (var j = 0; j < n; j++) h += '<td><input type="number" class="gp-a" value="' + (g.a[j] === undefined ? 0 : g.a[j]) + '"></td>';
    h += '<td>+ d⁻ − d⁺ =</td><td><input type="number" class="gp-t" value="' + g.target + '"></td>';
    h += '<td>P<input type="number" class="gp-up tiny" min="0" value="' + (g.under ? g.under.p : '') + '"> w<input type="number" class="gp-uw tiny" min="0" value="' + (g.under ? g.under.w : '') + '"></td>';
    h += '<td>P<input type="number" class="gp-op tiny" min="0" value="' + (g.over ? g.over.p : '') + '"> w<input type="number" class="gp-ow tiny" min="0" value="' + (g.over ? g.over.w : '') + '"></td></tr>';
  });
  document.getElementById('gpGoals').innerHTML = h;
  updateGoalModel();
}

function readGoal() {
  var data = { vars: [], goals: [], hard: [] };
  document.querySelectorAll('#gpVars .vn').forEach(function (td, j) {
    data.vars.push({ name: td.getAttribute('data-name'), label: document.querySelectorAll('.gp-vlabel')[j].value.trim() });
  });
  var n = data.vars.length;
  var rows = document.querySelectorAll('#gpGoals tr');
  for (var k = 1; k < rows.length; k++) {
    var R = rows[k], a = [];
    R.querySelectorAll('.gp-a').forEach(function (e) { a.push(Number(e.value) || 0); });
    var lv = R.querySelector('.gp-lhs').value;
    var up = parseInt(R.querySelector('.gp-up').value), op = parseInt(R.querySelector('.gp-op').value);
    data.goals.push({
      name: R.querySelector('.gp-name').value.trim() || ('目標' + k),
      lhs: lv === 'x' ? 'x' : { goal: parseInt(lv), dev: lv.slice(-1) },
      a: a.slice(0, n),
      target: Number(R.querySelector('.gp-t').value) || 0,
      under: up > 0 ? { p: up, w: Number(R.querySelector('.gp-uw').value) || 1 } : null,
      over: op > 0 ? { p: op, w: Number(R.querySelector('.gp-ow').value) || 1 } : null
    });
  }
  return data;
}

// 變數或目標個數改變時，重新產生表格並保留原本資料
function resizeGoal() {
  var n = parseInt(document.getElementById('gpNumVars').value), G = parseInt(document.getElementById('gpNumGoals').value);
  if (!(n >= 1 && n <= 10) || !(G >= 1 && G <= 12)) return;
  var d = readGoal();
  while (d.vars.length < n) d.vars.push({ name: 'x' + (d.vars.length + 1), label: '' });
  d.vars.length = n;
  while (d.goals.length < G) d.goals.push({ name: '目標' + (d.goals.length + 1), lhs: 'x', a: [], target: 0, under: { p: d.goals.length + 1, w: 1 }, over: null });
  d.goals.length = G;
  d.goals.forEach(function (g) { if (g.lhs !== 'x' && g.lhs.goal >= G) g.lhs = 'x'; });
  buildGoalTables(d);
}

function goalModelHTML(data) {
  var M = goalModel(data);
  var terms = [];
  M.ps.forEach(function (p) {
    var t = M.levels[p].map(function (e) { return (e.w !== 1 ? e.w : '') + gpDevName(e.goal, e.dev); }).join(' + ');
    terms.push('<i>P</i><sub>' + p + '</sub>(' + t + ')');
  });
  var h = '<div class="model"><p><b>min</b> ' + (terms.join(', ') || '（尚未設定要最小化的離差）') + '</p><p>subject to</p><table class="model-table">';
  data.goals.forEach(function (g, k) {
    var lhs = g.lhs === 'x' ? exprHTML(g.a, data.vars) : gpDevName(g.lhs.goal, g.lhs.dev);
    h += '<tr><td class="cname">' + esc(g.name) + '</td><td>' + lhs + ' + ' + gpDevName(k, '-') + ' − ' + gpDevName(k, '+') + '</td><td>=</td><td>' + g.target + '</td></tr>';
  });
  h += '</table><p>' + data.vars.map(function (v) { return varName(v.name); }).join(', ') + ', <i>d</i><sub>k</sub><sup>−</sup>, <i>d</i><sub>k</sub><sup>+</sup> ≥ 0</p>';
  h += '<p class="note">優先順序：' + M.ps.map(function (p) { return 'P' + p; }).join(' > ') + '（高優先的目標遠比低優先重要；同一層的離差依權重相加）</p></div>';
  return h;
}

function updateGoalModel() {
  document.getElementById('gpModel').innerHTML = goalModelHTML(readGoal());
}

function solveGoalPage() {
  var data = readGoal();
  var r = solveGoal(data);
  var out = document.getElementById('gpResult');
  if (r.status !== 'optimal') {
    out.innerHTML = r.status === 'nogoal' ? '<div class="msg error">請至少替一個目標設定優先順序 P。</div>' : errorHTML(r);
    return;
  }
  var h = '<div class="msg ok"><b>找到最滿意解（Most Satisfactory Solution）</b><span class="solve-info">自製求解器：逐層求解 ' + r.steps.length + ' 次單純形法，' + r.ms.toFixed(1) + ' ms</span></div>';

  // 最佳決策
  h += '<h3>最佳決策</h3><table class="result"><tr><th>變數</th><th>名稱</th><th>最佳值</th></tr>';
  data.vars.forEach(function (v, j) { h += '<tr><td>' + varName(v.name) + '</td><td>' + (esc(v.label) || '-') + '</td><td><b>' + r.x[j] + '</b></td></tr>'; });
  h += '</table>';

  // 逐層求解過程
  h += '<h3>各優先層級求解過程</h3><table class="result"><tr><th>層級</th><th>最小化</th><th>最佳值</th><th>結果</th></tr>';
  r.steps.forEach(function (s) {
    var t = s.terms.map(function (e) { return (e.w !== 1 ? e.w : '') + gpDevName(e.goal, e.dev); }).join(' + ');
    var ok = s.value < 1e-6;
    h += '<tr><td>P' + s.p + '</td><td>' + t + '</td><td>' + round4(s.value) + '</td><td>' + (ok ? '<span class="bind">完全達成</span>' : '<span class="warn">未完全達成</span>') + '</td></tr>';
  });
  h += '</table><p class="note">每解完一層就把它的最佳值固定成新的限制式，下一層只能在「不犧牲上一層」的範圍內改善（Lexicographic 求解）。</p>';

  // 目標達成情形
  h += '<h3>目標達成情形</h3><table class="result"><tr><th>#</th><th>目標</th><th>目標值</th><th>實際值</th><th>d⁻（不足）</th><th>d⁺（超過）</th><th>說明</th></tr>';
  var lines = [];
  data.goals.forEach(function (g, k) {
    var d = r.dev[k];
    var actual = round4(Number(g.target) - d.minus + d.plus);
    var bad = (g.under && d.minus > 1e-6) || (g.over && d.plus > 1e-6);
    var note = bad
      ? '<span class="warn">' + (g.under && d.minus > 1e-6 ? '不足 ' + d.minus : '超過 ' + d.plus) + '</span>'
      : (g.under || g.over ? '<span class="bind">達成</span>' : '—');
    h += '<tr><td>' + (k + 1) + '</td><td>' + esc(g.name) + '</td><td>' + g.target + '</td><td>' + actual + '</td><td>' + d.minus + '</td><td>' + d.plus + '</td><td>' + note + '</td></tr>';
    var pr = [g.under ? 'P' + g.under.p : '', g.over ? 'P' + g.over.p : ''].filter(Boolean).join('、');
    if (bad) lines.push('<li>目標' + (k + 1) + '「' + esc(g.name) + '」（' + pr + '）沒有完全達成：' + (g.under && d.minus > 1e-6 ? '比目標少 ' + d.minus : '比目標多 ' + d.plus) + '。在不犧牲更高優先目標的前提下，這已經是最好的結果。</li>');
  });
  h += '</table><div class="explain"><ul>' + (lines.join('') || '<li>所有設定的目標都完全達成。</li>') +
    '<li>目標規劃追求的是「最滿意解」：依照管理者的優先順序，盡量減少不希望發生的離差，而不是單一目標的最佳解。</li></ul></div>';
  out.innerHTML = h;
}

function initGoal() {
  buildGoalExampleMenu();
  loadGoalExample('beaver');
  var pg = document.getElementById('page-gp');
  pg.addEventListener('input', function (e) { if (e.target.closest('#gpGoals, #gpVars')) updateGoalModel(); });
  pg.addEventListener('change', function (e) { if (e.target.closest('#gpGoals, #gpVars')) updateGoalModel(); });
  document.getElementById('gpNumVars').addEventListener('input', resizeGoal);
  document.getElementById('gpNumGoals').addEventListener('input', resizeGoal);
}
