// history.js
// 編輯工具：每個區塊的「清除」按鈕，以及「上一步」（復原）功能
//
// 做法：每次修改資料之前，先把整個頁面的狀態存一份快照放進堆疊；
// 按「上一步」就拿出最後一份快照還原。每個頁面各自有自己的堆疊（求解器介紹頁沒有可編輯資料，不記錄）。

var HISTORY_PAGES = ['lp', 'tp', 'net', 'gp', 'dea', 'la'];
var History = { lp: [], tp: [], net: [], gp: [], dea: [], la: [], pending: null, restoring: false, max: 60 };

// 目前顯示的頁面；不支援「上一步」的頁面回傳 null
function currentPage() {
  var shown = PAGES.filter(function (p) {
    var pg = document.getElementById('page-' + p);
    return pg && pg.style.display !== 'none';
  })[0];
  return HISTORY_PAGES.indexOf(shown) >= 0 ? shown : null;
}

function isShown(id) { return document.getElementById(id).style.display !== 'none'; }

// ---------- 快照與還原 ----------

function snapshot(page) {
  if (page === 'lp') {
    return {
      type: document.querySelector('input[name="type"]:checked').value,
      numVars: document.getElementById('numVars').value,
      numCons: document.getElementById('numCons').value,
      example: document.getElementById('exampleSel').value,
      desc: document.getElementById('exampleDesc').innerHTML,
      model: readModel(),
      solved: !!document.querySelector('#result .msg')
    };
  }
  if (page === 'tp') {
    return {
      m: document.getElementById('tpM').value,
      n: document.getElementById('tpN').value,
      data: readTransport(),
      step3: isShown('tpStep3'),
      step4: isShown('tpStep4')
    };
  }
  if (page === 'gp') {
    return {
      example: document.getElementById('gpExample').value,
      desc: document.getElementById('gpDesc').innerHTML,
      data: readGoal(),
      solved: !!document.querySelector('#gpResult .msg')
    };
  }
  if (page === 'dea') {
    return {
      example: document.getElementById('deaExample').value,
      desc: document.getElementById('deaDesc').innerHTML,
      data: readDEA(),
      solved: !!document.querySelector('#deaResult .msg')
    };
  }
  if (page === 'la') {
    return {
      example: document.getElementById('laExample').value,
      desc: document.getElementById('laDesc').innerHTML,
      op: document.getElementById('laOp').value,
      A: document.getElementById('laA').value,
      B: document.getElementById('laB').value,
      k: document.getElementById('laK').value,
      solved: !!document.querySelector('#laResult .la-input, #laResult .msg')
    };
  }
  return {
    kind: netKind(),
    intro: document.getElementById('netIntro').innerHTML,
    data: readNet(),
    step3: isShown('netStep3'),
    step4: isShown('netStep4')
  };
}

function restore(page, s) {
  if (page === 'lp') {
    document.querySelector('input[name="type"][value="' + s.type + '"]').checked = true;
    document.getElementById('numVars').value = s.numVars;
    document.getElementById('numCons').value = s.numCons;
    document.getElementById('exampleSel').value = s.example;
    document.getElementById('exampleDesc').innerHTML = s.desc;
    buildTables(s.model);
    // 原本有求解結果就重新求解，讓結果和還原後的資料一致
    if (s.solved) solve();
    else clearResultLP();
  } else if (page === 'tp') {
    document.getElementById('tpM').value = s.m;
    document.getElementById('tpN').value = s.n;
    buildTransportTables(s.data);
    if (s.step4) solveTransport();
    else if (s.step3) showTransportModel();
  } else if (page === 'gp') {
    document.getElementById('gpExample').value = s.example;
    document.getElementById('gpDesc').innerHTML = s.desc;
    buildGoalTables(s.data);
    if (s.solved) solveGoalPage();
    else document.getElementById('gpResult').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
  } else if (page === 'dea') {
    document.getElementById('deaExample').value = s.example;
    document.getElementById('deaDesc').innerHTML = s.desc;
    buildDEATable(s.data);
    if (s.solved) solveDEAPage();
    else document.getElementById('deaResult').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
  } else if (page === 'la') {
    document.getElementById('laExample').value = s.example;
    document.getElementById('laDesc').innerHTML = s.desc;
    document.getElementById('laOp').value = s.op;
    document.getElementById('laA').value = s.A;
    document.getElementById('laB').value = s.B;
    document.getElementById('laK').value = s.k;
    updateLAFields();
    if (s.solved) runLA();
    else document.getElementById('laResult').innerHTML = '<p class="note">按下「計算」後顯示結果。</p>';
  } else {
    document.querySelector('input[name="netKind"][value="' + s.kind + '"]').checked = true;
    document.getElementById('netIntro').innerHTML = s.intro;
    buildNetTables(s.data);
    if (s.step4) solveNet();
    else if (s.step3) showNetModel();
  }
}

// 修改前呼叫：把目前狀態存起來（和上一份一樣就不重複存）
function pushHistory(page, snap) {
  if (History.restoring) return;
  if (typeof Tour !== 'undefined' && Tour.on) return;
  page = page || currentPage();
  if (!page) return;
  snap = snap || snapshot(page);
  var stack = History[page];
  var json = JSON.stringify(snap);
  if (stack.length && JSON.stringify(stack[stack.length - 1]) === json) return;
  stack.push(snap);
  if (stack.length > History.max) stack.shift();
  updateUndoBtn();
}

function undo() {
  var page = currentPage();
  if (!page) return;
  var s = History[page].pop();
  if (!s) { toast('沒有可以返回的步驟'); return; }
  History.pending = null;
  History.restoring = true;
  try { restore(page, s); } finally { History.restoring = false; }
  updateUndoBtn();
  toast('已返回上一步');
}

function updateUndoBtn() {
  var btn = document.getElementById('undoBtn');
  if (!btn) return;
  var page = currentPage();
  document.getElementById('undoBox').style.display = page ? '' : 'none';
  if (!page) return;
  var n = History[page].length;
  btn.disabled = n === 0;
  btn.innerHTML = '↶ 上一步' + (n ? '<span class="undo-n">' + n + '</span>' : '');
}

var toastTimer = null;
function toast(msg) {
  var t = document.getElementById('undoToast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1500);
}

// ---------- 各區塊的清除 ----------

function clearResultLP() {
  document.getElementById('result').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
}

// 1. 問題設定：整個模型重來
function clearAllLP() {
  document.querySelector('input[name="type"][value="max"]').checked = true;
  document.getElementById('numVars').value = 2;
  document.getElementById('numCons').value = 2;
  document.getElementById('exampleDesc').innerHTML = '';
  document.getElementById('logicMsg').innerHTML = '';
  buildTables(null);
  clearResultLP();
  toast('已清除全部資料');
}

// 2. 目標函數：清空名稱與係數，非負與型態恢復預設（變數個數不變）
function clearObjective() {
  var m = readModel();
  m.vars.forEach(function (v) { v.label = ''; v.c = ''; v.nonneg = true; v.kind = 'cont'; });
  buildTables(m);
  clearResultLP();
  toast('已清除目標函數');
}

// 3. 限制式：清空係數與右側值（限制式條數不變）
function clearConstraints() {
  var m = readModel();
  m.cons = m.cons.map(function (c, i) { return { name: '限制' + (i + 1), a: [], op: '<=', rhs: '' }; });
  buildTables(m);
  clearResultLP();
  toast('已清除限制式');
}

// 3-1. 邏輯限制式小幫手：清空勾選與訊息
function clearLogic() {
  document.getElementById('logicType').selectedIndex = 0;
  document.getElementById('logicK').value = 1;
  document.getElementById('logicMsg').innerHTML = '';
  renderLogic();
}

// 運輸問題 Step 1：規模恢復 3 × 4，所有資料清空
function clearAllTP() {
  document.getElementById('tpM').value = 3;
  document.getElementById('tpN').value = 4;
  buildTransportTables(blankTransport(3, 4, null));
  toast('已清除全部資料');
}

// 運輸問題 Step 2：保留規模與名稱，清空成本、供應量、需求量
function clearTransportData() {
  var d = readTransport();
  buildTransportTables(blankTransport(d.src.length, d.dst.length, d));
  toast('已清除運輸資料');
}

function blankTransport(m, n, keep) {
  var d = { src: keep ? keep.src : [], dst: keep ? keep.dst : [], supply: [], demand: [], cost: [] };
  for (var i = 0; i < m; i++) {
    d.supply.push('');
    var row = [];
    for (var j = 0; j < n; j++) row.push('');
    d.cost.push(row);
  }
  for (var j2 = 0; j2 < n; j2++) d.demand.push('');
  return d;
}

function clearTransportResult() { hideTransportSteps(); }

// 網路模型
function clearNetAll() {
  var d = readNet();
  d.nodes = [];
  d.arcs = [];
  buildNetTables(d);
  toast('已清除全部網路資料');
}

function clearNetNodes() {
  var d = readNet();
  d.nodes = [];
  buildNetTables(d);
  toast('已清除節點');
}

function clearNetArcs() {
  var d = readNet();
  d.arcs = [];
  buildNetTables(d);
  toast('已清除弧線');
}

function clearNetResult() { hideNetSteps(); }

// ---------- 自動記錄修改 ----------

function initHistory() {
  var box = document.createElement('div');
  box.id = 'undoBox';
  box.innerHTML = '<button id="undoBtn" title="返回上一步（Ctrl + Z）" onclick="undo()"></button><span id="undoToast"></span>';
  document.body.appendChild(box);

  var main = document.querySelector('main');
  // 游標進入輸入框時先記下目前狀態，第一次真的修改時才存進堆疊（一個欄位的修改算一步）
  main.addEventListener('focusin', function (e) {
    var page = currentPage();
    if (page && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) History.pending = { page: page, snap: snapshot(page) };
  });
  function onEdit() {
    if (History.pending) {
      pushHistory(History.pending.page, History.pending.snap);
      History.pending = null;
    }
  }
  main.addEventListener('input', onEdit, true);
  main.addEventListener('change', onEdit, true);
  main.addEventListener('focusout', function () { History.pending = null; });

  // 按下任何按鈕（新增、刪除、清除、載入範例、建立模型、求解…）之前先存一份
  main.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b && !b.disabled) pushHistory();
  }, true);

  // Ctrl + Z：游標不在輸入框時執行「上一步」（在輸入框裡則交給瀏覽器復原文字）
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (typeof Tour !== 'undefined' && Tour.on) return;
      e.preventDefault();
      undo();
    }
  });

  updateUndoBtn();
}
