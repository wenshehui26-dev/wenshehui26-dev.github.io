/* 出生资料弹窗：对话式 2.5D（对话状态机编排层）
   - 开场：开场视频只首访一次（视频期隐藏台词框/箭头，截 5 秒淡出），播完/点舞台跳过视频
     直接进本服务开场白逐句（svc intro 1/3/4，自动推进，点按=补全/下一句语义一致）；
     「跳过故事」直达第一问。每服务首次进入播其专属开场，已看过直达第一问。合盘开场在 vn-match.js。
   - pose：提问/开场保持 welcome 嘴型帧（配音按音量切三帧）；reading 只在排盘等待；
     重置/合盘 start/结果/失败都恢复 welcome。
   - 上一步：每问可返回改答；chip 推进加锁防双击跳题；回显保留全部已答（含称呼）。
   - 配音：点击同步栈建 AudioContext 并 resume，失败降级直放 audio 元素不吞声；
     当前服务台词预加载；error 降级无声推进；语音开关重开补播当前句。
   - 竞态：关弹窗取消全部定时器/打字/配音/视频，在途排盘由 site.js 代际校验丢弃。
   - 台词加 data-voice 播录音；data-no-voice 显式无声（不朗读）；无录音无标记才用浏览器朗读。
   - 测试：地址加 ?vn=instant 跳过动画（reduced-motion 同效）。 */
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
  const skipBtn = overlay.querySelector('[data-skip-intro]');
  const introLines = [...intro.querySelectorAll('.vn-intro-line')];
  const steps = [...form.querySelectorAll('.dialog-step')];
  const says = [...form.querySelectorAll('.vn-say')];
  introLines.forEach(l => { l.dataset.full = l.textContent.trim(); l.dataset.lang = 'zh-TW'; });
  says.forEach(l => { l.dataset.full = l.textContent.trim(); l.dataset.lang = 'zh-CN'; });
  [...introLines, ...says].forEach(l => {
    l.tabIndex = -1;
    l.setAttribute('aria-live', 'polite');
    l.setAttribute('aria-atomic', 'true');
  });

  /* ---------- safe storage（被禁不崩） ---------- */
  const store = window.SafeStore || {
    get(area, key) { try { return window[area].getItem(key); } catch (e) { return null; } },
    set(area, key, value) { try { window[area].setItem(key, value); } catch (e) { /* 忽略 */ } }
  };
  const loadSeen = () => {
    try { return new Set(JSON.parse(store.get('sessionStorage', 'vn-seen') || '[]')); } catch (e) { return new Set(); }
  };
  const seen = loadSeen(); // 'video' | 'svc:<key>' | 'match-intro'
  const markSeen = k => { seen.add(k); store.set('sessionStorage', 'vn-seen', JSON.stringify([...seen])); };

  /* ---------- 定时器登记：关弹窗一律取消 ---------- */
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const cancelTimers = () => { timers.forEach(id => clearTimeout(id)); timers.clear(); };

  /* ---------- pose + 口型帧 ---------- */
  const hostImg = document.getElementById('vn-host-img');
  /* 口型帧 2026-12-21 重做：half/open 是把嘴部贴片合成到 welcome 底图上
     （原帧整图重生成、人物左移 5px，切帧整图左右晃）。嘴外像素与底图
     完全一致，切帧只有嘴动。版本号 q5 防旧缓存。 */
  const MOUTH = ['/assets/cards/host-welcome.jpg?v=20261227q6', '/assets/cards/host-mouth-half.jpg?v=20261227q6', '/assets/cards/host-mouth-open.jpg?v=20261227q6'];
  const READING = (hostImg && hostImg.dataset.poseB) || '/assets/cards/host-reading.jpg?v=20261221q4';
  /* 口型帧不在首页预加载（3张约680KB抢首屏带宽致图片慢），打开对话时再载 */
  let mouthPreloaded=false; const preloadMouth=()=>{ if(mouthPreloaded) return; mouthPreloaded=true; mouthFrames.forEach((im,f)=>{ if(im&&f>0&&im.dataset.src) im.src=im.dataset.src; }); MOUTH.concat(READING).forEach(s=>{const i=new Image(); i.src=s;}); };
  /* 口型帧叠放：切 src 时新图未解码完浏览器继续显示旧图，160ms 切帧永远赶不上，
     嘴看起来不动。改为三帧预叠在舞台上、切 opacity，零解码延迟。 */
  const mouthFrames = [hostImg];
  if (hostImg && hostImg.parentNode) {
    [1, 2].forEach(f => {
      const im = document.createElement('img');
      im.className = 'vn-host vn-mouth-frame';
      im.dataset.src = MOUTH[f];
      im.alt = '';
      im.setAttribute('aria-hidden', 'true');
      im.style.opacity = '0';
      hostImg.after(im);
      mouthFrames[f] = im;
    });
  }
  const showFrame = f => {
    mouthFrames.forEach((im, i) => { if (im && i > 0) im.style.opacity = i === f ? '1' : '0'; });
    /* 不重置底图 src：每160ms重置会让慢网下底图反复重载、女王消失黑屏(2026-12-21录屏) */
  };
  let pose = 'welcome';
  const lip = {
    raf: 0, timer: 0, ctx: null, ctxReady: null, frame: 0, lastAt: 0, level: 0,
    chains: new WeakMap(), // audio -> {analyser}，MediaElementSource 每元素只能建一次
    set(f) {
      if (!hostImg || pose !== 'welcome' || f === this.frame) return;
      this.frame = f; showFrame(f);
    },
    restore() {
      cancelAnimationFrame(this.raf); clearInterval(this.timer);
      this.raf = this.timer = 0; this.level = 0; this.frame = 0;
      if (hostImg && pose === 'welcome') showFrame(0);
    },
    setPose(p) {
      pose = p === 'reading' ? 'reading' : 'welcome';
      cancelAnimationFrame(this.raf); clearInterval(this.timer);
      this.raf = this.timer = 0; this.level = 0; this.frame = 0;
      showFrame(0);
      if (hostImg) hostImg.src = pose === 'reading' ? READING : MOUTH[0];
      if (hostImg) hostImg.dataset.pose = pose;
    },
    pose: () => pose,
    isRouted(audio) { return this.chains.has(audio); },
    /* 点击同步栈内建 ctx 并 resume；返回 promise，播放前 await（带超时降级） */
    unlock() {
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctxReady = this.ctx.resume().catch(() => {});
        else this.ctxReady = Promise.resolve();
      } catch (e) { this.ctx = null; this.ctxReady = Promise.resolve(); }
      return this.ctxReady;
    },
    startTimer(ms) { // 说话期间定时切三帧；首帧立即切。ms:有声160,无声兜底280降频
      if (pose !== 'welcome') return;
      const interval = ms || 160;
      if (this.timer && this.interval === interval) return;
      let i = 1;
      clearInterval(this.timer);
      this.interval = interval;
      const seq = [2, 1, 2, 0];
      this.set(seq[0]);
      this.timer = setInterval(() => { this.set(seq[i++ % seq.length]); }, interval);
    },
    /* 尝试把 audio 路由进 ctx 做音量口型；ctx 没 running 就不路由（否则声音被吞），返回是否路由成功 */
    route(audio) {
      if (!this.ctx || this.ctx.state !== 'running') return false;
      try {
        let chain = this.chains.get(audio);
        if (!chain) {
          const srcNode = this.ctx.createMediaElementSource(audio);
          const analyser = this.ctx.createAnalyser();
          analyser.fftSize = 512;
          srcNode.connect(analyser); analyser.connect(this.ctx.destination);
          chain = { analyser };
          this.chains.set(audio, chain);
        }
        const buf = new Uint8Array(chain.analyser.fftSize);
        const tick = () => {
          chain.analyser.getByteTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
          const rms = Math.sqrt(sum / buf.length);
          this.level = this.level * 0.35 + rms * 0.65;
          const now = performance.now();
          if (now - this.lastAt >= 70) {
            this.set(this.level < 0.012 ? 0 : this.level < 0.04 ? 1 : 2);
            this.lastAt = now;
          }
          this.raf = requestAnimationFrame(tick);
        };
        cancelAnimationFrame(this.raf);
        tick();
        return true;
      } catch (e) { return false; }
    }
  };
  if (hostImg) hostImg.dataset.pose = 'welcome';

  /* ---------- 语音 ---------- */
  const preloaded = new Map(); // src -> Audio（预加载当前服务台词）
  /* 预加载限并发 2：一次全 load() 约 9 个 mp3 与首屏图抢带宽，
     当前句反而排队超时（2026-12-22 真机间歇无声、重测缓存命中就有声）。
     队列按传入顺序（开场句→问题句），当前句在 say() 里插队优先。 */
  const preloadQueue = [];
  let preloadActive = 0;
  const pumpPreload = () => {
    while (preloadActive < 2 && preloadQueue.length) {
      const a = preloadQueue.shift();
      if (a.dataset.queued !== '1') continue;
      a.dataset.queued = '';
      preloadActive += 1;
      let loadCounted = false;
      const doneLoad = () => { if (loadCounted) return; loadCounted = true; preloadActive -= 1; pumpPreload(); };
      a.addEventListener('canplaythrough', doneLoad, { once: true });
      a.addEventListener('error', doneLoad, { once: true });
      later(doneLoad, 8000); // 加载事件丢失也不堵队列（doneLoad 可能重复减，钳制）
      try { a.load(); } catch (e) { /* 忽略 */ }
    }
    if (preloadActive < 0) preloadActive = 0;
  };
  const preloadVoices = (list, prioritySrc) => {
    const srcs = [...(list || [])];
    if (prioritySrc) { // 当前句排到队首，已建元素也插队
      const i = srcs.indexOf(prioritySrc);
      if (i > 0) { srcs.splice(i, 1); srcs.unshift(prioritySrc); }
      const cur = preloaded.get(prioritySrc);
      if (cur && cur.dataset.queued === '1') {
        const qi = preloadQueue.indexOf(cur);
        if (qi > 0) { preloadQueue.splice(qi, 1); preloadQueue.unshift(cur); }
      }
    }
    srcs.forEach(src => {
      if (!src || preloaded.has(src)) return;
      const a = new Audio();
      a.preload = 'auto';
      a.src = src;
      a.dataset.queued = '1';
      // 预加载失败不永久标坏：移出缓存，下次需要时重建（瞬时网络错误可自愈）
      a.addEventListener('error', () => { if (preloaded.get(src) === a) preloaded.delete(src); });
      preloaded.set(src, a);
      preloadQueue.push(a);
    });
    pumpPreload();
  };
  let sayGen = 0;
  const voiceWait = document.createElement('div');
  voiceWait.textContent = '声音加载中…';
  voiceWait.style.cssText = 'position:absolute;left:50%;bottom:118px;transform:translateX(-50%);z-index:30;padding:4px 12px;border-radius:999px;background:rgba(10,8,20,.72);color:#f0c775;font-size:12px;pointer-events:none;display:none';
  overlay.appendChild(voiceWait);
  const showVoiceWait = () => { voiceWait.style.display = 'block'; };
  const hideVoiceWait = () => { voiceWait.style.display = 'none'; };
  const speaker = {
    on: store.get('localStorage', 'vn-voice') !== 'off',
    audio: null,
    currentEl: null,
    pending: false, // 自动播放被拒等点按补播中：点箭头先补播不推进
    primedEl: null, // 兼容旧引用
    el: null, // 全站唯一播放元素：每句换新元素时，未在手势内播过的元素会被
              // iOS/微信/安卓自动播放策略间歇拒绝（有的有声有的无声真凶）。
              // 同一元素在手势内播过一次后，换 src 续播全程有授权。
    ensureEl() {
      if (!this.el) { this.el = new Audio(); this.el.preload = 'auto'; }
      return this.el;
    },
    stop() {
      sayGen += 1;
      this.pending = false;
      lip.restore();
      hideVoiceWait();
      // 唯一播放元素无条件 pause：this.audio 可能已被 finish 置空/覆盖，
      // 只 pause 它会漏掉正在播的元素（关弹窗/跳过后声音停不下来真凶之一）
      [this.audio, this.el].forEach(a => { if (a) { try { a.pause(); a.muted = false; } catch (e) { /* 忽略 */ } } });
      this.audio = null;
      /* 不再 pause 全部预加载元素：它们没在播，pause 正在加载的元素在部分
         安卓浏览器会停住缓冲，下一句 play 时从零等（间歇无声帮凶）。 */
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    /* onDone：说完/失败/无声回调一次；opts.onStart(audible)：声音真出声(playing/TTS onstart)
       或确定无声时回调一次——打字与口型等它才开始，嘴声同步（2026-12-21 森林:
       嘴一直动没声音、过一会才有声音。真凶是口型不等音频加载就先动）。 */
    say(el, text, lang, onDone, opts) {
      this.stop();
      this.currentEl = el;
      const my = sayGen;
      let done = false, started = false;
      const fireStart = audible => {
        if (started || my !== sayGen) return;
        started = true;
        if (!audible) { lip.restore(); if (opts && opts.onStart) opts.onStart(false); return; }
        /* playing 事件比扬声器真出声早约 200ms（安卓/微信尤甚），
           嘴与字幕同延 200ms 再起，否则先张嘴、先出字幕后有声（2026-12-27 森林录屏） */
        later(() => {
          if (my !== sayGen || done) return;
          hideVoiceWait(); lip.startTimer(160);
          if (opts && opts.onStart) opts.onStart(true);
        }, 200);
      };
      /* 停嘴无条件：旧版挂全局 typingEl 判断，打字已结束/已切下一句时两处停嘴都落空，
         口型定时器没人清，第一段说完嘴不停（2026-12-29 森林真机）。ended/失败/超时一律停。 */
      const finish = () => { if (!done && my === sayGen) { done = true; hideVoiceWait(); lip.restore(); if (speaker.audio && !speaker.audio.ended) { try { speaker.audio.pause(); } catch (e) { /* 忽略 */ } } fireStart(false); lip.restore(); if (onDone) onDone(); } };
      /* 看门狗：配音 ended/error 都不来（网络卡顿、TTS onend 丢失）时
         对话会死等在第一句不推进（2026-12-21 录屏停 25 秒）。按字数
         估时长强制 finish，正常播完的句子不受影响。 */
      const watchdogMs = Math.min(15000, Math.max(6000, [...String(text || '')].length * 450 + 4000));
      const sayAt = Date.now();
      const armWatchdog = () => later(() => {
        if (done || my !== sayGen) return;
        if (!started && this.on && src) {
          // 等出声上限 8 秒：无限等会让声音在用户已翻篇后迟到冒出来停不下来；
          // 超时无声推进并 pause 元素，迟到声音不播
          if (Date.now() - sayAt < 8000) { armWatchdog(); return; }
          if (speaker.el) { try { speaker.el.pause(); } catch (e) { /* 忽略 */ } }
          hideVoiceWait(); finish(); return;
        }
        finish();
      }, watchdogMs);
      armWatchdog();
      const src = el.dataset.voice;
      // 不在播放前预加载全部台词：9 个 mp3 与当前句抢带宽是出声慢真凶。
      // 当前句 playing 后只预加载下两句（见 onPlaying）。
      if (!this.on) { fireStart(false); later(finish, 0); return; }
      if (src) {
        /* 间歇无声修复（2026-12-22 真机：事业第二句/运势第一句无声、重测有声）。
           旧逻辑三处叠加：①1.5 秒没出声就 pause 已缓冲的预加载元素、换新元素
           从零加载，新元素无卡顿看门狗；②pause 待决的 play() 触发 AbortError，
           catch 又重复 spawn 直放元素；③play 被拒（自动播放策略）只重试一次就
           finish() 整句无声推进。缓存命中时全程快、看不出问题。
           新逻辑：单 attempt 令牌防重复 spawn；元素有数据/在加载就不弃用；
           卡住才换新元素且新元素同样有看门狗；被拒等下一次点按在手势栈内补播；
           error 换新元素重试，不直接无声推进。最多 3 次尝试，仍失败才 finish。 */
        let attempt = 0;
        const tryPlay = a => {
          if (my !== sayGen || done || started) return;
          const myAttempt = attempt;
          this.audio = a;
          const onPlaying = () => { if (myAttempt === attempt) { speaker.pending = false; a.muted = false;
            if (started) lip.startTimer(160); // 卡顿恢复出声，嘴跟着恢复（fireStart 只触发一次）
            fireStart(true);
            const order = [...introLines, ...says].map(e => e.dataset.voice).filter(Boolean);
            const i = order.indexOf(src); if (i >= 0) preloadVoices(order.slice(i + 1, i + 3));
          } }; // 真出声才动嘴
          const onEnded = () => { cleanup(); lip.restore(); if (myAttempt === attempt) finish(); };
          const onError = () => { cleanup(); lip.restore(); if (myAttempt === attempt) retry('error'); };
          /* 卡顿/暂停立即停嘴：声音停了嘴还动是真机投诉原话。waiting=缓冲断流，pause=被停。 */
          const onWaiting = () => { if (myAttempt === attempt && started && !done) lip.restore(); };
          const onPause = () => { if (myAttempt === attempt && started && !done && !a.ended) lip.restore(); };
          const cleanup = () => {
            a.removeEventListener('playing', onPlaying);
            a.removeEventListener('ended', onEnded);
            a.removeEventListener('error', onError);
            a.removeEventListener('waiting', onWaiting);
            a.removeEventListener('pause', onPause);
          };
          a.addEventListener('playing', onPlaying);
          a.addEventListener('ended', onEnded);
          a.addEventListener('error', onError);
          a.addEventListener('waiting', onWaiting);
          a.addEventListener('pause', onPause);
          // 未加载完不设 currentTime：对 readyState 0 的元素 seek 会触发重载
          if (a.readyState > 0 && a.currentTime > 0) { try { a.currentTime = 0; } catch (e) { /* 忽略 */ } }
          if (a.readyState < 2 && a.networkState === 0) { try { a.load(); } catch (e) { /* 忽略 */ } }
          const p = a.play();
          if (p && p.catch) p.catch(err => {
            if (my !== sayGen || done || started || myAttempt !== attempt) return; // 自己 pause 的 AbortError 不重复 spawn
            if (err && err.name === 'NotAllowedError') {
              // 自动播放被拒：等用户下一次点按，在手势栈内补播同一句（仍在本句时）
              speaker.pending = true;
              const onGesture = () => {
                document.removeEventListener('pointerdown', onGesture, true);
                if (my === sayGen && !done && !started && myAttempt === attempt) tryPlay(a);
              };
              document.addEventListener('pointerdown', onGesture, true);
              later(() => document.removeEventListener('pointerdown', onGesture, true), 20000);
              return;
            }
            retry('rejected');
          });
          /* 卡顿看门狗：正在加载（networkState=2）绝不重试——旧版每 2.5 秒 retry 里
             load() 把已缓冲数据清零重下，慢网永远缓冲不完、整句无声（2026-12-29 真机）。
             只有没在加载且没数据才重试；有数据没播起来再 play() 一次。 */
          const stallCheck = () => later(() => {
            if (my !== sayGen || done || started || myAttempt !== attempt) return;
            if (a.readyState >= 2) { const p2 = a.play(); if (p2 && p2.catch) p2.catch(() => {}); }
            else if (a.networkState === 2) stallCheck(); // 还在下载，等它，不清缓冲
            else retry('stall');
          }, 2500);
          stallCheck();
        };
        const retry = why => {
          if (my !== sayGen || done || started) return;
          attempt += 1;
          if (attempt > 2) { // 3 次仍失败：不无声推进，等下一次点按在手势栈内重播本句
            speaker.pending = true;
            const onGesture = () => {
              document.removeEventListener('pointerdown', onGesture, true);
              if (my === sayGen && !done && !started) { attempt = 0; speaker.pending = false; tryPlay(speaker.ensureEl()); }
            };
            document.addEventListener('pointerdown', onGesture, true);
            return;
          }
          later(() => { if (my === sayGen && !done && !started) { const a = speaker.ensureEl(); a.muted = false; if (a.readyState === 0 && a.networkState !== 2) { try { a.load(); } catch (e) {} } tryPlay(a); } }, why === 'stall' ? 0 : 400);
        };
        const a = speaker.ensureEl();
        a.muted = false;
        if (a.src !== new URL(src, location.href).href) a.src = src;
        tryPlay(a); // 同一已授权元素换 src 续播，每句都有授权
        return;
      }
      if (el.hasAttribute('data-no-voice')) { fireStart(false); later(finish, 0); return; } // 显式无声：不朗读,嘴降频跟打字
      if (!('speechSynthesis' in window)) { fireStart(false); later(finish, 0); return; }
      const lg = lang || el.dataset.lang || 'zh-CN';
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lg; u.rate = 0.95; u.pitch = 1.12;
      u.onerror = ev => {
        if (ev.error && !/^(canceled|interrupted)$/.test(ev.error)) { sndBtn.style.opacity = '.4'; sndBtn.title = '此浏览器的朗读暂时不可用'; }
        finish();
      };
      const norm = v => v.lang.replace('_', '-').toLowerCase();
      const voices = window.speechSynthesis.getVoices();
      const v = voices.find(x => norm(x) === lg.toLowerCase()) || voices.find(x => norm(x).startsWith('zh'));
      if (v) u.voice = v;
      u.onstart = () => fireStart(true); // TTS 真出声才动嘴
      u.onend = finish;
      window.speechSynthesis.speak(u);
    }
  };
  document.addEventListener('pointerdown', e => {
    if (e.target.closest('[data-close-birth],[data-skip-intro]')) { speaker.stop(); stopTyping(); return; } // 关/跳过立即停声，不等 MutationObserver
    if (e.target.closest('[data-open-birth]')) preloadMouth();
    lip.unlock();
    const a = speaker.ensureEl();
    /* 预热只在对话未打开时做，且标记立即置位：旧版对话中点按（paused 的加载间隙）
       也会把唯一元素 muted=true 再 play，竞态下整句被静音、嘴动没声；
       primed 只在 play 成功后置位，被打断就每次点按重复静音（2026-12-29 真机无声帮凶）。 */
    if (!a.dataset.primed && a.paused && !speaker.pending && !overlay.classList.contains('open')) {
      a.dataset.primed = '1';
      a.muted = true;
      if (!a.src) a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      const p = a.play();
      if (p && p.then) p.then(() => { a.muted = false; }).catch(() => { a.muted = false; });
      else a.muted = false;
    }
  }, true);
  const sndBtn = document.createElement('button');
  sndBtn.type = 'button';
  sndBtn.className = 'vn-sound';
  sndBtn.setAttribute('aria-label', '语音开关');
  const paintSnd = () => { sndBtn.textContent = speaker.on ? '🔊' : '🔇'; sndBtn.setAttribute('aria-pressed', speaker.on ? 'true' : 'false'); };
  paintSnd();
  sndBtn.addEventListener('click', e => {
    e.stopPropagation();
    speaker.on = !speaker.on;
    store.set('localStorage', 'vn-voice', speaker.on ? 'on' : 'off');
    paintSnd();
    if (!speaker.on) { speaker.stop(); return; }
    lip.unlock();
    // 重开补播当前句
    const el = currentLineEl();
    if (el) speaker.say(el, el.dataset.full || el.textContent.trim(), el.dataset.lang);
  });
  overlay.appendChild(sndBtn);
  if (!('speechSynthesis' in window) && !document.querySelector('[data-voice]')) sndBtn.style.display = 'none';

  /* ---------- 逐字台词（约 35ms/字，不锁输入） ---------- */
  let typeTimer = null, token = 0, typingEl = null, typeState = null;
  const markDone = el => {
    el.classList.remove('is-typing');
    el.classList.add('is-done');
    el.setAttribute('aria-live', 'polite'); // 打完才播报整句，避免逐字刷屏
  };
  const stopTyping = () => { clearTimeout(typeTimer); token += 1; typingEl = null; };
  const finishTyping = el => {
    const st = typeState;
    stopTyping();
    el.textContent = el.dataset.full; markDone(el);
    if (st && st.el === el) st.markTyped(); // 点按补全后，配音说完仍可自动推进
  };
  /* onDone 在「打字完成且配音结束」后回调（开场自动推进）；问题步不用 */
  const type = (el, delay, onDone) => {
    stopTyping();
    const my = token;
    const full = el.dataset.full || el.textContent.trim();
    el.dataset.full = full;
    el.classList.remove('is-done');
    el.setAttribute('aria-live', 'off');
    let typed = false, spoken = false, fired = false;
    const maybeDone = () => {
      if (typed && spoken && !fired) { fired = true; lip.restore(); if (onDone) onDone(); }
    };
    typeState = { el, markTyped: () => { typed = true; maybeDone(); } };
    const speak = onStart => speaker.say(el, full, el.dataset.lang, () => {
      spoken = true;
      lip.restore(); // 声音结束嘴就停，无条件（旧版挂 typingEl 判断会落空）
      maybeDone();
    }, { onStart });
    /* 推进兜底：配音回调丢失也不死等，超时视为说完自动推进 */
    const armSpokenFallback = () => later(() => {
      if (my !== token || spoken) return;
      if (speaker.on && el.dataset.voice) { armSpokenFallback(); return; } // 配音还在播/等补播，不自动推进杀声
      spoken = true; maybeDone();
    }, Math.min(16000, Math.max(7000, [...full].length * 450 + 5000)));
    armSpokenFallback();
    if (reduce) {
      el.textContent = full; markDone(el); typed = true;
      typeTimer = setTimeout(() => { if (my === token) speak(); }, Math.max(0, delay || 0));
      return;
    }
    const chars = [...full];
    let n = 0, begun = false;
    typingEl = el;
    el.textContent = '';
    el.classList.add('is-typing');
    const tick = () => {
      if (my !== token) return;
      n += 1;
      el.textContent = chars.slice(0, n).join('');
      if (n >= chars.length) { typingEl = null; markDone(el); typed = true; maybeDone(); return; }
      typeTimer = setTimeout(tick, /[，。！？、…—]/.test(chars[n - 1]) ? 90 : 35);
    };
    const begin = () => { // 声音出声(或确定无声/超时)才打字,嘴声同步开始
      if (begun || my !== token || typed) return;
      begun = true;
      tick();
    };
    typeTimer = setTimeout(() => {
      if (my !== token) return;
      speak(() => begin());
      /* 字幕不先跑：配音未出声就等，只给加载反馈不打字。
         旧版 1200ms 超时先打字，字幕出来等一下才有话音（2026-12-27 森林录屏真凶）。
         配音失败/超时由 say 的 finish→fireStart(false) 放行打字，不会死等。 */
      later(() => { if (!begun && my === token && speaker.on && el.dataset.voice) showVoiceWait(); }, 600);
    }, Math.max(0, delay || 0));
  };

  /* ---------- 回显：保留全部已答（含称呼），上一步时撤掉正在改的那条 ---------- */
  const echoesBox = document.createElement('div');
  echoesBox.className = 'vn-echoes';
  echoesBox.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:flex-end';
  echoesBox.hidden = true;
  form.insertBefore(echoesBox, form.firstChild);
  const echoes = new Map(); // step -> text
  const renderEchoes = () => {
    echoesBox.innerHTML = '';
    [...echoes.keys()].sort((a, b) => a - b).forEach(k => {
      const d = document.createElement('div');
      d.className = 'vn-echo';
      d.dataset.echoStep = k;
      d.textContent = echoes.get(k);
      echoesBox.appendChild(d);
    });
    echoesBox.hidden = echoes.size === 0;
  };
  const setEcho = (step, text) => {
    if (text) echoes.set(step, text); else echoes.delete(step);
    renderEchoes();
  };
  const clearEchoes = fromStep => {
    [...echoes.keys()].forEach(k => { if (fromStep === undefined || k >= fromStep) echoes.delete(k); });
    renderEchoes();
  };
  const echoTextOf = field => {
    if (!field) return '';
    if (field.type === 'date' && field.value) {
      const [y, m, d] = field.value.split('-');
      return `${y}年${Number(m)}月${Number(d)}日`;
    }
    if (field.tagName === 'SELECT') {
      const o = field.options[field.selectedIndex];
      return o ? o.textContent : '';
    }
    return field.value.trim();
  };
  document.addEventListener('birth:answered', e => {
    const idx = e.detail && e.detail.index;
    const st = steps[idx];
    if (st) setEcho(idx, echoTextOf(st.querySelector('input, select')));
  });

  /* ---------- 上一步 + 改完直接排盘（JS 注入，不改 index.html） ---------- */
  const prevBtnStyle = 'align-self:flex-start;min-height:36px;padding:6px 14px;border-radius:999px;border:1px solid #ffffff33;background:transparent;color:#ffffffcc;font-size:13px;cursor:pointer';
  steps.forEach((st, i) => {
    if (i > 0) {
      const prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'vn-prev';
      prev.textContent = '‹ 上一步';
      prev.style.cssText = prevBtnStyle;
      prev.addEventListener('click', () => {
        cancelChipTimers();
        speaker.stop();
        clearEchoes(i - 1); // 正在改的这条先撤，改完重新回显；之前的保留
        if (window.BirthFlow) window.BirthFlow.showStep(i - 1);
      });
      st.appendChild(prev);
    }
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'vn-edit-submit';
    editBtn.textContent = '改好了，重新排盘';
    editBtn.style.cssText = 'min-height:42px;border-radius:999px;border:1px solid #e8b04b;background:#e8b04b;color:#2a1a05;font-weight:700;cursor:pointer';
    editBtn.hidden = true;
    editBtn.addEventListener('click', () => { form.requestSubmit(); });
    st.appendChild(editBtn);
  });
  const syncEditBtns = () => {
    const editing = form.dataset.editing === '1';
    form.querySelectorAll('.vn-edit-submit').forEach(b => { b.hidden = !editing; });
  };
  new MutationObserver(syncEditBtns).observe(form, { attributes: true, attributeFilter: ['data-editing'] });

  /* ---------- 点选气泡（chip）：推进加锁防双击 ---------- */
  const chipTimers = new Set();
  function cancelChipTimers() { chipTimers.forEach(id => clearTimeout(id)); chipTimers.clear(); }
  function buildChips(st) {
    // 日期步是年/月/日三个下拉，不能转 chip：转了只剩年份一面墙，月日被藏起来没法选
    if (st.querySelector('input[type="date"], .vn-date')) return;
    const sel = st.querySelector('select');
    if (!sel) return;
    const wrap = st.querySelector('.vn-input');
    if (wrap) wrap.classList.add('has-chips');
    st.classList.add('is-chip-step');
    st.querySelectorAll('.vn-chips').forEach(c => c.remove());
    const chips = document.createElement('div');
    chips.className = 'vn-chips';
    [...sel.options].forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vn-chip';
      b.dataset.value = opt.value;
      b.setAttribute('aria-pressed', sel.value === opt.value ? 'true' : 'false');
      if (sel.value === opt.value && opt.value !== '先不说' && opt.value !== '不指定' && opt.value !== 'unknown') b.classList.add('is-picked');
      const m = opt.textContent.match(/^(.+?)（(.+)）$/);
      if (m) {
        const main = document.createElement('b'); main.textContent = m[1];
        const sub = document.createElement('small'); sub.textContent = m[2];
        b.append(main, sub);
      } else {
        b.textContent = opt.textContent;
      }
      const pick = () => {
        if (st.dataset.advancing === '1') return; // 防双击跳题
        st.dataset.advancing = '1';
        sel.value = opt.value;
        chips.querySelectorAll('.is-picked').forEach(x => { x.classList.remove('is-picked'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('is-picked');
        b.setAttribute('aria-pressed', 'true');
        const id = setTimeout(() => {
          chipTimers.delete(id);
          delete st.dataset.advancing;
          const n = st.querySelector('[data-next]');
          if (n) n.click();
        }, 220);
        chipTimers.add(id);
      };
      b.addEventListener('pointerdown', pick); // 第一下即选中，不被 hover/位移吞掉
      b.addEventListener('click', pick);
      chips.appendChild(b);
    });
    if (wrap) wrap.after(chips); else st.appendChild(chips);
  }
  steps.forEach(buildChips);
  const syncChips = () => steps.forEach(st => {
    delete st.dataset.advancing;
    buildChips(st);
  });

  /* ---------- 开场视频：只首访一次，打开弹窗才加载（不 preload=auto） ---------- */
  stage.insertAdjacentHTML('beforeend',
    '<div class="vn-gate" aria-hidden="true"><i class="vn-door vn-door-l"></i><i class="vn-door vn-door-r"></i></div>');
  const introVideo = document.createElement('video');
  introVideo.className = 'vn-intro-video';
  introVideo.muted = true; introVideo.defaultMuted = true; introVideo.playsInline = true;
  introVideo.setAttribute('playsinline', ''); introVideo.setAttribute('aria-hidden', 'true');
  introVideo.preload = 'none';
  introVideo.poster = '/assets/cards/hero-bazi.jpg?v=20261221q4'; // 视频没播出来时不黑屏 // 页面加载不下载，首访打开弹窗才设 src
  introVideo.hidden = true;
  stage.appendChild(introVideo);
  const VIDEO_SRC = '/assets/video/queen-intro-hd.mp4?v=2';
  const VIDEO_MAX_MS = 5000; // 10 秒原片截到转身+星盘出现处淡出，首访总开场约 15 秒内
  let videoPlaying = false, videoDone = null, videoTimers = [];
  const clearVideoTimers = () => { videoTimers.forEach(id => clearTimeout(id)); videoTimers = []; };
  const endIntroVideo = (runDone = true) => {
    if (!videoPlaying) return;
    videoPlaying = false;
    clearVideoTimers();
    introVideo.pause();
    introVideo.hidden = true;
    introVideo.style.opacity = '';
    stage.classList.remove('has-intro-video');
    box.style.visibility = ''; // 恢复台词框与箭头
    const done = videoDone; videoDone = null;
    if (runDone && done) done();
  };
  const playIntroVideo = done => {
    if (reduce) { done(); return; }
    videoPlaying = true; videoDone = done;
    if (!introVideo.getAttribute('src')) introVideo.src = VIDEO_SRC;
    introVideo.hidden = false;
    introVideo.style.transition = 'opacity .35s ease';
    introVideo.style.opacity = '0'; // 未真播放前不盖舞台:女王静态图保持可见,不黑屏
    stage.classList.add('has-intro-video');
    try { introVideo.currentTime = 0; } catch (e) { /* 未加载时忽略 */ }
    const p = introVideo.play();
    if (p && p.catch) p.catch(() => endIntroVideo()); // 自动播放被拦/加载失败 → 直接进开场白
    videoTimers.push(setTimeout(() => { introVideo.style.opacity = '0'; }, VIDEO_MAX_MS - 350));
    videoTimers.push(setTimeout(() => endIntroVideo(), VIDEO_MAX_MS));
    videoTimers.push(setTimeout(() => { // 卡顿兜底：2.5 秒还没动静就进开场白
      if (videoPlaying && introVideo.currentTime < 0.1 && !introVideo.ended) endIntroVideo();
    }, 2500));
  };
  introVideo.addEventListener('playing', () => { if (videoPlaying) { introVideo.style.opacity = '1'; box.style.visibility = 'hidden'; } });
  introVideo.addEventListener('ended', () => endIntroVideo());
  introVideo.addEventListener('error', () => endIntroVideo());
  stage.addEventListener('click', () => { if (videoPlaying) endIntroVideo(); }); // 点舞台跳过视频，进开场白

  /* ---------- 开场编排 ---------- */
  let plan = null;        // {mode, key, introSeq|null, video, matchIntro}
  let planAt = 0;
  let introAutoTimer = null;
  const cancelIntroAuto = () => { if (introAutoTimer) { clearTimeout(introAutoTimer); introAutoTimer = null; } };

  const planFor = (key, mode) => {
    if (mode === 'match') return { mode, key: 'match', introSeq: null, video: false, matchIntro: !seen.has('match-intro') };
    const k = key || 'bazi';
    const firstSvc = !seen.has('svc:' + k);
    return {
      mode: 'solo', key: k,
      introSeq: firstSvc ? [1, 3] : null,       // 每服务首次进入播专属开场 1/3/4
      video: false, // 2026-12-22 森林:八字页闪——开场视频盖舞台黑闪,停用,静态女王图
      matchIntro: false
    };
  };
  const setPlan = p => { plan = p; planAt = Date.now(); return p; };

  const currentLineEl = () => {
    if (!overlay.classList.contains('open')) return null;
    if (document.body.dataset.birthMode === 'match') {
      const mf = document.getElementById('match-form');
      const st = mf && [...mf.querySelectorAll('.dialog-step')].find(s => !s.hidden);
      const introEl = mf && mf.querySelector('.vm-intro-line:not([hidden])');
      return introEl || (st && st.querySelector('.vn-say')) || null;
    }
    if (!intro.hidden) return introLines.find(l => !l.hidden) || null;
    const st = steps.find(s => !s.hidden);
    return (st && st.querySelector('.vn-say')) || null;
  };

  const speakIntroLine = line => {
    if (!line) return;
    cancelIntroAuto();
    type(line, 0, () => { // 说完自动推进下一句
      cancelIntroAuto();
      introAutoTimer = setTimeout(() => advanceIntro(), speaker.on ? 250 : 700);
    });
  };
  const advanceIntro = () => {
    cancelIntroAuto();
    if (!window.BirthFlow) return;
    const line = window.BirthFlow.nextIntro(); // null = 已进第一问（birth:step 会读题）
    if (line) speakIntroLine(line);
  };
  const skipIntro = () => { // 跳过故事直达第一问
    cancelIntroAuto();
    endIntroVideo(false);
    stopTyping();
    speaker.stop();
    if (window.BirthFlow) window.BirthFlow.finishIntro();
  };
  if (skipBtn) skipBtn.addEventListener('click', () => {
    if (document.body.dataset.birthMode === 'match') return; // 合盘跳过由 vn-match.js 处理
    skipIntro();
  });
  // 点台词/箭头语义一致：正在打字 → 补全；已完整 → 下一句
  const introTap = () => {
    if (speaker.pending) return; // 这一下点按先补播当前句，不推进杀掉声音
    const line = introLines.find(l => !l.hidden);
    if (!line || intro.hidden) return;
    if (typingEl === line) { finishTyping(line); return; }
    speaker.stop();
    advanceIntro();
  };
  intro.addEventListener('click', e => {
    if (e.target.closest('[data-intro-next]') || e.target.closest('.vn-intro-line')) introTap();
  });
  form.addEventListener('click', e => {
    const say = e.target.closest('.vn-say');
    if (say && typingEl === say) finishTyping(say);
  });
  // 每问出现 → 角色读题（上一步/改答同样重读）；输入不锁，打字期可答
  document.addEventListener('birth:step', () => {
    if (!overlay.classList.contains('open') || document.body.dataset.birthMode === 'match') return;
    if (form.hidden) return;
    const st = steps.find(s => !s.hidden);
    const say = st && st.querySelector('.vn-say');
    if (say) type(say, 0);
  });

  /* ---------- 打开 / 关闭 ---------- */
  let wasOpen = false;
  const startSolo = () => {
    const p = (plan && Date.now() - planAt < 5000) ? plan : setPlan(planFor(
      (window.ServiceFrame && window.ServiceFrame.appliedKey && window.ServiceFrame.appliedKey()) || document.body.dataset.service || null, 'solo'));
    lip.setPose('welcome');
    preloadVoices([introLines[1], introLines[3]].map(el => el && el.dataset.voice).filter(Boolean)); // 只预加载开场前两句，不抢当前句带宽
    if (p.introSeq) {
      markSeen('svc:' + p.key);
      const begin = () => {
        const line = window.BirthFlow ? window.BirthFlow.currentIntroLine() : introLines.find(l => !l.hidden);
        speakIntroLine(line);
      };
      if (p.video) { markSeen('video'); playIntroVideo(begin); }
      else begin();
    } else {
      // 已看过开场：直达第一问（session-reset 已 reset 到第一问）
      const st = steps.find(s => !s.hidden);
      const say = st && st.querySelector('.vn-say');
      if (say) type(say, 0);
    }
  };
  const onOpen = () => {
    // 让 session-reset 的 prepare（同批 MutationObserver）先跑完再开始说话
    queueMicrotask(() => {
      if (!overlay.classList.contains('open')) return;
      if (document.body.dataset.birthMode === 'match') return; // 合盘由 vn-match.js 接管
      startSolo();
    });
  };
  const onClose = () => {
    cancelTimers();
    cancelChipTimers();
    cancelIntroAuto();
    endIntroVideo(false);
    stopTyping();
    speaker.stop();
    lip.setPose('welcome');
    stage.classList.remove('is-entering', 'is-closed');
    if (window.BirthSubmit) window.BirthSubmit.invalidate(); // 在途排盘回写作废
    plan = null;
  };
  new MutationObserver(() => {
    const isOpen = overlay.classList.contains('open');
    if (isOpen && !wasOpen) onOpen();
    if (!isOpen && wasOpen) onClose();
    wasOpen = isOpen;
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });

  /* 点击同步栈：解锁 AudioContext + 预加载当前服务台词（service-frame 的捕获监听先换台词） */
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-open-birth]');
    if (!t) return;
    lip.unlock(); plan = null;
    if (t.dataset.birthMode === 'match') {
      preloadVoices([0, 1, 2, 3, 4, 5, 6, 7].map(i => '/assets/voice/match-' + i + '.mp3?v=20261219c'));
    } else {
      // 点击栈内把开场第一句装进唯一播放元素提前缓冲，出声不等网络
      const first = introLines[1] && introLines[1].dataset.voice;
      if (first) { const a = speaker.ensureEl(); if (a.paused && a.src !== new URL(first, location.href).href) { a.src = first; try { a.load(); } catch (e) { /* 忽略 */ } } }
      preloadVoices([introLines[3]].map(el => el && el.dataset.voice).filter(Boolean));
    }
  }, true);

  /* 焦点陷阱：Tab 只在弹窗内可见控件间循环 */
  overlay.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !overlay.classList.contains('open')) return;
    const focusables = [...overlay.querySelectorAll('button, input, select, [tabindex="0"]')]
      .filter(el => !el.hidden && !el.disabled && el.offsetParent !== null && !el.closest('[hidden]'));
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- 排盘结果：点评配音 + 再看一次/返回 ---------- */
  if (result) {
    const sync = () => {
      const ready = !result.hidden && !!result.querySelector('.pillars');
      // loading/失败时也保持结果版面，不把表单闪回来
      box.classList.toggle('is-result', !result.hidden && (ready || !!result.textContent.trim()));
      if (!ready) return;
      lip.setPose('welcome');
      const r = result.querySelector('.host-reaction');
      if (r && !r.dataset.spoken) {
        r.dataset.spoken = '1';
        r.setAttribute('aria-live', 'polite');
        speaker.say(r, r.textContent, 'zh-CN');
      }
      if (!result.querySelector('.vn-result-actions')) {
        const actions = document.createElement('div');
        actions.className = 'vn-result-actions';
        actions.style.cssText = 'display:flex;gap:8px;margin-top:12px';
        actions.innerHTML =
          '<button type="button" data-result-act="again" style="flex:1;min-height:42px;border-radius:999px;border:1px solid #e8b04b66;background:transparent;color:#f0c775;cursor:pointer">再看一次</button>'
          + '<button type="button" data-result-act="back" style="flex:1;min-height:42px;border-radius:999px;border:1px solid #e8b04b;background:#e8b04b;color:#2a1a05;font-weight:700;cursor:pointer">返回首页</button>';
        result.appendChild(actions);
      }
    };
    new MutationObserver(sync).observe(result, { attributes: true, attributeFilter: ['hidden'], childList: true, subtree: true });
    result.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-result-act]');
      if (!b) return;
      speaker.stop();
      if (b.dataset.resultAct === 'again') {
        if (window.BirthReset) window.BirthReset.reset(null); // 同服务重开：状态干净、直达第一问
      } else if (window.BirthDialog) window.BirthDialog.goHome(); // 结果页返回直达首页，不绕回介绍页
    });
    sync();
  }

  // 给 vn-match.js / session-reset.js 复用
  window.VN = {
    type, finish: finishTyping, stop: stopTyping, speaker, typing: () => typingEl, reduce,
    buildChips, syncChips, lip,
    setPose: p => lip.setPose(p), pose: () => pose,
    unlockAudio: () => lip.unlock(),
    preloadVoices, setEcho, clearEchoes, echoes: () => new Map(echoes),
    planFor, setPlan, markSeen, seen: () => new Set(seen),
    currentLineEl, cancelPending: () => { cancelTimers(); cancelChipTimers(); cancelIntroAuto(); }
  };

  // P1-10 iOS 键盘兜底：visualViewport 收缩时把弹窗高度贴合可见区，输入框不被键盘盖
  if (window.visualViewport) {
    const fitViewport = () => {
      const o = document.getElementById('birth-overlay');
      if (!o || !o.classList.contains('open')) return;
      o.style.height = window.visualViewport.height + 'px';
      const active = document.activeElement;
      if (active && o.contains(active) && /INPUT|SELECT|TEXTAREA/.test(active.tagName)) {
        active.scrollIntoView({ block: 'nearest' });
      }
    };
    window.visualViewport.addEventListener('resize', fitViewport);
    window.visualViewport.addEventListener('scroll', fitViewport);
  }
})();
