// dea.js
// 資料包絡分析 DEA（講義 W5：Data Envelopment Analysis）
// 對每個受評單位 o 解一次線性規劃（投入導向，包絡形式）：
//   min E
//   s.t. Σ λ_j × 產出_rj ≥ 產出_ro          （合成單位的每項產出不少於受評單位）
//        Σ λ_j × 投入_ij ≤ E × 投入_io      （合成單位只需要受評單位 E 倍的投入）
//        λ_j ≥ 0（CCR）；BCC 另外加上 Σ λ_j = 1
// E = 1 代表找不到更有效率的組合 → 相對有效率；E < 1 代表合成單位只用 E 倍資源就能有相同產出。
//
// data = { inNames: [], outNames: [], units: [{ name, inp: [], out: [] }], rts: 'crs' | 'vrs' }

var DEA_EXAMPLES = {
  school: {
    title: 'W5 四所高中的效率評估（Alton、Beeks、Carey、Delancey）',
    desc: '投入：師生比、每位學生補助款、家長平均教育年數；產出：閱讀、數學、歷史平均成績。講義答案：Delancey 效率 0.8187，參考對象為 Beeks 與 Carey。',
    data: {
      inNames: ['師生比', '每生補助款', '家長教育年數'],
      outNames: ['閱讀', '數學', '歷史'],
      units: [
        { name: 'Alton', inp: [15, 260, 11.3], out: [86, 75, 71] },
        { name: 'Beeks', inp: [12, 320, 10.5], out: [82, 72, 67] },
        { name: 'Carey', inp: [14, 340, 12], out: [81, 79, 80] },
        { name: 'Delancey', inp: [16, 460, 13.1], out: [81, 73, 69] }
      ],
      rts: 'crs'
    }
  },
  hospital: {
    title: 'W5 練習：三家醫院的效率評估',
    desc: '三種投入（x₁～x₃）與三種產出（y₁～y₃）。每家醫院各解一次 LP，比較它與「其他醫院的加權組合」。',
    data: {
      inNames: ['投入 x1', '投入 x2', '投入 x3'],
      outNames: ['產出 y1', '產出 y2', '產出 y3'],
      units: [
        { name: '醫院 A', inp: [7, 12, 40], out: [9, 5, 18] },
        { name: '醫院 B', inp: [5, 14, 32], out: [6, 8, 9] },
        { name: '醫院 C', inp: [8, 16, 47], out: [5, 10, 12] }
      ],
      rts: 'crs'
    }
  }
};

// ---------- 求解 ----------
function deaModel(data, o) {
  var U = data.units, n = U.length, A = [], ops = [], b = [], names = [];
  data.outNames.forEach(function (nm, r) {
    A.push(U.map(function (u) { return Number(u.out[r]) || 0; }).concat([0]));
    ops.push('>='); b.push(Number(U[o].out[r]) || 0); names.push(nm);
  });
  data.inNames.forEach(function (nm, i) {
    A.push(U.map(function (u) { return Number(u.inp[i]) || 0; }).concat([-(Number(U[o].inp[i]) || 0)]));
    ops.push('<='); b.push(0); names.push(nm);
  });
  if (data.rts === 'vrs') { A.push(U.map(function () { return 1; }).concat([0])); ops.push('='); b.push(1); names.push('Σλ = 1'); }
  var c = U.map(function () { return 0; }).concat([1]);
  return { type: 'min', c: c, A: A, ops: ops, b: b, names: names };
}

function solveDEA(data) {
  var t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
  var U = data.units, units = [];
  for (var o = 0; o < U.length; o++) {
    var r = Simplex.solve(deaModel(data, o), { sensitivity: false });
    if (r.status !== 'optimal') return { status: r.status, unit: o };
    var E = Math.min(1, r.x[U.length]);
    var lam = r.x.slice(0, U.length);
    var peers = [];
    lam.forEach(function (l, j) { if (l > 1e-6) peers.push({ j: j, w: round4(l) }); });
    // 合成單位（Composite Unit）
    var cin = data.inNames.map(function (_, i) { return lam.reduce(function (s, l, j) { return s + l * U[j].inp[i]; }, 0); });
    var cout = data.outNames.map(function (_, k) { return lam.reduce(function (s, l, j) { return s + l * U[j].out[k]; }, 0); });
    units.push({ eff: round4(E), effRaw: E, lambda: lam.map(round4), peers: peers, compIn: cin.map(round4), compOut: cout.map(round4) });
  }
  return { status: 'optimal', units: units, ms: (typeof performance !== 'undefined' ? performance.now() : 0) - t0 };
}

// ---------- 畫面 ----------
function buildDEAExampleMenu() {
  var h = '';
  for (var k in DEA_EXAMPLES) h += '<option value="' + k + '">' + DEA_EXAMPLES[k].title + '</option>';
  document.getElementById('deaExample').innerHTML = h;
}

function loadDEAExample(key) {
  key = key || document.getElementById('deaExample').value;
  var ex = DEA_EXAMPLES[key];
  document.getElementById('deaExample').value = key;
  document.getElementById('deaDesc').innerHTML = ex.desc;
  buildDEATable(JSON.parse(JSON.stringify(ex.data)));
  document.getElementById('deaResult').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
}

function buildDEATable(data) {
  document.getElementById('deaN').value = data.units.length;
  document.getElementById('deaNI').value = data.inNames.length;
  document.getElementById('deaNO').value = data.outNames.length;
  document.getElementById('deaRts').value = data.rts || 'crs';
  var h = '<tr><th rowspan="2">受評單位</th><th colspan="' + data.inNames.length + '" class="dea-in">投入（越少越好）</th><th colspan="' + data.outNames.length + '" class="dea-out">產出（越多越好）</th></tr><tr>';
  data.inNames.forEach(function (nm) { h += '<th class="dea-in"><input type="text" class="dea-iname" value="' + esc(nm) + '"></th>'; });
  data.outNames.forEach(function (nm) { h += '<th class="dea-out"><input type="text" class="dea-oname" value="' + esc(nm) + '"></th>'; });
  h += '</tr>';
  data.units.forEach(function (u) {
    h += '<tr><td><input type="text" class="dea-uname" value="' + esc(u.name) + '"></td>';
    u.inp.forEach(function (v) { h += '<td><input type="number" class="dea-i" value="' + v + '"></td>'; });
    u.out.forEach(function (v) { h += '<td><input type="number" class="dea-o" value="' + v + '"></td>'; });
    h += '</tr>';
  });
  document.getElementById('deaTable').innerHTML = h;
}

function readDEA() {
  var t = document.getElementById('deaTable');
  var d = { inNames: [], outNames: [], units: [], rts: document.getElementById('deaRts').value };
  t.querySelectorAll('.dea-iname').forEach(function (e, i) { d.inNames.push(e.value.trim() || ('投入' + (i + 1))); });
  t.querySelectorAll('.dea-oname').forEach(function (e, i) { d.outNames.push(e.value.trim() || ('產出' + (i + 1))); });
  var rows = t.querySelectorAll('tr');
  for (var k = 2; k < rows.length; k++) {
    var R = rows[k], u = { name: R.querySelector('.dea-uname').value.trim() || ('單位' + (k - 1)), inp: [], out: [] };
    R.querySelectorAll('.dea-i').forEach(function (e) { u.inp.push(Number(e.value) || 0); });
    R.querySelectorAll('.dea-o').forEach(function (e) { u.out.push(Number(e.value) || 0); });
    d.units.push(u);
  }
  return d;
}

function resizeDEA() {
  var n = parseInt(document.getElementById('deaN').value), ni = parseInt(document.getElementById('deaNI').value), no = parseInt(document.getElementById('deaNO').value);
  if (!(n >= 2 && n <= 20 && ni >= 1 && ni <= 8 && no >= 1 && no <= 8)) return;
  var d = readDEA();
  while (d.inNames.length < ni) d.inNames.push('投入' + (d.inNames.length + 1));
  while (d.outNames.length < no) d.outNames.push('產出' + (d.outNames.length + 1));
  d.inNames.length = ni; d.outNames.length = no;
  while (d.units.length < n) d.units.push({ name: '單位' + (d.units.length + 1), inp: [], out: [] });
  d.units.length = n;
  d.units.forEach(function (u) {
    while (u.inp.length < ni) u.inp.push(1);
    while (u.out.length < no) u.out.push(1);
    u.inp.length = ni; u.out.length = no;
  });
  buildDEATable(d);
}

// 受評單位 o 的 LP 模型（顯示用）
function deaModelHTML(data, o) {
  var U = data.units, lam = function (j) { return '<i>λ</i><sub>' + esc(U[j].name) + '</sub>'; };
  function sum(get) {
    return U.map(function (u, j) { var v = get(u); return v === 0 ? '' : (v === 1 ? '' : v) + lam(j); }).filter(Boolean).join(' + ');
  }
  var h = '<div class="model"><p><b>min</b> <i>E</i>　（受評單位：' + esc(U[o].name) + '）</p><p>subject to</p><table class="model-table">';
  data.outNames.forEach(function (nm, r) {
    h += '<tr><td class="cname">' + esc(nm) + '</td><td>' + sum(function (u) { return u.out[r]; }) + '</td><td>≥</td><td>' + U[o].out[r] + '</td></tr>';
  });
  data.inNames.forEach(function (nm, i) {
    h += '<tr><td class="cname">' + esc(nm) + '</td><td>' + sum(function (u) { return u.inp[i]; }) + '</td><td>≤</td><td>' + U[o].inp[i] + '<i>E</i></td></tr>';
  });
  if (data.rts === 'vrs') h += '<tr><td class="cname">規模報酬變動</td><td>' + U.map(function (u, j) { return lam(j); }).join(' + ') + '</td><td>=</td><td>1</td></tr>';
  h += '</table><p>' + U.map(function (u, j) { return lam(j); }).join(', ') + ', <i>E</i> ≥ 0</p></div>';
  return h;
}

function solveDEAPage() {
  var data = readDEA(), out = document.getElementById('deaResult');
  var r = solveDEA(data);
  if (r.status !== 'optimal') { out.innerHTML = errorHTML(r); return; }
  var U = data.units;
  var h = '<div class="msg ok"><b>完成 ' + U.length + ' 個受評單位的效率評估</b><span class="solve-info">自製求解器：解了 ' + U.length + ' 次單純形法，' + r.ms.toFixed(1) + ' ms</span></div>';

  h += '<h3>效率值</h3><table class="result"><tr><th>受評單位</th><th>效率 E</th><th></th><th>結論</th><th>參考對象（λ）</th></tr>';
  r.units.forEach(function (u, o) {
    var eff = u.effRaw > 1 - 1e-6;
    var peers = eff ? '—' : u.peers.map(function (p) { return esc(U[p.j].name) + '（' + p.w + '）'; }).join('、');
    h += '<tr><td>' + esc(U[o].name) + '</td><td><b>' + u.eff + '</b></td><td><div class="effbar"><span style="width:' + (u.eff * 100) + '%" class="' + (eff ? 'ok' : 'low') + '"></span></div></td><td>' +
      (eff ? '<span class="bind">相對有效率</span>' : '<span class="warn">相對無效率</span>') + '</td><td>' + peers + '</td></tr>';
  });
  h += '</table>';

  // 無效率單位的改善目標
  r.units.forEach(function (u, o) {
    if (u.effRaw > 1 - 1e-6) return;
    var name = esc(U[o].name);
    h += '<h3>' + name + ' 的合成單位與改善目標</h3>';
    h += '<table class="result"><tr><th>項目</th><th>' + name + ' 實際</th><th>合成單位</th><th>投入導向目標（× ' + u.eff + '）</th><th>產出導向目標（× ' + round4(1 / u.effRaw) + '）</th></tr>';
    data.inNames.forEach(function (nm, i) {
      h += '<tr><td>投入：' + esc(nm) + '</td><td>' + U[o].inp[i] + '</td><td>' + u.compIn[i] + '</td><td>' + round4(U[o].inp[i] * u.effRaw) + '</td><td>' + U[o].inp[i] + '</td></tr>';
    });
    data.outNames.forEach(function (nm, k) {
      h += '<tr><td>產出：' + esc(nm) + '</td><td>' + U[o].out[k] + '</td><td>' + u.compOut[k] + '</td><td>' + U[o].out[k] + '</td><td>' + round4(U[o].out[k] / u.effRaw) + '</td></tr>';
    });
    h += '</table>';
    var mix = u.peers.map(function (p) { return p.w + ' × ' + esc(U[p.j].name); }).join(' + ');
    h += '<div class="explain"><ul>' +
      '<li>合成單位 = ' + mix + '。它的每項產出都不少於 ' + name + '，但每項投入最多只要 ' + name + ' 的 ' + round4(u.effRaw * 100) + '%。</li>' +
      '<li>投入導向：產出不變，投入同比例降到 ' + u.eff + ' 倍；產出導向：投入不變，產出提高到 1/' + u.eff + ' = ' + round4(1 / u.effRaw) + ' 倍。</li>' +
      '<li>DEA 是「相對」效率：有效率代表在這組單位裡找不到更好的組合，不代表已經做到最好。</li></ul></div>';
    if (o === 3 && U[o].name === 'Delancey' && Math.abs(u.effRaw - 0.8187) < 1e-3)
      h += '<p class="note">講義勘誤：投影片同時出現 0.8187 與 0.8582，用題目數據重算的正確值是 0.8187。</p>';
  });

  // 每個單位的 LP 模型
  h += '<h3>線性規劃模型</h3><p>查看模型：<select id="deaModelSel" onchange="showDEAModel()">' +
    U.map(function (u, o) { return '<option value="' + o + '">' + esc(u.name) + '</option>'; }).join('') + '</select></p><div id="deaModelBox"></div>';
  out.innerHTML = h;
  var firstBad = r.units.findIndex(function (u) { return u.effRaw < 1 - 1e-6; });
  document.getElementById('deaModelSel').value = firstBad >= 0 ? firstBad : 0;
  showDEAModel();
}

function showDEAModel() {
  var o = parseInt(document.getElementById('deaModelSel').value);
  document.getElementById('deaModelBox').innerHTML = deaModelHTML(readDEA(), o);
}

function initDEA() {
  buildDEAExampleMenu();
  loadDEAExample('school');
  ['deaN', 'deaNI', 'deaNO'].forEach(function (id) { document.getElementById(id).addEventListener('input', resizeDEA); });
}
