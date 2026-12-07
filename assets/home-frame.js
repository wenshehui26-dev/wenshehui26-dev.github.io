/* 首页骨架脚本。不依赖 requestAnimationFrame（后台标签页会被暂停）。 */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const main = $('.home-main');
  if (!main) return;

  /* ===== 1. 分类标签：7 个，真筛选 ===== */
  const CATS = [
    { k: 'home',   t: '首页' },
    { k: 'general', t: '综合',     d: '八字命盘、事业方向与年度指引的综合解读。' },
    { k: 'love',   t: '恋爱',     d: '感情、缘分与关系里的自己。' },
    { k: 'wealth', t: '财运',     d: '财富节奏、事业与人生方向。' },
    { k: 'match',  t: '合盘',     d: '把两个人的盘放在一起看，从五行与日支看相处方式。' },
    { k: 'redo',   t: '复合',     d: '', empty: true },
    { k: 'family', t: '婚姻·家庭', d: '', empty: true }
  ];
  // 每个区块在哪些分类里显示
  const SECTIONS = [
    ['.hero-section', 'home'],
    ['#fortune',      'home general'],
    ['#love',         'home love match'],
    ['#matching',     'home general match'],
    ['.reviews-section', 'home'],
    ['#wealth',       'home wealth'],
    ['#faq',          'home general love wealth match redo family']
  ].map(([sel, cats]) => ({ el: $(sel), cats: cats.split(' ') })).filter(s => s.el);

  const nav = $('.topic-nav');
  if (nav) {
    nav.innerHTML = CATS.map(c => `<a href="#c-${c.k}" data-cat="${c.k}"${c.k === 'home' ? ' class="active"' : ''}>${c.t}</a>`).join('');
  }
  const head = document.createElement('div');
  head.className = 'cat-head'; head.hidden = true;
  const empty = document.createElement('section');
  empty.className = 'cat-empty'; empty.hidden = true;
  main.prepend(head); main.append(empty);

  const setCat = (k, { scroll = true, writeHash = true } = {}) => {
    const cat = CATS.find(c => c.k === k) || CATS[0];
    main.dataset.cat = cat.k;
    $$('.topic-nav a').forEach(a => {
      const on = a.dataset.cat === cat.k;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    SECTIONS.forEach(s => s.el.classList.toggle('is-cat-hidden', !s.cats.includes(cat.k)));
    const isHome = cat.k === 'home';
    head.hidden = isHome;
    if (!isHome) head.innerHTML = `<h1>${cat.t}</h1>${cat.d ? `<p>${cat.d}</p>` : ''}`;
    empty.hidden = !cat.empty;
    if (cat.empty) {
      empty.innerHTML = `<strong>「${cat.t}」还在准备中</strong><p>这一类的内容还没有上线，先看看其他分类。</p>`
        + '<div class="cat-empty-go"><a href="#c-match" data-cat="match">去看合盘</a><a href="#c-love" data-cat="love">去看恋爱</a></div>';
    }
    if (writeHash) history.replaceState(null, '', isHome ? location.pathname + location.search : '#c-' + cat.k);
    if (scroll) window.scrollTo(0, 0);
    // 当前标签滚到可见位置
    const cur = $('.topic-nav a.active');
    if (cur && nav) nav.scrollLeft = Math.max(0, cur.offsetLeft - (nav.clientWidth - cur.offsetWidth) / 2);
    syncHero();
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-cat]');
    if (!a) return;
    e.preventDefault();
    setCat(a.dataset.cat);
  });
  addEventListener('hashchange', () => {
    const m = /^#c-([a-z]+)$/.exec(location.hash);
    if (m) setCat(m[1], { writeHash: false });
  });

  /* ===== 2. 轮播：真实张数 ===== */
  const track = $('.featured-track');
  const dotsBox = $('.hero-dots');
  const pad = n => String(n).padStart(2, '0');
  let heroCards = [];
  const buildHero = () => {
    if (!track || !dotsBox) return;
    heroCards = $$('.featured-card', track);
    const n = heroCards.length;
    dotsBox.innerHTML = heroCards.map((_, i) => `<i${i === 0 ? ' class="selected"' : ''}></i>`).join('')
      + `<span><b class="cur">${pad(1)}</b> <b>/</b> ${pad(n)}</span>`;
  };
  const heroIndex = () => {
    if (heroCards.length < 2) return 0;
    const step = heroCards[1].offsetLeft - heroCards[0].offsetLeft;
    if (step <= 0) return 0;
    return Math.max(0, Math.min(heroCards.length - 1, Math.round(track.scrollLeft / step)));
  };
  function syncHero() {
    if (!track || !dotsBox || !heroCards.length) return;
    const i = heroIndex();
    $$('i', dotsBox).forEach((d, k) => d.classList.toggle('selected', k === i));
    const cur = $('.cur', dotsBox); if (cur) cur.textContent = pad(i + 1);
  }
  buildHero();
  if (track) track.addEventListener('scroll', syncHero, { passive: true });

  /* ===== 3. 今日运势：金色气泡 + 月杯 ===== */
  const fab = $('.fab-fortune');
  const fabWrap = $('.fab-wrap');
  if (fab) {
    const cup = (rot, tx, ty, flat) => `<g transform="translate(${tx} ${ty}) rotate(${rot}) scale(.75)"><path d="M-17 7C-11 -9 11 -9 17 7C9 1 -9 1 -17 7Z" fill="url(#${flat ? 'fcFlat' : 'fcRound'})" stroke="#9a3a22" stroke-width="1.4" stroke-linejoin="round"/></g>`;
    fab.innerHTML = '<svg viewBox="0 0 54 30" aria-hidden="true"><defs>'
      + '<linearGradient id="fcFlat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d7a"/><stop offset="1" stop-color="#d9543a"/></linearGradient>'
      + '<radialGradient id="fcRound" cx=".35" cy=".25" r=".95"><stop offset="0" stop-color="#ffd9c4"/><stop offset=".4" stop-color="#f2805c"/><stop offset="1" stop-color="#bf3f27"/></radialGradient></defs>'
      + cup(-14, 14, 15, true) + cup(166, 40, 14, false) + '</svg><span class="fab-label">今日运势</span>';
  }

  /* ===== 4. 底栏 + 气泡：往下滚收起，往上滚或回到顶部展开 ===== */
  const bar = $('.bottom-nav');
  let lastY = window.scrollY;
  const setCompact = on => {
    if (bar) bar.classList.toggle('is-compact', on);
    if (fabWrap) fabWrap.classList.toggle('is-compact', on);
  };
  const onScroll = () => {
    const y = window.scrollY, dy = y - lastY;
    if (y < 40) setCompact(false);
    else if (dy > 6) setCompact(true);
    else if (dy < -6) setCompact(false);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });

  /* ===== 初始：按地址里的 #c-xxx 进入对应分类 ===== */
  const m = /^#c-([a-z]+)$/.exec(location.hash);
  setCat(m ? m[1] : 'home', { scroll: false, writeHash: false });

  window.HomeFrame = { setCat, setCompact, CATS };
})();
