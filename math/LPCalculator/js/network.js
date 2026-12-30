// network.js
// 網路模型（講義 W8 進階建模）：轉運問題、最短路徑、最大流量
// 輸入節點與弧線 → 自動建立 LP 模型 → 求解 → 結果分析與網路圖

// 講義範例
var NET_EXAMPLES = {
  // Walsh 水果公司：農場 → 加工廠 → 配銷中心
  trans: {
    nodes: [
      { name: 'Ohio', type: 'supply', amt: 72 },
      { name: 'Pennsylvania', type: 'supply', amt: 105 },
      { name: 'New York', type: 'supply', amt: 83 },
      { name: 'Indiana', type: 'trans', amt: 0 },
      { name: 'Georgia', type: 'trans', amt: 0 },
      { name: 'Virginia', type: 'demand', amt: 90 },
      { name: 'Kentucky', type: 'demand', amt: 80 },
      { name: 'Louisiana', type: 'demand', amt: 120 }
    ],
    arcs: [
      { from: 'Ohio', to: 'Indiana', v: 16 }, { from: 'Ohio', to: 'Georgia', v: 21 },
      { from: 'Pennsylvania', to: 'Indiana', v: 18 }, { from: 'Pennsylvania', to: 'Georgia', v: 16 },
      { from: 'New York', to: 'Indiana', v: 22 }, { from: 'New York', to: 'Georgia', v: 25 },
      { from: 'Indiana', to: 'Virginia', v: 23 }, { from: 'Indiana', to: 'Kentucky', v: 15 }, { from: 'Indiana', to: 'Louisiana', v: 29 },
      { from: 'Georgia', to: 'Virginia', v: 20 }, { from: 'Georgia', to: 'Kentucky', v: 17 }, { from: 'Georgia', to: 'Louisiana', v: 24 }
    ]
  },
  // 最短路徑：節點 1 → 節點 7（距離：公里）
  sp: {
    nodes: ['1', '2', '3', '4', '5', '6', '7'].map(function (n) { return { name: n }; }),
    arcs: [
      { from: '1', to: '2', v: 21 }, { from: '1', to: '3', v: 17 }, { from: '1', to: '4', v: 30 },
      { from: '2', to: '4', v: 10 }, { from: '2', to: '5', v: 25 }, { from: '3', to: '4', v: 12 },
      { from: '3', to: '6', v: 25 }, { from: '4', to: '5', v: 18 }, { from: '4', to: '6', v: 10 },
      { from: '4', to: '7', v: 9 }, { from: '5', to: '7', v: 12 }, { from: '6', to: '7', v: 15 }
    ],
    s: '1', t: '7', undirected: false
  },
  // 國際快遞包裹服務中心：第 1 站 → 第 7 站（每日最大噸數，含反向容量）
  mf: {
    nodes: ['1', '2', '3', '4', '5', '6', '7'].map(function (n) { return { name: n }; }),
    arcs: [
      { from: '1', to: '2', v: 6, back: 0 }, { from: '1', to: '3', v: 5, back: 1 },
      { from: '2', to: '4', v: 2, back: 1 }, { from: '2', to: '6', v: 3, back: 4 },
      { from: '3', to: '4', v: 7, back: 2 }, { from: '3', to: '5', v: 3, back: 0 },
      { from: '3', to: '7', v: 4, back: 0 }, { from: '4', to: '5', v: 2, back: 6 },
      { from: '4', to: '6', v: 4, back: 2 }, { from: '5', to: '7', v: 9, back: 0 },
      { from: '6', to: '7', v: 4, back: 0 }
    ],
    s: '1', t: '7'
  }
};

var NET_INTRO = {
  trans: '<b>轉運模式（Transshipment Model）</b>：貨物可以經過中間的轉運點（例如加工廠、物流中心）再送到需求點。' +
    '轉運點本身不生產也不消耗產品，所以必須滿足 <b>流入量 = 流出量</b>。範例：Walsh 水果公司（農場 → 加工廠 → 配銷中心）。',
  sp: '<b>最短路徑問題（Shortest Path）</b>：x<sub>ij</sub> 為 0-1 變數，1 表示路徑經過弧線 (i, j)。' +
    '起點必須選一條出口、終點必須有一條入口，中間節點「進入就必須離開」（流量平衡）。範例：由節點 1 至節點 7 的最短路徑。',
  mf: '<b>最大流量問題（Maximal Flow）</b>：x<sub>ij</sub> 為由節點 i 流向 j 的流量，F 為總流量。' +
    'Source：流出 − 流入 = F；Sink：流入 − 流出 = F；中間節點流入 = 流出；0 ≤ x<sub>ij</sub> ≤ 容量。保留所有反向弧，是否使用由最佳解決定。範例：國際快遞包裹服務中心。'
};

var NODE_TYPE_TEXT = { supply: '供應點', trans: '轉運點', demand: '需求點' };

function netKind() {
  return document.querySelector('input[name="netKind"]:checked').value;
}

// ---------- 輸入表格 ----------

function buildNetTables(data) {
  var kind = netKind();

  // 節點表
  var h = '<tr><th>節點名稱</th>' + (kind === 'trans' ? '<th>類型</th><th>供應量 / 需求量</th>' : '') + '<th></th></tr>';
  data.nodes.forEach(function (nd, i) {
    h += '<tr><td><input type="text" class="net-name" value="' + esc(nd.name) + '"></td>';
    if (kind === 'trans') {
      h += '<td><select class="net-type">';
      for (var t in NODE_TYPE_TEXT) h += '<option value="' + t + '"' + (nd.type === t ? ' selected' : '') + '>' + NODE_TYPE_TEXT[t] + '</option>';
      h += '</select></td><td><input type="number" class="net-amt" value="' + (nd.amt || 0) + '"></td>';
    }
    h += '<td><button class="del" onclick="deleteNetRow(\'nodes\',' + i + ')">刪除</button></td></tr>';
  });
  document.getElementById('netNodes').innerHTML = h;

  // 弧線表
  var head = { trans: '<th>單位運輸成本</th>', sp: '<th>距離</th>', mf: '<th>容量 i→j</th><th>反向容量 j→i</th>' }[kind];
  h = '<tr><th>' + (kind === 'mf' ? '節點 i' : '起點') + '</th><th>' + (kind === 'mf' ? '節點 j' : '終點') + '</th>' + head + '<th></th></tr>';
  data.arcs.forEach(function (a, i) {
    h += '<tr><td><input type="text" class="net-from" value="' + esc(a.from) + '"></td>' +
      '<td><input type="text" class="net-to" value="' + esc(a.to) + '"></td>' +
      '<td><input type="number" class="net-v" value="' + a.v + '"></td>';
    if (kind === 'mf') h += '<td><input type="number" class="net-back" value="' + (a.back || 0) + '"></td>';
    h += '<td><button class="del" onclick="deleteNetRow(\'arcs\',' + i + ')">刪除</button></td></tr>';
  });
  document.getElementById('netArcs').innerHTML = h;

  // 起點 / 終點
  document.getElementById('netST').style.display = kind === 'trans' ? 'none' : 'block';
  document.getElementById('netUndirBox').style.display = kind === 'sp' ? 'inline' : 'none';
  if (kind !== 'trans') {
    renderNetST(data.s, data.t);
    document.getElementById('netUndirected').checked = !!data.undirected;
  }
  hideNetSteps();
}

// 起點、終點下拉選單（節點名稱改變時跟著更新）
function renderNetST(s, t) {
  var names = [];
  document.querySelectorAll('.net-name').forEach(function (e) { if (e.value.trim()) names.push(e.value.trim()); });
  ['netS', 'netT'].forEach(function (id, k) {
    var sel = document.getElementById(id);
    var cur = (k === 0 ? s : t) || sel.value;
    sel.innerHTML = names.map(function (n) { return '<option>' + esc(n) + '</option>'; }).join('');
    if (names.indexOf(cur) >= 0) sel.value = cur;
    else if (k === 1 && names.length) sel.value = names[names.length - 1];
  });
}

function readNet() {
  var kind = netKind();
  var data = { kind: kind, nodes: [], arcs: [] };
  var names = document.querySelectorAll('.net-name');
  var types = document.querySelectorAll('.net-type');
  var amts = document.querySelectorAll('.net-amt');
  for (var i = 0; i < names.length; i++) {
    data.nodes.push({
      name: names[i].value.trim(),
      type: types[i] ? types[i].value : '',
      amt: amts[i] ? Number(amts[i].value) || 0 : 0
    });
  }
  var froms = document.querySelectorAll('.net-from');
  var tos = document.querySelectorAll('.net-to');
  var vs = document.querySelectorAll('.net-v');
  var backs = document.querySelectorAll('.net-back');
  for (var j = 0; j < froms.length; j++) {
    data.arcs.push({
      from: froms[j].value.trim(),
      to: tos[j].value.trim(),
      v: Number(vs[j].value) || 0,
      back: backs[j] ? Number(backs[j].value) || 0 : 0
    });
  }
  data.s = document.getElementById('netS').value;
  data.t = document.getElementById('netT').value;
  data.undirected = document.getElementById('netUndirected').checked;
  return data;
}

function addNetNode() {
  var d = readNet();
  d.nodes.push({ name: String(d.nodes.length + 1), type: 'trans', amt: 0 });
  buildNetTables(d);
}

function addNetArc() {
  var d = readNet();
  d.arcs.push({ from: '', to: '', v: 0, back: 0 });
  buildNetTables(d);
}

function deleteNetRow(what, i) {
  var d = readNet();
  d[what].splice(i, 1);
  buildNetTables(d);
}

function loadNetExample() {
  var ex = JSON.parse(JSON.stringify(NET_EXAMPLES[netKind()]));
  document.getElementById('netIntro').innerHTML = NET_INTRO[netKind()];
  buildNetTables(ex);
}

function hideNetSteps() {
  document.getElementById('netStep3').style.display = 'none';
  document.getElementById('netStep4').style.display = 'none';
  document.getElementById('netMsg').innerHTML = '';
}

// ---------- 建立模型 ----------

// 節點代號：名稱都很短就直接用名稱，否則用第一個字母（重複時改用編號）
function nodeCodes(nodes) {
  var names = nodes.map(function (n) { return n.name; });
  if (names.every(function (n) { return n.length <= 2; })) return names;
  var first = names.map(function (n) { return n.charAt(0).toUpperCase(); });
  var unique = first.every(function (c, i) { return first.indexOf(c) === i; });
  return unique ? first : names.map(function (n, i) { return String(i + 1); });
}

// 檢查輸入，有錯誤回傳錯誤訊息
function checkNet(d) {
  var names = d.nodes.map(function (n) { return n.name; });
  if (names.length < 2) return '至少需要兩個節點。';
  for (var i = 0; i < names.length; i++) {
    if (!names[i]) return '第 ' + (i + 1) + ' 個節點沒有名稱。';
    if (names.indexOf(names[i]) !== i) return '節點名稱「' + names[i] + '」重複。';
  }
  if (d.arcs.length === 0) return '請至少輸入一條弧線。';
  for (var j = 0; j < d.arcs.length; j++) {
    var a = d.arcs[j];
    if (names.indexOf(a.from) < 0 || names.indexOf(a.to) < 0) return '第 ' + (j + 1) + ' 條弧線的節點「' + (names.indexOf(a.from) < 0 ? a.from : a.to) + '」不存在。';
    if (a.from === a.to) return '第 ' + (j + 1) + ' 條弧線的起點和終點相同。';
    if (a.v < 0 || a.back < 0) return '第 ' + (j + 1) + ' 條弧線的數值不可為負。';
  }
  if (d.kind !== 'trans' && d.s === d.t) return '起點和終點不能相同。';
  if (d.kind === 'trans') {
    if (!d.nodes.some(function (n) { return n.type === 'supply'; })) return '至少需要一個供應點。';
    if (!d.nodes.some(function (n) { return n.type === 'demand'; })) return '至少需要一個需求點。';
  }
  return '';
}

// 回傳 { model, arcs: [{ i, j, cap }], codes, ... }
function buildNetModel(d) {
  var idx = {};
  d.nodes.forEach(function (n, i) { idx[n.name] = i; });
  var codes = nodeCodes(d.nodes);
  var N = d.nodes.length;

  // 有向弧線
  var arcs = [];
  function hasArc(i, j) { return arcs.some(function (a) { return a.i === i && a.j === j; }); }
  d.arcs.forEach(function (a) {
    var i = idx[a.from], j = idx[a.to];
    if (!hasArc(i, j)) arcs.push({ i: i, j: j, v: a.v });
    if (d.kind === 'mf' && !hasArc(j, i)) arcs.push({ i: j, j: i, v: a.back });      // 反向弧全部保留
    if (d.kind === 'sp' && d.undirected && !hasArc(j, i)) arcs.push({ i: j, j: i, v: a.v });
  });

  var model = { type: d.kind === 'mf' ? 'max' : 'min', vars: [], cons: [] };
  arcs.forEach(function (a) {
    model.vars.push({
      name: 'x_' + codes[a.i] + codes[a.j],
      label: d.nodes[a.i].name + '→' + d.nodes[a.j].name,
      c: d.kind === 'mf' ? 0 : a.v,
      nonneg: true,
      kind: d.kind === 'sp' ? 'bin' : 'cont'
    });
  });
  if (d.kind === 'mf') model.vars.push({ name: 'F', label: '總流量', c: 1, nonneg: true, kind: 'cont' });
  var nv = model.vars.length;

  // 節點 k 的「流出 − 流入」係數
  function outMinusIn(k) {
    var a = [];
    for (var q = 0; q < nv; q++) a.push(0);
    arcs.forEach(function (arc, q) {
      if (arc.i === k) a[q] += 1;
      if (arc.j === k) a[q] -= 1;
    });
    return a;
  }
  function neg(a) { return a.map(function (v) { return v === 0 ? 0 : -v; }); }

  var totalS = 0, totalD = 0;
  if (d.kind === 'trans') {
    d.nodes.forEach(function (n) {
      if (n.type === 'supply') totalS += n.amt;
      if (n.type === 'demand') totalD += n.amt;
    });
    // 供不應求：供應點全部運出（=），需求點 ≤；供過於求：供應點 ≤，需求點全部滿足（=）
    var supOp = totalS > totalD ? '<=' : '=';
    var demOp = totalS < totalD ? '<=' : '=';
    d.nodes.forEach(function (n, k) {
      if (n.type === 'supply') model.cons.push({ name: n.name + ' 供應（流出−流入）', a: outMinusIn(k), op: supOp, rhs: n.amt, node: k });
      else if (n.type === 'demand') model.cons.push({ name: n.name + ' 需求（流入−流出）', a: neg(outMinusIn(k)), op: demOp, rhs: n.amt, node: k });
      else model.cons.push({ name: n.name + ' 轉運（流入−流出）', a: neg(outMinusIn(k)), op: '=', rhs: 0, node: k });
    });
  } else {
    var s = idx[d.s], t = idx[d.t];
    for (var k = 0; k < N; k++) {
      var a;
      if (k === s) {
        a = outMinusIn(k);
        if (d.kind === 'mf') { a[nv - 1] = -1; model.cons.push({ name: d.s + ' 起點（流出−流入−F）', a: a, op: '=', rhs: 0, node: k }); }
        else model.cons.push({ name: d.s + ' 起點（流出−流入）', a: a, op: '=', rhs: 1, node: k });
      } else if (k === t) {
        a = neg(outMinusIn(k));
        if (d.kind === 'mf') { a[nv - 1] = -1; model.cons.push({ name: d.t + ' 終點（流入−流出−F）', a: a, op: '=', rhs: 0, node: k }); }
        else model.cons.push({ name: d.t + ' 終點（流入−流出）', a: a, op: '=', rhs: 1, node: k });
      } else {
        model.cons.push({ name: d.nodes[k].name + ' 流量平衡', a: neg(outMinusIn(k)), op: '=', rhs: 0, node: k });
      }
    }
    // 最大流量的容量限制 x_ij ≤ u_ij
    if (d.kind === 'mf') {
      arcs.forEach(function (arc, q) {
        var c = [];
        for (var p = 0; p < nv; p++) c.push(p === q ? 1 : 0);
        model.cons.push({ name: '容量 ' + d.nodes[arc.i].name + '→' + d.nodes[arc.j].name, a: c, op: '<=', rhs: arc.v, cap: true });
      });
    }
  }
  return { data: d, model: model, arcs: arcs, codes: codes, totalS: totalS, totalD: totalD };
}

// 顯示模型（最大流量的容量限制很多條，改用精簡的寫法）
function netModelHTML(b) {
  var m = b.model;
  var view = { type: m.type, vars: m.vars, cons: m.cons.filter(function (c) { return !c.cap; }) };
  var h = '<p>決策變數：<i>x<sub>ij</sub></i> = ' +
    { trans: '由節點 i 運至節點 j 的數量', sp: '1 表示路徑經過弧線 (i, j)，0 表示不經過', mf: '由節點 i 流向節點 j 的流量' }[b.data.kind] +
    '（共 ' + b.arcs.length + ' 個' + (b.data.kind === 'mf' ? '，另設 F = 總流量' : '') + '）</p>';
  if (b.data.kind === 'trans') {
    h += '<p>總供給量 = ' + b.totalS + '，總需求量 = ' + b.totalD;
    if (b.totalS < b.totalD) h += '　<span class="warn">供不應求：供應點全部運出（=），需求限制改用 ≤</span>';
    else if (b.totalS > b.totalD) h += '　<span class="warn">供過於求：需求全部滿足（=），供應限制改用 ≤</span>';
    h += '</p>';
  }
  h += modelHTML(view);
  if (b.data.kind === 'mf') {
    h += '<div class="model"><p>容量限制（0 ≤ <i>x<sub>ij</sub></i> ≤ <i>u<sub>ij</sub></i>）：</p><div class="cap-grid">';
    m.cons.forEach(function (c) {
      if (!c.cap) return;
      var q = c.a.indexOf(1);
      h += '<span>' + varName(m.vars[q].name) + ' ≤ ' + c.rhs + '</span>';
    });
    h += '</div></div>';
  }
  return h;
}

function showNetModel() {
  var d = readNet();
  var err = checkNet(d);
  if (err) {
    document.getElementById('netMsg').innerHTML = '<div class="msg error">' + err + '</div>';
    document.getElementById('netStep3').style.display = 'none';
    document.getElementById('netStep4').style.display = 'none';
    return null;
  }
  document.getElementById('netMsg').innerHTML = '';
  var b = buildNetModel(d);
  document.getElementById('netModel').innerHTML = netModelHTML(b);
  document.getElementById('netStep3').style.display = 'block';
  document.getElementById('netStep4').style.display = 'none';
  return b;
}

// ---------- 求解與結果 ----------

function solveNet() {
  var b = showNetModel();
  if (!b) return;
  var r = solveLP(b.model);
  var out = document.getElementById('netResult');
  document.getElementById('netStep4').style.display = 'block';
  if (r.status !== 'optimal') {
    var extra = b.data.kind === 'sp' ? '<p class="note">最短路徑無可行解，表示從起點沒有路徑可以到達終點（請檢查弧線方向，或勾選「弧線可雙向通行」）。</p>' : '';
    out.innerHTML = errorHTML(r) + extra;
    return;
  }
  if (b.data.kind === 'mf') r = tidyMaxFlow(b, r);
  var h = '<div class="msg ok"><b>找到最佳解（Optimal）</b></div>';
  if (b.data.kind === 'trans') h += transResultHTML(b, r);
  else if (b.data.kind === 'sp') h += spResultHTML(b, r);
  else h += mfResultHTML(b, r);
  h += '<h3>網路圖</h3><canvas id="netGraph"></canvas><p class="note" id="netLegend"></p>';
  out.innerHTML = h;
  drawNetwork(document.getElementById('netGraph'), b, r);
}

function transResultHTML(b, r) {
  var d = b.data;
  var h = '<h3>最佳運送方案</h3><table class="result"><tr><th>變數</th><th>起點</th><th>終點</th><th>運送量</th><th>單位成本</th><th>成本小計</th></tr>';
  b.arcs.forEach(function (a, q) {
    if (r.x[q] > 0) {
      h += '<tr><td>' + varName(b.model.vars[q].name) + '</td><td>' + d.nodes[a.i].name + '</td><td>' + d.nodes[a.j].name + '</td><td><b>' + r.x[q] + '</b></td><td>' + a.v + '</td><td>' + round4(a.v * r.x[q]) + '</td></tr>';
    }
  });
  h += '</table><p class="big">最小總運輸成本 <i>Z</i><sup>*</sup> = <b>' + r.z + '</b></p>';

  // 各節點的流量平衡檢查
  h += '<h3>流量平衡檢查</h3><table class="result"><tr><th>節點</th><th>類型</th><th>流入量</th><th>流出量</th><th>供應 / 需求量</th><th>說明</th><th>影子價格</th></tr>';
  var notes = [];
  d.nodes.forEach(function (n, k) {
    var fin = 0, fout = 0;
    b.arcs.forEach(function (a, q) {
      if (a.j === k) fin += r.x[q];
      if (a.i === k) fout += r.x[q];
    });
    fin = round4(fin); fout = round4(fout);
    var say;
    if (n.type === 'supply') {
      var left = round4(n.amt - (fout - fin));
      say = left > 0 ? '尚餘 ' + left : '全部運出';
    } else if (n.type === 'demand') {
      var lack = round4(n.amt - (fin - fout));
      say = lack > 0 ? '<span class="warn">未滿足 ' + lack + '</span>' : '已滿足';
      if (lack > 0) notes.push(n.name + ' 尚有 ' + lack + ' 的需求未滿足。');
    } else {
      say = fin === fout ? '<span class="bind">流入 = 流出 ✓</span>' : '<span class="warn">不平衡</span>';
    }
    var ci = indexOfNode(b.model, k);
    h += '<tr><td>' + n.name + '</td><td>' + NODE_TYPE_TEXT[n.type] + '</td><td>' + fin + '</td><td>' + fout + '</td><td>' + (n.type === 'trans' ? '-' : n.amt) + '</td><td>' + say + '</td><td>' + (r.shadow ? r.shadow[ci] : '-') + '</td></tr>';
  });
  h += '</table><div class="explain"><ul>';
  if (b.totalS < b.totalD) notes.push('原因：總供給量 ' + b.totalS + ' < 總需求量 ' + b.totalD + '（供不應求）。');
  notes.push('轉運點滿足「流入量 = 流出量」，符合轉運模式的要求。');
  notes.forEach(function (s) { h += '<li>' + s + '</li>'; });
  h += '</ul></div>';
  return h;
}

function indexOfNode(model, k) {
  for (var i = 0; i < model.cons.length; i++) if (model.cons[i].node === k) return i;
  return -1;
}

function spResultHTML(b, r) {
  var d = b.data;
  var idx = {};
  d.nodes.forEach(function (n, i) { idx[n.name] = i; });
  // 從起點沿著 x = 1 的弧線走到終點
  var path = [idx[d.s]], seg = [], cur = idx[d.s], guard = 0;
  while (cur !== idx[d.t] && guard++ < d.nodes.length) {
    var q = -1;
    for (var p = 0; p < b.arcs.length; p++) if (b.arcs[p].i === cur && r.x[p] === 1) { q = p; break; }
    if (q < 0) break;
    seg.push(q);
    cur = b.arcs[q].j;
    path.push(cur);
  }
  var h = '<h3>選擇的弧線</h3><p>';
  var ones = [];
  b.model.vars.forEach(function (v, q) { if (r.x[q] === 1) ones.push(varName(v.name) + ' = 1'); });
  h += ones.join('，') + '；其餘皆為 0。</p>';
  h += '<h3>最短路徑</h3><p class="big"><b>' + path.map(function (k) { return d.nodes[k].name; }).join(' → ') + '</b></p>';
  h += '<table class="result"><tr><th>路段</th><th>距離</th></tr>';
  seg.forEach(function (q) {
    h += '<tr><td>' + d.nodes[b.arcs[q].i].name + ' → ' + d.nodes[b.arcs[q].j].name + '</td><td>' + b.arcs[q].v + '</td></tr>';
  });
  h += '<tr class="best"><td>總距離</td><td>' + seg.map(function (q) { return b.arcs[q].v; }).join(' + ') + ' = ' + r.z + '</td></tr></table>';
  h += '<p class="big">最短距離 <i>Z</i><sup>*</sup> = <b>' + r.z + '</b></p>';
  h += '<div class="explain"><p>本模型和指派模式相似（0-1 變數、成本最小化），差別在於最短路徑需要滿足路徑連續性，所以加上了中間節點的流量平衡限制。</p></div>';
  return h;
}

function mfResultHTML(b, r) {
  var d = b.data;
  var nv = b.model.vars.length;
  var F = r.x[nv - 1];
  var h = '<p class="big">最大流量 <i>F</i><sup>*</sup> = <b>' + F + '</b></p>';

  // 每一對節點只看淨流量
  h += '<h3>各弧線流量</h3><table class="result"><tr><th>變數</th><th>弧線</th><th>流量</th><th>容量</th><th>狀態</th></tr>';
  b.arcs.forEach(function (a, q) {
    var back = findArc(b.arcs, a.j, a.i);
    var net = round4(r.x[q] - (back >= 0 ? r.x[back] : 0));
    if (net > 0) {
      h += '<tr><td>' + varName(b.model.vars[q].name) + '</td><td>' + d.nodes[a.i].name + ' → ' + d.nodes[a.j].name + '</td><td><b>' + net + '</b></td><td>' + a.v + '</td><td>' +
        (net >= a.v ? '<span class="bind">飽和（滿載）</span>' : '尚可再送 ' + round4(a.v - net)) + '</td></tr>';
    }
  });
  h += '</table><p class="note">其餘流量皆為 0。最大流量的最佳解通常不只一組，此為其中一組。</p>';

  // 最小割：在剩餘網路中，從起點還能到達的節點集合 S
  var idx = {};
  d.nodes.forEach(function (n, i) { idx[n.name] = i; });
  var inS = d.nodes.map(function () { return false; });
  var queue = [idx[d.s]];
  inS[idx[d.s]] = true;
  while (queue.length) {
    var u = queue.shift();
    b.arcs.forEach(function (a, q) {
      if (a.i !== u || inS[a.j]) return;
      var back = findArc(b.arcs, a.j, a.i);
      var resid = a.v - r.x[q] + (back >= 0 ? r.x[back] : 0);
      if (resid > 1e-6) { inS[a.j] = true; queue.push(a.j); }
    });
  }
  var cut = [], cutSum = 0;
  b.arcs.forEach(function (a) {
    if (inS[a.i] && !inS[a.j] && a.v > 0) { cut.push(d.nodes[a.i].name + '→' + d.nodes[a.j].name + '（' + a.v + '）'); cutSum += a.v; }
  });
  var S = d.nodes.filter(function (n, i) { return inS[i]; }).map(function (n) { return n.name; });
  h += '<h3>瓶頸分析（最小割）</h3><div class="explain"><ul>' +
    '<li>起點這一側的節點 S = {' + S.join(', ') + '}</li>' +
    '<li>由 S 通往另一側的弧線：' + cut.join('、') + '</li>' +
    '<li>這些弧線的容量合計 = ' + round4(cutSum) + '，等於最大流量 F* = ' + F + '（最大流量 = 最小割）。它們就是整個網路的瓶頸，要增加運量必須先擴充這些路線。</li>';
  var outCap = 0;
  b.arcs.forEach(function (a) { if (a.i === idx[d.s]) outCap += a.v; });
  h += '<li>求解前分析：起點的總輸出能力為 ' + outCap + '，所以 F ≤ ' + outCap + '。</li></ul></div>';
  return h;
}

// 最大流量的最佳解不唯一，求解器有時會給出繞圈的流量（例如 4→3 又 3→…→4）。
// 固定 F = F* 後再解一次「總流量 Σx 最小」，得到比較乾淨、容易解讀的流量配置（F* 不變）。
function tidyMaxFlow(b, r) {
  var nv = b.model.vars.length;
  var F = r.x[nv - 1];
  var m2 = JSON.parse(JSON.stringify(b.model));
  m2.type = 'min';
  m2.vars.forEach(function (v, q) { v.c = q === nv - 1 ? 0 : 1; });
  var a = [];
  for (var q = 0; q < nv; q++) a.push(q === nv - 1 ? 1 : 0);
  m2.cons.push({ name: 'F = F*', a: a, op: '>=', rhs: F - 1e-6 });
  var r2 = runSolver(m2, false);
  if (r2.status !== 'optimal') return r;
  r.x = r2.x.map(round4);
  r.x[nv - 1] = F;
  return r;
}

function findArc(arcs, i, j) {
  for (var q = 0; q < arcs.length; q++) if (arcs[q].i === i && arcs[q].j === j) return q;
  return -1;
}

// ---------- 網路圖 ----------

function drawNetwork(canvas, b, r) {
  var d = b.data, N = d.nodes.length, kind = d.kind;
  var idx = {};
  d.nodes.forEach(function (n, i) { idx[n.name] = i; });

  // 1. 分層：從起點（或所有供應點）做 BFS，深度就是第幾欄
  var adj = d.nodes.map(function () { return []; });
  d.arcs.forEach(function (a) {
    var i = idx[a.from], j = idx[a.to];
    adj[i].push(j);
    if (kind !== 'trans') adj[j].push(i);
  });
  var depth = d.nodes.map(function () { return -1; });
  var queue = [];
  d.nodes.forEach(function (n, i) {
    if ((kind === 'trans' && n.type === 'supply') || (kind !== 'trans' && n.name === d.s)) { depth[i] = 0; queue.push(i); }
  });
  while (queue.length) {
    var u = queue.shift();
    adj[u].forEach(function (v) { if (depth[v] < 0) { depth[v] = depth[u] + 1; queue.push(v); } });
  }
  depth = depth.map(function (v) { return v < 0 ? 0 : v; });
  if (kind !== 'trans') {
    // 終點單獨放在最右邊
    var t = idx[d.t], mx = 0;
    depth.forEach(function (v, i) { if (i !== t) mx = Math.max(mx, v); });
    depth[t] = mx + 1;
  }
  var L = Math.max.apply(null, depth) + 1;
  var layers = [];
  for (var l = 0; l < L; l++) layers.push([]);
  depth.forEach(function (v, i) { layers[v].push(i); });

  // 2. 同一欄的順序：依照前面欄位中相鄰節點的平均位置排序，減少交叉
  var pos = d.nodes.map(function () { return 0; });
  layers.forEach(function (layer, li) {
    if (li > 0) {
      var key = {};
      layer.forEach(function (i) {
        var s = 0, c = 0;
        adj[i].concat(d.arcs.filter(function (a) { return idx[a.to] === i; }).map(function (a) { return idx[a.from]; })).forEach(function (j) {
          if (depth[j] < li) { s += pos[j]; c++; }
        });
        key[i] = c ? s / c : i;
      });
      layer.sort(function (a, c) { return key[a] - key[c]; });
    }
    layer.forEach(function (i, k) { pos[i] = layer.length === 1 ? 0.5 : k / (layer.length - 1); });
  });

  // 3. 座標
  var maxCount = Math.max.apply(null, layers.map(function (x) { return x.length; }));
  var W = 760, H = Math.max(300, maxCount * 100 + 40);
  var dpr = Math.max(2, window.devicePixelRatio || 1); // 至少 2 倍，放大時才清楚
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + 'px';
  var ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var R = 20, padX = 70, padY = 50;
  var P = d.nodes.map(function (n, i) {
    var x = L === 1 ? W / 2 : padX + depth[i] / (L - 1) * (W - padX * 2);
    var cnt = layers[depth[i]].length;
    var y = cnt === 1 ? H / 2 : padY + pos[i] * (H - padY * 2);
    return { x: x, y: y };
  });

  // 4. 每條弧線的流量
  var flowOf = {};
  b.arcs.forEach(function (a, q) { flowOf[a.i + '-' + a.j] = r.x[q]; });
  var onPath = {};
  if (kind === 'sp') b.arcs.forEach(function (a, q) { if (r.x[q] === 1) { onPath[a.i + '-' + a.j] = true; onPath[a.j + '-' + a.i] = true; } });

  // 畫弧線（同一欄、距離較遠的兩點用曲線，避免穿過中間的節點）
  d.arcs.forEach(function (a) {
    var i = idx[a.from], j = idx[a.to];
    var f = flowOf[i + '-' + j] || 0, fb = flowOf[j + '-' + i] || 0;
    var from = i, to = j, used = false, label = '';
    if (kind === 'trans') { used = f > 0; label = used ? String(f) : String(a.v); }
    else if (kind === 'sp') {
      used = !!onPath[i + '-' + j];
      if (used && d.undirected && (flowOf[j + '-' + i] || 0) === 1) { from = j; to = i; }
      label = String(a.v);
    } else {
      var net = round4(f - fb);
      used = net !== 0;
      if (net < 0) { from = j; to = i; }
      label = used ? Math.abs(net) + ' / ' + (net > 0 ? a.v : a.back) : '';
    }
    var p0 = P[from], p2 = P[to];
    var cx = (p0.x + p2.x) / 2, cy = (p0.y + p2.y) / 2;
    if (depth[from] === depth[to] && Math.abs(pos[from] - pos[to]) * (layers[depth[from]].length - 1) > 1.01) cx += 60;
    var s = shrink(p0, { x: cx, y: cy }, R), e = shrink(p2, { x: cx, y: cy }, R + 2);
    ctx.strokeStyle = used ? (kind === 'sp' ? '#d6336c' : '#2b8a3e') : '#b5bec9';
    ctx.lineWidth = used ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(cx, cy, e.x, e.y);
    ctx.stroke();
    if (kind !== 'mf' || used) arrow(ctx, { x: cx, y: cy }, e, ctx.strokeStyle);

    // 標籤
    if (kind === 'mf' && !used) {
      // 沒有流量時，把兩個方向的容量分別標在靠近出發節點的位置（和講義圖的標法相同）
      tag(ctx, bez(P[i], cx, cy, P[j], 0.22), String(a.v), '#666', false);
      tag(ctx, bez(P[i], cx, cy, P[j], 0.78), String(a.back), '#666', false);
    } else {
      tag(ctx, bez(p0, cx, cy, p2, 0.5), label, used ? ctx.strokeStyle : '#666', used);
    }
  });

  // 畫節點
  var COLOR = { supply: '#2b5d9b', trans: '#6c757d', demand: '#d9480f' };
  d.nodes.forEach(function (n, i) {
    var col = kind === 'trans' ? COLOR[n.type] : (n.name === d.s ? '#2b8a3e' : n.name === d.t ? '#c92a2a' : '#2b5d9b');
    ctx.beginPath();
    ctx.arc(P[i].x, P[i].y, R, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.fillStyle = 'white';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.codes[i], P[i].x, P[i].y);
    var sub = n.name !== b.codes[i] ? n.name : '';
    if (kind === 'trans' && n.type !== 'trans') sub += (sub ? ' ' : '') + '(' + n.amt + ')';
    if (sub) {
      ctx.fillStyle = '#333';
      ctx.font = '12px "Microsoft JhengHei", sans-serif';
      ctx.fillText(sub, P[i].x, P[i].y + R + 12);
    }
  });

  document.getElementById('netLegend').innerHTML = {
    trans: '藍色：供應點、灰色：轉運點、橘色：需求點（括號內為供應量 / 需求量）。綠色粗線為有運送的路線，數字為運送量；灰線上的數字為單位運輸成本。',
    sp: '綠色：起點、紅色：終點。紅色粗線為最短路徑，線上數字為距離。',
    mf: '綠色：起點、紅色：終點。綠色粗線為有流量的弧線，標示「流量 / 容量」；灰線兩端的數字為從靠近的那個節點出發的容量。'
  }[kind];
}

function shrink(p, toward, dist) {
  var dx = toward.x - p.x, dy = toward.y - p.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: p.x + dx / len * dist, y: p.y + dy / len * dist };
}

function bez(p0, cx, cy, p2, t) {
  var u = 1 - t;
  return { x: u * u * p0.x + 2 * u * t * cx + t * t * p2.x, y: u * u * p0.y + 2 * u * t * cy + t * t * p2.y };
}

function arrow(ctx, from, to, color) {
  var ang = Math.atan2(to.y - from.y, to.x - from.x), s = 10;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - s * Math.cos(ang - 0.4), to.y - s * Math.sin(ang - 0.4));
  ctx.lineTo(to.x - s * Math.cos(ang + 0.4), to.y - s * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
}

function tag(ctx, p, text, color, bold) {
  if (!text) return;
  ctx.font = (bold ? 'bold ' : '') + '12px sans-serif';
  var w = ctx.measureText(text).width + 6;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(p.x - w / 2, p.y - 8, w, 16);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, p.x, p.y);
}

// ---------- 初始化 ----------

function initNetwork() {
  document.querySelectorAll('input[name="netKind"]').forEach(function (e) {
    e.addEventListener('change', loadNetExample);
  });
  // 節點名稱改變時更新起點 / 終點選單；任何資料改變就隱藏舊的模型和結果
  document.getElementById('netNodes').addEventListener('input', function () { renderNetST(); });
  ['netNodes', 'netArcs'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', hideNetSteps);
    document.getElementById(id).addEventListener('change', hideNetSteps);
  });
  ['netS', 'netT', 'netUndirected'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', hideNetSteps);
  });
  loadNetExample();
}
