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
  // 结果页里，除八字外的服务都把命盘基础收进折叠区；落地页如实写成一条
  const BASE_FOLDED = '命盘基础：四柱、日主、大运（收在结果下方，点开查看）';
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
    + '<small>资料只用于排盘与解读，不含姓名发送给 AI。详情见隐私权政策。仅供自我探索参考。</small></div>';
  document.body.appendChild(page);
  const $ = s => page.querySelector(s);
  const cta = $('.svc-cta');

  let curKey = null;
  let svcPushed = false; // 本页条目是否由我们 push（返回首页时算 history 深度）
  const birthOpen = () => { const o = document.getElementById('birth-overlay'); return !!(o && o.classList.contains('open')); };

  const fill = key => {
    const s = SERVICES[key];
    curKey = key;
    page.style.setProperty('--acc', s.acc);
    page.style.setProperty('--svc-photo', `url('/assets/cards/${s.img}?v=20261221q4')`);
    page.dataset.key = key;
    $('.svc-tag').textContent = s.tag;
    $('#svc-title').textContent = s.title;
    $('.svc-lead').textContent = s.lead;
    $('.svc-glyph').textContent = s.glyph;
    $('.svc-fit').innerHTML = '';
    s.fit.forEach(t => { const li = document.createElement('li'); li.textContent = t; $('.svc-fit').appendChild(li); });
    const get = $('.svc-get ul'); get.innerHTML = '';
    (s.mode === 'match' ? MATCH_GET : key === 'bazi' ? SOLO_GET.concat(EXTRA.bazi ? [EXTRA.bazi.get] : []) : (EXTRA[key] ? [EXTRA[key].get, BASE_FOLDED] : SOLO_GET)).forEach(t => { const li = document.createElement('li'); li.textContent = t; get.appendChild(li); });
    $('.svc-note').textContent = s.mode === 'match'
      ? '两个人各填一次出生资料，对照结果由固定规则计算，不调用 AI。'
      : EXTRA[key] ? `依据：${EXTRA[key].basis}。命盘由规则排定，解读由 AI 生成，仅供自我探索参考。` : '';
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
    svcPushed = false;
  };
  const open = key => {
    if (!SERVICES[key]) return;
    show(key);
    history.pushState({ svc: key }, '', '#s-' + key);
    svcPushed = true;
  };
  const close = () => {
    if (page.hidden) return;
    if (history.state && history.state.svc) history.back();
    else { hide(); history.replaceState(null, '', location.pathname + location.search); }
  };


  /* ---------- 各服务自己的开场台词（点"开始分析"后，角色开口说的话） ----------
     intro 的 1 / 3 / 4 号句和第一问按服务替换；0 号（招呼）、2 号（"我看一下哦……"）、
     时辰 / 性别 / 称呼三问是通用的，保持不变。八字和合盘用原来的台词。
     开场白和问句都用简体。每句台词对应一个录音：/assets/voice/ 下的 intro-N、q-N、svc-<服务>-intro-N、svc-<服务>-ask。 */
  const VOICE = {
    career:  { title: '事业方向分析', intro: { 1: '工作上的事，想到什么就说什么，不用绷着。', 3: '哎，让我先看看，你适合什么样的节奏。', 4: '来，我们一起看看，你适合走哪条路。' }, ask: '想看看你适合怎样的事业节奏吗？先告诉我，你是哪天出生的？' },
    year:    { title: '今年运势指引', intro: { 1: '这一年过得怎么样？我们一起把它理一理。', 3: '哎，让我先看看，你今年走到哪一步了。', 4: '来，我们一起看看今年的运势吧。' }, ask: '想看看你今年的节奏吗？先告诉我，你是哪天出生的？' },
    heart:   { title: '感情命盘', intro: { 1: '感情的事，慢慢说就好，我在这儿听着。', 3: '哎，让我看看，你在感情里是什么样子。', 4: '来，我们一起看看你的感情命盘。' }, ask: '想看看你在感情里的样子吗？先告诉我，你是哪天出生的？' },
    timing:  { title: '缘分时机', intro: { 1: '想知道缘分什么时候来，是不是？别急，慢慢聊。', 3: '哎，让我看看你的缘分节奏。', 4: '来，我们一起看看，你的缘分落在哪个节点。' }, ask: '想看看你的缘分节奏吗？先告诉我，你是哪天出生的？' },
    wealth:  { title: '财富节奏', intro: { 1: '钱财的事不用不好意思，想怎么问就怎么问。', 3: '哎，让我看看你和钱之间的节奏。', 4: '来，我们一起看看你的财富节奏吧。' }, ask: '想看看你和财富的节奏吗？先告诉我，你是哪天出生的？' },
    path:    { title: '职涯命盘', intro: { 1: '人生走到哪个路口，都可以说给我听。', 3: '哎，让我看看，你的优势藏在哪里。', 4: '来，我们一起看看你人生的方向。' }, ask: '想把自己的优势看清楚吗？先告诉我，你是哪天出生的？' },
    balance: { title: '平衡与成长', intro: { 1: '今天想聊聊自己的状态，也很好，放轻松。', 3: '哎，让我看看你身上的五行，哪边多，哪边少。', 4: '来，我们一起看看你的五行平衡。' }, ask: '想看看你的五行偏向吗？先告诉我，你是哪天出生的？' }
  };
  /* 处境问题（称呼前一问）：按服务分组，选项点选、可选「先不说」跳过，无自由输入、无健康选项。
     答案只放表单变量（页面内存），经 ai-reading.js 的 notes 通道发给 AI；合盘不走单人表单，不出现此问。
     首页直接排盘与八字/运势/平衡用「挂心的事」组。 */
  const SITUATION = {
    heart:   { services: ['heart', 'timing'], line: '再多问一句喔，你现在感情上是什么状态呀？说不说都没关系，知道了我能看得更贴你一点。', voice: '/assets/voice/q-situation-heart.mp3?v=20261229v2', options: ['单身', '暧昧中', '恋爱中', '已婚', '刚分开不久', '先不说'] },
    work:    { services: ['career', 'path', 'wealth'], line: '再多问一句喔，你现在工作上是什么状态呀？不用细说，选个大概的就行。', voice: '/assets/voice/q-situation-work.mp3?v=20261229v2', options: ['上班中', '创业做生意', '自由职业', '待业或转行中', '还在读书', '先不说'] },
    concern: { services: [], line: '再多问一句喔，最近最挂心的是哪件事呀？选一个就好，帮我把话说到点子上。', voice: '/assets/voice/q-situation-concern.mp3?v=20261229v2', options: ['事业', '感情', '家人', '钱', '还没想清楚', '先不说'] }
  };
  const situationOf = key => Object.keys(SITUATION).find(g => SITUATION[g].services.includes(key)) || 'concern';
  let voiceBase = null;
  let appliedKey = undefined; // 最近一次 applyVoice 的服务（null=通用/八字）
  const applyVoice = key => {
    appliedKey = key || null;
    const introLines = [...document.querySelectorAll('#vn-intro .vn-intro-line')];
    const says = [...document.querySelectorAll('#birth-form .vn-say')];
    const titleEl = document.getElementById('birth-title');
    if (!introLines.length || !says.length) return;
    // 第一次调用时记下原来的台词与各自绑定的录音（此时对话还没打开过，文字没被改动）
    if (!voiceBase) voiceBase = {
      intro: Object.fromEntries(introLines.map(l => [l.dataset.intro, { text: l.dataset.full || l.textContent.trim(), voice: l.dataset.voice || '' }])),
      say: Object.fromEntries(says.map(l => [l.dataset.voiceKey, { text: l.dataset.full || l.textContent.trim(), voice: l.dataset.voice || '' }])),
      title: titleEl ? titleEl.textContent : ''
    };
    const v = VOICE[key];
    // 录音显式绑定每句台词（data-voice-key / data-intro），不按序号配，插入新问题不会错位；
    // 服务专属台词换 svc-<服务>-… 录音，其余恢复各自原绑定的录音
    introLines.forEach(l => { const base = voiceBase.intro[l.dataset.intro]; const mine = v && v.intro[l.dataset.intro]; const t = mine || base.text; l.dataset.full = t; l.textContent = t; if (mine) { l.dataset.voice = '/assets/voice/svc-' + key + '-intro-' + l.dataset.intro + '.mp3?v=20261229v2'; l.removeAttribute('data-no-voice'); } else if (base.voice) { l.dataset.voice = base.voice; l.removeAttribute('data-no-voice'); } else { delete l.dataset.voice; l.setAttribute('data-no-voice', ''); } });
    const sit = SITUATION[situationOf(key)];
    says.forEach(l => {
      const k = l.dataset.voiceKey, base = voiceBase.say[k];
      let t = base.text, voice = base.voice;
      if (k === 'ask' && v) { t = v.ask; voice = '/assets/voice/svc-' + key + '-ask.mp3?v=20261229v2'; }
      if (k === 'situation') { t = sit.line; voice = sit.voice; }
      l.dataset.full = t;
      if (voice) { l.dataset.voice = voice; l.removeAttribute('data-no-voice'); } else { delete l.dataset.voice; l.setAttribute('data-no-voice', ''); }
      if (l.classList.contains('is-done') || !l.textContent) l.textContent = t;
      if (k === 'situation') {
        // 显示/配音不一致标注（concern 组）：只改显示，录音未重录
        if (sit.voiceMismatch) l.dataset.voiceMismatch = sit.voiceMismatch; else delete l.dataset.voiceMismatch;
        const step = l.closest('.dialog-step'), sel = step && step.querySelector('select[name="situation"]');
        if (sel) {
          const prev = sel.value; // 处境答案不静默重置：同组/新组里还有这个选项就保留
          sel.innerHTML = '';
          sit.options.forEach(o => { const opt = document.createElement('option'); opt.textContent = o; if (o === '先不说') opt.selected = true; sel.appendChild(opt); });
          sel.value = sit.options.includes(prev) ? prev : '先不说'; // 默认跳过；重置表单也回到「先不说」
          if (window.VN && window.VN.buildChips) window.VN.buildChips(step);
        }
      }
    });
    if (titleEl) titleEl.textContent = v ? '开始' + v.title : voiceBase.title;
    // 给对话状态机：本服务开场句号 + 需预加载的录音清单
    const voices = [...document.querySelectorAll('#vn-intro .vn-intro-line[data-voice], #birth-form .vn-say[data-voice]')]
      .map(el => el.dataset.voice).filter(Boolean);
    return { key: appliedKey, introSeq: [1, 3], voices: [...new Set(voices)] };
  };
  // 在页面自己的"打开出生资料"之前换台词：服务页里的按钮用该服务，其余入口用通用台词
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open-birth]');
    if (!t || t.dataset.birthMode === 'match') return; // 合盘标题/隐私由 vn-match.js 管
    if (!t.dataset.service && !page.contains(t)) delete document.body.dataset.service; // 通用入口清直开残留，防串服务
    applyVoice(t.dataset.service || (page.contains(t) ? curKey : null));
  }, true);

  /* ---------- 入口：卡片 / 榜单行（捕获阶段拦截，先于旧的"全部进表单"逻辑） ---------- */
  document.addEventListener('click', e => {
    if (page.contains(e.target)) return;                     // 页内按钮放行（底部按钮要走原来的出生资料入口）
    const el = e.target.closest('.service-card, .rank-row');
    if (!el) return;
    const t = (el.querySelector('strong') || {}).textContent;
    const key = BY_TITLE[(t || '').trim()];
    if (!key) { console.warn('[service-frame] 认不出的服务卡标题：', t); return; }   // 认不出的卡片，保持原行为（直接进出生资料）
    e.preventDefault(); e.stopImmediatePropagation();
    // 入口统一（2027-01-01 深度测试）：所有服务卡直开对话，不再绕落地页多点两次
    document.body.dataset.service = key;
    const trig = document.createElement('button');
    trig.type = 'button'; trig.hidden = true; trig.dataset.openBirth = ''; trig.dataset.service = key;
    if (SERVICES[key].mode === 'match') trig.dataset.birthMode = 'match';
    document.body.appendChild(trig); trig.click(); trig.remove();
  }, true);

  page.querySelector('.svc-back').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !page.hidden && !birthOpen()) close(); });
  addEventListener('popstate', e => {
    if (window.BirthDialog && window.BirthDialog.goingHome()) {
      hide(); window.BirthDialog.clearGoingHome(); return; // 返回首页：服务页不复活
    }
    const k = e.state && e.state.svc;
    if (k && SERVICES[k]) show(k); // 含从弹窗返回：只关弹窗，服务页保留（site.js 关弹窗）
    else if (!page.hidden && (!birthOpen() || (window.BirthDialog && window.BirthDialog.goingHome()))) hide();
    // 弹窗还开着且退到无 svc 条目时不抽服务页，等弹窗关闭路径处理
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

  window.ServiceFrame = {
    open, close, SERVICES, BY_TITLE, applyVoice,
    currentKey: () => curKey,
    appliedKey: () => appliedKey,
    hidePage: hide,
    historyDepth: () => (svcPushed ? 1 : 0)
  };
})();

/* 直开对话关闭清服务标记（2027-01-01 审查FAIL修）：×/遮罩/Esc 关闭后不串到通用入口 */
document.addEventListener('click', e => {
  if (e.target.closest('[data-close-birth]') || e.target.id === 'birth-overlay') {
    if (document.getElementById('svc-page')?.hidden) delete document.body.dataset.service;
  }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('svc-page')?.hidden) delete document.body.dataset.service; });
