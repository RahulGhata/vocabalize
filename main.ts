const $=(s:string)=>document.querySelector<HTMLElement>(s)!
const main=$('main'), modal=document.querySelector('dialog')!
const esc=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const ratings=['Again','Hard','Got it']
type Card={resolveUpdated?:boolean,id:string,word:string,definition:string,examples:string[],source:string,dialogue:string,sample:boolean,due:number,history:{time:number,rating:string}[]}
const seed:Card[]=[
['Fleeting','Lasting only a short time.','A fleeting smile crossed her face.','The train gave us a fleeting view of the sea.','Was that our stop?','Last Local'],
['Resolve','Firm determination.','His resolve grew with every mile.','','',''],
['Linger','To stay longer than expected.','We lingered by the station gate.','','','Last Local'],
['Hushed','Very quiet.','We spoke in hushed voices.','','','Moon Archive']
].map(([word,definition,a,b,dialogue,source],i)=>({word,definition,examples:[a,b].filter(Boolean),dialogue,source,...(i===1?{resolveUpdated:true}:{}),id:'sample'+i,sample:true,due:0,history:[]}))
function valid(list:any):list is Card[]{
 const str=(x:any)=>typeof x==='string', filled=(x:any)=>str(x)&&x.trim().length>0, date=(x:any)=>Number.isSafeInteger(x)&&x>=0&&x<=8640000000000000
 return Array.isArray(list)&&list.every(c=>c&&filled(c.id)&&filled(c.word)&&filled(c.definition)&&str(c.source)&&str(c.dialogue)&&typeof c.sample==='boolean'&&date(c.due)&&Array.isArray(c.examples)&&c.examples.length<=5&&c.examples.every(filled)&&Array.isArray(c.history)&&c.history.every((h:any)=>h&&date(h.time)&&ratings.includes(h.rating)))&&new Set(list.map(c=>c.id)).size===list.length
}
const key='vocabalize-v1'
let raw:string|null,cards:Card[],queue:Card[]=[]
try{raw=localStorage.getItem(key);cards=raw===null?seed:JSON.parse(raw);if(!valid(cards))throw Error()}catch(e){main.textContent='Cannot read your deck. Check browser storage and reload. Saved data was left untouched.';throw e}
function save(next:Card[]){
 try{if(localStorage.getItem(key)!==raw){alert('Deck changed elsewhere. Reload before saving.');return false}
 const value=JSON.stringify(next);localStorage.setItem(key,value);raw=value;cards=next;return true}catch{alert('Could not save. Check available browser storage.');return false}
}
// Only upgrade the original sample. Keep independently edited fields and all reviews.
function upgradeResolve(deck:Card[]):Card[]{
 return deck.map(c=>c.sample && c.id==='sample1' && c.word==='Resolve' && !c.resolveUpdated
   ? {...c,resolveUpdated:true,
      dialogue:c.dialogue==='I’ll walk the rest.'?'':c.dialogue,
      source:c.source==='Mile Zero'?'':c.source}
   : c)
}
const upgraded=upgradeResolve(cards)
if(upgraded.some((c,i)=>c!==cards[i]))save(upgraded)
function action(s:string,fn:()=>void){$(s).onclick=fn}
let redirectTimer:number|undefined
function stopRedirect(){
 window.clearInterval(redirectTimer)
 redirectTimer=undefined
}
function view(html:string){
 stopRedirect()
 $('#data').hidden=false
 modal.close();main.innerHTML=html;window.scrollTo(0,0);if($('#home'))action('#home',home)}
function popup(html:string){modal.innerHTML='<button id="close" aria-label="Close">×</button>'+html;modal.showModal();action('#close',()=>modal.close())}
const back='<button id=home aria-label="Home">‹ Home</button>'
const dateText=(c:Card)=>c.due<=Date.now()?'Due now':new Date(c.due).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
function home(){
 queue=[];visited=[];position=0
 const due=cards.filter(c=>c.due<=Date.now()).length
 const prompt=!cards.length?'Add your first word to start training.':due?'Your review queue is ready. Start training or add a fresh word.':'Inbox zero on your vocab queue. Drop a fresh word or run a quick training loop.'
 view(`<section class=ticket aria-label="Daily Review">
  <div class=panel><small>Daily Review</small><h1>${due} due</h1><p>${prompt}</p>
  <div class=actions><button id=new><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10h14M10 3v14"/></svg>Add Word</button>
  <button class=lime id=train ${cards.length?'':'disabled'}><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3L17 10L5 17Z"/></svg>Training</button>
  <button id=recent><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10a8 8 0 1 1 2 5M2 4v6h6"/></svg>Recent</button></div></div>
  <div class=sky><small class=badge>${!cards.length?'New deck':due?'Review · Ready':'All caught up'}</small></div></section>
 <div class=bar><h2>My words <span class=badge>${cards.length}</span></h2>
 <div class=search><svg aria-hidden=true width=20 height=20 viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=2><circle cx=10 cy=10 r=7 /><path d="M15 15l6 6"/></svg><input id=search type=search aria-label="Search words" placeholder="Search words"></div></div><div id=list></div>`)
 action('#new',()=>edit())
 action('#recent',()=>{const c=cards.find(c=>!c.sample);if(c)flash(c,true);else{view(back+'<article class=empty><h2>No personal cards yet.</h2><p><button class=lime id=first>Add Word</button></p></article>');action('#first',()=>edit())}})
 action('#train',()=>{queue=cards.filter(c=>c.due<=Date.now());if(!queue.length){if(!confirm('All caught up. Practice all words and update their schedules?'))return;queue=[...cards]}flash(queue[0])})
 const search=$('#search') as HTMLInputElement
 function draw(){
 const found=cards.filter(c=>[c.word,c.definition,c.source,c.dialogue,...c.examples].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
 $('#list').innerHTML=found.map(c=>`<button class=row><div><b>${esc(c.word)}</b> ${c.sample?'<small>Sample</small>':''}<div class=sub>${esc(c.definition)}</div></div><span>${dateText(c)} <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4l6 6-6 6"/></svg></span></button>`).join('')||(cards.length?'No matching words.':'Add your first word to start training.')
 document.querySelectorAll<HTMLElement>('.row').forEach((el,i)=>el.onclick=()=>flash(found[i],'saved',true))
 }
 search.oninput=draw;draw()
}
function edit(c?:Card){
 const hints:Record<string,string>={word:'e.g. Ephemeral',definition:'What does it mean in plain words?',dialogue:'“Was that our stop?”',source:'Book, show, or podcast'}
 const field=(label:string,name:string,value='',required=false,hint=hints[name])=>`<label>${label}<input placeholder="${esc(hint)}" name="${name}" value="${esc(value)}" ${required?'required pattern=".*\\S.*"':''}></label>`
 let count=Math.max(3,c?.examples.length||0)
 const example=(i:number)=>field('Example '+(i+1),'example',c?.examples[i],false,['Drop a sentence using this word','Another context or vibe','One more for muscle memory'][i]??'Add another example')
 view(back+`<div class=title><h1>${c?'Edit word':'Add Word'}</h1><span class=badge>${c?'Edit card':'New card'}</span></div><form>${field('Word','word',c?.word,true)}${field('Definition','definition',c?.definition,true)}
 <h2>Examples <small>Optional</small></h2><div id=examples>${Array.from({length:count},(_,i)=>example(i)).join('')}</div>
 <button type=button id=more ${count===5?'hidden':''}>＋ Add example</button>
 <details ${c?.source||c?.dialogue?'open':''}><summary>Dialogue & source <small>Optional</small></summary>${field('Dialogue','dialogue',c?.dialogue)}${field('Film or anime title','source',c?.source)}</details>
 <button class=lime>Save word</button> ${c?'<button type=button id=delete>Delete</button><p>'+dateText(c)+' · '+c.history.length+' reviews</p>':''}</form>`)
 action('#more',()=>{$('#examples').insertAdjacentHTML('beforeend',example(count++));$('#more').hidden=count===5})
 if(c)action('#delete',()=>{if(confirm('Delete “'+c.word+'” and its review history from this device?')&&save(cards.filter(x=>x!==c)))home()})
 $('form').onsubmit=e=>{e.preventDefault();const data=new FormData($('form') as HTMLFormElement),get=(k:string)=>String(data.get(k)).trim()
 const item={...(c?.resolveUpdated?{resolveUpdated:true}:{}),id:c?.id||crypto.randomUUID(),word:get('word'),definition:get('definition'),source:get('source'),dialogue:get('dialogue'),examples:data.getAll('example').map(x=>String(x).trim()).filter(Boolean),sample:c?.sample||false,due:c?.due||0,history:c?.history||[]}
 if(save([item,...cards.filter(x=>x!==c)]))home()}
}
let visited:{before:Card,after:Card}[]=[],position=0, moving=false
function move(direction:1|-1,finish:()=>void){
 if(moving)return
 const card=$('article')
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!card.animate){finish();return}
 moving=true
 card.inert=true
 const animation=card.animate([
  {transform:'translateX(0) rotate(0)',opacity:1},
  {transform:'translateX('+(direction*55)+'%) rotate('+(direction*6)+'deg)',opacity:.86,offset:.65},
  {transform:'translateX('+(direction*115)+'%) rotate('+(direction*11)+'deg)',opacity:0}
 ],{duration:280,easing:'ease-in',fill:'forwards'})
 const complete=()=>{
  moving=false
  if(card.isConnected)finish()
 }
 animation.finished.then(complete,complete)
}
function showPosition(){
 if(position<visited.length)flash(visited[position].before)
 else if(queue.length)flash(queue[0])
 else completeSession()
}
function completeSession(){
 const reviewed=new Set(visited.map(v=>v.before.id)).size
 view(`<article class="complete">
  <div class="result"><span class="badge">${reviewed} reviewed</span><small>Queue clear</small></div>
  <div class="celebrate">
   <svg aria-hidden="true" viewBox="0 0 80 80" width="80" height="80" fill="none">
    <circle cx="40" cy="40" r="39" stroke="currentColor" stroke-width="2"/>
    <circle cx="40" cy="40" r="18" fill="currentColor"/>
    <path d="M31 40l6 6 12-13" stroke="var(--tint)" stroke-width="4"/>
   </svg>
   <h2>Session complete</h2>
   <p aria-live="off">Redirecting to Home in 5 seconds</p>
   <div aria-hidden="true" class="track"><div class="countline"></div></div>
  </div>
  ${position?'<footer><button id=prev><span aria-hidden="true">←</span> Previous</button></footer>':''}
 </article>`)
 $('#data').hidden=true
 const message=$('.complete p')
 $('.complete h2').setAttribute('tabindex','-1')
 $('.complete h2').focus({preventScroll:true})
 if(position)action('#prev',()=>{stopRedirect();previous()})
 const deadline=Date.now()+5000
 redirectTimer=window.setInterval(()=>{
  const left=Math.ceil((deadline-Date.now())/1000)
  if(left<=0){home();return}
  message.textContent='Redirecting to Home in '+left+(left===1?' second':' seconds')
 },1000)
}
function previous(){
 if(position>0)move(-1,()=>{position--;showPosition()})
}
function flash(c:Card,preview:boolean|'saved'=false,open=false){
 const past=!preview&&position<visited.length
 const visit=past?visited[position]:undefined
 const locked=!!visit&&!cards.includes(visit.after)
 const prior=visit?.after.history.at(-1)
 const status=prior?`<p>Recorded rating · <b>${prior.rating}</b><br>${locked?'View only · A newer review exists.':'Choose another rating to change it.'}</p>`:''
 const label=preview==='saved'?(c.sample?'MY WORDS · SAMPLE':'MY WORDS'):preview?'RECENT · PREVIEW ONLY':past?'REVIEW HISTORY':queue.length+' LEFT'+(c.sample?' · SAMPLE':'')
 const answer=`<div class="answer">
  <section class="meaning">
   <h2>Definition</h2>
   <p>${esc(c.definition)}</p>
  </section>
  ${c.examples.length?`<section class="usage">
   <h2>Examples</h2>
   <ol>${c.examples.map(x=>'<li>'+esc(x)+'</li>').join('')}</ol>
  </section>`:''}
  ${c.dialogue||c.source?`<section class="context">
   <h2>Scene</h2>
   ${c.dialogue?'<blockquote>“'+esc(c.dialogue)+'”</blockquote>':''}
   ${c.source?'<p>'+esc(c.source)+'</p>':''}
  </section>`:''}
 </div>`
 const controls=`<div class="travel">
  ${!preview&&position>0?'<button id=prev>Previous</button>':''}
  <button class=lime id=reveal>Reveal · Space</button>
  ${past?'<button id=next>Next</button>':''}
 </div>`
 const rateButtons='<div class=rates>'+ratings.map((r,i)=>`<button id=r${i} ${prior?.rating===r?"disabled":""}>${r}<br><span>${['Soon','1 day','4 days'][i]}</span></button>`).join('')+'</div>'
 view(back+`<article><div class=face><small class=badge>${label}</small><h1>${esc(c.word)}</h1></div><div class=body>
 ${open?answer:controls}${preview==='saved'?'<button class=lime id=edit>Edit</button>':open&&preview?'<button id=done>Done</button>':''}
 ${open&&!preview?status+(locked?'':rateButtons):''}
 ${open&&past?'<button id=hide>Hide answer</button>':''}</div></article>`)
 if(open&&past)action('#hide',()=>flash(c))
 if(!open&&!preview&&position>0)action('#prev',previous)
 if(!open&&past)action('#next',()=>move(1,()=>{position++;showPosition()}))
 if(!open){
  $('article').onclick=e=>{
   if(!moving&&!(e.target as Element).closest('#prev,#next'))flash(c,preview,true)
  }
  $('#reveal').focus({preventScroll:true})
 }else if(preview==='saved')action('#edit',()=>edit(c))
 else if(preview)action('#done',home)
 else if(!locked)ratings.forEach((rating,i)=>action('#r'+i,()=>{
  if(moving||rating===prior?.rating)return
  if(visit?visited[position]!==visit||!cards.includes(visit.after):queue[0]!==c||position!==visited.length)return
  // Every revision starts from the same pre-review snapshot and original timestamp.
  const time=prior?.time??Date.now()
  const updated={...c,due:time+[60000,86400000,345600000][i],history:[...c.history,{time,rating}]}
  const current=visit?.after??c
  if(!save(cards.map(x=>x===current?updated:x)))return
  if(visit){
   // Only this event's pending Again copy can match by reference.
   queue=queue.filter(x=>x!==current)
   visit.after=updated
  }else{
   visited.push({before:c,after:updated})
   queue.shift()
  }
  if(!i)queue.splice(1,0,updated)
  position++
  move(1,showPosition)
 }))
}
document.onkeydown=e=>{if(moving||modal.open||!$('article')||e.repeat)return
 if(e.key==='Escape'&&!$('.complete'))home()
 if(['1','2','3'].includes(e.key))$('#r'+(+e.key-1))?.click()
 if(e.key===' '&&$('#reveal')&&!document.activeElement?.matches('button:not(#reveal)')){e.preventDefault();$('#reveal').click()}}
action('#data',()=>{
 popup(`<h2>On this device</h2><p>Only this browser stores your words and reviews. Phone and desktop sync comes later. Export before clearing browser data.</p><button id=export>Export JSON</button><label>Import JSON<input type=file accept=".json" id=file></label><p id=status role=status></p>`)
 action('#export',()=>{const a=document.createElement('a');a.download='Vocabalize.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,cards})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)})
 $('#file').onchange=async e=>{
 const file=(e.target as HTMLInputElement).files?.[0];if(!file)return
 try{const obj=JSON.parse(await file.text());if(obj.version!==1||!valid(obj.cards))throw Error()
 if(confirm('Replace all '+cards.length+' cards and their reviews with '+obj.cards.length+' imported cards? Unsaved form or session progress will be lost.')&&save(upgradeResolve(obj.cards)))home()
 }catch{$('#status').textContent='Invalid Vocabalize backup. Nothing changed.'}}
})
home()
