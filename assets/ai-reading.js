/* 八字命盘解读（AI）。排盘成功后，接入老版 /bazi/v2/ 的同一套解读流程：
   /use-bazi 扣一次免费额度并拿一次性通行证 → /v1/messages 让 Claude 生成 → 失败时 /refund-grant 退回额度。
   后端、额度、提示词都沿用老版；新老两边共用浏览器里的 yzg_uid / yzg_utk，是同一个账号。
   发给 AI 的是排盘结果字段（四柱、十神、藏干、长生、纳音、空亡、大运，不含姓名），
   加上用户选的处境选项（感情/工作状态、最近挂心的事，可跳过；只放页面内存，不写本地存储、也不进深批缓存键）。
   付费：基础解读用完后 ¥9.9x 一次；完整深批 ¥19.9x（积分），弹窗付款沿用老版 /create-order、/order-status 和同一批收款码，结果存在本机浏览器。
   触发：从首页直接排盘、「八字命盘解读」、以及事业/运势/感情/缘分/财富/职涯/平衡这些单人服务；合盘不调用 AI。所有服务合计免费 1 次。 */
(() => {
  const API = 'https://api.yizhige.top';
  const HOURS = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];
  const SYSTEM = '你是融合中国传统命理学与现代心理学的八字大师，精通《渊海子平》《三命通会》《五行大义》《滴天髓》《穷通宝鉴》等典籍。解读风格神秘有温度，言辞精准，善于说出让人"被看穿"的感觉。不夸张，不做绝对断言。可以谈性格倾向、行为模式和阶段节奏；不断言用户过往的具体经历，不编造具体事件，不预测疾病、死亡、灾难，不给医疗、投资、法律方面的具体建议。涉及年份和月份时只说阶段特征，不下确定性结论。论命次序：先看调候（寒暖燥湿，夏生喜水润、冬生喜火暖），再看日主旺衰（得令、得地、得势，得令最重）与格局清浊；用神取扶抑、调候、通关三法，命局有偏枯如病、大运流年补上所缺如药，谈阶段节奏时可借此说明；神煞只作辅助，不单独下结论。感情与姻缘话题不说宿命、不制造焦虑：不用「注定」「这辈子」等恐吓性表述，不预言某年某月一定会遇到某人，不替用户做分手、复合、追人等决定；先安抚情绪，再谈相处模式，落点放在用户自己能调整的地方。';
  const FOCUS = '综合（综合四柱、五行、事业、财运、感情与大运，给出完整解读。）';

  /* 其他单人服务：各自的解读重点和栏目。提示词里的输出格式由 fields 生成；额度和后端与八字相同（合计免费 1 次）。 */
  const SERVICES = {
    career:  { name: '事业方向分析', focus: '适合发挥的方向与步调：天赋优势、适合的行业与角色、工作节奏、近期事业节奏',
      fields: [['strengths', '天赋优势', '✦', '职场优势60字内'], ['directions', '适合方向', '🏛', '给出2-3个具体行业或角色方向，80字内'], ['rhythm', '工作节奏', '⚖', '适合的工作方式与团队角色，60字内'], ['cautions', '需要留意', '⚠', '事业上容易踩的坑，60字内'], ['timing', '近年节点', '⟳', '结合大运说明近几年的事业节奏，60字内']] },
    year:    { name: '今年运势指引', year: true, focus: '整理今年的机会、提醒与选择',
      fields: [['overview', '今年总览', '✦', '今年整体气氛，80字内'], ['opportunities', '机会所在', '☀', '今年适合主动争取的方面，80字内'], ['cautions', '需要留意', '⚠', '今年容易出状况的地方，80字内'], ['areas', '事业·财·感情', '🧭', '三方面各一句，100字内'], ['nextyear', '明年预告', '⟳', '明年整体走向的提示，60字内']] },
    heart:   { name: '感情命盘', focus: '你在关系中的需要与魅力：感情特质、吸引力、相处模式、容易反复的困扰',
      fields: [['style', '感情特质', '♡', '你在亲密关系里的底色，80字内'], ['charm', '你的魅力', '✦', '别人容易被你吸引的地方，60字内'], ['pattern', '相处模式与困扰', '◈', '容易反复出现的相处模式，只说性格互动规律，不编造具体事件，80字内'], ['partner', '适合的相处对象', '⚖', '什么样的相处方式对你更舒服，60字内']] },
    timing:  { name: '缘分时机', year: true, focus: '人际缘分与情感流动：桃花、缘分节奏、缘分较活跃的阶段',
      fields: [['flow', '缘分特质', '♡', '你的人际与情感流动方式，80字内'], ['peach', '桃花与人际', '✿', '桃花和人缘的特点，60字内'], ['windows', '缘分时机', '⟳', '结合大运流年说明哪些人生阶段缘分较活跃，只说阶段特征，不点具体年份或日期，80字内'], ['tips', '相处建议', '✦', '让缘分更顺的做法，60字内']] },
    wealth:  { name: '财富节奏', year: true, focus: '你的资源与累积方式：财富特质、适合的积累方式、容易漏财之处。只做命理角度的自我探索，不构成投资建议',
      fields: [['style', '财富特质', '💰', '你与金钱的关系，80字内'], ['path', '适合的积累方式', '🧭', '更适合稳健积累还是多元尝试，80字内'], ['risk', '容易漏财的地方', '⚠', '60字内'], ['timing', '财运节奏', '⟳', '结合大运说明近几年的节奏，60字内']] },
    path:    { name: '职涯命盘', focus: '从性格优势出发，整理人生下一步',
      fields: [['strengths', '性格优势', '✦', '最值得发挥的特质，80字内'], ['turning', '转折期特征', '⟳', '结合大运说明人生阶段的变化，80字内'], ['direction', '下一步方向', '🧭', '给出2-3条具体方向，80字内'], ['obstacles', '要突破的点', '⚠', '60字内']] },
    balance: { name: '平衡与成长', focus: '五行强弱与调整方向：哪些力量偏强、哪些偏弱、日常如何调整',
      fields: [['elements', '五行强弱', '⚖', '五行分布概括，60字内'], ['lacking', '偏弱的部分', '◈', '偏弱的五行意味着什么，60字内'], ['adjust', '日常调整建议', '✦', '只写生活习惯、环境、节奏层面的建议，不涉及保健品或药物，80字内'], ['growth', '成长方向', '🌱', '60字内']] },
  };
  const ganzhi = y => { const S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥'; const n = ((y - 4) % 60 + 60) % 60; return S[n % 10] + B[n % 12]; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 处境选项注入模板（带约束句）；选「先不说」或没选则不注入 */
  const situationNote = ctx => {
    const a = ctx && ctx.situation;
    if (!a || a === '先不说') return '';
    if (ctx.situationGroup === 'heart') return '用户自述感情状态：' + a + '。结合此状态谈相处模式，不要断言对方的具体行为或想法；若状态显示焦虑或低落，先给一句安抚，再谈模式，建议只落在用户自己能做的事上。';
    if (ctx.situationGroup === 'work') return '用户自述工作状态：' + a + '。结合此状态谈节奏与方向，不要断言具体求职结果或时间。';
    return '用户最近最挂心：' + a + '。解读可适当呼应此主题，不要断言具体事件。';
  };

  /* ---------- 账号：和老版同一份 localStorage ---------- */
  const lsGet = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let memUid = '', memTok = '';
  function getUserId() {
    let u = lsGet('yzg_uid') || memUid;
    if (!u) { u = 'u_' + Math.random().toString(36).slice(2) + Date.now().toString(36); memUid = u; lsSet('yzg_uid', u); }
    return u;
  }
  function getUserToken() {
    let t = lsGet('yzg_utk') || memTok;
    if (!t || !/^[A-Za-z0-9_-]{16,128}$/.test(t)) {
      let r = '';
      try { const a = new Uint8Array(24); crypto.getRandomValues(a); for (let i = 0; i < a.length; i++) r += ('0' + a[i].toString(16)).slice(-2); } catch (_) {}
      if (!r) { for (let i = 0; i < 48; i++) r += Math.floor(Math.random() * 16).toString(16); }
      t = 'tk_' + r; lsSet('yzg_utk', t); t = lsGet('yzg_utk') || t; memTok = t;
    }
    return t;
  }
  const headers = () => ({ 'Content-Type': 'application/json', 'x-user-token': getUserToken() });

  /* ---------- 解析 AI 返回的 JSON（宽松修复：与老版一致） ---------- */
  function repairJson(raw) {
    let out = '', inStr = false, i = 0;
    while (i < raw.length) {
      const ch = raw[i];
      if (inStr) {
        if (ch === '\\') { out += ch + (raw[i + 1] || ''); i += 2; continue; }
        if (ch === '"') {
          let j = i + 1; while (j < raw.length && /\s/.test(raw[j])) j++;
          const nxt = raw[j];
          if (nxt === ',' || nxt === '}' || nxt === ':' || j >= raw.length) { inStr = false; out += ch; i++; continue; }
          out += '\\"'; i++; continue;
        }
        out += ch; i++; continue;
      }
      if (ch === '"') { inStr = true; out += ch; i++; continue; }
      out += ch; i++;
    }
    return out;
  }
  function parseReply(raw) {
    const tries = [s => s.replace(/```json|```/g, '').trim(), s => (s.match(/\{[\s\S]*\}/) || [''])[0], s => repairJson((s.match(/\{[\s\S]*\}/) || [''])[0])];
    for (const f of tries) { try { const o = JSON.parse(f(raw)); if (o && typeof o === 'object') return o; } catch (_) {} }
    throw new Error('解析失败，请重试');
  }

  /* ---------- 调用 ---------- */
  function pack(pd, ctx) {
    const bi = pd.bazi_info || {}, di = pd.dayun_info || {}, base = pd.base_info || {};
    const POS = ['年柱', '月柱', '日柱', '时柱'];
    const lab = a => { const x = (a || []).slice(0, 4); if (ctx.hourUnknown && x.length > 3) x[3] = '时辰不详'; const o = {}; x.forEach((v, i) => { o[POS[i]] = v; }); return o; };
    const bz = bi.bazi || [];
    const data = { 日主: (bz[2] || '')[0] || '', 月令地支: (bz[1] || '')[1] || '', 四柱: lab(bz), 天干十神: lab(bi.tg_cg_god), 藏干: lab(bi.dz_cg), 长生: lab(bi.day_cs), 纳音: lab(bi.na_yin), 空亡: bi.kw || '' };
    if (ctx.hasGender) { data.大运 = di.big || []; data.大运起始年 = di.big_start_year || []; data.起运 = base.qiyun || ''; }
    return data;
  }
  async function callClaude(grant, pd, ctx) {
    const svc = ctx.svc;
    const y = ctx.year;
    const yearLine = '\n当前年份：' + y + '年（' + ganzhi(y) + '年）；明年：' + (y + 1) + '年（' + ganzhi(y + 1) + '年）。';
    const readMe = '\n数据说明：四柱按年柱、月柱、日柱、时柱标注；日主是日柱的天干，月令是月柱的地支，请据此判断，不要把日柱、时柱的地支当成月令。';
    const notes = [];
    if (ctx.hourUnknown) notes.push('出生时辰不详，时柱没有数据，请不要依据时柱下结论，也不要编造时柱信息。');
    if (!ctx.hasGender) notes.push(svc ? '性别未提供，没有大运数据：涉及大运、流年节点的内容只写「提供性别后可推算」，不要编造年份。' : '性别未提供，没有大运数据：dayun_hint 只写一句"提供性别后可推算大运"，不要编造大运年份。');
    const sitNote = situationNote(ctx); if (sitNote) notes.push(sitNote);
    let user;
    if (!svc) {
      user = '请根据以下八字排盘数据进行深度解读。\n解读重点：' + FOCUS + yearLine + readMe + '\n\n【排盘数据】\n' + JSON.stringify(pack(pd, ctx), null, 2)
        + (notes.length ? '\n\n【补充说明】' + notes.join('') : '')
        + '\n\n【输出格式】直接输出JSON，不要markdown代码块，字符串内部不要出现英文双引号（强调请用「」）：{"mingge":"命格类型6-10字","mingge_desc":"命格总述80字内","rizhu_analysis":"日主深度解读100字内，必须说出表面与内心矛盾","wuxing_balance":"五行强弱60字内","career":"事业方80字内，给出2-3个具体方向","wealth":"财运分析60字内","relationship":"感情婚姻60字内","dayun_hint":"大运提示60字内，谈当前大运阶段的特征与节奏，只说阶段特征，不点具体年份","locked_preview":"隐藏内容预览60字内，神秘且有吸引力，暗示人生阶段的转折特征或今年的阶段信号（只说阶段特征，不点具体年份）","advice":"大师寄语20字内"}';
    } else {
      const shape = ['"title":"一句话概括6-12字"', '"summary":"总述80字内"'].concat(svc.fields.map(f => '"' + f[0] + '":"' + f[3] + '"'), ['"locked_preview":"隐藏内容预览60字内，神秘且有吸引力，暗示人生阶段的转折特征或特殊信号（只说阶段特征，不点具体年份）"', '"advice":"大师寄语20字内"']).join(',');
      user = '请根据以下八字排盘数据，围绕「' + svc.name + '」做解读。\n解读重点：' + svc.focus + '。不做绝对断言，不编造具体事件，不给医疗、投资、法律方面的具体建议。各栏目直接写内容，不要重复栏目名称。' + yearLine + readMe
        + '\n\n【排盘数据】\n' + JSON.stringify(pack(pd, ctx), null, 2)
        + (notes.length ? '\n\n【补充说明】' + notes.join('') : '')
        + '\n\n【输出格式】直接输出JSON，不要markdown代码块，字符串内部不要出现英文双引号（强调请用「」）：{' + shape + '}';
    }
    const r = await fetch(API + '/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01', 'x-grant': grant || '' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1500, temperature: 0.3, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) throw new Error('解读请求失败 (' + r.status + ')');
    const j = await r.json();
    const raw = ((j.content || []).find(b => b.type === 'text') || {}).text || '';
    const o = parseReply(raw);
    const empty = svc ? (!o.title && !o.summary && !svc.fields.some(f => o[f[0]])) : (!o.mingge && !o.rizhu_analysis && !o.mingge_desc);
    if (empty) throw new Error('解读内容为空，请重试');
    return o;
  }
  async function refund(grant) {
    if (!grant) return;
    try { await fetch(API + '/refund-grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grant }) }); } catch (_) {}
  }

  /* ---------- 展示 ---------- */
  const head = card => '<span class="eyebrow">AI 解读' + (card.dataset.title ? ' · ' + esc(card.dataset.title) : '') + '</span>';
  const foot = '<small class="ai-basis">解读由 AI 根据你的四柱排盘结果生成，仅供自我探索参考，不构成专业建议。</small>';
  const setCard = (card, html, cls) => { card.className = 'ai-reading' + (cls ? ' ' + cls : ''); card.innerHTML = head(card) + html + foot; };
  const STEPS = ['排布四柱八字…', '推算大运流年…', '分析五行格局…', '深度解读命局…'];
  function showLoading(card) {
    setCard(card, '<p class="ai-loading"><i></i><span data-step>' + STEPS[0] + '</span><span class="ai-wait-sec">已等待 0 秒</span></p><div class="ai-progress"><i></i></div><small class="ai-wait-tip">通常需要 15–30 秒，请勿关闭页面</small>', 'is-loading');
    let n = 0; const el = card.querySelector('[data-step]'), sec = card.querySelector('.ai-wait-sec'), bar = card.querySelector('.ai-progress i');
    const t0 = Date.now();
    return setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); n = Math.min(STEPS.length - 1, Math.floor(s / 6)); if (el) el.textContent = STEPS[n]; if (sec) sec.textContent = '已等待 ' + s + ' 秒'; if (bar) bar.style.width = Math.min(92, 8 + s * 3) + '%'; }, 1000);
  }
  function showNote(card, msg, withRetry, retry) {
    setCard(card, '<p class="ai-note">' + esc(msg) + '</p>' + (withRetry ? '<button type="button" class="ai-retry">重试</button>' : ''), 'is-note');
    const b = card.querySelector('.ai-retry'); if (b) b.addEventListener('click', retry);
  }
  function sec(icon, title, text) { return '<div class="ai-sec"><b>' + icon + ' ' + title + '</b><p>' + esc(text || '—') + '</p></div>'; }
  const DEEP_LABEL = '解锁完整深批（全板块）· ¥19.9x';
  const LOCK = r => '<div class="ai-lock"><div class="ai-lock-t">🔒 完整命局深批</div>'
    + '<ul><li>流年详批 · 今年的阶段节奏</li><li>贵人方位 · 你的专属助运方向</li><li>人生转折阶段 · 特征与信号</li><li>感情细节 · 相处模式与对象特征</li><li>财富模式 · 适合你的积累方式</li></ul>'
    + '<div class="ai-blur" aria-hidden="true">' + esc(r.locked_preview || '此命格隐藏着重要信号，解锁查看完整深批…') + '</div>'
    + '<button type="button" class="ai-unlock" data-deep>' + DEEP_LABEL + '</button>'
    + '<small>一次性付费。结果将保存在服务器365天（与匿名编号绑定，可能反映你选择的处境选项），可在结果页随时删除；同一命盘再次查看不重复收费，换设备使用同一匿名编号可取回。</small>'
    + '<div class="ai-deep" data-deep-out hidden></div></div>';
  function showServiceReading(card, r, svc) {
    setCard(card,
      '<h4 class="ai-title">' + esc(r.title || svc.name) + '</h4>'
      + '<p class="ai-desc">' + esc(r.summary || '') + '</p>'
      + svc.fields.map(f => sec(f[2], f[1], r[f[0]])).join('')
      + '<p class="ai-advice">“' + esc(r.advice || '命由己造，相由心生') + '”</p>' + LOCK(r), 'is-done');
  }
  function showReading(card, r) {
    setCard(card,
      '<h4 class="ai-title">' + esc(r.mingge || '命局解读') + '</h4>'
      + '<p class="ai-desc">' + esc(r.mingge_desc || '') + '</p>'
      + sec('✦', '日主深度解读', r.rizhu_analysis) + sec('⚖', '五行格局', r.wuxing_balance)
      + sec('🏛', '事业方向', r.career) + sec('💰', '财运分析', r.wealth)
      + sec('♡', '感情婚姻', r.relationship) + sec('⟳', '大运提示', r.dayun_hint)
      + '<p class="ai-advice">“' + esc(r.advice || '命由己造，相由心生') + '”</p>' + LOCK(r), 'is-done');
  }
  function showPaywall(card, again, chartP, ctx) {
    setCard(card,
      '<p class="ai-note">你的免费 AI 解读已经用完了。再看一次基础解读需 ¥9.9x（单人服务通用）；完整深批是另一档 ¥19.9x，内容更全。</p>'
      + '<button type="button" class="ai-unlock" data-buy>¥9.9x 解锁这次基础解读</button>' + LOCK({}), 'is-note');
    if (chartP && ctx) chartP.then(pd => { if (card.isConnected) wireDeep(card, pd, ctx); }).catch(() => {});
    const b = card.querySelector('[data-buy]');
    b.addEventListener('click', async () => {
      b.disabled = true;
      const res = await payFlow('bazi_basic');
      b.disabled = false;
      if (res === 'paid' || res === 'not_needed') again();
    });
  }

  /* ---------- 付款弹窗：沿用老版的 /create-order、/order-status 和同一批收款码；金额按标价，匹配靠金额 ---------- */
  let payEl = null, payTok = 0, payPoll = null, payTick = null;
  function payUI() {
    if (payEl) return payEl;
    const el = document.createElement('div');
    el.className = 'ai-pay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="ai-pay-box"><button type="button" class="ai-pay-close" aria-label="关闭">✕</button>'
      + '<div class="ai-pay-title"></div><div class="ai-pay-sub"></div><div class="ai-pay-tip"></div>'
      + '<button type="button" class="ai-pay-btn" hidden></button></div>';
    document.body.appendChild(el);
    payEl = el; return el;
  }
  const payStop = () => { clearInterval(payPoll); clearInterval(payTick); payPoll = payTick = null; };
  function payShow(title, sub, tip, _qr, btn) { // PerPay 收银台：无二维码图，旧微信码残留已清
    const el = payUI(), q = s => el.querySelector(s);
    q('.ai-pay-title').textContent = title; q('.ai-pay-sub').textContent = sub || ''; q('.ai-pay-tip').textContent = tip || '';
    const b = q('.ai-pay-btn');
    if (btn) { b.hidden = false; b.textContent = btn.text; b.onclick = btn.fn; } else { b.hidden = true; b.onclick = null; }
  }
  /* 返回 'paid'（付款到账）、'not_needed'（服务器说不需要付款）、'closed'（用户关闭） */
  function payFlow(product) {
    return new Promise(resolve => {
      const el = payUI(); const my = ++payTok; let renew = 0, done = false;
      const finish = r => { if (done) return; done = true; payTok++; payStop(); el.classList.remove('show'); resolve(r); };
      el.querySelector('.ai-pay-close').onclick = () => finish('closed');
      const begin = async () => {
        payStop(); payShow('正在生成订单…', '', '', null, null);
        let r, d;
        try {
          r = await fetch(API + '/create-order', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId(), product }) });
          d = await r.json().catch(() => ({}));
        } catch (e) { if (my === payTok) payShow('网络错误', '', '网络不稳，请重试。', null, { text: '重试', fn: begin }); return; }
        if (my !== payTok) return;
        if (r.status === 409) { payShow('下单繁忙', '', '请 ' + (d.retry_after || 30) + ' 秒后重试。', null, { text: '重试', fn: begin }); return; }
        if (r.status === 400 && d.error === 'not_needed') { finish('not_needed'); return; }
        if (r.status === 429) { payShow('操作太频繁', '', '今天下单次数过多，请明天再试。', null, null); return; }
        if (!r.ok) { payShow('下单失败', '', String(d.error || r.status), null, { text: '重试', fn: begin }); return; }
        const orderId = d.orderId, expiresAt = d.expires_at;
        const payable = ((d.payable_cents || d.amount_cents) / 100).toFixed(2);
        payShow(({bazi_basic:'基础解读',bazi_deep:'完整深批',match_report:'合盘完整报告'}[product]||'解读') + ' · 请支付 ¥' + payable, '', '支付宝付款，金额含几分钱订单识别费，请按显示金额准确支付，到账后自动继续，请勿关闭页面。付完款请手动切回本页面，支付宝不会自动跳回。如跳转到支付宝首页/商家页，请返回收银台保存二维码，用支付宝扫一扫付款。', null,
          d.checkout_url ? { text: '打开支付宝收银台 ¥' + payable, fn: () => window.open(d.checkout_url, '_blank') } : null);
        const tick = () => {
          const left = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
          el.querySelector('.ai-pay-sub').textContent = '订单有效 · 剩余 ' + String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
        };
        tick(); payTick = setInterval(tick, 1000);
        payPoll = setInterval(async () => {
          try {
            const sr = await fetch(API + '/order-status?id=' + encodeURIComponent(orderId));
            const sd = await sr.json();
            if (my !== payTok) return;
            if (sd.status === 'paid') finish('paid');
            else if (sd.status === 'expired') {
              payStop();
              if (renew < 3) { renew++; payShow('订单已过期', '', '正在重新下单…', null, null); setTimeout(() => { if (my === payTok && !done) begin(); }, 1500); }
              else payShow('订单已过期', '', '如果你已经付款，请关闭本窗口，稍后再点解锁；没付款可以重新下单。', null, { text: '重新下单', fn: () => { renew = 0; begin(); } });
            }
          } catch (_) {}
        }, 3000);
      };
      el.classList.add('show'); begin();
    });
  }

  /* ---------- 完整深批：用积分换一次性通行证 → 生成 → 保存在本机 ---------- */
  const DEEP_SECS = [['core_secret', '命局核心秘密', '✦'], ['personality_deep', '性格深度剖析', '◈'], ['career_detail', '事业详批', '◆'], ['wealth_detail', '财运详批', '◇'], ['love_detail', '感情详批', '♡'], ['year_forecast', '今年运势', '◎'], ['turning_points', '人生转折阶段', '▷'], ['action_advice', '行动建议', '★']];
  /* 深批缓存键只含命盘本身（四柱、性别、时辰是否已知），不含处境答案或其哈希：
     处境选项只有几个，哈希可枚举反推，不能落盘。同一命盘换处境答案再看，
     直接显示已付费的深批、不重复收费（深批文字可能受当时处境选项影响，隐私页已说明）。 */
  const deepKey = (pd, ctx) => 'yzg_deep:' + [((pd.bazi_info || {}).bazi || []).join(''), ctx.gender || '', ctx.hourUnknown ? 'h0' : 'h1'].join('|');
  const lsRemove = k => { try { localStorage.removeItem(k); } catch (_) {} };
  const loadDeep = k => { try { const v = JSON.parse(lsGet(k) || 'null'); return v && (v.d || v.raw) ? v : null; } catch (_) { return null; } };
  const saveDeep = (k, v) => lsSet(k, JSON.stringify(v));
  /* 旧版缓存键末尾拼了处境哈希（|s<哈希>）：加载时迁移到新键并删旧键，
     已付费内容不丢，哈希也不再留在本机。同一命盘有多份旧缓存时保留先遇到的那份。 */
  (function migrateDeepKeys() {
    try {
      const legacy = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && /^yzg_deep:.*\|s[0-9a-z]+$/.test(k)) legacy.push(k); }
      legacy.forEach(k => {
        const base = k.replace(/\|s[0-9a-z]+$/, '');
        if (!lsGet(base)) { const v = lsGet(k); if (v) lsSet(base, v); }
        lsRemove(k);
      });
    } catch (_) {}
  })();
  function renderDeep(out, v) {
    let html = '';
    if (v.d) {
      html += (v.d.title ? '<h4 class="ai-title">' + esc(v.d.title) + '</h4>' : '') + DEEP_SECS.filter(x => v.d[x[0]]).map(x => sec(x[2], x[1], v.d[x[0]])).join('');
    } else {
      html += String(v.raw || '').split(/\n+/).filter(Boolean).map(p => '<p class="ai-desc">' + esc(p) + '</p>').join('');
    }
    out.hidden = false;
    out.innerHTML = '<div class="ai-deep-h">✦ 完整命局深批</div>' + html + '<small class="ai-basis">深批由 AI 生成，保存在服务器365天（与匿名编号绑定，可随时删除）；仅供自我探索参考，不构成专业建议。</small><button type="button" class="ai-note" data-deep-del>删除服务器上的这份结果</button>';
  }
  async function chartKeyHash(key) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
    return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function takeDeepGrant(ck) {
    const r = await fetch(API + '/use-bazi-deep', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId(), chartKey: ck }) });
    const d = await r.json().catch(() => ({}));
    if (d.cached && d.result) { try { return { cached: JSON.parse(d.result) }; } catch (_) {} }
    if (r.status === 403 && d.error === 'insufficient_credits') return null;
    if (!r.ok || !d.grant) throw new Error('解锁失败（' + (d.error || r.status) + '）');
    return d.grant;
  }
  async function saveDeepServer(ck, v) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(API + '/save-deep-result', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId(), chartKey: ck, result: JSON.stringify(v) }) });
        if (r.ok) return;
      } catch (_) {}
    }
  }
  async function creditsLabel(btn) {
    try {
      const r = await fetch(API + '/user-info?userId=' + encodeURIComponent(getUserId()), { headers: headers() });
      const d = await r.json(); const n = d.bazi_credits || 0;
      if (btn.isConnected && !btn.disabled && n > 0) btn.textContent = '使用积分解锁深批（剩余' + n + '次）';
    } catch (_) {}
  }
  async function callDeep(grant, pd, ctx) {
    const y = ctx.year;
    const bi = pd.bazi_info || {}, base = pd.base_info || {};
    const data = pack(pd, ctx);
    let geju = '';
    try { geju = (window.ChartFix && window.ChartFix.geju && window.ChartFix.geju(bi.daymaster, (bi.bazi || [])[1])) || base.zhengge || ''; } catch (_) {}
    if (geju) data.命格 = geju;
    const notes = [];
    if (ctx.hourUnknown) notes.push('出生时辰不详，时柱没有数据，请不要依据时柱下结论，也不要编造时柱信息。');
    if (!ctx.hasGender) notes.push('性别未提供，没有大运数据：涉及大运、流年的内容只写「提供性别后可推算」，不要编造年份。');
    const sitNote = situationNote(ctx); if (sitNote) notes.push(sitNote);
    const user = '请对以下八字进行【完整深度批命】，远比基础解读更深入详尽。'
      + '\n当前年份：' + y + '年（' + ganzhi(y) + '年）；明年：' + (y + 1) + '年（' + ganzhi(y + 1) + '年）。'
      + '\n数据说明：四柱按年柱、月柱、日柱、时柱标注；日主是日柱的天干，月令是月柱的地支，请据此判断，不要把日柱、时柱的地支当成月令。'
      + '\n\n【排盘数据】\n' + JSON.stringify(data, null, 2)
      + (notes.length ? '\n\n【补充说明】' + notes.join('') : '')
      + '\n\n【深批要求】请输出JSON格式，字符串内部不要出现英文双引号（强调请用「」），字段如下：\n{"title":"深批标题","core_secret":"命局核心秘密200字内","personality_deep":"性格深度剖析150字内，区分表面与内在","career_detail":"事业详批150字内","wealth_detail":"财运详批150字内","love_detail":"感情详批150字内","year_forecast":"今年运势150字内，结合大运流年谈今年的阶段节奏与特征，不点具体月份、不下确定性结论","turning_points":"人生转折阶段100字内，谈2-3个阶段的特征与变化方向，只说阶段特征，不列具体年份","action_advice":"行动建议100字内，给出3条趋吉避凶建议"}\n\n直接输出JSON，不要markdown代码块。';
    const r = await fetch(API + '/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01', 'x-grant': grant || '' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 3000, temperature: 0.3, system: SYSTEM, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) throw new Error('深批请求失败 (' + r.status + ')');
    const j = await r.json();
    const raw = ((j.content || []).find(b => b.type === 'text') || {}).text || '';
    if (!raw.trim()) throw new Error('深批内容为空');
    try { const o = parseReply(raw); if (DEEP_SECS.some(x => o[x[0]])) return { d: o }; } catch (_) {}
    return { raw: raw.replace(/```json|```/g, '').trim() };   // 通行证已被服务器用掉，拿到了文字就原样给用户，不让付过的钱白花
  }
  let deepBusy = false;
  function wireDeep(card, pd, ctx) {
    const btn = card.querySelector('[data-deep]'), out = card.querySelector('[data-deep-out]'), lock = card.querySelector('.ai-lock');
    if (!btn || !out) return;
    const key = deepKey(pd, ctx);
    const unlocked = v => { renderDeep(out, v); lock.classList.add('is-unlocked');
      const del = out.querySelector('[data-deep-del]');
      if (del) del.addEventListener('click', async () => {
        if (!confirm('删除服务器上的这份深批结果？删除后换设备将无法取回，同一命盘再看需重新付费。')) return;
        try {
          const ck = await chartKeyHash(key);
          const r = await fetch(API + '/delete-deep-result', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId(), chartKey: ck }) });
          if (!r.ok) throw new Error('http ' + r.status);
          lsRemove(key);
          out.innerHTML = '<p class="ai-note">已删除服务器上的这份结果。</p>';
        } catch (_) { alert('删除失败，请稍后重试。'); }
      });
    };
    const cached = loadDeep(key);
    if (cached) { unlocked(cached); return; }
    creditsLabel(btn);
    btn.addEventListener('click', async () => {
      if (deepBusy) return;
      deepBusy = true; btn.disabled = true; btn.textContent = '处理中…';
      let grant = null;
      const restore = () => { deepBusy = false; btn.disabled = false; btn.textContent = DEEP_LABEL; creditsLabel(btn); };
      try {
        const ck = await chartKeyHash(key);
        grant = await takeDeepGrant(ck);
        if (grant && grant.cached) { saveDeep(key, grant.cached); unlocked(grant.cached); deepBusy = false; return; }
        if (grant === null) {
          const res = await payFlow('bazi_deep');
          if (res === 'closed') return restore();
          grant = await takeDeepGrant(ck);
          if (grant && grant.cached) { saveDeep(key, grant.cached); unlocked(grant.cached); deepBusy = false; return; }
          if (grant === null) { out.hidden = false; out.innerHTML = '<p class="ai-note">付款已确认，但积分还没到账。请稍等一会儿，再点一次「解锁」。</p>'; return restore(); }
        }
      } catch (e) { out.hidden = false; out.innerHTML = '<p class="ai-note">' + esc(e && e.message ? e.message : '网络不稳，请重试') + '</p>'; return restore(); }
      out.hidden = false;
      out.innerHTML = '<p class="ai-loading"><i></i><span data-step>分析命局深层结构…</span><span class="ai-wait-sec">已等待 0 秒</span></p><div class="ai-progress"><i></i></div><small class="ai-wait-tip">通常需要 20–40 秒，请勿关闭页面</small>';
      const steps = ['分析命局深层结构…', '梳理大运流年阶段…', '解读感情与财富模式…', '生成完整深批报告…'];
      let n = 0; const stepEl = out.querySelector('[data-step]');
      const deepT0 = Date.now(); const timer = setInterval(() => { const s = Math.round((Date.now() - deepT0) / 1000); n = Math.min(steps.length - 1, Math.floor(s / 8)); if (stepEl) stepEl.textContent = steps[n]; const sec = out.querySelector('.ai-wait-sec'); if (sec) sec.textContent = '已等待 ' + s + ' 秒'; const bar = out.querySelector('.ai-progress i'); if (bar) bar.style.width = Math.min(92, 8 + s * 2) + '%'; }, 1000);
      try {
        const v = await callDeep(grant, pd, ctx);
        clearInterval(timer);
        saveDeep(key, v);                      // 先存再显示：就算页面已被关掉，付过的内容也不会丢
        saveDeepServer(await chartKeyHash(key), v);   // 回存服务器，换设备同一匿名编号可取回
        if (card.isConnected) unlocked(v);
        deepBusy = false;
      } catch (e) {
        clearInterval(timer);
        await refund(grant);
        if (card.isConnected) { out.innerHTML = '<p class="ai-note">深批没有生成成功，已尝试退回积分（' + esc(e && e.message ? e.message : '未知错误') + '）。可以再点一次「解锁」重试。</p>'; restore(); } else deepBusy = false;
      }
    });
  }

  /* ---------- 流程 ---------- */
  const result = document.getElementById('chart-result');
  const form = document.getElementById('birth-form');
  if (!result || !form) return;
  let seq = 0;
  const ctxNow = () => {
    const snap = window.__chartCtx || {};
    const v = snap.birthTime || (form.elements.birthTime && form.elements.birthTime.value) || '';
    const g = snap.gender || (form.elements.gender && form.elements.gender.value) || '';
    // 处境答案只读表单变量（页面内存），不写 localStorage/sessionStorage；分组与 service-frame.js 的 SITUATION 一致
    const svcKey = snap.service || document.body.dataset.service || '';
    const situationGroup = ['heart', 'timing'].includes(svcKey) ? 'heart' : ['career', 'path', 'wealth'].includes(svcKey) ? 'work' : 'concern';
    const situation = snap.situation || (form.elements.situation && form.elements.situation.value) || '';
    return { hourUnknown: !HOURS.includes(String(v).slice(0, 2)), hasGender: g === '男性' || g === '女性', gender: g, situation, situationGroup };
  };

  async function run(card, chartP, ctx, mySeq) {
    const alive = () => mySeq === seq && card.isConnected;
    const timer = showLoading(card);
    let grant = null;
    try {
      const r = await fetch(API + '/use-bazi', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId() }) });
      if (r.status === 429) { clearInterval(timer); return showNote(card, '今天的免费名额已用完，请明天再来。'); }
      if (r.status === 403) {
        const d = await r.json().catch(() => ({}));
        clearInterval(timer);
        return d.error === 'limit_reached' ? showPaywall(card, () => run(card, chartP, ctx, mySeq), chartP, ctx) : showNote(card, '暂时无法确认你的免费次数，请稍后重试。', true, () => run(card, chartP, ctx, mySeq));
      }
      if (!r.ok) throw new Error('http ' + r.status);
      grant = ((await r.json()) || {}).grant || null;
    } catch (e) {
      clearInterval(timer);
      return showNote(card, '网络不稳，暂时无法生成 AI 解读。下面的排盘结果不受影响。', true, () => run(card, chartP, ctx, mySeq));
    }
    try {
      const pd = await chartP;
      if (!pd) throw new Error('排盘数据不可用');
      const rd = await callClaude(grant, pd, ctx);
      clearInterval(timer);
      if (alive()) { if (ctx.svc) showServiceReading(card, rd, ctx.svc); else showReading(card, rd); wireDeep(card, pd, ctx); }
    } catch (e) {
      clearInterval(timer);
      await refund(grant);
      if (alive()) showNote(card, '解读没有成功，本次次数已退还（' + (e && e.message ? e.message : '未知错误') + '）。', true, () => run(card, chartP, ctx, mySeq));
    }
  }

  /* 把 AI 解读放到结果最前面：标题 → AI 解读 → 折叠的命盘基础（四柱、日主、大运）→ 节气提示。
     和各服务专项（result-modules.js 的 lead）同一种做法；任何一步找不到预期结构就保持原样，卡片仍放在结果末尾。 */
  function lead(card) {
    const h3 = result.querySelector('h3');
    if (!h3 || result.querySelector('details.chart-base')) return false;
    const base = [];
    for (let n = h3.nextElementSibling; n && n !== card; n = n.nextElementSibling) {
      if (n.classList.contains('chart-note') || n.classList.contains('result-disclaimer')) continue;
      base.push(n);
    }
    if (!base.length) return false;
    const det = document.createElement('details');
    det.className = 'chart-base';
    const sum = document.createElement('summary');
    sum.textContent = '查看命盘基础（四柱、日主、大运）';
    det.appendChild(sum);
    h3.after(card);
    base.forEach(n => det.appendChild(n));
    card.after(det);
    const note = result.querySelector(':scope > .chart-note'); if (note) det.after(note);
    return true;
  }

  new MutationObserver(() => {
    if (!result.querySelector('.pillars') || result.querySelector('.ai-reading')) return;
    const key = document.body.dataset.service || '';
    if (key && key !== 'bazi' && !SERVICES[key]) return;     // 合盘等其他流程不调用 AI
    const chartP = window.__chartP;
    if (!chartP) return;
    const ctx = ctxNow();
    ctx.svc = SERVICES[key] || null;
    ctx.year = new Date().getFullYear();
    const card = document.createElement('section');
    card.setAttribute('aria-live', 'polite');
    if (ctx.svc) card.dataset.title = ctx.svc.name;
    const h3 = result.querySelector('h3');
    if (ctx.svc && h3) h3.after(card);                       // 专项页：AI 解读紧跟标题，规则专项和折叠区在后面（result-modules 会跳过本卡片）
    else {
      const tail = result.querySelector('.result-disclaimer');
      if (tail) tail.before(card); else result.append(card);
      try { lead(card); } catch (e) { console.warn('[ai-reading] lead', e); }
    }
    run(card, chartP, ctx, ++seq);
  }).observe(result, { childList: true, subtree: true });

  /* 合盘完整报告：先用已有积分，没有再付款；生成失败退积分 */
  window.YzgMatchReport = async function (prompt) {
    let grant = null;
    const take = async () => {
      const r = await fetch(API + '/use-match', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId() }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 403 && d.error === 'insufficient_credits') return null;
      if (!r.ok || !d.grant) throw new Error('解锁失败（' + (d.error || r.status) + '）');
      return d.grant;
    };
    grant = await take();
    if (!grant) {
      const res = await payFlow('match_report');
      if (res !== 'paid') return null;
      grant = await take();
      if (!grant) throw new Error('付款已到账但积分未生效，请稍后点解锁重试，不会重复收费');
    }
    try {
      const r = await fetch(API + '/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01', 'x-grant': grant },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1500, temperature: 0.3, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }),
      });
      if (!r.ok) throw new Error('报告生成失败 (' + r.status + ')');
      const j = await r.json();
      const raw = ((j.content || []).find(b => b.type === 'text') || {}).text || '';
      if (!raw.trim()) throw new Error('报告内容为空，请重试');
      return raw;
    } catch (e) { await refund(grant); throw e; }
  };
})();
