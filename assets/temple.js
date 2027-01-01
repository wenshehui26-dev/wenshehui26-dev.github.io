document.addEventListener('contextmenu',e=>{if(!/INPUT|TEXTAREA/.test(e.target.tagName))e.preventDefault()});
/* 掷筊：入庙 → 上香请示 → 按住凝聚、放开掷出月杯 → 共三次，给出结果
   判定：一平一凸=圣筊；两个都是平面=笑筊；两个都是凸面=阴筊（每个月杯各 50% 随机）
   测试：地址加 ?fast=1 可跳过所有动画和等待 */
(() => {
  if (window.__templeInit) return; window.__templeInit = true;
  const $ = id => document.getElementById(id);
  const body = document.body;
  const world = $('temple-world');
  if (!world) return;

  /* storage 可能被浏览器禁用（SecurityError）：裸读会中断整页脚本，统一 safe 包装 */
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

  const FAST = new URLSearchParams(location.search).has('fast');
  const reduce = FAST || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (FAST) body.classList.add('is-fast');
  const wait = ms => new Promise(r => setTimeout(r, FAST ? 20 : ms));

  const el = {
    intro: $('tp-intro'), ask: $('tp-ask'), input: $('tp-input'), go: $('tp-go'), chips: $('tp-chips'),
    status: $('tp-status'), dots: [...document.querySelectorAll('#tp-status [data-dot]')], qpill: $('tp-question'),
    hint: $('tp-hint'), hintMain: $('tp-hint-main'), hintSub: $('tp-hint-sub'), fill: $('tp-fill'),
    result: $('tp-result'), ring: $('tp-ring'), burner: $('tp-burner'), toast: $('tp-toast'),
    moons: [$('moon-a'), $('moon-b')], credit: document.querySelector('.fortune-credit')
  };

  /* ---------- 状态 ---------- */
  /* 内联兜底可能在 temple.js 加载前已把用户送进提问页：接管时同步内部状态，
     否则 phase 仍是 intro，上香按钮会被 phase 守卫挡死 */
  let phase = ['ask','incense','ready'].includes(body.dataset.phase) ? body.dataset.phase : 'intro';
  // intro → ask → incense → ready ⇄ charging → throwing → showing → (ready | done)
  if (phase !== 'intro') { el.intro.hidden = true; el.intro.style.display = 'none'; }
  if (phase === 'ask') el.ask.hidden = false;
  let question = (el.input && el.input.value.trim()) || '';
  const results = [];    // 'sheng' | 'xiao' | 'yin'
  const setPhase = p => { phase = p; body.dataset.phase = p; render(); };
  const render = () => {
    el.ask.hidden = phase !== 'ask';
    const playing = ['incense', 'ready', 'charging', 'throwing', 'showing', 'done'].includes(phase);
    el.status.hidden = !playing; el.qpill.hidden = !playing;
    el.hint.hidden = !['incense', 'ready', 'charging'].includes(phase);
    el.result.hidden = !['showing', 'done'].includes(phase);
    if (el.credit) el.credit.hidden = phase !== 'intro';
  };

  /* ---------- 视差：指针 / 陀螺仪带动各层平移 ---------- */
  if (!reduce) {
    let tx = 0, ty = 0, cx = 0, cy = 0;
    addEventListener('pointermove', e => { tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2; }, { passive: true });
    addEventListener('deviceorientation', e => {
      if (e.gamma == null) return;
      tx = Math.max(-1, Math.min(1, e.gamma / 25)); ty = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 25));
    }, { passive: true });
    const tick = () => {
      const t = performance.now() / 1000;
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      world.style.setProperty('--px', cx.toFixed(3)); // 2026-12-21 去闲置自主摆动(sin/cos),不动手画面静止
      world.style.setProperty('--py', cy.toFixed(3));
      requestAnimationFrame(tick);
    };
    tick();
  }

  /* ---------- 音效（浏览器合成，无需音频文件）---------- */
  const sound = {
    on: lsGet('tp-sound') !== 'off', ctx: null,
    ensure() {
      if (!this.on) return null;
      if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; this.ctx = new A(); }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    clack(vol = .5) {
      const c = this.ensure(); if (!c) return;
      const t = c.currentTime, len = Math.floor(c.sampleRate * .09), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 600; bp.Q.value = 1.2;
      const g = c.createGain(); g.gain.value = vol; src.connect(bp).connect(g).connect(c.destination); src.start(t);
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(110, t + .09);
      og.gain.setValueAtTime(vol * .5, t); og.gain.exponentialRampToValueAtTime(.001, t + .12);
      o.connect(og).connect(c.destination); o.start(t); o.stop(t + .13);
    },
    bell(freq = 880, vol = .18) {
      const c = this.ensure(); if (!c) return;
      const t = c.currentTime;
      [1, 1.5, 2.01].forEach((m, i) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = freq * m;
        g.gain.setValueAtTime(vol / (i + 1), t); g.gain.exponentialRampToValueAtTime(.0008, t + 1.6);
        o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.7);
      });
    }
  };
  const sndBtn = $('sound-button');
  const paintSnd = () => { sndBtn.textContent = sound.on ? '♫' : '♪'; sndBtn.setAttribute('aria-pressed', String(sound.on)); };
  paintSnd();
  sndBtn.addEventListener('click', () => {
    sound.on = !sound.on; lsSet('tp-sound', sound.on ? 'on' : 'off'); paintSnd(); if (sound.on) sound.bell(660, .12);
  });

  /* ---------- 入庙 → 提问 → 上香 ---------- */
  $('tp-enter').addEventListener('click', async () => {
    try { sound.ensure(); sound.bell(520, .14); } catch (_) {}
    el.intro.classList.add('is-out');
    setPhase('ask');
    await wait(900);
    el.intro.hidden = true;
    el.input.focus({ preventScroll: true });
  });
  el.chips.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    el.input.value = b.textContent; el.go.click(); // 点选项直接上香跳转,不再只填框
  });
  el.input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.go.click(); } });
  el.go.addEventListener('click', async () => {
    if (phase !== 'ask' && document.body.dataset.phase === 'ask') phase = 'ask';
    if (phase !== 'ask') return;
    question = el.input.value.trim();
    el.qpill.textContent = '「' + (question || '心中所问') + '」';
    results.length = 0; paintDots();
    sound.bell(760, .2);
    el.burner.classList.add('is-lit');
    el.hintMain.textContent = '上香请示中……'; el.hintSub.textContent = '稍等片刻，马上可以掷筊';
    setPhase('incense');
    await wait(1500);
    setHint('ready');
    setPhase('ready');
  });

  const paintDots = () => el.dots.forEach((d, i) => { d.className = results[i] || ''; d.title = results[i] ? { sheng: '圣筊', xiao: '笑筊', yin: '阴筊' }[results[i]] : ''; });
  function setHint(mode) {
    if (mode === 'charging') { el.hintMain.textContent = '凝聚诚心中……'; el.hintSub.textContent = '放开即掷出'; }
    else {
      el.hintMain.textContent = '点按按钮掷出圣杯';
      el.hintSub.textContent = `第 ${results.length + 1} / 3 次 · ` + (matchMedia('(pointer: coarse)').matches ? '按住屏幕' : '空白键 · 滑鼠 · 触控');
    }
    el.fill.style.width = '0%'; el.ring.style.setProperty('--c', 0);
  };
  /* 内联兜底接管:此时 render/setHint/results 均已定义 */
  if (phase === 'incense' || phase === 'ready') {
    el.ask.hidden = true; el.burner.classList.add('is-lit');
    el.qpill.textContent = '「' + (question || '心中所问') + '」';
    render();
    if (phase === 'incense') setTimeout(() => { if (phase === 'incense') { setHint('ready'); setPhase('ready'); } }, 600);
    else setHint('ready');
  }
  window.__templeReady = true;
  window.__templeThrow = () => { syncPhase0(); if (phase==='ready') throwMoons(.7); };
  const syncPhase0 = () => { if (phase==='incense' && body.dataset.phase==='ready') { setHint('ready'); setPhase('ready'); } };

  /* ---------- 按住凝聚 / 放开掷出 ---------- */
  const CHARGE_MS = 1600;
  let chargeT0 = 0, chargeRaf = 0;
  const startCharge = () => {
    if (phase !== 'ready') return;
    setPhase('charging'); setHint('charging'); chargeT0 = performance.now();
    const loop = () => {
      const c = Math.min(1, (performance.now() - chargeT0) / CHARGE_MS);
      el.fill.style.width = (c * 100) + '%'; el.ring.style.setProperty('--c', c.toFixed(3));
      chargeRaf = requestAnimationFrame(loop);
    };
    loop();
  };
  const endCharge = () => {
    if (phase !== 'charging') return;
    cancelAnimationFrame(chargeRaf);
    const power = Math.max(.15, Math.min(1, (performance.now() - chargeT0) / CHARGE_MS));
    el.fill.style.width = '0%'; el.ring.style.setProperty('--c', 0);
    throwMoons(power);
  };
  const blocked = t => t.closest && t.closest('button, a, input, .tp-ask, .tp-result, .fortune-modal, .fortune-controls');
  /* 真机触摸修复(2026-12-31): 内联兜底先切 ready 而 temple.js 内部 phase 滞后时同步;
     pointer/touch 双通道, 按下立即反馈, 短点按也掷(不等长按判定) */
  const syncPhase = () => { if (phase === 'incense' && body.dataset.phase === 'ready') { setHint('ready'); setPhase('ready'); } };
  let pressAt = 0;
  const pressDown = e => { syncPhase(); if (phase !== 'ready' || blocked(e.target)) return; pressAt = performance.now(); startCharge(); if (navigator.vibrate) navigator.vibrate(8); };
  const pressUp = () => { if (phase !== 'charging') return; const held = performance.now() - pressAt; if (held < 260) setTimeout(endCharge, 260 - held); else endCharge(); };
  document.addEventListener('pointerdown', pressDown);
  document.addEventListener('click', e => { if (phase==='ready' && !blocked(e.target)) throwMoons(.7); });
  document.addEventListener('touchstart', pressDown, { passive: true });
  addEventListener('pointerup', pressUp);
  addEventListener('touchend', pressUp);
  const pressCancel = () => { if (phase !== 'charging') return; if (performance.now() - pressAt < 260) { cancelAnimationFrame(chargeRaf); setHint('ready'); setPhase('ready'); } else pressUp(); };
  addEventListener('pointercancel', pressCancel);
  addEventListener('touchcancel', pressCancel);
  addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat && !e.target.matches('button, input, textarea')) { e.preventDefault(); startCharge(); }
    if (e.key === 'Escape') $('fortune-help').classList.remove('open');
  });
  addEventListener('keyup', e => { if (e.code === 'Space') endCharge(); });

  /* ---------- 掷月杯 ---------- */
  const rand = () => { const a = new Uint8Array(1); crypto.getRandomValues(a); return a[0] & 1; };
  const unit = () => Math.min(innerWidth / 100, innerHeight * .0062);
  const classify = b => (b[0] !== b[1] ? 'sheng' : (b[0] === 0 ? 'xiao' : 'yin'));  // 0=平面朝上，1=凸面朝上

  async function throwMoons(power) {
    setPhase('throwing');
    const bits = [rand(), rand()];
    const u = unit();
    el.moons.forEach(m => { m.style.opacity = 0; });
    const anims = el.moons.map((m, i) => {
      const side = i ? 1 : -1;
      const fx = side * (6 + Math.random() * 10) * u, fy = (-3 + Math.random() * 6) * u;
      const rz = Math.random() * 100 - 50;
      const sx = side * 3 * u, sy = 10 * u;
      const h = (16 + power * 20 + Math.random() * 5) * u;
      const flipEnd = (2 + Math.floor(Math.random() * 2) + Math.round(power * 2)) * 360 + (bits[i] ? 180 : 0);
      const T = (x, y, z, f, s) => `translate(${x}px,${y}px) rotateZ(${z}deg) rotateX(${f}deg) scale(${s})`;
      const final = T(fx, fy, rz, flipEnd, 1);
      if (reduce) { m.style.transform = final; m.style.opacity = 1; return Promise.resolve(); }
      const kf = [
        { transform: T(sx, sy, 0, 0, .7), opacity: 0, offset: 0 },
        { transform: T(sx * 1.5, sy - h * .6, rz * .5 - 120, flipEnd * .35, 1.15), opacity: 1, offset: .18 },
        { transform: T(fx * .6, sy - h, rz * .8 + 180, flipEnd * .7, 1.3), opacity: 1, offset: .5 },
        { transform: T(fx, fy, rz, flipEnd, 1), opacity: 1, offset: .82, easing: 'cubic-bezier(.3,0,.9,.6)' },
        { transform: T(fx, fy - 2.4 * u, rz + side * 6, flipEnd, 1.02), opacity: 1, offset: .91 },
        { transform: final, opacity: 1, offset: 1 }
      ];
      const dur = 1500 + power * 300;
      const a = m.animate(kf, { duration: dur, delay: i * 80, easing: 'cubic-bezier(.25,.6,.4,1)', fill: 'forwards' });
      setTimeout(() => sound.clack(.55), dur * .82 + i * 80);
      setTimeout(() => sound.clack(.28), dur * .92 + i * 80);
      return a.finished.then(() => { m.style.transform = T(fx, fy, rz, bits[i] ? 180 : 0, 1); m.style.opacity = 1; }).catch(() => { m.style.transform = T(fx, fy, rz, bits[i] ? 180 : 0, 1); m.style.opacity = 1; });
    });
    await Promise.all(anims);
    if (navigator.vibrate) navigator.vibrate(18);
    await wait(350);
    showResult(classify(bits));
  }

  /* ---------- 结果 ---------- */
  const COPY = {
    sheng: ['圣筊 · 神明应允', '心意相通，可以带着信心往前走。'],
    xiao: ['笑筊 · 神明微笑', '问题也许还不够清楚，换个问法再请示。'],
    yin: ['阴筊 · 暂不应允', '此刻时机未到，先静一静再想想。']
  };
  const VERDICT = [
    ['无圣筊 · 先缓一缓', '三次都没有明确的回应，先放一放，换个角度再问。'],
    ['一圣筊 · 需要斟酌', '回应并不一致，先把问题想得更清楚。'],
    ['二圣筊 · 大致可行', '多数回应偏向肯定，细节再多斟酌一下。'],
    ['三圣筊 · 心意相通', '三次皆应，这件事的方向很清晰。']
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let verdictText = '';

  const persist = () => { try { sessionStorage.setItem('temple-state', JSON.stringify({ question, results })); } catch (e) {} };
  async function showResult(kind) {
    results.push(kind); paintDots(); persist();
    if (kind === 'sheng') sound.bell(988, .2);
    if (results.length < 3) {
      el.result.innerHTML = `<strong>${COPY[kind][0]}</strong><small>${COPY[kind][1]}</small>`;
      setPhase('showing');
      await wait(2300);
      setHint('ready'); setPhase('ready');
      return;
    }
    const n = results.filter(r => r === 'sheng').length;
    const [t, note] = VERDICT[n];
    try { sessionStorage.removeItem('temple-state'); } catch (e) {}
    verdictText = `${question ? '「' + question + '」' : '心中所问'} → ${t}`;
    const seq = results.map(r => ({ sheng: '圣筊', xiao: '笑筊', yin: '阴筊' }[r])).join(' · ');
    el.result.innerHTML = `<small>三次结果：${seq}</small><strong>最终结论：${t}</strong><small>${note}</small>`
      + `<div class="tp-actions"><button class="tp-btn ghost" type="button" data-act="again">再问一个问题</button><button class="tp-btn ghost" type="button" data-act="share">分享结果</button></div>`
      + `<em>仅供娱乐与自我反思，不构成决策建议。</em>`;
    setPhase('done');
    sound.bell(n >= 2 ? 1175 : 440, .2);
  }
  el.result.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'again') {
      results.length = 0; paintDots();
      el.moons.forEach(m => { m.style.opacity = 0; });
      el.burner.classList.remove('is-lit');
      el.input.value = ''; setPhase('ask'); el.input.focus({ preventScroll: true });
    } else shareNow(verdictText);
  });

  /* ---------- 分享 / 帮助 ---------- */
  const toast = msg => { el.toast.textContent = msg; el.toast.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.toast.hidden = true; }, 2200); };
  async function shareNow(text) {
    const url = location.href.split('?')[0];
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text: text || '', url }); } catch (err) { if (err.name !== 'AbortError') console.error(err); }
    } else if (navigator.clipboard) {
      try { await navigator.clipboard.writeText((text ? text + ' ' : '') + url); toast('链接已复制'); } catch (err) { toast('目前无法复制，请手动分享网址'); }
    } else toast('请复制网址与朋友分享');
  }
  $('share-button').addEventListener('click', () => shareNow(phase === 'done' ? verdictText : ''));
  const help = $('fortune-help');
  $('help-button').addEventListener('click', () => help.classList.add('open'));
  $('close-help').addEventListener('click', () => help.classList.remove('open'));
  help.addEventListener('click', e => { if (e.target === help) help.classList.remove('open'); });

  // 手动返回后再进掷筊：恢复未走完的三掷状态（问题+已掷结果），不从头来
  try {
    const saved = JSON.parse(sessionStorage.getItem('temple-state') || 'null');
    if (saved && saved.results && saved.results.length && saved.results.length < 3 && phase !== 'done') {
      question = saved.question || '';
      results.push(...saved.results); paintDots();
      el.intro.hidden = true; el.intro.style.display = 'none';
      el.burner.classList.add('is-lit');
      el.qpill.textContent = '「' + (question || '心中所问') + '」';
      setHint('ready'); setPhase('ready');
    }
  } catch (e) {}
  render();
})();
