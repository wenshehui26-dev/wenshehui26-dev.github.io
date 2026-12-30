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
    // 「复合」「婚姻·家庭」还没有内容，先不显示标签；有内容时把条目加回这里
  ];
  // 每个区块在哪些分类里显示
  const SECTIONS = [
    ['.hero-section', 'home'],
    ['#fortune',      'home general'],
    ['#love',         'home love match'],
    ['#matching',     'home general match'],
    ['.reviews-section', 'home'],
    ['#wealth',       'home wealth'],
    ['#faq',          'home general love wealth match']
  ].map(([sel, cats]) => ({ el: $(sel), cats: cats.split(' ') })).filter(s => s.el);

  const nav = $('.topic-nav');
  if (nav) {
    nav.innerHTML = CATS.map(c => c.k === 'match' ? '<a href="./qimen.html">奇门</a>' : `<a href="#c-${c.k}" data-cat="${c.k}"${c.k === 'home' ? ' class="active"' : ''}>${c.t}</a>`).join('');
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
    $$('.card-track').forEach(tr => { tr.scrollLeft = 0; }); // 分类切换后横滑回首卡,防恋爱01卡在屏外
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

  /* ===== 3. 今日状态盒子（2026-12-30 森林澄清：内容要跟今日有关，每日自动变） =====
     按当天干支日生成：状态一句话 + 适合 / 避开 + 幸运色 / 方位。
     口径只说阶段节奏，不承诺吉凶。锚点经排盘接口核对：2026-12-30 = 戊寅日（六十甲子序 14）。 */
  const fab = $('.fab-fortune');
  const fabWrap = $('.fab-wrap');
  if (fab) {
    const STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
    const now = new Date();
    const dayMs = 86400000;
    const diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 30)) / dayMs);
    const idx = ((14 + diff) % 60 + 60) % 60;
    const stem = STEMS[idx % 10], branch = BRANCHES[idx % 12];
    const EL = '木木火火土土金金水水'[idx % 10];
    const BY_EL = {
      '木': { line: '像新芽顶开土，适合把想法往前推一步。', good: '定计划·开口谈', avoid: '闷头硬扛', color: '青绿', dir: '东方' },
      '火': { line: '火气正旺，表达和露面都更容易被看见。', good: '发布·见人·表态', avoid: '冲动回话', color: '朱红', dir: '南方' },
      '土': { line: '节奏偏稳，适合把手头的事一件件收尾。', good: '整理·复盘', avoid: '临时改方向', color: '明黄', dir: '中央' },
      '金': { line: '思路清爽，适合做取舍和把话说清楚。', good: '谈条件·做决定', avoid: '拖泥带水', color: '月白', dir: '西方' },
      '水': { line: '水主流动，适合收集信息、慢慢想通一件事。', good: '学习·打听·写作', avoid: '急着下结论', color: '深蓝', dir: '北方' }
    };
    const c = BY_EL[EL];
    const week = '日一二三四五六'[now.getDay()];
    fab.setAttribute('aria-label', '今日状态：' + stem + branch + '日，点开看今日指引');
    fab.innerHTML = '<span class="fab-head"><svg viewBox="0 0 30 30" aria-hidden="true">'
      + '<path d="M21.5 19.8A9.5 9.5 0 1 1 10.2 8.5a7.6 7.6 0 1 0 11.3 11.3Z" fill="#f0c775"/>'
      + '<circle cx="21" cy="8" r="2.4" fill="#e5484d"/></svg>'
      + '<b>今日状态</b><small>' + (now.getMonth() + 1) + '/' + now.getDate() + ' 周' + week + '·' + stem + branch + '日</small></span>'
      + '<span class="fab-line">' + c.line + '</span>'
      + '<span class="fab-meta">适合 ' + c.good + ' · 避开 ' + c.avoid + '</span>'
      + '<span class="fab-meta">幸运色 ' + c.color + ' · 方位 ' + c.dir + ' <i>点开细看 →</i></span>';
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
