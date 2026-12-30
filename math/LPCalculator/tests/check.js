// tests/check.js
// 求解器自我檢查：用講義範例的答案驗證自製求解器（不需瀏覽器）
// 執行方式：node tests/check.js
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var root = path.join(__dirname, '..');
var ctx = { console: console, performance: { now: function () { return Date.now(); } }, Math: Math, JSON: JSON };
ctx.window = ctx;
vm.createContext(ctx);
['lib/simplex.js', 'js/lp.js', 'js/examples.js', 'js/transport.js', 'js/network.js', 'js/goal.js', 'js/dea.js', 'js/linalg.js']
  .forEach(function (f) {
    var p = path.join(root, f);
    if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
  });

var pass = 0, fail = 0;
function near(a, b, tol) { return Math.abs(a - b) <= (tol || 1e-4) * Math.max(1, Math.abs(b)); }
function check(name, ok, info) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (info ? '  → ' + info : '')); }
}
function run(code) { return vm.runInContext(code, ctx); }

// ---------- 線性規劃範例庫 ----------
console.log('線性規劃 / 整數規劃範例');
var EX = run('EXAMPLES');
var expectZ = run('typeof EXPECTED_Z !== "undefined" ? EXPECTED_Z : {}');
Object.keys(EX).forEach(function (k) {
  var r = run('solveLP(EXAMPLES["' + k + '"])');
  if (expectZ[k] !== undefined) check(EX[k].title + '：Z* = ' + expectZ[k], r.status === 'optimal' && near(r.z, expectZ[k]), r.status + ' ' + r.z);
  else check(EX[k].title + '：可求解', r.status === 'optimal', r.status);
});

// 咖啡店：講義 W3 敏感度分析
var cf = run('EXAMPLES.coffee ? solveLP(EXAMPLES.coffee) : null');
if (cf) {
  check('咖啡店影子價格 = (20, 10)', near(cf.shadow[0], 20) && near(cf.shadow[1], 10), cf.shadow);
  check('咖啡店目標係數範圍 x1 ∈ [25, 100]、x2 ∈ [20, 80]',
    near(cf.sens.objRange[0][0], 25) && near(cf.sens.objRange[0][1], 100) && near(cf.sens.objRange[1][0], 20) && near(cf.sens.objRange[1][1], 80), JSON.stringify(cf.sens.objRange));
  check('咖啡店右側值範圍 咖啡豆 [40, 160]、勞工 [50, 200]',
    near(cf.sens.rhsRange[0][0], 40) && near(cf.sens.rhsRange[0][1], 160) && near(cf.sens.rhsRange[1][0], 50) && near(cf.sens.rhsRange[1][1], 200), JSON.stringify(cf.sens.rhsRange));
  var w90 = run('whatIfSolve(EXAMPLES.coffee, { kind: "rhs", idx: 1, value: 90 })');
  check('勞工 80 → 90：Z = 2,900（講義示意值 3,000）', near(w90.after.z, 2900), w90.after.z);
  var w120 = run('whatIfSolve(EXAMPLES.coffee, { kind: "rhs", idx: 0, value: 120 })');
  check('咖啡豆 100 → 120：Z = 3,200（講義示意值 3,000）', near(w120.after.z, 3200), w120.after.z);
}
var kt = run('EXAMPLES.kathleen ? solveLP(EXAMPLES.kathleen) : null');
if (kt) check('Kathleen 安全性比例影子價格 = −0.0295', near(kt.shadow[3], -0.0295, 1e-2), kt.shadow);

// ---------- 運輸 / 指派 ----------
console.log('運輸與指派問題');
var TPX = run('typeof TP_EXAMPLES !== "undefined" ? TP_EXAMPLES : {}');
Object.keys(TPX).forEach(function (k) {
  var r = run('solveLP(buildTransportModel(TP_EXAMPLES["' + k + '"].data))');
  var e = TPX[k].expect;
  if (e !== undefined) check(TPX[k].title + '：Z* = ' + e, r.status === 'optimal' && near(r.z, e), r.status + ' ' + r.z);
});
var tpd = run('solveLP(buildTransportModel(TP_DEFAULT))');
check('運輸範本預設資料：Z* = 10,900', near(tpd.z, 10900), tpd.z);

// ---------- 網路模型 ----------
console.log('網路模型');
function net(kind) {
  return run('(function(){ var d = JSON.parse(JSON.stringify(NET_EXAMPLES.' + kind + ')); d.kind = "' + kind + '"; var b = buildNetModel(d); return solveLP(b.model); })()');
}
check('Walsh 轉運：Z* = 10,043', near(net('trans').z, 10043), net('trans').z);
check('最短路徑：38 公里', near(net('sp').z, 38), net('sp').z);
var mf = net('mf');
check('最大流量：10 噸（講義 p.53 寫 11）', near(mf.x[mf.x.length - 1], 10), mf.x[mf.x.length - 1]);

// ---------- 分支界限法（講義 W2 例題） ----------
console.log('分支界限法');
var bb = run('Simplex.solveMIP({ type: "max", c: [1, 1], A: [[2, 1], [1, 2]], ops: ["<=", "<="], b: [7, 7] }, [true, true])');
check('W2 例題：LP 鬆弛 Z = 14/3、整數最佳 Z* = 4', near(bb.log[0].z, 14 / 3) && near(bb.z, 4), bb.z);

// ---------- 目標規劃 ----------
if (run('typeof GP_EXAMPLES') !== 'undefined') {
  console.log('目標規劃');
  var bc = run('solveGoal(GP_EXAMPLES.beaver.data)');
  check('Beaver Creek：x1 = 15、x2 = 20', bc.status === 'optimal' && near(bc.x[0], 15) && near(bc.x[1], 20), JSON.stringify(bc.x));
  Object.keys(run('GP_EXAMPLES')).forEach(function (k) {
    var r = run('solveGoal(GP_EXAMPLES["' + k + '"].data)');
    check(run('GP_EXAMPLES["' + k + '"].title') + '：可求解', r.status === 'optimal', r.status);
  });
}

// ---------- DEA ----------
if (run('typeof DEA_EXAMPLES') !== 'undefined') {
  console.log('DEA');
  var de = run('solveDEA(DEA_EXAMPLES.school.data)');
  check('學校 DEA：Alton、Beeks、Carey 效率 = 1', [0, 1, 2].every(function (i) { return near(de.units[i].eff, 1); }), de.units.map(function (u) { return u.eff; }));
  check('學校 DEA：Delancey 效率 = 0.8187', near(de.units[3].eff, 0.8187, 1e-3), de.units[3].eff);
}

// ---------- 線性代數 ----------
if (run('typeof laRun') !== 'undefined') {
  console.log('線性代數');
  var inv = run('laRun("inverse", laParse("1 2 3\\n2 5 6\\n3 4 8"), null).inverse.map(function (r) { return r.map(function (f) { return f.toString(); }); })');
  check('2-4 反矩陣 = [[-16,4,3],[-2,1,0],[7,-2,-1]]', JSON.stringify(inv) === JSON.stringify([['-16', '4', '3'], ['-2', '1', '0'], ['7', '-2', '-1']]), JSON.stringify(inv));
  var sol = run('laRun("solve", laParse("1 1 -1\\n2 3 1\\n1 -1 2"), laParse("2\\n8\\n3")).kind');
  check('1-4 高斯消去：唯一解', sol === 'unique', sol);
  var mk = run('laRun("power", laParse("0.8 0.1 0.15\\n0.15 0.75 0.2\\n0.05 0.15 0.65"), laParse("500000\\n300000\\n200000"), 1).states[1].map(function (f) { return f.toNumber(); })');
  check('1-2 馬可夫：一年後 (460000, 340000, 200000)', near(mk[0], 460000) && near(mk[1], 340000) && near(mk[2], 200000), mk);
  var sp = run('laRun("span", laParse("1 1 1\\n2 -1 -2\\n1 1 -1\\n1 8 5"), laParse("0\\n-1\\n5\\n3")).inSpan');
  check('1-6 Span 講義例題：v 不在 Span(S)（講義寫在）', sp === false, sp);
}

console.log('\n通過 ' + pass + ' 項，失敗 ' + fail + ' 項');
process.exit(fail ? 1 : 0);
