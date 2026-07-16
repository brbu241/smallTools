const frameworks = [
  ['{item} 情緒外包平台', '物品替你承擔「要不要回訊息」這類高風險決策，並隨機按下確認。', '決策速度提升至不可逆程度'],
  ['{item} 元宇宙鏡像', '真實物品完全不變，但會多一個虛擬版本要求你每日登入。', '黏著度取決於 Wi‑Fi 與尊嚴'],
  ['零碳 {item} 儀式包', '每次啟用都附帶一段莊嚴音效，讓小事看起來像歷史轉折。', '碳足跡尚在尋找計算方式'],
  ['{item} 共同工作空間', '把原本沒有座位的東西，租給更沒有預算的創業家。', '每位使用者平均擁有 0.3 張椅子'],
  ['{item} 智慧訂閱制', '取消訂閱後它仍會寄信問你：「我們真的不值得嗎？」', '續訂率主要來自愧疚感'],
  ['{item} 反向成長引擎', '功能每天減少一點，直到使用者終於感受到自由。', '複雜度下降 240%']
];
const adjectives = ['量子友善', '反向成長', '超前部署', '情緒驅動', '零碳', '自我感動'];
const scapegoats = [
  '三位不願具名的企鵝',
  '上一輪投資人',
  '月球里長辦公室',
  '實習第一天的演算法',
  '一張沒有人讀過的會議紀錄',
  '隔壁棚的元宇宙顧問',
  '尚未成立的危機處理小組',
  '那位剛好去泡咖啡的共同創辦人'
];
const form = document.querySelector('#pitch-form');
const input = document.querySelector('#item-input');
const button = document.querySelector('#pitch-button');
const status = document.querySelector('#machine-status');
const title = document.querySelector('#deck-title');
const valuation = document.querySelector('#valuation');
const results = document.querySelector('#pitch-results');
const toast = document.querySelector('#toast');
let running = false;
let toastTimer;
let currentItem = '';
let currentIdeas = [];
const pick = array => array[Math.floor(Math.random() * array.length)];

function notify(text) { toast.textContent = text; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2100); }
function ideaSignature({ name, description, metric }) { return JSON.stringify({ name, description, metric }); }
function makeIdeas(item) {
  return [...frameworks].sort(() => Math.random() - .5).slice(0, 3).map(([name, description, metric]) => ({
    name: `${pick(adjectives)} ${name.replace('{item}', item)}`,
    description,
    metric,
    scapegoat: ''
  }));
}
function makeReplacement(item, ideas) {
  const existingIdeas = new Set(ideas.map(ideaSignature));
  const candidates = frameworks.flatMap(([name, description, metric]) => adjectives.map(adjective => ({
    name: `${adjective} ${name.replace('{item}', item)}`,
    description,
    metric,
    scapegoat: ''
  }))).filter(idea => !existingIdeas.has(ideaSignature(idea)));

  return pick(candidates);
}
async function copyIdea(idea) {
  const responsibility = idea.scapegoat ? `\n責任歸屬：${idea.scapegoat}` : '';
  const text = `${idea.name}\n${idea.description}\n${idea.metric}${responsibility}`;
  try {
    await navigator.clipboard.writeText(text);
    notify('已複製到剪貼簿，快去找投資人。');
    return;
  } catch {
    // Continue with the local-file-compatible fallback below.
  }

  let field;
  try {
    field = document.createElement('textarea');
    field.value = text;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    if (!document.execCommand('copy')) throw new Error('Fallback copy failed');
    notify('已複製到剪貼簿，快去找投資人。');
  } catch {
    notify('複製失敗，但點子仍然值得一輪融資。');
  } finally {
    field?.remove();
  }
}
function createPitchCard(idea, index) {
  const card = document.createElement('article');
  card.className = 'pitch-card';
  card.innerHTML = `<div class="pitch-card-head"><span class="label">PITCH / 0${index + 1}</span><div class="card-actions"><button class="copy" type="button">複製</button><button class="blame" type="button">背鍋</button><button class="dislike" type="button">我不喜歡這張</button></div></div><h3></h3><p class="description"></p><p class="scapegoat" hidden></p><p class="metric"></p>`;
  card.querySelector('h3').textContent = idea.name;
  card.querySelector('.description').textContent = idea.description;
  card.querySelector('.metric').textContent = `↑ ${idea.metric}`;
  const scapegoat = card.querySelector('.scapegoat');
  if (idea.scapegoat) {
    scapegoat.textContent = `責任歸屬：${idea.scapegoat}`;
    scapegoat.hidden = false;
  }
  card.querySelector('.copy').addEventListener('click', () => copyIdea(currentIdeas[index] || idea));
  card.querySelector('.blame').addEventListener('click', () => assignScapegoat(index));
  card.querySelector('.dislike').addEventListener('click', () => replacePitch(index));
  return card;
}
function render(ideas) { results.replaceChildren(...ideas.map(createPitchCard)); }
function assignScapegoat(index) {
  const idea = currentIdeas[index];
  if (running || !idea) return;
  const candidates = scapegoats.filter(candidate => candidate !== idea.scapegoat);
  const scapegoat = pick(candidates);
  currentIdeas[index] = { ...idea, scapegoat };
  const label = results.children[index]?.querySelector('.scapegoat');
  if (label) {
    label.textContent = `責任歸屬：${scapegoat}`;
    label.hidden = false;
  }
  notify(`責任已成功歸屬給「${scapegoat}」。`);
}
function replacePitch(index) {
  if (running || !currentItem || !currentIdeas[index]) return;
  const replacement = makeReplacement(currentItem, currentIdeas);
  const previousCard = results.children[index];
  const shouldRestoreFocus = previousCard?.contains(document.activeElement);
  const replacementCard = createPitchCard(replacement, index);
  currentIdeas[index] = replacement;
  previousCard.replaceWith(replacementCard);
  if (shouldRestoreFocus) replacementCard.querySelector('.dislike').focus();
  notify(`已重新產生 PITCH / 0${index + 1}。`);
}
function run(item) { running = true; button.disabled = true; results.setAttribute('aria-busy', 'true'); document.querySelector('.console').classList.add('is-running'); status.textContent = '正在把常識轉成估值…'; title.textContent = `「${item}」的 Pre-seed 簡報`; setTimeout(() => { currentItem = item; currentIdeas = makeIdeas(item); render(currentIdeas); valuation.textContent = `$${Math.floor(Math.random() * 83 + 17)}M`; title.textContent = `「${item}」的投資人已失去理智`; status.textContent = '募資完成（理論上）'; results.setAttribute('aria-busy', 'false'); document.querySelector('.console').classList.remove('is-running'); button.disabled = false; running = false; }, 650); }
form.addEventListener('submit', event => { event.preventDefault(); if (running) return; const item = input.value.trim(); if (!item) { input.focus(); notify('請先輸入一個物品，才能開始亂募資。'); return; } run(item); });
document.querySelector('#panic-mode').addEventListener('click', () => { document.querySelector('.app-shell').classList.toggle('fomo'); notify('FOMO 已啟動：估值沒有變，但焦慮變多了。'); });
