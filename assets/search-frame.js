/* 搜寻面板（替换原来的浏览器自带输入框）。
   只搜站内的服务（名称、标签、简介、适合谁、关键词）和分类；点结果直接进对应服务页或分类。
   找不到就如实说没有，并列出现有的主题。不搜命盘内容，不联网。 */
(() => {
  const SF = window.ServiceFrame, HF = window.HomeFrame;
  if (!SF || !SF.SERVICES) { console.warn('[search-frame] ServiceFrame 未加载，搜寻保持原样'); return; }

  // 搜寻用的同义词（只增加能搜到的词，不改页面上的任何文案）
  const KW = {
    bazi:    ['命理', '命盘', '八字', '入门', '日主', '天赋', '十神'],
    career:  ['事业', '工作', '职业', '职场', '升职', '跳槽', '转行', '创业', '大运'],
    year:    ['运势', '年运', '流年', '今年', '明年', '太岁', '年度'],
    heart:   ['感情', '爱情', '恋爱', '配偶', '桃花', '单身', '伴侣'],
    timing:  ['缘分', '桃花', '时机', '相遇', '人际', '流年'],
    match:   ['合盘', '两人', '情侣', '夫妻', '关系', '相处', '对象', '配对'],
    wealth:  ['财运', '财富', '赚钱', '理财', '投资', '收入', '金钱', '正财', '偏财'],
    path:    ['职涯', '职业', '人生', '转折', '大运', '十年', '时间线', '方向'],
    balance: ['五行', '平衡', '成长', '缺', '木', '火', '土', '金', '水']
  };
  const HOT = ['八字', '事业', '运势', '感情', '财运', '合盘', '五行'];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, '');
  const hl = (text, terms) => {
    if (!terms.length) return esc(text);
    const re = new RegExp('(' + terms.map(reEsc).join('|') + ')', 'gi');
    return String(text).split(re).map((p, i) => (i % 2 ? '<mark>' + esc(p) + '</mark>' : esc(p))).join('');
  };

  /* ---------- 匹配 ---------- */
  const scoreFields = (fields, terms) => {
    let total = 0;
    for (const t of terms) {
      let best = 0;
      for (const [txt, w] of fields) if (norm(txt).includes(t)) best = Math.max(best, w);
      if (!best) return 0;               // 每个词都得命中，否则不算
      total += best;
    }
    return total;
  };
  const search = q => {
    const terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const svc = Object.keys(SF.SERVICES).map((key, i) => {
      const s = SF.SERVICES[key];
      const sc = terms.length ? scoreFields([[s.title, 5], [s.tag, 3], [(KW[key] || []).join(' '), 3], [s.glyph, 2], [s.lead, 1], [(s.fit || []).join(' '), 1]], terms) : 1;
      return { kind: 'svc', key, i, sc, title: s.title, sub: s.tag + ' · ' + s.lead };
    }).filter(r => r.sc > 0).sort((a, b) => b.sc - a.sc || a.i - b.i);
    const cats = (HF && HF.CATS ? HF.CATS : []).filter(c => c.k !== 'home').map((c, i) => {
      const sc = terms.length ? scoreFields([[c.t, 5], [c.d || '', 1]], terms) : 0;
      return { kind: 'cat', key: c.k, i, sc, title: c.t, sub: c.empty ? '还在准备中' : (c.d || '') };
    }).filter(r => r.sc > 0).sort((a, b) => b.sc - a.sc || a.i - b.i);
    return { terms, svc, cats };
  };

  /* ---------- 面板 ---------- */
  const root = document.createElement('div');
  root.id = 'sf-search'; root.className = 'sf-search'; root.hidden = true;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', '搜寻');
  root.innerHTML = '<div class="sf-backdrop" data-sf-close></div><div class="sf-sheet">'
    + '<div class="sf-bar"><input class="sf-input" type="search" enterkeyhint="search" autocomplete="off" placeholder="搜寻命理主题，例如：事业、桃花、合盘" aria-label="搜寻关键词">'
    + '<button class="sf-cancel" type="button" data-sf-close>取消</button></div>'
    + '<div class="sf-chips" aria-label="常搜"></div><div class="sf-body" aria-live="polite"></div>'
    + '<p class="sf-note">只搜站内的服务与分类，不搜命盘内容。</p></div>';
  document.body.appendChild(root);
  const input = root.querySelector('.sf-input'), body = root.querySelector('.sf-body'), chips = root.querySelector('.sf-chips');
  chips.innerHTML = HOT.map(w => `<button type="button" class="sf-chip" data-sf-fill="${esc(w)}">${esc(w)}</button>`).join('');

  const item = (r, terms) => `<li><button type="button" class="sf-item" data-sf-kind="${r.kind}" data-sf-key="${esc(r.key)}">`
    + `<span class="sf-kind">${r.kind === 'svc' ? '服务' : '分类'}</span>`
    + `<b>${hl(r.title, terms)}</b><small>${hl(r.sub, terms)}</small><i aria-hidden="true">›</i></button></li>`;
  const list = (rows, terms) => '<ul class="sf-list">' + rows.map(r => item(r, terms)).join('') + '</ul>';

  const render = () => {
    const q = input.value.trim();
    const { terms, svc, cats } = search(q);
    if (!q) {
      body.innerHTML = '<h3 class="sf-h">全部服务</h3>' + list(svc, []);
      return;
    }
    if (!svc.length && !cats.length) {
      const all = search('').svc;
      body.innerHTML = `<p class="sf-empty">没有找到「${esc(q)}」相关的内容。</p><h3 class="sf-h">目前可以看的主题</h3>` + list(all, []);
      return;
    }
    body.innerHTML = (svc.length ? '<h3 class="sf-h">服务</h3>' + list(svc, terms) : '')
      + (cats.length ? '<h3 class="sf-h">分类</h3>' + list(cats, terms) : '');
  };

  let composing = false, opener = null;
  const open = () => {
    opener = document.activeElement;
    input.value = '';
    render();
    root.hidden = false;
    document.body.classList.add('sf-open');
    input.focus({ preventScroll: true });
  };
  const close = () => {
    if (root.hidden) return;
    root.hidden = true;
    document.body.classList.remove('sf-open');
    if (opener && opener.focus) { try { opener.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
  };

  /* ---------- 事件 ---------- */
  // 捕获阶段拦住原来的"弹出浏览器输入框"
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-open-search]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    open();
  }, true);
  root.addEventListener('click', e => {
    if (e.target.closest('[data-sf-close]')) { close(); return; }
    const chip = e.target.closest('[data-sf-fill]');
    if (chip) { input.value = chip.dataset.sfFill; render(); input.focus({ preventScroll: true }); return; }
    const it = e.target.closest('.sf-item');
    if (!it) return;
    const { sfKind: kind, sfKey: key } = it.dataset;
    close();
    if (kind === 'svc') SF.open(key);
    else if (kind === 'cat' && HF) HF.setCat(key);
  });
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; render(); });
  input.addEventListener('input', () => { if (!composing) render(); });   // 拼音输入中途不搜，避免闪"没有结果"
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) close(); });

  window.SearchFrame = { open, close, search, KW };
})();
