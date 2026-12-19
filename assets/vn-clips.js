/* 出生资料弹窗：角色视频（动画）。
   两段循环视频交叉淡入淡出：v6=托腮微笑（说话/提问），v5=低头看命盘（"我看一下哦"那句）。
   视频加载失败或系统开了"减少动态效果"时，保持原来的静态图。 */
(() => {
  const overlay = document.getElementById('birth-overlay');
  const stage = overlay && overlay.querySelector('.vn-stage');
  const img = document.getElementById('vn-host-img');
  const intro = document.getElementById('vn-intro');
  const form = document.getElementById('birth-form');
  if (!overlay || !stage || !img) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const CLIPS = {
    host: '/assets/video/host_loop_v6.mp4?v=20261219c',
    look: '/assets/video/host_loop_v5.mp4?v=20261219c'
  };

  const wrap = document.createElement('div');
  wrap.className = 'vn-clips';
  const make = () => {
    const v = document.createElement('video');
    v.className = 'vn-clip';
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.preload = 'auto';
    return v;
  };
  const vids = [make(), make()];
  vids.forEach(v => wrap.appendChild(v));
  img.after(wrap);

  let cur = -1, curName = '', failed = false, seq = 0;

  const setClip = (name) => {
    if (failed || !CLIPS[name] || name === curName) return;
    curName = name;
    const my = ++seq;
    const nextIdx = cur === 0 ? 1 : 0;
    const nv = vids[nextIdx];
    const ov = cur >= 0 ? vids[cur] : null;
    const swap = () => {
      if (my !== seq) return;
      nv.classList.add('is-on');
      stage.classList.add('has-clip');
      if (ov) {
        ov.classList.remove('is-on');
        setTimeout(() => { if (my === seq) ov.pause(); }, 520);
      }
      cur = nextIdx;
    };
    nv.onerror = () => { failed = true; stage.classList.remove('has-clip'); };
    nv.loop = name !== 'look';
    nv.src = CLIPS[name];
    nv.currentTime = 0;
    const p = nv.play();
    // 视频真正开始播放后才切换；被浏览器拦截自动播放时，保留静态图
    if (p && p.then) p.then(swap).catch(() => {});
    else swap();
  };

  const stopAll = () => {
    seq += 1;
    vids.forEach(v => { v.pause(); v.classList.remove('is-on'); });
    stage.classList.remove('has-clip');
    cur = -1; curName = '';
  };

  // 弹窗打开 → 开始播；关闭 → 全部停掉，不占 CPU
  let wasOpen = false;
  new MutationObserver(() => {
    const isOpen = overlay.classList.contains('open');
    if (isOpen && !wasOpen) setClip('host');
    if (!isOpen && wasOpen) stopAll();
    wasOpen = isOpen;
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });

  // 开场台词：第 3 句"我看一下哦……"换成低头看命盘的画面，其余回到托腮微笑
  if (intro) {
    new MutationObserver(muts => {
      for (const m of muts) {
        const el = m.target;
        if (el.classList && el.classList.contains('vn-intro-line') && !el.hidden) {
          setClip(el.dataset.intro === '2' ? 'look' : 'host');
        }
      }
    }).observe(intro, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  }

  // 开场结束（看完或点"跳過故事"）→ 回到托腮微笑，开始提问
  if (intro) {
    new MutationObserver(() => { if (intro.hidden) setClip('host'); })
      .observe(intro, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (form) {
    new MutationObserver(() => { if (!form.hidden) setClip('host'); })
      .observe(form, { attributes: true, attributeFilter: ['hidden'] });
  }
})();
