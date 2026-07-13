const form = document.querySelector('#idea-form');
const input = document.querySelector('#item-input');
const message = document.querySelector('#input-message');
const list = document.querySelector('#idea-list');
const status = document.querySelector('#result-status');
let lastKey = '';

const templates = [
  '把{item}放在門口當情緒安檢員，只放行快樂的煩惱。',
  '讓{item}每天為你寫一封推薦信，申請成為星期五的好友。',
  '請{item}當你的藉口翻譯機，把遲到變成一場太空任務。',
  '把{item}設為家庭會議主席，專門否決所有合理提案。',
  '替{item}辦一場畢業典禮，感謝它終於學會什麼都不做。',
  '讓{item}擔任室內天氣預報員，每天宣布今天適合躺平。',
  '把{item}租給螞蟻當共同工作空間，月租是一粒砂糖。',
  '請{item}寫自傳，重點描述它如何熬過那個抽屜。',
  '讓{item}變成客服專員，專門回答「人生到底在忙什麼」。'
];

function chooseIdeas(item) {
  const shuffled = [...templates].sort(() => Math.random() - 0.5).slice(0, 3);
  const key = shuffled.join('|');
  return { key, ideas: shuffled.map(template => template.replaceAll('{item}', item)) };
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const item = input.value.trim();
  if (!item) { message.textContent = '請先輸入一個日常物品。'; input.focus(); return; }
  message.textContent = '';
  let result = chooseIdeas(item);
  if (result.key === lastKey) result = chooseIdeas(item);
  lastKey = result.key;
  list.replaceChildren(...result.ideas.map(idea => { const li = document.createElement('li'); li.textContent = idea; return li; }));
  status.textContent = `已為「${item}」找到 3 個新工作`;
});
