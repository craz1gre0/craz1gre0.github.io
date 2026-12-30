// transport.js
// 運輸問題範本：輸入供給地、需求地、單位成本（或收益）→ 自動建立 LP 模型 → 求解 → 結果與敏感度分析
// 同一個範本也處理指派問題（供給量、需求量都是 1）與最大化收益的配送問題（講義 W3、W4）

// 預設資料（作業說明的例子）
var TP_DEFAULT = {
  type: 'min', supOp: '<=', demOp: '>=',
  src: ['S1', 'S2', 'S3'],
  supply: [300, 300, 200],
  dst: ['A', 'B', 'C', 'D'],
  demand: [150, 250, 200, 200],
  cost: [
    [16, 18, 11, 20],
    [14, 12, 13, 17],
    [13, 15, 17, 18]
  ]
};

// 範例庫（expect：講義或已知的最佳值，tests/check.js 會比對）
var TP_EXAMPLES = {
  hw: { title: '作業範例：3 個倉庫 × 4 個市場', data: TP_DEFAULT, expect: 10900,
    desc: '供給 ≤ 供應量、需求 ≥ 需求量，求最小總運輸成本。' },
  murphy: {
    title: 'W3 Murphy 電視機運輸規劃', expect: 7150,
    desc: '3 個倉庫（Cincinnati、Atlanta、Pittsburgh）運送電視機到 3 個零售中心。總供給 800 台 > 總需求 600 台，所以供給限制用 ≤。',
    data: { type: 'min', supOp: '<=', demOp: '>=',
      src: ['Cincinnati', 'Atlanta', 'Pittsburgh'], supply: [300, 300, 200],
      dst: ['New York', 'Dallas', 'Detroit'], demand: [150, 250, 200],
      cost: [[16, 18, 11], [14, 12, 13], [13, 15, 17]] }
  },
  storage: {
    title: 'W4 運輸問題延伸：未運出的電視機要付儲存成本',
    desc: '多出來的 200 台留在倉庫，每台儲存成本 Cincinnati $9、Atlanta $6、Pittsburgh $7。做法：加一個虛擬的需求地「儲存（未運出）」，需求量 = 800 − 600 = 200，單位成本 = 儲存成本，所有電視機不是運出就是儲存。',
    data: { type: 'min', supOp: '=', demOp: '=',
      src: ['Cincinnati', 'Atlanta', 'Pittsburgh'], supply: [300, 300, 200],
      dst: ['New York', 'Dallas', 'Detroit', '儲存（未運出）'], demand: [150, 250, 200, 200],
      cost: [[16, 18, 11, 9], [14, 12, 13, 6], [13, 15, 17, 7]] }
  },
  vehicles: {
    title: 'W4 物流中心配送車調度（最大化收益）', expect: 159000,
    desc: '三座物流中心各有 30 輛配送車，全部派出（供給 =）；三個配送站最多容納 40、60、50 輛（需求 ≤）。表格中間是每輛車每週的收益，目標改成最大化。討論題可以看結果下方的敏感度分析。',
    data: { type: 'max', supOp: '=', demOp: '<=',
      src: ['台北物流中心', '台中物流中心', '高雄物流中心'], supply: [30, 30, 30],
      dst: ['北區配送站', '中區配送站', '南區配送站'], demand: [40, 60, 50],
      cost: [[1800, 2100, 1600], [1000, 700, 900], [1400, 800, 2200]] }
  },
  assign: {
    title: 'W4 工作指派問題（3 位工程師 × 3 項工作）', expect: 70,
    desc: '指派問題是運輸問題的特例：每位工程師只做一項工作（供給 = 1）、每項工作只交給一位工程師（需求 = 1），表格中間是完成時間（分鐘）。',
    data: { type: 'min', supOp: '=', demOp: '=',
      src: ['工程師A', '工程師B', '工程師C'], supply: [1, 1, 1],
      dst: ['資料前處理', '模型開發', '系統測試'], demand: [1, 1, 1],
      cost: [[22, 18, 35], [41, 30, 28], [25, 36, 18]] }
  },
  kelly: {
    title: 'W4 指派問題延伸：加入工程師 Kelly', expect: 56,
    desc: '4 位工程師、3 項工作：工程師至多做一項（供給 ≤ 1），每項工作恰好一人（需求 = 1）。比較加入 Kelly 前後的最短總時間（70 → 56）。',
    data: { type: 'min', supOp: '<=', demOp: '=',
      src: ['工程師A', '工程師B', '工程師C', 'Kelly'], supply: [1, 1, 1, 1],
      dst: ['資料前處理', '模型開發', '系統測試'], demand: [1, 1, 1],
      cost: [[22, 18, 35], [41, 30, 28], [25, 36, 18], [20, 20, 20]] }
  }
};

function buildTransportExampleMenu() {
  var h = '';
  for (var k in TP_EXAMPLES) h += '<option value="' + k + '">' + TP_EXAMPLES[k].title + '</option>';
  document.getElementById('tpExample').innerHTML = h;
}

function loadTransportExample(key) {
  key = key || document.getElementById('tpExample').value;
  var ex = TP_EXAMPLES[key];
  document.getElementById('tpExample').value = key;
  document.getElementById('tpM').value = ex.data.src.length;
  document.getElementById('tpN').value = ex.data.dst.length;
  buildTransportTables(JSON.parse(JSON.stringify(ex.data)));
  document.getElementById('tpDesc').innerHTML = ex.desc;
  hideTransportSteps();
}

// 產生輸入表格（同時設定目標與限制式符號）
function buildTransportTables(data) {
  var m = parseInt(document.getElementById('tpM').value) || 1;
  var n = parseInt(document.getElementById('tpN').value) || 1;
  data = data || TP_DEFAULT;
  document.getElementById('tpType').value = data.type || 'min';
  document.getElementById('tpSupOp').value = data.supOp || '<=';
  document.getElementById('tpDemOp').value = data.demOp || '>=';

  var h = '<tr><th>供給地 \\ 需求地</th>';
  for (var j = 0; j < n; j++) {
    h += '<th><input type="text" class="tp-dst" value="' + esc(data.dst[j] || String.fromCharCode(65 + j)) + '"></th>';
  }
  h += '<th>供應量</th></tr>';
  for (var i = 0; i < m; i++) {
    h += '<tr><td><input type="text" class="tp-src" value="' + esc(data.src[i] || 'S' + (i + 1)) + '"></td>';
    for (var j2 = 0; j2 < n; j2++) {
      var c = data.cost[i] && data.cost[i][j2] !== undefined ? data.cost[i][j2] : 0;
      h += '<td><input type="number" class="tp-cost" value="' + c + '"></td>';
    }
    h += '<td><input type="number" class="tp-supply" value="' + (data.supply[i] !== undefined ? data.supply[i] : 0) + '"></td></tr>';
  }
  h += '<tr><td><b>需求量</b></td>';
  for (var j3 = 0; j3 < n; j3++) {
    h += '<td><input type="number" class="tp-demand" value="' + (data.demand[j3] !== undefined ? data.demand[j3] : 0) + '"></td>';
  }
  h += '<td></td></tr>';
  document.getElementById('tpTable').innerHTML = h;
  hideTransportSteps();
}

// 資料改變後，原本的模型和結果就不適用了，先隱藏 Step 3、Step 4
function hideTransportSteps() {
  document.getElementById('tpStep3').style.display = 'none';
  document.getElementById('tpStep4').style.display = 'none';
}

// 供給地、需求地數量改變時重新產生表格（保留原本輸入的值）
function resizeTransport() {
  var m = parseInt(document.getElementById('tpM').value);
  var n = parseInt(document.getElementById('tpN').value);
  if (!(m >= 1 && m <= 9) || !(n >= 1 && n <= 9)) return;
  buildTransportTables(readTransport());
}

// 讀取表格資料
function readTransport() {
  var data = {
    type: document.getElementById('tpType').value,
    supOp: document.getElementById('tpSupOp').value,
    demOp: document.getElementById('tpDemOp').value,
    src: [], dst: [], supply: [], demand: [], cost: []
  };
  document.querySelectorAll('.tp-src').forEach(function (e) { data.src.push(e.value); });
  document.querySelectorAll('.tp-dst').forEach(function (e) { data.dst.push(e.value); });
  document.querySelectorAll('.tp-supply').forEach(function (e) { data.supply.push(Number(e.value) || 0); });
  document.querySelectorAll('.tp-demand').forEach(function (e) { data.demand.push(Number(e.value) || 0); });
  var costs = document.querySelectorAll('.tp-cost');
  var n = data.dst.length;
  for (var i = 0; i < data.src.length; i++) {
    var row = [];
    for (var j = 0; j < n; j++) row.push(Number(costs[i * n + j].value) || 0);
    data.cost.push(row);
  }
  return data;
}

// 由資料自動建立 LP 模型
// x_ij = 由供給地 i 運到需求地 j 的數量
function buildTransportModel(data) {
  var m = data.src.length, n = data.dst.length;
  var supOp = data.supOp || '<=', demOp = data.demOp || '>=';
  var model = { type: data.type || 'min', vars: [], cons: [] };

  for (var i = 0; i < m; i++) {
    for (var j = 0; j < n; j++) {
      model.vars.push({ name: 'x' + (i + 1) + (j + 1), label: data.src[i] + '→' + data.dst[j], c: data.cost[i][j], nonneg: true, kind: 'cont' });
    }
  }
  // 供給限制：從 i 運出的總量（≤ 或 =）供應量
  for (var i2 = 0; i2 < m; i2++) {
    var a = [];
    for (var k = 0; k < m * n; k++) a.push(Math.floor(k / n) === i2 ? 1 : 0);
    model.cons.push({ name: data.src[i2] + ' 供給', a: a, op: supOp, rhs: data.supply[i2] });
  }
  // 需求限制：運到 j 的總量（≥、= 或 ≤）需求量
  for (var j2 = 0; j2 < n; j2++) {
    var b = [];
    for (var k2 = 0; k2 < m * n; k2++) b.push(k2 % n === j2 ? 1 : 0);
    model.cons.push({ name: data.dst[j2] + ' 需求', a: b, op: demOp, rhs: data.demand[j2] });
  }
  return model;
}

function showTransportModel() {
  var data = readTransport();
  var model = buildTransportModel(data);
  var totalS = data.supply.reduce(function (s, v) { return s + v; }, 0);
  var totalD = data.demand.reduce(function (s, v) { return s + v; }, 0);
  var h = '<p>決策變數：<i>x<sub>ij</sub></i> = 由供給地 <i>i</i> 運至需求地 <i>j</i> 的數量（共 ' + model.vars.length + ' 個）</p>';
  h += '<p>總供應量 = ' + totalS + '，總需求量 = ' + totalD;
  if (data.demOp !== '<=' && totalS < totalD) h += '　<span class="warn">供給小於需求，需求一定滿足不了，此問題會無可行解！</span>';
  h += '</p>' + modelHTML(model);
  document.getElementById('tpModel').innerHTML = h;
  document.getElementById('tpStep3').style.display = 'block';
  document.getElementById('tpStep4').style.display = 'none';
  return { data: data, model: model };
}

function solveTransport() {
  var built = showTransportModel();
  var data = built.data, model = built.model;
  var m = data.src.length, n = data.dst.length;
  var r = solveLP(model);
  var out = document.getElementById('tpResult');
  document.getElementById('tpStep4').style.display = 'block';
  if (r.status !== 'optimal') {
    out.innerHTML = errorHTML(r);
    return;
  }
  var isMax = data.type === 'max';
  var unit = isMax ? '單位收益' : '單位成本';

  var h = '<div class="msg ok"><b>找到最佳解（Optimal）</b><span class="solve-info">' + solveInfo(r) + '</span></div>';

  // 最佳運輸方案
  h += '<h3>最佳運輸方案</h3><table class="result"><tr><th>來源地</th><th>目的地</th><th>最佳數量</th><th>' + unit + '</th><th>小計</th></tr>';
  for (var i = 0; i < m; i++) {
    for (var j = 0; j < n; j++) {
      var q = r.x[i * n + j];
      if (q > 0) {
        h += '<tr><td>' + esc(data.src[i]) + '</td><td>' + esc(data.dst[j]) + '</td><td><b>' + q + '</b></td><td>' + data.cost[i][j] + '</td><td>' + round4(q * data.cost[i][j]) + '</td></tr>';
      }
    }
  }
  h += '</table><p class="big">' + (isMax ? '最大總收益' : '最小總成本') + ' <i>Z</i><sup>*</sup> = <b>' + r.z + '</b></p>';

  // 供給地分析
  h += '<h3>結果分析</h3><table class="result"><tr><th>供給地</th><th>供應量</th><th>運出量</th><th>剩餘量</th><th>狀態</th><th>影子價格</th></tr>';
  for (var i2 = 0; i2 < m; i2++) {
    h += '<tr><td>' + esc(data.src[i2]) + '</td><td>' + data.supply[i2] + '</td><td>' + r.lhs[i2] + '</td><td>' + round4(data.supply[i2] - r.lhs[i2]) + '</td><td>' +
      (r.binding[i2] ? '<span class="bind">Binding</span>' : 'Nonbinding') + '</td><td>' + r.shadow[i2] + '</td></tr>';
  }
  h += '</table>';

  // 需求地分析
  h += '<table class="result"><tr><th>需求地</th><th>' + (data.demOp === '<=' ? '容量上限' : '需求量') + '</th><th>收到量</th><th>' + (data.demOp === '<=' ? '剩餘容量' : '是否滿足') + '</th><th>狀態</th><th>影子價格</th></tr>';
  for (var j2 = 0; j2 < n; j2++) {
    var idx = m + j2;
    var col4 = data.demOp === '<=' ? round4(data.demand[j2] - r.lhs[idx]) : (r.lhs[idx] >= data.demand[j2] - 1e-6 ? '是' : '否');
    h += '<tr><td>' + esc(data.dst[j2]) + '</td><td>' + data.demand[j2] + '</td><td>' + r.lhs[idx] + '</td><td>' + col4 + '</td><td>' +
      (r.binding[idx] ? '<span class="bind">Binding</span>' : 'Nonbinding') + '</td><td>' + r.shadow[idx] + '</td></tr>';
  }
  h += '</table>';

  // 文字說明
  h += '<div class="explain"><ul>';
  for (var i3 = 0; i3 < m; i3++) {
    var left = round4(data.supply[i3] - r.lhs[i3]);
    h += '<li>' + esc(data.src[i3]) + (left > 0 ? ' 尚餘 ' + left + ' 單位。' : ' 已全部運出（派出）。') + '</li>';
  }
  for (var j3 = 0; j3 < n; j3++) {
    var sp = r.shadow[m + j3];
    if (r.binding[m + j3] && sp !== 0) h += '<li>' + esc(data.dst[j3]) + ' 的限制為 Binding，右側值每增加 1 單位，目標值' + (sp > 0 ? '增加 ' : '減少 ') + Math.abs(sp) + '。</li>';
  }
  h += '</ul></div>';

  // 敏感度分析：路線係數範圍與供需右側值範圍（回答「價格下跌到多少要重新規劃」「最多可以增加多少」）
  h += '<h3>敏感度分析</h3>';
  h += '<table class="result"><tr><th>路線</th><th>數量</th><th>目前' + unit + '</th><th>可變範圍（方案不變）</th></tr>';
  for (var i4 = 0; i4 < m; i4++) {
    for (var j4 = 0; j4 < n; j4++) {
      var k = i4 * n + j4;
      if (r.x[k] > 0) h += '<tr><td>' + esc(data.src[i4]) + ' → ' + esc(data.dst[j4]) + '</td><td>' + r.x[k] + '</td><td>' + data.cost[i4][j4] + '</td><td>' + fmtRange(r.sens.objRange[k]) + '</td></tr>';
    }
  }
  h += '</table>' + sensitivityTableHTML(model, r);
  h += '<p class="note">第一張表：有運送的路線，單位' + (isMax ? '收益' : '成本') + '在範圍內變動時，最佳配置不變。第二張表：供給量或需求量在範圍內變動時，影子價格不變。</p>';
  out.innerHTML = h;
}
