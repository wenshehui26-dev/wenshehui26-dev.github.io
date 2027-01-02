/* 2027 年度节奏海报：排盘(现有接口) -> 规则评分(纯函数) -> 免费综合分+模糊四维
   -> 付费 ¥19.9x(深批积分池 /use-poster) -> AI 文案(/v1/messages grant, 失败退积分)
   -> 四张 Canvas 海报 1080x1440 JPG 保存。不碰声音层/掌纹/首访弹窗。 */
(function (root) {
  'use strict';
  var STEMS = '甲乙丙丁戊己庚辛壬癸', BRS = '子丑寅卯辰巳午未申酉戌亥';
  var EL_STEM = ['木','木','火','火','土','土','金','金','水','水'];
  var EL_BR = {子:'水',丑:'土',寅:'木',卯:'木',辰:'土',巳:'火',午:'火',未:'土',申:'金',酉:'金',戌:'土',亥:'水'};
  var GEN = {木:'火',火:'土',土:'金',金:'水',水:'木'};      // 生
  var CTL = {木:'土',土:'水',水:'火',火:'金',金:'木'};      // 克
  var ELS = ['木','火','土','金','水'];
  var clamp = function (n) { return Math.max(35, Math.min(96, Math.round(n))); };
  var ganzhiYear = function (y) { var n = ((y - 4) % 60 + 60) % 60; return STEMS[n % 10] + BRS[n % 12]; };
  // 五虎遁：年干 -> 寅月月干
  var monthGanzhis = function (year) {
    var yg = ganzhiYear(year), start = {甲:'丙',己:'丙',乙:'戊',庚:'戊',丙:'庚',辛:'庚',丁:'壬',壬:'壬',戊:'甲',癸:'甲'}[yg[0]];
    var si = STEMS.indexOf(start), out = [], labels = ['2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月','1月'];
    for (var i = 0; i < 12; i++) out.push({ label: labels[i], gz: STEMS[(si + i) % 10] + '寅卯辰巳午未申酉戌亥子丑'[i] });
    return out;
  };
  var godGroup = function (dayEl, el) {
    if (el === dayEl) return '比劫';
    if (GEN[dayEl] === el) return '食伤';
    if (CTL[dayEl] === el) return '财';
    if (CTL[el] === dayEl) return '官杀';
    return '印';
  };
  /* 纯函数评分：同命盘同分。chart={pillars:[年,月,日,时],daymaster,gender,hourUnknown,dayun:[{gz,year}]} */
  function computeScores(chart) {
    var pillars = chart.pillars, day = chart.daymaster || (pillars[2] || '')[0];
    var dayEl = EL_STEM[STEMS.indexOf(day)];
    var use = function (i) { return !(i === 3 && chart.hourUnknown); };
    var elCount = {木:0,火:0,土:0,金:0,水:0}, groupCount = {比劫:0,食伤:0,财:0,官杀:0,印:0};
    pillars.forEach(function (gz, i) {
      if (!use(i) || !gz) return;
      [EL_STEM[STEMS.indexOf(gz[0])], EL_BR[gz[1]]].forEach(function (el) {
        if (!el) return; elCount[el]++; groupCount[godGroup(dayEl, el)]++;
      });
    });
    // 旺衰：同类+印为扶，月令权重 x2
    var support = groupCount['比劫'] + groupCount['印'];
    var monthEl = EL_BR[(pillars[1] || '')[1]];
    if (monthEl && (godGroup(dayEl, monthEl) === '比劫' || godGroup(dayEl, monthEl) === '印')) support += 2;
    var total = ELS.reduce(function (s, e) { return s + elCount[e]; }, 0) || 8;
    var strong = support >= total / 2 + 1;
    // 喜忌：强喜泄克耗(食伤/财/官杀)，弱喜生扶(印/比劫)；调候：冬喜火、夏喜水
    var fav = {}, avoid = {};
    (strong ? ['食伤','财','官杀'] : ['印','比劫']).forEach(function (g) {
      ELS.forEach(function (el) { if (godGroup(dayEl, el) === g) fav[el] = 1; });
    });
    ELS.forEach(function (el) { if (!fav[el]) avoid[el] = 1; });
    var mb = (pillars[1] || '')[1];
    if ('亥子丑'.indexOf(mb) >= 0) { fav['火'] = 1; delete avoid['火']; }
    if ('巳午未'.indexOf(mb) >= 0) { fav['水'] = 1; delete avoid['水']; }
    var elScore = function (el, w) { return fav[el] ? w : (avoid[el] ? -w : 0); };
    var gzScore = function (gz, base) {
      return clamp(base + elScore(EL_STEM[STEMS.indexOf(gz[0])], 8) + elScore(EL_BR[gz[1]], 7));
    };
    var yearGz = ganzhiYear(2027); // 丁未
    var overall = gzScore(yearGz, 68);
    var dim = function (groups) {
      var n = groups.reduce(function (s, g) { return s + groupCount[g]; }, 0);
      return clamp(overall + Math.max(-10, Math.min(10, (n - 2) * 4)));
    };
    var spouse = chart.gender === '女性' ? ['官杀'] : chart.gender === '男性' ? ['财'] : ['官杀','财'];
    var dims = [
      { key: 'career', label: '事业', score: dim(['官杀','印']) },
      { key: 'wealth', label: '财富', score: dim(['财','食伤']) },
      { key: 'love', label: '感情', score: dim(spouse.concat(['比劫'])) },
      { key: 'state', label: '状态', score: dim(['印','比劫']) }
    ];
    var months = monthGanzhis(2027).map(function (m) {
      return { label: m.label, gz: m.gz, score: clamp((gzScore(m.gz, 68) + overall) / 2) };
    });
    var years = [];
    for (var y = 2027; y <= 2036; y++) {
      var gz = ganzhiYear(y), s = gzScore(gz, 68), dy = null;
      (chart.dayun || []).forEach(function (d) { if (d.year <= y) dy = d; });
      if (dy) s = clamp(s + elScore(EL_STEM[STEMS.indexOf(dy.gz[0])], 3) + elScore(EL_BR[dy.gz[1]], 2));
      years.push({ year: y, gz: gz, score: s, dayun: dy ? dy.gz : '' });
    }
    var sortedM = months.map(function (m, i) { return i; }).sort(function (a, b) { return months[b].score - months[a].score; });
    return {
      dayEl: dayEl, strong: strong, fav: Object.keys(fav), elCount: elCount, groupCount: groupCount,
      yearGz: yearGz, overall: overall, dims: dims, months: months, years: years,
      topMonths: sortedM.slice(0, 2).sort(function (a, b) { return a - b; }),
      lowMonths: sortedM.slice(-2).sort(function (a, b) { return a - b; })
    };
  }
  var clean = function (s, max) {
    s = String(s == null ? '' : s)
      .replace(/算命/g, '传统文化').replace(/手相/g, '掌纹').replace(/八字/g, '生辰')
      .replace(/命理/g, '传统文化').replace(/运势/g, '节奏').replace(/注定/g, '倾向');
    return max ? s.slice(0, max) : s;
  };
  function normalizeCopy(o) {
    if (!o || typeof o !== 'object') throw new Error('文案为空');
    var months = Array.isArray(o.months) ? o.months.slice(0, 12) : [];
    while (months.length < 12) months.push('稳住节奏，慢慢推进');
    var talents = Array.isArray(o.talents) ? o.talents.slice(0, 3) : [];
    while (talents.length < 3) talents.push({ label: '节奏感', use: '把大事拆小，一步步来' });
    var c = {
      theme: clean(o.theme || '收束打磨年', 12),
      dims: {
        career: clean((o.dims || {}).career || '稳扎稳打', 24),
        wealth: clean((o.dims || {}).wealth || '细水长流', 24),
        love: clean((o.dims || {}).love || '真诚相待', 24),
        state: clean((o.dims || {}).state || '张弛有度', 24)
      },
      months: months.map(function (m) { return clean(m, 14); }),
      decade_theme: clean(o.decade_theme || '十年慢慢变强', 20),
      talents: talents.map(function (t) { t = (t && typeof t === 'object') ? t : {}; return { label: clean(t.label || '天赋', 10), use: clean(t.use || '', 36) }; }),
      quote: clean(o.quote || '不慌不忙，自有答案', 30)
    };
    if (!c.theme || !c.quote) throw new Error('文案不完整');
    return c;
  }
  var api = { computeScores: computeScores, monthGanzhis: monthGanzhis, ganzhiYear: ganzhiYear, normalizeCopy: normalizeCopy, clean: clean };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.PosterCore = api;

  /* ---------------- 浏览器端 ---------------- */
  var API = 'https://api.yizhige.top';
  var $ = function (id) { return document.getElementById(id); };
  var lsGet = function (k) { try { return localStorage.getItem(k); } catch (_) { return null; } };
  var lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (_) {} };
  var memUid = '', memTok = '';
  function getUserId() {
    var u = lsGet('yzg_uid') || memUid;
    if (!u) { u = 'u_' + Math.random().toString(36).slice(2) + Date.now().toString(36); memUid = u; lsSet('yzg_uid', u); }
    return u;
  }
  function getUserToken() {
    var t = lsGet('yzg_utk') || memTok;
    if (!t || !/^[A-Za-z0-9_-]{16,128}$/.test(t)) {
      var r = '';
      try { var a = new Uint8Array(24); crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) r += ('0' + a[i].toString(16)).slice(-2); } catch (_) {}
      if (!r) for (var j = 0; j < 48; j++) r += Math.floor(Math.random() * 16).toString(16);
      t = 'tk_' + r; lsSet('yzg_utk', t); t = lsGet('yzg_utk') || t; memTok = t;
    }
    return t;
  }
  var headers = function () { return { 'Content-Type': 'application/json', 'x-user-token': getUserToken() }; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var state = { chart: null, scores: null, name: '', copy: null, busy: false };
  var queenImg = new Image();
  queenImg.src = '/assets/cards/dark-queen.jpg';

  /* ---------- Canvas 海报 1080x1440 ---------- */
  var W = 1080, H = 1440;
  var FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
  function base(ctx, title, sub) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b1245'); g.addColorStop(0.55, '#170a2b'); g.addColorStop(1, '#0d0518');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (queenImg.complete && queenImg.naturalWidth) {
      ctx.save(); ctx.globalAlpha = 0.16;
      var iw = queenImg.naturalWidth, ih = queenImg.naturalHeight, sc = Math.max(W / iw, 620 / ih);
      ctx.drawImage(queenImg, (W - iw * sc) / 2, -40, iw * sc, ih * sc);
      ctx.restore();
      var g2 = ctx.createLinearGradient(0, 0, 0, H);
      g2.addColorStop(0, 'rgba(23,10,43,0.35)'); g2.addColorStop(0.45, 'rgba(23,10,43,0.88)'); g2.addColorStop(1, 'rgba(13,5,24,0.97)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    }
    ctx.strokeStyle = '#c4922a'; ctx.lineWidth = 4; ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(196,146,42,.45)'; ctx.lineWidth = 1.5; ctx.strokeRect(52, 52, W - 104, H - 104);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f0c775';
    ctx.font = '700 58px ' + FONT; ctx.fillText(title, W / 2, 150);
    ctx.font = '400 32px ' + FONT; ctx.fillStyle = '#d9c9a8'; ctx.fillText(sub, W / 2, 205);
    ctx.fillStyle = '#9b8ab5'; ctx.font = '400 25px ' + FONT;
    ctx.fillText('易知阁 yizhige.top · 仅供自我探索与娱乐参考', W / 2, H - 78);
    ctx.fillText('指数为传统文化节奏参考，非预测', W / 2, H - 112);
  }
  function wrap(ctx, text, x, y, maxW, lh, maxLines) {
    var chars = String(text).split(''), line = '', lines = [];
    chars.forEach(function (ch) {
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines || 3).forEach(function (l, i) { ctx.fillText(l, x, y + i * lh); });
    return y + Math.min(lines.length, maxLines || 3) * lh;
  }
  function bar(ctx, x, y, w, label, score, note, blurred, display) {
    ctx.textAlign = 'left'; ctx.fillStyle = '#f3e9d2'; ctx.font = '600 36px ' + FONT;
    ctx.fillText(label, x, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#f0c775'; ctx.font = '700 40px ' + FONT;
    ctx.fillText(blurred ? '??' : (display != null ? display : String(score)), x + w, y);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(x, y + 16, w, 22, 11); ctx.fill();
    var fg = ctx.createLinearGradient(x, 0, x + w, 0);
    fg.addColorStop(0, '#8e2a4a'); fg.addColorStop(1, '#e8b04b');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.roundRect(x, y + 16, blurred ? w * 0.55 : w * score / 100, 22, 11); ctx.fill();
    if (blurred) {
      ctx.fillStyle = 'rgba(43,18,69,.72)'; ctx.fillRect(x - 8, y - 38, w + 16, 92);
      ctx.textAlign = 'center'; ctx.fillStyle = '#f0c775'; ctx.font = '600 30px ' + FONT;
      ctx.fillText('🔒 解锁后可见', x + w / 2, y + 12);
    } else if (note) {
      ctx.textAlign = 'left'; ctx.fillStyle = '#cbbd9d'; ctx.font = '400 28px ' + FONT;
      ctx.fillText(note, x, y + 82);
    }
  }
  function drawPoster1(ctx, free) {
    var s = state.scores, c = state.copy;
    base(ctx, '2027 年度节奏', (state.name ? state.name + ' · ' : '') + state.chart.daymaster + s.dayEl + '日主 · ' + s.yearGz + '年');
    ctx.textAlign = 'center'; ctx.fillStyle = '#d9c9a8'; ctx.font = '400 34px ' + FONT;
    ctx.fillText('年度综合节奏指数', W / 2, 330);
    ctx.fillStyle = '#ffd230'; ctx.font = '800 230px ' + FONT;
    ctx.fillText(String(s.overall), W / 2, 560);
    ctx.fillStyle = '#f3e9d2'; ctx.font = '700 52px ' + FONT;
    if (free) {
      ctx.fillStyle = 'rgba(43,18,69,.8)'; ctx.fillRect(240, 596, 600, 84);
      ctx.fillStyle = '#f0c775'; ctx.font = '600 36px ' + FONT;
      ctx.fillText('🔒 年度主题解锁后可见', W / 2, 652);
    } else ctx.fillText('「' + c.theme + '」', W / 2, 652);
    s.dims.forEach(function (d, i) {
      bar(ctx, 130, 780 + i * 140, 820, d.label, d.score, free ? '' : c.dims[d.key], free);
    });
  }
  function drawPoster2(ctx) {
    var s = state.scores, c = state.copy;
    base(ctx, '十二个月节奏', '2027 立春月起 · 节气月干支口径');
    var x0 = 110, x1 = 970, yTop = 340, yBot = 820;
    ctx.strokeStyle = 'rgba(240,199,117,.35)'; ctx.lineWidth = 2;
    [35, 60, 85].forEach(function (v) {
      var y = yBot - (v - 30) / 70 * (yBot - yTop);
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillStyle = '#9b8ab5'; ctx.font = '400 24px ' + FONT; ctx.fillText(String(v), x0 - 12, y + 8);
    });
    var bw = (x1 - x0) / 12;
    s.months.forEach(function (m, i) {
      var h = (m.score - 30) / 70 * (yBot - yTop), x = x0 + i * bw + 10;
      var top = s.topMonths.indexOf(i) >= 0, low = s.lowMonths.indexOf(i) >= 0;
      ctx.fillStyle = top ? '#e8b04b' : low ? '#6b5a8a' : '#a33b5e';
      ctx.beginPath(); ctx.roundRect(x, yBot - h, bw - 20, h, 8); ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#f3e9d2'; ctx.font = '600 26px ' + FONT;
      ctx.fillText(String(m.score), x + (bw - 20) / 2, yBot - h - 14);
      ctx.fillStyle = '#d9c9a8'; ctx.font = '400 25px ' + FONT;
      ctx.fillText(m.label, x + (bw - 20) / 2, yBot + 40);
      ctx.fillStyle = '#9b8ab5'; ctx.font = '400 23px ' + FONT;
      ctx.fillText(m.gz, x + (bw - 20) / 2, yBot + 74);
    });
    ctx.textAlign = 'left'; ctx.font = '400 27px ' + FONT;
    s.months.forEach(function (m, i) {
      var col = i % 2, row = Math.floor(i / 2), x = 100 + col * 460, y = 990 + row * 52;
      var mark = s.topMonths.indexOf(i) >= 0 ? '推进' : s.lowMonths.indexOf(i) >= 0 ? '守成' : '';
      ctx.fillStyle = mark === '推进' ? '#ffd230' : mark === '守成' ? '#b7a6d9' : '#8f7fb0';
      ctx.fillText(m.label + (mark ? '·' + mark : ''), x, y);
      ctx.fillStyle = '#e8dcc0';
      ctx.fillText(c.months[i], x + 152, y);
    });
  }
  function drawPoster3(ctx) {
    var s = state.scores, c = state.copy;
    base(ctx, '十年走势 2027–2036', '每年一个指数点 · 底纹为大运分段');
    var x0 = 120, x1 = 960, yTop = 380, yBot = 900;
    // 大运分段底纹
    var seen = {};
    s.years.forEach(function (yr, i) {
      if (!yr.dayun || seen[yr.dayun]) return; seen[yr.dayun] = 1;
      var j = i; while (j + 1 < s.years.length && s.years[j + 1].dayun === yr.dayun) j++;
      var xa = x0 + (x1 - x0) * i / 9, xb = x0 + (x1 - x0) * j / 9;
      ctx.fillStyle = Object.keys(seen).length % 2 ? 'rgba(142,42,74,.20)' : 'rgba(196,146,42,.14)';
      ctx.fillRect(Math.max(x0 - 30, xa - 34), yTop - 60, Math.min(x1 + 30, xb + 34) - Math.max(x0 - 30, xa - 34), yBot - yTop + 120);
      ctx.textAlign = 'center'; ctx.fillStyle = '#cbbd9d'; ctx.font = '400 26px ' + FONT;
      ctx.fillText('大运 ' + yr.dayun, (xa + xb) / 2, yTop - 84);
    });
    ctx.strokeStyle = '#e8b04b'; ctx.lineWidth = 6; ctx.beginPath();
    var pts = s.years.map(function (yr, i) {
      return [x0 + (x1 - x0) * i / 9, yBot - (yr.score - 30) / 70 * (yBot - yTop)];
    });
    pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    ctx.stroke();
    pts.forEach(function (p, i) {
      ctx.fillStyle = '#ffd230'; ctx.beginPath(); ctx.arc(p[0], p[1], 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b1245'; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = '#f3e9d2'; ctx.font = '700 28px ' + FONT;
      ctx.fillText(String(s.years[i].score), p[0], p[1] - 30);
      ctx.fillStyle = '#d9c9a8'; ctx.font = '400 24px ' + FONT;
      ctx.fillText(String(s.years[i].year), p[0], yBot + 48);
      ctx.fillStyle = '#9b8ab5'; ctx.font = '400 23px ' + FONT;
      ctx.fillText(s.years[i].gz, p[0], yBot + 82);
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#f3e9d2'; ctx.font = '700 48px ' + FONT;
    wrap(ctx, '「' + c.decade_theme + '」', W / 2, 1140, 840, 64, 2);
    ctx.fillStyle = '#cbbd9d'; ctx.font = '400 30px ' + FONT;
    ctx.fillText('阶段有起伏，节奏对了就不慌', W / 2, 1260);
  }
  function drawPoster4(ctx) {
    var s = state.scores, c = state.copy;
    base(ctx, '隐藏天赋', state.chart.daymaster + s.dayEl + '日主 · 五行分布与十神强项');
    ELS.forEach(function (el, i) {
      bar(ctx, 130, 350 + i * 104, 820, el, Math.round(s.elCount[el] / 8 * 100), '', false, s.elCount[el] + ' 个');
    });
    var topGroup = Object.keys(s.groupCount).sort(function (a, b) { return s.groupCount[b] - s.groupCount[a]; })[0];
    ctx.textAlign = 'center'; ctx.fillStyle = '#d9c9a8'; ctx.font = '400 32px ' + FONT;
    ctx.fillText('最强项：' + topGroup + '（' + s.groupCount[topGroup] + '）· 喜 ' + s.fav.join('、'), W / 2, 920);
    c.talents.forEach(function (t, i) {
      var y = 990 + i * 92;
      ctx.textAlign = 'left'; ctx.fillStyle = '#ffd230'; ctx.font = '700 38px ' + FONT;
      ctx.fillText('✦ ' + t.label, 130, y);
      ctx.fillStyle = '#e8dcc0'; ctx.font = '400 29px ' + FONT;
      ctx.fillText(t.use, 130, y + 44);
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#f3e9d2'; ctx.font = '600 36px ' + FONT;
    wrap(ctx, '女王寄语：' + c.quote, W / 2, 1300, 860, 48, 1);
  }
  var DRAW = [function (ctx) { drawPoster1(ctx, false); }, drawPoster2, drawPoster3, drawPoster4];
  var TITLES = ['2027年度综合海报', '十二个月节奏海报', '十年走势海报', '隐藏天赋海报'];
  function renderCanvas(drawFn) {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    drawFn(cv.getContext('2d'));
    return cv;
  }
  function showPosters() {
    var box = $('posters'); box.innerHTML = '';
    DRAW.forEach(function (fn, i) {
      var cv = renderCanvas(fn);
      var url = cv.toDataURL('image/jpeg', 0.92);
      var div = document.createElement('div'); div.className = 'poster-item';
      div.innerHTML = '<h3>' + TITLES[i] + '</h3><img alt="' + TITLES[i] + '" src="' + url + '">'
        + '<a class="save-btn" download="易知阁-' + TITLES[i] + '.jpg" href="' + url + '">保存 JPG（1080×1440）</a>'
        + '<p class="hint">微信里长按图片也可保存</p>';
      box.appendChild(div);
    });
    $('unlock-box').hidden = true;
    box.scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------- 付款（沿用 create-order / order-status） ---------- */
  function payFlow() {
    return new Promise(function (resolve) {
      var el = $('pay-modal'), title = $('pay-title'), sub = $('pay-sub'), tip = $('pay-tip'), btn = $('pay-btn');
      var done = false, poll = null, tick = null, renew = 0;
      var finish = function (r) { if (done) return; done = true; clearInterval(poll); clearInterval(tick); el.hidden = true; resolve(r); };
      $('pay-close').onclick = function () { finish('closed'); };
      el.hidden = false;
      var begin = async function () {
        clearInterval(poll); clearInterval(tick);
        title.textContent = '正在生成订单…'; sub.textContent = '已等待 0 秒'; tip.textContent = '网络慢时请稍候，不要重复点击'; btn.hidden = true;
        var r, d;
        var _t0 = Date.now();
        var _wait = setInterval(function () { sub.textContent = '已等待 ' + Math.floor((Date.now() - _t0) / 1000) + ' 秒'; }, 1000);
        try {
          for (var attempt = 0; ; attempt++) {
            try {
              var _c = new AbortController(); var _tm = setTimeout(function () { _c.abort(); }, 8000);
              r = await fetch(API + '/create-order', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId(), product: 'newyear_poster' }), signal: _c.signal });
              d = await r.json().catch(function () { return {}; });
              clearTimeout(_tm); break;
            } catch (e) { clearTimeout(_tm); if (attempt >= 2) throw e; tip.textContent = '网络慢，正在重试生成订单…'; }
          }
        } catch (e) { clearInterval(_wait); title.textContent = '网络错误'; tip.textContent = '网络不稳，请重试。'; btn.hidden = false; btn.textContent = '重试'; btn.onclick = begin; return; }
        clearInterval(_wait);
        if (r.status === 409) { title.textContent = '下单繁忙'; tip.textContent = '请 ' + (d.retry_after || 30) + ' 秒后重试。'; btn.hidden = false; btn.textContent = '重试'; btn.onclick = begin; return; }
        if (r.status === 429) { title.textContent = '操作太频繁'; tip.textContent = '今天下单次数过多，请明天再试。'; return; }
        if (!r.ok) { title.textContent = '下单失败'; tip.textContent = String(d.error || r.status); btn.hidden = false; btn.textContent = '重试'; btn.onclick = begin; return; }
        var payable = ((d.payable_cents || d.amount_cents) / 100).toFixed(2);
        title.textContent = '2027 年度节奏海报 · 请支付 ¥' + payable;
        tip.textContent = '支付宝付款，金额含几分钱订单识别费，请按显示金额准确支付，到账后自动继续，请勿关闭页面。付完款请手动切回本页面，支付宝不会自动跳回。如跳转到支付宝首页/商家页，请返回收银台保存二维码，用支付宝扫一扫付款。';
        if (d.checkout_url) { btn.hidden = false; btn.textContent = '打开支付宝收银台 ¥' + payable; btn.onclick = function () { window.open(d.checkout_url, '_blank'); }; }
        var tickFn = function () {
          var left = Math.max(0, Math.floor((d.expires_at - Date.now()) / 1000));
          sub.textContent = '订单有效 · 剩余 ' + String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
        };
        tickFn(); tick = setInterval(tickFn, 1000);
        poll = setInterval(async function () {
          try {
            var sr = await fetch(API + '/order-status?id=' + encodeURIComponent(d.orderId));
            var sd = await sr.json();
            if (sd.status === 'paid') finish('paid');
            else if (sd.status === 'expired') {
              clearInterval(poll); clearInterval(tick);
              if (renew < 3) { renew++; title.textContent = '订单已过期，正在重新下单…'; setTimeout(begin, 1500); }
              else { title.textContent = '订单已过期'; tip.textContent = '如果你已经付款，请关闭本窗口，稍后再点解锁；没付款可以重新下单。'; btn.hidden = false; btn.textContent = '重新下单'; btn.onclick = function () { renew = 0; begin(); }; }
            }
          } catch (_) {}
        }, 3000);
      };
      begin();
    });
  }

  /* ---------- AI 文案 ---------- */
  function parseReply(raw) {
    var tries = [
      function (s) { return s.replace(/```json|```/g, '').trim(); },
      function (s) { return (s.match(/\{[\s\S]*\}/) || [''])[0]; }
    ];
    for (var i = 0; i < tries.length; i++) {
      try { var o = JSON.parse(tries[i](raw)); if (o && typeof o === 'object') return o; } catch (_) {}
    }
    throw new Error('文案解析失败');
  }
  async function refund(grant) {
    if (!grant) return;
    try { await fetch(API + '/refund-grant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grant: grant }) }); } catch (_) {}
  }
  async function takeGrant() {
    var r = await fetch(API + '/use-poster', { method: 'POST', headers: headers(), body: JSON.stringify({ userId: getUserId() }) });
    var d = await r.json().catch(function () { return {}; });
    if (r.status === 403) return null;
    if (!r.ok || !d.grant) throw new Error('解锁失败（' + (d.error || r.status) + '）');
    return d.grant;
  }
  async function callAI(grant) {
    var s = state.scores, ch = state.chart;
    var system = '你是融合中国传统文化与现代心理学的解读师，风格神秘有温度。不夸张，不做绝对断言。可以谈性格倾向、行为模式和阶段节奏；不断言过往具体经历，不编造具体事件，不预测疾病、死亡、灾难，不给医疗、投资、法律方面的具体建议。涉及年份和月份时只说阶段特征，不下确定性结论。感情话题不说宿命、不制造焦虑。海报文案会分享到社交平台：全文不用「算命」「手相」「八字」「命理」「运势」这些词，用「生辰」「命盘」「年度节奏」「状态」代替。';
    var user = '请根据以下生辰排盘数据，为「2027 年度节奏海报」写文案。指数已由规则算好，不要改数字、不要编新数字。\n'
      + '四柱：' + ch.pillars.join(' ') + (ch.hourUnknown ? '（时辰不详，不要依据时柱）' : '') + '\n'
      + '日主：' + ch.daymaster + s.dayEl + '，' + (s.strong ? '偏强' : '偏弱') + '，喜' + s.fav.join('、') + '\n'
      + '五行计数：' + JSON.stringify(s.elCount) + '；十神分组：' + JSON.stringify(s.groupCount) + '\n'
      + '2027综合指数：' + s.overall + '；四维：' + s.dims.map(function (d) { return d.label + d.score; }).join('、') + '\n'
      + '十二个月指数（2月起）：' + s.months.map(function (m) { return m.label + m.gz + m.score; }).join('、') + '\n'
      + '十年指数：' + s.years.map(function (y) { return y.year + y.gz + y.score; }).join('、') + '\n'
      + (ch.dayun && ch.dayun.length ? '大运：' + ch.dayun.map(function (d) { return d.year + '年起' + d.gz; }).join('、') + '\n' : '无大运数据，不要编造大运年份。\n')
      + '\n直接输出JSON，不要markdown代码块，字符串内部不要出现英文双引号（强调请用「」）：'
      + '{"theme":"年度主题6-10字","dims":{"career":"事业短评20字内","wealth":"财富短评20字内","love":"感情短评20字内","state":"状态短评20字内"},'
      + '"months":["12条每月短评，每条14字内，只说阶段特征"],'
      + '"decade_theme":"十年主题16字内","talents":[{"label":"天赋标签6字内","use":"怎么用24字内"},{"label":"","use":""},{"label":"","use":""}],'
      + '"quote":"女王寄语24字内"}';
    var r = await fetch(API + '/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'anthropic-version': '2023-06-01', 'x-grant': grant },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2000, temperature: 0.3, system: system, messages: [{ role: 'user', content: user }] })
    });
    if (!r.ok) throw new Error('文案请求失败 (' + r.status + ')');
    var j = await r.json();
    var raw = ((j.content || []).find(function (b) { return b.type === 'text'; }) || {}).text || '';
    return normalizeCopy(parseReply(raw));
  }
  var cacheKey = function () {
    return 'yzg_poster27:' + [state.chart.pillars.join(''), state.chart.gender || '', state.chart.hourUnknown ? 'h0' : 'h1'].join('|');
  };
  async function unlock() {
    if (state.busy) return;
    var cached = lsGet(cacheKey());
    if (cached) {
      try { state.copy = normalizeCopy(JSON.parse(cached)); showPosters(); setStatus('已解锁（同一命盘不重复收费）'); return; } catch (_) {}
    }
    state.busy = true;
    var btn = $('unlock-btn'); btn.disabled = true;
    var grant = null;
    try {
      setStatus('正在解锁…');
      grant = await takeGrant();
      if (!grant) {
        var res = await payFlow();
        if (res !== 'paid') { setStatus('付款未完成，可以再点解锁重试。'); return; }
        grant = await takeGrant();
        if (!grant) { setStatus('付款已确认，但积分还没到账。请稍等一会儿，再点一次解锁，不会重复收费。'); return; }
      }
      setStatus('正在生成四张海报文案，通常需要 15–30 秒，请勿关闭页面…');
      state.copy = await callAI(grant);
      grant = null; // 已消费
      lsSet(cacheKey(), JSON.stringify(state.copy));
      showPosters();
      setStatus('四张海报已生成，长按图片或点按钮保存。');
    } catch (e) {
      await refund(grant);
      setStatus('没有生成成功，已尝试退回积分（' + (e && e.message ? e.message : '未知错误') + '）。可以再点解锁重试。');
    } finally {
      state.busy = false; btn.disabled = false;
    }
  }
  function setStatus(t) { $('status').textContent = t || ''; }

  /* ---------- 排盘 + 免费预览 ---------- */
  var HOUR_OF = { '子时': 0, '丑时': 1, '寅时': 3, '卯时': 5, '辰时': 7, '巳时': 9, '午时': 11, '未时': 13, '申时': 15, '酉时': 17, '戌时': 19, '亥时': 21 };
  async function submit(ev) {
    ev.preventDefault();
    if (state.busy) return;
    var y = Number($('birth-year').value), m = Number($('birth-month').value), d = Number($('birth-day').value);
    var hourKey = $('birth-hour').value, gender = $('gender').value;
    state.name = $('display-name').value.trim().slice(0, 12);
    if (!y || !m || !d) { setStatus('请先选好出生的年、月、日。'); return; }
    var hourUnknown = !(hourKey in HOUR_OF);
    state.busy = true; $('submit-btn').disabled = true; setStatus('正在排盘…');
    try {
      var r = await fetch(API + '/yuanfenju', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: y, month: m, day: d, hours: hourUnknown ? 12 : HOUR_OF[hourKey], minute: 0, sex: gender === '女性' ? 2 : 1 })
      });
      var j = await r.json();
      if (j.errcode !== 0) throw new Error(j.errmsg || '排盘失败');
      var data = j.data, bi = data.bazi_info;
      var hasGender = gender === '男性' || gender === '女性';
      state.chart = {
        pillars: bi.bazi, daymaster: bi.daymaster, gender: gender, hourUnknown: hourUnknown,
        dayun: hasGender ? data.dayun_info.big.map(function (gz, i) { return { gz: gz, year: data.dayun_info.big_start_year[i] }; }) : []
      };
      state.scores = computeScores(state.chart);
      state.copy = null;
      var cv = renderCanvas(function (ctx) { drawPoster1(ctx, true); });
      $('free-img').src = cv.toDataURL('image/jpeg', 0.92);
      $('free-box').hidden = false; $('unlock-box').hidden = false; $('posters').innerHTML = '';
      setStatus('综合分免费可见；四维与主题解锁后可见。排盘只出分，不占免费解读次数。');
      $('free-box').scrollIntoView({ behavior: 'smooth' });
      // 已付过同一命盘：直接给海报
      var cached = lsGet(cacheKey());
      if (cached) { try { state.copy = normalizeCopy(JSON.parse(cached)); showPosters(); setStatus('同一命盘已解锁，不重复收费。'); } catch (_) {} }
    } catch (e) {
      setStatus('排盘没成功（' + (e && e.message ? e.message : '网络错误') + '），请稍后再试。');
    } finally {
      state.busy = false; $('submit-btn').disabled = false;
    }
  }
  function fillSelects() {
    var nowY = new Date().getFullYear(), ys = '', ms = '', ds = '';
    for (var y = nowY; y >= 1930; y--) ys += '<option value="' + y + '">' + y + '年</option>';
    for (var m = 1; m <= 12; m++) ms += '<option value="' + m + '">' + m + '月</option>';
    for (var d = 1; d <= 31; d++) ds += '<option value="' + d + '">' + d + '日</option>';
    $('birth-year').innerHTML = ys; $('birth-month').innerHTML = ms; $('birth-day').innerHTML = ds;
    $('birth-year').value = '1990'; $('birth-month').value = '1'; $('birth-day').value = '1';
  }
  document.addEventListener('DOMContentLoaded', function () {
    fillSelects();
    $('poster-form').addEventListener('submit', submit);
    $('unlock-btn').addEventListener('click', unlock);
    if (queenImg.complete) return;
    queenImg.onload = function () {
      if (state.scores && !state.copy && !$('free-box').hidden) {
        $('free-img').src = renderCanvas(function (ctx) { drawPoster1(ctx, true); }).toDataURL('image/jpeg', 0.92);
      }
    };
  });
})(typeof window !== 'undefined' ? window : this);
