const {Chess}=ChessLib,$=id=>document.getElementById(id),DAY=864e5;
function el(tag,attrs={},...kids){const e=document.createElement(tag);for(const k in attrs){if(k.startsWith("on"))e[k]=attrs[k];else if(attrs[k]!==false&&attrs[k]!=null)e.setAttribute(k,attrs[k])}e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e}
const btn=(t,fn,alt)=>el("button",{class:"act"+(alt?" alt":""),onclick:fn},t),card=(...k)=>el("div",{class:"card"},...k),bar=p=>el("div",{class:"bar"},el("i",{style:`width:${p}%`}));

const NSV="http://www.w3.org/2000/svg",ICON={home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v16H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',play:'<circle cx="12" cy="6" r="3"/><path d="M9.5 21c0-5 1-8 2.5-9 1.5 1 2.5 4 2.5 9"/><path d="M6.5 21h11"/>',train:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',games:'<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',coach:'<path d="M4 5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1z"/>',flame:'<path d="M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.5 2 1.5 2.5 2 2.5.5-3-1-5 1-8.5z"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'};
function icon(n){const sv=document.createElementNS(NSV,"svg");for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":2.2,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))sv.setAttribute(k,v);sv.innerHTML=ICON[n];return sv}
function confetti(){if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;const box=el("div",{class:"confetti","aria-hidden":"true"}),c=["--acc","--sun","--coral","--mint","--sky"];for(let i=0;i<36;i++)box.append(el("i",{style:`left:${Math.random()*100}%;background:var(${c[i%5]});animation-delay:${Math.random()*.4}s;--dx:${Math.round((Math.random()-.5)*160)}px;--r:${Math.round(Math.random()*720)}deg`}));document.body.append(box);setTimeout(()=>box.remove(),2700)}

/* ---------- state ---------- */
const CFG=window.CHESSING_CONFIG||{},CLOUD=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&window.supabase),SB=CLOUD?supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):null;
let USER=null,AUTHING=CLOUD;   /* CLOUD: accounts on, progress lives in Supabase and never in localStorage */
const blank=()=>({outcome:{},seen:{},termsSeen:{},v:0,level:1,game:null,pending:null,history:[],plan:null,passed:{},stats:{},review:{},days:[],wins:0,losses:0,ts:0});
let S=blank();
if(!CLOUD)try{const v=localStorage.getItem("rungs2")||localStorage.getItem("rungs");if(v)Object.assign(S,JSON.parse(v))}catch{}
function addGame(game,result,level){const rec={id:Date.now(),me:game.me,level,result,moves:game.moves.slice(),date:new Date().toLocaleDateString("en-CA"),review:null};S.history.unshift(rec);S.history=S.history.slice(0,6);return rec}
function migrate(){if(S.v!=3){S.level=Math.min(10,Math.max(1,Math.ceil(S.level/10)));S.v=3}
 if(S.pending&&!S.pending.id){const p=S.pending,rec=addGame({me:p.me,moves:p.moves},"loss",p.level||S.level);S.pending={id:rec.id}}}
migrate();
let remote=null,writing=false,dirty=false,syncNote="Saved in this browser";
function save(){S.ts=Date.now();if(CLOUD){cloudSave();return}try{localStorage.setItem("rungs2",JSON.stringify(S))}catch{}push()}
/* ---------- accounts (Supabase) ---------- */
let Q=Promise.resolve(),saveTimer=null,lastErr="";
const dbq=fn=>(Q=Q.then(fn).then(r=>{if(r?.error){lastErr=r.error.message;syncNote="Could not save to your account: "+lastErr}else syncNote="Saved to your account";return r}).catch(e=>{lastErr=String(e?.message||e);syncNote="Could not save to your account"}));
function cloudSave(){if(!USER)return;clearTimeout(saveTimer);saveTimer=setTimeout(flush,800)}
function flush(){clearTimeout(saveTimer);saveTimer=null;if(!USER)return Q;const {seen,outcome,passed,...state}=S,id=USER.id;return dbq(()=>SB.from("profiles").update({state}).eq("id",id))}
function recordHistory(p,outcome){if(!CLOUD||!USER)return;const row={puzzle_id:p.id,lesson_id:p.li+1,outcome};dbq(()=>SB.from("user_puzzle_history").upsert(row,{onConflict:"user_id,puzzle_id"}))}
async function hydrate(){S=blank();
 let {data:prof,error}=await SB.from("profiles").select("display_name,state").eq("id",USER.id).maybeSingle();
 if(error)throw error;
 if(!prof){const r=await SB.from("profiles").insert({id:USER.id,display_name:USER.user_metadata?.display_name||USER.email.split("@")[0]}).select("display_name,state").single();if(r.error)throw r.error;prof=r.data}
 Object.assign(S,prof.state||{});S.name=prof.display_name;migrate();
 const h=await SB.from("user_puzzle_history").select("puzzle_id,outcome,seen_at").eq("user_id",USER.id).limit(5000);if(h.error)throw h.error;
 const lp=await SB.from("lesson_progress").select("lesson_id").eq("user_id",USER.id);if(lp.error)throw lp.error;S.passed={};lp.data.forEach(r=>S.passed[r.lesson_id-1]=1);
 h.data.forEach(r=>{S.seen[r.puzzle_id]=Date.parse(r.seen_at);if(r.outcome!="seen")S.outcome[r.puzzle_id]=r.outcome});syncNote="Saved to your account"}
async function setUser(u){if(USER&&USER.id!=u?.id)await flush();USER=u;AUTHING=true;S=blank();render0();
 try{if(u)await hydrate()}catch(e){USER=null;S=blank();AUTHING=false;view.replaceChildren(card(el("h3",{},"Could not load your account"),el("p",{},String(e.message||e)),el("p",{class:"mut"},"Check that supabase/schema.sql has been run in your project."),btn("Log out",()=>SB.auth.signOut(),true)));return}
 AUTHING=false;route()}
function render0(){if(CLOUD&&view)view.replaceChildren(el("p",{class:"mut"},"Loading…"))}
async function logout(){await flush();await SB.auth.signOut()}
async function bootAuth(){const {data}=await SB.auth.getSession();await setUser(data.session?.user||null);
 SB.auth.onAuthStateChange((ev,sess)=>{setTimeout(()=>{const id=sess?.user?.id||null;if(id!==(USER?.id||null))setUser(sess?.user||null)},0)})}
addEventListener("visibilitychange",()=>{if(CLOUD&&document.hidden&&saveTimer)flush()});
function loginView(){
 let mode="in";const msg=el("p",{class:"msg","aria-live":"polite"}),host=el("div",{class:"auth"});
 const draw=()=>{const email=el("input",{type:"email",autocomplete:"email",placeholder:"Email","aria-label":"Email",required:"true"}),pw=el("input",{type:"password",autocomplete:mode=="in"?"current-password":"new-password",placeholder:mode=="in"?"Password":"Password (8 or more characters)","aria-label":"Password",required:"true"}),nm=mode=="up"?el("input",{autocomplete:"nickname",placeholder:"Your name","aria-label":"Your name"}):null,go=el("button",{class:"act big",type:"submit"},mode=="in"?"Log in":"Create account");
  const submit=async()=>{msg.textContent="";msg.className="msg";const e=email.value.trim(),p=pw.value;if(!e||!p){msg.textContent="Enter your email and password.";msg.className="msg no";return}
   if(mode=="up"&&p.length<8){msg.textContent="Use a password of at least 8 characters.";msg.className="msg no";return}
   go.disabled=true;try{
    if(mode=="in"){const r=await SB.auth.signInWithPassword({email:e,password:p});if(r.error)throw r.error}
    else{const r=await SB.auth.signUp({email:e,password:p,options:{emailRedirectTo:location.origin+location.pathname,data:{display_name:(nm.value.trim()||e.split("@")[0]).slice(0,40)}}});if(r.error)throw r.error;if(!r.data.session){msg.textContent="Check your email and click the confirmation link, then log in.";msg.className="msg ok";mode="in";draw()}}
   }catch(x){msg.textContent=x.message||"Something went wrong. Try again.";msg.className="msg no"}go.disabled=false};
  host.replaceChildren(card(el("div",{class:"say"},pip("happy"),el("div",{},el("h2",{},mode=="in"?"Welcome back":"Join Chessing"),el("p",{class:"mut"},mode=="in"?"Log in to continue your lessons.":"Create an account so your progress follows you."))),
   el("form",{class:"authf",onsubmit:ev=>{ev.preventDefault();submit()}},nm,email,pw,go),msg,
   CFG.GOOGLE_LOGIN?btn("Continue with Google",()=>SB.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}}),true):null,
   el("p",{},mode=="in"?"New here? ":"Have an account? ",el("a",{href:"#",onclick:ev=>{ev.preventDefault();mode=mode=="in"?"up":"in";msg.textContent="";draw()}},mode=="in"?"Create an account":"Log in"))))};
 draw();view.append(host)}
async function push(){if(!remote)return;dirty=true;if(writing)return;writing=true;
 while(dirty){dirty=false;try{await remote.set({json:JSON.stringify(S)});syncNote="Saved to your account"}catch{syncNote="Saved in this browser (account sync failed)"}}writing=false}
async function connect(){if(CLOUD||!window.claude?.use)return;
 try{const [db,user]=await Promise.all([claude.use("db"),claude.use("user")]);if(!db||!user)return;
  const id=await user.id();if(!id)return;const ref=db.doc(`data/users/${id}/progress`);
  const snap=await ref.get();if(snap.exists){const r=JSON.parse(snap.data().json);if(r.ts>S.ts&&!busy){S=Object.assign(S,{v:0},r);migrate();remote=ref;try{localStorage.setItem("rungs2",JSON.stringify(S))}catch{}syncNote="Saved to your account";route();return}}
  remote=ref;if(S.ts)push()}catch{}}
function today(){const d=new Date().toLocaleDateString("en-CA");if(!S.days.includes(d)){S.days.push(d);S.days=S.days.slice(-60)}}
function streak(){let n=0,t=new Date();if(!S.days.includes(t.toLocaleDateString("en-CA")))t.setDate(t.getDate()-1);while(S.days.includes(t.toLocaleDateString("en-CA"))){n++;t.setDate(t.getDate()-1)}return n}
/* A lesson is open when the one before it is passed (and, so lesson comes before game, its level has been reached). */
const lessonLocked=i=>i>0&&!S.passed[i-1]||S.level<(i>>1)+1;
let lessonNotice="";
function completeLesson(i){if(!CLOUD)return;dbq(async()=>{const r=await SB.from("lesson_progress").upsert({lesson_id:i+1},{onConflict:"user_id,lesson_id",ignoreDuplicates:true});
  if(r.error){delete S.passed[i];lessonNotice=`Lesson ${i+1} could not be saved as complete (${r.error.message}). It stays locked until the server accepts it.`;save();if(location.hash.startsWith("#lesson"))location.hash="learn";else route()}return r})}
const lockedBtn=(t="Locked")=>el("button",{class:"act alt",disabled:"true"},icon("lock"),t);
const lessonsFor=n=>[2*n-2,2*n-1],nextLesson=()=>lessonsFor(S.level).find(i=>!S.passed[i]),band=()=>nextLesson()??2*S.level-1;
const stat=i=>S.stats[i]||(S.stats[i]={ok:0,bad:0,game:0});
const mastery=i=>{const s=S.stats[i];if(!s)return null;const t=s.ok+s.bad+s.game;return t?Math.round(100*s.ok/t):null};
const weak=()=>LESSONS.map((l,i)=>[i,mastery(i)]).filter(x=>x[1]!=null&&x[1]<80).sort((a,b)=>a[1]-b[1]).slice(0,3);
const due=()=>Object.keys(S.review).filter(k=>S.review[k].due<=Date.now()&&LESSONS[k.split(".")[0]]?.[4][k.split(".")[1]]);

/* ---------- board ---------- */
function Board(){
 const grid=el("div",{class:"board"}),node=el("div",{class:"bw"},grid);let o={},sel=null;
 const NS="http://www.w3.org/2000/svg",mk=(t,a)=>{const x=document.createElementNS(NS,t);for(const k in a)x.setAttribute(k,a[k]);return x};
 function arrows(){node.querySelector("svg")?.remove();if(!o.arrows?.length)return;
  const sv=mk("svg",{viewBox:"0 0 8 8","class":"arr","aria-hidden":"true"}),pt=q=>{const f="abcdefgh".indexOf(q[0]),r=+q[1];return o.side=="b"?[7-f+.5,r-1+.5]:[f+.5,8-r+.5]};
  o.arrows.forEach(a=>{const [x1,y1]=pt(a.from),[x2,y2]=pt(a.to),L=Math.hypot(x2-x1,y2-y1),ux=(x2-x1)/L,uy=(y2-y1)/L,hl=.45,hw=.3,bx=x2-ux*hl,by=y2-uy*hl;
   sv.append(mk("line",{x1,y1,x2:bx,y2:by,"class":a.c,"stroke-width":.17,"stroke-linecap":"round"}),
    mk("polygon",{points:`${x2},${y2} ${bx-uy*hw},${by+ux*hw} ${bx+uy*hw},${by-ux*hw}`,"class":a.c+" h"}))});
  node.append(sv)}
 function draw(){grid.innerHTML="";const g=o.game;
  for(let i=0;i<64;i++){let r=i>>3,f=i%8;if(o.side=="b"){r=7-r;f=7-f}
   const sq="abcdefgh"[f]+(8-r),p=g.get(sq),moves=sel?g.moves({square:sel,verbose:true}):[];
   let c="sq"+((r+f)%2?" d":"")+(o.last?.includes(sq)?" last":"")+(sel==sq?" s":"")+(moves.some(m=>m.to==sq)?" dot":"")+(o.picked?.has(sq)?" pick":"")+(o.hint?.includes(sq)?" hint":"");
   const e=el("button",{class:c,"data-sq":sq,"aria-label":sq+(p?" "+(p.color=="w"?"white ":"black ")+{p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"}[p.type]:""),onclick:()=>tap(sq)});
   if(p)e.append(el("span",{class:p.color},{p:"♟",n:"♞",b:"♝",r:"♜",q:"♛",k:"♚"}[p.type]+"︎"));
   if(i%8==0||i>55)e.append(el("em",{},(i%8==0&&i>55?"abcdefgh"[f]+(8-r):i%8==0?8-r:"abcdefgh"[f])));
   grid.append(e)}arrows()}
 function tap(sq){if(o.pick)return o.pick(sq);if(!o.move)return;const g=o.game;
  if(sel){const m=g.moves({square:sel,verbose:true}).filter(x=>x.to==sq);
   if(m.length){const from=sel;sel=null;draw();if(m[0].promotion)return promote(from,sq);return o.move({from,to:sq})}}
  const p=g.get(sq);sel=p&&p.color==g.turn()?sq:null;draw()}
 function promote(from,to){const box=el("div",{},"Promote to: ",[["q","Queen"],["r","Rook"],["b","Bishop"],["n","Knight"]].map(([c,n])=>btn(n,()=>{box.remove();o.move({from,to,promotion:c})})));node.after(box)}
 return {node,set(x){o=x;sel=null;draw()},draw}
}

/* ---------- engine ---------- */
let sf,queue=Promise.resolve(),busy=false;
function startEngine(){sf?.terminate();sf=new Worker("stockfish-19-lite-single.js");sf.postMessage("uci");queue=Promise.resolve()}
function ask(fen,{elo,time,depth=14,multipv=1}={}){
 const run=()=>new Promise((res,rej)=>{let score=0;const lines=[];let pvList=[];const t=setTimeout(()=>rej(Error("timeout")),45000);
  sf.onerror=()=>{clearTimeout(t);rej(Error("engine"))};
  sf.onmessage=e=>{const s=String(e.data),m=s.match(/score (cp|mate) (-?\d+)/);const sc=m?(m[1]=="cp"?+m[2]:(+m[2]>0?10000-m[2]:-10000-m[2])):0,mp=s.match(/multipv (\d+)/),pv=s.match(/ pv (\S+)/);if(m&&(!mp||mp[1]==1)){score=sc;const pm=s.match(/ pv (.+)$/);if(pm)pvList=pm[1].trim().split(" ")}if(m&&mp&&pv)lines[mp[1]-1]={mv:pv[1],score:sc};if(s.startsWith("bestmove")){clearTimeout(t);res({best:s.split(" ")[1],score,pv:pvList,lines:lines.filter(Boolean)})}};
  sf.postMessage("setoption name Skill Level value 20");sf.postMessage("setoption name MultiPV value "+multipv);sf.postMessage("setoption name UCI_LimitStrength value "+(elo?"true":"false"));if(elo)sf.postMessage("setoption name UCI_Elo value "+elo);sf.postMessage("position fen "+fen);sf.postMessage(time?"go movetime "+time:"go depth "+depth)});
 const p=queue.then(run);queue=p.catch(()=>{});return p}
const uci=u=>({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});
/* Level n is rated 1000+100n (1100 to 2000). Levels 3-10 use Stockfish's Elo limiter (its lowest setting is 1320). Levels 1-2 pick a random move from those losing at most `loss` centipawns; those windows were tuned by playing them against the 1320 setting. Ratings are approximate and on Stockfish's scale, not Lichess's. */
const rating=n=>1000+100*n;
const LEVELS=[[300,0,0],[270,0,0],[0,1320,500],[0,1400,800],[0,1500,1000],[0,1600,1200],[0,1700,1500],[0,1800,2000],[0,1900,2500],[0,2000,3000]];
const strength=n=>{const [loss,elo,time]=LEVELS[n-1];return loss?{loss,depth:9,multipv:8}:{elo,time}};

/* ---------- AI tutor ---------- */
let sample=null;const chat=[];
async function initAI(){try{sample=window.claude?.use?await claude.use("sample"):null}catch{}if(sample&&!busy&&location.hash=="#coach")route()}
function profile(){return `Student level ${S.level}/10 (opponent about ${rating(S.level)}). Current lesson: ${LESSONS[band()][0]}. Lessons passed: ${Object.keys(S.passed).length}/20. Weak topics: ${weak().map(w=>LESSONS[w[0]][0]).join(", ")||"none recorded"}. Wins ${S.wins}, losses ${S.losses}.`}
const RULES="You are a patient chess coach. Use short, plain sentences, under 120 words. Only claim moves you can justify from the position given. If unsure, say so.";
async function tutor(prompt,out,b){if(b)b.disabled=true;out.textContent="Coach is thinking…";
 try{const r=await sample(`${RULES}\n${profile()}\n\n${prompt}`,{onText:({text})=>out.textContent=text,cache:false});out.textContent=r.text;return r.text}
 catch(e){out.textContent=e.code=="rate_limited"?"The coach is busy. Try again shortly.":"The AI coach isn't available right now. Use the hint and explanation instead.";return null}
 finally{if(b)b.disabled=false}}
function askBox(context){if(!sample)return null;const out=el("p",{class:"msg","aria-live":"polite"});const b=btn("Ask the AI coach to explain",()=>tutor(context(),out,b),true);return el("div",{},b,out)}

/* ---------- puzzle history: every puzzle id the student has been shown (local store; mirrors the user_puzzle_history table in supabase/schema.sql) ---------- */
function markSeen(p){const first=!S.seen[p.id];S.seen[p.id]=Date.now();save();if(first)recordHistory(p,"seen")}
const seenSet=()=>S.seen;

/* ---------- question runner (lessons and review) ---------- */
function question(p,host,onSolved){
 markSeen(p);const li=p.li,qi=p.qi,q=p.q,g=new Chess(q.f),board=Board(),fb=el("p",{"aria-live":"polite"}),extra=el("div"),next=el("div");
 let missed=false,solved=false,picked=new Set(),hint=[];
 const wanted=()=>{const mv=g.moves({verbose:true});if(q.a=="#")return mv.filter(m=>m.san.endsWith("#"));if(q.t=="m")return mv.filter(m=>q.a.includes(m.san));return[]};
 const squares=()=>{if(q.a=="+")return[...new Set(g.moves({verbose:true}).filter(m=>/[+#]/.test(m.san)).map(m=>m.to))];if(typeof q.a=="string")return g.moves({square:q.a.slice(1),verbose:true}).map(m=>m.to);return q.a};
 const say=(t,c)=>{fb.textContent=t;fb.className=c||""};
 function miss(){if(!missed){missed=true;stat(li).bad++;S.review[li+"."+qi]={box:0,due:Date.now()};S.seen[p.id]=S.seen[p.id]||Date.now();recordHistory(p,"missed");save()}}
 function done(revealed){solved=true;today();if(!revealed&&!missed)stat(li).ok++;if(!revealed){S.outcome[p.id]="passed";recordHistory(p,"passed")}save();
  say((revealed?"Answer shown. ":"Correct. ")+q.why,revealed?"no":"ok");tools.hidden=true;opts.querySelectorAll("button").forEach(b=>b.disabled=true);
  next.append(btn("Continue",()=>onSolved(!revealed,missed)));
  const a=askBox(()=>`Position (FEN): ${q.f}\nQuestion: ${q.p}\nVerified explanation: ${q.why}\nExplain the idea for this student and how to spot it in a real game.`);if(a)extra.append(a)}
 const opts=el("div");
 const show=(game,last)=>board.set({game,side:g.turn(),last,hint,picked,pick:q.t=="s"&&!solved?sq=>{picked.has(sq)?picked.delete(sq):picked.add(sq);board.draw()}:null,move:q.t=="m"&&!solved?play:null});
 function play(mv){const t=new Chess(q.f),m=t.move(mv);if(wanted().some(x=>x.san==m.san)){done();show(t,[m.from,m.to])}else{miss();showBtn.hidden=false;say(`${m.san} isn't it. Try again, or use Show answer.`,"no");show(g)}}
 if(q.t=="c")q.o.forEach((o,i)=>opts.append(el("button",{class:"act alt opt",onclick:()=>{if(solved)return;const ok=i==q.a,bs=[...opts.children];
  bs.forEach((b,k)=>{b.disabled=true;if(k==q.a)b.classList.add("right");else if(k==i)b.classList.add("wrong")});
  if(ok)done();else{miss();solved=true;today();save();say(`Not quite. The answer is "${q.o[q.a]}". ${q.why}`,"no");tools.hidden=true;next.append(btn("Continue",()=>onSolved(false,true)))}}},o)));
 if(q.t=="s")opts.append(btn("Check my squares",()=>{const w=squares();const right=[...picked].filter(x=>w.includes(x)).length;if(right==w.length&&picked.size==w.length){done();show(g)}else{miss();showBtn.hidden=false;say(`${right} of ${w.length} found, ${picked.size-right} wrong. Try again, or use Show answer.`,"no")}}));
 const showBtn=btn("Show answer",()=>{miss();if(q.t=="m"){const t=new Chess(q.f),m=t.move(wanted()[0].san);done(true);fb.textContent=`Answer: ${m.san}. ${q.why}`;show(t,[m.from,m.to])}else if(q.t=="s"){picked=new Set(squares());done(true);show(g)}},true);showBtn.hidden=true;
 const tools=el("div",{},btn("Hint",()=>{say(q.hint||"Look for checks, captures and threats.");if(q.t=="m"){hint=[wanted()[0].from];show(g)}},true),q.t=="c"?null:showBtn);
 const turn=q.t=="c"?"":`${g.turn()=="w"?"White":"Black"} to move`;
 host.append(el("div",{class:"cols"},el("div",{},board.node),el("div",{},card(el("small",{},(turn||"Think it through")+` · puzzle rating ${p.rating}`),el("h3",{},q.p),q.t=="s"?el("small",{},"Tap squares to select them, then check."):q.t=="m"?el("small",{},"Tap a piece, then its destination."):null,opts,fb,tools,next,extra))));
 show(g);
}

/* ---------- term intro cards: shown before a puzzle set, one per term, with a mini example ---------- */
function termCards(ids,host,done,before){
 ids=ids.filter(Boolean);let k=0;
 const next=()=>{if(k>=ids.length){done();return}const t=Puzzles.termData(ids[k]),b=Board(),note=el("p",{"aria-live":"polite"}),g0=()=>new Chess(t.fen),side=g0().turn();
  b.set({game:g0(),side});if(before)before();
  const ex=btn("Show the example",()=>{const g=g0(),m=g.move(t.san);b.set({game:g,side,last:[m.from,m.to]});note.textContent=`${m.san}: ${t.cap}`;ex.disabled=true},true);
  host.replaceChildren(el("div",{class:"cols"},el("div",{},b.node),el("div",{},card(el("small",{},`New term ${k+1} of ${ids.length}`),el("h3",{},t.name),el("p",{},t.def),ex,btn("Reset",()=>{b.set({game:g0(),side});note.textContent="";ex.disabled=false},true),note,el("div",{},btn("Got it",()=>{S.termsSeen=S.termsSeen||{};S.termsSeen[t.id]=1;save();k++;next()}))))))};
 next()}

/* ---------- views ---------- */
const view=$("view"),put=(...k)=>view.append(...k.flat(9).filter(x=>x!=null&&x!==false));
function home(){
 const i=band(),open=nextLesson()!=null,d=due().length,steps=[];
 if(S.pending)steps.push(["Your last game is waiting for analysis","play","Analyse it"]);
 if(S.game)steps.push(["You have a game in progress","play","Resume game"]);
 if(!S.pending&&S.history[0]&&!S.history[0].seen)steps.push([`Review your last game (${RES[S.history[0].result].toLowerCase()})`,"review-"+S.history[0].id,"Review"]);
 if(d)steps.push([`${d} question${d>1?"s":""} due for review`,"train","Review now"]);
 if(S.plan?.drills.some(x=>!x.done))steps.push(["Fix the mistakes from your last loss","train","Open drills"]);
 if(open)steps.unshift([`Lesson first: ${LESSONS[i][0]}`,"lesson-"+(i+1),"Start lesson"]);else if(!S.game)steps.push([`Beat the level ${S.level} computer`,"play","Play"]);
 const kind=r=>r.startsWith("lesson")?["t-acc","book"]:r=="play"?["t-coral","play"]:r=="train"?["t-mint","train"]:["t-sky","games"],first=steps[0]||["Play a game","play","Play"],rest=steps.slice(1);
 put(el("div",{class:"hero"},pip("happy"),el("div",{},el("h2",{},`Ready for level ${S.level}?`),el("p",{},first[0]),el("small",{style:"color:inherit;opacity:.85"},`Opponent rated about ${rating(S.level)}`),el("div",{},el("button",{class:"act sun big",onclick:()=>location.hash=first[1]},first[2])))),
  el("h3",{},"Your ten levels"),el("ol",{class:"ladder"},[...Array(10).keys()].map(k=>{const L=k+1,st=L<S.level?"done":L==S.level?"cur":"";return el("li",{class:"rung "+st,"aria-label":`Level ${L}, about ${rating(L)}${st=="done"?", beaten":st?", your level":""}`},el("b",{},st=="done"?"✓":L),el("small",{},rating(L)))})),
  el("p",{class:"mut"},`${S.wins} won · ${S.losses} lost`),
  rest.length?el("h3",{style:"margin-top:22px"},"Up next"):null,rest.length?el("div",{class:"grid"},rest.map(x=>{const [t,ic]=kind(x[1]);return el("div",{class:"card tile step "+t},el("span",{class:"ic"},icon(ic)),el("p",{},x[0]),btn(x[2],()=>location.hash=x[1],true))})):null,
  el("h3",{style:"margin-top:22px"},"Needs work"),weak().length?el("div",{class:"grid"},weak().map(([j,p])=>card(el("h3",{},LESSONS[j][0]),bar(p),el("small",{},`${p}% mastery`),el("div",{},lessonLocked(j)?lockedBtn():btn("Practise",()=>location.hash="lesson-"+(j+1),true))))):el("p",{class:"mut"},"Your weak topics appear here after you answer questions or lose a game."),
  el("p",{},el("small",{},syncNote)));
}
function learn(){
 const T5=["t-acc","t-coral","t-mint","t-sun","t-sky"];
 put(lessonNotice?card(el("p",{class:"msg no"},lessonNotice)):null,el("h2",{},"Lessons"),el("p",{class:"mut"},"Lessons unlock one at a time. Pass a lesson by solving all four of its questions without showing the answer."),
  [...Array(10).keys()].map(k=>{const L=k+1,cls=T5[k%5];return el("section",{class:"lvl "+cls},el("div",{class:"lvh"},el("span",{class:"badge"},L),el("h3",{},`Level ${L}`),el("small",{},`opponent about ${rating(L)}`),L==S.level?el("span",{class:"chip c-acc"},"Your level"):null),
   el("div",{class:"grid"},[2*k,2*k+1].map(i=>{const lk=lessonLocked(i);return el("button",{class:"card les tile "+cls+(S.passed[i]?" done":"")+(i==nextLesson()?" cur":"")+(lk?" locked":""),disabled:lk?"true":null,"aria-disabled":lk?"true":null,onclick:()=>{if(!lk)location.hash="lesson-"+(i+1)}},el("small",{},`Lesson ${i+1}`),el("h3",{},LESSONS[i][0]),el("div",{},LESSONS[i][1]),el("span",{class:"chip st"},lk?[icon("lock"),i>0&&!S.passed[i-1]?`Locked: pass lesson ${i} first`:"Locked: beat the previous level"]:S.passed[i]?"✓ Passed":i==nextLesson()?"Up next":mastery(i)!=null?`${mastery(i)}% mastery`:"Not started"))})))}))}
function lesson(i){
 if(lessonLocked(i)){const need=i>0&&!S.passed[i-1]?i-1:null;view.append(card(el("div",{class:"say"},pip("think"),el("div",{},el("h2",{},`Lesson ${i+1} is locked`),el("p",{},need!=null?`Pass lesson ${need+1}, ${LESSONS[need][0]}, first.`:`Beat the level ${(i>>1)} game first.`),btn(nextLesson()!=null?`Go to lesson ${nextLesson()+1}`:"Play the level game",()=>location.hash=nextLesson()!=null?"lesson-"+(nextLesson()+1):"play")))));return}
 const l=LESSONS[i],n=Puzzles.SET_SIZE;let todo=[],solved=0,used=new Set();
 const head=el("div"),body=el("div");view.append(head,body);
 function header(){head.replaceChildren(el("a",{href:"#learn"},"← All lessons"),el("h2",{},`${i+1}. ${l[0]}`),el("div",{class:"dots"},[...Array(n).keys()].map(k=>el("b",{class:k<solved?"y":k==solved?"c":""}))))}
 function intro(){header();const b=Board(),[fen,san,cap]=l[3],note=el("p",{"aria-live":"polite"});const reset=()=>b.set({game:new Chess(fen)});reset();
  body.replaceChildren(el("div",{class:"cols"},el("div",{},b.node),el("div",{},card(el("h3",{},l[1]),el("ul",{},l[2].map(t=>el("li",{},t))),btn("Show the example",()=>{const g=new Chess(fen),m=g.move(san);b.set({game:g,last:[m.from,m.to]});note.textContent=`${m.san}: ${cap}`},true),btn("Reset",()=>{reset();note.textContent=""},true),note,btn(`Start ${n} questions`,()=>{todo=Puzzles.pickSet(i,S.seen,n);todo.forEach(x=>used.add(x.id));termCards(Puzzles.termsFor(i),body,run,header)})))))}
 function run(){header();body.replaceChildren();
  if(solved>=n){if(!S.passed[i]){S.passed[i]=1;save();completeLesson(i)}const nx=nextLesson(),mine=lessonsFor(S.level).includes(i);
   body.append(card(el("div",{class:"say"},pip("happy"),el("div",{},el("h2",{},"Lesson passed!"),el("p",{},nx!=null?`Next for level ${S.level}: ${LESSONS[nx][0]}.`:mine?`Now the game: beat level ${S.level}.`:"Good revision."),nx!=null?btn("Next lesson",()=>location.hash="lesson-"+(nx+1)):btn(`Play level ${S.level}`,()=>location.hash="play")))));confetti();return}
  question(todo[0],body,ok=>{todo.shift();if(ok)solved++;else{const f=Puzzles.fresh(i,S.seen,used)||Puzzles.fresh(i,S.seen,new Set());if(f){used.add(f.id);todo.push(f)}}run()})}
 intro();
}
function train(){
 const d=due();view.append(el("h2",{},"Training"));const body=el("div");view.append(body);
 function menu(){body.replaceChildren();const list=due();
  body.append(card(el("h3",{},"Spaced review"),el("p",{},list.length?`${list.length} due now. Missed questions return after 1, 3 and 7 days.`:`Nothing due. ${Object.keys(S.review).length} scheduled for later.`),list.length?btn("Start review",()=>review(list)):null));
  const P=S.plan;body.append(el("h3",{style:"margin-top:16px"},"From your games"));
  if(!P){body.append(el("p",{class:"mut"},"After a loss, Stockfish turns your mistakes into drills here."));return}
  body.append(el("div",{class:"grid"},P.items.map(x=>card(el("h3",{},T[x.k][1]),el("p",{},`${x.n} time${x.n>1?"s":""} at level ${P.level}`),lessonLocked(T[x.k][0])?lockedBtn("Locked: unlocks as you progress"):btn("Revise "+LESSONS[T[x.k][0]][0],()=>location.hash="lesson-"+(T[x.k][0]+1),true))),P.drills.map((x,n)=>card(el("h3",{},`Move ${x.move}${x.done?" ✓":""}`),el("p",{},`You played ${x.played}.`),btn("Solve",()=>drill(n))))));
 }
 function review(list){body.replaceChildren();if(!list.length)return menu();const key=list[0],[li,qi]=key.split(".").map(Number),p=Puzzles.forReview(li,qi,S.seen);
  body.append(el("p",{class:"mut"},`${list.length} left · ${LESSONS[li][0]}`));
  question(p,body,(ok,missed)=>{const r=S.review[key];if(r){if(ok&&!missed){r.box++;if(r.box>3)delete S.review[key];else r.due=Date.now()+[1,3,7][r.box-1]*DAY}else r.due=Date.now()+(ok?DAY:0)}save();review(ok?list.slice(1):[...list.slice(1),key])})}
 function drill(n){const x=S.plan.drills[n],b=Board(),fb=el("p",{"aria-live":"polite"}),side=new Chess(x.fen).turn(),extra=el("div");const bm=new Chess(x.fen).move(uci(x.best));
  const show=(g,o={})=>b.set({game:g,side,...o});
  const finish=(g,m,t)=>{x.done=true;today();save();fb.textContent=t;fb.className="ok";show(g,{last:[m.from,m.to]});const a=askBox(()=>`Position (FEN): ${x.fen}\nThe student played ${x.played}. Stockfish prefers ${bm.san}. Explain why.`);if(a)extra.replaceChildren(a)};
  const play=mv=>{const g=new Chess(x.fen),m=g.move(mv);if(m.san==bm.san)finish(g,m,`Correct. ${m.san} is the engine's choice.`);else{fb.textContent=`${m.san} isn't the best move. Try again.`;fb.className="no";show(new Chess(x.fen),{move:play})}};
  body.replaceChildren(el("div",{class:"cols"},el("div",{},b.node),el("div",{},card(el("h3",{},`Find a better move than ${x.played}`),el("small",{},`${side=="w"?"White":"Black"} to move`),fb,btn("Hint",()=>show(new Chess(x.fen),{move:play,hint:[bm.from]}),true),btn("Show answer",()=>{const g=new Chess(x.fen),m=g.move(bm.san);finish(g,m,`Best was ${m.san}.`)},true),btn("Back",menu,true),extra))));
  show(new Chess(x.fen),{move:play})}
 menu();
}
const T={mate:[1,"Allowed a forced mate"],missmate:[5,"Missed a forced mate"],hang:[3,"Left material to be captured"],open:[4,"Opening mistake"],end:[11,"Endgame mistake"],tac:[10,"Missed a tactic or threat"]};

/* ---------- game review: engine facts turned into plain explanations ---------- */
const VAL={p:1,n:3,b:3,r:5,q:9},NAME={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"},cl=v=>Math.max(-1000,Math.min(1000,v));
function line(fen,ucis,max=6){const c=new Chess(),out=[];c.load(fen);for(const u of (ucis||[]).slice(0,max)){try{out.push(c.move(uci(u)).san)}catch{break}}return out}
function fmtLine(fen,sans){const f=fen.split(" ");let num=+f[5],w=f[1]=="w",o="";sans.forEach((x,i)=>{o+=(o?" ":"")+(w?num+".":i==0?num+"...":"")+x;if(!w)num++;w=!w});return o}
function matDelta(fen,ucis,side,max){const c=new Chess();c.load(fen);let d=0,last=null;for(let i=0;i<(ucis||[]).length;i++){if(i>=max&&!(last&&last.captured&&i<max+2))break;let m;try{m=c.move(uci(ucis[i]))}catch{break}last=m;const v=(m.captured?VAL[m.captured]:0)+(m.promotion?VAL[m.promotion]-1:0);d+=m.color==side?v:-v}return d}
function lossDiff(fen,pu,after,before,side){const c=new Chess();c.load(fen);const pm=c.move(uci(pu));return Math.round(matDelta(fen,before.pv,side,5)-((pm.captured?VAL[pm.captured]:0)+matDelta(c.fen(),after.pv,side,4)))}
function whyBest(fen,best,pv,sc,side,ctx){const p=pv&&pv.length?pv:[best],sans=line(fen,p,6),first=sans[0]||"",d=matDelta(fen,p,side,4);let t;
 if(sc>9000)t=`It forces checkmate in ${Math.max(1,10000-sc)}.`;
 else if(first.endsWith("#"))t="It is checkmate.";
 else if(d>=2)t=`It wins about ${d} points of material.`;
 else if(ctx&&ctx.mate)t="It avoids the forced checkmate and keeps the game going.";
 else if(ctx&&ctx.diff>=2)t=`It avoids losing about ${ctx.diff} points of material.`;
 else if(first.startsWith("O-O"))t="It castles, which makes your king safer and brings the rook into play.";
 else if(first.endsWith("+"))t="It gives check and keeps the initiative.";
 else if(first.includes("x"))t="It captures and keeps the position in your favour.";
 else t=sc>150?"It keeps your advantage.":sc<-150?"It is your best way to defend.":"It improves your position the most.";
 return t}
function whyBad(fen,pu,san,after,before,side,drop,n){const c=new Chess();c.load(fen);const pm=c.move(uci(pu)),f2=c.fen(),pv=after.pv||[],sans=line(f2,pv,5),reply=sans[0]||"",
  pnet=(pm.captured?VAL[pm.captured]:0)+matDelta(f2,pv,side,4),bnet=matDelta(fen,before.pv,side,5),diff=Math.round(bnet-pnet);let t,rm=null;
 try{const t2=new Chess();t2.load(f2);rm=t2.move(uci(pv[0]))}catch{}
 if(after.score>9000)t=`It walks into a forced checkmate. ${reply} starts it.`;
 else if(before.score>9000)t=`You had a forced checkmate and missed it. After ${san} the win is gone.`;
 else if(diff>=2&&rm&&rm.captured)t=`After ${san}, ${reply} wins your ${NAME[rm.captured]}. Compared with the best move, you lose about ${diff} points of material.`;
 else if(diff>=2)t=`It loses about ${diff} points of material over the next few moves. ${reply} is the reply to watch.`;
 else{t=`It gives away about ${(drop/100).toFixed(1)} pawns of advantage. The opponent's best reply is ${reply||"strong"}.`;if(pm.piece=="q"&&n<16)t+=" Bringing the queen out early lets the opponent develop with tempo."}
 return t}
async function analyseGame(rec,say){
 const c=new Chess(),entries=[],found=[];
 for(let n=0;n<rec.moves.length;n++){const fen=c.fen(),turn=c.turn(),m=c.move(rec.moves[n]);if(turn!=rec.me)continue;
  const pu=m.from+m.to+(m.promotion||"");
  if(c.isCheckmate()){entries.push({n,san:m.san,uci:pu,best:pu,bestSan:m.san,drop:0,cls:"best",a:"It is checkmate."});continue}
  say(`Stockfish is analysing move ${Math.floor(n/2)+1}…`);
  const before=await ask(fen),bu=before.best,bs=bu===pu?m.san:new Chess(fen).move(uci(bu)).san,pvb=before.pv&&before.pv.length?before.pv:[bu],
   a=whyBest(fen,bu,pvb,before.score,turn),ln=fmtLine(fen,line(fen,pvb,6));
  if(pu===bu){entries.push({n,san:m.san,uci:pu,best:bu,bestSan:bs,drop:0,cls:"best",a,line:ln});continue}
  let after={score:0,best:"",pv:[]};if(!c.isGameOver())after=await ask(c.fen());
  const drop=Math.max(0,cl(before.score)-cl(-after.score)),cls=drop<50?"good":drop<150?"inaccuracy":drop<300?"mistake":"blunder",e={n,san:m.san,uci:pu,best:bu,bestSan:bs,drop,cls,a,line:ln};
  e.a=whyBest(fen,bu,pvb,before.score,turn,{mate:after.score>9000&&before.score<=9000,diff:lossDiff(fen,pu,after,before,turn)});
  if(cls!="good")e.b=whyBad(fen,pu,m.san,after,before,turn,drop,n);
  if(drop>=150){let k="tac";const rep=c.moves({verbose:true}).find(x=>x.from+x.to+(x.promotion||"")==after.best);
   if(after.score>9000)k="mate";else if(before.score>9000)k="missmate";else if(rep?.captured)k="hang";else if(n<20)k="open";else if(fen.split(" ")[0].replace(/[^qrbn]/gi,"").length<=4)k="end";
   e.k=k;found.push({k,drop,fen,best:bu,played:m.san,move:Math.floor(n/2)+1})}
  entries.push(e)}
 return {entries,found}}
function play(){
 const i=band();
 if(!S.game&&!S.pending&&nextLesson()!=null){view.append(card(el("h2",{},`Level ${S.level} is locked`),el("p",{},`Lesson first, then the game. Next: ${LESSONS[i][0]}.`),btn("Go to lesson",()=>location.hash="lesson-"+(i+1))));return}
 const b=Board(),status=el("p",{"aria-live":"polite"}),ctl=el("div"),side=el("div"),moves=el("p",{class:"mut"});
 view.append(el("div",{class:"cols"},el("div",{},b.node,status,ctl),el("div",{},card(el("h2",{},`Level ${S.level} · about ${rating(S.level)}`),el("p",{},"Win to move up. No takebacks, and draws keep your level."),moves),side)));
 const alive=()=>b.node.isConnected;
 let g=new Chess(),last;(S.game?.moves||[]).forEach(s=>{const m=g.move(s);last=[m.from,m.to]});
 const me=()=>S.game?S.game.me:S.level%2?"w":"b";
 const show=()=>{b.set({game:g,side:me(),last,move:S.game&&g.turn()==me()&&!busy?human:null});moves.textContent=g.history().length?"":"";moves.textContent=(S.game?.moves||[]).map((s,k)=>(k%2?"":`${k/2+1}. `)+s).join(" ")};
 function human(mv){const m=g.move(mv);last=[m.from,m.to];S.game.moves.push(m.san);save();step()}
 function controls(){ctl.replaceChildren();if(S.game){const r=btn("Resign",()=>{if(r.dataset.s)end("loss");else{r.dataset.s=1;r.textContent="Confirm resign"}},true);ctl.append(r)}else ctl.append(btn("Start game",()=>{S.game={me:me(),moves:[]};g=new Chess();last=null;today();save();controls();step()}))}
 async function step(){if(!S.game||!alive())return;
  if(g.isGameOver())return end(g.isCheckmate()?(g.turn()==me()?"loss":"win"):"draw");
  if(g.turn()==me()){status.textContent=g.inCheck()?"You are in check.":"Your move.";show();return}
  if(busy)return;busy=true;status.textContent="AI is thinking…";show();const game=S.game,k=strength(S.level);
  try{let mv;if(k.loss){const r=await ask(g.fen(),k),top=r.lines[0].score,ok=r.lines.filter(l=>l.score>=top-k.loss);mv=uci(ok[Math.random()*ok.length|0].mv);await new Promise(r=>setTimeout(r,350))}else mv=uci((await ask(g.fen(),k)).best);
   busy=false;if(S.game!==game)return;if(!alive()){route();return}
   const m=g.move(mv);last=[m.from,m.to];game.moves.push(m.san);save();step()}catch{busy=false;fail()}}
 function fail(){status.textContent="The chess engine stopped responding. Your game is saved.";ctl.replaceChildren(btn("Retry",()=>{startEngine();route()}))}
 function end(r){const game=S.game;if(!game)return;S.game=null;const rec=addGame(game,r,S.level);
  if(r=="loss"){S.losses++;S.pending={id:rec.id};save();ctl.replaceChildren();b.set({game:g,side:game.me,last});analyse();return}
  const old=S.level;if(r=="win"){S.wins++;S.level=Math.min(10,old+1)}save();b.set({game:g,side:game.me,last});
  if(r=="win")confetti();
  status.textContent=r=="draw"?"Draw. You stay on this level.":old==10?"You beat level 10, the top level.":`You won. Level ${S.level} reached. Its lessons come next.`;
  ctl.replaceChildren(btn("Continue",()=>{const n=nextLesson();if(n!=null)location.hash="lesson-"+(n+1);else route()}),btn("Review this game",()=>location.hash="review-"+rec.id,true))}
 async function analyse(){
  if(busy){status.textContent="Analysis is already running…";return}
  const rec=S.history.find(x=>x.id==S.pending.id);if(!rec){S.pending=null;save();return route()}
  busy=true;
  try{const {entries,found}=await analyseGame(rec,t=>{if(alive())status.textContent=t});rec.review=entries;
   found.sort((x,y)=>y.drop-x.drop);const cnt={};found.forEach(x=>cnt[x.k]=(cnt[x.k]||0)+1);
   S.plan={level:rec.level,items:Object.keys(cnt).sort((x,y)=>cnt[y]-cnt[x]).map(k=>({k,n:cnt[k]})),drills:found.slice(0,5)};
   Object.keys(cnt).forEach(k=>stat(T[k][0]).game+=cnt[k]);
   S.pending=null;
   const top=S.plan.items[0];if(top)for(let j=0;j<Puzzles.SET_SIZE;j++)S.review[T[top.k][0]+"."+j]={box:0,due:Date.now()};
   save();busy=false;if(!alive())return route();
   status.textContent="Analysis complete.";
   side.replaceChildren(card(el("h3",{},`${found.length} serious mistake${found.length==1?"":"s"}`),el("ul",{},found.slice(0,5).map(x=>el("li",{},`Move ${x.move}: ${x.played}. Better was ${new Chess(x.fen).move(uci(x.best)).san}.`))),el("p",{},top?`Focus next on ${LESSONS[T[top.k][0]][0]}.`:"No large mistakes found. Revise the current lesson."),btn("Review the game move by move",()=>location.hash="review-"+rec.id),btn("Train these mistakes",()=>location.hash="train",true)));
   ctl.replaceChildren(btn("Play again",route,true))}catch{busy=false;fail()}}
 show();
 if(S.pending){analyse();return}
 controls();status.textContent=S.game?"":`You play ${me()=="w"?"White":"Black"}.`;if(S.game)step();
}

const CLS={best:"Best move",good:"Good",inaccuracy:"Inaccuracy",mistake:"Mistake",blunder:"Blunder"},MARK={best:"",good:"",inaccuracy:"?!",mistake:"?",blunder:"??"},RES={win:"Won",loss:"Lost",draw:"Drawn"};
function pip(mood){const NS="http://www.w3.org/2000/svg",sv=document.createElementNS(NS,"svg");sv.setAttribute("viewBox","0 0 64 76");sv.setAttribute("class","pip");sv.setAttribute("role","img");sv.setAttribute("aria-label","Pip, your coach");
 const mouth={happy:"M25 30 Q32 38 39 30",think:"M27 33 H37",sad:"M25 35 Q32 28 39 35"}[mood],brows={happy:"M23 14 L29 13 M35 13 L41 14",think:"M23 15 L29 15 M35 11 L41 13",sad:"M23 12 L29 15 M35 15 L41 12"}[mood];
 sv.innerHTML=`<rect class="pb" x="10" y="64" width="44" height="9" rx="4"/><path class="pb" d="M23 38 Q22 56 14 65 H50 Q42 56 41 38 Z"/><ellipse class="pb" cx="32" cy="38" rx="13" ry="4"/><circle class="pb" cx="32" cy="22" r="15"/><circle class="pf" cx="26" cy="21" r="2.4"/><circle class="pf" cx="38" cy="21" r="2.4"/><path class="pl" d="${brows}"/><path class="pl" d="${mouth}"/>`;return sv}
function games(){
 view.append(el("h2",{},"Your games"));
 if(!S.history.length){view.append(card(el("p",{},"Your finished games appear here. Open one to step through it and see the better move at each mistake.")));return}
 view.append(el("div",{class:"grid"},S.history.map(r=>{const bad=r.review?r.review.filter(e=>e.cls=="mistake"||e.cls=="blunder").length:null;
  return el("div",{class:"card tile "+({win:"t-mint",loss:"t-coral",draw:"t-sun"}[r.result])},el("small",{},`${r.date} · level ${r.level} · ${r.me=="w"?"White":"Black"}`),el("h3",{},RES[r.result]),el("p",{},`${Math.ceil(r.moves.length/2)} moves · ${bad==null?"not analysed yet":bad+" mistake"+(bad==1?"":"s")}`),btn("Review",()=>location.hash="review-"+r.id,true))})))}
function reviewPage(id){
 const rec=S.history.find(x=>String(x.id)==id);
 if(!rec){view.append(card(el("p",{},"That game is no longer saved. Only your last six games are kept."),btn("All games",()=>location.hash="games")));return}
 if(!rec.seen){rec.seen=1;save()}
 const body=el("div");view.append(el("a",{href:"#games"},"← All games"),el("h2",{},`${RES[rec.result]} · level ${rec.level} · you were ${rec.me=="w"?"White":"Black"}`),body);
 if(!rec.review){
  const out=el("p",{"aria-live":"polite"}),go=btn("Analyse this game",async()=>{if(busy){out.textContent="The engine is busy. Try again in a moment.";return}busy=true;go.disabled=true;
   try{const r=await analyseGame(rec,t=>out.textContent=t);rec.review=r.entries;busy=false;save();if(body.isConnected)route()}catch{busy=false;go.disabled=false;out.textContent="The engine stopped responding. Try again.";startEngine()}});
  body.append(card(el("p",{},"Stockfish checks each of your moves and finds the better ones. This takes about a minute."),go,out));return}
 const c=new Chess(),fens=[c.fen()],ms=[];rec.moves.forEach(x=>{ms.push(c.move(x));fens.push(c.fen())});
 const N=ms.length,E={};rec.review.forEach(e=>E[e.n]=e);const flagged=rec.review.filter(e=>e.drop>=50).map(e=>e.n),cnt={};rec.review.forEach(e=>cnt[e.cls]=(cnt[e.cls]||0)+1);
 let pos=0;const b=Board(),say=el("div",{class:"say"}),list=el("div",{class:"mvs"}),cb=(t,l,fn)=>el("button",{class:"act alt",title:l,"aria-label":l,onclick:fn},t);
 const go=p=>{pos=Math.max(0,Math.min(N,p));render()},jump=d=>{const t=d>0?flagged.find(n=>n>pos):[...flagged].reverse().find(n=>n<pos);if(t!=null)go(t)};
 function render(){
  const e=E[pos],g=new Chess(fens[pos]),arrows=[];
  if(e&&e.drop>=50)arrows.push({from:e.uci.slice(0,2),to:e.uci.slice(2,4),c:"bad"},{from:e.best.slice(0,2),to:e.best.slice(2,4),c:"good"});
  b.set({game:g,side:rec.me,last:pos?[ms[pos-1].from,ms[pos-1].to]:null,arrows});
  let mood="think",nodes;const P=(h,t)=>el("p",{},h,t);
  if(pos==N)nodes=[el("p",{},`Game over. ${rec.result=="win"?"You won.":rec.result=="draw"?"It was a draw.":"You lost."} Press ◀ to look back, or jump between your mistakes.`)],mood=rec.result=="win"?"happy":"think";
  else if(!e)nodes=[el("p",{},`The computer plays ${ms[pos].san}.`)];
  else if(e.cls=="best")mood="happy",nodes=[P(el("b",{class:"ok"},`${e.san} is the best move. `),e.a),e.line?el("small",{},"Main line: "+e.line):null];
  else if(e.cls=="good")mood="happy",nodes=[P(el("b",{class:"ok"},`${e.san} is fine. `),`The engine slightly prefers ${e.bestSan}.`)];
  else{mood=e.cls=="inaccuracy"?"think":"sad";
   const ab=askBox(()=>`Position (FEN): ${fens[pos]}\nThe student played ${e.san} (${e.cls}). Stockfish prefers ${e.bestSan}, main line ${e.line}.\nEngine facts: ${e.a} / ${e.b}\nExplain the idea in simple words and how to avoid this mistake next time.`);
   nodes=[P(el("b",{class:"no"},`${CLS[e.cls]}: you played ${e.san}. `),e.b),P(el("b",{class:"ok"},`Better: ${e.bestSan}. `),e.a),el("small",{},"Main line: "+e.line),ab]}
  say.replaceChildren(pip(mood),el("div",{class:"bubble","aria-live":"polite"},...nodes));
  list.replaceChildren(...ms.map((m,k)=>{const x=E[k];return el("button",{class:"mv"+(k==pos?" cur":"")+(x?" c-"+x.cls:""),"aria-current":k==pos?"true":null,onclick:()=>go(k)},(k%2?"":(k/2+1)+". ")+m.san+(x?MARK[x.cls]:""))}))}
 window.onkeydown=ev=>{if(ev.key=="ArrowLeft"){go(pos-1);ev.preventDefault()}else if(ev.key=="ArrowRight"){go(pos+1);ev.preventDefault()}};
 body.append(el("div",{class:"cols"},el("div",{},b.node,el("div",{class:"rc"},cb("⏮","Start",()=>go(0)),cb("◀","Previous move",()=>go(pos-1)),cb("▶","Next move",()=>go(pos+1)),cb("⏭","End",()=>go(N)),cb("⏪ Mistake","Previous mistake",()=>jump(-1)),cb("Mistake ⏩","Next mistake",()=>jump(1)))),
  el("div",{},card(say),card(el("small",{},`Blunders ${cnt.blunder||0} · Mistakes ${cnt.mistake||0} · Inaccuracies ${cnt.inaccuracy||0} · Best moves ${cnt.best||0}. Use the arrow keys. Click a move to see the position before it. Green arrow: better move. Red arrow: your move.`),list))));
 render()}
function coach(){
 view.append(el("h2",{},"AI coach"));
 if(S.game){view.append(card(el("p",{},"The coach is closed while a game is in progress, so wins stay yours."),btn("Back to game",()=>location.hash="play")));return}
 if(!sample){view.append(card(el("p",{},"The AI coach is not included in this version. Lessons, play, game review and Stockfish analysis all work without it.")));return}
 const log=el("div"),input=el("input",{id:"q",placeholder:"Ask about openings, tactics, your weak topics…","aria-label":"Question for the coach"});
 const add=(who,t)=>{const p=el("p",{class:"msg"},t),c=card(el("small",{},who),p);if(who=="You")c.classList.add("me");log.append(c);return p};chat.forEach(c=>add(c[0],c[1]));
 const go=async(text,b)=>{if(!text.trim()||b.disabled)return;input.value="";add("You",text);const out=add("Coach","");const mistakes=S.plan?.drills.map(x=>`FEN ${x.fen}: played ${x.played}, engine best ${x.best}`).join("\n")||"none";const hist=chat.slice(-6).map(c=>c.join(": ")).join("\n");const r=await tutor(`Mistakes from the last lost game:\n${mistakes}\nRecent chat:\n${hist}\nStudent asks: ${text}`,out,b);if(r)chat.push(["You",text],["Coach",r])};
 const send=btn("Ask",()=>go(input.value,send)),plan=btn("Make me a study plan",()=>go("Make me a short study plan for this week based on my progress.",send),true);
 input.onkeydown=e=>{if(e.key=="Enter")go(input.value,send)};
 view.append(plan,log,el("div",{style:"display:flex;gap:8px;align-items:end;margin-top:10px"},input,send));
}
const NAV=[["home","Today","home"],["learn","Lessons","book"],["play","Play","play"],["train","Train","train"],["games","Games","games"],["coach","Coach","coach"]];
function route(){
 window.onkeydown=null;if(CLOUD&&(AUTHING||!USER)){view.replaceChildren();$("nav").replaceChildren();$("top").replaceChildren(el("span",{class:"brand-m"},pip("happy"),"Chessing"));if(!AUTHING)loginView();else render0();return}
 const h=location.hash.slice(1)||"home",m=h.match(/^lesson-(\d+)$/),rv=h.match(/^review-(\d+)$/);view.replaceChildren();
 $("nav").replaceChildren(...NAV.map(([k,t,ic])=>{const on=h==k||m&&k=="learn"||rv&&k=="games";return el("a",{href:"#"+k,class:on?"on":"","aria-current":on?"page":null},icon(ic),el("span",{},t))}));
 const n=streak();
 $("top").replaceChildren(el("span",{class:"brand-m"},pip("happy"),"Chessing"),el("span",{class:"chip c-acc"},`Level ${S.level} · about ${rating(S.level)}`),el("span",{class:"chip c-sun"},icon("flame"),`${n} day${n==1?"":"s"}`),el("span",{class:"chip c-mint"},icon("check"),`${Object.keys(S.passed).length}/20 lessons`),CLOUD?el("button",{class:"chip out",onclick:logout,"aria-label":"Log out"},`${S.name||"Account"} · Log out`):null);
 if(m&&LESSONS[m[1]-1])lesson(m[1]-1);else if(rv)reviewPage(rv[1]);else({home,learn,play,train,games,coach}[h]||home)();
}
$("brand").append(pip("happy"),el("span",{},"Chessing"));
window.onhashchange=route;startEngine();if(CLOUD)bootAuth();else{route();connect()}initAI();
