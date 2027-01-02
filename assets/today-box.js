/* 今日状态盒（2027-01-02 恢复显示）：按当天干支日生成，每日自动变。
   锚点经排盘接口核对：2026-12-30 = 戊寅日（六十甲子序 14）。口径只说阶段节奏。 */
(function () {
  var STEMS = '甲乙丙丁戊己庚辛壬癸', BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  var now = new Date();
  var diff = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 11, 30)) / 86400000);
  var idx = ((14 + diff) % 60 + 60) % 60;
  var stem = STEMS[idx % 10], branch = BRANCHES[idx % 12];
  var EL = '木木火火土土金金水水'[idx % 10];
  var BY_EL = {
    '木': { line: '像新芽顶开土，适合把想法往前推一步。', good: '定计划·开口谈', avoid: '闷头硬扛', color: '青绿', dir: '东方' },
    '火': { line: '火气正旺，表达和露面都更容易被看见。', good: '发布·见人·表态', avoid: '冲动回话', color: '朱红', dir: '南方' },
    '土': { line: '节奏偏稳，适合把手头的事一件件收尾。', good: '整理·复盘', avoid: '临时改方向', color: '明黄', dir: '中央' },
    '金': { line: '思路清爽，适合做取舍和把话说清楚。', good: '谈条件·做决定', avoid: '拖泥带水', color: '月白', dir: '西方' },
    '水': { line: '水主流动，适合收集信息、慢慢想通一件事。', good: '学习·打听·写作', avoid: '急着下结论', color: '深蓝', dir: '北方' }
  };
  var c = BY_EL[EL];
  var week = '日一二三四五六'[now.getDay()];
  document.querySelectorAll('[data-today-box]').forEach(function (box) {
    var link = box.getAttribute('data-today-link');
    box.innerHTML =
      '<span class="today-head"><b>今日状态</b><small>' + (now.getMonth() + 1) + '月' + now.getDate() + '日 周' + week + ' · ' + stem + branch + '日</small></span>'
      + '<span class="today-line">' + c.line + '</span>'
      + '<span class="today-meta">适合 ' + c.good + ' · 避开 ' + c.avoid + '</span>'
      + '<span class="today-meta">幸运色 ' + c.color + ' · 方位 ' + c.dir
      + (link ? ' <a class="today-more" href="' + link + '">掷筊问心 →</a>' : '') + '</span>';
    box.setAttribute('aria-label', '今日状态：' + stem + branch + '日，' + c.line);
  });
})();
