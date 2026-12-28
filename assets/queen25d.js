// 管理者原码三层视差（2026-12-28，弯引号改直引号，光尘占位补粒子）
const root = document.getElementById('px');
if (root) {
const bg = root.querySelector('.bg');
const fg = root.querySelector('.fg');
const dust = root.querySelector('.dust');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let tx = 0, ty = 0;
let cx = 0, cy = 0;
function setTarget(x, y) { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); }
root.addEventListener('pointermove', e => {
  const r = root.getBoundingClientRect();
  setTarget((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
});
window.addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  setTarget(e.gamma / 30, (e.beta - 45) / 30);
});
async function enableGyro() {
  if (typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function') {
    await DeviceOrientationEvent.requestPermission();
  }
}
root.addEventListener('click', enableGyro, { once: true });
window.addEventListener('scroll', () => {
  const r = root.getBoundingClientRect();
  const p = (r.top + r.height / 2) / innerHeight;
  cy = (p - 0.5) * 2 * 0.3;
}, { passive: true });
const c = document.getElementById('dust');
const ctx = c.getContext('2d');
let parts = [];
function resize() {
  c.width = root.clientWidth + 40; c.height = root.clientHeight + 40;
  parts = [];
  for (let i = 0; i < 70; i++) parts.push({ x: Math.random() * c.width, y: Math.random() * c.height, r: Math.random() * 2.2 + 0.8, s: Math.random() * 0.3 + 0.08, a: Math.random() * 0.6 + 0.25, ph: Math.random() * 6.28 });
}
resize(); addEventListener('resize', resize);
const t0 = performance.now();
let visible = true;
new IntersectionObserver(([en]) => visible = en.isIntersecting).observe(root);
function frame(now) {
  requestAnimationFrame(frame);
  if (!visible || reduce) return;
  cx += (tx - cx) * 0.08;
  cy += (ty - cy) * 0.08;
  bg.style.transform   = `translate3d(${cx * 10}px, ${cy * 10}px, 0)`;
  fg.style.transform   = `translate3d(${cx * 18}px, ${cy * 18}px, 0)`;
  dust.style.transform = `translate3d(${cx * 32}px, ${cy * 32}px, 0)`;
  ctx.clearRect(0, 0, c.width, c.height);
  const t = ((now || t0) - t0) / 1000;
  for (const p of parts) {
    p.y -= p.s; if (p.y < -4) { p.y = c.height + 4; p.x = Math.random() * c.width; }
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29);
    ctx.fillStyle = `rgba(255,214,150,${p.a * (0.65 + 0.35 * Math.sin(t * 1.6 + p.ph))})`;
    ctx.fill();
  }
}
frame();
}
