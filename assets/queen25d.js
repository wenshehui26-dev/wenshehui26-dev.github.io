// 三层视差（管理者原码 2026-12-28，2026-12-30 扩到三张大图：背景/女王/光尘 5:9:16）
(function () {
  const cards = [...document.querySelectorAll('.featured-card.parallax')];
  if (!cards.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tx = 0, ty = 0, cx = 0, cy = 0, scrollY2 = 0;
  const setTarget = (x, y) => { tx = Math.max(-1, Math.min(1, x)); ty = Math.max(-1, Math.min(1, y)); };

  const layers = cards.map(root => {
    const item = {
      root,
      bg: root.querySelector('.bg'),
      fg: root.querySelector('.fg'),
      dust: root.querySelector('.dust'),
      canvas: root.querySelector('.dust canvas'),
      visible: true,
      parts: [],
    };
    root.addEventListener('pointermove', e => {
      const r = root.getBoundingClientRect();
      setTarget((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    });
    root.addEventListener('click', async () => {
      if (typeof DeviceOrientationEvent !== 'undefined' &&
          typeof DeviceOrientationEvent.requestPermission === 'function') {
        try { await DeviceOrientationEvent.requestPermission(); } catch (e) { /* 用户拒绝则只用滚动/触摸 */ }
      }
    }, { once: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { item.visible = en.isIntersecting; }).observe(root);
    }
    return item;
  });

  window.addEventListener('deviceorientation', e => {
    if (e.gamma == null) return;
    setTarget(e.gamma / 30, (e.beta - 45) / 30);
  });
  let scrollingUntil = 0;
  window.addEventListener('scroll', () => { scrollingUntil = performance.now() + 180; }, { passive: true }); // 滚动中冻结视差，防重影（2027-01-02）

  function resize(item) {
    if (!item.canvas) return;
    item.canvas.width = item.root.clientWidth + 40;
    item.canvas.height = item.root.clientHeight + 40;
    item.parts = [];
    for (let i = 0; i < 28; i++) {
      item.parts.push({ x: Math.random() * item.canvas.width, y: Math.random() * item.canvas.height, r: Math.random() * 2.2 + 0.8, s: Math.random() * 0.3 + 0.08, a: Math.random() * 0.6 + 0.25, ph: Math.random() * 6.28 });
    }
    const ctx = item.canvas.getContext('2d'); ctx.clearRect(0,0,item.canvas.width,item.canvas.height);
    for (const q of item.parts) { ctx.beginPath(); ctx.arc(q.x,q.y,q.r,0,6.29); ctx.fillStyle=`rgba(255,214,150,${q.a})`; ctx.fill(); } // 20270102d 光尘静态画一次,停每帧重绘防滚动重影
  }
  layers.forEach(resize);
  addEventListener('resize', () => layers.forEach(resize));

  let rafId = 0;
  function frame() {
    rafId = 0;
    if (reduce || performance.now() < scrollingUntil) { rafId = requestAnimationFrame(frame); return; }
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
    for (const item of layers) {
      if (!item.visible) continue;
      if (item.bg) item.bg.style.transform = `translate3d(${cx * 5}px, ${cy * 5}px, 0)`;
      if (item.fg) item.fg.style.transform = `translate3d(${cx * 9}px, ${cy * 9}px, 0)`;
      if (item.dust) item.dust.style.transform = `translate3d(${cx * 16}px, ${cy * 16}px, 0)`;
    }
    if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) rafId = requestAnimationFrame(frame);
  }
  const kick = () => { if (!rafId) rafId = requestAnimationFrame(frame); };
  window.addEventListener('deviceorientation', kick, { passive: true });
  window.addEventListener('pointermove', kick, { passive: true });
  window.addEventListener('scroll', () => setTimeout(kick, 200), { passive: true });
  frame();
})();
