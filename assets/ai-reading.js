/* 八字命盘解读（AI）。排盘成功后，接入老版 /bazi/v2/ 的同一套解读流程：
   /use-bazi 扣一次免费额度并拿一次性通行证 → /v1/messages 让 Claude 生成 → 失败时 /refund-grant 退回额度。
   后端、额度、提示词都沿用老版；新老两边共用浏览器里的 yzg_uid / yzg_utk，是同一个账号。
   发给 AI 的只有排盘结果字段（四柱、十神、藏干、长生、纳音、空亡、大运），不含姓名。
   触发：从首页直接排盘、「八字命盘解读」、以及事业/运势/感情/缘分/财富/职涯/平衡这些单人服务；合盘不调用 AI。所有服务合计免费 1 次。 */
(() => {
  const API = 'https://api.yizhige.top';
  const OLD_PAGE = '/bazi/v2/';
  const HOURS = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];
  const SYSTEM = '你是融合中国传统命理学与现代心理学的八字大师，精通《渊海子平》《三命通会》《五行大义》《滴天髓》《穷通宝鉴》等典籍。解读风格神秘有温度，言辞精准，善于说出让人"被看穿"的感觉。不夸张，不做绝对断言。';
  const FOCUS = '综合（综合四柱、五行、事业、财运、感情与大运，给出完整解读。）';

  /* 其他单人服务：各自的解读重点和栏目。提示词里的输出格式由 fields 生成；额度和后端与八字相同（合计免费 1 次）。 */
  const SERVICES = {
    career:  { name: '事业方向分析', focus: '适合发挥的方向与步调：天赋优势、适合的行业与角色、工作节奏、近期事业节点',
      fields: [['strengths', '天赋优势', '✦', '职场优势60字内'], ['directions', '适合方向', '🏛', '给出2-3个具体行业或角色方向，80字内'], ['rhythm', '工作节奏', '⚖', '适合的工作方式与团队角色，60字内'], ['cautions', '需要留意', '⚠', '事业上容易踩的坑，60字内'], ['timing', '近年节点', '⟳', '结合大运说明近几年的事业节奏，60字内']] },
    year:    { name: '今年运势指引', year: true, focus: '整理今年的机会、提醒与选择',
      fields: [['overview', '今年总览', '✦', '今年整体气氛，80字内'], ['opportunities', '机会所在', '☀', '今年适合主动争取的方面，80字内'], ['cautions', '需要留意', '⚠', '今年容易出状况的地方，80字内'], ['areas', '事业·财·感情', '🧭', '三方面各一句，100字内'], ['nextyear', '明年预告', '⟳', '明年整体走向的提示，60字内']] },
    heart:   { name: '感情命盘', focus: '你在关系中的需要与魅力：感情特质、吸引力、相处模式、容易反复的困扰',
      fields: [['style', '感情特质', '♡', '你在亲密关系里的底色，80字内'], ['charm', '你的魅力', '✦', '别人容易被你吸引的地方，60字内'], ['pattern', '相处模式与困扰', '◈', '容易反复出现的相处模式，只说性格互动规律，不编造具体事件，80字内'], ['partner', '适合的相处对象', '⚖', '什么样的相处方式对你更舒服，60字内']] },
    timing:  { name: '缘分时机', year: true, focus: '人际缘分与情感流动：桃花、缘分节奏、缘分较活跃的阶段',
      fields: [['flow', '缘分特质', '♡', '你的人际与情感流动方式，80字内'], ['peach', '桃花与人际', '✿', '桃花和人缘的特点，60字内'], ['windows', '缘分时机', '⟳', '结合大运流年说明哪些阶段缘分较活跃，只写年份范围，不要给出精确日期，80字内'], ['tips', '相处建议', '✦', '让缘分更顺的做法，60字内']] },
    wealth:  { name: '财富节奏', year: true, focus: '你的资源与累积方式：财富特质、适合的积累方式、容易漏财之处。只做命理角度的自我探索，不构成投资建议',
      fields: [['style', '财富特质', '💰', '你与金钱的关系，80字内'], ['path', '适合的积累方式', '🧭', '更适合稳健积累还是多元尝试，80字内'], ['risk', '容易漏财的地方', '⚠', '60字内'], ['timing', '财运节奏', '⟳', '结合大运说明近几年的节奏，60字内']] },
    path:    { name: '职涯命盘', focus: '从性格优势出发，整理人生下一步',
      fields: [['strengths', '性格优势', '✦', '最值得发挥的特质，80字内'], ['turning', '转折期特征', '⟳', '结合大运说明人生阶段的变化，80字内'], ['direction', '下一步方向', '🧭', '给出2-3条具体方向，80字内'], ['obstacles', '要突破的点', '⚠', '60字内']] },
    balance: { name: '平衡与成长', focus: '五行强弱与调整方向：哪些力量偏强、哪些偏弱、日常如何调整',
      fields: [['elements', '五行强弱', '⚖', '五行分布概括，60字内'], ['lacking', '偏弱的部分', '◈', '偏弱的五行意味着什么，60字内'], ['adjust', '日常调整建议', '✦', '只写生活习惯、环境、节奏层面的建议，不涉及保健品或药物，80字内'], ['growth', '成长方向', '🌱', '60字内']] },
  };
  const ganzhi = y => { const S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥'; const n = ((y - 4) % 60 + 60) % 60; return S[n % 10] + B[n % 12]; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
      t = 'tk_' + r; memTok = t; lsSet('yzg_utk', t);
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
    let user;
    if (!svc) {
      user = '请根据以下八字排盘数据进行深度解读。\n解读重点：' + FOCUS + yearLine + readMe + '\n\n【排盘数据】\n' + JSON.stringify(pack(pd, ctx), null, 2)
        + (notes.length ? '\n\n【补充说明】' + notes.join('') : '')
        + '\n\n【输出格式】直接输出JSON，不要markdown代码块，字符串内部不要出现英文双引号（强调请用「」）：{"mingge":"命格类型6-10字","mingge_desc":"命格总述80字内","rizhu_analysis":"日主深度解读100字内，必须说出表面与内心矛盾","wuxing_balance":"五行强弱60字内","career":"事业方80字内，给出2-3个具体方向","wealth":"财运分析60字内","relationship":"感情婚姻60字内","dayun_hint":"大运提示60字内，提及具体时间节点","locked_preview":"隐藏内容预览60字内，神秘且有吸引力，暗示关键转折年份或今年特殊信号","advice":"大师寄语20字内"}';
    } else {
      const shape = ['"title":"一句话概括6-12字"', '"summary":"总述80字内"'].concat(svc.fields.map(f => '"' + f[0] + '":"' + f[3] + '"'), ['"locked_preview":"隐藏内容预览60字内，神秘且有吸引力，暗示关键转折年份或特殊信号"', '"advice":"大师寄语20字内"']).join(',');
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
    setCard(card, '<p class="ai-loading"><i></i><span data-step>' + STEPS[0] + '</span></p>', 'is-loading');
    let n = 0; const el = card.querySelector('[data-step]');
    return setInterval(() => { n = (n + 1) % STEPS.length; if (el) el.textContent = STEPS[n]; }, 1500);
  }
  function showNote(card, msg, withRetry, retry) {
    setCard(card, '<p class="ai-note">' + esc(msg) + '</p>' + (withRetry ? '<button type="button" class="ai-retry">重试</button>' : ''), 'is-note');
    const b = card.querySelector('.ai-retry'); if (b) b.addEventListener('click', retry);
  }
  function showPaywall(card) {
    setCard(card,
      '<p class="ai-note">你的免费 AI 解读已经用完了。完整版有基础解读（¥9.9 起）和完整深批（¥19.9），在完整版里重新输入一次出生资料即可。</p>'
      + '<a class="ai-unlock" href="' + OLD_PAGE + '">去完整版查看</a>', 'is-note');
  }
  function sec(icon, title, text) { return '<div class="ai-sec"><b>' + icon + ' ' + title + '</b><p>' + esc(text || '—') + '</p></div>'; }
  const LOCK = r => '<div class="ai-lock"><div class="ai-lock-t">🔒 完整命局深批</div>'
    + '<ul><li>流年详批 · 今年每月关键时机</li><li>贵人方位 · 你的专属助运方向</li><li>命中转折点 · 具体年份与信号</li><li>感情细节 · 姻缘时机与对象特征</li><li>财富密码 · 最适合你的赚钱方式</li></ul>'
    + '<div class="ai-blur" aria-hidden="true">' + esc(r.locked_preview || '此命格隐藏着重要信号，解锁查看完整深批…') + '</div>'
    + '<a class="ai-unlock" href="' + OLD_PAGE + '">解锁完整深批 · ¥19.9</a>'
    + '<small>深批目前在完整版页面办理，需要在那里重新输入一次出生资料。</small></div>';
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
      + '<p class="ai-advice">“' + esc(r.advice || '命由己造，相由心生') + '”</p>'
      + '<div class="ai-lock"><div class="ai-lock-t">🔒 完整命局深批</div>'
      + '<ul><li>流年详批 · 今年每月关键时机</li><li>贵人方位 · 你的专属助运方向</li><li>命中转折点 · 具体年份与信号</li><li>感情细节 · 姻缘时机与对象特征</li><li>财富密码 · 最适合你的赚钱方式</li></ul>'
      + '<div class="ai-blur" aria-hidden="true">' + esc(r.locked_preview || '此命格隐藏着重要信号，解锁查看完整深批…') + '</div>'
      + '<a class="ai-unlock" href="' + OLD_PAGE + '">解锁完整深批 · ¥19.9</a>'
      + '<small>深批目前在完整版页面办理，需要在那里重新输入一次出生资料。</small></div>', 'is-done');
  }

  /* ---------- 流程 ---------- */
  const result = document.getElementById('chart-result');
  const form = document.getElementById('birth-form');
  if (!result || !form) return;
  let seq = 0;
  const ctxNow = () => {
    const v = (form.elements.birthTime && form.elements.birthTime.value) || '';
    const g = (form.elements.gender && form.elements.gender.value) || '';
    return { hourUnknown: !HOURS.includes(String(v).slice(0, 2)), hasGender: g === '男性' || g === '女性' };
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
        return d.error === 'limit_reached' ? showPaywall(card) : showNote(card, '暂时无法确认你的免费次数，请稍后重试。', true, () => run(card, chartP, ctx, mySeq));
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
      if (alive()) { if (ctx.svc) showServiceReading(card, rd, ctx.svc); else showReading(card, rd); }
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
})();
