"use strict";
/* Vocabulary trainer: Leitner boxes 1-5, three modes (game = 4 options, ctx = underlined word in a sentence + 4 options,
   cards = flip + self-rate).
   All progress lives in this browser (localStorage). */

const CFG={
  interval:{1:0,2:1,3:3,4:7,5:14}, // days until next review after landing in a box
  learnedDays:30,                   // right answer in box 5 -> learned, check again in 30 days
  roundSize:12,                     // words per round; she can play as many rounds as she likes
};
const KEY="vocab-trainer-v1";
const DAYS_TXT=n=>n===0?"שוב בקרוב":n===1?"מחר":`בעוד ${n} ימים`;

/* ---------- dates ---------- */
const fmt=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>fmt(new Date());
const addDays=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return fmt(new Date(y,m-1,d+n))};

/* ---------- state ---------- */
const blank=()=>({words:{},streak:0,lastDay:null,cardsRev:false});
let S=blank();
try{const raw=localStorage.getItem(KEY);if(raw)S=Object.assign(blank(),JSON.parse(raw))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};

const st=w=>S.words[w.en];
const startBox=w=>w.box||1;
const boxOf=w=>st(w)?st(w).box:startBox(w);
const isLearned=w=>!!(st(w)&&st(w).learned);
const deckWords=d=>ALL.filter(w=>w.d===d);
const deckIds=()=>[...new Set(ALL.map(w=>w.d))].sort();
const deckName=d=>(DECKS[d]&&DECKS[d].name)||"חבילה "+d;
const LEVEL={1:"קל",2:"בינוני",3:"קשה"};
const pool=d=>d?deckWords(d):ALL;
const dueWords=d=>pool(d).filter(w=>st(w)&&st(w).due<=today());
const newWords=d=>pool(d).filter(w=>!st(w));
/* her own accuracy on a deck, from right/wrong answers so far */
function accuracy(d){let r=0,t=0;deckWords(d).forEach(w=>{if(st(w)){r+=st(w).right;t+=st(w).right+st(w).wrong}});return t?Math.round(r/t*100):null}
const shuffle=a=>{a=a.slice();for(let k=a.length-1;k>0;k--){const j=Math.floor(Math.random()*(k+1));[a[k],a[j]]=[a[j],a[k]]}return a};

/* d = deck number, or 0 for "review everything that's due" (no new words) */
function todayQueue(d){
  const due=shuffle(dueWords(d)).sort((a,b)=>boxOf(a)-boxOf(b));
  const fresh=d?newWords(d):[];
  return [...due,...fresh].slice(0,CFG.roundSize);
}
/* nothing waiting: practise the weakest words first (lowest box, most mistakes) */
function freeQueue(d){return shuffle(pool(d)).sort((a,b)=>(isLearned(a)-isLearned(b))||(boxOf(a)-boxOf(b))||((st(b)?st(b).wrong:0)-(st(a)?st(a).wrong:0))).slice(0,CFG.roundSize)}

function touchDay(){
  const t=today();if(S.lastDay===t)return;
  S.streak=S.lastDay===addDays(t,-1)?S.streak+1:1;S.lastDay=t;
}
/* result: "ok" | "mid" | "bad" */
function grade(w,result){
  const t=today();
  if(!st(w)){
    S.words[w.en]={box:startBox(w),due:t,right:0,wrong:0};
  }
  const s=st(w);
  if(result==="ok"){
    s.right++;
    if(s.box>=5){s.learned=true;s.due=addDays(t,CFG.learnedDays)}
    else{s.box++;s.due=addDays(t,CFG.interval[s.box])}
  }else if(result==="mid"){s.due=addDays(t,1)}
  else{s.wrong++;s.box=1;s.learned=false;s.due=t}
  touchDay();save();
  return s;
}

/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const side=$("#side"),main=$("#main");
function say(text){try{const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}}
let toastT;
function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2600)}
function setView(v){document.body.dataset.view=v;window.scrollTo(0,0)}
function greeting(){const h=new Date().getHours();return h<12?"בוקר טוב!":h<17?"צהריים טובים!":"ערב טוב!"}
const pillFor=w=>{
  if(!st(w))return `<span class="pill new">חדשה</span>`;
  if(isLearned(w))return `<span class="pill b5">נלמדה ✓</span>`;
  const b=boxOf(w);return `<span class="pill b${b}">קופסה ${b}</span>`;
};

/* ---------- side panel (stats + decks + nav) ---------- */
function renderSide(){
  const due=dueWords(0).length,started=ALL.filter(w=>st(w)&&!isLearned(w)).length,learned=ALL.filter(isLearned).length;
  const streak=S.lastDay===today()||S.lastDay===addDays(today(),-1)?S.streak:0;
  side.innerHTML=`
    <div class="topline"><span>🔥 ${streak?`<span class="mono">${streak}</span> ${streak===1?"יום":"ימים ברצף"}`:"מתחילים רצף היום"}</span></div>
    <div class="hello">${greeting()}</div>
    <div class="split"><div><b class="mono">${due}</b><span>מחכות לחזרה</span></div><div><b class="mono">${started}</b><span>בתהליך</span></div><div><b class="mono">${learned}</b><span>נלמדו</span></div></div>
    <div class="nav"><button class="link" data-go="home">החבילות</button><button class="link" data-go="list">כל המילים</button><button class="link" data-go="settings">התקדמות והגדרות</button></div>`;
}
side.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b)go(b.dataset.go)});

/* ---------- home ---------- */
function deckCard(d){
  const ws=deckWords(d),info=DECKS[d]||{},lvl=info.level||1;
  const counts=[1,2,3,4,5].map(b=>ws.filter(w=>st(w)&&!isLearned(w)&&boxOf(w)===b).length);
  const fresh=ws.filter(w=>!st(w)).length,done=ws.filter(isLearned).length,due=dueWords(d).length,acc=accuracy(d);
  return `<div class="deck deck-pick">
    <div class="deck-top"><h3><span>${deckName(d)}</span></h3><span class="lvl l${lvl}" title="רמת קושי">${"●".repeat(lvl)}${"○".repeat(3-lvl)} ${LEVEL[lvl]}</span></div>
    <span class="hint">${info.desc||""} · <span class="mono">${ws.length}</span> מילים</span>
    <div class="boxes" title="חדשות, ואז קופסאות 1 עד 5, ואז נלמדו"><i class="new">${fresh}</i>${counts.map((c,i)=>`<i class="b${i+1}">${c}</i>`).join("")}<i class="b5 done">✓${done}</i></div>
    <div class="deck-meta"><span>${due||fresh?[due?`<b class="mono">${due}</b> לחזרה`:"",fresh?`<b class="mono">${fresh}</b> חדשות`:""].filter(Boolean).join(" · "):"הכל בתרגול ✓ אפשר לחזק"}</span><span>${acc===null?"עוד לא התחלת":`הצלחה <b class="mono">${acc}%</b>`}</span></div>
    <div class="deck-btns"><button class="mode primary" data-mode="game" data-deck="${d}">🎮 משחק</button><button class="mode" data-mode="ctx" data-deck="${d}">📖 משפטים</button><button class="mode" data-mode="cards" data-deck="${d}">🃏 כרטיסיות</button></div>
  </div>`;
}
function renderHome(){
  setView("home");renderSide();
  const due=dueWords(0).length;
  main.innerHTML=`
    ${due?`<button class="mixed" data-mode="game" data-deck="0"><b>🔁 חזרה מעורבת</b><span><span class="mono">${due}</span> מילים מכל החבילות מחכות לחזרה</span></button>`:""}
    <h2 class="home-title">בחרי חבילה</h2>
    ${deckIds().map(deckCard).join("")}
    <p class="hint">טיפ: מילים חדשות קל יותר ללמוד במשחק. במשפטים מבינים את המילה מתוך ההקשר, כמו בטקסט של הבגרות. כשמילה כבר מוכרת, הכרטיסיות בודקות אם באמת זוכרים אותה בלי רמזים.</p>`;
}
main.addEventListener("click",e=>{
  const m=e.target.closest("[data-mode]");if(!m)return;
  const d=+m.dataset.deck||0,q=todayQueue(d),free=!q.length;
  startSession(m.dataset.mode,free?freeQueue(d):q,free,d);
});

/* ---------- sessions ---------- */
let R=null; // running session
function startSession(mode,queue,free,deck){
  if(!queue.length){toast("אין מילים לתרגול כרגע");return}
  if(free)toast("אין מילים שמחכות. מתרגלים את המילים החלשות");
  R={mode,deck,queue:queue.slice(),i:0,free,combo:0,right:0,wrong:0,missed:new Set(),repeats:{},answered:null,flipped:false,choices:null};
  setView(mode);prep();render();
}
function cur(){return R.queue[R.i]}
const isChoice=()=>R&&(R.mode==="game"||R.mode==="ctx");
const isRev=w=>R.mode==="game"&&boxOf(w)>=3; // sentence mode always asks for the Hebrew meaning
const plain=h=>h.replace(/<[^>]+>/g,"");
const speakText=()=>R&&R.mode==="ctx"&&!R.answered?plain(cur().ex):cur().en;
function prep(){
  R.answered=null;R.flipped=false;
  if(R.i>=R.queue.length||R.mode==="cards")return;
  const w=cur(),rev=isRev(w),key=rev?"en":"he";
  const others=shuffle(ALL.filter(x=>x.pos===w.pos&&x!==w&&x[key]!==w[key]&&!(w.syn&&x.syn===w.syn)));
  const picked=[];for(const o of others){if(!picked.some(p=>p[key]===o[key]))picked.push(o);if(picked.length===3)break}
  R.choices=shuffle([w,...picked]).map(x=>x[key]);
}
function requeue(w){ // wrong words come back once more at the end of the session
  if((R.repeats[w.en]||0)<1){R.repeats[w.en]=1;R.queue.push(w)}
}
function finishWord(result){
  const w=cur();
  if(result==="ok")R.right++;else{R.wrong++;R.missed.add(w)}
  if(!R.free||result==="bad")grade(w,result);else{touchDay();save()}
  if(result==="bad")requeue(w);
}
function next(){R.i++;prep();render()}
function render(){if(!R)return renderHome();if(R.i>=R.queue.length)return renderDone();isChoice()?renderGame():renderCards();if(window.innerWidth>=900)renderSide()}

function header(){
  return `<div class="bar"><button class="x" data-act="quit" aria-label="חזרה לבית">✕</button>
    <span class="combo">${R.combo>=2?`🔥 ${R.combo} ברצף`:""}</span>
    <span><span class="mono">${Math.min(R.i+1,R.queue.length)} / ${R.queue.length}</span></span></div>
    <div class="progress"><span style="width:${R.i/R.queue.length*100}%"></span></div>`;
}
const exHtml=w=>`<div class="ex"><div class="e">${w.ex}</div><div class="h">${w.exHe}</div></div>`;

function renderGame(){
  const w=cur(),rev=isRev(w),ctx=R.mode==="ctx",right=rev?w.en:w.he,a=R.answered;
  const prompt=ctx?`<div class="ctx-sent">${w.ex}</div><button class="speak" data-act="speak" aria-label="השמעה">🔊</button>`
    :rev?`<div class="he-word">${w.he}</div>`:`<div class="en-word">${w.en}</div><button class="speak" data-act="speak" aria-label="השמעה">🔊</button>`;
  const box=boxOf(w);
  let fb="",fbc="feedback";
  if(a){
    if(a.ok){fbc+=" good";fb=R.free?"נכון!":(isLearned(w)?"נכון! המילה נלמדה ✓":`נכון! קופסה ${box}, חוזרת ${DAYS_TXT(CFG.interval[box])}`)}
    else{fbc+=" bad";fb=`${a.k<0?"לא נורא":"כמעט"}. המילה חוזרת לקופסה 1 ותופיע שוב בקרוב.`}
  }
  main.innerHTML=`${header()}
    <div class="card"><span class="dir">${ctx?"מה פירוש המילה המסומנת?":rev?"עברית → אנגלית":"אנגלית → עברית"}${R.free?" · חיזוק":""} · קופסה ${a?(a.box||box):box}</span>${prompt}
      ${a&&(rev||ctx)?`<div class="small-en">${w.en}${ctx?` = ${w.he}`:` <button class="speak" data-act="speak" aria-label="השמעה">🔊</button>`}</div>`:""}${a?(ctx?`<div class="ex"><div class="h">${w.exHe}</div></div>`:exHtml(w)):""}</div>
    <div class="opts">${R.choices.map((c,k)=>{
      let cls="opt"+(rev?" en":"");
      if(a){if(c===right)cls+=" right"+(a.ok?" pop":"");else if(k===a.k)cls+=" wrong";else cls+=" dim"}
      return `<button class="${cls}" data-k="${k}" ${a?"disabled":""}><span class="k">${k+1}</span><span>${c}</span></button>`}).join("")}</div>
    <div class="${fbc}" aria-live="polite">${fb}</div>
    <button class="bottom${a?" go":""}" data-act="${a?"next":"idk"}">${a?"המשך":"לא יודעת"}</button>
    <div class="keys"><span><kbd>1</kbd>–<kbd>4</kbd> לבחור</span><span><kbd>Enter</kbd> להמשיך</span><span><kbd>S</kbd> להשמיע</span><span><kbd>Esc</kbd> יציאה</span></div>`;
}
function answer(k){
  if(!isChoice()||R.answered)return;
  const w=cur(),right=isRev(w)?w.en:w.he,ok=k>=0&&R.choices[k]===right;
  const boxBefore=boxOf(w);
  R.combo=ok?R.combo+1:0;
  finishWord(ok?"ok":"bad");
  R.answered={k,ok,box:boxBefore};
  render();
}

function renderCards(){
  const w=cur(),f=R.flipped,rev=S.cardsRev;
  const front=rev?`<div class="he-word">${w.he}</div><span class="hint">איך אומרים באנגלית? נסי להיזכר ואז הקישי</span>`
                 :`<div class="en-word">${w.en}</div><button class="speak" data-act="speak" aria-label="השמעה">🔊</button><span class="hint">מה זה בעברית? נסי להיזכר ואז הקישי</span>`;
  const back=`<div class="en-word" style="font-size:2rem">${w.en}</div><button class="speak" data-act="speak" aria-label="השמעה">🔊</button><div class="he-word">${w.he}</div>${exHtml(w)}`;
  const box=boxOf(w),up=Math.min(box+1,5);
  main.innerHTML=`${header()}
    <div class="seg" role="group" aria-label="כיוון"><button data-act="dir-en" aria-pressed="${!rev}">אנגלית → עברית</button><button data-act="dir-he" aria-pressed="${rev}">עברית → אנגלית</button></div>
    <div class="card flip${f?" back":""}" data-act="flip" tabindex="0" role="button" aria-label="הפיכת כרטיס"><span class="dir">${R.free?"חיזוק · ":""}קופסה ${box}</span>${f?back:front}</div>
    <div class="rate${f?"":" off"}">
      <button class="r-bad" data-act="rate" data-r="bad">לא ידעתי<small>שוב בקרוב</small></button>
      <button class="r-mid" data-act="rate" data-r="mid">חלקית<small>מחר שוב</small></button>
      <button class="r-ok" data-act="rate" data-r="ok">ידעתי<small>${R.free?"מעולה":box>=5?"נלמדה ✓":DAYS_TXT(CFG.interval[up])}</small></button>
    </div>
    <p class="note">היו כנה עם עצמך. "ידעתי" רק אם נזכרת לפני שהפכת.</p>
    <div class="keys"><span><kbd>Space</kbd> להפוך</span><span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> לדרג</span><span><kbd>S</kbd> להשמיע</span><span><kbd>Esc</kbd> יציאה</span></div>`;
}
function flip(){if(R&&R.mode==="cards"&&R.i<R.queue.length){R.flipped=!R.flipped;render()}}
function rate(r){
  if(!R||R.mode!=="cards"||!R.flipped)return;
  if(r==="ok")R.combo++;else R.combo=0;
  finishWord(r);next();
}

function renderDone(){
  renderSide();
  const total=R.right+R.wrong,missed=[...R.missed];
  main.innerHTML=`
    <div class="center" style="display:grid;gap:6px;margin-top:12px">
      <div class="big mono">${R.right}/${total}</div>
      <div>${R.wrong===0?"מושלם! 🎉":R.right>=R.wrong?"כל הכבוד!":"התחלה טובה. החזרות עושות את העבודה."}</div>
    </div>
    ${missed.length?`<h3 style="font-family:var(--f-body);font-size:1rem">חוזרות בקרוב</h3>
      <div class="wordrows">${missed.map(w=>`<div class="wordrow"><span>${w.he}</span><span class="en">${w.en}</span></div>`).join("")}</div>`:""}
    <button class="bottom go" data-act="home">חזרה לדף הבית</button>`;
  R=null;
}

/* ---------- word list ---------- */
let listQuery="";
function renderList(){
  setView("list");renderSide();
  const q=listQuery.trim().toLowerCase();
  const match=w=>!q||w.en.toLowerCase().includes(q)||w.he.includes(q);
  main.innerHTML=`<div class="bar"><button class="x" data-act="home" aria-label="חזרה לבית">✕</button><span>כל המילים</span><span class="mono">${ALL.length}</span></div>
    <input class="search" id="search" type="search" placeholder="חיפוש באנגלית או בעברית" value="${listQuery.replace(/"/g,"&quot;")}">
    ${deckIds().map(d=>{const ws=deckWords(d).filter(match);if(!ws.length)return"";
      return `<h3 style="font-family:var(--f-body);font-size:1rem">${deckName(d)} · ${LEVEL[(DECKS[d]||{}).level||1]}</h3>
      <div class="wordrows">${ws.map(w=>`<button class="wordrow" data-say="${w.en}"><span>${w.he}</span><span style="display:flex;gap:8px;align-items:center"><span class="en">${w.en}</span>${pillFor(w)}</span></button>`).join("")}</div>`}).join("")}`;
  const s=$("#search");s.addEventListener("input",()=>{listQuery=s.value;const pos=s.selectionStart;renderList();const n=$("#search");n.focus();n.setSelectionRange(pos,pos)});
}

/* ---------- settings / progress ---------- */
let resetArmed=false;
function summaryText(){
  const learned=ALL.filter(isLearned),started=ALL.filter(w=>st(w)&&!isLearned(w)),notYet=ALL.filter(w=>!st(w));
  const hard=ALL.filter(w=>st(w)&&st(w).wrong>0).sort((a,b)=>st(b).wrong-st(a).wrong).slice(0,10);
  const byBox=[1,2,3,4,5].map(b=>`קופסה ${b}: ${started.filter(w=>boxOf(w)===b).length}`).join(" · ");
  return [`סיכום אוצר מילים · ${today()}`,
    `רצף: ${S.streak===1?"יום אחד":S.streak+" ימים"} · תרגול אחרון: ${S.lastDay||"עוד לא"}`,
    `נלמדו: ${learned.length} · בתהליך: ${started.length} · עוד לא התחילו: ${notYet.length}`,
    byBox,
    ...deckIds().map(d=>{const a=accuracy(d),ws=deckWords(d);return `${deckName(d)}: ${ws.filter(isLearned).length}/${ws.length} נלמדו${a===null?"":` · הצלחה ${a}%`}`}),
    hard.length?`הכי קשות: ${hard.map(w=>`${w.en} (${st(w).wrong})`).join(", ")}`:"",
  ].filter(Boolean).join("\n");
}
function renderSettings(){
  setView("settings");renderSide();
  main.innerHTML=`<div class="bar"><button class="x" data-act="home" aria-label="חזרה לבית">✕</button><span>התקדמות והגדרות</span><span></span></div>
    <div class="deck"><h3>שליחת סיכום למורה</h3>
      <pre class="ltr" style="white-space:pre-wrap;margin:0;font:500 .8rem var(--f-mono);direction:rtl;text-align:right">${summaryText()}</pre>
      <div class="row-actions"><button class="link" data-act="copy">העתקת הסיכום</button></div>
      <span class="hint">מעתיקים ושולחים בוואטסאפ.</span></div>
    <div class="deck"><h3>איפוס</h3>
      <span class="hint">ההתקדמות שמורה רק בדפדפן הזה, במכשיר הזה. איפוס מוחק אותה.</span>
      <span class="hint">באייפון: כדי שההתקדמות לא תימחק, פותחים את האפליקציה תמיד מהאייקון במסך הבית (שיתוף ← הוספה למסך הבית), ולא מספארי.</span>
      <div class="row-actions"><button class="link danger" data-act="reset">${resetArmed?"בטוחה? לחצי שוב למחיקה":"איפוס כל ההתקדמות"}</button></div></div>`;
}

/* ---------- routing + events ---------- */
function go(v){R=null;if(v==="list")renderList();else if(v==="settings")renderSettings();else renderHome()}
main.addEventListener("click",e=>{
  const sayBtn=e.target.closest("[data-say]");if(sayBtn){say(sayBtn.dataset.say);return}
  const opt=e.target.closest(".opt");if(opt&&!opt.disabled){answer(+opt.dataset.k);return}
  const el=e.target.closest("[data-act]");if(!el)return;
  const act=el.dataset.act;
  if(act==="speak"){e.stopPropagation();if(R&&R.i<R.queue.length)say(speakText());return}
  if(act==="quit"||act==="home"){go("home");return}
  if(act==="idk"){answer(-1);return}
  if(act==="next"){next();return}
  if(act==="flip"){flip();return}
  if(act==="rate"){rate(el.dataset.r);return}
  if(act==="dir-en"||act==="dir-he"){S.cardsRev=act==="dir-he";save();R.flipped=false;render();return}
  if(act==="copy"){const t=summaryText();(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast("הסיכום הועתק")).catch(()=>toast("לא הצלחתי להעתיק. סמני את הטקסט והעתיקי ידנית"));return}
  if(act==="reset"){
    if(!resetArmed){resetArmed=true;renderSettings();setTimeout(()=>{if(resetArmed){resetArmed=false;if(document.body.dataset.view==="settings")renderSettings()}},4000);return}
    resetArmed=false;S=blank();save();toast("ההתקדמות אופסה");renderSettings();return}
});
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.target.tagName==="INPUT")return;
  if(e.key==="Escape"&&R){go("home");return}
  if(!R||R.i>=R.queue.length)return;
  if(e.code==="KeyS"){say(speakText());return}
  if(isChoice()){
    const m=e.code.match(/^(?:Digit|Numpad)([1-4])$/);
    if(m&&!R.answered){answer(+m[1]-1);return}
    if(e.key==="Enter"&&R.answered){e.preventDefault();next()}
  }else{
    if(e.code==="Space"||e.key==="Enter"){e.preventDefault();flip();return}
    const m=e.code.match(/^(?:Digit|Numpad)([1-3])$/);
    if(m&&R.flipped)rate(["bad","mid","ok"][+m[1]-1]);
  }
});
window.addEventListener("resize",()=>{if(R&&R.i<R.queue.length)renderSide()});
renderHome();
