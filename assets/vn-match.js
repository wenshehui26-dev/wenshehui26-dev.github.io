/* 合盘：两人填表（对话式）
   入口：首页里带“合盘”字样的卡片 / 榜单行，点击后进入合盘模式；其余入口仍是单人八字。
   流程：你的 日期→时辰→性别→称呼 → TA 的 日期→时辰→性别→称呼 → 两次排盘 → 对照小结
   小结只依据：日主五行的生克比和、日柱地支的合/冲/害、两人五行互补。规则固定，不调用 AI。
   依赖 vn-enhance.js 暴露的 window.VN（逐字台词 / 语音）。 */
(() => {
  const overlay = document.getElementById('birth-overlay');
  const stage = overlay && overlay.querySelector('.vn-stage');
  const box = overlay && overlay.querySelector('.vn-textbox');
  const intro = document.getElementById('vn-intro');
  const soloForm = document.getElementById('birth-form');
  const soloResult = document.getElementById('chart-result');
  if (!overlay || !stage || !box || !intro || !soloForm || !soloResult) return;

  const body = document.body;
  const API = 'https://api.yizhige.top/yuanfenju';
  const HOUR_OF = { '子时': 0, '丑时': 1, '寅时': 3, '卯时': 5, '辰时': 7, '巳时': 9, '午时': 11, '未时': 13, '申时': 15, '酉时': 17, '戌时': 19, '亥时': 21 };
  const TIME_OPTS = [['unknown', '不确定', '没关系'], ['子时', '子时', '23:00–00:59'], ['丑时', '丑时', '01:00–02:59'], ['寅时', '寅时', '03:00–04:59'], ['卯时', '卯时', '05:00–06:59'],
    ['辰时', '辰时', '07:00–08:59'], ['巳时', '巳时', '09:00–10:59'], ['午时', '午时', '11:00–12:59'], ['未时', '未时', '13:00–14:59'], ['申时', '申时', '15:00–16:59'],
    ['酉时', '酉时', '17:00–18:59'], ['戌时', '戌时', '19:00–20:59'], ['亥时', '亥时', '21:00–22:59']];
  const GENDER_OPTS = [['女性', '女性', ''], ['男性', '男性', ''], ['不指定', '不说了', '']];
  const STEPS = [
    { w: 'a', k: 'date', t: 'date', say: '好，那我们一起看。先从你开始——你是哪一天出生的？' },
    { w: 'a', k: 'time', t: 'time', say: '你出生的时辰，还记得吗？' },
    { w: 'a', k: 'gender', t: 'gender', say: '方便告诉我你的性别吗？不说也没关系。' },
    { w: 'a', k: 'name', t: 'name', say: '我该怎么称呼你？', ph: '如何称呼你？（可不填）' },
    { w: 'b', k: 'date', t: 'date', say: '好，记下你了。那另一位呢——TA 是哪一天出生的？' },
    { w: 'b', k: 'time', t: 'time', say: 'TA 出生的时辰，知道吗？不确定也可以。' },
    { w: 'b', k: 'gender', t: 'gender', say: 'TA 的性别是？' },
    { w: 'b', k: 'name', t: 'name', say: '最后一步了。TA 叫什么？昵称也可以，不填就叫“TA”。', ph: 'TA 的称呼（可不填）' }
  ];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VN = () => window.VN;

  /* ---------- 入口：带“合盘”的卡片进入合盘模式 ---------- */
  document.querySelectorAll('.service-card, .rank-row').forEach(el => {
    if (el.textContent.includes('合盘')) el.dataset.birthMode = 'match';
  });
  // 恋爱那一栏里，“关系合盘”原来排第 3，要往右滑才看得到；挪到第一张，并重新编号
  const loveTrack = document.getElementById('love-cards');
  const matchCard = loveTrack && loveTrack.querySelector('.service-card[data-birth-mode="match"]');
  if (matchCard && loveTrack.firstElementChild !== matchCard) {
    loveTrack.insertBefore(matchCard, loveTrack.firstElementChild);
    [...loveTrack.children].forEach((c, i) => {
      const idx = c.querySelector('.service-index');
      if (idx) idx.textContent = '0' + (i + 1);
    });
  }
  let introHiddenByMe = false;
  const setMode = mode => {
    body.dataset.birthMode = mode;
    if (mode === 'match') {
      if (!intro.hidden) { intro.hidden = true; introHiddenByMe = true; }
      box.classList.remove('is-result');
    } else {
      if (introHiddenByMe) { intro.hidden = false; introHiddenByMe = false; }
      box.classList.remove('is-match-result');
      box.classList.toggle('is-result', !soloResult.hidden && !!soloResult.querySelector('.pillars'));
    }
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open-birth]');
    if (t) setMode(t.dataset.birthMode === 'match' ? 'match' : 'solo');
  }, true);

  /* ---------- 构建两人填表（对话式，沿用弹窗里的样式） ---------- */
  const form = document.createElement('form');
  form.id = 'match-form'; form.className = 'guided-form'; form.noValidate = true; form.autocomplete = 'off';
  const progress = document.createElement('div');
  progress.id = 'match-progress'; progress.className = 'vn-progress vm-progress'; progress.setAttribute('aria-hidden', 'true');
  const result = document.createElement('div');
  result.id = 'match-result'; result.className = 'chart-result vm-result'; result.hidden = true; result.setAttribute('aria-live', 'polite');
  soloForm.after(form); soloForm.after(progress); soloResult.after(result);

  const dots = [];
  const addLab = txt => { const em = document.createElement('em'); em.className = 'vm-lab'; em.textContent = txt; progress.appendChild(em); };
  addLab('你');
  STEPS.forEach((s, i) => { if (i === 4) addLab('TA'); const d = document.createElement('i'); progress.appendChild(d); dots.push(d); });

  const data = { a: {}, b: {} };
  let cur = 0, pendingEcho = '';
  const today = new Date().toISOString().slice(0, 10);

  const makeChips = (opts, onPick) => {
    const wrap = document.createElement('div'); wrap.className = 'vn-chips';
    opts.forEach(([val, main, sub]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'vn-chip';
      const m = document.createElement('b'); m.textContent = main; b.appendChild(m);
      if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); }
      b.addEventListener('click', () => {
        wrap.querySelectorAll('.is-picked').forEach(x => x.classList.remove('is-picked'));
        b.classList.add('is-picked');
        const echo = sub && val !== 'unknown' ? `${main}（${sub}）` : (val === 'unknown' ? '不确定' : main);
        setTimeout(() => onPick(val, echo), 220);
      });
      wrap.appendChild(b);
    });
    return wrap;
  };

  const stepEls = STEPS.map((s, i) => {
    const st = document.createElement('div');
    st.className = 'dialog-step'; st.dataset.step = i; if (i) st.hidden = true;
    const p = document.createElement('p');
    p.className = 'dialog-say vn-say'; p.textContent = s.say; p.dataset.full = s.say; p.dataset.lang = 'zh-CN'; p.dataset.voice = '/assets/voice/match-' + i + '.mp3';
    st.appendChild(p);
    if (s.t === 'date' || s.t === 'name') {
      const wrap = document.createElement('div'); wrap.className = 'vn-input';
      const inp = document.createElement('input');
      inp.name = s.w + '_' + s.k; inp.autocomplete = 'off';
      if (s.t === 'date') { inp.type = 'date'; inp.required = true; inp.max = today; }
      else { inp.type = 'text'; inp.maxLength = 20; inp.placeholder = s.ph || ''; }
      wrap.appendChild(inp); st.appendChild(wrap);
      const nx = document.createElement('button'); nx.type = 'button'; nx.className = 'vn-next'; nx.setAttribute('aria-label', '继续'); nx.textContent = '→';
      const go = () => {
        if (s.t === 'date') {
          if (!inp.value) { inp.reportValidity(); return; }
          const [y, m, d] = inp.value.split('-');
          advance(s, inp.value, `${y}年${Number(m)}月${Number(d)}日`);
        } else {
          const v = inp.value.trim();
          advance(s, v, v);
        }
      };
      nx.addEventListener('click', go);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      st.appendChild(nx);
    } else {
      st.classList.add('is-chip-step');
      st.appendChild(makeChips(s.t === 'time' ? TIME_OPTS : GENDER_OPTS, (val, echo) => advance(s, val, echo)));
    }
    form.appendChild(st);
    return st;
  });

  const paintProgress = () => dots.forEach((d, i) => { d.classList.toggle('is-active', i === cur); d.classList.toggle('is-done', i < cur); });
  const show = (i, delay = 200) => {
    cur = i;
    stepEls.forEach((s, idx) => { s.hidden = idx !== i; });
    paintProgress();
    const st = stepEls[i];
    const old = st.querySelector('.vn-echo'); if (old) old.remove();
    if (pendingEcho) {
      const echo = document.createElement('div'); echo.className = 'vn-echo'; echo.textContent = pendingEcho;
      st.insertBefore(echo, st.firstChild); pendingEcho = '';
    }
    const say = st.querySelector('.vn-say');
    if (VN() && say) VN().type(say, delay);
  };
  const advance = (s, value, echo) => {
    data[s.w][s.k] = value;
    pendingEcho = echo || '';
    if (cur + 1 < STEPS.length) show(cur + 1); else submit();
  };
  form.addEventListener('click', e => {
    const say = e.target.closest('.vn-say');
    if (say && VN() && VN().typing() === say) VN().finish(say);
  });
  form.addEventListener('submit', e => e.preventDefault());

  /* ---------- 开始 / 结束一次合盘会话 ---------- */
  const start = () => {
    data.a = {}; data.b = {}; pendingEcho = '';
    result.hidden = true; result.innerHTML = '';
    box.classList.remove('is-match-result');
    form.querySelectorAll('input').forEach(i => { i.value = ''; });
    form.querySelectorAll('.is-picked').forEach(c => c.classList.remove('is-picked'));
    stepEls.forEach(s => { const o = s.querySelector('.vn-echo'); if (o) o.remove(); });
    let delay = 300;
    if (VN() && !VN().reduce) {
      stage.classList.add('is-entering', 'is-closed');
      setTimeout(() => stage.classList.remove('is-closed'), 650);
      delay = 1700;
    }
    show(0, delay);
  };
  let wasOpen = false;
  new MutationObserver(() => {
    const isOpen = overlay.classList.contains('open');
    if (isOpen && !wasOpen && body.dataset.birthMode === 'match') start();
    if (!isOpen && wasOpen && VN()) { VN().stop(); VN().speaker.stop(); }
    wasOpen = isOpen;
  }).observe(overlay, { attributes: true, attributeFilter: ['class'] });

  /* ---------- 排盘（两次）+ 对照 ---------- */
  const STEM_EL = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const BR_EL = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
  const GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const CTL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  const pairIn = (list, x, y) => list.some(p => (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x));
  const HE = ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'];
  const CHONG = ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'];
  const HAI = ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'];
  const ELS = ['木', '火', '土', '金', '水'];

  // 请求失败（网络断了、被拦截）时自动重试一次；接口明确回了"不行"（errcode 不为 0）不重试
  const fetchOnce = async body => {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (j.errcode !== 0) { const e = new Error(j.errmsg || 'bad_response'); e.noRetry = true; throw e; }
    return j;
  };
  const fetchChart = async p => {
    const [y, m, d] = String(p.date).split('-').map(Number);
    const timeKey = String(p.time || '').slice(0, 2);
    const hourUnknown = !(timeKey in HOUR_OF);
    const body = { year: y, month: m, day: d, hours: hourUnknown ? 12 : HOUR_OF[timeKey], minute: 0, sex: p.gender === '女性' ? 2 : 1 };
    let j, lastErr;
    for (let k = 0; k < 2 && !j; k++) {
      try { j = await fetchOnce(body); }
      catch (err) { lastErr = err; if (err && err.noRetry) break; if (k === 0) await new Promise(res => setTimeout(res, 700)); }
    }
    if (!j) throw lastErr;
    return { bi: j.data.bazi_info, hourUnknown, term: j.data.term_info, y, m, d, timeKey };
  };
  // 故障代码：失败时显示在提示后面，方便截图后定位原因
  const diag = err => {
    if (!err) return '?';
    if (err.name === 'TypeError') return 'NET ' + String(err.message || '').slice(0, 30);
    if (err.name === 'SyntaxError') return 'JSON';
    return String(err.name || 'Error').slice(0, 12) + ' ' + String(err.message || '').slice(0, 30);
  };
  const countEls = c => {
    const n = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    c.bi.bazi.forEach((gz, i) => {
      if (i === 3 && c.hourUnknown) return;     // 时辰未知：时柱是占位，不计入
      if (STEM_EL[gz[0]]) n[STEM_EL[gz[0]]] += 1;
      if (BR_EL[gz[1]]) n[BR_EL[gz[1]]] += 1;
    });
    return n;
  };

  function analyze(A, B, nA, nB) {
    const out = { notes: [] };
    const ea = STEM_EL[A.bi.bazi[2][0]], eb = STEM_EL[B.bi.bazi[2][0]];
    let rel, relKind;
    if (ea === eb) { relKind = 'same'; rel = `${nA}和${nB}的日主同属${ea}：像照镜子，容易懂对方，也容易在对方身上看到自己不太喜欢的那一面。`; }
    else if (GEN[ea] === eb) { relKind = 'gen'; rel = `${nA}的日主属${ea}，生${nB}的日主${eb}：${nA}更像付出、滋养的一方，${nB}在身边容易放松；只是别让付出变成默认。`; }
    else if (GEN[eb] === ea) { relKind = 'gen'; rel = `${nB}的日主属${eb}，生${nA}的日主${ea}：${nB}更像付出、滋养的一方，${nA}在身边容易放松；只是别让付出变成默认。`; }
    else if (CTL[ea] === eb) { relKind = 'ctl'; rel = `${nA}的日主属${ea}，克${nB}的日主${eb}：${nA}容易主导节奏，话说得直了会让对方有压力，多留一点余地。`; }
    else { relKind = 'ctl'; rel = `${nB}的日主属${eb}，克${nA}的日主${ea}：${nB}容易主导节奏，话说得直了会让对方有压力，多留一点余地。`; }
    out.notes.push(['日主', rel]);

    const da = A.bi.bazi[2][1], db = B.bi.bazi[2][1];
    let br, brKind;
    if (da === db) { brKind = 'same'; br = `两人同为“${da}”：生活节奏和习惯比较接近，相处不费力。`; }
    else if (pairIn(HE, da, db)) { brKind = 'he'; br = `${nA}的“${da}”与${nB}的“${db}”相合：容易有默契，亲近感来得快。`; }
    else if (pairIn(CHONG, da, db)) { brKind = 'chong'; br = `${nA}的“${da}”与${nB}的“${db}”相冲：容易有火花，也容易有摩擦；遇事多留一点沟通的缓冲。`; }
    else if (pairIn(HAI, da, db)) { brKind = 'hai'; br = `${nA}的“${da}”与${nB}的“${db}”相害：大方向没问题，细节上容易有小别扭，把话说清楚比猜更有用。`; }
    else { brKind = 'none'; br = `${nA}的“${da}”与${nB}的“${db}”没有明显的合或冲，相处得怎样，更看两个人各自怎么经营。`; }
    out.notes.push(['日支', br]);

    const ca = countEls(A), cb = countEls(B);
    const fillA = ELS.filter(e => ca[e] === 0 && cb[e] >= 2);   // 你缺，TA 有
    const fillB = ELS.filter(e => cb[e] === 0 && ca[e] >= 2);
    const parts = [];
    if (fillA.length) parts.push(`${nA}的盘里缺${fillA.join('、')}，${nB}的盘里正好有，能补上一块`);
    if (fillB.length) parts.push(`${nB}的盘里缺${fillB.join('、')}，${nA}的盘里正好有，能补上一块`);
    out.notes.push(['五行', parts.length ? parts.join('；') + '。' : '两人的五行分布里，没有哪一边的缺口正好被对方补上，互补不算明显。']);
    if (A.hourUnknown || B.hourUnknown) out.notes.push(['说明', '有一方时辰未定，时柱没有计入五行统计，结果更保守一些。']);

    [[A, nA], [B, nB]].forEach(([c, n]) => {
      const t = window.ChartFix ? ChartFix.nodeText(c.term, c.y, c.m, c.d, c.hourUnknown ? '' : c.timeKey, c.hourUnknown, c.bi.bazi) : '';
      if (t) out.notes.push(['节气', n + '：' + t]);
    });

    out.host = brKind === 'he' ? '你们的日支是相合的呢……坐在一起很自然。'
      : brKind === 'chong' ? '嗯……你们之间有点火花哦，不过不一定是坏事。'
      : brKind === 'hai' ? '有一点小别扭的地方，不过说开了就好。'
      : relKind === 'gen' ? '你们的日主是相生的关系，感觉你们能互相滋养。'
      : relKind === 'ctl' ? '你们的日主有一点相克，相处时要多留心彼此的节奏。'
      : '来，我把你们两个人的盘放在一起看了……';
    out.ca = ca; out.cb = cb;
    return out;
  }

  const col = (who, c, cnt) => {
    const pos = ['年', '月', '日', '时'];
    const ps = c.bi.bazi.map((gz, i) => (i === 3 && c.hourUnknown)
      ? `<span><small>${pos[i]}</small><b>待补</b></span>`
      : `<span><small>${pos[i]}</small><b>${esc(gz)}</b></span>`).join('');
    const el = STEM_EL[c.bi.bazi[2][0]];
    return `<div class="vm-col"><b class="vm-who">${esc(who)}</b><div class="vm-p">${ps}</div>`
      + `<small class="vm-meta">日主 ${esc(c.bi.daymaster)}${el || ''}<br>${ELS.map(e => e + cnt[e]).join(' ')}</small></div>`;
  };

  async function submit() {
    box.classList.add('is-match-result');
    result.hidden = false;
    result.innerHTML = '<p class="vm-wait">正在把两个人的盘放在一起……</p>';
    const nA = (data.a.name || '').trim() || '你', nB = (data.b.name || '').trim() || 'TA';
    let A, B;
    try {
      [A, B] = await Promise.all([fetchChart(data.a), fetchChart(data.b)]);
    } catch (err) {
      result.innerHTML = '<p>' + esc(window.ChartFix ? ChartFix.errText(err) : '排盘服务暂时无法连接，请稍后再试。') + (err && err.message === 'invalid_date' ? '' : ' <small>（故障代码：' + esc(diag(err)) + '）</small>') + '</p><div class="vm-actions"><button type="button" class="vm-btn primary" data-vm-act="again">重新填写</button></div>';
      return;
    }
    const r = analyze(A, B, nA, nB);
    result.innerHTML = `<p class="dialog-say host-reaction vm-host">${esc(r.host)}</p>`
      + `<span class="eyebrow">易知阁合盘</span><h3>${esc(nA)} × ${esc(nB)}</h3>`
      + `<div class="vm-pair">${col(nA, A, r.ca)}${col(nB, B, r.cb)}</div>`
      + `<ul class="vm-notes">${r.notes.map(([k, v]) => `<li><strong>${k}</strong>${esc(v)}</li>`).join('')}</ul>`
      + '<small class="result-disclaimer">依据日主五行与日支关系的简要对照，由易知阁按固定规则计算，仅供自我探索参考，不构成关系或决策建议。</small>'
      + '<div class="vm-actions"><button type="button" class="vm-btn" data-vm-act="again">换两个人再看</button><button type="button" class="vm-btn primary" data-vm-act="close">返回首页</button></div>';
    const host = result.querySelector('.vm-host');
    if (host && VN()) VN().speaker.say(host, r.host, 'zh-CN');
  }

  result.addEventListener('click', e => {
    const b = e.target.closest('[data-vm-act]');
    if (!b) return;
    if (b.dataset.vmAct === 'again') { if (VN()) VN().speaker.stop(); start(); }
    else { const c = overlay.querySelector('[data-close-birth]'); if (c) c.click(); }
  });
})();
