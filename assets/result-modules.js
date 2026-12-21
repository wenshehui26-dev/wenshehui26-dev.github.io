/* 各服务专项结果（规则专项区块，与 ai-reading.js 的 AI 解读是两个区块）。由排盘接口返回的字段按规则推出，不联网查别的、免费。
   做法：给 fetch 套一层，记下排盘接口的返回；排盘结果出现后，按用户当前所在的服务页，在结果下面追加专项区块。
   每个专项都写明"依据"。措辞均为传统命理的通行说法，仅供自我探索参考。 */
(() => {
  const STEMS = '甲乙丙丁戊己庚辛壬癸';
  const BRS = '子丑寅卯辰巳午未申酉戌亥';
  const ZOD = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
  const EL_OF_STEM = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
  const EL_OF_BR = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
  const GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const CTL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const GOD_GROUP = { 比肩: '比劫', 劫财: '比劫', 食神: '食伤', 伤官: '食伤', 偏财: '财', 正财: '财', 七杀: '官杀', 正官: '官杀', 偏印: '印', 正印: '印' };
  const GROUPS = ['官杀', '食伤', '财', '印', '比劫'];
  const ELS = ['木', '火', '土', '金', '水'];
  const HE = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
  const CHONG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
  const HAI = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
  const HOURS = ['子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时'];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- 基础算法 ---------- */
  // 十神：以日主为准，看另一个天干与它的五行生克和阴阳
  function godOf(day, s) {
    const di = STEMS.indexOf(day), si = STEMS.indexOf(s);
    if (di < 0 || si < 0) return null;
    const de = EL_OF_STEM[di], se = EL_OF_STEM[si], same = (di % 2) === (si % 2);
    if (de === se) return same ? '比肩' : '劫财';
    if (GEN[de] === se) return same ? '食神' : '伤官';
    if (CTL[de] === se) return same ? '偏财' : '正财';
    if (CTL[se] === de) return same ? '七杀' : '正官';
    return same ? '偏印' : '正印';
  }
  // 公历年份 → 干支（立春前后的细分不处理，按年份取）
  const ganzhi = y => { const n = ((y - 4) % 60 + 60) % 60; return STEMS[n % 10] + BRS[n % 12]; };
  const pairIn = (list, a, b) => list.some(p => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
  const rel = (a, b) => (a === b ? '同' : pairIn(HE, a, b) ? '合' : pairIn(CHONG, a, b) ? '冲' : pairIn(HAI, a, b) ? '害' : '');
  const taohua = b => ('申子辰'.includes(b) ? '酉' : '寅午戌'.includes(b) ? '卯' : '巳酉丑'.includes(b) ? '午' : '亥卯未'.includes(b) ? '子' : '');
  const zodiac = b => ZOD[BRS.indexOf(b)] || '';

  /* ---------- 固定文案 ---------- */
  const GOD_PHASE = {
    比肩: '更看重自己的节奏与同伴，适合稳住阵脚，把自己的事做扎实。',
    劫财: '竞争与分享并存，留意资源、金钱和边界。',
    食神: '表达、享受与创造力比较活跃，适合输出和尝试。',
    伤官: '点子多、敢突破，也容易和规则、权威起摩擦。',
    偏财: '机会和流动变多，适合开拓、试水，也要防止分散。',
    正财: '偏向务实积累，适合稳扎稳打、经营长期的东西。',
    七杀: '压力和挑战较大，也是磨炼能力、逼自己成长的时候。',
    正官: '责任与规范增加，适合在体系或团队里往上走。',
    偏印: '偏向独自思考与钻研，想法独特，留意别把自己封得太紧。',
    正印: '适合学习、进修和接受帮助，容易得到支持。'
  };
  const GROUP_CHAR = { 官杀: '自律、有责任感，对自己要求高', 食伤: '表达欲强、点子多，不愿被框住', 财: '务实、重回报，有经营意识', 印: '爱思考，重理解与学习', 比劫: '独立、有主见，重平等' };
  const GROUP_CAREER = {
    官杀: '规则、责任与管理对你有吸引力，适合有明确职级、标准或要承担责任的环境。',
    食伤: '表达与创造是你的出口，适合内容、设计、教学、咨询等需要输出想法的工作。',
    财: '务实、重结果，适合和资源、交易、运营、客户打交道的工作。',
    印: '学习与积累是你的底气，适合研究、教育、专业技术等需要深度钻研的方向。',
    比劫: '自主性强、重伙伴与竞争，适合团队协作、合伙，或能自己说了算的工作。'
  };
  const REL_DAY = { 合: '与你的日支相合：人际与合作上更容易顺手。', 冲: '与你的日支相冲：变动、奔波感增加，重要决定多留余地。', 害: '与你的日支相害：小摩擦可能增多，把话说清楚比猜更有用。', 同: '与你的日支相同：容易有熟悉的事再来一遍的感觉。' };
  const REL_ZOD = (r, z) => ({ 合: `与你的生肖（${z}）相合，传统上视为较顺的一年。`, 冲: `与你的生肖（${z}）相冲，传统上称"冲太岁"，节奏容易被打乱，先稳住日常。`, 害: `与你的生肖（${z}）相害，传统上留意人际上的小摩擦。`, 同: `与你的生肖（${z}）相同，传统上称"值太岁"（本命年），宜稳不宜躁。` }[r]);
  const SPOUSE_PALACE = { 比劫: '伴侣更像同伴或对手，平等、各有主见。', 食伤: '相处里有玩笑和表达，你也容易在关系里照顾对方。', 财: '关系偏务实，重视经营，也在意付出有回馈。', 官杀: '关系里有责任感与约束感，你对伴侣有一定要求。', 印: '希望在关系里被理解、被照顾，看重精神上的依靠。' };
  const EL_THEME = { 木: '成长与规划', 火: '热情与表达', 土: '稳定与整理', 金: '规则与决断', 水: '学习与流动' };
  const EL_DO = { 木: '列一份成长计划，多去有绿植的地方走走', 火: '多社交、多表达，给自己安排一点热闹和运动', 土: '整理空间和日程，建立固定的作息', 金: '给事情设定标准和截止日，学着干脆地做取舍', 水: '多读多学，让思路流动起来，留一点安静独处的时间' };

  /* ---------- 解析 ---------- */
  function parse(data, ctx) {
    const bi = data.bazi_info, bz = bi.bazi, day = bi.daymaster;
    const use = i => !(i === 3 && ctx.hourUnknown);
    const byGod = {}, byGroup = {};
    GROUPS.forEach(g => { byGroup[g] = 0; });
    const add = g => { if (!GOD_GROUP[g]) return; byGod[g] = (byGod[g] || 0) + 1; byGroup[GOD_GROUP[g]] += 1; };
    bi.tg_cg_god.forEach((g, i) => { if (use(i)) add(g); });
    const hg = (i, gz) => (window.ChartFix ? ChartFix.hidGods(day, gz[1]) : String(bi.dz_cg_god[i]).split('|'));   // 藏干十神：按通行表自己算（接口把「子」藏干写成壬）
    bz.forEach((gz, i) => { if (use(i)) hg(i, gz).forEach(add); });
    const el = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    bz.forEach((gz, i) => {
      if (!use(i)) return;
      const se = EL_OF_STEM[STEMS.indexOf(gz[0])], be = EL_OF_BR[gz[1]];
      if (se) el[se] += 1;
      if (be) el[be] += 1;
    });
    let dayun = null, cur = -1;
    if (ctx.gender === '男性' || ctx.gender === '女性') {
      const dy = data.dayun_info;
      dayun = dy.big.map((gz, i) => ({ gz, year: dy.big_start_year[i], age: Math.floor(dy.big_start_age[i]), god: godOf(day, gz[0]) }));
      dayun.forEach((r, i) => { if (r.year <= ctx.nowYear) cur = i; });
    }
    return { bz, day, zhengge: (window.ChartFix && ChartFix.geju(day, bz[1])) || data.base_info.zhengge, byGod, byGroup, el, dayun, cur, ctx,
      dayBr: bz[2][1], yearBr: bz[0][1], monthBr: bz[1][1], hourBr: use(3) ? bz[3][1] : null,
      spouseGod: hg(2, bz[2])[0] };
  }
  const topOf = (obj, keys) => { const mx = Math.max(...keys.map(k => obj[k])); return { mx, keys: mx > 0 ? keys.filter(k => obj[k] === mx) : [] }; };
  const bars = (obj, keys) => {
    const mx = Math.max(1, ...keys.map(k => obj[k]));
    return '<div class="sr-bars">' + keys.map(k => `<div class="sr-bar"><span>${k}</span><i style="--w:${Math.round(obj[k] / mx * 100)}%"></i><em>${obj[k]}</em></div>`).join('') + '</div>';
  };
  const NO_DAYUN = ['大运', '没有选择性别，大运无法排出。返回修改性别再试一次，就能看到这一项。'];
  const dayunLine = p => {
    if (!p.dayun) return NO_DAYUN;
    if (p.cur < 0) return ['当前阶段', '尚未起运，目前是起运前的阶段。'];
    const c = p.dayun[p.cur];
    return ['当前大运', `当前大运「${c.gz}」，天干对你是「${c.god}」：${GOD_PHASE[c.god]}`];
  };

  /* ---------- 8 个专项 ---------- */
  const MODULES = {
    bazi: { name: '八字命盘解读', basis: '天干与地支藏干里，各类十神出现的个数', build(p) {
      const t = topOf(p.byGroup, GROUPS), none = GROUPS.filter(g => p.byGroup[g] === 0);
      return [{ rows: [
        ['最突出', t.keys.length ? `${t.keys.join('、')}（各 ${t.mx} 个）：${t.keys.map(g => GROUP_CHAR[g]).join('；')}。` : '十神个数都很少，整体偏均衡。'],
        none.length ? ['偏弱', `${none.join('、')}：命盘里这一类力量不显，生活里需要有意识地自己补位。`] : ['整体', '五类十神都有，结构比较完整。']
      ], html: bars(p.byGroup, GROUPS) }];
    } },
    career: { name: '事业方向分析', basis: '十神分布、命盘格局、当前十年大运的十神', build(p) {
      const t = topOf(p.byGroup, GROUPS);
      return [{ rows: [
        ['倾向', t.keys.length ? t.keys.map(g => `${g}：${GROUP_CAREER[g]}`).join(' ') : '各类十神都很少，方向更看后天的选择。'],
        ['格局', `命盘格局为「${p.zhengge}」（按月令${p.monthBr}的本气取格，是简化的通行取法，不同流派会有出入）。传统上用它描述行事风格，这里只作参考。`],
        dayunLine(p)
      ], html: bars(p.byGroup, GROUPS) }];
    } },
    year: { name: '今年运势指引', basis: '流年天干对日主的十神，流年地支与日支、生肖的合冲害', build(p) {
      const ys = [p.ctx.nowYear]; if (p.ctx.nowMonth >= 10) ys.push(p.ctx.nowYear + 1);
      const blocks = ys.map((y, yi) => {
        const gz = ganzhi(y), god = godOf(p.day, gz[0]), rd = rel(gz[1], p.dayBr), rz = rel(gz[1], p.yearBr);
        const rows = [['天干', `${gz[0]}，对你是「${god}」：${GOD_PHASE[god]}`]];
        if (rd) rows.push(['日支', `流年地支"${gz[1]}"${REL_DAY[rd]}`]);
        if (rz) rows.push(['生肖', `流年地支"${gz[1]}"${REL_ZOD(rz, zodiac(p.yearBr))}`]);
        if (!rd && !rz) rows.push(['合冲害', `流年地支"${gz[1]}"与你的日支、生肖都没有明显的合、冲、害，整体偏平稳。`]);
        return { h: `${yi === 0 ? '今年' : '明年'}流年 ${gz}`, rows };
      });
      blocks.push({ rows: [dayunLine(p)] });
      return blocks;
    } },
    heart: { name: '感情命盘', basis: '日支（配偶宫）的十神、配偶星个数、日支与其他地支的合冲害、桃花', build(p) {
      const g = p.ctx.gender;
      const sp = g === '女性' ? ['官杀'] : g === '男性' ? ['财'] : ['官杀', '财'];
      const n = sp.reduce((s, k) => s + p.byGroup[k], 0);
      const label = g === '女性' ? '官杀（传统上的"夫星"）' : g === '男性' ? '财（传统上的"妻星"）' : '官杀与财（未选性别，两者合计）';
      const nTxt = n === 0 ? '配偶星不显，传统上认为缘分更看大运、流年的引动。' : n <= 2 ? '配偶星清晰，关系的线索比较明确。' : '配偶星偏多，选择或牵绊都比较多，需要学会取舍。';
      const others = [['月支', p.monthBr], ['年支', p.yearBr], ['时支', p.hourBr]].filter(x => x[1]);
      const rels = others.map(([nm, b]) => [nm, b, rel(p.dayBr, b)]).filter(x => x[2]);
      const th = new Set([taohua(p.dayBr), taohua(p.yearBr)].filter(Boolean));
      const brs = [p.yearBr, p.monthBr, p.dayBr, p.hourBr].filter(Boolean);
      const have = [...th].filter(b => brs.includes(b));
      return [{ rows: [
        ['配偶宫', `日支"${p.dayBr}"，本气是「${p.spouseGod}」：${SPOUSE_PALACE[GOD_GROUP[p.spouseGod]]}（传统说法）`],
        ['配偶星', `${label}共 ${n} 个：${nTxt}`],
        ['日支关系', rels.length ? rels.map(([nm, b, r]) => `日支"${p.dayBr}"与${nm}"${b}"${r === '同' ? '相同' : '相' + r}`).join('；') + '。' : '日支与其余地支没有明显的合、冲、害。'],
        ['桃花', have.length ? `命里带桃花（桃花位"${have.join('、')}"），传统上与人缘、异性缘有关。` : `命里没有直接的桃花位（桃花位"${[...th].join('、') || '无'}"），人缘更靠后天经营。`]
      ] }];
    } },
    timing: { name: '缘分时机', basis: '桃花位、流年地支与日支的合、下一步大运', build(p) {
      const th = new Set([taohua(p.dayBr), taohua(p.yearBr)].filter(Boolean));
      const ys = [p.ctx.nowYear]; if (p.ctx.nowMonth >= 10) ys.push(p.ctx.nowYear + 1);
      const blocks = ys.map((y, yi) => {
        const gz = ganzhi(y), b = gz[1], hits = [];
        if (th.has(b)) hits.push(`流年地支"${b}"正是你的桃花位，传统上对应人际和缘分更活跃的阶段。`);
        if (rel(b, p.dayBr) === '合') hits.push(`流年地支"${b}"与你的日支相合，传统上视为亲近与相遇更容易发生的阶段。`);
        if (rel(b, p.dayBr) === '冲') hits.push(`流年地支"${b}"与你的日支相冲，传统上视为关系变化较明显的阶段，多沟通。`);
        return { h: `${yi === 0 ? '今年' : '明年'}流年 ${gz}`, rows: [['缘分信号', hits.length ? hits.join('') : '没有明显的桃花或合冲信号，缘分顺其自然。']] };
      });
      const last = [];
      if (p.dayun) {
        const nxt = p.dayun.find(r => r.year > p.ctx.nowYear);
        last.push(nxt ? ['下一阶段大运', `约 ${nxt.age} 岁起进入「${nxt.gz}」大运，天干对你是「${nxt.god}」：${GOD_PHASE[nxt.god]}`] : ['下一阶段大运', '八步大运已经走完，没有更后面的了。']);
      } else last.push(NO_DAYUN);
      blocks.push({ rows: last });
      return blocks;
    } },
    wealth: { name: '财富节奏', basis: '财星、食伤、比劫的个数，大运天干里的财星', build(p) {
      const c = p.byGroup, zc = p.byGod['正财'] || 0, pc = p.byGod['偏财'] || 0;
      const rows = [['财星', c['财'] === 0 ? '命盘里财星不显：财富更多靠技能、积累，或大运、流年的引动。' : `正财 ${zc} 个、偏财 ${pc} 个：${zc > pc ? '收入偏稳定、按部就班。' : pc > zc ? '收入偏灵活，有机会性的来源。' : '稳定与机会两种来源都有。'}`]];
      if (c['食伤'] > 0 && c['财'] > 0) rows.push(['结构', '有食伤生财的结构：靠技能、创意或服务变现，更顺。']);
      if (c['比劫'] >= 2 && c['财'] > 0) rows.push(['提醒', '比劫偏多，传统上称"争财"：合伙、借贷、大额分享要先讲清楚。']);
      if (c['财'] === 0 && c['食伤'] > 0) rows.push(['出路', '没有财星但有食伤：先把技能和作品做出来，再谈变现。']);
      if (p.dayun) {
        const w = p.dayun.filter(r => GOD_GROUP[r.god] === '财');
        rows.push(['大运里的财星', w.length ? w.map(r => `约 ${r.age} 岁起的「${r.gz}」大运（${r.god}）`).join('；') + '。这些大运阶段传统上更容易与财有关。' : '八步大运的天干里没有财星。']);
      } else rows.push(NO_DAYUN);
      return [{ rows, html: bars(c, GROUPS) }];
    } },
    path: { name: '职涯命盘', basis: '十神分布与八步大运天干对日主的十神（按大运阶段计）；与事业方向分析的区别：这里看人生阶段的节奏与转折，不看行业适配', build(p) {
      const t = topOf(p.byGroup, GROUPS), weak = GROUPS.filter(g => p.byGroup[g] === 0);
      const rows = [
        ['性格优势', t.keys.length ? t.keys.map(g => `${g}：${GROUP_CHAR[g]}`).join('；') + '。这是你做事时最顺手的底色，选方向时优先让它有发挥空间。' : '十神分布偏均衡，优势更看后天积累与选择。'],
        ['格局底色', `命盘格局为「${p.zhengge}」（按月令${p.monthBr}本气取格的简化通行取法）。它描述的是你长期的行事风格，不是某一份工作的答案。`]
      ];
      if (weak.length) rows.push(['需要补位', `${weak.join('、')}不显：这类力量在生活里要靠意识去补，比如找互补的伙伴、或给自己定外部规则。`]);
      if (!p.dayun) { rows.push(NO_DAYUN); return [{ rows, html: bars(p.byGroup, GROUPS) }]; }
      rows.push(dayunLine(p));
      const nxt = p.dayun[p.cur + 1];
      rows.push(nxt ? ['下一阶段', `约 ${nxt.age} 岁起进入「${nxt.gz}」大运，天干对你是「${nxt.god}」：${GOD_PHASE[nxt.god]}提前一两年为这个节奏做准备，转折会顺很多。`]
        : ['下一阶段', '八步大运已经走完，后面的节奏更看流年与自己的选择。']);
      const tl = '<ol class="sr-tl">' + p.dayun.map((r, i) => `<li${i === p.cur ? ' class="is-now"' : ''}><b>${r.age} 岁起${i === p.cur ? ' · 当前阶段' : ''}</b><span>${esc(r.gz)}　${esc(r.god)}</span><em>${esc(GOD_PHASE[r.god])}</em></li>`).join('') + '</ol>';
      return [{ rows, html: bars(p.byGroup, GROUPS) + tl }];
    } },
    balance: { name: '平衡与成长', basis: '天干与地支本气的五行个数', build(p) {
      const lack = ELS.filter(e => p.el[e] === 0), many = ELS.filter(e => p.el[e] >= 3);
      const rows = [];
      if (!lack.length && !many.length) rows.push(['整体', '五行比较均匀，没有特别突出或缺失的一块。']);
      lack.forEach(e => rows.push([`缺「${e}」`, `这是命盘里的空白，对应"${EL_THEME[e]}"。生活里可以有意识地多安排一点：${EL_DO[e]}。`]));
      many.forEach(e => rows.push([`「${e}」偏多`, `"${EL_THEME[e]}"这一类特质会很突出，留意别用力过度，给其他方面也留点位置。`]));
      return [{ rows, html: bars(p.el, ELS) }];
    } }
  };

  const renderBlock = b => (b.h ? `<h4>${esc(b.h)}</h4>` : '') + '<ul class="sr-list">' + b.rows.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join('') + '</ul>' + (b.html || '');
  function buildHtml(key, data, ctx) {
    const m = MODULES[key]; if (!m) return '';
    const blocks = m.build(parse(data, ctx));
    return `<section class="svc-result" data-svc="${esc(key)}"><span class="eyebrow">专项 · ${esc(m.name)}</span>`
      + blocks.map(renderBlock).join('')
      + `<small class="sr-basis">依据：${esc(m.basis)}。仅供自我探索参考。</small></section>`;
  }

  /* ---------- 接入：记下排盘接口的返回，结果出现后追加专项 ---------- */
  /* ---------- 把结果改成"以该服务为主"：专项放最前，命盘基础收进折叠区 ---------- */
  function lead(result, key) {
    const mod = MODULES[key];
    if (!mod || key === 'bazi') return;                 // 八字命盘解读本身就是四柱，保持原样
    const svc = result.querySelector('.svc-result');
    const h3 = result.querySelector('h3');
    if (!svc || !h3 || result.querySelector('details.chart-base')) return;
    const eyebrow = result.querySelector(':scope > .eyebrow');
    const m = /^(.+?)，你的八字$/.exec(h3.textContent);
    h3.textContent = (m ? m[1] + '，' : '') + '你的' + mod.name;
    if (eyebrow) eyebrow.textContent = '易知阁 · ' + mod.name;
    const own = svc.querySelector(':scope > .eyebrow'); if (own) own.remove();   // 标题已经写了服务名，不重复
    svc.classList.add('is-lead');
    // h3 与专项之间的内容（四柱、日主、格局、空亡、起运、大运）整体收进折叠区
    const base = [];
    for (let n = h3.nextElementSibling; n && n !== svc; n = n.nextElementSibling) { if (n.classList.contains('chart-note') || n.classList.contains('ai-reading')) continue; base.push(n); }   // 节气交接提示留在折叠区外
    const det = document.createElement('details');
    det.className = 'chart-base';
    const sum = document.createElement('summary');
    sum.textContent = '查看命盘基础（四柱、日主、大运）';
    det.appendChild(sum);
    base.forEach(n => det.appendChild(n));
    svc.after(det);
    const note = result.querySelector(':scope > .chart-note'); if (note) det.after(note);
  }

  const API_RE = /api\.yizhige\.top\/yuanfenju/;
  const _fetch = window.fetch;
  window.fetch = function (input, init) {
    const p = _fetch.apply(this, arguments);
    try {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (API_RE.test(url)) {
        window.__chartP = p.then(r => r.clone().json()).then(j => (j && j.errcode === 0 ? j.data : null)).catch(() => null);
      }
    } catch (e) { /* 不影响原请求 */ }
    return p;
  };

  const result = document.getElementById('chart-result');
  const form = document.getElementById('birth-form');
  const ctxNow = () => {
    const v = (form && form.elements.birthTime && form.elements.birthTime.value) || '';
    const g = (form && form.elements.gender && form.elements.gender.value) || '';
    const d = new Date();
    return { gender: g, hourUnknown: !HOURS.includes(String(v).slice(0, 2)), nowYear: d.getFullYear(), nowMonth: d.getMonth() + 1 };
  };
  if (result) {
    new MutationObserver(() => {
      if (!result.querySelector('.pillars') || result.querySelector('.svc-result')) return;
      const key = document.body.dataset.service;
      if (!key || !MODULES[key] || !window.__chartP) return;
      Promise.resolve(window.__chartP).then(data => {
        if (!data || result.querySelector('.svc-result') || !result.querySelector('.pillars')) return;
        let html = '';
        try { html = buildHtml(key, data, ctxNow()); } catch (e) { console.warn('[result-modules]', e); }
        if (!html) return;
        const tail = result.querySelector('.result-disclaimer');
        if (tail) tail.insertAdjacentHTML('beforebegin', html); else result.insertAdjacentHTML('beforeend', html);
        try { lead(result, key); } catch (e) { console.warn('[result-modules] lead', e); }
      });
    }).observe(result, { childList: true, subtree: true });
  }

  window.SvcResult = { MODULES, buildHtml, parse, test: { godOf, ganzhi, rel, taohua, zodiac } };
})();
