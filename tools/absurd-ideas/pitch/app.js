const frameworks = [
  ['{item} 情緒外包平台', '物品替你承擔「要不要回訊息」這類高風險決策，並隨機按下確認。', '決策速度提升至不可逆程度'],
  ['{item} 元宇宙鏡像', '真實物品完全不變，但會多一個虛擬版本要求你每日登入。', '黏著度取決於 Wi‑Fi 與尊嚴'],
  ['零碳 {item} 儀式包', '每次啟用都附帶一段莊嚴音效，讓小事看起來像歷史轉折。', '碳足跡尚在尋找計算方式'],
  ['{item} 共同工作空間', '把原本沒有座位的東西，租給更沒有預算的創業家。', '每位使用者平均擁有 0.3 張椅子'],
  ['{item} 智慧訂閱制', '取消訂閱後它仍會寄信問你：「我們真的不值得嗎？」', '續訂率主要來自愧疚感'],
  ['{item} 反向成長引擎', '功能每天減少一點，直到使用者終於感受到自由。', '複雜度下降 240%']
];
const adjectives = ['量子友善', '反向成長', '超前部署', '情緒驅動', '零碳', '自我感動'];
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
const pick = array => array[Math.floor(Math.random() * array.length)];

function notify(text) { toast.textContent = text; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2100); }
function makeIdeas(item) { return [...frameworks].sort(() => Math.random() - .5).slice(0, 3).map(([name, description, metric]) => ({ name: `${pick(adjectives)} ${name.replace('{item}', item)}`, description, metric })); }
async function copyIdea(idea) {
  const text = `${idea.name}\n${idea.description}\n${idea.metric}`;
  try {
    await navigator.clipboard.writeText(text);
    notify('已複製到剪貼簿，快去找投資人。');
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    notify(copied ? '已複製到剪貼簿，快去找投資人。' : '複製失敗，但點子仍然值得一輪融資。');
  }
}
function render(ideas) { results.replaceChildren(...ideas.map((idea, index) => { const card = document.createElement('article'); card.className = 'pitch-card'; card.innerHTML = `<span class="label">PITCH / 0${index + 1}</span><button class="copy" type="button">複製</button><h3></h3><p class="description"></p><p class="metric"></p>`; card.querySelector('h3').textContent = idea.name; card.querySelector('.description').textContent = idea.description; card.querySelector('.metric').textContent = `↑ ${idea.metric}`; card.querySelector('.copy').addEventListener('click', () => copyIdea(idea)); return card; })); }
function run(item) { running = true; button.disabled = true; results.setAttribute('aria-busy', 'true'); document.querySelector('.console').classList.add('is-running'); status.textContent = '正在把常識轉成估值…'; title.textContent = `「${item}」的 Pre-seed 簡報`; setTimeout(() => { render(makeIdeas(item)); valuation.textContent = `$${Math.floor(Math.random() * 83 + 17)}M`; title.textContent = `「${item}」的投資人已失去理智`; status.textContent = '募資完成（理論上）'; results.setAttribute('aria-busy', 'false'); document.querySelector('.console').classList.remove('is-running'); button.disabled = false; running = false; }, 650); }
form.addEventListener('submit', event => { event.preventDefault(); if (running) return; const item = input.value.trim(); if (!item) { input.focus(); notify('請先輸入一個物品，才能開始亂募資。'); return; } run(item); });
document.querySelector('#panic-mode').addEventListener('click', () => { document.querySelector('.app-shell').classList.toggle('fomo'); notify('FOMO 已啟動：估值沒有變，但焦慮變多了。'); });
