// AI 健康藍圖：版面切換、列印、圖表（純 JavaScript，無外部套件；資料內嵌，可直接以檔案開啟）
'use strict';

// ---------- 資料（來源：新生體檢與家醫科複檢報告；預處理\awake_hrv_evidence.json） ----------
const DATA = {
  hrv: [ // 各時段中位數（兩裝置同期 10/23 21:00–11/28）：Apple RMSSD、300C 自算 RMSSD（心跳間隔清理後）、300C 心率
    { slot: '02:00', apple: 27.2, c300: 32.3, hr: 56, sleep: true },
    { slot: '06:00', apple: 24.0, c300: 36.8, hr: 59, sleep: true },
    { slot: '10:00', apple: 14.8, c300: 49.2, hr: 89 },
    { slot: '14:00', apple: 17.8, c300: 50.6, hr: 78 },
    { slot: '18:00', apple: 18.5, c300: 56.0, hr: 80 },
    { slot: '22:00', apple: 19.7, c300: 37.6, hr: 72 },
  ],
  gpt: { unit: 'U/L', ref: 50, refLabel: '參考上限 50', bars: [{ k: '9/06', v: 115 }, { k: '11/16', v: 76 }] },
  glu: { unit: 'mg/dL', ref: 99, refLabel: '參考上限 99', bars: [{ k: '9/06', v: 103 }, { k: '11/16', v: 101 }] },
};

// ---------- 版面切換（網址 #poster／#blueprint） ----------
const tabs = [...document.querySelectorAll('.tabs [role="tab"]')];
function show(view) {
  if (!['poster', 'blueprint', 'record', 'dataset'].includes(view)) view = 'poster';
  tabs.forEach(t => {
    const on = t.dataset.view === view;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.dataset.view).hidden = !on;
  });
  if (location.hash !== '#' + view) history.replaceState(null, '', '#' + view);
  renderAll();
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => show(t.dataset.view));
  t.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); show(n.dataset.view);
  });
});
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
// 實作紀錄章節導覽（不改網址，以免與分頁切換衝突）
document.addEventListener('click', e => {
  const b = e.target.closest('.rec-toc button'); if (!b) return;
  document.getElementById(b.dataset.target).scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// ---------- 工具 ----------
const NS = 'http://www.w3.org/2000/svg';
function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const tip = document.getElementById('tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y - r.height - 10;
  if (left + r.width > innerWidth - 8) left = x - r.width - 14;
  if (top < 8) top = y + 16;
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
}
const hideTip = () => { tip.hidden = true; };
const fmt = v => (Math.round(v * 10) / 10).toString();

// ---------- 圖一：各時段 HRV（兩條線、同一軸） ----------
function hrvChart(box) {
  const W = Math.max(box.clientWidth, 260), H = W < 420 ? 240 : 260;
  const m = { t: 18, r: W < 420 ? 60 : 100, b: 30, l: 38 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b, yMax = 60;
  const xs = i => m.l + (iw / (DATA.hrv.length - 1)) * i, ys = v => m.t + ih - (v / yMax) * ih;
  box.innerHTML = '';
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' }, box);

  // 夜間／清晨時段底色
  const band = el('rect', { x: m.l - 10, y: m.t, width: xs(1) - m.l + 20, height: ih, rx: 6, fill: css('--accent-soft') }, svg);
  band.setAttribute('opacity', '.8');
  el('text', { x: (xs(0) + xs(1)) / 2, y: m.t + 13, 'text-anchor': 'middle' }, svg).textContent = '夜間／清晨';

  for (let v = 0; v <= yMax; v += 20) {
    el('line', { class: v ? 'grid' : 'axis', x1: m.l, x2: m.l + iw, y1: ys(v), y2: ys(v) }, svg);
    el('text', { x: m.l - 6, y: ys(v) + 4, 'text-anchor': 'end' }, svg).textContent = v;
  }
  DATA.hrv.forEach((d, i) => { el('text', { x: xs(i), y: H - 8, 'text-anchor': 'middle' }, svg).textContent = d.slot; });

  const series = [{ key: 'apple', name: 'Apple Watch', color: css('--accent') }, { key: 'c300', name: '手環 300C', color: css('--accent-2') }];
  const surface = css('--surface');
  for (const s of series) {
    el('path', { d: DATA.hrv.map((d, i) => (i ? 'L' : 'M') + xs(i) + ' ' + ys(d[s.key])).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    DATA.hrv.forEach((d, i) => el('circle', { cx: xs(i), cy: ys(d[s.key]), r: 4, fill: s.color, stroke: surface, 'stroke-width': 2 }, svg));
    const last = DATA.hrv[DATA.hrv.length - 1];
    el('text', { class: 'lbl', x: xs(DATA.hrv.length - 1) + 8, y: ys(last[s.key]) + 4 }, svg).textContent = W < 420 ? (s.key === 'apple' ? 'Apple' : '300C') : s.name;
  }

  // 懸停：十字線＋提示
  const xh = el('line', { class: 'xh', y1: m.t, y2: m.t + ih, visibility: 'hidden' }, svg);
  const step = iw / (DATA.hrv.length - 1);
  DATA.hrv.forEach((d, i) => {
    const hit = el('rect', { class: 'hit', x: xs(i) - step / 2, y: m.t, width: step, height: ih, tabindex: 0 }, svg);
    const on = e => {
      xh.setAttribute('x1', xs(i)); xh.setAttribute('x2', xs(i)); xh.setAttribute('visibility', 'visible');
      const r = hit.getBoundingClientRect();
      const px = e && e.clientX != null ? e.clientX : r.left + r.width / 2, py = e && e.clientY != null ? e.clientY : r.top + 20;
      showTip(`<b>${d.slot}</b>${d.sleep ? '（夜間／清晨）' : ''}<br>` +
        `<span class="k" style="background:${series[0].color}"></span>Apple Watch ${fmt(d.apple)} 毫秒<br>` +
        `<span class="k" style="background:${series[1].color}"></span>手環 300C ${fmt(d.c300)} 毫秒<br>` +
        `300C 心率 ${d.hr} bpm`, px, py);
    };
    const off = () => { xh.setAttribute('visibility', 'hidden'); hideTip(); };
    hit.addEventListener('pointermove', on); hit.addEventListener('pointerleave', off);
    hit.addEventListener('focus', () => on()); hit.addEventListener('blur', off);
  });
}

function hrvTable(box) {
  box.innerHTML = '<table><thead><tr><th>時段</th><th>Apple Watch</th><th>手環 300C</th><th>300C 心率</th></tr></thead><tbody>' +
    DATA.hrv.map(d => `<tr><td>${d.slot}${d.sleep ? '（夜間）' : ''}</td><td>${fmt(d.apple)}</td><td>${fmt(d.c300)}</td><td>${d.hr}</td></tr>`).join('') +
    '</tbody></table><p style="margin:6px 0 0">單位：毫秒（心率為 bpm）。兩裝置皆取 10/23–11/28 之中位數；300C 每時段 9–29 次，RMSSD 由匯出之心跳間隔清理後計算。</p>';
}

// ---------- 圖二、三：前後對照長條（各自一軸，小倍數） ----------
function barChart(box, cfg) {
  const W = Math.max(box.clientWidth, 140), H = 160;
  const m = { t: 22, r: 8, b: 26, l: 8 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const yMax = Math.max(...cfg.bars.map(b => b.v), cfg.ref) * 1.12;
  const ys = v => m.t + ih - (v / yMax) * ih;
  const bw = Math.min(54, iw / 4), gap = iw / cfg.bars.length;
  box.innerHTML = '';
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, 'aria-hidden': 'true' }, box);
  el('line', { class: 'axis', x1: m.l, x2: m.l + iw, y1: ys(0), y2: ys(0) }, svg);
  const accent = css('--accent');
  cfg.bars.forEach((b, i) => {
    const cx = m.l + gap * i + gap / 2, x = cx - bw / 2, y = ys(b.v), h = ys(0) - y, r = 4;
    const p = el('path', { d: `M${x} ${ys(0)} V${y + r} Q${x} ${y} ${x + r} ${y} H${x + bw - r} Q${x + bw} ${y} ${x + bw} ${y + r} V${ys(0)} Z`, fill: accent, opacity: i ? 1 : .45, tabindex: 0 }, svg);
    el('text', { class: b.v > cfg.ref ? 'lbl over' : 'lbl', x: cx, y: y - 6, 'text-anchor': 'middle' }, svg).textContent = b.v;
    el('text', { x: cx, y: H - 8, 'text-anchor': 'middle' }, svg).textContent = b.k;
    const on = e => {
      const rr = p.getBoundingClientRect();
      const over = b.v > cfg.ref ? '高於參考上限' : '在參考範圍內';
      showTip(`<b>${b.k}</b>：${b.v} ${cfg.unit}<br>${over}（${cfg.ref}）`, e && e.clientX != null ? e.clientX : rr.left + rr.width / 2, e && e.clientY != null ? e.clientY : rr.top);
    };
    p.addEventListener('pointermove', on); p.addEventListener('pointerleave', hideTip);
    p.addEventListener('focus', () => on()); p.addEventListener('blur', hideTip);
  });
  el('line', { class: 'refl', x1: m.l, x2: m.l + iw, y1: ys(cfg.ref), y2: ys(cfg.ref) }, svg);
  box.insertAdjacentHTML('beforeend', '<p class="refnote"><i class="refsw"></i>虛線：' + cfg.refLabel + ' ' + cfg.unit + '</p>');
}

// ---------- 繪製與重繪 ----------
function renderAll() {
  const h = document.getElementById('hrvChart');
  if (h && h.offsetParent !== null) {
    hrvChart(h);
    barChart(document.getElementById('gptChart'), DATA.gpt);
    barChart(document.getElementById('gluChart'), DATA.glu);
  }
}
hrvTable(document.getElementById('hrvTable'));
let raf;
const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(renderAll); });
['hrvChart', 'gptChart', 'gluChart'].forEach(id => ro.observe(document.getElementById(id)));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderAll);
window.addEventListener('beforeprint', renderAll);
show(location.hash.slice(1));
window.addEventListener('scroll', hideTip, { passive: true });
