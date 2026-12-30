// main.js
// 一般線性規劃計算器：產生輸入表格、讀取資料、顯示模型、求解並顯示結果

// 依照變數個數、限制式個數產生輸入表格（盡量保留原本輸入的值）
function buildTables(old) {
  var n = parseInt(document.getElementById('numVars').value) || 1;
  var m = parseInt(document.getElementById('numCons').value) || 0;
  if (n < 1) n = 1;
  if (n > 30) n = 30;

  // 變數符號：範例可以自訂（例如 y1、x_1A），新增的變數用 x1, x2, ...
  var names = [];
  for (var j0 = 0; j0 < n; j0++) {
    names.push((old && old.vars[j0] && old.vars[j0].name) || ('x' + (j0 + 1)));
  }

  // 目標函數表格
  var h = '<tr><th>變數</th><th>名稱（可不填）</th><th>目標係數</th><th>非負限制</th><th>型態</th></tr>';
  for (var j = 0; j < n; j++) {
    var v = (old && old.vars[j]) || { label: '', c: '', nonneg: true, kind: 'cont' };
    h += '<tr><td class="vn" data-name="' + esc(names[j]) + '">' + varName(names[j]) + '</td>' +
      '<td><input type="text" class="vlabel" value="' + esc(v.label) + '"></td>' +
      '<td><input type="number" class="vc" value="' + v.c + '"></td>' +
      '<td><input type="checkbox" class="vnonneg"' + (v.nonneg ? ' checked' : '') + '> ≥ 0</td>' +
      '<td><select class="vkind">' +
      '<option value="cont"' + (v.kind === 'cont' ? ' selected' : '') + '>連續</option>' +
      '<option value="int"' + (v.kind === 'int' ? ' selected' : '') + '>整數</option>' +
      '<option value="bin"' + (v.kind === 'bin' ? ' selected' : '') + '>0-1</option>' +
      '</select></td></tr>';
  }
  document.getElementById('objTable').innerHTML = h;

  // 限制式表格
  h = '<tr><th>名稱</th>';
  for (var j2 = 0; j2 < n; j2++) h += '<th>' + varName(names[j2]) + '</th>';
  h += '<th>符號</th><th>右側值</th><th></th></tr>';
  for (var i = 0; i < m; i++) {
    var c = (old && old.cons[i]) || { name: '限制' + (i + 1), a: [], op: '<=', rhs: '' };
    h += '<tr><td><input type="text" class="cname" value="' + esc(c.name) + '"></td>';
    for (var k = 0; k < n; k++) {
      var val = c.a[k] === undefined ? '' : c.a[k];
      h += '<td><input type="number" class="ca" value="' + val + '"></td>';
    }
    h += '<td><select class="cop">' +
      '<option value="<="' + (c.op === '<=' ? ' selected' : '') + '>≤</option>' +
      '<option value="="' + (c.op === '=' ? ' selected' : '') + '>=</option>' +
      '<option value=">="' + (c.op === '>=' ? ' selected' : '') + '>≥</option>' +
      '</select></td>' +
      '<td><input type="number" class="crhs" value="' + c.rhs + '"></td>' +
      '<td><button class="del" onclick="deleteCon(' + i + ')">刪除</button></td></tr>';
  }
  document.getElementById('conTable').innerHTML = h;
  updateModel();
  renderLogic();
}

// 放進 HTML 屬性前先跳脫特殊字元
function esc(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// 個數欄位改變時重新產生表格（空白或超出範圍時先不動作）
function resizeTables() {
  var n = parseInt(document.getElementById('numVars').value);
  var m = parseInt(document.getElementById('numCons').value);
  if (!(n >= 1 && n <= 30) || !(m >= 0 && m <= 30)) return;
  buildTables(readModel());
}

// 從畫面讀取模型
function readModel() {
  var model = {
    type: document.querySelector('input[name="type"]:checked').value,
    vars: [],
    cons: []
  };
  var names = document.querySelectorAll('#objTable .vn');
  var labels = document.querySelectorAll('.vlabel');
  var cs = document.querySelectorAll('.vc');
  var nonnegs = document.querySelectorAll('.vnonneg');
  var kinds = document.querySelectorAll('.vkind');
  for (var j = 0; j < cs.length; j++) {
    model.vars.push({
      name: names[j].getAttribute('data-name'),
      label: labels[j].value.trim(),
      c: Number(cs[j].value) || 0,
      nonneg: nonnegs[j].checked,
      kind: kinds[j].value
    });
  }
  var rows = document.querySelectorAll('#conTable tr');
  for (var i = 1; i < rows.length; i++) {
    var a = [];
    rows[i].querySelectorAll('.ca').forEach(function (inp) { a.push(Number(inp.value) || 0); });
    model.cons.push({
      name: rows[i].querySelector('.cname').value.trim() || ('限制' + i),
      a: a,
      op: rows[i].querySelector('.cop').value,
      rhs: Number(rows[i].querySelector('.crhs').value) || 0
    });
  }
  return model;
}

// 即時更新數學模型
function updateModel() {
  document.getElementById('modelBox').innerHTML = modelHTML(readModel());
}

function addCon() {
  var old = readModel();
  var input = document.getElementById('numCons');
  input.value = old.cons.length + 1;
  buildTables(old);
}

function deleteCon(i) {
  var old = readModel();
  old.cons.splice(i, 1);
  document.getElementById('numCons').value = old.cons.length;
  buildTables(old);
}

// 產生範例下拉選單
function buildExampleMenu() {
  var h = '';
  EXAMPLE_GROUPS.forEach(function (g) {
    h += '<optgroup label="' + g.label + '">';
    g.keys.forEach(function (k) { h += '<option value="' + k + '">' + EXAMPLES[k].title + '</option>'; });
    h += '</optgroup>';
  });
  document.getElementById('exampleSel').innerHTML = h;
}

function loadExample() {
  var key = document.getElementById('exampleSel').value || 'product';
  var ex = JSON.parse(JSON.stringify(EXAMPLES[key])); // 複製一份，避免改到原始資料
  document.querySelector('input[name="type"][value="' + ex.type + '"]').checked = true;
  document.getElementById('numVars').value = ex.vars.length;
  document.getElementById('numCons').value = ex.cons.length;
  buildTables(ex);
  document.getElementById('exampleDesc').innerHTML = ex.desc;
  document.getElementById('result').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
}

// ---------- 0-1 邏輯限制式小幫手（講義 W6：0-1 變數常見邏輯限制式） ----------
var LOGIC_TYPES = {
  mutex:    { text: '互斥：至多選擇一個', set: true, hint: 'x<sub>1</sub> + x<sub>2</sub> + … ≤ 1（也允許都不選）' },
  choose1:  { text: '強制選擇：恰好擇一', set: true, hint: 'x<sub>1</sub> + x<sub>2</sub> + … = 1' },
  exactk:   { text: '指定數量：恰好選 k 個', set: true, k: true, hint: 'x<sub>1</sub> + … + x<sub>n</sub> = k' },
  atmost:   { text: '至多選擇 k 個', set: true, k: true, hint: 'x<sub>1</sub> + … + x<sub>n</sub> ≤ k' },
  atleast:  { text: '至少選擇 k 個', set: true, k: true, hint: 'x<sub>1</sub> + … + x<sub>n</sub> ≥ k（k = 1 即「至少選擇一項」）' },
  cond:     { text: '條件限制式：若選 A，則必須選 B', pair: true, hint: 'x<sub>A</sub> ≤ x<sub>B</sub>，即 x<sub>A</sub> − x<sub>B</sub> ≤ 0' },
  coreq:    { text: '共軛限制式：A、B 同時選或同時不選', pair: true, hint: 'x<sub>A</sub> = x<sub>B</sub>，即 x<sub>A</sub> − x<sub>B</sub> = 0' },
  notboth:  { text: '若選 A，則不得選 B', pair: true, hint: 'x<sub>A</sub> + x<sub>B</sub> ≤ 1' },
  nocancel: { text: 'A、B 不能同時取消（至少選一）', pair: true, hint: 'x<sub>A</sub> + x<sub>B</sub> ≥ 1' },
  fixone:   { text: '指定必須選擇 A', single: true, hint: 'x<sub>A</sub> = 1（例：公司6必須於第3年出售）' },
  fixzero:  { text: '指定不得選擇 A', single: true, hint: 'x<sub>A</sub> = 0' }
};

function buildLogicMenu() {
  var h = '';
  for (var k in LOGIC_TYPES) h += '<option value="' + k + '">' + LOGIC_TYPES[k].text + '</option>';
  document.getElementById('logicType').innerHTML = h;
}

// 依照限制式類型顯示：勾選多個變數，或選擇 A、B 兩個變數
function renderLogic() {
  var box = document.getElementById('logicVars');
  if (!box) return;
  var t = LOGIC_TYPES[document.getElementById('logicType').value];
  var vars = readModel().vars;
  var h = '';
  if (t.set) {
    h += '<div class="logic-list">';
    vars.forEach(function (v, j) {
      h += '<label><input type="checkbox" class="logic-chk" value="' + j + '"> ' + varName(v.name) + (v.label ? ' ' + esc(v.label) : '') + '</label>';
    });
    h += '</div>';
  } else {
    var opts = vars.map(function (v, j) {
      return '<option value="' + j + '">' + v.name + (v.label ? ' ' + esc(v.label) : '') + '</option>';
    }).join('');
    h += 'A：<select id="logicA">' + opts + '</select>';
    if (t.pair) h += '　B：<select id="logicB">' + opts + '</select>';
  }
  box.innerHTML = h;
  if (t.pair && vars.length > 1) document.getElementById('logicB').value = 1;
  document.getElementById('logicKBox').style.display = t.k ? 'inline' : 'none';
  document.getElementById('logicHint').innerHTML = '公式：' + t.hint;
}

function addLogic() {
  var type = document.getElementById('logicType').value;
  var t = LOGIC_TYPES[type];
  var model = readModel();
  var n = model.vars.length;
  var a = [];
  for (var j = 0; j < n; j++) a.push(0);
  var msg = document.getElementById('logicMsg');
  var used = [];
  var op, rhs;

  if (t.set) {
    document.querySelectorAll('.logic-chk:checked').forEach(function (e) { used.push(Number(e.value)); });
    var k = parseInt(document.getElementById('logicK').value);
    if (used.length < 2) { msg.innerHTML = '<span class="warn">請至少勾選兩個變數。</span>'; return; }
    if (t.k && !(k >= 0 && k <= used.length)) { msg.innerHTML = '<span class="warn">k 必須介於 0 和勾選的變數個數之間。</span>'; return; }
    used.forEach(function (i) { a[i] = 1; });
    op = { mutex: '<=', choose1: '=', exactk: '=', atmost: '<=', atleast: '>=' }[type];
    rhs = t.k ? k : 1;
  } else {
    var A = Number(document.getElementById('logicA').value);
    used.push(A);
    if (t.pair) {
      var B = Number(document.getElementById('logicB').value);
      if (A === B) { msg.innerHTML = '<span class="warn">A 和 B 必須是不同的變數。</span>'; return; }
      used.push(B);
      a[A] = 1;
      a[B] = (type === 'cond' || type === 'coreq') ? -1 : 1;
      op = { cond: '<=', coreq: '=', notboth: '<=', nocancel: '>=' }[type];
      rhs = { cond: 0, coreq: 0, notboth: 1, nocancel: 1 }[type];
    } else {
      a[A] = 1;
      op = '=';
      rhs = type === 'fixone' ? 1 : 0;
    }
  }

  // 邏輯限制式只對 0-1 變數有意義，所以把用到的變數設成 0-1
  var changed = [];
  used.forEach(function (i) {
    if (model.vars[i].kind !== 'bin') { model.vars[i].kind = 'bin'; changed.push(model.vars[i].name); }
  });
  var con = { name: t.text.split('：')[0], a: a, op: op, rhs: rhs };
  model.cons.push(con);
  document.getElementById('numCons').value = model.cons.length;
  buildTables(model);
  msg.innerHTML = '已加入限制式：' + exprHTML(a, model.vars) + ' ' + OP_TEXT[op] + ' ' + rhs +
    (changed.length ? '（並將 ' + changed.join(', ') + ' 設為 0-1 變數）' : '');
}

// 求解並顯示結果
function solve() {
  var model = readModel();
  var out = document.getElementById('result');
  if (model.cons.length === 0) {
    out.innerHTML = '<div class="msg error">請至少輸入一條限制式。</div>';
    return;
  }
  var r = solveLP(model);
  if (r.status !== 'optimal') {
    out.innerHTML = errorHTML(r);
    return;
  }

  var h = '<div class="msg ok"><b>找到最佳解（Optimal）</b>' + (r.isInt ? '（整數規劃）' : '') +
    '<span class="solve-info">' + solveInfo(r) + '</span></div>';

  // 最佳解
  h += '<h3>最佳解</h3><table class="result"><tr><th>變數</th><th>名稱</th><th>最佳值</th></tr>';
  model.vars.forEach(function (v, j) {
    h += '<tr><td>' + varName(v.name) + '<sup>*</sup></td><td>' + (v.label || '-') + '</td><td><b>' + r.x[j] + '</b></td></tr>';
  });
  h += '</table>';
  h += '<p class="big">最佳目標函數值 <i>Z</i><sup>*</sup> = <b>' + r.z + '</b></p>';

  // 結果解讀：0-1 變數列出「選擇 / 不選擇」，其他變數列出數量
  h += '<h3>結果解讀</h3><div class="explain">';
  var chosen = [], notChosen = [], others = [];
  model.vars.forEach(function (v, j) {
    var nm = v.label || v.name;
    if (v.kind === 'bin') (r.x[j] === 1 ? chosen : notChosen).push(nm);
    else if (model.vars.length <= 8 || r.x[j] !== 0) others.push('<li>' + nm + ' 為 ' + r.x[j] + ' 單位</li>');
  });
  if (chosen.length || notChosen.length) {
    h += '<p>選擇（= 1）：<b>' + (chosen.join('、') || '無') + '</b>（共 ' + chosen.length + ' 項）</p>';
    h += '<p>不選擇（= 0）：' + (notChosen.join('、') || '無') + '</p>';
  }
  if (others.length) {
    h += '<p>' + (chosen.length || notChosen.length ? '其他變數' : '最佳方案') + '：</p><ul>' + others.join('') + '</ul>';
    if (model.vars.length > 8) h += '<p class="note">（只列出不為 0 的變數）</p>';
  }
  h += '<p>' + (model.type === 'max' ? '最大' : '最小') + '目標函數值為 ' + r.z + '。</p></div>';

  // 整數規劃：和 LP 鬆弛解（拿掉整數限制）比較
  if (r.isInt && r.relax) {
    h += '<h3>整數解與 LP 鬆弛解比較</h3>' +
      '<table class="result"><tr><th>變數</th><th>名稱</th><th>型態</th><th>整數規劃解</th><th>LP 鬆弛解</th></tr>';
    model.vars.forEach(function (v, j) {
      var kindText = { cont: '連續', int: '整數', bin: '0-1' }[v.kind];
      h += '<tr><td>' + varName(v.name) + '</td><td>' + (v.label || '-') + '</td><td>' + kindText + '</td><td><b>' + r.x[j] + '</b></td><td>' + r.relax.x[j] + '</td></tr>';
    });
    h += '<tr class="best"><td colspan="3">目標函數值 Z</td><td>' + r.z + '</td><td>' + r.relax.z + '</td></tr></table>';
    var gap = round4(Math.abs(r.relax.z - r.z));
    h += '<div class="explain"><p>' + (gap === 0
      ? 'LP 鬆弛解的目標值和整數解相同，整數限制沒有讓結果變差。'
      : '加上整數限制後，目標值由 ' + r.relax.z + ' 變為 ' + r.z + '，差距 ' + gap + '。LP 鬆弛解是整數規劃目標值的' + (model.type === 'max' ? '上界' : '下界') + '，把鬆弛解直接四捨五入不一定可行，也不一定最佳。') +
      '</p></div>';
  }

  // 限制式分析
  h += '<h3>限制式分析</h3>' + constraintTableHTML(model, r);

  // 敏感度分析
  h += '<h3>敏感度分析</h3>' + sensitivityTableHTML(model, r);
  if (r.shadow) {
    h += '<div class="explain"><ul>';
    model.cons.forEach(function (c, i) {
      var rg = r.sens.rhsRange[i];
      if (r.binding[i] && r.shadow[i] !== 0) {
        h += '<li>「' + c.name + '」為瓶頸資源（Binding）。右側值每增加 1 單位，目標函數值' +
          (r.shadow[i] > 0 ? '增加 ' : '減少 ') + Math.abs(r.shadow[i]) + ' 單位；這個影子價格在右側值 ' + fmtRange(rg) + ' 之間有效。</li>';
      } else if (!r.binding[i]) {
        h += '<li>「' + c.name + '」尚有 ' + r.slack[i] + ' 單位的' + (c.op === '>=' ? '超出量（Surplus）' : '剩餘（Slack）') + '，不是瓶頸，影子價格為 0。</li>';
      } else {
        h += '<li>「' + c.name + '」等號成立，但影子價格為 0。</li>';
      }
    });
    h += '</ul></div>';
    h += '<h3>目標係數敏感度範圍</h3>' + objRangeTableHTML(model, r);
    h += '<div class="explain"><ul>';
    model.vars.forEach(function (v, j) {
      var rg = r.sens.objRange[j];
      if (!rg) return;
      var nm = v.label || v.name;
      if (r.x[j] !== 0) h += '<li>' + nm + ' 的係數只要在 ' + fmtRange(rg) + ' 之間，最佳生產組合不變（目標值會跟著改變）。</li>';
      else h += '<li>' + nm + ' 目前不生產（= 0），係數要' + (model.type === 'max' ? '提高到 ' + fmtNum(rg[1]) + ' 以上' : '降低到 ' + fmtNum(rg[0]) + ' 以下') + '才值得納入（Reduced Cost = ' + round4(r.sens.reduced[j]) + '）。</li>';
    });
    h += '</ul><p class="note">影子價格、Reduced Cost 與兩種可變範圍都由最終單純形表直接算出（y = c<sub>B</sub>B<sup>−1</sup>），不是用數值微調估計；計算方式見「求解器介紹」頁。</p></div>';
  }


  // 圖形（兩個變數且都是非負時）
  if (model.vars.length === 2 && model.vars[0].nonneg && model.vars[1].nonneg) {
    h += '<h3>圖形化分析</h3><canvas id="graph" width="560" height="440"></canvas>' +
      '<p class="note">藍色區域為可行區域，紅點為最佳解，黑色虛線為通過最佳解的' + (model.type === 'max' ? '等利潤線' : '等成本線') + '。</p>' +
      '<div id="corner"></div>';
  }
  // What-if 情境分析
  h += '<h3>What-if 情境分析</h3>' + whatIfFormHTML(model);
  out.innerHTML = h;
  whatIfDefault();

  if (document.getElementById('graph')) {
    var pts = drawGraph(document.getElementById('graph'), model, r);
    var t = '<table class="result"><tr><th>端點</th><th>' + varName('x1') + '</th><th>' + varName('x2') + '</th><th>Z</th></tr>';
    pts.forEach(function (p, i) {
      var z = round4(model.vars[0].c * p.x + model.vars[1].c * p.y);
      t += '<tr' + (z === r.z ? ' class="best"' : '') + '><td>P' + (i + 1) + '</td><td>' + round4(p.x) + '</td><td>' + round4(p.y) + '</td><td>' + z + '</td></tr>';
    });
    document.getElementById('corner').innerHTML = '<p>可行區域的端點：</p>' + t + '</table>';
  }
}

// 求解資訊：單純形法 / 分支界限法、節點數、耗時
function solveInfo(r) {
  var t = (r.ms || 0) + (r.relax ? r.relax.ms || 0 : 0);
  return r.isInt
    ? '自製求解器：分支界限法，' + r.nodes + ' 個節點，' + t.toFixed(1) + ' ms'
    : '自製求解器：兩階段單純形法，' + t.toFixed(1) + ' ms';
}

// ---------- What-if 情境分析 ----------
function whatIfFormHTML(model) {
  var opts = '';
  model.cons.forEach(function (c, i) { opts += '<option value="rhs:' + i + '">右側值：' + esc(c.name) + '（目前 ' + c.rhs + '）</option>'; });
  model.vars.forEach(function (v, j) { opts += '<option value="obj:' + j + '">目標係數：' + esc(v.label || v.name) + '（目前 ' + v.c + '）</option>'; });
  return '<p class="note">講義 W3：參數改變時，最佳解與目標值會不會改變？選一個參數、輸入新的數值，系統會重新求解並和原本的結果比較。</p>' +
    '<p>改變：<select id="wiParam" onchange="whatIfDefault()">' + opts + '</select>　新數值：<input type="number" id="wiValue" class="wi-value">' +
    '<button onclick="runWhatIf()">分析</button></p><div id="wiResult"></div>';
}

// 選了參數後，新數值欄先填入目前的數值
function whatIfDefault() {
  var sel = document.getElementById('wiParam');
  if (!sel) return;
  var p = sel.value.split(':'), model = readModel();
  document.getElementById('wiValue').value = p[0] === 'rhs' ? model.cons[p[1]].rhs : model.vars[p[1]].c;
}

function runWhatIf() {
  var model = readModel();
  var p = document.getElementById('wiParam').value.split(':');
  var value = Number(document.getElementById('wiValue').value);
  var w = whatIfSolve(model, { kind: p[0], idx: Number(p[1]), value: value });
  document.getElementById('wiResult').innerHTML = whatIfHTML(model, w);
}

function whatIfHTML(model, w) {
  var name = w.kind === 'rhs' ? '「' + model.cons[w.idx].name + '」右側值' : '「' + (model.vars[w.idx].label || model.vars[w.idx].name) + '」目標係數';
  var a = w.after, b = w.before;
  var h = '<div class="whatif">';
  h += '<p><b>情境：</b>' + name + ' ' + w.old + ' → ' + w.value + '</p>';
  if (a.status !== 'optimal') return h + errorHTML(a) + '</div>';
  var dz = round4(a.z - b.z);
  h += '<table class="result"><tr><th>項目</th><th>原本</th><th>改變後</th><th>差異</th></tr>';
  h += '<tr class="best"><td>目標函數值 Z</td><td>' + b.z + '</td><td>' + a.z + '</td><td>' + (dz > 0 ? '+' : '') + dz + '</td></tr>';
  var changed = false;
  model.vars.forEach(function (v, j) {
    var d = round4(a.x[j] - b.x[j]);
    if (d !== 0) changed = true;
    if (model.vars.length <= 10 || d !== 0) h += '<tr><td>' + varName(v.name) + (v.label ? ' ' + esc(v.label) : '') + '</td><td>' + b.x[j] + '</td><td>' + a.x[j] + '</td><td>' + (d === 0 ? '—' : (d > 0 ? '+' : '') + d) + '</td></tr>';
  });
  var bindB = [], bindA = [];
  model.cons.forEach(function (c, i) { if (b.binding[i]) bindB.push(c.name); if (a.binding[i]) bindA.push(c.name); });
  h += '<tr><td>瓶頸（Binding）</td><td>' + (bindB.join('、') || '無') + '</td><td>' + (bindA.join('、') || '無') + '</td><td>' + (bindB.join() === bindA.join() ? '不變' : '<span class="warn">改變</span>') + '</td></tr>';
  h += '</table><div class="explain"><ul>';
  if (w.range) {
    h += '<li>可變範圍 ' + fmtRange(w.range) + '：新數值 ' + w.value + (w.inRange ? ' <b>在範圍內</b>。' : ' <span class="warn">超出範圍</span>。') + '</li>';
    if (w.kind === 'rhs') {
      var sp = b.shadow[w.idx];
      h += '<li>用影子價格預測：' + b.z + ' + ' + sp + ' × (' + w.value + ' − ' + w.old + ') = ' + w.predicted + '；實際重新求解 = ' + a.z + '。' +
        (w.inRange ? '兩者相同，影子價格有效，瓶頸結構不變。' : '兩者不同：超出範圍後瓶頸改變，原本的影子價格不再適用，必須重新求解。') + '</li>';
    } else {
      h += '<li>' + (w.inRange
        ? '最佳生產組合不變，只有目標值改變：ΔZ = Δc × x = (' + w.value + ' − ' + w.old + ') × ' + b.x[w.idx] + ' = ' + round4(w.predicted - b.z) + '。'
        : '超出敏感度範圍，最佳生產組合' + (changed ? '已經改變' : '可能改變') + '，需要重新規劃。') + '</li>';
    }
  }
  h += '<li>' + (changed ? '最佳決策改變了，管理者需要調整生產（或配置）計畫。' : '最佳決策不變，原本的計畫仍然適用。') + '</li>';
  h += '</ul></div></div>';
  return h;
}

// 切換頁面
var PAGES = ['lp', 'tp', 'net', 'gp', 'dea', 'la', 'solver'];
function showPage(id) {
  PAGES.forEach(function (p) {
    var pg = document.getElementById('page-' + p);
    if (!pg) return;
    pg.style.display = p === id ? 'block' : 'none';
    document.getElementById('btn-' + p).className = p === id ? 'active' : '';
  });
  if (id === 'solver' && typeof renderSolverPage === 'function') renderSolverPage();
  updateUndoBtn(); // 每個頁面有自己的「上一步」紀錄
}

window.onload = function () {
  buildExampleMenu();
  buildLogicMenu();
  loadExample();
  document.getElementById('logicType').addEventListener('change', renderLogic);
  // 任何輸入改變就更新模型
  document.getElementById('page-lp').addEventListener('input', updateModel);
  document.getElementById('page-lp').addEventListener('change', updateModel);
  // 改變變數個數或限制式個數時，表格立即跟著調整
  document.getElementById('numVars').addEventListener('input', resizeTables);
  document.getElementById('numCons').addEventListener('input', resizeTables);

  buildTransportExampleMenu();
  loadTransportExample('hw');
  document.getElementById('tpM').addEventListener('input', resizeTransport);
  document.getElementById('tpN').addEventListener('input', resizeTransport);
  document.getElementById('tpTable').addEventListener('input', hideTransportSteps);
  document.getElementById('tpOpts').addEventListener('change', hideTransportSteps);

  initNetwork();
  initGoal();
  initDEA();
  initLA();
  initHistory();
  initTour();
};
