// graph.js
// 兩個變數時畫出：限制式、可行區域、最佳解、等利潤線（等成本線）

var COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#c98500', '#d55181', '#008300', '#6250d6', '#e34948'];

function drawGraph(canvas, model, r) {
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  // 用 2 倍解析度繪製，功能導覽放大畫面時圖才不會模糊
  canvas.width = W * 2;
  canvas.height = H * 2;
  canvas.style.width = W + 'px';
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  var pad = 45;
  ctx.clearRect(0, 0, W, H);

  // 1. 決定座標範圍：用各限制式的截距和最佳解
  var maxX = r.x[0], maxY = r.x[1];
  model.cons.forEach(function (c) {
    if (c.a[0] !== 0 && c.rhs / c.a[0] > 0) maxX = Math.max(maxX, c.rhs / c.a[0]);
    if (c.a[1] !== 0 && c.rhs / c.a[1] > 0) maxY = Math.max(maxY, c.rhs / c.a[1]);
  });
  // 放大一點並取整數，讓刻度比較好看
  maxX = niceMax(maxX * 1.2);
  maxY = niceMax(maxY * 1.2);
  function niceMax(v) {
    if (!(v > 0)) return 10;
    if (v <= 10) return Math.ceil(v / 5) * 5;
    return Math.ceil(v / 10) * 10;
  }

  function px(x) { return pad + x / maxX * (W - pad * 2); }
  function py(y) { return H - pad - y / maxY * (H - pad * 2); }

  // 2. 找可行區域的端點：所有直線兩兩求交點，留下滿足所有限制的點
  //    直線包含限制式、兩個座標軸，以及畫面邊界（讓無界的區域也能畫出來）
  var lines = model.cons.map(function (c) { return [c.a[0], c.a[1], c.rhs]; });
  lines.push([1, 0, 0], [0, 1, 0], [1, 0, maxX], [0, 1, maxY]);

  function feasible(x, y) {
    if (x < -1e-7 || y < -1e-7 || x > maxX + 1e-7 || y > maxY + 1e-7) return false;
    for (var i = 0; i < model.cons.length; i++) {
      var c = model.cons[i];
      var lhs = c.a[0] * x + c.a[1] * y;
      var tol = 1e-7 * Math.max(1, Math.abs(c.rhs));
      if (c.op === '<=' && lhs > c.rhs + tol) return false;
      if (c.op === '>=' && lhs < c.rhs - tol) return false;
      if (c.op === '=' && Math.abs(lhs - c.rhs) > tol) return false;
    }
    return true;
  }

  var pts = [];
  for (var i = 0; i < lines.length; i++) {
    for (var k = i + 1; k < lines.length; k++) {
      var a = lines[i], b = lines[k];
      var det = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(det) < 1e-12) continue;
      var x = (a[2] * b[1] - a[1] * b[2]) / det;
      var y = (a[0] * b[2] - a[2] * b[0]) / det;
      if (!feasible(x, y)) continue;
      // 去掉重複的點
      var dup = pts.some(function (p) { return Math.abs(p.x - x) < 1e-6 && Math.abs(p.y - y) < 1e-6; });
      if (!dup) pts.push({ x: x, y: y });
    }
  }

  // 依照繞中心點的角度排序，才能連成多邊形
  var cx = 0, cy = 0;
  pts.forEach(function (p) { cx += p.x; cy += p.y; });
  cx /= pts.length; cy /= pts.length;
  pts.sort(function (p, q) { return Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx); });

  // 3. 格線與座標軸
  ctx.font = '12px sans-serif';
  ctx.strokeStyle = '#e5e5e5';
  ctx.fillStyle = '#666';
  ctx.lineWidth = 1;
  for (var t = 0; t <= 5; t++) {
    var gx = maxX * t / 5, gy = maxY * t / 5;
    ctx.beginPath(); ctx.moveTo(px(gx), py(0)); ctx.lineTo(px(gx), py(maxY)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px(0), py(gy)); ctx.lineTo(px(maxX), py(gy)); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(round4(gx).toFixed(1).replace('.0', ''), px(gx), py(0) + 16);
    ctx.textAlign = 'right';
    ctx.fillText(round4(gy).toFixed(1).replace('.0', ''), px(0) - 6, py(gy) + 4);
  }
  ctx.strokeStyle = '#333';
  ctx.beginPath(); ctx.moveTo(px(0), py(0)); ctx.lineTo(px(maxX), py(0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px(0), py(0)); ctx.lineTo(px(0), py(maxY)); ctx.stroke();
  ctx.fillStyle = '#333';
  ctx.textAlign = 'right';
  ctx.fillText(model.vars[0].name, px(maxX), py(0) + 32);
  ctx.textAlign = 'left';
  ctx.fillText(model.vars[1].name, px(0) + 6, py(maxY) - 6);

  // 4. 可行區域
  if (pts.length >= 3) {
    ctx.fillStyle = 'rgba(42, 120, 214, 0.18)';
    ctx.beginPath();
    pts.forEach(function (p, idx) {
      if (idx === 0) ctx.moveTo(px(p.x), py(p.y));
      else ctx.lineTo(px(p.x), py(p.y));
    });
    ctx.closePath();
    ctx.fill();
  }

  // 畫一條直線 a*x + b*y = c（在畫面範圍內）
  function drawLine(a, b, c) {
    var ends = [];
    if (b !== 0) {
      ends.push({ x: 0, y: c / b });
      ends.push({ x: maxX, y: (c - a * maxX) / b });
    }
    if (a !== 0) {
      ends.push({ x: c / a, y: 0 });
      ends.push({ x: (c - b * maxY) / a, y: maxY });
    }
    ends = ends.filter(function (p) { return p.x >= -1e-9 && p.x <= maxX + 1e-9 && p.y >= -1e-9 && p.y <= maxY + 1e-9; });
    if (ends.length < 2) return null;
    ctx.beginPath();
    ctx.moveTo(px(ends[0].x), py(ends[0].y));
    ctx.lineTo(px(ends[ends.length - 1].x), py(ends[ends.length - 1].y));
    ctx.stroke();
    return ends[0];
  }

  // 5. 限制式直線
  ctx.lineWidth = 2;
  model.cons.forEach(function (c, i) {
    ctx.strokeStyle = COLORS[i % COLORS.length];
    var p = drawLine(c.a[0], c.a[1], c.rhs);
    if (p) {
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.textAlign = 'left';
      ctx.fillText(c.name, px(p.x) + 6, py(p.y) - 6);
    }
  });

  // 6. 通過最佳解的等利潤線（虛線）
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  drawLine(model.vars[0].c, model.vars[1].c, r.z);
  ctx.setLineDash([]);

  // 7. 端點與最佳解
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#333';
  pts.forEach(function (p) {
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  ctx.fillStyle = '#d62728';
  ctx.beginPath(); ctx.arc(px(r.x[0]), py(r.x[1]), 7, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#000';
  ctx.textAlign = r.x[0] > maxX * 0.6 ? 'right' : 'left';
  ctx.fillText('最佳解 (' + r.x[0] + ', ' + r.x[1] + ')', px(r.x[0]) + (ctx.textAlign === 'right' ? -10 : 10), py(r.x[1]) - 10);

  // 回傳端點（排除畫面邊界造成的點），用來列表
  return pts.filter(function (p) { return Math.abs(p.x - maxX) > 1e-6 && Math.abs(p.y - maxY) > 1e-6; });
}
