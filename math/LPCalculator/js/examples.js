// examples.js
// 線性規劃計算器的範例庫：講義 W2、W3（線性規劃與敏感度）、W5、W6（整數規劃）、W7（0-1 整數規劃練習）的題目
// 格式和 main.js 的模型相同；vars 可以自訂 name（例如 y1、x_1A）

// 產生全為 0 的係數陣列
function zeros(n) {
  var a = [];
  for (var i = 0; i < n; i++) a.push(0);
  return a;
}

var EXAMPLES = {};

// ---------- 線性規劃 ----------
EXAMPLES.product = {
  title: '課本範例：產品A、B（線性規劃）',
  desc: 'max Z = 20x₁ + 15x₂，機器工時 2x₁ + x₂ ≤ 20，人工工時 x₁ + 3x₂ ≤ 35。',
  type: 'max',
  vars: [
    { name: 'x1', label: '產品A', c: 20, nonneg: true, kind: 'cont' },
    { name: 'x2', label: '產品B', c: 15, nonneg: true, kind: 'cont' }
  ],
  cons: [
    { name: '機器工時', a: [2, 1], op: '<=', rhs: 20 },
    { name: '人工工時', a: [1, 3], op: '<=', rhs: 35 }
  ]
};

// 由 { 名稱: 係數 } 建立係數陣列（變數順序依 names）
function coefs(names, obj) {
  return names.map(function (n) { return obj[n] || 0; });
}

// ---------- W2 咖啡店生產規劃（W3 敏感度分析也用這一題） ----------
EXAMPLES.coffee = {
  title: 'W2／W3 咖啡店生產規劃（敏感度分析）',
  desc: '美式咖啡 x₁ 每杯利潤 40、拿鐵 x₂ 每杯利潤 50；咖啡豆 x₁ + 2x₂ ≤ 100、勞工 2x₁ + x₂ ≤ 80。講義答案 (20, 40)、Z* = 2800；結果下方可以做 What-if（例如勞工 80 → 90）。',
  type: 'max',
  vars: [
    { name: 'x1', label: '美式咖啡', c: 40, nonneg: true, kind: 'cont' },
    { name: 'x2', label: '拿鐵', c: 50, nonneg: true, kind: 'cont' }
  ],
  cons: [
    { name: '咖啡豆', a: [1, 2], op: '<=', rhs: 100 },
    { name: '勞工', a: [2, 1], op: '<=', rhs: 80 }
  ]
};

// ---------- W2 極小化問題 ----------
EXAMPLES.w2min = {
  title: 'W2 極小化問題（無界可行域）',
  desc: '可行域往右上方無界：min Z = x₁ + 2x₂ 有最佳解；同一組限制式若改成 max 就會是無界解（Unbounded），可以切換問題類型試試看。',
  type: 'min',
  vars: [
    { name: 'x1', label: '', c: 1, nonneg: true, kind: 'cont' },
    { name: 'x2', label: '', c: 2, nonneg: true, kind: 'cont' }
  ],
  cons: [
    { name: 'C1', a: [1, 1], op: '>=', rhs: 10 },
    { name: 'C2', a: [-1, 2], op: '>=', rhs: -2 },
    { name: 'C3', a: [1, -1], op: '>=', rhs: -2 },
    { name: 'C4', a: [2, 1], op: '>=', rhs: 15 }
  ]
};

// ---------- W3 Quik-Screen 運動衫 ----------
EXAMPLES.quik = {
  title: 'W3 Quik-Screen 運動衫生產（混合生產）',
  desc: '決定四種運動衫各生產幾箱使利潤最大：72 小時處理時間、卡車 1,200 個標準箱（長袖衫一箱佔 3 個標準箱）、預算 $25,000、長袖衫與 T 恤各 500 打存貨。',
  type: 'max',
  vars: [
    { name: 'x1', label: '長袖衫（胸前）', c: 90, nonneg: true, kind: 'cont' },
    { name: 'x2', label: '長袖衫（前後）', c: 125, nonneg: true, kind: 'cont' },
    { name: 'x3', label: 'T恤（胸前）', c: 45, nonneg: true, kind: 'cont' },
    { name: 'x4', label: 'T恤（前後）', c: 65, nonneg: true, kind: 'cont' }
  ],
  cons: [
    { name: '處理時間（小時）', a: [0.10, 0.25, 0.08, 0.21], op: '<=', rhs: 72 },
    { name: '卡車容量（標準箱）', a: [3, 3, 1, 1], op: '<=', rhs: 1200 },
    { name: '預算', a: [36, 48, 25, 35], op: '<=', rhs: 25000 },
    { name: '長袖衫存貨（打）', a: [1, 1, 0, 0], op: '<=', rhs: 500 },
    { name: 'T恤存貨（打）', a: [0, 0, 1, 1], op: '<=', rhs: 500 }
  ]
};

// ---------- W3 Kathleen Allen 投資 ----------
EXAMPLES.kathleen = {
  title: 'W3 Kathleen Allen 投資組合（含負的影子價格）',
  desc: '$70,000 分散投資在市政公債、定期存款、國庫債券、成長股票基金。注意「安全性比例」的影子價格是負的：要求越嚴格，報酬越低。',
  type: 'max',
  vars: [
    { name: 'x1', label: '市政公債', c: 0.085, nonneg: true, kind: 'cont' },
    { name: 'x2', label: '定期存款', c: 0.05, nonneg: true, kind: 'cont' },
    { name: 'x3', label: '國庫債券', c: 0.065, nonneg: true, kind: 'cont' },
    { name: 'x4', label: '成長股票基金', c: 0.13, nonneg: true, kind: 'cont' }
  ],
  cons: [
    { name: '市政公債 ≤ 20%', a: [1, 0, 0, 0], op: '<=', rhs: 14000 },
    { name: '定存 ≤ 其他三種總和', a: [-1, 1, -1, -1], op: '<=', rhs: 0 },
    { name: '定存＋國庫券 ≥ 30%', a: [0, 1, 1, 0], op: '>=', rhs: 21000 },
    { name: '安全性比例 1.2 倍', a: [-1.2, 1, 1, -1.2], op: '>=', rhs: 0 },
    { name: '資金總額', a: [1, 1, 1, 1], op: '=', rhs: 70000 }
  ]
};

// ---------- W3 機油混合 ----------
EXAMPLES.oil = (function () {
  var grades = [['S', '超級', 23], ['P', '特級', 20], ['E', '高級', 18]];
  var cost = [12, 10, 14];
  var vars = [];
  grades.forEach(function (g) {
    for (var k = 1; k <= 3; k++) vars.push({ name: 'x_' + k + g[0], label: g[1] + '用成分' + k, c: g[2] - cost[k - 1], nonneg: true, kind: 'cont' });
  });
  var names = vars.map(function (v) { return v.name; });
  function row(o) { return coefs(names, o); }
  return {
    title: 'W3 機油混合問題（比例限制線性化）',
    desc: 'x_ij = 成分 i 用在等級 j（S 超級、P 特級、E 高級）的桶數；目標係數 = 售價 − 成分成本。「成分1 至少 50%」寫成 x_1S ≥ 0.5(x_1S + x_2S + x_3S)，再移項成線性限制式。',
    type: 'max',
    vars: vars,
    cons: [
      { name: '成分1 供給', a: row({ x_1S: 1, x_1P: 1, x_1E: 1 }), op: '<=', rhs: 4500 },
      { name: '成分2 供給', a: row({ x_2S: 1, x_2P: 1, x_2E: 1 }), op: '<=', rhs: 2700 },
      { name: '成分3 供給', a: row({ x_3S: 1, x_3P: 1, x_3E: 1 }), op: '<=', rhs: 3500 },
      { name: '超級：成分1 ≥ 50%', a: row({ x_1S: 0.5, x_2S: -0.5, x_3S: -0.5 }), op: '>=', rhs: 0 },
      { name: '超級：成分2 ≤ 30%', a: row({ x_1S: -0.3, x_2S: 0.7, x_3S: -0.3 }), op: '<=', rhs: 0 },
      { name: '特級：成分1 ≥ 40%', a: row({ x_1P: 0.6, x_2P: -0.4, x_3P: -0.4 }), op: '>=', rhs: 0 },
      { name: '特級：成分3 ≤ 25%', a: row({ x_1P: -0.25, x_2P: -0.25, x_3P: 0.75 }), op: '<=', rhs: 0 },
      { name: '高級：成分1 ≥ 60%', a: row({ x_1E: 0.4, x_2E: -0.6, x_3E: -0.6 }), op: '>=', rhs: 0 },
      { name: '高級：成分2 ≥ 10%', a: row({ x_1E: -0.1, x_2E: 0.9, x_3E: -0.1 }), op: '>=', rhs: 0 },
      { name: '超級產量 ≥ 3000', a: row({ x_1S: 1, x_2S: 1, x_3S: 1 }), op: '>=', rhs: 3000 },
      { name: '特級產量 ≥ 3000', a: row({ x_1P: 1, x_2P: 1, x_3P: 1 }), op: '>=', rhs: 3000 },
      { name: '高級產量 ≥ 3000', a: row({ x_1E: 1, x_2E: 1, x_3E: 1 }), op: '>=', rhs: 3000 }
    ]
  };
})();

// ---------- W3 PM 電腦多期生產 ----------
EXAMPLES.pm = (function () {
  var demand = [105, 170, 230, 180, 150, 250];
  var vars = [], w;
  for (w = 1; w <= 6; w++) vars.push({ name: 'r' + w, label: '第' + w + '週正常產量', c: 190, nonneg: true, kind: 'cont' });
  for (w = 1; w <= 6; w++) vars.push({ name: 'o' + w, label: '第' + w + '週加班產量', c: 260, nonneg: true, kind: 'cont' });
  for (w = 1; w <= 5; w++) vars.push({ name: 'i' + w, label: '第' + w + '週期末存貨', c: 10, nonneg: true, kind: 'cont' });
  var names = vars.map(function (v) { return v.name; });
  var cons = [];
  for (w = 1; w <= 6; w++) {
    var o = {};
    o['r' + w] = 1; o['o' + w] = 1;
    if (w > 1) o['i' + (w - 1)] = 1;
    if (w < 6) o['i' + w] = -1;
    cons.push({ name: '第' + w + '週存貨平衡', a: coefs(names, o), op: '=', rhs: demand[w - 1] });
  }
  for (w = 1; w <= 6; w++) { var p = {}; p['r' + w] = 1; cons.push({ name: '第' + w + '週正常產能', a: coefs(names, p), op: '<=', rhs: 160 }); }
  for (w = 1; w <= 6; w++) { var q = {}; q['o' + w] = 1; cons.push({ name: '第' + w + '週加班產能', a: coefs(names, q), op: '<=', rhs: 50 }); }
  return {
    title: 'W3 PM 電腦多期生產計畫（存貨平衡）',
    desc: '6 週需求 105、170、230、180、150、250 台；正常產能每週 160 台（$190/台），加班每週 50 台（$260/台），存貨每台每週 $10。存貨平衡：上週存貨 + 本週生產 − 本週存貨 = 本週需求。',
    type: 'min',
    vars: vars,
    cons: cons
  };
})();

// ---------- W2 分枝界限法例題 ----------
EXAMPLES.w2bb = {
  title: 'W2 分枝界限法例題（整數規劃）',
  desc: '講義 W2 p.83–92：LP 鬆弛解 (7/3, 7/3)、Z = 4.667；加上整數限制後最佳值 Z* = 4，(1, 3)、(2, 2)、(3, 1) 都是最佳整數解。分枝過程可以到「求解器介紹」頁面看分枝樹。',
  type: 'max',
  vars: [
    { name: 'x', label: '', c: 1, nonneg: true, kind: 'int' },
    { name: 'y', label: '', c: 1, nonneg: true, kind: 'int' }
  ],
  cons: [
    { name: '限制1', a: [2, 1], op: '<=', rhs: 7 },
    { name: '限制2', a: [1, 2], op: '<=', rhs: 7 }
  ]
};

// ---------- W5 Mazy's 百貨公司員工排班 ----------
EXAMPLES.mazy = {
  title: 'W5 Mazy\'s 百貨公司員工排班（整數規劃）',
  desc: '一天分成 6 個 4 小時時段，員工從某一時段開始連續工作 8 小時（兩個時段）。x_i = 從第 i 時段開始上班的人數，求最少員工數。',
  type: 'min',
  vars: ['00–04', '04–08', '08–12', '12–16', '16–20', '20–24'].map(function (t, i) {
    return { name: 'x' + (i + 1), label: t + ' 上班', c: 1, nonneg: true, kind: 'int' };
  }),
  cons: [
    { name: '00:00–04:00 需 90 人', a: [1, 0, 0, 0, 0, 1], op: '>=', rhs: 90 },
    { name: '04:00–08:00 需 215 人', a: [1, 1, 0, 0, 0, 0], op: '>=', rhs: 215 },
    { name: '08:00–12:00 需 250 人', a: [0, 1, 1, 0, 0, 0], op: '>=', rhs: 250 },
    { name: '12:00–16:00 需 65 人', a: [0, 0, 1, 1, 0, 0], op: '>=', rhs: 65 },
    { name: '16:00–20:00 需 300 人', a: [0, 0, 0, 1, 1, 0], op: '>=', rhs: 300 },
    { name: '20:00–24:00 需 125 人', a: [0, 0, 0, 0, 1, 1], op: '>=', rhs: 125 }
  ]
};

// ---------- W5 Biggs 行銷問題 ----------
EXAMPLES.biggs = {
  title: 'W5 Biggs 百貨公司廣告規劃（整數規劃）',
  desc: '電視、廣播、報紙廣告各買幾次，使接觸的潛在顧客最多。講義整數解 (2, 9, 4)、Z* = 184,000。LP 鬆弛解 (1.818, 10, 3.182) 代入目標函數是 185,000（講義寫 185,364，應為筆誤）。',
  type: 'max',
  vars: [
    { name: 'x1', label: '電視廣告', c: 20000, nonneg: true, kind: 'int' },
    { name: 'x2', label: '廣播廣告', c: 12000, nonneg: true, kind: 'int' },
    { name: 'x3', label: '報紙廣告', c: 9000, nonneg: true, kind: 'int' }
  ],
  cons: [
    { name: '廣告預算', a: [15000, 6000, 4000], op: '<=', rhs: 100000 },
    { name: '電視至多 4 次', a: [1, 0, 0], op: '<=', rhs: 4 },
    { name: '廣播至多 10 次', a: [0, 1, 0], op: '<=', rhs: 10 },
    { name: '報紙至多 7 次', a: [0, 0, 1], op: '<=', rhs: 7 },
    { name: '至多製作 15 則', a: [1, 1, 1], op: '<=', rhs: 15 }
  ]
};

// ---------- W6 0-1 整數規劃：社區休閒設施 ----------
EXAMPLES.facility = {
  title: 'W6 社區休閒設施規劃（0-1 整數規劃）',
  desc: '預算 $120,000、土地 12 英畝，游泳池與網球中心不得同時興建（互斥限制式），求每日總使用人次最大。講義答案：興建游泳池與運動場，Z* = 700。',
  type: 'max',
  vars: [
    { name: 'x1', label: '游泳池', c: 300, nonneg: true, kind: 'bin' },
    { name: 'x2', label: '網球中心', c: 90, nonneg: true, kind: 'bin' },
    { name: 'x3', label: '運動場', c: 400, nonneg: true, kind: 'bin' },
    { name: 'x4', label: '體育館', c: 150, nonneg: true, kind: 'bin' }
  ],
  cons: [
    { name: '預算', a: [35000, 10000, 25000, 90000], op: '<=', rhs: 120000 },
    { name: '土地', a: [4, 2, 7, 3], op: '<=', rhs: 12 },
    { name: '互斥（游泳池、網球中心）', a: [1, 1, 0, 0], op: '<=', rhs: 1 }
  ]
};

// ---------- W6 混合整數規劃：Nancy 投資 ----------
EXAMPLES.nancy = {
  title: 'W6 Nancy 投資問題（混合整數規劃）',
  desc: '公寓、債券只能整間 / 整張購買（整數），土地可以買部分英畝（連續），預算 $250,000，求一年後報酬最大。',
  type: 'max',
  vars: [
    { name: 'x1', label: '公寓（間）', c: 9000, nonneg: true, kind: 'int' },
    { name: 'x2', label: '土地（英畝）', c: 1500, nonneg: true, kind: 'cont' },
    { name: 'x3', label: '債券（張）', c: 1000, nonneg: true, kind: 'int' }
  ],
  cons: [
    { name: '預算', a: [50000, 12000, 8000], op: '<=', rhs: 250000 },
    { name: '公寓上限', a: [1, 0, 0], op: '<=', rhs: 4 },
    { name: '土地上限', a: [0, 1, 0], op: '<=', rhs: 15 },
    { name: '債券上限', a: [0, 0, 1], op: '<=', rhs: 20 }
  ]
};

// ---------- W6 固定費用與設施區位：One Potato ----------
EXAMPLES.potato = (function () {
  var fixed = [405, 390, 450, 368, 520, 465];          // 固定成本（千元）
  var harvest = [11.2, 10.5, 12.8, 9.3, 10.8, 9.6];  // 收成量（千噸）
  var plants = ['A', 'B', 'C'];
  var plantName = ['Atlanta', 'Baton Rouge', 'Chicago'];
  var cap = [12, 10, 14];
  var cost = [
    [18, 15, 12], [13, 10, 17], [16, 14, 18],
    [19, 15, 16], [17, 19, 12], [14, 16, 12]
  ];
  var vars = [];
  for (var i = 0; i < 6; i++) {
    vars.push({ name: 'y' + (i + 1), label: '購買農場' + (i + 1), c: fixed[i], nonneg: true, kind: 'bin' });
  }
  for (var i2 = 0; i2 < 6; i2++) {
    for (var j = 0; j < 3; j++) {
      vars.push({ name: 'x_' + (i2 + 1) + plants[j], label: '農場' + (i2 + 1) + '→' + plantName[j], c: cost[i2][j], nonneg: true, kind: 'cont' });
    }
  }
  var n = vars.length; // 24 個變數
  var cons = [];
  // 農場供應限制（Linking Constraint）：x_iA + x_iB + x_iC − 收成量 × y_i ≤ 0
  for (var f = 0; f < 6; f++) {
    var a = zeros(n);
    a[f] = -harvest[f];
    for (var j2 = 0; j2 < 3; j2++) a[6 + f * 3 + j2] = 1;
    cons.push({ name: '農場' + (f + 1) + '收成（Linking）', a: a, op: '<=', rhs: 0 });
  }
  // 加工廠產能需求
  for (var p = 0; p < 3; p++) {
    var b = zeros(n);
    for (var f2 = 0; f2 < 6; f2++) b[6 + f2 * 3 + p] = 1;
    cons.push({ name: plantName[p] + '產能', a: b, op: '=', rhs: cap[p] });
  }
  return {
    title: 'W6 One Potato 固定費用與設施區位（混合整數規劃）',
    desc: 'y_i（0-1）表示是否購買農場 i，x_ij（連續）為農場 i 運至加工廠 j 的數量（千噸）。目標 = 運輸成本 + 固定成本（單位：千元）。Linking Constraint：x_iA + x_iB + x_iC ≤ 收成量 × y_i。',
    type: 'min',
    vars: vars,
    cons: cons
  };
})();

// ---------- W6 區域涵蓋問題：APS ----------
EXAMPLES.aps = (function () {
  var cities = ['Atlanta', 'Boston', 'Charlotte', 'Cincinnati', 'Detroit', 'Indianapolis',
    'Milwaukee', 'Nashville', 'New York', 'Pittsburgh', 'Richmond', 'St. Louis'];
  // 300 哩內可涵蓋的城市（講義的涵蓋關係表）
  var cover = [
    [1, 3, 8], [2, 9], [1, 3, 11], [4, 5, 8, 10], [4, 5, 6, 7, 10], [4, 5, 6, 7, 8, 12],
    [5, 6, 7], [1, 4, 6, 8, 12], [2, 9, 11], [4, 5, 10, 11], [3, 9, 10, 11], [6, 8, 12]
  ];
  var vars = cities.map(function (c, i) {
    return { name: 'x' + (i + 1), label: c, c: 1, nonneg: true, kind: 'bin' };
  });
  var cons = cities.map(function (c, i) {
    var a = zeros(12);
    cover[i].forEach(function (k) { a[k - 1] = 1; });
    return { name: (i + 1) + '.' + c + ' 被涵蓋', a: a, op: '>=', rhs: 1 };
  });
  return {
    title: 'W6 APS 區域涵蓋問題（Set Covering）',
    desc: '12 個候選城市，每個配送中心可服務 300 英里內的城市。每個城市至少要被一個配送中心涵蓋，求最少配送中心數。講義答案：4 座。',
    type: 'min',
    vars: vars,
    cons: cons
  };
})();

// ---------- W7 Brenda 選課 ----------
EXAMPLES.brenda = {
  title: 'W7 Brenda 的選課規劃（0-1 整數規劃）',
  desc: '平均成績至少 2 分：Σ(成績 − 2)x_i ≥ 0；至少 12 學分：3Σx_i ≥ 12；會計、公財、數量方法、C語言至多選 2 門；管理學I、會計、C語言、英國文學至少選 3 門。求每週總時間最少。',
  type: 'min',
  vars: [
    { name: 'x1', label: '管理學I', c: 5, nonneg: true, kind: 'bin' },
    { name: 'x2', label: '會計學原理', c: 10, nonneg: true, kind: 'bin' },
    { name: 'x3', label: '公共財政學', c: 8, nonneg: true, kind: 'bin' },
    { name: 'x4', label: '數量方法', c: 12, nonneg: true, kind: 'bin' },
    { name: 'x5', label: '行銷管理', c: 7, nonneg: true, kind: 'bin' },
    { name: 'x6', label: 'C語言', c: 10, nonneg: true, kind: 'bin' },
    { name: 'x7', label: '英國文學', c: 8, nonneg: true, kind: 'bin' }
  ],
  cons: [
    // 成績 B=3, C=2, C=2, D=1, C=2, D=1, B=3，減去 2 後的係數
    { name: '平均成績 ≥ 2', a: [1, 0, 0, -1, 0, -1, 1], op: '>=', rhs: 0 },
    { name: '至少 12 學分', a: [3, 3, 3, 3, 3, 3, 3], op: '>=', rhs: 12 },
    { name: '數學電腦課至多 2 門', a: [0, 1, 1, 1, 0, 1, 0], op: '<=', rhs: 2 },
    { name: '系上要求至少 3 門', a: [1, 1, 0, 0, 0, 1, 1], op: '>=', rhs: 3 }
  ]
};

// ---------- W7 Globox 資產出售 ----------
EXAMPLES.globox = (function () {
  var ret = [[14, 18, 23], [9, 11, 15], [18, 23, 27], [16, 21, 25], [12, 16, 22], [21, 23, 28]];
  var need = [20, 25, 35];
  var vars = [];
  for (var i = 0; i < 6; i++) {
    for (var t = 0; t < 3; t++) {
      vars.push({ name: 'x' + (i + 1) + (t + 1), label: '公司' + (i + 1) + '第' + (t + 1) + '年', c: ret[i][t], nonneg: true, kind: 'bin' });
    }
  }
  var cons = [];
  // 每年至少出售的資產價值
  for (var t2 = 0; t2 < 3; t2++) {
    var a = zeros(18);
    for (var i2 = 0; i2 < 6; i2++) a[i2 * 3 + t2] = ret[i2][t2];
    cons.push({ name: '第' + (t2 + 1) + '年至少 ' + need[t2], a: a, op: '>=', rhs: need[t2] });
  }
  // 每家公司最多賣一次
  for (var i3 = 0; i3 < 6; i3++) {
    var b = zeros(18);
    for (var t3 = 0; t3 < 3; t3++) b[i3 * 3 + t3] = 1;
    cons.push({ name: '公司' + (i3 + 1) + '至多出售一次', a: b, op: '<=', rhs: 1 });
  }
  return {
    title: 'W7 Globox 投資公司資產出售（0-1 整數規劃）',
    desc: 'x_it = 1 表示公司 i 於第 t 年出售。每家公司至多出售一次，第 1、2、3 年分別至少出售 20、25、35 百萬元。思考題可用下方「0-1 邏輯限制式小幫手」加入（例如：公司6必須於第3年出售 → x63 = 1）。',
    type: 'max',
    vars: vars,
    cons: cons
  };
})();

// ---------- W7 Kreeger 連鎖店 ----------
EXAMPLES.kreeger = {
  title: 'W7 Kreeger 連鎖店保留決策（0-1 集合包裝）',
  desc: '10 家商店各有年利潤（千元）；講義圖中被同一封閉曲線圈住的商店彼此競爭，每一區至多保留一家，求總利潤最大。（衝突區域依講義圖形判讀）',
  type: 'max',
  vars: [127, 83, 165, 96, 112, 88, 135, 141, 117, 94].map(function (p, i) {
    return { name: 'x' + (i + 1), label: '商店' + (i + 1), c: p, nonneg: true, kind: 'bin' };
  }),
  cons: [[1, 3], [1, 2, 4], [4, 5, 6], [6, 7, 8], [6, 9], [9, 10], [8, 10]].map(function (g, k) {
    var a = zeros(10);
    g.forEach(function (s) { a[s - 1] = 1; });
    return { name: '區域' + String.fromCharCode(65 + k) + ' 至多一家', a: a, op: '<=', rhs: 1 };
  })
};

// 下拉選單的分組
var EXAMPLE_GROUPS = [
  { label: '線性規劃（W2、W3）', keys: ['product', 'coffee', 'w2min', 'quik', 'kathleen', 'oil', 'pm'] },
  { label: '整數規劃（W2、W5）', keys: ['w2bb', 'mazy', 'biggs'] },
  { label: 'W6 整數規劃', keys: ['facility', 'nancy', 'potato', 'aps'] },
  { label: 'W7 0-1 整數規劃練習', keys: ['brenda', 'globox', 'kreeger'] }
];

// 講義上有明確答案的題目（tests/check.js 與「求解器介紹」頁的自我檢查會比對）
var EXPECTED_Z = {
  product: 250,
  coffee: 2800,
  kathleen: 6618.1818,
  pm: 216300,
  w2bb: 4,
  biggs: 184000,
  facility: 700,
  aps: 4
};
