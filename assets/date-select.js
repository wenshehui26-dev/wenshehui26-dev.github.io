/* 出生日期：年 / 月 / 日 三个下拉。
   原因：手机上原生日期框默认停在"今天"，要选到 1990 年得往回点几百下月份箭头。
   做法：原来的 <input type="date"> 留在页面里当数据源（表单提交、回显、合盘都照旧读它的值），
   只是看不见；用户选年月日，脚本把结果写回它。程序改了它的值（重置、测试），下拉会跟着变。 */
(() => {
  const NOW = new Date();
  const TY = NOW.getFullYear(), TM = NOW.getMonth() + 1, TD = NOW.getDate();
  const MIN_Y = 1901;                       // 排盘接口支持的最早年份
  const pad = n => String(n).padStart(2, '0');
  const daysIn = (y, m) => new Date(y || 2000, m, 0).getDate();   // 年份没选时按闰年算，2 月先给 29 天

  const enhance = src => {
    if (src.dataset.dsDone) return;
    const wrap = src.closest('.vn-input');
    if (!wrap) return;                      // 只处理对话里的日期框
    src.dataset.dsDone = '1';
    src.classList.add('vn-date-src');
    src.tabIndex = -1;
    src.setAttribute('aria-hidden', 'true');

    const mkSel = (label, ph) => {
      const s = document.createElement('select');
      s.setAttribute('aria-label', label);
      s.add(new Option(ph, '', true, true));
      return s;
    };
    const ys = mkSel('出生年份', '年'), ms = mkSel('出生月份', '月'), ds = mkSel('出生日', '日');
    for (let y = TY; y >= MIN_Y; y--) ys.add(new Option(y + '年', String(y)));
    for (let m = 1; m <= 12; m++) ms.add(new Option(m + '月', String(m)));

    const box = document.createElement('div'); box.className = 'vn-date';
    const err = document.createElement('p'); err.className = 'vn-date-err'; err.setAttribute('role', 'alert'); err.hidden = true;
    box.append(ys, ms, ds, err);
    wrap.appendChild(box);
    const showErr = t => { err.textContent = t || ''; err.hidden = !t; };

    const fillDays = () => {
      const y = +ys.value || 0, m = +ms.value || 0;
      const max = m ? daysIn(y, m) : 31;
      const keep = +ds.value || 0;
      while (ds.options.length > 1) ds.remove(1);
      for (let d = 1; d <= max; d++) ds.add(new Option(d + '日', String(d)));
      ds.value = keep && keep <= max ? String(keep) : '';
    };
    fillDays();

    let busy = false;                       // 我们自己改 src 的值时，不要再反过来改下拉
    const push = () => {
      const y = +ys.value, m = +ms.value, d = +ds.value;
      let v = '';
      if (y && m && d) {
        const future = y > TY || (y === TY && (m > TM || (m === TM && d > TD)));
        if (future) showErr('出生日期不能晚于今天'); else { v = y + '-' + pad(m) + '-' + pad(d); showErr(''); }
      } else showErr('');
      busy = true;
      src.value = v;
      src.dispatchEvent(new Event('input', { bubbles: true }));
      src.dispatchEvent(new Event('change', { bubbles: true }));
      busy = false;
    };
    const pull = (force) => {
      const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(src.value || '');
      if (mt) {
        ys.value = String(+mt[1]); ms.value = String(+mt[2]); fillDays(); ds.value = String(+mt[3]);
      } else if (force || !(ys.value && ms.value && ds.value)) {
        ys.value = ''; ms.value = ''; fillDays(); ds.value = '';
      }
      showErr('');
    };

    ys.addEventListener('change', () => { fillDays(); push(); });
    ms.addEventListener('change', () => { fillDays(); push(); });
    ds.addEventListener('change', push);
    src.addEventListener('input', () => { if (!busy) pull(); });
    src.addEventListener('change', () => { if (!busy) pull(); });

    // 程序清空 / 重置了日期（合盘重新开始、再次打开资料对话）→ 下拉跟着回到空白
    if (src.form) src.form.addEventListener('reset', () => setTimeout(() => pull(true), 0));
    const step = src.closest('.dialog-step');
    if (step) new MutationObserver(() => { if (!step.hidden) pull(); }).observe(step, { attributes: true, attributeFilter: ['hidden'] });
    const ov = document.getElementById('birth-overlay');
    if (ov) new MutationObserver(() => { if (ov.classList.contains('open')) setTimeout(() => pull(true), 0); }).observe(ov, { attributes: true, attributeFilter: ['class'] });
    pull();
  };

  // 没选完就点"继续"：原来的校验弹的是浏览器自带的气泡，日期框藏起来后看不到，这里改成明确的提示
  document.addEventListener('click', e => {
    const btn = e.target.closest && e.target.closest('.vn-next');
    if (!btn) return;
    const step = btn.closest('.dialog-step');
    const src = step && step.querySelector('input.vn-date-src');
    if (!src) return;
    if (!src.value) { const sel = step.querySelectorAll('.vn-date select'); if (sel.length === 3 && sel[0].value && sel[1].value && sel[2].value) { sel[2].dispatchEvent(new Event('change', { bubbles: true })); } }
    if (src.value) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const err = step.querySelector('.vn-date-err');
    if (err && err.hidden) { err.textContent = '请先选好出生的年、月、日'; err.hidden = false; }
  }, true);

  const scan = () => document.querySelectorAll('.vn-input input[type="date"]').forEach(enhance);
  scan();
  new MutationObserver(ms => {
    if (ms.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) scan();
  }).observe(document.body, { childList: true, subtree: true });
})();
