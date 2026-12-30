/* 每次打开出生资料弹窗都从干净状态开始：清结果、已填资料、回显、intro 行号与 pose，
   不跨服务串数据。开场计划由 vn-enhance 的 planFor 决定：
   每服务首次进入播专属开场（svc intro 1/3/4，视频只首访一次），已看过直达第一问。
   处境答案只在完整重置时回到「先不说」（新一轮对话的明确起点），
   applyVoice 换选项时保留已选值，不会中途静默重置。合盘由 vn-match.js 的 start() 重置。 */
(() => {
  const overlay = document.getElementById('birth-overlay');
  const form = document.getElementById('birth-form');
  const result = document.getElementById('chart-result');
  const intro = document.getElementById('vn-intro');
  const progress = document.getElementById('vn-progress');
  const skipBtn = document.querySelector('[data-skip-intro]');
  if (!overlay || !form || !result) return;

  let preparedAt = 0;

  /* plan: {introSeq:[1,3,4]} 播开场；plan 为 null 或 introSeq 为 null 直达第一问 */
  const reset = plan => {
    if (window.BirthSubmit && window.BirthSubmit.busy()) return; // 排盘中重开不重置，结果回来直接看
    if (window.BirthSubmit) window.BirthSubmit.invalidate();
    if (window.VN) { window.VN.cancelPending(); window.VN.speaker.stop(); window.VN.stop(); window.VN.setPose('welcome'); }
    // 1) 结果
    result.innerHTML = '';
    result.hidden = true;
    window.__chartP = null;
    // 2) 已填资料 + 处境回到默认 + chip 选中态同步
    form.reset();
    delete form.dataset.editing;
    const sit = form.elements.namedItem('situation');
    if (sit) sit.value = '先不说';
    form.querySelectorAll('.is-picked').forEach(c => c.classList.remove('is-picked'));
    if (window.VN) { window.VN.clearEchoes(); window.VN.syncChips(); }
    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = false;
    // 3) 台词框恢复
    const box = overlay.querySelector('.vn-textbox');
    if (box) { box.classList.remove('is-result'); box.scrollTop = 0; box.style.visibility = ''; }
    // 4) intro 行号纳入重置：播开场或直达第一问
    if (window.BirthFlow) {
      window.BirthFlow.resetIntro();
      if (plan && plan.introSeq) window.BirthFlow.startIntro(plan.introSeq);
      else window.BirthFlow.finishIntro();
    } else {
      if (intro) intro.hidden = true;
      if (skipBtn) skipBtn.hidden = true;
      if (progress) progress.hidden = false;
      form.hidden = false;
    }
  };

  /* 打开前准备（点击捕获阶段，弹窗还没打开时同步完成，避免闪旧状态） */
  const prepare = trigger => {
    const mode = trigger ? (trigger.dataset.birthMode === 'match' ? 'match' : 'solo')
      : (document.body.dataset.birthMode === 'match' ? 'match' : 'solo');
    const key = document.body.dataset.service
      || (trigger && window.ServiceFrame && window.ServiceFrame.appliedKey && window.ServiceFrame.appliedKey())
      || null;
    const plan = window.VN ? window.VN.planFor(key, mode) : null;
    if (window.VN && plan) window.VN.setPlan(plan);
    preparedAt = Date.now();
    if (mode === 'solo') reset(plan);
    // 合盘：vn-match.js 的 start() 按 plan 决定是否播开场并重置
    return plan;
  };

  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-open-birth]');
    if (t && !overlay.classList.contains('open')) prepare(t);
  }, true);

  // 程序化打开（无点击）兜底：刚刚被打开且没准备过，就补准备
  new MutationObserver(records => {
    const isOpen = overlay.classList.contains('open');
    const justOpened = isOpen && records.some(r => !/(^|\s)open(\s|$)/.test(r.oldValue || ''));
    // 排盘结果回来重开弹窗时不重置（2026-12-30：结果被清=跳回首页没结果）
    if (justOpened && window.__keepChartResult && Date.now() < window.__keepChartResult) { window.__keepChartResult = 0; preparedAt = Date.now(); return; }
    if (justOpened && Date.now() - preparedAt > 1000) prepare(null);
  }).observe(overlay, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  window.BirthReset = { reset, prepare };
})();
