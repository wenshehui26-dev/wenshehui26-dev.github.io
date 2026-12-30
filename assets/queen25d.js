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
  window.addEventListener('scroll', () => {
    const r = cards[0].getBoundingClientRect();
    const p = (r.top + r.height / 2) / innerHeight;
    scrollY2 = (p - 0.5) * 2 * 0.3;
  }, { passive: true });

  function resize(item) {
    if (!item.canvas) return;
    item.canvas.width = item.root.clientWidth + 40;
    item.canvas.height = item.root.clientHeight + 40;
    item.parts = [];
    for (let i = 0; i < 70; i++) {
      item.parts.push({ x: Math.random() * item.canvas.width, y: Math.random() * item.canvas.height, r: Math.random() * 2.2 + 0.8, s: Math.random() * 0.3 + 0.08, a: Math.random() * 0.6 + 0.25, ph: Math.random() * 6.28 });
    }
  }
  layers.forEach(resize);
  addEventListener('resize', () => layers.forEach(resize));

  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (reduce) return;
    cx += (tx - cx) * 0.08;
    cy += ((ty + scrollY2) - cy) * 0.08;
    const t = ((now || t0) - t0) / 1000;
    for (const item of layers) {
      if (!item.visible) continue;
      if (item.bg) item.bg.style.transform = `translate3d(${cx * 5}px, ${cy * 5}px, 0)`;
      if (item.fg) item.fg.style.transform = `translate3d(${cx * 9}px, ${cy * 9}px, 0)`;
      if (item.dust) item.dust.style.transform = `translate3d(${cx * 16}px, ${cy * 16}px, 0)`;
      if (!item.canvas) continue;
      const ctx = item.canvas.getContext('2d');
      ctx.clearRect(0, 0, item.canvas.width, item.canvas.height);
      for (const p of item.parts) {
        p.y -= p.s; if (p.y < -4) { p.y = item.canvas.height + 4; p.x = Math.random() * item.canvas.width; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29);
        ctx.fillStyle = `rgba(255,214,150,${p.a * (0.65 + 0.35 * Math.sin(t * 1.6 + p.ph))})`;
        ctx.fill();
      }
    }
  }
  frame();
})();
