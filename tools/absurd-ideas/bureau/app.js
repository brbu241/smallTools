// Generation logic: vocabulary pools are deliberately mixed to create confident alien misunderstandings.
const templates = [
  { name: "{object} · {prefix}{noun}", use: "將它固定在{place}，每當{event}發生，就會自動{action}，替附近生命體維持體面。", warning: "請勿在{danger}時啟用，除非你已寫好道歉函。" },
  { name: "{prefix}{object}共鳴器", use: "把它浸入{place}三秒，即可偵測{event}並把結果翻譯成{noun}的心情。", warning: "副作用：可能讓{danger}誤以為自己被選為領袖。" },
  { name: "行星級{object}調解中心", use: "將它放在{place}中央，能讓{event}暫停，並指派最冷靜的人去{action}。", warning: "當它開始哼歌，請遠離{danger}。" },
  { name: "{object}式非必要裝置", use: "佩戴後可把{event}轉換為一次{action}的行政許可，適合在{place}附近展示權威。", warning: "未經訓練者可能會對{danger}說出真心話。" }
];
const words = {
  prefix:["超導","禮貌型","反重力","低糖","宇宙級","可攜式","半自動","情緒感應"],
  noun:["雲朵","會議紀錄","鬆餅","小型暴風雨","尊嚴","盆栽","鄰居的直覺","宇宙稅單"],
  place:["冰箱門上","公園長椅下","會議室正中央","洗衣籃裡","電梯按鈕旁","枕頭底下","捷運月台邊緣"],
  event:["有人說『快速對一下』","月亮看起來特別有意見","午餐被延後","貓拒絕眼神交流","週一上午九點到來","群組出現『在嗎』"],
  action:["朗讀一段免責聲明","進行勝利舞步","把煩惱摺成紙飛機","替大家蓋一個不存在的章","發射禮貌的警告音","申請五分鐘的宇宙假期"],
  danger:["主管","鴿子","自動門","家族群組","任何一位會計師","微波爐"],
};
const form = document.querySelector('#idea-form');
const input = document.querySelector('#object-input');
const button = document.querySelector('#generate-button');
const signal = document.querySelector('#signal');
const results = document.querySelector('#results');
const title = document.querySelector('#results-title');
const score = document.querySelector('#absurdity-score');
const scanner = document.querySelector('.scanner');
const toast = document.querySelector('#toast');
let busy = false; let toastTimer; let lastSignature = '';
const pick = (list) => list[Math.floor(Math.random()*list.length)];
const fill = (text, object) => text.replaceAll('{object}', object).replace(/\{(\w+)\}/g, (_, key) => pick(words[key]));
function makeIdeas(object) {
  let ideas;
  let signature;
  let attempts = 0;
  // A retry makes a repeated click feel like a fresh finding, not a stale report.
  do {
    const choices = [...templates].sort(() => Math.random() - .5).slice(0,3);
    ideas = choices.map((t,i) => ({ name:fill(t.name,object), use:fill(t.use,object), warning:fill(t.warning,object), number:String(i+1).padStart(2,'0') }));
    signature = ideas.map(({name,use,warning}) => `${name}|${use}|${warning}`).join('~');
    attempts += 1;
  } while (signature === lastSignature && attempts < 8);
  lastSignature = signature;
  return ideas;
}
function showToast(message) { toast.textContent=message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),2200); }
function escapeHtml(value) { return value.replace(/[&<>"']/g, (character) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character])); }
function render(ideas) { results.innerHTML = ideas.map((idea,i) => `<article class="idea-card" data-file="CASE-${String(Math.floor(Math.random()*899)+100)}"><span class="card-number">檔案 ${idea.number}</span><h3>${escapeHtml(idea.name)}</h3><p>${escapeHtml(idea.use)}</p><p class="warning">⚠ ${escapeHtml(idea.warning)}</p><div class="card-actions"><button class="copy-button" type="button" data-index="${i}">複製檔案</button></div></article>`).join(''); results.querySelectorAll('.copy-button').forEach((copy,i)=>copy.addEventListener('click',()=>copyIdea(ideas[i]))); }
async function copyIdea(idea) {
  const text=`${idea.name}\n${idea.use}\n⚠ ${idea.warning}`;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Enables copying when this static page is opened directly from a local file.
    const fallback = document.createElement('textarea');
    fallback.value = text;
    fallback.style.position = 'fixed';
    fallback.style.opacity = '0';
    document.body.append(fallback);
    fallback.select();
    const copied = document.execCommand('copy');
    fallback.remove();
    if (!copied) { showToast('複製失敗，這份檔案不想離開。'); return; }
  }
  showToast('已複製，請謹慎傳播。');
}
function setBusy(state) { busy=state; button.disabled=state; results.setAttribute('aria-busy',String(state)); scanner.classList.toggle('scanning',state); }
form.addEventListener('submit', (event) => { event.preventDefault(); if (busy) return; const object=input.value.trim(); if (!object) { input.focus(); showToast('請先交出一項地球物品。'); return; } runScan(object); });
function runScan(object) { setBusy(true); signal.textContent='掃描異常中…'; title.textContent=`正在誤解「${object}」`; results.innerHTML='<div class="empty-state"><span aria-hidden="true">◌</span><p>正在比對銀河資料庫……<br />沒有找到正確答案，這很正常。</p></div>'; window.setTimeout(()=>{ const ideas=makeIdeas(object); render(ideas); score.textContent=String(Math.floor(Math.random()*28)+72); title.textContent=`「${object}」誤用檔案已解密`; signal.textContent='判讀完成'; setBusy(false); }, 760); }
document.querySelector('#easter-egg').addEventListener('click', () => { document.querySelector('.bureau-shell').classList.toggle('alien-mode'); showToast('你已觸發未經核准的地球協定。'); });
