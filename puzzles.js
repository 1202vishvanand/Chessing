/* Chessing puzzle engine: terms, puzzle pool, variants (mirror / colour flip), ratings and picking.
   Works in the browser (window.Puzzles) and in Node (module.exports) so it can be tested. */
(function(root,factory){if(typeof module==="object"&&module.exports)module.exports=factory;else root.Puzzles=factory})(this,function(Chess,LESSONS,EXTRA){
"use strict";
const FILES="abcdefgh",ORD=["","1st","2nd","3rd","4th","5th","6th","7th","8th"];
const MIN_RATING=1100,MAX_RATING=2000,SET_SIZE=4;

/* ---------- terms: name, plain definition, a tiny example (FEN + move) ---------- */
const TERMS={
 knight:["Knight","The knight moves in an L: two squares one way, one square sideways. It is the only piece that can jump over others.","4k3/8/8/8/8/8/8/1N2K3 w - - 0 1","Nc3","Up two and across one."],
 pawn:["Pawn","A pawn moves straight ahead but captures one square diagonally forward.","4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1","exd5","The e-pawn captures diagonally."],
 blocked:["Blocked","Rooks, bishops and queens cannot jump. A piece in the way blocks the line.","4k3/8/8/8/8/8/1P6/2B1K3 w - - 0 1","Bg5","The pawn blocks one diagonal, so the bishop uses the other."],
 check:["Check","The king is attacked. You must answer it at once: capture the attacker, block it, or move the king.","4k3/8/8/8/8/8/8/R3K3 w - - 0 1","Ra8+","The rook attacks the king along the 8th rank."],
 checkmate:["Checkmate","Check with no way out. The game ends and the side giving mate wins.","6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1","Ra8#","The black pawns trap their own king."],
 stalemate:["Stalemate","The side to move has no legal move but is not in check. The game is a draw, not a win.","7k/8/6K1/8/8/8/8/5Q2 w - - 0 1","Qf7","After this move Black has no legal move and is not in check. That is stalemate."],
 material:["Material","The pieces you have. Pawn 1, knight 3, bishop 3, rook 5, queen 9. More material usually wins.","4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1","Rxd5","Winning a pawn gains 1 point."],
 trade:["Trade","Swapping pieces of equal value. Trades help the side that is ahead.","3rk3/8/8/8/8/8/8/3RK3 w - - 0 1","Rxd8+","The rooks are swapped when Black recaptures."],
 hanging:["Hanging piece","A piece that nothing defends. It can be taken for free.","4k3/8/8/8/3n4/8/8/3QK3 w - - 0 1","Qxd4","Nothing defends the knight, so the queen takes it."],
 defended:["Defended piece","A piece another piece could recapture on. Taking it may cost you more than you win.","4k3/8/8/4p3/3n4/8/8/3QK3 w - - 0 1","Qxd4","Black answers exd4, so the queen would be lost for a knight. Do not take."],
 development:["Development","Bringing knights and bishops off the back rank to active squares early.","rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1","Nf3","A knight moves out to a good square."],
 castling:["Castling","The king hops two squares towards a rook and the rook jumps over. It protects your king and activates a rook.","r3k2r/pppqbppp/2n1bn2/3pp3/3PP3/2N1BN2/PPPQBPPP/R3K2R w KQkq - 0 1","O-O","King to g1, rook to f1."],
 centre:["The centre","The squares e4, d4, e5 and d5. Pieces there reach more of the board.","rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2","d4","The pawn fights for the centre."],
 rookladder:["Rook ladder","Two rooks take turns checking on neighbouring ranks and push the king to the edge.","7k/8/8/8/8/8/R7/1R4K1 w - - 0 1","Ra7","The first rook cuts off the 7th rank. Rb8 is mate next."],
 queenmate:["Queen and king mate","The queen gives check next to the king, protected by your own king.","7k/8/5K2/8/8/8/8/6Q1 w - - 0 1","Qg7#","The queen is protected by the king, so it cannot be taken."],
 fork:["Fork","One piece attacks two or more targets at once. The opponent can only save one.","r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1","Nc7+","The knight checks the king and attacks the rook."],
 pin:["Pin","A piece cannot move without exposing a more valuable piece behind it.","4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1","Bb5","The knight is pinned to the king."],
 skewer:["Skewer","Attack a valuable piece so that it must move, then capture the piece behind it.","4q3/8/8/4k3/8/8/8/K6R w - - 0 1","Re1+","The king must move off the file and the rook takes the queen next."],
 discovered:["Discovered attack","Moving one piece uncovers an attack by the piece behind it. Often the moved piece makes a threat too.","4k3/8/8/8/4N3/8/8/4R1K1 w - - 0 1","Nc5+","The knight moves and the rook gives check."],
 backrank:["Back-rank mate","A rook or queen mates on the back rank because the king's own pawns block its escape.","6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1","Ra8#","The king cannot step up."],
 luft:["Luft","A pawn move that makes an escape square for your king, so a back-rank check is not mate.","6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1","h3","The h-pawn move gives the king the h2 square."],
 forcing:["Forcing moves","Checks, captures and threats. The opponent has to react, so you stay in control. Look at them first.","4k3/8/8/8/8/8/8/R3K3 w - - 0 1","Ra8+","A check forces Black to answer."],
 opposition:["Opposition","Kings face each other with one square between. The side that has to move must give way.","8/8/3k4/8/3K4/8/8/8 b - - 0 1","Kc6","Black has to step aside."],
 promotion:["Promotion","A pawn that reaches the last rank becomes a queen, rook, bishop or knight. Almost always a queen.","8/4P1k1/8/8/8/8/8/4K3 w - - 0 1","e8=Q","The pawn becomes a queen."],
 passed:["Passed pawn","A pawn with no enemy pawn ahead of it on its file or the files beside it. Nothing can stop it but pieces.","4k3/p4ppp/8/3P4/8/8/PPP2PPP/4K3 w - - 0 1","d6","No black pawn can ever stop this one."],
 isolated:["Isolated pawn","A pawn with no friendly pawns on the files beside it. It is hard to defend.","4k3/pp3ppp/8/8/3p4/8/PPP2PPP/3RK3 w - - 0 1","Rxd4","Nothing protects the isolated pawn."],
 doubled:["Doubled pawns","Two pawns of one colour on the same file. They cannot protect each other.","4k3/8/8/8/8/2P5/2P5/4K3 w - - 0 1","c4","The pawns on c2 and c3 are doubled."],
 openfile:["Open file","A file with no pawns on it. Rooks love open files.","r3k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 1","Rd1","The rook takes the open d-file."],
 outpost:["Outpost","A square deep in enemy territory that no enemy pawn can attack. A knight there is very strong.","4k3/pp3ppp/8/8/4P3/2N5/PP3PPP/4K3 w - - 0 1","Nd5","No black pawn can chase the knight away."],
 seventh:["Seventh rank","A rook on the 7th rank attacks the enemy pawns from behind and pins the king down.","6k1/1p3ppp/8/8/8/8/8/3RK3 w - - 0 1","Rd7","The rook attacks the pawns on b7 and f7."]
};
const LESSON_TERMS=[["knight","pawn","blocked"],["check","checkmate","stalemate"],["material","trade"],["hanging","defended"],["development","castling","centre"],["rookladder","queenmate"],["fork"],["pin","skewer"],["discovered"],["backrank","luft"],["forcing"],["opposition","promotion"],["passed","isolated","doubled"],["openfile","outpost","seventh"],["forcing"],[],["forcing"],["luft"],["trade"],["checkmate","fork","pin"]];
const termsFor=li=>LESSON_TERMS[li]||[];
const termData=id=>{const t=TERMS[id];return{id,name:t[0],def:t[1],fen:t[2],san:t[3],cap:t[4]}};

/* ---------- append mined puzzles ---------- */
let ready=false;
function init(){if(ready)return;ready=true;
 for(const k in EXTRA||{}){const li=+k-1;if(LESSONS[li])LESSONS[li][4].push(...EXTRA[k])}}
init();

/* ---------- ratings ---------- */
/* Lesson k of 20 owns a 45-point band starting at 1100 + 45k, so lessons climb from 1100 to 2000 and never overlap. Questions spread across their lesson's band. */
const ratingOf=(li,qi)=>{const n=Math.max(2,LESSONS[li][4].length);return Math.max(MIN_RATING,Math.min(MAX_RATING,MIN_RATING+45*li+Math.round(44*qi/(n-1))))};
const inRange=p=>p.rating>=MIN_RATING&&p.rating<=MAX_RATING;

/* ---------- variants ---------- */
const flipSq=(sq,v)=>{let f=FILES.indexOf(sq[0]),r=+sq[1];if(v.includes("m"))f=7-f;if(v.includes("c"))r=9-r;return FILES[f]+r};
function flipFen(fen,v){const p=fen.split(" ");let rows=p[0].split("/");
 if(v.includes("m"))rows=rows.map(r=>[...r].reverse().join(""));
 if(v.includes("c")){rows=rows.reverse().map(r=>[...r].map(ch=>/[a-z]/.test(ch)?ch.toUpperCase():/[A-Z]/.test(ch)?ch.toLowerCase():ch).join(""));
  p[1]=p[1]=="w"?"b":"w";if(p[2]!="-")p[2]=[...p[2]].map(ch=>ch==ch.toUpperCase()?ch.toLowerCase():ch.toUpperCase()).join("");if(p[3]!="-")p[3]=flipSq(p[3],"c")}
 p[0]=rows.join("/");return p.join(" ")}
const SAN_RE=/(?:\b[KQRBN][a-h]?[1-8]?x?[a-h][1-8]\b|\bO-O|\b[a-h]x[a-h][1-8]\b|\b[a-h][1-8]=[QRBN]\b|\b\d+\.{1,3}\s?[A-Za-z])/;
const RISKY_RE=/\b(left|right|up|down|forward|backward|kingside|queenside|castl\w*|corner|edge|clockwise|cut off|king's (?:knight|bishop|rook|pawn|side)|queen's (?:knight|bishop|rook|pawn|side))\b/i;
function tx(text,v){let t=String(text||"");
 t=t.replace(/\b([a-h][1-8])\b/g,s=>flipSq(s,v));
 if(v.includes("m"))t=t.replace(/\b([a-h])-file\b/g,(_,f)=>FILES[7-FILES.indexOf(f)]+"-file").replace(/\b([a-h])-pawn\b/g,(_,f)=>FILES[7-FILES.indexOf(f)]+"-pawn");
 if(v.includes("c")){t=t.replace(/\b([1-8])(?:st|nd|rd|th) rank\b/g,(_,n)=>ORD[9-n]+" rank").replace(/\b(White|Black|white|black)(?=\b)/g,w=>({White:"\u0001W",Black:"\u0001B",white:"\u0001w",black:"\u0001b"}[w])).replace(/\u0001W/g,"Black").replace(/\u0001B/g,"White").replace(/\u0001w/g,"black").replace(/\u0001b/g,"white")}
 return t}
const NO_VARIANT=new Set(["5.1"]);           /* castling lesson */
const MCQ_VARIANT=new Set(["2.4","9.3"]);     /* only multiple-choice questions whose answer depends on the board */
const GENERIC_HINT="Look for checks, captures and threats.",GENERIC_WHY="That is the idea this lesson teaches. Look for it again in your own games.";
const cache=new Map();
function mkBase(li,qi){const q=LESSONS[li]?.[4][qi];if(!q)return null;const id=`${li+1}.${qi+1}`;
 return{id,base:id,li,qi,v:"",q,rating:ratingOf(li,qi)}}
function mkVariant(li,qi,v){const b=mkBase(li,qi);if(!b)return null;const q=b.q,id=b.id;
 if(NO_VARIANT.has(id)||(q.t=="c"&&!MCQ_VARIANT.has(id)))return null;
 const p=q.f.split(" ");if(v.includes("m")&&(p[2]!="-"||p[3]!="-"))return null;
 if(SAN_RE.test(q.p)||RISKY_RE.test(q.p))return null;
 const f=flipFen(q.f,v);if(f==q.f)return null;let a;
 try{new Chess(f);
  if(q.t=="m"){if(q.a=="#")a="#";else a=q.a.map(s=>{const m=new Chess(q.f).move(s),g=new Chess(f),mm=g.move({from:flipSq(m.from,v),to:flipSq(m.to,v),promotion:m.promotion});return mm.san})}
  else if(q.t=="s")a=q.a=="+"?"+":typeof q.a=="string"?"@"+flipSq(q.a.slice(1),v):q.a.map(s=>flipSq(s,v));
  else a=q.a}catch{return null}
 const bad=s=>!s||SAN_RE.test(s)||RISKY_RE.test(s);
 const nq={...q,f,a,p:tx(q.p,v),hint:bad(q.hint)?GENERIC_HINT:tx(q.hint,v),why:bad(q.why)?GENERIC_WHY:tx(q.why,v)};
 if(q.t=="c")nq.o=q.o.map(o=>SAN_RE.test(o)?o:tx(o,v));
 return{id:id+"~"+v,base:id,li,qi,v,q:nq,rating:b.rating}}
function pool(li){if(cache.has(li))return cache.get(li);const raw=poolRaw(li),out=raw.filter(inRange);cache.set(li,out);return out}
function poolRaw(li){const out=[],n=LESSONS[li][4].length,fens=new Set();
 for(let qi=0;qi<n;qi++){const b=mkBase(li,qi);out.push(b);fens.add(b.q.f+"|"+b.q.p)}
 for(const v of ["m","c","mc"])for(let qi=0;qi<n;qi++){const x=mkVariant(li,qi,v);if(x&&!fens.has(x.q.f+"|"+x.q.p)){fens.add(x.q.f+"|"+x.q.p);out.push(x)}}
 return out}
function byId(id){const [b,v]=String(id).split("~"),[l,q]=b.split(".").map(Number);if(!(l>=1&&l<=LESSONS.length))return null;return pool(l-1).find(p=>p.id==(v?b+"~"+v:b))||null}

/* ---------- picking ---------- */
const lastSeen=(seen,id)=>seen[id]||0;
function pickSet(li,seen,n=SET_SIZE,exclude=new Set()){
 const all=pool(li).filter(p=>!exclude.has(p.id)),chosen=[],bases=new Set();
 const order=(a,b)=>(a.v?1:0)-(b.v?1:0)||a.qi-b.qi;
 const take=(arr,distinct)=>{for(const p of arr){if(chosen.length>=n)return;if(chosen.includes(p)||(distinct&&bases.has(p.base)))continue;chosen.push(p);bases.add(p.base)}};
 const unseen=all.filter(p=>!seen[p.id]).sort(order);take(unseen,true);take(unseen,false);
 const old=all.filter(p=>seen[p.id]).sort((a,b)=>lastSeen(seen,a.id)-lastSeen(seen,b.id)||order(a,b));take(old,true);take(old,false);
 return chosen.sort((a,b)=>a.rating-b.rating||a.qi-b.qi)}
function fresh(li,seen,exclude){return pickSet(li,seen,1,exclude)[0]||null}
/* review: a new position for the same idea. Unseen variant of the same puzzle, else an unseen puzzle from the lesson, else the one seen longest ago */
function forReview(li,qi,seen,exclude=new Set()){const all=pool(li).filter(p=>!exclude.has(p.id)),b=`${li+1}.${qi+1}`;
 const pick=arr=>arr.sort((x,y)=>(x.v?0:1)-(y.v?0:1)||x.qi-y.qi)[0];
 return pick(all.filter(p=>p.base==b&&!seen[p.id]))||pick(all.filter(p=>!seen[p.id]))||all.sort((x,y)=>lastSeen(seen,x.id)-lastSeen(seen,y.id))[0]||null}

return{TERMS,LESSON_TERMS,termsFor,termData,pool,byId,pickSet,fresh,forReview,ratingOf,flipFen,flipSq,MIN_RATING,MAX_RATING,SET_SIZE,all:()=>LESSONS.flatMap((_,li)=>pool(li))};
});
window.Puzzles=window.Puzzles(ChessLib.Chess,LESSONS,typeof EXTRA!=="undefined"?EXTRA:{});
