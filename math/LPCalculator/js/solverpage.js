// solverpage.js
// 「求解器介紹」頁面：說明自製求解器 lib/simplex.js 的原理，並用講義範例逐步展示
// 單純形表、分支界限樹與自我檢查結果。

var SP = { trace: null, cols: null, P: null, step: 0, rendered: false };

function renderSolverPage() {
  if (SP.rendered) return;
  SP.rendered = true;
  var h = '';

  h += '<section><h2>1. 為什麼自己寫求解器</h2>' +
    '<div class="sp-cards">' +
    '<div class="sp-card"><b>286 行</b><span>lib/simplex.js，不用任何外部套件</span></div>' +
    '<div class="sp-card"><b>2 個函式</b><span>Simplex.solve（線性規劃）<br>Simplex.solveMIP（整數規劃）</span></div>' +
    '<div class="sp-card"><b>毫秒級</b><span>最大的 W7 Globox 範例 127 個節點約 20 ms</span></div>' +
    '<div class="sp-card"><b>直接給敏感度</b><span>影子價格、右側值範圍、目標係數範圍都從最終單純形表算出</span></div>' +
    '</div>' +
    '<p>原本使用的 javascript-lp-solver 只回傳最佳解，影子價格得靠「右側值 +0.001 再解一次」估計，也沒有係數範圍。自己實作後，課本上的每一個步驟都看得到，敏感度分析也是精確值。</p></section>';

  h += '<section><h2>2. 演算法流程</h2><ol class="sp-flow">' +
    '<li><b>標準化</b>右側值為負的列先乘 −1；無正負限制的變數拆成 x = x⁺ − x⁻；≤ 加 slack、≥ 減 surplus 再加人工變數、= 加人工變數。max 問題一律轉成 min（係數乘 −1）。</li>' +
    '<li><b>第一階段</b>最小化「人工變數總和」。最佳值 > 0 代表<span class="warn">無可行解</span>；= 0 就得到一組可行基底，把還留在基底裡的人工變數換出去。</li>' +
    '<li><b>第二階段</b>回到原本的目標函數。選入基變數：Reduced Cost 最負的欄（Dantzig 規則）；選出基變數：最小比值檢定。整欄都 ≤ 0 代表<span class="warn">無界解</span>。</li>' +
    '<li><b>防止循環</b>連續 30 次退化樞紐（比值 = 0）就改用 Bland 規則：永遠選編號最小的欄與列，保證會結束。</li>' +
    '<li><b>敏感度分析</b>從最終單純形表讀出 B⁻¹ 與 Reduced Cost，算出影子價格與可變範圍（見第 4 節）。</li>' +
    '<li><b>整數規劃</b>分支界限法：解 LP 鬆弛 → 挑最不像整數的變數分成 ≤ ⌊v⌋ 與 ≥ ⌈v⌉ 兩個子問題 → 子問題的界限不比目前最佳整數解好就剪枝（見第 5 節）。</li>' +
    '</ol></section>';

  h += '<section><h2>3. 單純形表逐步展示</h2>' +
    '<p>範例：<select id="spTabEx" onchange="spLoadTableau()">' +
    '<option value="coffee">W2／W3 咖啡店（全部 ≤，只有第二階段）</option>' +
    '<option value="w2min">W2 極小化問題（有 ≥，需要第一階段）</option>' +
    '<option value="product">產品組合（範本預設）</option></select>　' +
    '<button onclick="spStep(-1)">◀ 上一步</button> <button id="spNext" onclick="spStep(1)">下一步 ▶</button> <span id="spStepInfo" class="note"></span></p>' +
    '<div id="spTableau"></div></section>';

  h += '<section><h2>4. 敏感度分析怎麼算</h2><div class="explain"><ul>' +
    '<li><b>影子價格</b>：yᵢ = c<sub>B</sub> B⁻¹ eᵢ。B⁻¹ 的第 i 行就是最終表裡第 i 條限制式 slack（或人工變數）那一欄，不必另外求反矩陣。</li>' +
    '<li><b>右側值可變範圍</b>：bᵢ 改變 t 時，基變數變成 x<sub>B</sub> + t·B⁻¹eᵢ；讓每個基變數都 ≥ 0 的 t 範圍，就是影子價格保持不變的區間。</li>' +
    '<li><b>目標係數範圍</b>：非基變數只要 Reduced Cost 不變號；基變數 c<sub>j</sub> 改變 δ 時，所有非基變數的 Reduced Cost 會一起變動 δ × (表中第 j 列的係數)，取讓它們都不變號的 δ 範圍。</li>' +
    '<li><b>驗證</b>：咖啡店範例算出影子價格 (20, 10)、咖啡豆 [40, 160]、勞工 [50, 200]、x₁ ∈ [25, 100]、x₂ ∈ [20, 80]，與講義 W3 相同；講義 p.42–48 用的勞工影子價格 20、勞工 80→90 時 Z = 3,000 是示意用的假設數字（p.47 寫「假設最大利潤增加為 2820」），實際重新求解是 10 與 2,900，網頁的 What-if 可以直接驗證。</li>' +
    '</ul></div></section>';

  h += '<section><h2>5. 分支界限法</h2>' +
    '<p>範例：<select id="spBBEx" onchange="spDrawBB()">' +
    '<option value="w2bb">W2 分枝界限法例題（講義 p.83–92）</option>' +
    '<option value="biggs">W5 Biggs 廣告組合</option>' +
    '<option value="facility">W6 設施選址</option>' +
    '<option value="aps">W6 APS 服務中心（集合涵蓋）</option>' +
    '<option value="potato">W6 One Potato（69 個節點）</option></select></p>' +
    '<div id="spBB"></div>' +
    '<p class="note">搜尋策略：深度優先、先走 ≤ 分支（較快找到整數解來剪枝）；分支變數選小數部分最接近 0.5 的變數，相同時選編號小的，所以第一步和講義一樣是 x ≤ 2 / x ≥ 3。</p></section>';

  h += '<section><h2>6. 自我檢查</h2><p>用講義上有答案的題目逐一求解，比對最佳值並記錄時間（同樣的檢查也可以用 <code>node tests/check.js</code> 在命令列執行）。</p>' +
    '<button class="solve" id="spCheckBtn" onclick="spSelfCheck()">執行自我檢查</button><div id="spCheck"></div></section>';

  document.getElementById('page-solver').innerHTML = h;
  spLoadTableau();
  spDrawBB();
}

// ---------- 單純形表 ----------
function spColName(c, P, names) {
  if (c.kind === 'x') return varName(names[c.j]);
  if (c.kind === 'xneg') return varName(names[c.j]) + '<sup>−</sup>';
  if (c.kind === 's') return '<i>s</i><sub>' + (c.i + 1) + '</sub>';
  return '<i>a</i><sub>' + (c.i + 1) + '</sub>';
}

function spLoadTableau() {
  var key = document.getElementById('spTabEx').value, model = EXAMPLES[key];
  var P = toSolverModel(model);
  var r = Simplex.solve(P, { trace: true, sensitivity: false });
  SP.P = P; SP.model = model;
  SP.frames = r.trace.map(function (t) { return t; });
  SP.frames.push({ final: true, T: r.final.T, obj: r.final.obj, basis: r.final.basis, phase: 2 });
  SP.cols = r.final.cols; SP.z = r.z; SP.x = r.x;
  SP.step = 0;
  spShowTableau();
}

function spStep(d) {
  SP.step = Math.max(0, Math.min(SP.frames.length - 1, SP.step + d));
  spShowTableau();
}

function spShowTableau() {
  var f = SP.frames[SP.step], cols = SP.cols, P = SP.P, model = SP.model, N = cols.length;
  var names = model.vars.map(function (v) { return v.name; });
  var sgn = P.type === 'max' ? -1 : 1;
  document.getElementById('spStepInfo').textContent = '第 ' + (SP.step + 1) + ' / ' + SP.frames.length + ' 張表';
  var h = modelHTML(model);
  var phaseTxt = f.phase === 1 ? '第一階段：min w = 人工變數總和' : '第二階段：' + (P.type === 'max' ? 'max' : 'min') + ' Z';
  h += '<p><b>' + phaseTxt + '</b>' + (f.final ? '　<span class="bind">最佳表</span>' : '') + '</p>';
  h += '<table class="tableau"><tr><th>基變數</th>';
  cols.forEach(function (c, q) { h += '<th' + (!f.final && q === f.enter ? ' class="enter"' : '') + '>' + spColName(c, P, names) + '</th>'; });
  h += '<th>右側值</th>' + (f.final ? '' : '<th>比值</th>') + '</tr>';
  f.T.forEach(function (row, i) {
    var leave = !f.final && i === f.row;
    h += '<tr' + (leave ? ' class="leave"' : '') + '><td>' + spColName(cols[f.basis[i]], P, names) + '</td>';
    for (var q = 0; q < N; q++) {
      var cls = (!f.final && q === f.enter ? 'enter' : '') + (leave && q === f.enter ? ' pv' : '');
      h += '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + round4(row[q]) + '</td>';
    }
    h += '<td>' + round4(row[N]) + '</td>';
    if (!f.final) h += '<td>' + (row[f.enter] > 1e-9 ? round4(row[N] / row[f.enter]) : '—') + '</td>';
    h += '</tr>';
  });
  // 目標列：顯示原問題意義下的 cⱼ − zⱼ
  var objSign = f.phase === 1 ? 1 : sgn;
  h += '<tr class="objrow"><td>' + (f.phase === 1 ? 'd<sub>j</sub>（w）' : 'c<sub>j</sub> − z<sub>j</sub>') + '</td>';
  for (var q = 0; q < N; q++) h += '<td' + (!f.final && q === f.enter ? ' class="enter"' : '') + '>' + round4(objSign * f.obj[q] + 0) + '</td>';
  var val = f.phase === 1 ? -f.obj[N] : -sgn * f.obj[N];
  h += '<td>' + (f.phase === 1 ? 'w = ' : 'Z = ') + round4(val) + '</td>' + (f.final ? '' : '<td></td>') + '</tr></table>';

  var ex = [];
  if (!f.final) {
    var better = f.phase === 1 || P.type === 'min' ? '最負' : '最正';
    ex.push('選入基變數：' + spColName(cols[f.enter], P, names) + '（目標列' + better + '，每增加一單位改善最多）');
    ex.push('最小比值檢定：' + spColName(cols[f.leave], P, names) + ' 所在的列比值最小，離開基底；樞紐元素（框起來的格子）= ' + round4(f.T[f.row][f.enter]));
    ex.push('樞紐列除以樞紐元素，其他列減去適當倍數，讓入基變數那一欄變成單位向量。');
  } else {
    ex.push('目標列已沒有可以改善的欄 → 最佳解：' + SP.x.map(function (v, j) { return varName(names[j]) + ' = ' + round4(v); }).join('，') + '，Z* = ' + round4(SP.z));
    ex.push('最終表中 slack 欄的目標列數字（取絕對值）就是影子價格；slack 欄本身就是 B⁻¹。');
  }
  h += '<div class="explain"><ul><li>' + ex.join('</li><li>') + '</li></ul></div>';
  document.getElementById('spTableau').innerHTML = h;
  document.getElementById('spNext').disabled = SP.step >= SP.frames.length - 1;
}

// ---------- 分支界限樹 ----------
function spDrawBB() {
  var key = document.getElementById('spBBEx').value, model = EXAMPLES[key];
  var r = solveLP(model);
  var log = r.log || [], names = model.vars.map(function (v) { return v.name; });
  var h = '<p>LP 鬆弛 Z = ' + round4(log.length ? log[0].z : r.z) + '，整數最佳 Z* = <b>' + round4(r.z) + '</b>，共 ' + (r.nodes || 1) + ' 個節點，' + r.ms.toFixed(1) + ' ms。</p>';
  var STATUS = { branched: '分支', integer: '整數解', pruned: '剪枝', infeasible: '無可行解' };
  if (log.length && log.length <= 31) {
    // 版面：葉節點依 DFS 順序排列，父節點放在子節點中間
    var byId = {}, kids = {};
    log.forEach(function (nd) { byId[nd.id] = nd; kids[nd.id] = []; });
    log.forEach(function (nd) { if (nd.parent !== null && kids[nd.parent]) kids[nd.parent].push(nd.id); });
    var leaf = 0, maxD = 0, W = 150, H = 96;
    (function place(id) {
      var nd = byId[id]; maxD = Math.max(maxD, nd.depth);
      if (!kids[id].length) { nd.px = leaf++ * W + W / 2; return; }
      kids[id].forEach(place);
      var ks = kids[id].map(function (k) { return byId[k].px; });
      nd.px = (Math.min.apply(null, ks) + Math.max.apply(null, ks)) / 2;
    })(log[0].id);
    var w = Math.max(leaf * W, 300), hh = (maxD + 1) * H + 10;
    var s = '<svg class="bbtree" viewBox="0 0 ' + w + ' ' + hh + '" width="' + w + '" height="' + hh + '">';
    log.forEach(function (nd) {
      if (nd.parent === null) return;
      var p = byId[nd.parent], y1 = p.depth * H + 70, y2 = nd.depth * H + 14;
      s += '<line x1="' + p.px + '" y1="' + y1 + '" x2="' + nd.px + '" y2="' + y2 + '"/>';
      var lb = nd.label;
      s += '<text class="edge" x="' + ((p.px + nd.px) / 2 + (nd.px < p.px ? -6 : 6)) + '" y="' + ((y1 + y2) / 2) + '" text-anchor="' + (nd.px < p.px ? 'end' : 'start') + '">' + names[lb.j].replace(/_/g, '') + ' ' + lb.op + ' ' + lb.v + '</text>';
    });
    log.forEach(function (nd, i) {
      var x0 = nd.px - 66, y0 = nd.depth * H + 14;
      var isIntPruned = nd.status === 'pruned' && nd.x && nd.x.every(function (v) { return Math.abs(v - Math.round(v)) < 1e-6; });
      var cls = nd.status + (nd.status === 'integer' && Math.abs(nd.z - r.z) < 1e-6 ? ' best' : '');
      s += '<g class="node ' + cls + '"><rect x="' + x0 + '" y="' + y0 + '" width="132" height="56" rx="8"/>';
      s += '<text x="' + nd.px + '" y="' + (y0 + 17) + '" text-anchor="middle">#' + (i + 1) + ' ' + (isIntPruned ? '整數解（Z 相同）' : STATUS[nd.status]) + '</text>';
      s += '<text x="' + nd.px + '" y="' + (y0 + 33) + '" text-anchor="middle">' + (nd.z === undefined || nd.z === null ? '—' : 'Z = ' + round4(nd.z)) + '</text>';
      if (nd.x && nd.x.length <= 3) s += '<text x="' + nd.px + '" y="' + (y0 + 49) + '" text-anchor="middle">(' + nd.x.map(function (v) { return round4(v); }).join(', ') + ')</text>';
      s += '</g>';
    });
    h += '<div class="bbwrap">' + s + '</svg></div>';
    h += '<p class="note">編號 = 求解順序。綠框 = 目前最佳整數解；灰色 = 剪枝（界限不會比已知整數解好，再分下去也沒用）；紅色 = 無可行解。' +
      (key === 'w2bb' ? '右邊的 (3, 1) 與 (1, 3) 和 (2, 2) 同為 Z = 4，是講義提到的另外兩組最佳整數解；因為不會「更好」，求解器直接剪掉。' : '') + '</p>';
  } else if (log.length) {
    var cnt = {};
    log.forEach(function (nd) { cnt[nd.status] = (cnt[nd.status] || 0) + 1; });
    h += '<p>節點太多不畫樹，統計如下：' + Object.keys(cnt).map(function (k) { return STATUS[k] + ' ' + cnt[k] + ' 個'; }).join('、') + '。</p>';
  }
  document.getElementById('spBB').innerHTML = h;
}

// ---------- 自我檢查 ----------
function spSelfCheck() {
  var rows = [], pass = 0, total = 0, totalMs = 0;
  function add(group, title, got, expect, ms, extra) {
    var ok = expect === undefined ? got !== null : got !== null && Math.abs(got - expect) <= 1e-3 * Math.max(1, Math.abs(expect));
    total++; if (ok) pass++; totalMs += ms;
    rows.push('<tr><td>' + group + '</td><td>' + title + '</td><td>' + (expect === undefined ? '—' : round4(expect)) + '</td><td>' + (got === null ? '—' : round4(got)) + '</td><td>' + (extra || '') + '</td><td>' + ms.toFixed(1) + '</td><td>' + (ok ? '<span class="bind">✓</span>' : '<span class="warn">✗</span>') + '</td></tr>');
  }
  function timed(fn) { var t = performance.now(); var v = fn(); return { v: v, ms: performance.now() - t }; }
  Object.keys(EXAMPLES).forEach(function (k) {
    var t = timed(function () { return solveLP(EXAMPLES[k]); });
    add('LP / IP', EXAMPLES[k].title, t.v.status === 'optimal' ? t.v.z : null, EXPECTED_Z[k], t.ms, t.v.nodes ? t.v.nodes + ' 個節點' : '');
  });
  Object.keys(TP_EXAMPLES).forEach(function (k) {
    var t = timed(function () { return solveLP(buildTransportModel(TP_EXAMPLES[k].data)); });
    add('運輸 / 指派', TP_EXAMPLES[k].title, t.v.status === 'optimal' ? t.v.z : null, TP_EXAMPLES[k].expect, t.ms);
  });
  [['trans', 10043], ['sp', 38]].forEach(function (p) {
    var t = timed(function () { var d = JSON.parse(JSON.stringify(NET_EXAMPLES[p[0]])); d.kind = p[0]; return solveLP(buildNetModel(d).model); });
    add('網路', { trans: 'W8 Walsh 轉運', sp: 'W8 最短路徑' }[p[0]], t.v.status === 'optimal' ? t.v.z : null, p[1], t.ms);
  });
  var g = timed(function () { return solveGoal(GP_EXAMPLES.beaver.data); });
  add('目標規劃', 'W10 Beaver Creek（x₁ = 15）', g.v.status === 'optimal' ? g.v.x[0] : null, 15, g.ms, 'x = (' + g.v.x.join(', ') + ')');
  var d = timed(function () { return solveDEA(DEA_EXAMPLES.school.data); });
  add('DEA', 'W5 Delancey 效率', d.v.status === 'optimal' ? d.v.units[3].eff : null, 0.8187, d.ms);
  document.getElementById('spCheck').innerHTML = '<div class="msg ' + (pass === total ? 'ok' : 'error') + '"><b>通過 ' + pass + ' / ' + total + ' 題</b>　總計 ' + totalMs.toFixed(1) + ' ms</div>' +
    '<table class="result"><tr><th>類別</th><th>題目</th><th>講義答案</th><th>求解結果</th><th>備註</th><th>ms</th><th></th></tr>' + rows.join('') + '</table>';
}
