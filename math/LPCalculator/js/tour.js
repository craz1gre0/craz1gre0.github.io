// tour.js
// 功能導覽：按下「功能導覽」後，自動切換頁面、一格一格填入資料、按下求解，
// 畫面下方的面板顯示目前介紹的區塊標題。上台報告時可以一步一步講解。
// 兩種模式：「報告版」只停在 brief 步驟（中間的步驟快速執行、不播動畫），「完整版」每一步都停。
// 每一步的 text 是詳細說明、say 是報告版講稿；面板勾選「講稿」才會顯示（給報告者看）。

var Tour = { i: -1, busy: false, auto: false, token: 0, timer: null, on: false, brief: true, say: false };
var CANCEL = { cancel: true };

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return [].slice.call(document.querySelectorAll(sel)); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }

// 結果區中，從標題為 text 的 <h3> 開始到下一個 <h3> 之前的所有元素
function block(id, text) {
  var out = [], on = false;
  [].slice.call(document.getElementById(id).children).forEach(function (k) {
    if (k.tagName === 'H3') on = k.textContent.indexOf(text) === 0;
    if (on) out.push(k);
  });
  return out;
}

// ---------- 鏡頭：放大、平移整個畫面，像影片一樣 ----------
// 導覽時把整個網頁包在 #tourStage 裡，用 transform 縮放與平移來「拍」要介紹的區塊。

var STAGE = null;
var Cam = { s: 1, tx: 0, ty: 0, key: null, last: null };

function panelHeight() {
  var p = document.getElementById('tourPanel');
  return p && p.style.display !== 'none' ? p.offsetHeight + 24 : 0;
}

// 元素在舞台上的位置（不受縮放影響的版面座標）
function stageRect(el) {
  var x = 0, y = 0, e = el;
  while (e && e !== STAGE && e !== document.body) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent;
  }
  return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight };
}

function unionRect(els) {
  var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  els.forEach(function (e) {
    if (!e || !e.offsetParent) return;
    var r = stageRect(e);
    x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h);
  });
  return x1 === Infinity ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

function padRect(r, px, py) {
  return { x: r.x - px, y: r.y - py, w: r.w + px * 2, h: r.h + py * 2 };
}

// 設定鏡頭：s = 放大倍率，tx / ty = 平移量
function applyCam(s, tx, ty, smooth) {
  Cam.s = s; Cam.tx = tx; Cam.ty = ty;
  STAGE.style.transition = smooth ? 'transform 0.9s cubic-bezier(0.65, 0, 0.35, 1)' : 'none';
  STAGE.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + s + ')';
  // 外框和游標維持固定的螢幕大小
  var f = document.getElementById('tourFrame');
  if (f) f.style.borderWidth = (3 / s) + 'px';
  var cur = document.getElementById('tourCursor');
  if (cur) cur.style.transform = 'scale(' + (1 / s) + ')';
}

// 把鏡頭對準一個區域；回傳鏡頭是否有移動
function camTo(rect, opt, smooth) {
  if (!rect) return false;
  opt = opt || {};
  Cam.last = { rect: rect, opt: opt };
  var vw = window.innerWidth;
  var vh = window.innerHeight - panelHeight();
  var s = Math.min(opt.max || 1.8, (vw - 80) / rect.w, (vh - 50) / rect.h);
  s = Math.max(s, opt.min || 0.5);
  var tx = vw / 2 - (rect.x + rect.w / 2) * s;
  var ty = rect.h * s <= vh - 40 ? vh / 2 - (rect.y + rect.h / 2) * s : 30 - rect.y * s;
  // 不要拍到網頁外面的空白
  var W = STAGE.offsetWidth * s, H = STAGE.offsetHeight * s;
  tx = W <= vw ? (vw - W) / 2 : Math.min(0, Math.max(vw - W, tx));
  ty = H <= vh ? 0 : Math.min(0, Math.max(vh - H, ty));
  var moved = Math.abs(s - Cam.s) > 0.01 || Math.abs(tx - Cam.tx) > 2 || Math.abs(ty - Cam.ty) > 2;
  applyCam(s, tx, ty, smooth !== false);
  return moved;
}

// 鏡頭拉回整頁最上方（原始大小）
function camOverview(smooth) {
  Cam.last = null;
  Cam.key = null;
  applyCam(1, 0, 0, smooth !== false);
}

// ---------- 介紹外框 ----------

var hlEls = [];
function highlight(els) {
  hlEls = (els || []).filter(Boolean);
  placeFrame();
  var f = document.getElementById('tourFrame');
  f.classList.remove('pulse');
  void f.offsetWidth; // 重新播放閃爍動畫
  if (hlEls.length) f.classList.add('pulse');
}

function placeFrame() {
  var f = document.getElementById('tourFrame');
  if (!f) return;
  var r = unionRect(hlEls);
  if (!r) { f.style.display = 'none'; return; }
  var pad = 8;
  f.style.display = 'block';
  f.style.left = (r.x - pad) + 'px';
  f.style.top = (r.y - pad) + 'px';
  f.style.width = (r.w + pad * 2) + 'px';
  f.style.height = (r.h + pad * 2) + 'px';
}

// ---------- 操作動作（fast = true 時不播動畫，用在「上一步」或跳章節時快速重建畫面） ----------

function makeCtx(fast, tok) {
  function check() { if (tok !== Tour.token) throw CANCEL; }
  // 報告版動畫稍快一點（鏡頭移動除外），讓 5 分鐘講得完
  var k = Tour.brief ? 0.7 : 1;
  async function wait(ms) { if (!fast) await sleep(ms * k); check(); }
  async function camWait() { if (!fast) await sleep(950); check(); }

  // 鏡頭對準 area（同一個區域連續操作時不重複移動）
  async function look(area, opt, key) {
    if (fast) return;
    key = key || area;
    if (Cam.key === key) return;
    Cam.key = key;
    var r = area.nodeType ? stageRect(area) : area;
    if (camTo(padRect(r, 24, 18), opt)) await camWait();
  }
  // 游標移到元素上
  async function point(el) {
    if (fast) return;
    var r = stageRect(el);
    var cur = document.getElementById('tourCursor');
    cur.style.display = 'block';
    cur.style.left = (r.x + Math.min(r.w * 0.6, r.w - 6)) + 'px';
    cur.style.top = (r.y + r.h * 0.6) + 'px';
    await wait(600);
  }
  // 輸入框所在的區域：表格、那一行文字，或它本身
  function areaOf(el) {
    return el.closest('table') || el.closest('p') || el.parentNode;
  }

  var c = {
    fast: fast,
    wait: wait,
    page: async function (p) {
      showPage(p);
      if (!fast) { camOverview(); await wait(900); }
      else { Cam.key = null; }
      check();
    },
    // 對準某個區域（給步驟腳本用）
    look: async function (els, max) {
      if (fast) return;
      var r = unionRect([].concat(els));
      Cam.key = null;
      if (r && camTo(padRect(r, 24, 18), { max: max || 1.6 })) await camWait();
    },
    // 模擬打字：鏡頭放大到表格，游標移過去，一個字一個字輸入
    type: async function (el, val) {
      val = String(val);
      if (fast) { el.value = val; fire(el, 'input'); fire(el, 'change'); return; }
      await look(areaOf(el), { max: 2.2 });
      await point(el);
      el.focus({ preventScroll: true });
      el.classList.add('tour-typing');
      el.value = '';
      fire(el, 'input');
      for (var i = 0; i < val.length; i++) {
        await wait(85);
        el.value += val.charAt(i);
        fire(el, 'input');
      }
      fire(el, 'change');
      await wait(200);
      el.classList.remove('tour-typing');
      el.blur();
      check();
    },
    pick: async function (sel, val) {
      if (!fast) {
        await look(areaOf(sel), { max: 2.0 });
        await point(sel);
        sel.classList.add('tour-typing');
        await wait(400);
      }
      sel.value = val;
      fire(sel, 'change');
      if (!fast) { await wait(450); sel.classList.remove('tour-typing'); }
      check();
    },
    click: async function (el) {
      if (!fast) {
        var area = el.type === 'radio' ? el.closest('p') : padRect(stageRect(el), 220, 110);
        await look(area, { max: 1.8 }, el);
        await point(el);
        var cur = document.getElementById('tourCursor');
        cur.classList.add('press');
        el.classList.add('tour-click');
        await wait(260);
        cur.classList.remove('press');
        el.classList.remove('tour-click');
      }
      el.click();
      Cam.key = null;
      check();
      if (!fast) await wait(450);
    },
    // 已經選取的選項按了不會觸發 change，所以手動觸發
    radio: async function (el) {
      if (el.checked) {
        if (!fast) { await look(el.closest('p'), { max: 1.8 }); await point(el); }
        fire(el, 'change');
        check();
      } else await c.click(el);
    }
  };
  return c;
}

// ---------- 導覽腳本 ----------

var CHAPTERS = [
  { key: 'A', text: '一、線性規劃與敏感度分析' },
  { key: 'B', text: '二、整數規劃' },
  { key: 'C', text: '三、運輸與指派問題' },
  { key: 'D', text: '四、網路模型' },
  { key: 'E', text: '五、目標規劃' },
  { key: 'F', text: '六、DEA 效率評估' },
  { key: 'G', text: '七、線性代數' },
  { key: 'H', text: '八、求解器介紹' }
];

// 每一章在哪個頁面
var CHAPTER_PAGE = { A: 'lp', B: 'lp', C: 'tp', D: 'net', E: 'gp', F: 'dea', G: 'la', H: 'solver' };

var TP_EMPTY = { src: [], dst: [], supply: [], demand: [], cost: [] };

// brief: true 的步驟會出現在「報告版」；say 是報告版的講稿（面板勾選「講稿」才顯示，動畫做完才出現）
// 有載入範例的地方拆成兩步：①載入 → 顯示所有設定值 → 講前半段；②求解 → 顯示結果 → 講後半段
var STEPS = [
  // ===== 一、線性規劃與敏感度分析 =====
  {
    ch: 'A', start: true, brief: true,
    title: '功能導覽',
    text: '本系統有七個頁面：<b>線性規劃</b>、<b>運輸與指派</b>、<b>網路模型</b>、<b>目標規劃</b>、<b>DEA</b>、<b>線性代數</b>，以及<b>求解器介紹</b>。導覽會自動切換頁面、填入資料、按下求解，並說明每個產出。',
    say: '各位好，我報告的是網頁版線性規劃計算器。七個頁面涵蓋這學期的線性規劃、整數規劃、運輸、網路、目標規劃、DEA 和線性代數，最後一頁是自製求解器。',
    run: async function (c) {
      await c.page('lp');
      // 清空成只有 1 個變數、1 條限制式的空白模型，等一下示範從頭輸入
      $('input[name="type"][value="min"]').checked = true;
      $('#exampleSel').value = 'product';
      $('#numVars').value = 1;
      $('#numCons').value = 1;
      buildTables(null);
      $('#exampleDesc').innerHTML = '';
      $('#result').innerHTML = '<p class="note">按下「求解」後顯示結果。</p>';
    },
    target: function () { return [$('nav')]; },
    overview: true
  },
  {
    ch: 'A',
    title: '1. 問題設定',
    text: '以課本的產品組合問題為例：生產產品A、產品B，目標是<b>利潤最大</b>，所以選擇 Maximization（最大化）。成本問題則選 Minimization。',
    run: async function (c) { await c.click($('input[name="type"][value="max"]')); },
    target: function () { return [$('input[name="type"]').parentNode.parentNode]; }
  },
  {
    ch: 'A',
    title: '1. 問題設定',
    text: '輸入決策變數個數 <b>2</b>（x<sub>1</sub> 產品A、x<sub>2</sub> 產品B）和限制式個數 <b>2</b>（機器工時、人工工時）。改變個數時，下方表格會立即增減欄位，已輸入的資料會保留。',
    run: async function (c) {
      await c.type($('#numVars'), 2);
      await c.type($('#numCons'), 2);
    },
    target: function () { return [$('#numVars').parentNode, $('#objTable'), $('#conTable')]; }
  },
  {
    ch: 'A',
    title: '2. 目標函數',
    text: '填入每個變數的名稱與目標係數：產品A 每單位利潤 <b>20</b>、產品B 每單位利潤 <b>15</b>。「非負限制」預設勾選（x ≥ 0），型態預設為連續。',
    run: async function (c) {
      var labels = $$('.vlabel'), cs = $$('.vc');
      await c.type(labels[0], '產品A');
      await c.type(cs[0], 20);
      await c.type(labels[1], '產品B');
      await c.type(cs[1], 15);
    },
    target: function () { return [$('#objTable')]; }
  },
  {
    ch: 'A',
    title: '3. 限制式',
    text: '每條限制式輸入名稱、各變數的係數、符號（≤、=、≥）和右側值：<br>機器工時 2x<sub>1</sub> + x<sub>2</sub> ≤ 20、人工工時 x<sub>1</sub> + 3x<sub>2</sub> ≤ 35。需要時可以按「新增限制式」或「刪除」。',
    run: async function (c) {
      var data = [['機器工時', 2, 1, 20], ['人工工時', 1, 3, 35]];
      var rows = $$('#conTable tr').slice(1);
      for (var i = 0; i < 2; i++) {
        var ca = rows[i].querySelectorAll('.ca');
        await c.type(rows[i].querySelector('.cname'), data[i][0]);
        await c.type(ca[0], data[i][1]);
        await c.type(ca[1], data[i][2]);
        await c.type(rows[i].querySelector('.crhs'), data[i][3]);
      }
    },
    target: function () { return [$('#conTable')]; }
  },
  {
    ch: 'A',
    title: '4. 數學模型',
    text: '一邊輸入，系統就一邊寫出完整的數學模型：目標函數、subject to 的各條限制式，以及非負限制。上台時可以先對照模型確認輸入正確，再按求解。',
    target: function () { return [$('#modelBox')]; }
  },
  {
    // 報告版專用：完整版是一格一格輸入，報告版改成載入範例，同樣先看設定值再求解
    ch: 'A', brief: true, briefOnly: true,
    title: '載入產品組合範例',
    text: '從範例庫載入課本的產品組合：產品A 利潤 20、產品B 利潤 15；機器工時 2x<sub>1</sub> + x<sub>2</sub> ≤ 20、人工工時 x<sub>1</sub> + 3x<sub>2</sub> ≤ 35。',
    say: '導入課本範例：產品A 利潤 20、產品B 利潤 15，限制是機器工時 20 小時和人工工時 35 小時。',
    run: async function (c) {
      await c.pick($('#exampleSel'), 'product');
      await c.click($('button[onclick="loadExample()"]'));
    },
    target: function () { return [$('#objTable'), $('#conTable')]; }
  },
  {
    ch: 'A', brief: true,
    title: '最佳解',
    text: '按下「求解」，自製求解器（兩階段單純形法）找到最佳解：<b>x<sub>1</sub>* = 5、x<sub>2</sub>* = 10</b>，最佳目標函數值 <b>Z* = 250</b>。上方小字顯示求解方法與花費時間。<br>如果模型無可行解或無界解，這裡會改成顯示錯誤訊息。',
    say: '按下求解，產品A 生產 5 單位、產品B 10 單位，最大利潤 250。',
    run: async function (c) { await c.click($('#page-lp button.solve')); },
    target: function () { return [$('#result').firstElementChild].concat(block('result', '最佳解')); }
  },
  {
    ch: 'A',
    title: '結果解讀',
    text: '把數字轉成管理上的說法：產品A 生產 5 單位、產品B 生產 10 單位，最大利潤為 250。',
    target: function () { return block('result', '結果解讀'); }
  },
  {
    ch: 'A',
    title: '限制式分析',
    text: '列出每條限制式的左側值、右側值與 Slack / Surplus。兩條限制式的 Slack 都是 0，表示<b>等號成立（Binding）</b>，機器工時和人工工時都剛好用完。',
    target: function () { return block('result', '限制式分析'); }
  },
  {
    ch: 'A',
    title: '敏感度分析',
    text: '影子價格 = 右側值增加 1 單位時目標值的變化：機器工時 <b>9</b>、人工工時 <b>2</b>。<br>這些數字直接從<b>最終單純形表</b>算出，還附上「右側值可變範圍」：機器工時在 [11.67, 70] 之間變動時，影子價格 9 都成立。',
    target: function () { return block('result', '敏感度分析'); }
  },
  {
    ch: 'A',
    title: '目標係數敏感度範圍',
    text: '目標係數在範圍內變動時，最佳解不會改變（目標值會變）：產品A 的利潤在 [5, 30]、產品B 在 [10, 60] 之間，最佳生產組合都還是 (5, 10)。',
    target: function () { return block('result', '目標係數敏感度範圍'); }
  },
  {
    ch: 'A', brief: true,
    title: '圖形化分析',
    text: '兩個變數時會畫出每條限制式、<b>藍色可行區域</b>、<b>紅色最佳解</b>和通過最佳解的等利潤線，下方列出所有端點的 Z 值，黃色那一列 (5, 10) 就是最佳端點。',
    say: '兩個變數時，系統也會自動生成圖表，畫出可行區域和最佳解。',
    target: function () { return block('result', '圖形化分析'); }
  },
  {
    ch: 'A', brief: true,
    title: '載入 W3 咖啡店範例',
    text: '從範例庫載入講義 W3 的咖啡店：美式咖啡 x<sub>1</sub> 利潤 40、拿鐵 x<sub>2</sub> 利潤 50；咖啡豆 x<sub>1</sub> + 2x<sub>2</sub> ≤ 100、勞工 2x<sub>1</sub> + x<sub>2</sub> ≤ 80。所有設定值都自動填好。',
    say: '換成講義 W3 的咖啡店：美式利潤 40、拿鐵 50，限制是咖啡豆 100 和勞工 80。',
    run: async function (c) {
      await c.pick($('#exampleSel'), 'coffee');
      await c.click($('button[onclick="loadExample()"]'));
    },
    target: function () { return [$('#objTable'), $('#conTable')]; }
  },
  {
    ch: 'A', brief: true,
    title: 'W3 咖啡店敏感度分析',
    text: '求解：最佳解 (20, 40)、Z* = 2800。影子價格咖啡豆 <b>20</b>、勞工 <b>10</b>；右側值範圍 [40, 160]、[50, 200]；目標係數範圍 [25, 100]、[20, 80]，都和講義相同。',
    say: '求解後，敏感度分析直接從最終單純形表算出：咖啡豆影子價格 20、勞工 10，可變範圍也和講義一致。',
    run: async function (c) { await c.click($('#page-lp button.solve')); },
    target: function () { return block('result', '敏感度分析').concat(block('result', '目標係數敏感度範圍')); }
  },
  {
    ch: 'A', brief: true,
    title: 'What-if：設定參數',
    text: 'What-if 情境分析：選擇要改變的參數「右側值：勞工」，輸入新數值 90。',
    say: '下面的 What-if 可以改參數重新求解，例如把勞工從 80 改成 90。',
    run: async function (c) {
      await c.pick($('#wiParam'), 'rhs:1');
      await c.type($('#wiValue'), 90);
    },
    target: function () { return [$('#wiParam').closest('p')]; }
  },
  {
    ch: 'A', brief: true,
    title: 'What-if 情境分析',
    text: '選一個參數、輸入新數值，系統重新求解並和原本比較。勞工 80 → 90：Z 從 2800 變成 <b>2900</b>，和「影子價格 10 × 增加 10」的預測相同，因為 90 還在可變範圍 [50, 200] 內。<br>講義 p.42 寫 2800 → 3000 是示意用的假設數字（p.47 也寫「假設最大利潤增加為 2820」、工時影子價格 20），實際重新求解是 2900，工時的影子價格是 10。',
    say: '按下分析，利潤變成 2900，剛好等於影子價格 10 乘上 10 的預測；講義上的 3000 是示意用的假設數字，實際算出來是 2900。',
    run: async function (c) { await c.click($('button[onclick="runWhatIf()"]')); },
    target: function () { return block('result', 'What-if 情境分析'); }
  },

  // ===== 二、整數規劃 =====
  {
    ch: 'B', start: true, brief: true,
    title: '1. 問題設定',
    text: '講義 W2、W5、W6、W7 的題目可以從範例庫直接載入。這裡選 W6 的<b>「社區休閒設施規劃」</b>，按「載入範例」：預算 $120,000、土地 12 英畝，要決定興建哪些設施，使每日使用人次最大。',
    run: async function (c) {
      await c.page('lp');
      await c.pick($('#exampleSel'), 'facility');
      await c.click($('button[onclick="loadExample()"]'));
    },
    say: '整數規劃也能直接載入講義範例。這是 W6 社區設施規劃，四個設施都是 0-1 變數，限制有預算、土地和互斥條件。',
    target: function () { return [$('#objTable'), $('#conTable')]; }
  },
  {
    ch: 'B',
    title: '2. 目標函數',
    text: '每個變數都能設定型態。四個設施都是「建或不建」，所以型態都是 <b>0-1</b>。<br>全部連續＝線性規劃；全部整數＝純整數規劃；全部 0-1＝0-1 整數規劃；混在一起＝<b>混合整數規劃</b>（例如範例庫的 Nancy 投資、One Potato）。',
    target: function () { return [$('#objTable')]; }
  },
  {
    ch: 'B',
    title: '3-1. 0-1 邏輯限制式小幫手',
    text: '題目原本有預算、土地，以及「游泳池與網球中心不得同時興建」的互斥限制式。假設再加一個條件：<b>若興建運動場，就必須興建網球中心</b>。<br>類型選「條件限制式」，A 選運動場、B 選網球中心。',
    run: async function (c) {
      await c.pick($('#logicType'), 'cond');
      await c.pick($('#logicA'), '2');
      await c.pick($('#logicB'), '1');
    },
    target: function () { return [$('#logicType').closest('section')]; }
  },
  {
    ch: 'B', brief: true,
    title: '3. 限制式',
    text: '按「加入限制式」，系統依照公式 x<sub>A</sub> ≤ x<sub>B</sub> 產生 <b>−x<sub>2</sub> + x<sub>3</sub> ≤ 0</b>，自動加到限制式表格的最後一列，數學模型也同步更新。<br>其他類型：互斥、強制擇一、恰選／至多／至少 k 個、共軛、不能同時取消、指定選或不選。',
    say: '我用 0-1 小幫手加上「蓋運動場就必須蓋網球中心」，系統自動轉成限制式，加在表格最後一列。',
    run: async function (c) { await c.click($('button[onclick="addLogic()"]')); },
    target: function () { var rows = $$('#conTable tr'); return [rows[rows.length - 1], $('#logicMsg')]; }
  },
  {
    ch: 'B', brief: true,
    title: '結果解讀',
    text: '按下求解。0-1 變數的結果直接列出<b>選擇（=1）</b>和<b>不選擇（=0）</b>：興建網球中心與運動場，每日使用人次 <b>490</b>。<br>（沒有加這個條件時，講義答案是游泳池＋運動場，Z* = 700。）',
    say: '按下求解，興建網球中心和運動場，每日使用人次 490。',
    run: async function (c) { await c.click($('#page-lp button.solve')); },
    target: function () { return block('result', '結果解讀'); }
  },
  {
    ch: 'B',
    title: '整數解與 LP 鬆弛解比較',
    text: '系統另外拿掉整數限制再解一次（LP 鬆弛解）：Z = 631.67，但體育館 x<sub>4</sub> = 0.94 不是整數，沒有意義。加上整數限制後 Z* = 490。<br>鬆弛解是最大化問題的<b>上界</b>，直接四捨五入不一定可行，所以要用分支界限法求整數解。',
    target: function () { return block('result', '整數解與 LP 鬆弛解比較'); }
  },
  {
    ch: 'B',
    title: '結果解讀',
    text: '範例庫還有 Mazy 排班、Biggs 廣告、Nancy 投資、One Potato、Brenda 選課、Globox、Kreeger。以 <b>APS 區域涵蓋</b>為例：12 個 0-1 變數、12 條「每個城市至少被涵蓋一次」的限制式，求解後只需要 <b>4 座</b>配送中心（和講義的組合不同，但數量一樣是最少的 4 座）。',
    run: async function (c) {
      await c.pick($('#exampleSel'), 'aps');
      await c.click($('button[onclick="loadExample()"]'));
      await c.click($('#page-lp button.solve'));
    },
    target: function () { return block('result', '結果解讀'); }
  },

  // ===== 三、運輸與指派問題 =====
  {
    ch: 'C', start: true,
    title: 'Step 1. 建立問題規模',
    text: '切換到「運輸問題範本」頁面。Step 1 輸入供給地與需求地的數量：<b>3 個倉庫</b>、<b>4 個市場</b>，下方表格會跟著調整。也可以從範例選單載入講義 W3、W4 的題目。',
    run: async function (c) {
      await c.page('tp');
      $('#tpM').value = 2;
      $('#tpN').value = 2;
      buildTransportTables(TP_EMPTY);
      hideTransportSteps();
      await c.type($('#tpM'), 3);
      await c.type($('#tpN'), 4);
    },
    target: function () { return [$('#tpM').closest('section'), $('#tpTable')]; }
  },
  {
    ch: 'C',
    title: 'Step 2. 輸入資料',
    text: '表格中間填每條路線的<b>單位運輸成本</b>，最右欄是各倉庫的<b>供應量</b>，最下列是各市場的<b>需求量</b>。',
    run: async function (c) {
      var costs = $$('.tp-cost'), n = 4;
      for (var i = 0; i < 3; i++) for (var j = 0; j < n; j++) await c.type(costs[i * n + j], TP_DEFAULT.cost[i][j]);
      var sup = $$('.tp-supply');
      for (var k = 0; k < 3; k++) await c.type(sup[k], TP_DEFAULT.supply[k]);
      var dem = $$('.tp-demand');
      for (var q = 0; q < 4; q++) await c.type(dem[q], TP_DEFAULT.demand[q]);
    },
    target: function () { return [$('#tpTable')]; }
  },
  {
    ch: 'C',
    title: 'Step 3. 線性規劃模型',
    text: '按「建立模型」，系統自動產生 12 個決策變數 x<sub>ij</sub>（倉庫 i 運到市場 j 的數量）、目標函數 min Z = ΣΣc<sub>ij</sub>x<sub>ij</sub>、<b>供給限制</b>（運出量 ≤ 供應量）和<b>需求限制</b>（收到量 ≥ 需求量），不用再一條一條手寫。',
    run: async function (c) { await c.click($('button[onclick="showTransportModel()"]')); },
    target: function () { return [$('#tpStep3')]; }
  },
  {
    ch: 'C',
    title: '最佳運輸方案',
    text: '按下求解。最佳運輸方案只列出有運送的路線，以及每條路線的成本小計，最小總運輸成本 <b>Z* = 10900</b>。',
    run: async function (c) { await c.click($('button[onclick="solveTransport()"]')); },
    target: function () { return [$('#tpResult').firstElementChild].concat(block('tpResult', '最佳運輸方案')); }
  },
  {
    ch: 'C',
    title: '結果分析',
    text: '第一張表看各倉庫運出多少、剩餘多少；第二張表看各市場的需求是否滿足。',
    target: function () { return block('tpResult', '結果分析'); }
  },
  {
    ch: 'C',
    title: '敏感度分析',
    text: '每條路線的<b>成本係數範圍</b>：沒有使用的路線，成本要降到下限以下才值得使用；需求限制的<b>影子價格</b>是該市場需求多 1 單位時總成本增加的金額。',
    target: function () { return block('tpResult', '敏感度分析'); }
  },
  {
    ch: 'C', brief: true,
    title: '載入 W4 配送車調度',
    text: '載入講義 W4 的配送車調度：目標選「最大化總收益」，供給限制「=」（3 個物流中心各 30 輛車全部派出），需求限制「≤ 容量上限」；表格中間是每條路線的收益。',
    say: '運輸頁可以選最大化或最小化、等式或不等式。這是 W4 配送車調度，目標是最大化收益。',
    run: async function (c) {
      await c.pick($('#tpExample'), 'vehicles');
      await c.click($('button[onclick="loadTransportExample()"]'));
    },
    target: function () { return [$('#tpOpts'), $('#tpTable')]; }
  },
  {
    ch: 'C', brief: true,
    title: 'W4 配送車調度（最大化）',
    text: '目標可以選最小化或最大化，供給、需求限制可以選 ≤、=、≥。載入講義 W4 的配送車調度：3 個物流中心各 30 輛車、3 個配送站有容量上限，<b>最大化收益 Z* = 159,000</b>。敏感度分析表回答講義的討論題：哪條路線的收益改變會影響派車方案。',
    say: '建立模型並求解，最大收益 15 萬 9 千；下面還有每條路線的係數範圍和影子價格。',
    run: async function (c) {
      await c.click($('button[onclick="showTransportModel()"]'));
      await c.click($('button[onclick="solveTransport()"]'));
    },
    target: function () { return [$('#tpResult').firstElementChild].concat(block('tpResult', '最佳運輸方案')); }
  },
  {
    ch: 'C',
    title: '指派問題',
    text: '指派問題是供應量、需求量都等於 1 的運輸問題。載入「加入工程師 Kelly」：4 個人搶 3 項工作，供給選「≤」讓一個人沒有分配到工作，最小總時間 <b>56</b>。',
    run: async function (c) {
      await c.pick($('#tpExample'), 'kelly');
      await c.click($('button[onclick="loadTransportExample()"]'));
      await c.click($('button[onclick="showTransportModel()"]'));
      await c.click($('button[onclick="solveTransport()"]'));
    },
    target: function () { return [$('#tpResult').firstElementChild].concat(block('tpResult', '最佳運輸方案')); }
  },

  // ===== 四、網路模型 =====
  {
    ch: 'D', start: true,
    title: 'Step 1. 選擇問題類型',
    text: '切換到「網路模型」頁面，選擇「轉運問題」，會載入講義 W8 的 <b>Walsh 水果公司</b>：3 個農場（供應點）→ 2 個加工廠（轉運點）→ 3 個配銷中心（需求點）。',
    run: async function (c) {
      await c.page('net');
      await c.radio($('input[name="netKind"][value="trans"]'));
    },
    target: function () { return [$('input[name="netKind"]').closest('section')]; }
  },
  {
    ch: 'D',
    title: 'Step 2. 輸入網路資料',
    text: '左邊是<b>節點表</b>：設定每個節點的類型（供應點／轉運點／需求點）和供應量、需求量。右邊是<b>弧線表</b>：每條路線填起點、終點和單位運輸成本。都可以自由新增或刪除。',
    target: function () { return [$('.net-grid')]; }
  },
  {
    ch: 'D',
    title: 'Step 3. 線性規劃模型',
    text: '按「建立模型」。總供給 260 小於總需求 290（<b>供不應求</b>），所以系統讓供應點「= 供應量」（全部運出），需求點改用「≤ 需求量」。轉運點本身不生產也不消耗，所以 <b>流入量 − 流出量 = 0</b>。',
    run: async function (c) { await c.click($('button[onclick="showNetModel()"]')); },
    target: function () { return [$('#netStep3')]; }
  },
  {
    ch: 'D',
    title: '最佳運送方案',
    text: '按下求解，最小總運輸成本 <b>Z* = 10043</b>，和講義答案相同（運送路線是另一組同樣最佳的解）。',
    run: async function (c) { await c.click($('button[onclick="solveNet()"]')); },
    target: function () { return [$('#netResult').firstElementChild].concat(block('netResult', '最佳運送方案')); }
  },
  {
    ch: 'D',
    title: '流量平衡檢查',
    text: '逐一檢查每個節點：加工廠 Indiana、Georgia 的流入量都等於流出量 ✓；因為供不應求，<b>Louisiana 有 30 千噸需求未滿足</b>，表格最右邊也列出影子價格。',
    target: function () { return block('netResult', '流量平衡檢查'); }
  },
  {
    ch: 'D',
    title: '網路圖',
    text: '系統自動畫出網路圖：藍色是供應點、灰色是轉運點、橘色是需求點。<b>綠色粗線</b>是有運送的路線，線上數字是運送量；灰線上的數字是單位運輸成本。',
    target: function () { return block('netResult', '網路圖'); }
  },
  {
    ch: 'D',
    title: 'Step 1. 選擇問題類型',
    text: '改選「最短路徑」，載入講義的 7 個節點網路，弧線上的數值是距離（公里），起點 1、終點 7。如果路可以雙向走，勾選「弧線可雙向通行」。',
    run: async function (c) { await c.radio($('input[name="netKind"][value="sp"]')); },
    target: function () { return [$('.net-grid'), $('#netST')]; }
  },
  {
    ch: 'D',
    title: '最短路徑',
    text: '決策變數是 0-1：1 表示路徑經過該弧線。限制式為起點流出 = 1、終點流入 = 1、中間節點流入 = 流出。<br>求解得到 <b>1 → 3 → 4 → 7</b>，總距離 17 + 12 + 9 = <b>38 公里</b>。',
    run: async function (c) {
      await c.click($('button[onclick="showNetModel()"]'));
      await c.click($('button[onclick="solveNet()"]'));
    },
    target: function () { return block('netResult', '選擇的弧線').concat(block('netResult', '最短路徑')); }
  },
  {
    ch: 'D',
    title: '網路圖',
    text: '網路圖用<b>紅色粗線</b>標出最短路徑，綠色節點是起點、紅色節點是終點。',
    target: function () { return block('netResult', '網路圖'); }
  },
  {
    ch: 'D', brief: true,
    title: 'Step 1. 最大流量',
    text: '改選「最大流量」，載入講義的快遞包裹網路：每條支線有<b>正向和反向容量</b>（每日最大噸數），起點 1、終點 7。',
    say: '網路模型支援轉運、最短路徑和最大流量。這是最大流量的快遞網路，每條弧線有正反兩個方向的容量。',
    run: async function (c) { await c.radio($('input[name="netKind"][value="mf"]')); },
    target: function () { return [$('.net-grid'), $('#netST')]; }
  },
  {
    ch: 'D',
    title: 'Step 3. 線性規劃模型',
    text: '按「建立模型」。模型保留所有反向弧，另設 F 為總流量，目標 max F；起點「流出 − 流入 = F」、終點「流入 − 流出 = F」，再加上每條弧線 0 ≤ x<sub>ij</sub> ≤ 容量。',
    run: async function (c) { await c.click($('button[onclick="showNetModel()"]')); },
    target: function () { return [$('#netStep3')]; }
  },
  {
    ch: 'D', brief: true,
    title: '各弧線流量',
    text: '最大流量 <b>F* = 10</b> 噸。表格列出每條弧線的流量與容量，並標示哪些弧線已經<b>飽和（滿載）</b>。<br>（講義第 53 頁寫「11 噸」是筆誤：11 只是起點輸出能力 6 + 5 的上限。）',
    say: '建立模型並求解，最大流量 10 噸；講義寫 11 噸是筆誤。',
    run: async function (c) {
      if (!$('#netStep3').offsetParent) await c.click($('button[onclick="showNetModel()"]'));
      await c.click($('button[onclick="solveNet()"]'));
    },
    target: function () { return [$('#netResult').children[1]].concat(block('netResult', '各弧線流量')); }
  },
  {
    ch: 'D', brief: true,
    title: '瓶頸分析（最小割）',
    text: '系統找出最小割：起點這一側是 {1, 2}，通往另一側的弧線 1→3、2→4、2→6 容量合計 5 + 2 + 3 = 10，剛好等於最大流量。這三條就是<b>瓶頸</b>，要提高運量必須先擴充這些路線。',
    say: '系統還找出最小割，這三條弧線就是瓶頸，要提高運量得先擴充它們。',
    target: function () { return block('netResult', '瓶頸分析'); }
  },
  {
    ch: 'D', brief: true,
    title: '網路圖',
    text: '綠色粗線標示「流量 / 容量」；沒有流量的灰線，兩端數字分別是從靠近那個節點出發的容量（和講義圖的標法相同）。',
    say: '系統也會自動畫出網路圖，綠色粗線標出每條弧線的流量和容量。',
    target: function () { return block('netResult', '網路圖'); }
  },

  // ===== 五、目標規劃 =====
  {
    ch: 'E', start: true, brief: true,
    title: 'Step 1. 目標規劃',
    text: '切換到「目標規劃」頁面，載入講義 W10 的 <b>Beaver Creek 陶器公司</b>。每個目標寫成「左側 + d⁻ − d⁺ = 目標值」：P1 勞力工時不低於 40、P2 利潤至少 1600、P3 陶土不超過 120、P4 加班越少越好。',
    run: async function (c) {
      await c.page('gp');
      await c.pick($('#gpExample'), 'beaver');
      await c.click($('button[onclick="loadGoalExample()"]'));
    },
    say: '新增的目標規劃頁，以 W10 Beaver Creek 為例。四個目標依優先順序逐層求解，每解完一層就把它的最佳值固定下來。',
    target: function () { return [$('#gpGoals')]; }
  },
  {
    ch: 'E',
    title: 'Step 3. 目標規劃模型',
    text: '系統寫出模型：<b>min P<sub>1</sub>(d<sub>1</sub><sup>−</sup>), P<sub>2</sub>(d<sub>2</sub><sup>−</sup>), P<sub>3</sub>(d<sub>3</sub><sup>+</sup>), P<sub>4</sub>(d<sub>1</sub><sup>+</sup>)</b>。高優先的目標遠比低優先重要，不能用一個加權總和代替。',
    target: function () { return [$('#gpModel')]; }
  },
  {
    ch: 'E', brief: true,
    title: '目標達成情形',
    text: '按下求解。求解器依優先順序<b>逐層</b>解單純形法：解完 P1 就把它的最佳值固定成限制式，再解 P2……。結果碗 <b>15</b> 個、杯子 <b>20</b> 個，與講義相同；前三個目標完全達成，只剩加班 15 小時（P4）。',
    say: '結果碗 15 個、杯子 20 個，前三個目標都達成，只剩加班 15 小時。',
    run: async function (c) { await c.click($('#page-gp button.solve')); },
    target: function () { return block('gpResult', '各優先層級求解過程').concat(block('gpResult', '目標達成情形')); }
  },
  {
    ch: 'E',
    title: '延伸：離差上的目標與加權',
    text: '載入延伸題：P4 改成「加班不超過 10 小時」，左側直接用目標 1 的 d<sub>1</sub><sup>+</sup>；P5 盡量做 30 個碗、20 個杯子，依利潤 4 : 5 加權。結果加班超過 5 小時、碗少做 15 個。',
    run: async function (c) {
      await c.pick($('#gpExample'), 'beaver2');
      await c.click($('button[onclick="loadGoalExample()"]'));
      await c.click($('#page-gp button.solve'));
    },
    target: function () { return block('gpResult', '目標達成情形'); }
  },

  // ===== 六、DEA =====
  {
    ch: 'F', start: true, brief: true,
    title: 'Step 1. DEA 效率評估',
    text: '切換到「DEA 效率評估」頁面，載入講義 W5 的四所高中：三項<b>投入</b>（師生比、每生補助款、家長教育年數）與三項<b>產出</b>（閱讀、數學、歷史成績）。',
    run: async function (c) {
      await c.page('dea');
      await c.pick($('#deaExample'), 'school');
      await c.click($('button[onclick="loadDEAExample()"]'));
    },
    say: 'DEA 頁評估 W5 的四所高中：三項投入、三項產出，每所學校各解一次線性規劃。',
    target: function () { return [$('#deaTable')]; }
  },
  {
    ch: 'F', brief: true,
    title: '效率值與改善目標',
    text: '按下求解，每所學校各解一次 LP：Alton、Beeks、Carey 效率 = 1；<b>Delancey = 0.8187</b>，參考對象是 Beeks 與 Carey 的組合。改善目標：投入降到 0.8187 倍，或產出提高到 1/0.8187 ≈ 1.22 倍。（投影片另一處寫 0.8582 是筆誤。）',
    say: 'Delancey 效率 0.8187，參考對象是 Beeks 和 Carey，也算出投入和產出要改善多少。',
    run: async function (c) { await c.click($('#page-dea button.solve')); },
    target: function () { return block('deaResult', '效率值').concat(block('deaResult', 'Delancey')); }
  },
  {
    ch: 'F',
    title: '線性規劃模型',
    text: 'Delancey 的模型：min E，合成單位的每項產出 ≥ Delancey，每項投入 ≤ E 倍的 Delancey 投入。E 的最佳值就是效率。',
    target: function () { return block('deaResult', '線性規劃模型'); }
  },

  // ===== 七、線性代數 =====
  {
    ch: 'G', start: true,
    title: '高斯-喬登消去法',
    text: '切換到「線性代數」頁面。講義 1-4 的聯立方程式：x + y − z = 2、2x + 3y + z = 8、x − y + 2z = 3。系統把增廣矩陣化成 RREF，<b>每一步列運算</b>都列出來，得到唯一解 (2, 1, 1)。',
    run: async function (c) {
      await c.page('la');
      await c.pick($('#laExample'), 'sys');
      await c.click($('button[onclick="loadLAExample()"]'));
      await c.click($('button[onclick="runLA()"]'));
    },
    target: function () { return [$('#laResult')]; }
  },
  {
    ch: 'G', brief: true,
    title: '載入反矩陣例題',
    text: '載入講義 2-4 的例題：運算選「反矩陣 A⁻¹」，矩陣 A = [[1, 2, 3], [2, 5, 6], [3, 4, 8]]。可以輸入分數或小數。',
    say: '線性代數頁全部用分數精確計算。這是講義 2-4 的反矩陣例題。',
    run: async function (c) {
      await c.pick($('#laExample'), 'inv');
      await c.click($('button[onclick="loadLAExample()"]'));
    },
    target: function () { return [$('#laOp').closest('p'), $('.la-inputs')]; }
  },
  {
    ch: 'G', brief: true,
    title: '反矩陣',
    text: '講義 2-4：[A | I] 化簡成 [I | A⁻¹]，得到 A⁻¹ = [[−16, 4, 3], [−2, 1, 0], [7, −2, −1]]。全部用<b>分數</b>精確計算，不會有小數誤差。',
    say: '按下計算，每一步列運算都列出來，得到講義的反矩陣；也能解聯立方程式、判斷 Span、跑馬可夫鏈。',
    run: async function (c) { await c.click($('button[onclick="runLA()"]')); },
    target: function () { return [$('#laResult')]; }
  },
  {
    ch: 'G',
    title: '無限多解',
    text: '有自由變數時，系統寫出<b>向量形式的通解</b> x = p + x<sub>2</sub>v<sub>1</sub> + x<sub>4</sub>v<sub>2</sub>，並列出 rank 與基本變數、自由變數。',
    run: async function (c) {
      await c.pick($('#laExample'), 'inf');
      await c.click($('button[onclick="loadLAExample()"]'));
      await c.click($('button[onclick="runLA()"]'));
    },
    target: function () { return [$('#laResult')]; }
  },
  {
    ch: 'G',
    title: 'Span 判斷（講義勘誤）',
    text: '講義 1-6 的例題：依題目數據 rank([A | v]) = 4 > rank(A) = 3，<b>v 不在 Span(S) 中</b>；投影片的 RREF 和題目數據對不上。',
    run: async function (c) {
      await c.pick($('#laExample'), 'spanslide');
      await c.click($('button[onclick="loadLAExample()"]'));
      await c.click($('button[onclick="runLA()"]'));
    },
    target: function () { return [$('#laResult').querySelector('.msg')]; }
  },
  {
    ch: 'G',
    title: '馬可夫鏈',
    text: '講義 1-2 的手機市占率：x<sub>k</sub> = A x<sub>k−1</sub>，一年後 (460000, 340000, 200000)，表格列出每一年的變化。同一個功能也能跑 Leslie 族群模型。',
    run: async function (c) {
      await c.pick($('#laExample'), 'markov');
      await c.click($('button[onclick="loadLAExample()"]'));
      await c.click($('button[onclick="runLA()"]'));
    },
    target: function () { return [$('#laResult')]; }
  },

  // ===== 八、求解器介紹 =====
  {
    ch: 'H', start: true, brief: true,
    title: '自製求解器',
    text: '原本使用 javascript-lp-solver，現在換成自己寫的 <b>lib/simplex.js</b>（約 290 行，不用任何套件）：兩階段單純形法 + Bland 規則防止循環 + 分支界限法，敏感度分析直接從最終單純形表算出。',
    say: '最後是求解器介紹。我把原本的套件換成自己寫的兩階段單純形法加分支界限法，不到三百行，不用任何套件。',
    run: async function (c) { await c.page('solver'); },
    target: function () { return [$('#page-solver section'), $$('#page-solver section')[1]]; }
  },
  {
    ch: 'H', brief: true,
    title: '單純形表逐步展示',
    text: '用咖啡店範例一張一張看單純形表：<b>橘色欄</b>是入基變數（目標列最正的 x<sub>2</sub>）、<b>框起來的格子</b>是樞紐元素，最右邊一欄是最小比值檢定：100 / 2 = 50 比 80 / 1 = 80 小，所以 s<sub>1</sub> 離開基底。',
    say: '這裡可以一步一步看單純形表：橘色欄是入基變數，最右邊是比值檢定，框起來的是樞紐元素。',
    run: async function (c) {
      $('#spTabEx').value = 'coffee';
      spLoadTableau();
      if (!c.fast) await c.look($('#spTableau'));
    },
    target: function () { return [$('#spTableau')]; }
  },
  {
    ch: 'H',
    title: '最佳單純形表',
    text: '再做兩次樞紐，目標列已經沒有可以改善的欄，得到最佳解 (20, 40)、Z* = 2800。最終表 slack 欄的目標列數字 −20、−10 就是兩條限制式的影子價格（取絕對值）。',
    run: async function (c) {
      await c.click($('#spNext'));
      await c.click($('#spNext'));
    },
    target: function () { return [$('#spTableau')]; }
  },
  {
    ch: 'H', brief: true,
    title: '分支界限法',
    text: '講義 W2 的例題：LP 鬆弛 Z = 4.67，先分 x ≤ 2 / x ≥ 3，再分 y ≤ 2 / y ≥ 3。<b>綠框</b>是最佳整數解 (2, 2)、Z* = 4；另外兩個 Z = 4 的節點不會更好，直接剪枝。',
    say: '整數規劃用分支界限法，這是 W2 例題的分枝樹，綠框是最佳整數解，灰色是剪掉的節點。',
    run: async function (c) { await c.pick($('#spBBEx'), 'w2bb'); },
    target: function () { return [$('#spBB')]; }
  },
  {
    ch: 'H', brief: true,
    title: '自我檢查',
    text: '用講義上有答案的題目逐一求解並比對最佳值：線性規劃、整數規劃、運輸、指派、網路、目標規劃、DEA <b>全部通過</b>，總共只要幾十毫秒。命令列也可以執行 node tests/check.js。',
    say: '自我檢查用講義有答案的題目逐一比對，全部通過，只要幾十毫秒。以上是我的報告，謝謝大家。',
    run: async function (c) { await c.click($('#spCheckBtn')); },
    target: function () { return [$('#spCheck')]; }
  },
  {
    ch: 'H', brief: true,
    title: '導覽結束',
    text: '以上就是系統的完整流程：<b>輸入資料 → 自動建立數學模型 → 求解 → 結果解讀與分析</b>。<br>可以按「上一步」回頭看，或用左上角的章節選單跳到任一部分重新示範。',
    say: '（謝謝，開放提問。）',
    run: async function (c) { if (!c.fast) { camOverview(); await c.wait(900); } },
    target: function () { return [$('nav')]; },
    overview: true
  }
];

// ---------- 播放控制 ----------

// 目前模式要停的步驟
function visibleSteps() {
  var v = [];
  STEPS.forEach(function (st, k) { if (Tour.brief ? st.brief : !st.briefOnly) v.push(k); });
  return v;
}
function chapterStart(k) { while (!STEPS[k].start) k--; return k; }
function tourNext() {
  Tour.note = '';
  var v = visibleSteps();
  for (var i = 0; i < v.length; i++) if (v[i] > Tour.i) { tourGo(v[i]); return; }
  endTour(true); // 播完了：清掉進度，下次從頭開始
}
function tourPrev() {
  Tour.note = '';
  var v = visibleSteps();
  for (var i = v.length - 1; i >= 0; i--) if (v[i] < Tour.i) { tourGo(v[i]); return; }
}

async function tourGo(k) {
  if (k < 0) return;
  if (k >= STEPS.length) { endTour(true); return; }
  clearTimeout(Tour.timer);
  if (Tour.i >= 0 && k !== Tour.i) Tour.note = ''; // 回到進度後一離開這一步，提示就拿掉
  // 確認畫面在這一步所在的頁面
  var pg = CHAPTER_PAGE[STEPS[k].ch];
  if (currentPage() !== pg && !(pg === 'solver' && document.getElementById('page-solver').style.display !== 'none')) showPage(pg);
  // 往後走且還在同一章：只要快速補做中間跳過的步驟；否則（上一步、跳章節、被打斷）從該章開頭重建畫面
  var cs = chapterStart(k);
  var from = !Tour.busy && k > Tour.i && Tour.i >= cs ? Tour.i + 1 : cs;
  if (from > k) from = k;
  var tok = ++Tour.token;
  Tour.busy = true;
  tourRender(k);
  try {
    for (var j = from; j < k; j++) {
      if (STEPS[j].briefOnly && !Tour.brief) continue; // 完整版不做報告版專用的步驟
      if (STEPS[j].run) await STEPS[j].run(makeCtx(true, tok));
    }
    Tour.i = k;
    highlight([]);
    if (STEPS[k].run) await STEPS[k].run(makeCtx(false, tok));
    await sleep(150);
    if (tok !== Tour.token) return;
    // 鏡頭對準這一步要介紹的區塊，並加上外框
    var els = STEPS[k].target ? STEPS[k].target() : [];
    highlight(els);
    var r = unionRect(els);
    Cam.key = null;
    if (STEPS[k].overview) camOverview();
    else if (r) camTo(padRect(r, 30, 24), { max: STEPS[k].zoom || 1.6, min: 0.45 });
  } catch (e) {
    if (e === CANCEL) return;
    Tour.busy = false;
    tourRender(k);
    throw e;
  }
  Tour.busy = false;
  tourRender(k);
  if (Tour.auto) scheduleNext();
}

function scheduleNext() {
  clearTimeout(Tour.timer);
  Tour.timer = setTimeout(function () {
    var v = visibleSteps();
    if (Tour.i >= v[v.length - 1]) { Tour.auto = false; tourRender(Tour.i); return; }
    tourNext();
  }, Tour.brief ? 6000 : 3500);
}

function tourRender(k) {
  var st = STEPS[k], v = visibleSteps();
  var chIdx = CHAPTERS.map(function (c) { return c.key; }).indexOf(st.ch);
  // 目前步驟在這個模式中的位置（完整版的步驟在報告版中可能不存在，就用前一個報告步驟）
  var pos = 0;
  v.forEach(function (x, i) { if (x <= k) pos = i; });
  $('#tourChap').value = String(chIdx);
  $('#tourCount').textContent = (pos + 1) + ' / ' + v.length;
  $('#tourBarIn').style.width = ((pos + 1) / v.length * 100) + '%';
  $('#tourTitle').textContent = st.title;
  $('#tourPrev').disabled = k <= v[0];
  $('#tourNext').textContent = k >= v[v.length - 1] ? '完成 ✓' : '下一步 ▶';
  $('#tourAuto').textContent = Tour.auto ? '⏸ 暫停' : '▶ 自動播放';
  $('#tourStatus').textContent = Tour.busy ? '操作示範中…' : (Tour.note || '');
  var say = $('#tourSay');
  say.style.display = Tour.say ? 'block' : 'none';
  // 講稿等動畫做完、設定值或結果出現之後才顯示（示範操作時不用念）
  say.innerHTML = Tour.busy ? '<span class="note">（示範操作中…）</span>' : (Tour.brief && st.say ? st.say : st.text);
}

// ---------- 進度儲存：按 ✕ 結束時記住停在哪一步，再按「功能導覽」就回到那裡 ----------
var TOUR_KEY = 'lpcalc.tourProgress';
function saveTourProgress() {
  try { localStorage.setItem(TOUR_KEY, JSON.stringify({ i: Tour.i, brief: Tour.brief, say: Tour.say })); } catch (e) { }
}
function loadTourProgress() {
  try { return JSON.parse(localStorage.getItem(TOUR_KEY) || 'null'); } catch (e) { return null; }
}
function clearTourProgress() {
  try { localStorage.removeItem(TOUR_KEY); } catch (e) { }
}

function startTour() {
  // 導覽會改動各頁面的資料：先各存一份，導覽結束後按「上一步」就能回到導覽前的狀態
  HISTORY_PAGES.forEach(function (p) { pushHistory(p); });
  // 讀回上次的進度（模式、講稿勾選、停在哪一步）
  var saved = loadTourProgress(), k = 0;
  if (saved) {
    Tour.brief = saved.brief !== false;
    Tour.say = !!saved.say;
    $('#tourMode').value = Tour.brief ? 'brief' : 'full';
    $('#tourSayChk').checked = Tour.say;
    if (saved.i > 0 && saved.i < STEPS.length && visibleSteps().indexOf(saved.i) >= 0) k = saved.i;
  }
  Tour.note = k > 0 ? '已回到上次的進度' : '';
  Tour.on = true;
  Tour.auto = false;
  Tour.i = -1;
  Tour.busy = false;
  document.getElementById('tourPanel').style.display = 'block';
  window.scrollTo(0, 0);
  if (document.activeElement) document.activeElement.blur();
  document.body.classList.add('touring', 'tour-cam');
  document.documentElement.classList.add('tour-cam');
  camOverview(false);
  tourGo(k);
}

// finished = true 代表整個導覽播完（按「完成 ✓」），否則（✕、Esc）把目前進度存起來
function endTour(finished) {
  if (!Tour.on) return;
  if (finished === true || Tour.i < 0) clearTourProgress();
  else saveTourProgress();
  Tour.note = '';
  Tour.on = false;
  Tour.token++;
  Tour.busy = false;
  Tour.auto = false;
  clearTimeout(Tour.timer);
  document.getElementById('tourPanel').style.display = 'none';
  // 鏡頭還原成一般網頁，並捲到剛才看的位置
  resetCamera();
  document.body.classList.remove('touring');
  document.getElementById('tourCursor').style.display = 'none';
  highlight([]);
  $$('.tour-typing, .tour-click').forEach(function (e) { e.classList.remove('tour-typing', 'tour-click'); });
}

// 鏡頭還原成一般可以捲動的網頁，並捲到剛才鏡頭看的位置
function resetCamera() {
  var viewTop = -Cam.ty / Cam.s;
  applyCam(1, 0, 0, false);
  STAGE.style.transform = '';
  Cam.key = null;
  Cam.last = null;
  document.body.classList.remove('tour-cam');
  document.documentElement.classList.remove('tour-cam');
  window.scrollTo(0, Math.max(0, viewTop));
}

function toggleAuto() {
  Tour.auto = !Tour.auto;
  tourRender(Math.max(Tour.i, 0));
  if (Tour.auto && !Tour.busy) {
    clearTimeout(Tour.timer);
    Tour.timer = setTimeout(tourNext, 600);
  } else if (!Tour.auto) {
    clearTimeout(Tour.timer);
  }
}

function initTour() {
  // 把整個網頁（header、main、footer）包進舞台，鏡頭縮放的就是這一層
  STAGE = document.createElement('div');
  STAGE.id = 'tourStage';
  ['header', 'main', 'footer'].forEach(function (tag) {
    var el = document.querySelector('body > ' + tag);
    if (el) STAGE.appendChild(el);
  });
  document.body.insertBefore(STAGE, document.body.firstChild);

  var p = document.createElement('div');
  p.id = 'tourPanel';
  p.style.display = 'none';
  p.innerHTML =
    '<div class="tour-head"><select id="tourMode" title="報告版只停在重點步驟"><option value="brief">報告版</option><option value="full">完整版</option></select>' +
    '<select id="tourChap"></select><span id="tourCount"></span>' +
    '<label class="tour-saychk" title="顯示這一步的講稿（給報告者看）"><input type="checkbox" id="tourSayChk"> 講稿</label>' +
    '<button class="tour-x" title="結束導覽並記住進度（Esc），再按「功能導覽」會回到這一步" onclick="endTour()">✕</button></div>' +
    '<div class="tour-bar"><div id="tourBarIn"></div></div>' +
    '<h3 id="tourTitle"></h3><div id="tourSay"></div>' +
    '<div class="tour-ctrl"><button id="tourPrev" onclick="tourPrev()">◀ 上一步</button>' +
    '<button id="tourAuto" onclick="toggleAuto()">▶ 自動播放</button>' +
    '<button id="tourNext" class="solve" onclick="tourNext()">下一步 ▶</button>' +
    '<span id="tourStatus"></span></div>';
  document.body.appendChild(p);

  var frame = document.createElement('div');
  frame.id = 'tourFrame';
  frame.style.display = 'none';
  STAGE.appendChild(frame);

  // 模擬的滑鼠游標
  var cur = document.createElement('div');
  cur.id = 'tourCursor';
  cur.style.display = 'none';
  cur.innerHTML = '<svg width="26" height="32" viewBox="0 0 26 32"><path d="M2 2 L2 26 L8 20 L12.5 30 L17 28 L12.5 18.5 L21 18.5 Z" fill="#1d1d1f" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>';
  STAGE.appendChild(cur);

  window.addEventListener('resize', function () {
    if (!Tour.on) return;
    placeFrame();
    if (Cam.last) camTo(Cam.last.rect, Cam.last.opt, false);
  });
  // 導覽時畫面由鏡頭控制，不讓頁面本身捲動
  window.addEventListener('scroll', function () { if (Tour.on && window.scrollY) window.scrollTo(0, 0); });

  // 導覽時頁面鎖定：滑鼠點不到頁面（CSS pointer-events），鍵盤也不能輸入到頁面上；
  // 只有下方的導覽面板可以操作，按 ✕ 結束導覽後才恢復
  document.addEventListener('keydown', function (e) {
    if (!Tour.on || !e.isTrusted) return;
    if (STAGE.contains(e.target) || e.target === document.body) {
      if (['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', ' ', 'Escape'].indexOf(e.key) >= 0) return; // 導覽快捷鍵照常（簡報筆的翻頁鍵也能用）
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  // 用 Tab 鍵跳進頁面的輸入框也會被移開（示範動畫自己 focus 的時候除外）
  STAGE.addEventListener('focusin', function (e) { if (Tour.on && !Tour.busy) e.target.blur(); });

  // 章節選單：選了就跳到該章第一個（目前模式中的）步驟
  var sel = document.getElementById('tourChap');
  sel.innerHTML = CHAPTERS.map(function (c, i) { return '<option value="' + i + '">' + c.text + '</option>'; }).join('');
  sel.addEventListener('change', function () {
    var key = CHAPTERS[Number(sel.value)].key, v = visibleSteps();
    for (var i = 0; i < v.length; i++) if (STEPS[v[i]].ch === key) { tourGo(v[i]); break; }
  });
  // 模式切換：停在目前畫面，之後的「下一步」依新模式前進
  var mode = document.getElementById('tourMode');
  mode.addEventListener('change', function () {
    Tour.brief = mode.value === 'brief';
    if (Tour.i >= 0) tourRender(Tour.i);
  });
  document.getElementById('tourSayChk').addEventListener('change', function (e) {
    Tour.say = e.target.checked;
    if (Tour.i >= 0) tourRender(Tour.i);
  });

  // 鍵盤：→ 下一步、← 上一步、Esc 結束（游標在輸入框裡時不作用）
  document.addEventListener('keydown', function (e) {
    if (!Tour.on) return;
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); tourNext(); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); tourPrev(); }
    else if (e.key === 'Escape') endTour();
  });
}
