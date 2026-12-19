/* 出生资料弹窗：对话式 2.5D
   - 门开入场 → 人物探头 → 台词逐字出现（一次一句，点一下补全，再点下一句）
   - 问题也由角色"说"出来：说完才出现回答方式；时辰/性别用点选气泡，不是下拉表单
   - 你的回答会以气泡回显，像聊天
   - 语音：给台词加 data-voice="/assets/voice/xx.mp3" 播放录音；没有录音时用浏览器自带朗读顶替，右上角 🔊 可关；
     台词加 data-no-voice 为显式无声：不朗读、不显示播放按钮（全局 🔊 开关保留）
   - 测试：地址加 ?vn=instant 跳过动画 */
(() => {
  const overlay = document.getElementById('birth-overlay');
  const stage = overlay && overlay.querySelector('.vn-stage');
  const box = overlay && overlay.querySelector('.vn-textbox');
  const intro = document.getElementById('vn-intro');
  const form = document.getElementById('birth-form');
  const result = document.getElementById('chart-result');
  if (!overlay || !stage || !box || !intro || !form) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]vn=instant/.test(location.search);
  const nextBtn = intro.querySelector('[data-intro-next]');
  const introLines = [...intro.querySelectorAll('.vn-intro-line')];
  const steps = [...form.querySelectorAll('.dialog-step')];
  const says = [...form.querySelectorAll('.vn-say')];
  introLines.forEach(l => { l.dataset.full = l.textContent.trim(); l.dataset.lang = 'zh-TW'; });
  says.forEach(l => { l.dataset.full = l.textContent.trim(); l.dataset.lang = 'zh-CN'; });

  /* ---------- 口型帧：配音播放时按音量切三帧（闭嘴/微张/张开） ---------- */
  const hostImg = document.getElementById('vn-host-img');
  const MOUTH = ['/assets/cards/host-welcome.jpg', '/assets/cards/host-mouth-half.jpg', '/assets/cards/host-mouth-open.jpg'];
  MOUTH.forEach(s => { const i = new Image(); i.src = s; }); // 预加载防闪烁
  const lip = {
    raf: 0, timer: 0, ctx: null, frame: 0, lastAt: 0, level: 0,
    inReadingPose() { return hostImg && /host-reading/.test(hostImg.getAttribute('src') || ''); },
    set(f) {
      if (!hostImg || f === this.frame || this.inReadingPose()) return;
      this.frame = f; hostImg.src = MOUTH[f];
    },
    restore() {
      cancelAnimationFrame(this.raf); clearInterval(this.timer);
      this.raf = this.timer = 0; this.level = 0;
      if (hostImg && !this.inReadingPose()) { this.frame = 0; hostImg.src = MOUTH[0]; }
    },
    startTimer() { // Analyser 不可用/浏览器朗读时：120ms 循环三帧
      let i = 0;
      this.timer = setInterval(() => { i = (i + 1) % 3; this.set(i); }, 120);
    },
    start(audio) {
      this.restore();
      if (reduce || !hostImg || this.inReadingPose()) return;
      if (!audio) { this.startTimer(); return; }
      try {
        this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const srcNode = this.ctx.createMediaElementSource(audio);
        const analyser = this.ctx.createAnalyser();
        analyser.fftSize = 512;
        srcNode.connect(analyser); analyser.connect(this.ctx.destination);
        const buf = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / buf.length);
          this.level = this.level * 0.35 + rms * 0.65; // 平滑（弱平滑，嘴型跟得上音节）
          const now = performance.now();
          if (now - this.lastAt >= 70) { // 最短帧时长防抖
            this.set(this.level < 0.012 ? 0 : this.level < 0.04 ? 1 : 2); // 低阈值：小声也张嘴，肉眼可见
            this.lastAt = now;
          }
          this.raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) { this.startTimer(); }
    }
  };

  /* ---------- 语音 ---------- */
  const speaker = {
    on: localStorage.getItem('vn-voice') !== 'off',
    audio: null,
    stop() {
      lip.restore();
      if (this.audio) { this.audio.pause(); this.audio = null; }
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    say(el, text, lang) {
      this.stop();
      if (!this.on) return;
      const src = el.dataset.voice;
      if (src) {
        this.audio = new Audio(src);
        this.audio.addEventListener('ended', () => lip.restore());
        this.audio.addEventListener('pause', () => lip.restore());
        lip.start(this.audio);
        this.audio.play().catch(() => lip.restore());
        return;
      }
      if (el.hasAttribute('data-no-voice')) return;   // 显式无声台词：不触发浏览器朗读
      if (!('speechSynthesis' in window)) return;
      const lg = lang || el.dataset.lang || 'zh-CN';
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lg; u.rate = 0.95; u.pitch = 1.12;
      u.onerror = ev => { lip.restore(); if (ev.error && !/^(canceled|interrupted)$/.test(ev.error)) { sndBtn.style.opacity = '.4'; sndBtn.title = '此浏览器的朗读暂时不可用'; } };
      const norm = v => v.lang.replace('_', '-').toLowerCase();
      const voices = window.speechSynthesis.getVoices();
      const v = voices.find(x => norm(x) === lg.toLowerCase()) || voices.find(x => norm(x).startsWith('zh'));
      if (v) u.voice = v;
      u.onstart = () => lip.start(null);
      u.onend = () => lip.restore();
      window.speechSynthesis.speak(u);
    }
  };
  const sndBtn = document.createElement('button');
  sndBtn.type = 'button';
  sndBtn.className = 'vn-sound';
  sndBtn.setAttribute('aria-label', '语音开关');
  const paintSnd = () => { sndBtn.textContent = speaker.on ? '🔊' : '🔇'; };
  paintSnd();
  sndBtn.addEventListener('click', e => {
    e.stopPropagation();
    speaker.on = !speaker.on;
    localStorage.setItem('vn-voice', speaker.on ? 'on' : 'off');
    if (!speaker.on) speaker.stop();
    paintSnd();
  });
  overlay.appendChild(sndBtn);
  // 浏览器没有朗读功能、也没有录音文件时，不放一个点了没用的喇叭
  if (!('speechSynthesis' in window) && !document.querySelector('[data-voice]')) sndBtn.style.display = 'none';

  /* ---------- 逐字台词 ---------- */
  let timer = null, token = 0, typingEl = null;
  const markDone = el => {
    el.classList.remove('is-typing');
    el.classList.add('is-done');
    const st = el.closest('.dialog-step');
    if (st) st.classList.remove('is-asking');
  };
  const stopTyping = () => { clearTimeout(timer); token += 1; typingEl = null; };
  const finish = el => { stopTyping(); el.textContent = el.dataset.full; markDone(el); };
  const type = (el, delay) => {
    stopTyping();
    const my = token;
    const full = el.dataset.full;
    el.classList.remove('is-done');
    const st = el.closest('.dialog-step');
    if (st) st.classList.add('is-asking');
    if (reduce) { el.textContent = full; markDone(el); speaker.say(el, full); return; }
    const chars = [...full];
    const gap = speaker.on ? 130 : 55;
    let n = 0;
    typingEl = el;
    el.textContent = '';
    el.classList.add('is-typing');
    const tick = () => {
      if (my !== token) return;
      n += 1;
      el.textContent = chars.slice(0, n).join('');
      if (n >= chars.length) { typingEl = null; markDone(el); return; }
      timer = setTimeout(tick, /[，。！？、…—]/.test(chars[n - 1]) ? gap * 2.4 : gap);
    };
    timer = setTimeout(() => {
      if (my !== token) return;
      speaker.say(el, full);
      tick();
    }, Math.max(0, delay));
  };

  /* ---------- 门 + 入场 ---------- */
  stage.insertAdjacentHTML('beforeend',
    '<div class="vn-gate" aria-hidden="true"><i class="vn-door vn-door-l"></i><i class="vn-door vn-door-r"></i></div>');
  const GATE_OPEN_MS = 650, GATE_READY_MS = 1700;
  let readyAt = 0, wasOpen = false, gateTimer = null;
  const visibleStepSay = () => {
    const st = steps.find(s => !s.hidden);
    return st && st.querySelector('.vn-say');
  };

  /* ---------- 开场视频：弹窗打开先播 host-intro（推窗转身），播完/跳过/失败再进开场白 ---------- */
  const introVideo = document.createElement('video');
  introVideo.className = 'vn-intro-video';
  introVideo.muted = true; introVideo.defaultMuted = true; introVideo.playsInline = true;
  introVideo.setAttribute('playsinline', ''); introVideo.setAttribute('aria-hidden', 'true');
  introVideo.preload = 'auto';
  introVideo.src = '/assets/video/host-intro.mp4';
  introVideo.hidden = true;
  stage.appendChild(introVideo);
  let videoPlaying = false, videoDone = null;
  const endIntroVideo = () => {
    if (!videoPlaying) return;
    videoPlaying = false;
    introVideo.pause();
    introVideo.hidden = true;
    stage.classList.remove('has-intro-video');
    const done = videoDone; videoDone = null;
    if (done) done();
  };
  const playIntroVideo = done => {
    if (reduce) { done(); return; }
    videoPlaying = true; videoDone = done;
    introVideo.hidden = false;
    stage.classList.add('has-intro-video');
    try { introVideo.currentTime = 0; } catch (e) { /* 未加载时忽略 */ }
    const p = introVideo.play();
    if (p && p.catch) p.catch(() => endIntroVideo()); // 自动播放被拦/加载失败 → 降级静态图
  };
  introVideo.addEventListener('ended', endIntroVideo);
  introVideo.addEventListener('error', endIntroVideo);
  stage.addEventListener('click', () => { if (videoPlaying) endIntroVideo(); }); // 点舞台跳过
  const skipBtn = overlay.querySelector('[data-skip-intro]');
  if (skipBtn) skipBtn.addEventListener('click', () => { videoDone = null; endIntroVideo(); }, true);

  const onOpen = () => {
    if (document.body.dataset.birthMode === 'match') return; // 合盘模式由 vn-match.js 接管
    if (!intro.hidden) {
      const line = introLines.find(l => !l.hidden);
      const begin = () => {
        if (!reduce) {
          stage.classList.add('is-entering', 'is-closed');
          clearTimeout(gateTimer);
          gateTimer = setTimeout(() => stage.classList.remove('is-closed'), GATE_OPEN_MS);
          readyAt = performance.now() + GATE_READY_MS;
        } else {
          readyAt = performance.now();
        }
        if (line && !intro.hidden) type(line, readyAt - performance.now());
      };
      playIntroVideo(begin);
    } else {
      const say = visibleStepSay();
      if (say && !say.classList.contains('is-done')) type(say, 300);
    }
  };
  const onClose = () => {
    videoDone = null; endIntroVideo();
    clearTimeout(gateTimer);
    stopTyping();
    speaker.stop();
    stage.classList.remove('is-entering', 'is-closed');
  };
  new MutationObserver(() => {
    const isOpen = overlay.classList.contains('open');
    if (isOpen && !wasOpen) onOpen();
    if (!isOpen && wasOpen) onClose();
    wasOpen = isOpen;
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });

  /* ---------- 开场台词：新一句出现 → 逐字 + 语音 ---------- */
  new MutationObserver(muts => {
    for (const m of muts) {
      const el = m.target;
      if (el.classList && el.classList.contains('vn-intro-line') && !el.hidden) {
        type(el, readyAt - performance.now());
      }
    }
  }).observe(intro, { attributes: true, attributeFilter: ['hidden'], subtree: true });

  // 开场结束（看完或点"跳過故事"）→ 停掉打字语音
  new MutationObserver(() => {
    if (intro.hidden) { stopTyping(); speaker.stop(); }
  }).observe(intro, { attributes: true, attributeFilter: ['hidden'] });

  // 表单出现 → 角色问第一个问题
  new MutationObserver(() => {
    if (form.hidden) return;
    const say = visibleStepSay();
    if (say) type(say, 250);
  }).observe(form, { attributes: true, attributeFilter: ['hidden'] });

  // 点台词：正在打字 → 补全；已完整 → 下一句
  intro.addEventListener('click', e => {
    const line = introLines.find(l => !l.hidden);
    if (!line) return;
    if (typingEl && typingEl === line) {
      e.stopImmediatePropagation();
      e.preventDefault();
      finish(line);
      return;
    }
    if (nextBtn && e.target.closest('.vn-intro-line')) nextBtn.click();
  }, true);
  form.addEventListener('click', e => {
    const say = e.target.closest('.vn-say');
    if (say && typingEl === say) finish(say);
  });

  /* ---------- 问题由角色说，回答像聊天 ---------- */
  let pendingEcho = '';
  const echoText = field => {
    if (field.type === 'date') {
      const [y, m, d] = field.value.split('-');
      return `${y}年${Number(m)}月${Number(d)}日`;
    }
    if (field.tagName === 'SELECT') return field.options[field.selectedIndex].textContent;
    return field.value.trim();
  };
  form.addEventListener('click', e => {
    const btn = e.target.closest('[data-next]');
    if (!btn) return;
    const field = btn.closest('.dialog-step').querySelector('input, select');
    if (field && field.value) pendingEcho = echoText(field);
  }, true);

  steps.forEach(st => {
    new MutationObserver(() => {
      if (st.hidden) return;
      const old = st.querySelector('.vn-echo');
      if (old) old.remove();
      if (pendingEcho) {
        const echo = document.createElement('div');
        echo.className = 'vn-echo';
        echo.textContent = pendingEcho;
        st.insertBefore(echo, st.firstChild);
        pendingEcho = '';
      }
      const say = st.querySelector('.vn-say');
      if (say) type(say, 200);
    }).observe(st, { attributes: true, attributeFilter: ['hidden'] });

    // 下拉改成点选气泡
    buildChips(st);
  });

  // 选项被换掉后（处境问题按服务换选项）重建气泡
  function buildChips(st) {
    const sel = st.querySelector('select');
    if (!sel) return;
    const wrap = st.querySelector('.vn-input');
    wrap.classList.add('has-chips');
    st.classList.add('is-chip-step');
    st.querySelectorAll('.vn-chips').forEach(c => c.remove());
    const chips = document.createElement('div');
    chips.className = 'vn-chips';
    [...sel.options].forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vn-chip';
      const m = opt.textContent.match(/^(.+?)（(.+)）$/);
      if (m) {
        const main = document.createElement('b'); main.textContent = m[1];
        const sub = document.createElement('small'); sub.textContent = m[2];
        b.append(main, sub);
      } else {
        b.textContent = opt.textContent;
      }
      b.addEventListener('click', () => {
        sel.value = opt.value;
        chips.querySelectorAll('.is-picked').forEach(x => x.classList.remove('is-picked'));
        b.classList.add('is-picked');
        setTimeout(() => { const n = st.querySelector('[data-next]'); if (n) n.click(); }, 220);
      });
      chips.appendChild(b);
    });
    wrap.after(chips);
  }

  /* ---------- 排盘结果：角色说一句，结果单独占版面，不再叠在输入框下 ---------- */
  if (result) {
    const sync = () => {
      const ready = !result.hidden && !!result.querySelector('.pillars');
      box.classList.toggle('is-result', ready);
      const r = result.querySelector('.host-reaction');
      if (ready && r && !r.dataset.spoken) {
        r.dataset.spoken = '1';
        speaker.say(r, r.textContent, 'zh-CN');
      }
    };
    new MutationObserver(sync).observe(result, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
    sync();
  }

  // 给 vn-match.js（合盘两人填表）复用：逐字台词、语音、补全
  window.VN = { type, finish, stop: stopTyping, speaker, typing: () => typingEl, reduce, buildChips, lip };
})();
