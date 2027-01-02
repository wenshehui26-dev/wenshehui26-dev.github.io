const cardData = {
  popular: [
    { tag: '免费看综合分 · ¥19.9x 解锁四张', title: '2027 年度节奏海报', image: 'year.jpg', text: '年度综合、十二个月、十年走势、隐藏天赋，可保存分享。', icon: '报', tone: 'violet', href: './poster.html' },
    { tag: '命盘入门', title: '八字命盘解读', image: 'bazi-guide.jpg', text: '用五行视角整理你的天赋与节奏。', icon: '八字', tone: 'amber' },
    { tag: '职涯方向', title: '事业方向分析', image: 'career.jpg', text: '找到适合发挥的方向与步调。', icon: '山', tone: 'blue' },
    { tag: '年度指引', title: '今年运势指引', image: 'year.jpg', text: '整理今年的机会、提醒与选择。', icon: '年', tone: 'rose' },
    { tag: '一事一问 · ¥19.9x', title: '奇门解盘', image: 'dark-queen.jpg', text: '心里有件具体的事，按此刻起局看方向。', icon: '奇', tone: 'violet', href: './qimen.html' },
    { tag: '免费 1 次 · 之后 ¥9.9x', title: '掌纹观察', image: 'palm.jpg', text: '拍照上传手掌，AI 解读三条主线。', icon: '掌', tone: 'rose', href: './shouxiang.html' }
  ],
  love: [
    { tag: '关系探索', title: '感情命盘', image: 'heart.jpg', text: '看见你在关系中的需要与魅力。', icon: '心', tone: 'rose' },
    { tag: '桃花节奏', title: '缘分时机', image: 'timing.jpg', text: '理解人际缘分与情感流动。', icon: '缘', tone: 'violet' },
    { tag: '两人合盘', title: '关系合盘', image: 'match.jpg', text: '从彼此的五行看相处方式。', icon: '双', tone: 'blue' }
  ],
  life: [
    { tag: '财运方向', title: '财富节奏', image: 'wealth.jpg', text: '认识你的资源与累积方式。', icon: '金', tone: 'amber' },
    { tag: '人生方向', title: '职涯命盘', image: 'path.jpg', text: '从性格优势出发，整理下一步。', icon: '路', tone: 'blue' },
    { tag: '五行平衡', title: '平衡与成长', image: 'balance.jpg', text: '让内在力量找到合适的位置。', icon: '木', tone: 'sage' }
  ]
};

function renderCards(id, items) {
  const target = document.getElementById(id);
  if (!target || target.children.length) return; // 静态直出已有卡，不重渲染防空白闪烁
  const lazy = id !== 'popular-cards'; // 热门卡图直接加载防空白，其余 lazy
  target.innerHTML = items.map((item, index) => `<${item.href ? 'a href="' + item.href + '"' : 'button type="button" data-open-birth'} class="service-card tone-${item.tone}${item.image ? ' has-photo' : ''}" aria-label="${item.title}：开始分析">${item.image ? `<img class="service-photo" src="/assets/cards/${item.image}?v=20270101b" alt="" decoding="async"${lazy ? ' loading="lazy"' : ' fetchpriority="low"'}>` : ''}<span class="service-index">0${index + 1}</span><span class="service-art" aria-hidden="true"><i>${item.icon}</i><b>✦</b><em></em></span><span class="service-copy"><small>${item.tag}</small><strong>${item.title}</strong><span>${item.text}</span></span><span class="service-arrow" aria-hidden="true">↗</span></${item.href ? 'a' : 'button'}>`).join('');
}

renderCards('popular-cards', cardData.popular);
renderCards('love-cards', cardData.love);
renderCards('life-cards', cardData.life);

const rankItems = [
  ['五行合盘', '用出生五行，理解两人的相处节奏。', '木'],
  ['关系与缘分', '看看彼此如何支持、磨合与成长。', '缘'],
  ['年度运势指南', '以一年为单位，整理值得留意的方向。', '年']
];
const rankList = document.getElementById('rank-list');
if (rankList && !rankList.children.length) rankList.innerHTML = rankItems.map(([title, text, icon], index) => `<button class="rank-row" type="button" data-open-birth><span class="rank-art art-${index + 1}">${icon}</span><b class="rank-number">${index + 1}</b><span class="rank-copy"><strong>${title}</strong><small>${text}</small></span><span class="rank-arrow">›</span></button>`).join('');

const reviewData = [
  ['☾', '「整理得很清楚，让我更知道自己在意什么。」', '一位正在探索新方向的读者'],
  ['✿', '「从五行角度看关系，多了一种温柔的理解。」', '一位关系练习中的读者'],
  ['✦', '「像一份安静的提醒，适合慢慢读完。」', '一位命盘初学者']
];
const reviewList = document.getElementById('review-list');
if (reviewList && !reviewList.children.length) reviewList.innerHTML = reviewData.map(([avatar, text, byline]) => `<article class="review-card"><div class="review-meta"><span class="review-avatar">${avatar}</span><span class="stars" aria-label="五星评价">★★★★★</span><small>读者分享</small></div><p>${text}</p><div class="review-source"><span class="mini-orbit">✦</span><span><b>易知阁体验</b><small>${byline}</small></span><span class="review-next">›</span></div></article>`).join('');

/* 存储被禁（隐私模式 / SecurityError）时不崩：所有 storage 读写都走 safe 包装 */
const safeStore = {
  get(area, key) { try { return window[area].getItem(key); } catch (e) { return null; } },
  set(area, key, value) { try { window[area].setItem(key, value); } catch (e) { /* 忽略 */ } }
};
window.SafeStore = safeStore;

const promoOverlay = document.getElementById('promo-overlay');
// 深链直达服务页（#s-xxx，如从 /services/ 落地页点进来）时不弹首访掌纹弹窗：
// 它 z-index 高于服务介绍层，会盖住介绍标题，用户以为点了没反应。
// 这里只隐藏、不写 dismissed，回首页刷新仍可看到。
const promoDismissedRecently = () => false; // 每次进首页都弹，关闭只隐藏本次页面，不写存储
const markPromoDismissed = () => {}; // 刷新/重进再弹，不记标记
if (promoOverlay && /^#s-[a-z]+$/.test(location.hash)) { // 弹窗由 index 内联脚本判定每次进首页弹
  promoOverlay.classList.remove('open');
  promoOverlay.setAttribute('aria-hidden', 'true');
}
const birthOverlay = document.getElementById('birth-overlay');
const toast = document.getElementById('toast');
let toastTimer;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
}
/* 弹窗入 history：手机返回键先关弹窗，不抽走服务页。
   打开时 push {svc, birth:true}（保留 #s-xxx）；返回到 {svc} 时只关弹窗、服务页保留。
   点 × / Esc 关闭时走 history.back() 与返回键同一路径，避免栈里留幽灵条目。 */
let dialogPushed = false;
let goingHome = false;
let lastFocus = null;
const birthIsOpen = () => !!(birthOverlay && birthOverlay.classList.contains('open'));
function doOpenBirth() {
  const hostImg = document.getElementById('vn-host-img');
  if (hostImg && !hostImg.getAttribute('src') && hostImg.dataset.src) hostImg.src = hostImg.dataset.src;
  lastFocus = document.activeElement;
  birthOverlay.classList.add('open');
  birthOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('dialog-open');
  // 不聚焦隐藏的日期框/下拉（部分安卓会弹原生选择器）；焦点落在台词框本身
  const box = birthOverlay.querySelector('.vn-textbox');
  if (box) { box.tabIndex = -1; box.focus({ preventScroll: true }); }
}
function doCloseBirth() {
  birthOverlay?.classList.remove('open');
  birthOverlay?.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('dialog-open');
  if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  lastFocus = null;
}
function openBirth(opts) {
  if (!birthOverlay || birthIsOpen()) return;
  doOpenBirth();
  if (!(opts && opts.fromPop) && !(history.state && history.state.birth)) {
    const svc = document.body.dataset.service || undefined;
    history.pushState({ svc, birth: true }, '', location.hash || (location.pathname + location.search));
    dialogPushed = true;
  }
}
function closeBirth(opts) {
  if (!birthIsOpen()) return;
  if (!(opts && opts.fromPop) && dialogPushed && history.state && history.state.birth) {
    history.back(); // popstate 里真正关闭
    return;
  }
  dialogPushed = false;
  doCloseBirth();
}
function goHome() {
  // 合盘「返回首页」名实相符：关弹窗 + 关服务页 + 退回首页 history 条目
  const svcDepth = (window.ServiceFrame && window.ServiceFrame.historyDepth) ? window.ServiceFrame.historyDepth() : 0;
  const depth = (dialogPushed ? 1 : 0) + svcDepth;
  goingHome = true;
  dialogPushed = false;
  doCloseBirth();
  if (window.ServiceFrame && window.ServiceFrame.hidePage) window.ServiceFrame.hidePage();
  if (depth > 0) history.go(-depth);
  else history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
  // goingHome 保持到 popstate 被消费（直达 #s-xxx 时退回的条目带 svc，不能让服务页复活）
  setTimeout(() => { goingHome = false; }, 800);
}
addEventListener('popstate', e => {
  const st = e.state || {};
  if (goingHome) { dialogPushed = false; if (birthIsOpen()) doCloseBirth(); return; }
  if (birthIsOpen() && !st.birth) { dialogPushed = false; doCloseBirth(); }
  else if (!birthIsOpen() && st.birth) openBirth({ fromPop: true });
});
window.BirthDialog = {
  open: openBirth, close: closeBirth, goHome,
  isOpen: birthIsOpen, goingHome: () => goingHome, clearGoingHome: () => { goingHome = false; },
  pushed: () => dialogPushed
};
document.addEventListener('click', event => {
  if (event.target.closest('[data-dismiss-promo]')) {
    promoOverlay?.classList.remove('open');
    promoOverlay?.setAttribute('aria-hidden', 'true');
    markPromoDismissed();
  }
  const trigger = event.target.closest('[data-open-birth]');
  if (trigger) openBirth();
  if (event.target.closest('[data-close-birth]') || event.target === birthOverlay) {
    const box = birthOverlay && birthOverlay.querySelector('.vn-textbox');
    if (box && (box.classList.contains('is-result') || box.classList.contains('is-match-result'))) goHome(); // 结果页关闭直达首页
    else closeBirth();
  }
  if (event.target.closest('[data-open-search]')) {
    const query = window.prompt('搜寻命理主题');
    if (query?.trim()) showToast(`已为你找到「${query.trim()}」相关主题`);
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    promoOverlay?.classList.remove('open');
    promoOverlay?.setAttribute('aria-hidden', 'true');
    markPromoDismissed();
    closeBirth();
  }
});

const birthForm = document.getElementById('birth-form');
const BAZI_API = 'https://api.yizhige.top/yuanfenju';
const HOUR_OF = { '子时': 0, '丑时': 1, '寅时': 3, '卯时': 5, '辰时': 7, '巳时': 9, '午时': 11, '未时': 13, '申时': 15, '酉时': 17, '戌时': 19, '亥时': 21 };
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let submitGen = 0;       // 关弹窗 / 重置时递增，在途请求回写前校验，过期结果直接丢弃
let submitting = false;  // 防连点
window.BirthSubmit = {
  invalidate() { if (submitting) return; submitGen += 1; }, // 排盘中关弹窗不作废结果：回来横幅查看，状态不丢
  busy: () => submitting
};
/* 第5问提交零反馈修复（2026-12-27 森林真机：点「查看命盘」没下一步）。
   真凶链：出生日期是藏起来的 required 输入框（1px 透明、在已隐藏的第一问里），
   它一旦与年月日下拉脱同步为空，浏览器原生校验在 submit 事件之前静默拦截，
   校验气泡锚在看不见的元素上，用户点按钮毫无反应；旧处理里日期为空也是静默 return。
   修：关原生校验（校验全走这里并给可见反馈）；日期为空先从年月日下拉恢复；
   仍无效回第一问并明确提示；称呼可空照常提交。 */
if (birthForm) birthForm.noValidate = true;
/* 称呼可跳过（2026-12-30 森林录屏：按钮只写「查看命盘」像必须填）。
   空称呼按钮明说可跳过，填了才变「查看命盘」；八板块共用此表单，一处改全覆盖。 */
(function () {
  if (!birthForm) return;
  const nameInput = birthForm.elements.namedItem('displayName');
  const submitBtn = birthForm.querySelector('button[type="submit"]');
  if (!nameInput || !submitBtn) return;
  const paintNameBtn = () => {
    if (submitBtn.disabled) return; // 排盘中「正在排盘…」不被覆盖
    const filled = !!nameInput.value.trim();
    submitBtn.textContent = filled ? '查看命盘 →' : '跳过，直接看命盘 →';
    submitBtn.setAttribute('aria-label', filled ? '查看我的命盘' : '跳过称呼，直接看命盘');
  };
  nameInput.addEventListener('input', paintNameBtn);
  // 每轮打开弹窗 session-reset 会 form.reset() 清空称呼，但按钮文案不自动跟随，
  // 上一轮填过称呼时「查看命盘」会残留（2026-12-30 森林真机截图）。reset 后重绘。
  birthForm.addEventListener('reset', () => setTimeout(paintNameBtn, 0));
  window.paintNameBtn = paintNameBtn;
  paintNameBtn();
})();
if (birthForm) birthForm.addEventListener('submit', async event => {
  event.preventDefault();
  const submitBtnEarly = birthForm.querySelector('button[type="submit"]');
  if (submitting) { showToast('正在排盘，请稍等…'); return; }
  const fd = new FormData(birthForm);
  let [y, m, d] = String(fd.get('birthDate') || '').split('-').map(Number);
  if (!y || !m || !d) {
    // 隐藏日期框与下拉脱同步：以用户实际选的年月日为准恢复，不让他重填
    const sels = birthForm.querySelectorAll('.dialog-step[data-step="0"] .vn-date select');
    if (sels.length === 3) {
      y = Number(sels[0].value); m = Number(sels[1].value); d = Number(sels[2].value);
      if (y && m && d) {
        const pad = n => String(n).padStart(2, '0');
        const src = birthForm.elements.namedItem('birthDate');
        if (src) src.value = y + '-' + pad(m) + '-' + pad(d);
      }
    }
  }
  if (!y || !m || !d) {
    showToast('出生日期还没选好，已带你回第一问');
    if (window.BirthFlow) window.BirthFlow.showStep(0);
    const err = birthForm.querySelector('.vn-date-err');
    if (err) { err.textContent = '请先选好出生的年、月、日，再点继续'; err.hidden = false; }
    return;
  }
  submitting = true;
  { const oldBar = document.getElementById('chart-ready-bar'); if (oldBar) oldBar.remove(); }
  const myGen = ++submitGen;
  const alive = () => myGen === submitGen; // 弹窗被关也不丢结果：回来必展示（见下方重开）
  const submitBtn0 = submitBtnEarly;
  if (submitBtn0) { submitBtn0.disabled = true; submitBtn0.dataset.label = submitBtn0.textContent; submitBtn0.textContent = '正在排盘…'; }
  delete birthForm.dataset.editing;
  window.__chartCtx = { birthTime: String(fd.get('birthTime') || ''), gender: String(fd.get('gender') || ''), situation: String(fd.get('situation') || ''), service: document.body.dataset.service || '' };
  if (window.VN) { window.VN.setPose('reading'); } // reading 只在排盘等待期
  document.dispatchEvent(new CustomEvent('birth:submit-start'));
  const timeKey = String(fd.get('birthTime') || '').slice(0, 2);
  const hourUnknown = !(timeKey in HOUR_OF);
  const gender = String(fd.get('gender') || '');
  const showDayun = gender === '男性' || gender === '女性';
  const name = String(fd.get('displayName') || '').trim().slice(0, 20);
  const result = document.getElementById('chart-result');
  if (window.VN && name) window.VN.setEcho(4, name); // 称呼回显
  result.hidden = false;
  const waitT0 = Date.now();
  result.innerHTML = '<p>正在排盘… <span class="chart-wait-sec">已等待 0 秒</span></p><div class="chart-wait-bar"><i></i></div>';
  const waitTick = setInterval(() => { const el = result.querySelector('.chart-wait-sec'); if (el) el.textContent = '已等待 ' + Math.round((Date.now() - waitT0) / 1000) + ' 秒'; }, 1000);
  const box0 = birthOverlay && birthOverlay.querySelector('.vn-textbox');
  if (box0) box0.classList.add('is-result');
  let data;
  try {
    const ctrl = ('AbortController' in window) ? new AbortController() : null;
    const abortTimer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
    const r = await fetch(BAZI_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: y, month: m, day: d, hours: hourUnknown ? 12 : HOUR_OF[timeKey], minute: 0, sex: gender === '女性' ? 2 : 1 }),
      signal: ctrl ? ctrl.signal : undefined,
    });
    const j = await r.json();
    if (abortTimer) clearTimeout(abortTimer);
    if (j.errcode !== 0) throw new Error(j.errmsg || 'bad_response');
    data = j.data;
  } catch (e) {
    clearInterval(waitTick);
    if (myGen === submitGen) submitting = false;
    if (submitBtn0) { submitBtn0.disabled = false; if (window.paintNameBtn) window.paintNameBtn(); else if (submitBtn0.dataset.label) submitBtn0.textContent = submitBtn0.dataset.label; }
    if (!alive()) return; // 已重置（新一轮）才丢弃
    if (window.VN) window.VN.setPose('welcome');
    result.innerHTML = '<p>' + escHtml(window.ChartFix ? ChartFix.errText(e) : '排盘服务暂时无法连接，请稍后再试。') + '</p>'
      + '<div class="vn-result-actions" style="display:flex;gap:8px;margin-top:12px">'
      + '<button type="button" data-solo-act="retry" style="flex:1;min-height:42px;border-radius:999px;border:1px solid #e8b04b;background:#e8b04b;color:#2a1a05;font-weight:700;cursor:pointer">再试一次</button>'
      + '<button type="button" data-solo-act="modify" style="flex:1;min-height:42px;border-radius:999px;border:1px solid #e8b04b66;background:transparent;color:#f0c775;cursor:pointer">修改资料</button></div>';
    result.hidden = false;
    if (!birthIsOpen()) showToast('排盘没成功，点开命盘可重试');
    return;
  }
  clearInterval(waitTick);
  if (myGen === submitGen) submitting = false;
  if (submitBtn0) { submitBtn0.disabled = false; if (window.paintNameBtn) window.paintNameBtn(); else if (submitBtn0.dataset.label) submitBtn0.textContent = submitBtn0.dataset.label; }
  if (!alive()) return; // 已重置（新一轮）才丢弃
  if (window.VN) window.VN.setPose('welcome');
  const bi = data.bazi_info;
  const geju = (window.ChartFix && ChartFix.geju(bi.daymaster, bi.bazi[1])) || data.base_info.zhengge;
  const nodeText = window.ChartFix ? ChartFix.nodeText(data.term_info, y, m, d, hourUnknown ? '' : timeKey, hourUnknown, bi.bazi) : '';
  const ELEMENT_OF_STEM = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水' };
  const HOST_LINE_BY_ELEMENT = {
    '木': '你的日主属木，像一棵安静生长的树——看着不急不躁，底下的根其实扎得很深。',
    '火': '你的日主属火，是那种一点就亮的人，身边的气氛常常因为你而活起来。',
    '土': '你的日主属土，稳得很，别人靠着你的时候，你常常自己都没察觉。',
    '金': '你的日主属金，有自己的分寸和轮廓，看似收着，骨子里却很有主见。',
    '水': '你的日主属水，适应力比别人想的更强，换个环境也能很快找到自己的样子。',
  };
  const hostEl = ELEMENT_OF_STEM[bi.daymaster];
  const hostLine = (!document.body.dataset.service || document.body.dataset.service === 'bazi') ? (HOST_LINE_BY_ELEMENT[hostEl] || '') : '';
  // 结果页角色点评对应的录音：reaction-木 / 火 / 土 / 金 / 水
  const hostVoice = hostLine ? ' data-voice="' + encodeURI('/assets/voice/reaction-' + hostEl + '.mp3?v=20261229v2') + '"' : '';
  const pos = ['年柱', '月柱', '日柱', '时柱'];
  const pillars = bi.bazi.map((gz, i) => {
    if (i === 3 && hourUnknown) return '<span><small>时柱</small><b>待补</b><i>出生时辰未定</i></span>';
    return `<span><small>${pos[i]}</small><b>${escHtml(gz)}</b><i>${escHtml(bi.tg_cg_god[i])}</i></span>`;
  }).join('');
  const dayun = showDayun
    ? `<p><strong>起运：</strong>${escHtml(data.base_info.qiyun)}</p><p><strong>大运：</strong>${data.dayun_info.big.map((gz, i) => `${Math.floor(data.dayun_info.big_start_age[i])}岁 ${escHtml(gz)}`).join(' · ')}</p>`
    : '<p>未选择性别，大运不显示。</p>';
  result.innerHTML = `${hostLine ? `<p class="dialog-say host-reaction"${hostVoice}>${escHtml(hostLine)}</p>` : ''}<span class="eyebrow">易知阁排盘</span><h3>${name ? escHtml(name) + '，' : ''}你的八字</h3><div class="pillars">${pillars}</div><p><strong>日主：</strong>${escHtml(bi.daymaster)}（${escHtml(bi.na_yin[2])}）　<strong>格局：</strong>${escHtml(geju)}</p><p><strong>空亡：</strong>${escHtml(bi.kw)}　<strong>日柱十二运：</strong>${escHtml(bi.day_cs[2])}</p>${dayun}${nodeText ? `<p class="chart-note">${escHtml(nodeText)}</p>` : ''}<small class="result-disclaimer">排盘由易知阁计算，仅供自我探索参考，不构成专业建议。</small>`;
  result.hidden = false;
  { const bx = birthOverlay && birthOverlay.querySelector('.vn-textbox'); if (bx) bx.classList.add('is-result'); }
  const dialog = document.querySelector('.birth-dialog');
  if (dialog) dialog.scrollTo({ top: dialog.scrollHeight, behavior: 'smooth' });
  // 用户排盘中手动返回首页：不强行重开弹窗，结果缓存 + 首页横幅点开查看，状态不丢
  try { sessionStorage.setItem('chart-result-cache', result.innerHTML); } catch (e) {}
  if (!birthIsOpen()) {
    let bar = document.getElementById('chart-ready-bar');
    if (!bar) {
      bar = document.createElement('button'); bar.id = 'chart-ready-bar'; bar.type = 'button';
      bar.textContent = '命盘已排好，点开查看 →';
      bar.style.cssText = 'position:fixed;left:50%;bottom:calc(176px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;padding:12px 22px;border-radius:999px;border:1px solid #ffd230;background:linear-gradient(145deg,#2b1245,#12071f);color:#ffd230;font-size:15px;font-weight:700;box-shadow:0 12px 28px #000a;cursor:pointer';
      bar.addEventListener('click', () => {
        bar.remove();
        window.__keepChartResult = Date.now() + 3000;
        openBirth();
        const r = document.getElementById('chart-result');
        const box = birthOverlay && birthOverlay.querySelector('.vn-textbox');
        if (box) box.classList.add('is-result');
        window.__chartP = null; // 防 ai-reading observer 二次 run 重复扣额度
        if (r) { r.hidden = false; if (!r.querySelector('.pillars')) { try { r.innerHTML = sessionStorage.getItem('chart-result-cache') || r.innerHTML; } catch (e) {} } }
      });
      document.body.appendChild(bar);
    }
  }
});

// 排盘失败：重试（同资料）/ 修改资料（保留已填，改完可直接重新排盘）
document.addEventListener('click', event => {
  const b = event.target.closest && event.target.closest('[data-solo-act]');
  if (!b || !birthForm) return;
  if (b.dataset.soloAct === 'retry') { birthForm.requestSubmit(); return; }
  if (b.dataset.soloAct === 'modify') {
    const result = document.getElementById('chart-result');
    if (result) { result.hidden = true; result.innerHTML = ''; }
    const box = birthOverlay && birthOverlay.querySelector('.vn-textbox');
    if (box) box.classList.remove('is-result');
    birthForm.dataset.editing = '1';
    if (window.BirthFlow) window.BirthFlow.showStep(0);
  }
});

const today = new Date();
const dateField = birthForm?.elements.namedItem('birthDate');
if (dateField) dateField.max = today.toISOString().slice(0, 10);


// 当前卡片判定：只有某张卡可见超过 50% 才切换，否则保持不变（和批 6 之前一致；批 6 的"离中线最近"在真机上让大图更抖，已撤回）
// Hero carousel active-card highlight (dim/scale inactive cards, matches reference site)
(() => {
  const track = document.querySelector('.featured-track');
  if (!track) return;
  const cards = [...track.querySelectorAll('.featured-card')];
  if (!cards.length) return;
  cards[0].classList.add('is-active');
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    let best = null;
    for (const entry of entries) {
      if (!best || entry.intersectionRatio > best.intersectionRatio) best = entry;
    }
    if (best && best.intersectionRatio > 0.5) {
      cards.forEach(c => c.classList.toggle('is-active', c === best.target));
    }
  }, { root: track, threshold: [0.25, 0.5, 0.75, 0.9] });
  cards.forEach(c => io.observe(c));
})();

// Hero carousel autoplay (interval matches reference site's measured ~6.25s cadence)
(() => {
  const track = document.querySelector('.featured-track');
  if (!track) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let paused = false;
  let resumeTimer = null;
  const pause = () => {
    paused = true;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => { paused = false; }, 4000);
  };
  track.addEventListener('pointerdown', pause);
  track.addEventListener('wheel', pause, { passive: true });
  // 用户竖滚页面/弹窗开着时不横滚轮播，防滚动重影与抢画面（2027-01-02）
  addEventListener('touchmove', pause, { passive: true });
  addEventListener('scroll', pause, { passive: true });
  // 2026-12-22 森林:三张大图要轮动,恢复自动滚动
  setInterval(() => {
    if (paused || document.hidden || document.querySelector('.promo-overlay.open,.overlay.open')) return;
    const card = track.querySelector('.featured-card');
    if (!card) return;
    const step = card.getBoundingClientRect().width + 4;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step, behavior: 'smooth' });
  }, 4000);
})();


// 2.5D tilt: service/hero cards tilt toward pointer/touch position, reset on leave
(() => {
  const MAX_DEG = 3; // 2026-12-21 倾斜减幅防晃
  const reset = (el) => { el.style.setProperty('--tilt-x', '0deg'); el.style.setProperty('--tilt-y', '0deg'); };
  const applyTilt = (el, clientX, clientY) => {
    const r = el.getBoundingClientRect();
    const px = (clientX - r.left) / r.width;   // 0..1
    const py = (clientY - r.top) / r.height;   // 0..1
    const rotY = (px - 0.5) * 2 * MAX_DEG;
    const rotX = (0.5 - py) * 2 * MAX_DEG;
    el.style.setProperty('--tilt-x', rotX.toFixed(2) + 'deg');
    el.style.setProperty('--tilt-y', rotY.toFixed(2) + 'deg');
  };
  // 小图（.service-card）：只对鼠标 / 触控笔倾斜，触屏不倾斜（手机划小图时不再跳动，这一条保留）。
  // 大图（.featured-card）：完全恢复首次上线时的写法（触屏也倾斜）。你反馈"大图本来正常、改完才抖"，这里先原样还原。
  const bind = (el) => {
    const big = el.classList.contains('featured-card');
    if (big) {
      // 2026-12-21 森林:有的板块还是晃——大图触屏不再倾斜(滑动时画面跳),只鼠标倾斜且减幅
      const mouseOnly = (e) => e.pointerType !== 'touch';
      el.addEventListener('pointermove', (e) => { if (mouseOnly(e)) applyTilt(el, e.clientX, e.clientY); });
      el.addEventListener('pointerleave', () => reset(el));
      el.addEventListener('pointerdown', (e) => { if (mouseOnly(e)) applyTilt(el, e.clientX, e.clientY); });
      el.addEventListener('pointerup', () => reset(el));
      el.addEventListener('pointercancel', () => reset(el));
      return;
    }
    const mouse = (e) => e.pointerType !== 'touch';
    el.addEventListener('pointermove', (e) => { if (mouse(e)) applyTilt(el, e.clientX, e.clientY); });
    el.addEventListener('pointerleave', () => reset(el));
    el.addEventListener('pointerdown', (e) => { if (mouse(e)) applyTilt(el, e.clientX, e.clientY); });
    el.addEventListener('pointerup', () => reset(el));
    el.addEventListener('pointercancel', () => reset(el));
  };
  const bindAll = () => {
    document.querySelectorAll('.service-card, .featured-card').forEach((el) => {
      if (el.dataset.tiltBound) return;
      el.dataset.tiltBound = '1';
      bind(el);
    });
  };
  bindAll();
  // service cards render async via renderCards(); re-bind after they're inserted
  const mo = new MutationObserver(bindAll);
  mo.observe(document.body, { childList: true, subtree: true });
})();


// 对话状态机（单人）：开场逐句 → 五问。开场序列由 vn-enhance/session-reset 按服务决定
// （每服务首次进入播 svc intro 1/3/4；视频只首访一次，在 vn-enhance 里播）。
// pose 在这里永不切 reading：提问/开场保持 welcome 嘴型帧，reading 只在排盘等待（submit 里切）。
(() => {
  const form = document.getElementById('birth-form');
  const intro = document.getElementById('vn-intro');
  const progress = document.getElementById('vn-progress');
  const skipBtn = document.querySelector('[data-skip-intro]');
  if (!form || !intro) return;
  const steps = [...form.querySelectorAll('.dialog-step')];
  const dots = [...document.querySelectorAll('#vn-progress [data-dot]')];
  const lines = [...intro.querySelectorAll('.vn-intro-line')];
  let current = 0;
  let introSeq = [1, 3];   // 当前开场要播的句号（data-intro）
  let introPos = 0;
  let introActive = false;
  let advancing = false;      // 防双击跳题

  // 步数文字（进度点之外再给「第 X / 5 问」，JS 注入，不改 index.html）
  let stepCount = null;
  if (progress) {
    progress.removeAttribute('aria-hidden');
    dots.forEach(d => d.setAttribute('aria-hidden', 'true'));
    stepCount = document.createElement('span');
    stepCount.className = 'vn-step-count';
    stepCount.setAttribute('role', 'status');
    stepCount.style.cssText = 'margin-left:8px;font-size:11px;color:#ffffff99;letter-spacing:.08em';
    progress.appendChild(stepCount);
  }
  const updateDots = () => {
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === current);
      d.classList.toggle('is-done', i < current); // 累积点亮
    });
    if (stepCount) stepCount.textContent = '第 ' + (current + 1) + ' / ' + steps.length + ' 问';
  };

  const showStep = (i) => {
    if (i < 0 || i >= steps.length) return false;
    steps.forEach((s, idx) => { s.hidden = idx !== i; });
    current = i;
    advancing = false;
    updateDots();
    if (window.paintNameBtn) window.paintNameBtn();
    if (window.VN) window.VN.setPose('welcome');
    document.dispatchEvent(new CustomEvent('birth:step', { detail: { index: i } }));
    return true;
  };

  form.querySelectorAll('[data-next]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = btn.closest('.dialog-step');
      const idx = Number(step.dataset.step);
      if (idx !== current || advancing) return; // 双击/乱序点击不跳题
      const required = step.querySelector('[required]');
      if (required && !required.value) { const sel = step.querySelectorAll('.vn-date select'); if (sel.length === 3 && sel[0].value && sel[1].value && sel[2].value) sel[2].dispatchEvent(new Event('change', { bubbles: true })); }
      if (required && !required.value) { const err = step.querySelector('.vn-date-err'); if (err) { err.textContent = '请先选好出生的年、月、日'; err.hidden = false; } else if (required.offsetParent) required.reportValidity(); return; }
      advancing = true; setTimeout(() => { advancing = false; }, 900);
      document.dispatchEvent(new CustomEvent('birth:answered', { detail: { index: idx } }));
      if (idx + 1 < steps.length) showStep(idx + 1); else advancing = false;
    });
  });

  const showIntroLine = () => {
    const lineNo = introSeq[introPos];
    lines.forEach(l => { l.hidden = Number(l.dataset.intro) !== lineNo; });
    if (window.VN) window.VN.setPose('welcome');
    return lines.find(l => Number(l.dataset.intro) === lineNo) || null;
  };
  const startIntro = (seq) => {
    introSeq = (seq && seq.length) ? seq.slice() : [1, 3];
    introPos = 0;
    introActive = true;
    intro.hidden = false;
    if (skipBtn) { skipBtn.hidden = false; skipBtn.style.removeProperty('display'); }
    if (progress) progress.hidden = true;
    form.hidden = true;
    return showIntroLine();
  };
  const finishIntro = () => {
    introActive = false;
    intro.hidden = true;
    lines.forEach(l => { l.hidden = true; });
    if (skipBtn) skipBtn.hidden = true;
    if (progress) progress.hidden = false;
    form.hidden = false;
    showStep(0); // 跳过故事直达第一问
    document.dispatchEvent(new CustomEvent('birth:intro-done'));
  };
  const nextIntro = () => {
    if (!introActive) return null;
    introPos += 1;
    if (introPos >= introSeq.length) { finishIntro(); return null; }
    return showIntroLine();
  };
  const resetIntro = () => { introPos = 0; introActive = false; lines.forEach(l => { l.hidden = true; }); };

  window.BirthFlow = {
    showStep, startIntro, finishIntro, nextIntro, resetIntro,
    currentStep: () => current,
    introState: () => ({ active: introActive, seq: introSeq.slice(), pos: introPos }),
    currentIntroLine: () => introActive ? (lines.find(l => !l.hidden) || null) : null
  };

  showStep(0);
})();

/* 箭头=横滑看更多（2026-12-22 森林：向右箭头不该直接进对话）：
   板块标题箭头与服务卡右上角箭头点击横滑到下一张，点卡片本体才进服务。 */
document.addEventListener('click', event => {
  const scrollTrack = track => {
    if (!track) return;
    const card = track.querySelector('.service-card, .review-card, .featured-card');
    const step = card ? card.getBoundingClientRect().width + 12 : 280;
    const max = track.scrollWidth - track.clientWidth;
    track.scrollBy({ left: track.scrollLeft >= max - 8 ? -max : step, behavior: 'smooth' });
  };
  const arrowBtn = event.target.closest('[data-scroll-next]');
  if (arrowBtn) {
    const section = arrowBtn.closest('section');
    scrollTrack(section && section.querySelector('.card-track, .review-list, .featured-track'));
    return;
  }
  const cardArrow = event.target.closest('.service-arrow');
  if (cardArrow) {
    event.preventDefault();
    event.stopPropagation();
    scrollTrack(cardArrow.closest('.card-track'));
  }
}, true);
