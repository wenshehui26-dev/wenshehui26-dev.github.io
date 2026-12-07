const cardData = {
  popular: [
    { tag: '命盘入门', title: '八字命盘解读', image: 'bazi-guide.jpg', text: '用五行视角整理你的天赋与节奏。', icon: '八字', tone: 'amber' },
    { tag: '职涯方向', title: '事业方向分析', image: 'career.jpg', text: '找到适合发挥的方向与步调。', icon: '山', tone: 'blue' },
    { tag: '年度指引', title: '今年运势指引', image: 'year.jpg', text: '整理今年的机会、提醒与选择。', icon: '年', tone: 'rose' }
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
  if (!target) return;
  target.innerHTML = items.map((item, index) => `<button class="service-card tone-${item.tone}${item.image ? ' has-photo' : ''}" type="button" data-open-birth style="${item.image ? `--photo:url('/assets/cards/${item.image}')` : ''}" aria-label="${item.title}：开始分析"><span class="service-index">0${index + 1}</span><span class="service-art" aria-hidden="true"><i>${item.icon}</i><b>✦</b><em></em></span><span class="service-copy"><small>${item.tag}</small><strong>${item.title}</strong><span>${item.text}</span></span><span class="service-arrow" aria-hidden="true">↗</span></button>`).join('');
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
if (rankList) rankList.innerHTML = rankItems.map(([title, text, icon], index) => `<button class="rank-row" type="button" data-open-birth><span class="rank-art art-${index + 1}">${icon}</span><b class="rank-number">${index + 1}</b><span class="rank-copy"><strong>${title}</strong><small>${text}</small></span><span class="rank-arrow">›</span></button>`).join('');

const reviewData = [
  ['☾', '「整理得很清楚，让我更知道自己在意什么。」', '一位正在探索新方向的读者'],
  ['✿', '「从五行角度看关系，多了一种温柔的理解。」', '一位关系练习中的读者'],
  ['✦', '「像一份安静的提醒，适合慢慢读完。」', '一位命盘初学者']
];
const reviewList = document.getElementById('review-list');
if (reviewList) reviewList.innerHTML = reviewData.map(([avatar, text, byline]) => `<article class="review-card"><div class="review-meta"><span class="review-avatar">${avatar}</span><span class="stars" aria-label="五星评价">★★★★★</span><small>读者分享</small></div><p>${text}</p><div class="review-source"><span class="mini-orbit">✦</span><span><b>易知阁体验</b><small>${byline}</small></span><span class="review-next">›</span></div></article>`).join('');

const promoOverlay = document.getElementById('promo-overlay');
if (promoOverlay && sessionStorage.getItem('promo-dismissed')) {
  promoOverlay.classList.remove('open');
  promoOverlay.setAttribute('aria-hidden', 'true');
}
const birthOverlay = document.getElementById('birth-overlay');
const supportPanel = document.getElementById('support-panel');
const categoryButton = document.getElementById('category-button');
const categoryMenu = document.getElementById('category-menu');
const toast = document.getElementById('toast');
let toastTimer;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
}
function openBirth() {
  if (!birthOverlay) return;
  birthOverlay.classList.add('open');
  birthOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('dialog-open');
  birthOverlay.querySelector('input')?.focus();
}
function closeBirth() {
  birthOverlay?.classList.remove('open');
  birthOverlay?.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('dialog-open');
}
function openChat(withMenu = false) {
  if (!supportPanel) return;
  supportPanel.hidden = false;
  if (withMenu) setCategoryMenu(true);
}
function closeChat() {
  if (supportPanel) supportPanel.hidden = true;
  setCategoryMenu(false);
}
function setCategoryMenu(open) {
  if (!categoryMenu || !categoryButton) return;
  categoryMenu.hidden = !open;
  categoryButton.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', event => {
  if (event.target.closest('[data-dismiss-promo]') || event.target === promoOverlay) {
    promoOverlay?.classList.remove('open');
    promoOverlay?.setAttribute('aria-hidden', 'true');
    sessionStorage.setItem('promo-dismissed', 'true');
  }
  const trigger = event.target.closest('[data-open-birth]');
  if (trigger) openBirth();
  if (event.target.closest('[data-close-birth]') || event.target === birthOverlay) closeBirth();
  if (event.target.closest('[data-open-chat]')) openChat(true);
  if (event.target.closest('[data-close-chat]')) closeChat();
  if (event.target.closest('[data-open-search]')) {
    const query = window.prompt('搜寻命理主题');
    if (query?.trim()) showToast(`已为你找到「${query.trim()}」相关主题`);
  }
  if (event.target.closest('#category-button')) setCategoryMenu(categoryMenu?.hidden ?? true);
  const option = event.target.closest('#category-menu button');
  if (option) {
    categoryButton.querySelector('span').textContent = '⌄';
    categoryButton.firstChild.textContent = option.textContent;
    setCategoryMenu(false);
    document.getElementById('support-messages').innerHTML = '<p class="support-auto-reply">收到，我们已记下你的问题类型。请输入讯息，客服会在服务时间内回复。</p>';
  }
  if (supportPanel && !supportPanel.hidden && !event.target.closest('.category-wrap')) setCategoryMenu(false);
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    promoOverlay?.classList.remove('open');
    promoOverlay?.setAttribute('aria-hidden', 'true');
    sessionStorage.setItem('promo-dismissed', 'true');
    closeBirth();
    closeChat();
  }
});

const birthForm = document.getElementById('birth-form');
const BAZI_API = 'https://api.yizhige.top/yuanfenju';
const HOUR_OF = { '子时': 0, '丑时': 1, '寅时': 3, '卯时': 5, '辰时': 7, '巳时': 9, '午时': 11, '未时': 13, '申时': 15, '酉时': 17, '戌时': 19, '亥时': 21 };
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
if (birthForm) birthForm.addEventListener('submit', async event => {
  event.preventDefault();
  const fd = new FormData(birthForm);
  const [y, m, d] = String(fd.get('birthDate') || '').split('-').map(Number);
  if (!y || !m || !d) return;
  const timeKey = String(fd.get('birthTime') || '').slice(0, 2);
  const hourUnknown = !(timeKey in HOUR_OF);
  const gender = String(fd.get('gender') || '');
  const showDayun = gender === '男性' || gender === '女性';
  const name = String(fd.get('displayName') || '').trim().slice(0, 20);
  const result = document.getElementById('chart-result');
  result.hidden = false;
  result.innerHTML = '<p>正在排盘…</p>';
  let data;
  try {
    const r = await fetch(BAZI_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: y, month: m, day: d, hours: hourUnknown ? 12 : HOUR_OF[timeKey], minute: 0, sex: gender === '女性' ? 2 : 1 }),
    });
    const j = await r.json();
    if (j.errcode !== 0) throw new Error(j.errmsg || 'bad_response');
    data = j.data;
  } catch (e) {
    result.innerHTML = '<p>' + escHtml(window.ChartFix ? ChartFix.errText(e) : '排盘服务暂时无法连接，请稍后再试。') + '</p>';
    return;
  }
  const bi = data.bazi_info;
  const geju = (window.ChartFix && ChartFix.geju(bi.daymaster, bi.bazi[1])) || data.base_info.zhengge;
  const nodeText = window.ChartFix ? ChartFix.nodeText(data.term_info, y, m, d, hourUnknown ? '' : timeKey, hourUnknown, bi.bazi) : '';
  const ELEMENT_OF_STEM = { '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水' };
  const HOST_LINE_BY_ELEMENT = {
    '木': '你的日主属木，像一棵安静生长的树——看着不急不躗，底下的根其实扎得很深。',
    '火': '你的日主属火，是那种一点就亮的人，身边的气氛常常因为你而活起来。',
    '土': '你的日主属土，稳得很，别人靠着你的时候，你常常自己都没察觉。',
    '金': '你的日主属金，有自己的分寸和轮廓，看似收着，骨子里却很有主见。',
    '水': '你的日主属水，适应力比别人想的更强，换个环境也能很快找到自己的样子。',
  };
  const hostLine = HOST_LINE_BY_ELEMENT[ELEMENT_OF_STEM[bi.daymaster]] || '';
  const pos = ['年柱', '月柱', '日柱', '时柱'];
  const pillars = bi.bazi.map((gz, i) => {
    if (i === 3 && hourUnknown) return '<span><small>时柱</small><b>待补</b><i>出生时辰未定</i></span>';
    return `<span><small>${pos[i]}</small><b>${escHtml(gz)}</b><i>${escHtml(bi.tg_cg_god[i])}</i></span>`;
  }).join('');
  const dayun = showDayun
    ? `<p><strong>起运：</strong>${escHtml(data.base_info.qiyun)}</p><p><strong>大运：</strong>${data.dayun_info.big.map((gz, i) => `${Math.floor(data.dayun_info.big_start_age[i])}岁 ${escHtml(gz)}`).join(' · ')}</p>`
    : '<p>未选择性别，大运不显示。</p>';
  result.innerHTML = `${hostLine ? `<p class="dialog-say host-reaction">${escHtml(hostLine)}</p>` : ''}<span class="eyebrow">易知阁排盘</span><h3>${name ? escHtml(name) + '，' : ''}你的八字</h3><div class="pillars">${pillars}</div><p><strong>日主：</strong>${escHtml(bi.daymaster)}（${escHtml(bi.na_yin[2])}）　<strong>格局：</strong>${escHtml(geju)}</p><p><strong>空亡：</strong>${escHtml(bi.kw)}　<strong>日柱十二运：</strong>${escHtml(bi.day_cs[2])}</p>${dayun}${nodeText ? `<p class="chart-note">${escHtml(nodeText)}</p>` : ''}<small class="result-disclaimer">排盘由易知阁计算，仅供自我探索参考，不构成专业建议。</small>`;
  const submitBtn = birthForm.querySelector('button[type="submit"], .full-width');
  if (submitBtn) {
    const originalText = submitBtn.textContent;
    submitBtn.textContent = '已生成，见下方结果';
    setTimeout(() => { submitBtn.textContent = originalText; }, 1800);
  }
  const dialog = document.querySelector('.birth-dialog');
  if (dialog) dialog.scrollTo({ top: dialog.scrollHeight, behavior: 'smooth' });
});

const supportForm = document.getElementById('support-form');
if (supportForm) supportForm.addEventListener('submit', event => {
  event.preventDefault();
  const input = document.getElementById('support-input');
  const message = input.value.trim();
  if (!message) return;
  const messages = document.getElementById('support-messages');
  messages.insertAdjacentHTML('beforeend', `<p class="user-message"></p>`);
  messages.lastElementChild.textContent = message;
  input.value = '';
  messages.scrollTop = messages.scrollHeight;
  setTimeout(() => {
    messages.insertAdjacentHTML('beforeend', '<p class="support-auto-reply">已收到你的问题。这是本地示范回复，正式客服尚未开放，请先参考首页的常见问题。</p>');
    messages.scrollTop = messages.scrollHeight;
  }, 600);
  showToast('此示范客服不会传送讯息至外部服务');
});

const today = new Date();
const dateField = birthForm?.elements.namedItem('birthDate');
if (dateField) dateField.max = today.toISOString().slice(0, 10);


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
  setInterval(() => {
    if (paused || document.hidden) return;
    const card = track.querySelector('.featured-card');
    if (!card) return;
    const step = card.getBoundingClientRect().width + 4;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step, behavior: 'smooth' });
  }, 6250);
})();


// 2.5D tilt: service/hero cards tilt toward pointer/touch position, reset on leave
(() => {
  const MAX_DEG = 8;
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
  const bind = (el) => {
    el.addEventListener('pointermove', (e) => applyTilt(el, e.clientX, e.clientY));
    el.addEventListener('pointerleave', () => reset(el));
    el.addEventListener('pointerdown', (e) => applyTilt(el, e.clientX, e.clientY));
    el.addEventListener('pointerup', () => reset(el));
    el.addEventListener('touchmove', (e) => { if (e.touches[0]) applyTilt(el, e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    el.addEventListener('touchend', () => reset(el));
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


// Guided birth-form steps: show one question at a time, advance on "继续"
(() => {
  const form = document.getElementById('birth-form');
  if (!form) return;
  const steps = [...form.querySelectorAll('.dialog-step')];
  const dots = [...document.querySelectorAll('#vn-progress [data-dot]')];
  if (!steps.length) return;
  let current = 0;

  const updateDots = () => {
    dots.forEach((d, i) => {
      d.classList.toggle('is-active', i === current);
      d.classList.toggle('is-done', i < current);
    });
  };

  const showStep = (i) => {
    steps.forEach((s, idx) => { s.hidden = idx !== i; });
    current = i;
    updateDots();
    const firstField = steps[i].querySelector('input, select');
    if (firstField) firstField.focus({ preventScroll: true });
  };

  form.querySelectorAll('[data-next]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const step = btn.closest('.dialog-step');
      const required = step.querySelector('[required]');
      if (required && !required.value) { required.reportValidity(); return; }
      const idx = Number(step.dataset.step);
      if (idx + 1 < steps.length) showStep(idx + 1);
    });
  });

  showStep(0);
})();


// VN intro sequence: play opening narrative lines, switch host pose partway through,
// then reveal the step-by-step form. Skippable via the "跳過故事" button.
(() => {
  const intro = document.getElementById('vn-intro');
  const form = document.getElementById('birth-form');
  const progress = document.getElementById('vn-progress');
  const skipBtn = document.querySelector('[data-skip-intro]');
  const hostImg = document.getElementById('vn-host-img');
  if (!intro || !form) return;
  const lines = [...intro.querySelectorAll('.vn-intro-line')];
  const nextBtn = intro.querySelector('[data-intro-next]');
  let i = 0;

  const finishIntro = () => {
    intro.hidden = true;
    if (skipBtn) skipBtn.hidden = true;
    progress.hidden = false;
    form.hidden = false;
  };

  const showLine = (idx) => {
    lines.forEach((l, li) => { l.hidden = li !== idx; });
    if (hostImg && idx === 3 && hostImg.dataset.poseB) hostImg.src = hostImg.dataset.poseB;
  };

  if (nextBtn) nextBtn.addEventListener('click', () => {
    i += 1;
    if (i >= lines.length) { finishIntro(); return; }
    showLine(i);
  });

  if (skipBtn) skipBtn.addEventListener('click', finishIntro);

  showLine(0);
})();
