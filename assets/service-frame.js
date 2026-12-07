/* 服务落地页骨架。点服务卡 / 榜单行 → 进该服务的单屏页；页内底部按钮 → 进入出生资料流程。
   地址会变成 #s-xxx，手机返回键能退回；刷新带着 #s-xxx 也能直接打开。
   不使用 requestAnimationFrame。 */
(() => {
  const SERVICES = {
    bazi:    { tag: '命盘入门', title: '八字命盘解读', glyph: '八字', img: 'bazi-guide.jpg', acc: '#ffd230', lead: '用五行的视角，整理你的天赋与节奏。', fit: ['第一次接触八字', '想先看懂自己的命盘底色'] },
    career:  { tag: '职涯方向', title: '事业方向分析', glyph: '山',   img: 'career.jpg',     acc: '#7fb2ff', lead: '找到适合发挥的方向与步调。',         fit: ['面对职业选择', '想知道自己适合怎样的节奏'] },
    year:    { tag: '年度指引', title: '今年运势指引', glyph: '年',   img: 'year.jpg',       acc: '#ff8fab', lead: '整理今年的机会、提醒与选择。',       fit: ['年底盘点', '想为新的一年做准备'] },
    heart:   { tag: '关系探索', title: '感情命盘',     glyph: '心',   img: 'heart.jpg',      acc: '#ff7aa2', lead: '看见你在关系中的需要与魅力。',       fit: ['感情里反复遇到同样的困扰', '想先看懂自己'] },
    timing:  { tag: '桃花节奏', title: '缘分时机',     glyph: '缘',   img: 'timing.jpg',     acc: '#b794ff', lead: '理解人际缘分与情感流动。',           fit: ['在意相遇的时机', '想了解自己的人际节奏'] },
    match:   { tag: '两人合盘', title: '关系合盘',     glyph: '双',   img: 'match.jpg',      acc: '#8fb4ff', lead: '从彼此的五行看相处方式。',           fit: ['想了解和某个人的相处方式', '需要两个人的出生资料'], mode: 'match', cta: '开始合盘' },
    wealth:  { tag: '财运方向', title: '财富节奏',     glyph: '金',   img: 'wealth.jpg',     acc: '#ffc04a', lead: '认识你的资源与累积方式。',           fit: ['想理解自己的理财节奏', '面对收入或投入的取舍'] },
    path:    { tag: '人生方向', title: '职涯命盘',     glyph: '路',   img: 'path.jpg',       acc: '#6ee0b4', lead: '从性格优势出发，整理下一步。',       fit: ['处在转折期', '想把优势看清楚'] },
    balance: { tag: '五行平衡', title: '平衡与成长',   glyph: '木',   img: 'balance.jpg',    acc: '#8be28a', lead: '让内在力量找到合适的位置。',         fit: ['想了解五行的强弱', '希望找到调整的方向'] }
  };
  // 卡片标题 / 榜单行标题 → 服务
  const BY_TITLE = {
    '八字命盘解读': 'bazi', '事业方向分析': 'career', '今年运势指引': 'year', '感情命盘': 'heart', '缘分时机': 'timing',
    '关系合盘': 'match', '财富节奏': 'wealth', '职涯命盘': 'path', '平衡与成长': 'balance',
    '五行合盘': 'match', '关系与缘分': 'heart', '年度运势指南': 'year'
  };
  const SOLO_GET = ['你的四柱八字与日主', '格局、空亡与日柱十二运', '起运与大运走向'];
  // 每个服务在命盘基础之外追加的专项（与 result-modules.js 一一对应）
  const EXTRA = {
    bazi:    { get: '十神分布：哪一类力量多、哪一类少', basis: '天干与地支藏干里各类十神的个数' },
    career:  { get: '事业倾向、命盘格局、当前十年的节奏', basis: '十神分布、命盘格局、当前十年大运的十神' },
    year:    { get: '今年（年底时含明年）的流年提示', basis: '流年天干对日主的十神，流年地支与日支、生肖的合冲害' },
    heart:   { get: '配偶宫、配偶星、日支关系与桃花', basis: '日支的十神、配偶星个数、日支与其他地支的合冲害、桃花位' },
    timing:  { get: '桃花位与流年缘分信号、下一步大运', basis: '桃花位、流年地支与日支的合、下一步大运' },
    wealth:  { get: '财星结构、食伤与比劫提醒、大运里的财星', basis: '财星、食伤、比劫的个数，大运天干里的财星' },
    path:    { get: '八步大运的十年节奏时间线', basis: '八步大运天干对日主的十神' },
    balance: { get: '五行个数、缺与偏多、小建议', basis: '天干与地支本气的五行个数' }
  };
  const MATCH_GET = ['两个人的四柱并排对照', '日主五行：比和、相生或相克', '日支的合、冲、害，以及五行互补'];

  /* ---------- 构建页面 ---------- */
  const page = document.createElement('div');
  page.className = 'svc-page'; page.id = 'svc-page'; page.hidden = true;
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-labelledby', 'svc-title');
  page.innerHTML =
    '<div class="svc-art"><div class="svc-photo"></div><i class="svc-glyph" aria-hidden="true"></i>'
    + '<button class="svc-back" type="button" aria-label="返回">‹</button></div>'
    + '<div class="svc-body"><span class="svc-tag"></span><h2 id="svc-title"></h2><p class="svc-lead"></p>'
    + '<ul class="svc-fit"></ul>'
    + '<div class="svc-get"><strong>现在你会得到</strong><ul></ul><small class="svc-note"></small></div></div>'
    + '<div class="svc-foot"><button class="svc-cta" type="button" data-open-birth>开始分析</button>'
    + '<small>出生资料只用于排盘计算，排盘接口不保存个人资料。仅供自我探索参考。</small></div>';
  document.body.appendChild(page);
  const $ = s => page.querySelector(s);
  const cta = $('.svc-cta');

  let curKey = null;
  const birthOpen = () => { const o = document.getElementById('birth-overlay'); return !!(o && o.classList.contains('open')); };

  const fill = key => {
    const s = SERVICES[key];
    curKey = key;
    page.style.setProperty('--acc', s.acc);
    page.style.setProperty('--svc-photo', `url('/assets/cards/${s.img}')`);
    page.dataset.key = key;
    $('.svc-tag').textContent = s.tag;
    $('#svc-title').textContent = s.title;
    $('.svc-lead').textContent = s.lead;
    $('.svc-glyph').textContent = s.glyph;
    $('.svc-fit').innerHTML = '';
    s.fit.forEach(t => { const li = document.createElement('li'); li.textContent = t; $('.svc-fit').appendChild(li); });
    const get = $('.svc-get ul'); get.innerHTML = '';
    (s.mode === 'match' ? MATCH_GET : SOLO_GET.concat(EXTRA[key] ? [EXTRA[key].get] : [])).forEach(t => { const li = document.createElement('li'); li.textContent = t; get.appendChild(li); });
    $('.svc-note').textContent = s.mode === 'match'
      ? '两个人各填一次出生资料，对照结果由固定规则计算，不调用 AI。'
      : EXTRA[key] ? `依据：${EXTRA[key].basis}。由固定规则推出，不调用 AI，仅供自我探索参考。` : '';
    cta.textContent = s.cta || '开始分析';
    if (s.mode === 'match') cta.dataset.birthMode = 'match'; else delete cta.dataset.birthMode;
    $('.svc-body').scrollTop = 0;
  };

  const show = key => {
    fill(key);
    page.hidden = false;
    document.body.classList.add('svc-open');
    document.body.dataset.service = key;
    cta.focus({ preventScroll: true });
  };
  const hide = () => {
    page.hidden = true;
    document.body.classList.remove('svc-open');
    delete document.body.dataset.service;
    curKey = null;
  };
  const open = key => {
    if (!SERVICES[key]) return;
    show(key);
    history.pushState({ svc: key }, '', '#s-' + key);
  };
  const close = () => {
    if (page.hidden) return;
    if (history.state && history.state.svc) history.back();
    else { hide(); history.replaceState(null, '', location.pathname + location.search); }
  };

  /* ---------- 入口：卡片 / 榜单行（捕获阶段拦截，先于旧的"全部进表单"逻辑） ---------- */
  document.addEventListener('click', e => {
    if (page.contains(e.target)) return;                     // 页内按钮放行（底部按钮要走原来的出生资料入口）
    const el = e.target.closest('.service-card, .rank-row');
    if (!el) return;
    const t = (el.querySelector('strong') || {}).textContent;
    const key = BY_TITLE[(t || '').trim()];
    if (!key) { console.warn('[service-frame] 认不出的服务卡标题：', t); return; }   // 认不出的卡片，保持原行为（直接进出生资料）
    e.preventDefault(); e.stopImmediatePropagation();
    open(key);
  }, true);

  page.querySelector('.svc-back').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !page.hidden && !birthOpen()) close(); });
  addEventListener('popstate', e => {
    const k = e.state && e.state.svc;
    if (k && SERVICES[k]) show(k); else if (!page.hidden) hide();
  });

  /* ---------- 视差：指针带动顶图和字符（直接写样式，不用 rAF） ---------- */
  page.querySelector('.svc-art').addEventListener('pointermove', e => {
    const r = e.currentTarget.getBoundingClientRect();
    page.style.setProperty('--sx', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
    page.style.setProperty('--sy', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
  }, { passive: true });

  /* ---------- 刷新或分享链接：带 #s-xxx 直接打开 ---------- */
  const m = /^#s-([a-z]+)$/.exec(location.hash);
  if (m && SERVICES[m[1]]) { show(m[1]); history.replaceState({ svc: m[1] }, '', location.hash); }

  window.ServiceFrame = { open, close, SERVICES, BY_TITLE };
})();
