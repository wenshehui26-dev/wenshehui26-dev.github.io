/* 每次打开出生资料弹窗都从头开始：上一次已经出过结果，就清掉结果和已填的资料，回到第一问。
   原因：openBirth() 只负责打开，不清状态。从另一个服务再进来，会直接看到上一个服务的结果和上一个人的资料。
   只处理单人流程；合盘流程自己有 start() 重置。开场故事不重播，直接问第一个问题。 */
(() => {
  const overlay = document.getElementById('birth-overlay');
  const form = document.getElementById('birth-form');
  const result = document.getElementById('chart-result');
  const intro = document.getElementById('vn-intro');
  const progress = document.getElementById('vn-progress');
  const skipBtn = document.querySelector('[data-skip-intro]');
  if (!overlay || !form || !result) return;

  const steps = [...form.querySelectorAll('.dialog-step')];
  const dots = [...document.querySelectorAll('#vn-progress [data-dot]')];
  const hasResult = () => !result.hidden && !!result.querySelector('.pillars');

  const reset = () => {
    // 1) 结果
    result.innerHTML = '';
    result.hidden = true;
    window.__chartP = null;
    // 2) 已填的资料
    form.reset();
    form.querySelectorAll('.is-picked').forEach(c => c.classList.remove('is-picked'));
    // 3) 回到第一问；开场故事已经看过，不重播
    if (intro) intro.hidden = true;
    if (skipBtn) skipBtn.hidden = true;
    if (progress) progress.hidden = false;
    form.hidden = false;
    steps.forEach((s, i) => { s.hidden = i !== 0; const e = s.querySelector('.vn-echo'); if (e) e.remove(); });
    dots.forEach((d, i) => { d.classList.toggle('is-active', i === 0); d.classList.remove('is-done'); });
    // 4) 文字太长的结果框滚回顶部
    const box = overlay.querySelector('.vn-textbox');
    if (box) { box.classList.remove('is-result'); box.scrollTop = 0; }
  };

  // 用变更记录的旧值判断"刚刚被打开"：关闭和重开发生在同一个瞬间时，只看最终状态会漏掉
  new MutationObserver(records => {
    const isOpen = overlay.classList.contains('open');
    const justOpened = isOpen && records.some(r => !/(^|\s)open(\s|$)/.test(r.oldValue || ''));
    if (justOpened && document.body.dataset.birthMode !== 'match' && hasResult()) reset();
  }).observe(overlay, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  window.BirthReset = { reset };
})();
