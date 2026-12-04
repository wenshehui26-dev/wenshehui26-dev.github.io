const throwButton = document.getElementById('throw-button');
const answer = document.getElementById('fortune-answer');
const responses = [
  ['圣意相应', '此刻的心意清晰，可以带著信心前行。'],
  ['再想一想', '也许还有更完整的资讯，让自己多一点时间。'],
  ['心意未定', '先安定心情，再为问题找到合适的方向。']
];
let rolling = false;
function toss() {
  if (rolling) return;
  rolling = true;
  throwButton.classList.add('rolling');
  answer.textContent = '静心掷筊中…';
  window.setTimeout(() => {
    const [title, note] = responses[Math.floor(Math.random() * responses.length)];
    answer.innerHTML = `<strong>${title}</strong><small>${note}</small>`;
    throwButton.classList.remove('rolling');
    rolling = false;
  }, 720);
}
throwButton.addEventListener('click', toss);
document.addEventListener('keydown', event => {
  if (event.code === 'Space' && !event.repeat && !event.target.matches('button,input,textarea')) {
    event.preventDefault();
    toss();
  }
  if (event.key === 'Escape') document.getElementById('fortune-help').classList.remove('open');
});
document.getElementById('help-button').addEventListener('click', () => document.getElementById('fortune-help').classList.add('open'));
document.getElementById('close-help').addEventListener('click', () => document.getElementById('fortune-help').classList.remove('open'));
document.getElementById('fortune-help').addEventListener('click', event => {
  if (event.target.id === 'fortune-help') event.currentTarget.classList.remove('open');
});
document.getElementById('sound-button').addEventListener('click', event => {
  const enabled = event.currentTarget.dataset.enabled !== 'true';
  event.currentTarget.dataset.enabled = String(enabled);
  event.currentTarget.textContent = enabled ? '♫' : '♪';
});
document.getElementById('share-button').addEventListener('click', async () => {
  if (navigator.share) {
    try { await navigator.share({ title: document.title, url: window.location.href }); }
    catch (error) { if (error.name !== 'AbortError') console.error('Share failed:', error); }
  } else if (navigator.clipboard) {
    try { await navigator.clipboard.writeText(window.location.href); answer.textContent = '连结已复制'; }
    catch (error) { console.error('Copy failed:', error); answer.textContent = '目前无法复制连结，请手动分享网址。'; }
  } else {
    answer.textContent = '请复制网址与朋友分享。';
  }
});
