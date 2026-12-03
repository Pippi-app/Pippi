/* Pippi · Français
   Sezione per allenare il francese, tutta gratuita: niente API, niente account.
   - Le lezioni sono file JSON in francais/ (indice.json + un file per pacchetto).
   - I progressi di ciascuno stanno nel suo spazio privato: data/users/<id>/francais.
   - Voce: la sintesi vocale del telefono (gratis, lavora sul telefono).
   - Microfono: di base registra e fa riascoltare, e la registrazione resta solo in memoria
     finché la pagina è aperta. Il controllo automatico si accende solo se lo si sceglie.
   Va caricato DOPO lo script principale di index.html, che gli passa i suoi pezzi
   (S, VIEWS, ACT, FORM, SECS, esc, $, q, toast, schedule, render) in window.PippiCore. */
(function(){
'use strict';
// index.html espone i pezzi che servono con una riga: window.PippiCore={S,VIEWS,ACT,FORM,SECS,esc,$,q,toast,schedule,render}
const C=window.PippiCore;
if(!C||!C.S||!C.VIEWS||!C.ACT){console.warn('Pippi Français: manca window.PippiCore (vedi INTEGRAZIONE.md)');return}
const {S,VIEWS,ACT,FORM,SECS,esc,$,q,toast,schedule,render}=C;

const BASE='francais/';
const LSK='pippi-fr-';
const DAY=864e5;
const BOX=[1,1,3,7,14,30,60];             // giorni prima del prossimo ripasso, per casella
const KIND={dial:['💬','Dialogo','#cfe0ff'],qcm:['🤔','Scegli','#f8c9d3'],fill:['✏️','Completa','#f7e39a'],tr:['🌍','Traduci','#cfe6a8'],dict:['🎧','Dettato','#d6ccf2'],say:['🗣️','Pronuncia','#fbd3b5'],
 order:['🧩','Riordina','#bfe0f5'],match:['🎯','Abbina','#c4ecd9'],emoji:['🖼️','Indovina','#f8c9d3'],listen:['🔔','Ascolta e capisci','#d6ccf2'],genre:['⚖️','Un o une?','#f7e39a'],spell:['🔤','Lettere in fila','#cfe6a8'],vf:['📖','Vero o falso?','#cfe0ff']};
const TILE=['#cfe0ff','#f8c9d3','#f7e39a','#cfe6a8','#d6ccf2','#fbd3b5','#bfe0f5','#c4ecd9'];
const AV={'Camille':'👩🏻','Le serveur':'🤵','La boulangère':'👩‍🍳','Un monsieur':'👴','La réceptionniste':'🛎️','Le maraîcher':'🧑‍🌾'};
const YAY=['🎉','✨','🥳','👏','🌟','💫','🥐'];
const HELLO=['On parle un peu français ?','Prête pour un petit café en français ?','Allez, on y va !','Un croissant et une leçon ?','Petit à petit, l\u2019oiseau fait son nid.'];
const PRAISE=['Perfetto!','Esatto!','Très bien !','Parfait !','Brava!','Giusto!','Bravissima!','Super !','Génial !','Bravo !'];
const SR=window.SpeechRecognition||window.webkitSpeechRecognition||null;
const F={idx:null,packs:{},loading:false,loadErr:false,P:null,subMe:null,les:null,run:null,rev:null,rec:null,asr:null,asrBusy:false,sel:null,voicesTick:0};

/* ---------- icone ---------- */
const I_SPK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const I_MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const I_PLAY='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const I_STOP='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';

/* ---------- stile ---------- */
const CSS=`
.fr-prog{height:6px;border-radius:3px;background:var(--line);overflow:hidden;margin:6px 0 14px}
.fr-prog i{display:block;height:100%;background:var(--quartz);transition:width .3s}
.fr-top{display:flex;align-items:center;gap:8px;margin-bottom:2px}
.fr-top .fr-kind{margin-left:auto}
.fr-kind{font:800 13px var(--fd);text-transform:uppercase;letter-spacing:.07em;color:var(--soft)}
.fr-q{font:800 21px/1.3 var(--fd);margin:4px 0 10px;text-wrap:pretty}
.fr-sub{color:var(--soft);margin:-4px 0 12px}
.fr-blank{display:inline-block;min-width:3.2em;border-bottom:2.5px solid var(--quartz);text-align:center;color:var(--terra)}
.fr-in{display:flex;gap:8px;align-items:center}
.fr-in input{font-size:18px}
.fr-acc{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 2px}
.fr-k{min-width:38px;min-height:38px;border:1.5px solid var(--line);border-radius:8px;background:var(--field);color:var(--ink);font:600 17px var(--fd);cursor:pointer;padding:0 6px}
.fr-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.fr-fb{border-radius:10px;padding:12px 14px;margin-top:12px;border-left:5px solid var(--line);background:var(--paper)}
.fr-fb.ok{background:color-mix(in srgb,var(--leccio) 13%,var(--card));border-color:var(--leccio)}
.fr-fb.quasi{background:color-mix(in srgb,var(--ocra) 17%,var(--card));border-color:var(--ocra)}
.fr-fb.no{background:color-mix(in srgb,var(--terra) 12%,var(--card));border-color:var(--terra)}
.fr-fb .h{display:block;font-weight:800;margin-bottom:2px}
.fr-fb p+p{margin-top:4px}
.fr-right{font:700 19px/1.35 var(--fd)}
.fr-right mark{background:color-mix(in srgb,var(--quartz) 60%,transparent);color:inherit;border-radius:4px;padding:0 3px}
.fr-why{font-size:15px;color:var(--soft)}
.fr-chat{display:grid;gap:10px;margin:6px 0 14px}
.fr-b{max-width:90%;border-radius:14px;padding:10px 14px;background:var(--paper);border:1px solid var(--line)}
.fr-b.npc{justify-self:start;border-bottom-left-radius:4px}
.fr-b.me{justify-self:end;background:color-mix(in srgb,var(--quartz) 32%,var(--card));border-color:transparent;border-bottom-right-radius:4px}
.fr-b .who{display:block;font:700 13px var(--fd);color:var(--soft)}
.fr-b .fr{display:block;font:700 18px/1.35 var(--fd)}
.fr-b .fx{display:block;font-size:14px;margin-top:3px}
.fr-b.me .fx s{color:var(--soft)}
.fr-b details{font-size:14px;color:var(--soft);margin-top:2px}
.fr-b summary{cursor:pointer;display:inline-block;min-height:28px}
.fr-bt{display:flex;flex-wrap:wrap;align-items:center;gap:2px;margin-top:4px}
.fr-narr{justify-self:center;font-size:14px;color:var(--soft);font-style:italic}
.fr-turn{background:var(--paper);border:1.5px dashed var(--line);border-radius:12px;padding:12px 14px}
.fr-turn .tw{font-weight:800}
.fr-ic{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:0 10px;border-radius:9px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font:600 14px var(--fd);cursor:pointer}
.fr-ic svg{width:18px;height:18px}
.fr-ic.on{background:var(--terra);border-color:var(--terra);color:var(--card)}
.fr-ic.big{min-height:48px;padding:0 16px;font-size:16px}
.fr-ic.big svg{width:22px;height:22px}
.fr-tiles{display:flex;flex-wrap:wrap;gap:6px;min-height:58px;padding:8px;border:1.5px dashed var(--line);border-radius:10px;margin-bottom:10px;align-content:flex-start}
.fr-pool{display:flex;flex-wrap:wrap;gap:6px}
.fr-tile{min-height:42px;padding:6px 12px;border-radius:9px;border:1.5px solid var(--ink);background:var(--card);font:600 17px var(--fd);cursor:pointer;color:var(--ink)}
.fr-tile:disabled{opacity:.22;cursor:default}
.fr-opts{display:grid;gap:8px}
.fr-opt{text-align:left;min-height:48px;padding:10px 14px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font:600 16px var(--fd);cursor:pointer}
.fr-opt:hover{border-color:var(--sky)}
.fr-opt.ok{border-color:var(--leccio);background:color-mix(in srgb,var(--leccio) 15%,var(--card))}
.fr-opt.no{border-color:var(--terra);background:color-mix(in srgb,var(--terra) 12%,var(--card))}
.fr-opt:disabled{cursor:default}
.fr-sent{font:800 24px/1.3 var(--fd);margin:6px 0 10px}
.fr-tip{font-size:15px;border-left:3px solid var(--sky);padding:2px 0 2px 10px;margin:8px 0 4px}
.fr-flash{text-align:center;padding:18px 6px 6px}
.fr-flash .w{font:800 30px/1.2 var(--fd);margin:6px 0}
.fr-flash .x{font-size:17px;color:var(--soft)}
.fr-voc{list-style:none;margin:0;padding:0;display:grid}
.fr-voc li{display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line);min-height:48px;padding:4px 0}
.fr-voc li:last-child{border-bottom:0}
.fr-voc b{font-weight:700}
.fr-voc span{color:var(--soft);font-size:15px;margin-left:auto;text-align:right}
.fr-num{flex:none;width:30px;height:30px;border-radius:8px;display:grid;place-items:center;font:800 14px var(--fd);background:var(--rock);color:var(--ink)}
.fr-num.done{background:var(--leccio);color:var(--onleccio)}
.fr-radio{display:grid;gap:8px}
.fr-radio button{text-align:left;display:grid;gap:2px;padding:10px 12px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;font:inherit}
.fr-radio button[aria-pressed=true]{border-color:var(--leccio);box-shadow:inset 0 0 0 1.5px var(--leccio)}
.fr-radio b{font-weight:800}
.fr-radio span{font-size:14px;color:var(--soft)}
.fr-score{font:800 clamp(34px,7vw,52px)/1 var(--fd);letter-spacing:-.02em}
`;
const CSS2=`
.fr-zone{--bleu:light-dark(#2350b8,#86a3ff);--rouge:light-dark(#d8343f,#ff8a91);--blanc:light-dark(#fffdf8,#1b2230);--encre:#2a2320;--fr-card:light-dark(#fffdf8,#1b2230);--tri:linear-gradient(90deg,#2350b8 0 33.3%,#fffdf8 33.3% 66.6%,#d8343f 66.6%)}
.fr-zone .card{background:var(--fr-card);border-radius:20px;position:relative;overflow:hidden}
.fr-zone .card.tri{padding-top:22px}
.fr-zone .card.tri::before{content:"";position:absolute;left:0;right:0;top:0;height:7px;background:var(--tri)}
.fr-zone .btn.pri{background:var(--bleu);border-color:var(--bleu);color:light-dark(#fff,#0d1530)}
.fr-zone .btn.quartz{background:var(--rouge);border-color:var(--rouge);color:light-dark(#fff,#2a0d10)}
.fr-hero{position:relative;border-radius:24px;padding:22px 20px 18px;margin-bottom:16px;overflow:hidden;color:var(--encre);background:linear-gradient(135deg,#dfe8ff 0%,#fffdf8 48%,#ffd9dc 100%)}
.fr-hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:8px;background:var(--tri)}
.fr-hero h1{font:900 clamp(30px,8vw,44px)/1.05 var(--fd);letter-spacing:-.02em;margin:0 0 6px;color:#1b3a8f}
.fr-hero h1 span{color:#d8343f}
.fr-hero .lead{color:#4a4238;margin:0 0 12px;font-size:16px}
.fr-deco{position:absolute;right:14px;top:10px;font-size:46px;line-height:1;transform:rotate(8deg);filter:drop-shadow(0 3px 0 rgba(0,0,0,.08))}
.fr-deco2{position:absolute;right:16px;top:66px;font-size:26px;transform:rotate(-12deg)}
.fr-hero h1,.fr-hero .lead{padding-right:58px}
.fr-emojis{font-size:22px;letter-spacing:4px;margin:2px 0 12px}
.fr-week{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.fr-week span{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;font:800 13px var(--fd);background:#fff;border:2px dashed #b9b0a0;color:#6b6255}
.fr-week span.on{background:#2350b8;border:2px solid #2350b8;color:#fff}
.fr-week span.on:nth-child(3n+2){background:#d8343f;border-color:#d8343f}
.fr-week span.today{outline:3px solid #f2b8c6;outline-offset:2px}
.fr-week small{font:700 13px var(--fd);color:#4a4238;margin-left:4px}
.fr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.fr-tl{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:0;border-radius:20px;padding:14px 14px 12px;min-height:158px;background:var(--c);color:var(--encre);text-align:left;cursor:pointer;font:inherit;box-shadow:0 4px 0 rgba(0,0,0,.16);transition:transform .15s}
.fr-tl:hover{transform:translateY(-2px) rotate(-.6deg)}
.fr-tl:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.16)}
.fr-tl .em{font-size:40px;line-height:1.1;margin-bottom:6px}
.fr-tl .nb{position:absolute;right:12px;top:12px;font:900 13px var(--fd);background:#fffdf8;border-radius:999px;padding:2px 9px}
.fr-tl .t{font:900 17px/1.15 var(--fd)}
.fr-tl .s{font-size:13px;color:#4a4238}
.fr-tl .st{position:absolute;right:10px;bottom:10px;transform:rotate(-12deg);border:2.5px solid #d8343f;color:#d8343f;border-radius:8px;padding:1px 7px;font:900 12px var(--fd);background:#fffdf8cc;letter-spacing:.04em}
.fr-tl.next{outline:3px solid #2350b8;outline-offset:3px}
.fr-tl.next .st{border-color:#2350b8;color:#2350b8}
.fr-pill{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 12px 4px 8px;background:var(--c,#cfe0ff);color:var(--encre);font:800 13px var(--fd)}
.fr-pill b{font-size:16px}
.fr-big-act{display:flex;align-items:center;gap:12px;width:100%;border:0;border-radius:18px;padding:14px;text-align:left;cursor:pointer;font:inherit;color:var(--encre);background:var(--c);box-shadow:0 4px 0 rgba(0,0,0,.14);margin-top:8px}
.fr-big-act .em{font-size:34px}
.fr-big-act b{display:block;font:900 17px var(--fd)}
.fr-big-act span{font-size:14px;color:#4a4238}
.fr-big-act:disabled{opacity:.55;cursor:default}
.fr-zone .fr-b.npc{background:#e3ebff;border-color:#c8d6fb;color:var(--encre)}
.fr-zone .fr-b.me{background:#ffdfe2;color:var(--encre)}
.fr-zone .fr-b .who{color:#4a4238}
.fr-zone .fr-b details,.fr-zone .fr-b .fx,.fr-zone .fr-b.me .fx s{color:#4a4238}
.fr-zone .fr-b .fr-ic{background:#fffdf8;color:var(--encre);border-color:#d8d0c0}
.fr-av{font-size:20px;margin-right:4px}
.fr-zone .fr-fb{color:var(--encre)}
.fr-zone .fr-fb.ok{background:#d9efc0;border-color:#4f8a2b}
.fr-zone .fr-fb.quasi{background:#fbeeb3;border-color:#c99a1c}
.fr-zone .fr-fb.no{background:#ffd9dc;border-color:#d8343f}
.fr-zone .fr-fb .fr-why{color:#4a4238}
.fr-zone .fr-fb .fr-ic{background:#fffdf8;color:var(--encre)}
.fr-zone .fr-turn{background:light-dark(#f6f8ff,#222b3d);border-color:var(--bleu)}
.fr-zone .fr-prog{height:10px;border-radius:6px;background:light-dark(#e6e0d4,#2a3242)}
.fr-zone .fr-prog i{background:var(--tri);background-size:100% 100%}
.fr-zone .fr-tile{border-color:var(--bleu);color:var(--bleu);background:light-dark(#f2f6ff,#1e2840)}
.fr-zone .fr-tiles{border-color:var(--bleu)}
.fr-zone .fr-opt:hover{border-color:var(--bleu)}
.fr-zone .fr-opt.ok{background:#d9efc0;border-color:#4f8a2b;color:var(--encre)}
.fr-zone .fr-opt.no{background:#ffd9dc;border-color:#d8343f;color:var(--encre)}
.fr-zone .fr-num.done{background:var(--bleu);color:#fff}
.fr-emo{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.fr-emo button{font-size:52px;line-height:1;min-height:96px;border-radius:18px;border:2.5px solid var(--line);background:light-dark(#fff,#222b3d);cursor:pointer}
.fr-emo button.ok{border-color:#4f8a2b;background:#d9efc0}
.fr-emo button.no{border-color:#d8343f;background:#ffd9dc}
.fr-emo button:disabled{cursor:default}
.fr-word{font:900 30px/1.2 var(--fd);color:var(--bleu);margin:2px 0 14px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.fr-gen{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fr-gen button{min-height:74px;border-radius:18px;border:0;font:900 24px var(--fd);cursor:pointer;color:#fff}
.fr-gen button.m{background:#2350b8}.fr-gen button.f{background:#d8343f}
.fr-gen button:disabled{opacity:.35;cursor:default}
.fr-gen button.ok{opacity:1;outline:4px solid #4f8a2b;outline-offset:3px}
.fr-match{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.fr-match div{display:grid;gap:8px;align-content:start}
.fr-match button{min-height:52px;border-radius:14px;border:2px solid var(--line);background:light-dark(#fff,#222b3d);color:var(--ink);font:700 15px/1.2 var(--fd);cursor:pointer;padding:6px 10px;text-align:center}
.fr-match .l button{border-color:#9db3ea}
.fr-match .r button{border-color:#f1a9b0}
.fr-match button.sel{background:#2350b8;border-color:#2350b8;color:#fff}
.fr-match .r button.sel{background:#d8343f;border-color:#d8343f}
.fr-match button.done{background:var(--c);border-color:transparent;color:var(--encre);cursor:default}
.fr-match button.bad{animation:fr-shake .35s}
@keyframes fr-shake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.fr-text{background:light-dark(#f6f8ff,#222b3d);border-radius:14px;padding:12px 14px;border-left:5px solid var(--bleu);font:600 17px/1.45 var(--fd);margin:4px 0 12px}
.fr-vf{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.fr-vf button{min-height:62px;border-radius:16px;border:0;font:900 20px var(--fd);cursor:pointer;color:var(--encre)}
.fr-vf button.v{background:#cfe6a8}.fr-vf button.f{background:#ffd0d4}
.fr-vf button:disabled{opacity:.4;cursor:default}
.fr-vf button.pick{opacity:1;outline:4px solid var(--bleu);outline-offset:3px}
.fr-end{text-align:center;padding:10px 6px 4px}
.fr-end .em{font-size:64px;line-height:1}
.fr-end h2{font:900 30px var(--fd);margin:8px 0 2px;color:var(--bleu)}
.fr-zone .fr-score{color:var(--rouge)}
.fr-flag3{display:inline-flex;width:30px;height:20px;border-radius:4px;overflow:hidden;vertical-align:-3px;box-shadow:0 0 0 1px #0002}
.fr-flag3 i{flex:1}.fr-flag3 i:nth-child(1){background:#2350b8}.fr-flag3 i:nth-child(2){background:#fffdf8}.fr-flag3 i:nth-child(3){background:#d8343f}
.fr-zone .fr-k{background:light-dark(#f2f6ff,#1e2840);border-color:#9db3ea}

`;
(function addStyle(){if(document.getElementById('pippi-fr-style'))return;const s=document.createElement('style');s.id='pippi-fr-style';s.textContent=CSS+CSS2;document.head.appendChild(s)})();

/* ---------- utilità ---------- */
const today=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/DAY)};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
// spazi francesi davanti a ? ! : ; e dentro « », che non vanno a capo
const fmt=s=>String(s??'').replace(/ ([?!:;»])/g,' $1').replace(/« /g,'« ');
const ex=s=>esc(fmt(s));
function sayBtns(t,lbl){return `<button class="fr-ic" data-act="fr-say" data-t="${esc(t)}" aria-label="Ascolta${lbl?' '+esc(lbl):''}">${I_SPK}</button><button class="fr-ic" data-act="fr-say" data-t="${esc(t)}" data-s="1" aria-label="Ascolta piano">piano</button>`}

/* ---------- confronto delle risposte ---------- */
const FILL_L=['et','alors','oui','bonjour','bonsoir','pardon','excusez moi','monsieur','madame','euh','ben','bah','ah','oh','eh bien','bon'];
const FILL_T=["s'il vous plait","s'il te plait",'merci','monsieur','madame'];
function norm(s){return String(s||'').normalize('NFC').toLowerCase().replace(/[’‘`´ʼ]/g,"'").replace(/œ/g,'oe').replace(/æ/g,'ae')
 .replace(/[«»"“”.,!?¡¿;:…()\[\]–—\-]/g,' ').replace(/\s*'\s*/g,"'").replace(/\s+/g,' ').trim()}
const plain=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').normalize('NFC');
// toglie saluti, "s'il vous plaît", "merci"… all'inizio e alla fine: non cambiano la risposta
function core(n){let s=n,go=true;while(go){go=false;const p=plain(s);
 for(const f of FILL_L)if(p.startsWith(f+' ')){s=s.slice(f.length+1);go=true;break}
 if(go)continue;const p2=plain(s);
 for(const f of FILL_T)if(p2.endsWith(' '+f)){s=s.slice(0,-(f.length+1));go=true;break}}
 return s.trim()}
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,i)=>i);
 for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function same(pattern,n,loose){const a=loose?plain(pattern):pattern,b=loose?plain(n):n;
 if(!a.includes('*'))return a===b;return new RegExp('^'+a.split('*').map(x=>reEsc(x.trim())).join(' ?.+ ?')+'$').test(b)}
// parole della soluzione che mancano o sono diverse nella risposta: vanno evidenziate.
// Saluti e "s'il vous plaît" all'inizio o alla fine non si evidenziano mai.
function diff(right,you){const R=fmt(right).split(' ');const flat=[];R.forEach((w,k)=>{for(const x of plain(norm(w)).split(' ').filter(Boolean))flat.push({w:x,k})});
 const A=plain(norm(you)).split(' ').filter(Boolean);const C=plain(core(norm(right))).split(' ').filter(Boolean);
 let c0=0;for(let i=0;i+C.length<=flat.length;i++)if(C.every((x,j)=>flat[i+j].w===x)){c0=i;break}
 const m=flat.length,n=A.length,L=Array.from({length:m+1},()=>new Array(n+1).fill(0));
 for(let i=m-1;i>=0;i--)for(let j=n-1;j>=0;j--)L[i][j]=flat[i].w===A[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const hit=new Set();let i=0,j=0;while(i<m&&j<n){if(flat[i].w===A[j]){hit.add(i);i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}
 const mark=new Set();flat.forEach((f,i)=>{if(!hit.has(i)&&i>=c0&&i<c0+C.length)mark.add(f.k)});
 return R.map((w,k)=>mark.has(k)?`<mark>${esc(w)}</mark>`:esc(w)).join(' ')}
function accentWords(right,you){const R=norm(right).split(' '),Y=new Set(norm(you).split(' '));const out=[];
 for(const w of R)if(!Y.has(w)&&[...Y].some(y=>plain(y)===plain(w)))out.push(w);return out}
/* risultato: {lvl:'ok'|'quasi'|'no', msg, right, html} */
function check(input,oks,errs){
 const n=core(norm(input));if(!n)return null;
 const cs=(oks||[]).map(a=>({a,c:core(norm(a))}));
 for(const x of cs)if(same(x.c,n,false))return {lvl:'ok',right:x.a};
 const nb=' '+plain(norm(input))+' ';
 for(const e of errs||[])for(const h of [].concat(e.has||[]))if(nb.includes(' '+plain(norm(h))+' ')){
  const best=cs.find(x=>!x.a.includes('*'))||cs[0]||{a:''};return {lvl:e.lvl==='quasi'?'quasi':'no',msg:e.msg,right:best.a,html:best.a.includes('*')?null:diff(best.a,input)}}
 for(const x of cs)if(same(x.c,n,true)){const w=accentWords(x.a,input);return {lvl:'quasi',msg:w.length?'Attenta agli accenti: '+w.map(x=>'«'+x+'»').join(', ')+'.':'Attenta agli accenti.',right:x.a,html:x.a.includes('*')?null:diff(x.a,input)}}
 const best=closest(cs,n);
 if(best.a&&!best.a.includes('*')){const tol=Math.max(1,Math.floor(best.c.length/12));if(best.c.length>=4&&best.d<=tol)return {lvl:'quasi',msg:'Un piccolo errore di battitura.',right:best.a,html:diff(best.a,input)}}
 return {lvl:'no',right:best.a,html:best.a&&!best.a.includes('*')?diff(best.a,input):null}}
function closest(cs,n){let best={a:cs[0]?cs[0].a:'',c:cs[0]?cs[0].c:'',d:1e9};for(const x of cs){if(x.c.includes('*'))continue;const d=lev(plain(x.c),plain(n));if(d<best.d)best={a:x.a,c:x.c,d}}if(best.d===1e9&&cs[0])best.d=99;return best}
const shown=a=>String(a||'').replace(/\*/g,'…');

/* ---------- voce del telefono ---------- */
function frVoice(){if(!('speechSynthesis' in window))return null;const vs=speechSynthesis.getVoices();
 return vs.find(v=>/^fr[-_]FR/i.test(v.lang)&&/google/i.test(v.name))||vs.find(v=>/^fr[-_]FR/i.test(v.lang))||vs.find(v=>/^fr/i.test(v.lang))||null}
function speak(t,slow){if(!('speechSynthesis' in window)||!t)return false;const u=new SpeechSynthesisUtterance(String(t));u.lang='fr-FR';const v=frVoice();if(v)u.voice=v;u.rate=slow?.68:.92;speechSynthesis.speak(u);return true}
if('speechSynthesis' in window){try{speechSynthesis.getVoices();speechSynthesis.addEventListener('voiceschanged',()=>{F.voicesTick++;if(S.route==='francais')schedule()})}catch(e){}}

/* ---------- microfono: registrazione che resta sul telefono ---------- */
async function recToggle(key){
 if(F.rec&&F.rec.on){try{F.rec.mr.stop()}catch(e){}return}
 if(!navigator.mediaDevices||!window.MediaRecorder){toast('Questo browser non sa registrare la voce.');return}
 try{const st=await navigator.mediaDevices.getUserMedia({audio:true});const mr=new MediaRecorder(st);const parts=[];
  mr.ondataavailable=e=>{if(e.data&&e.data.size)parts.push(e.data)};
  mr.onstop=()=>{st.getTracks().forEach(t=>t.stop());clearTimeout(F.recT);if(F.rec&&F.rec.url)URL.revokeObjectURL(F.rec.url);
   F.rec={on:false,key,url:parts.length?URL.createObjectURL(new Blob(parts,{type:mr.mimeType||'audio/webm'})):null};schedule()};
  if(F.rec&&F.rec.url)URL.revokeObjectURL(F.rec.url);
  mr.start();F.rec={on:true,key,mr};F.recT=setTimeout(()=>{try{mr.stop()}catch(e){}},15000);schedule()}
 catch(e){toast('Il microfono non è disponibile: controlla i permessi di Chrome per Pippi.')}}
function recDrop(){if(F.rec){if(F.rec.on)try{F.rec.mr.stop()}catch(e){};if(F.rec.url)URL.revokeObjectURL(F.rec.url)}F.rec=null}

/* ---------- riconoscimento vocale (solo se scelto) ---------- */
// SpeechRecognition.available() è recente e su alcune versioni di Chrome ha fatto cadere la pagina:
// lo chiamiamo solo se si sceglie il controllo sul telefono, e se una volta non è tornato non ci riproviamo.
async function asrCheck(){if(F.asr!==null&&F.asr!=='retry')return;
 if(!SR){F.asr='none';return}
 if(typeof SR.available!=='function'){F.asr='unavailable';return}
 const flag=LSK+'asr-check';
 if(localStorage.getItem(flag)==='started'){F.asr='unavailable';return}
 F.asr='checking';try{localStorage.setItem(flag,'started')}catch(e){}
 try{F.asr=await Promise.race([SR.available({langs:['fr-FR'],processLocally:true}),new Promise(r=>setTimeout(()=>r('unavailable'),8000))])}catch(e){F.asr='unavailable'}
 try{localStorage.removeItem(flag)}catch(e){}
 schedule()}
function micMode(){return (F.P&&F.P.mic)||'rec'}
function asrUsable(){if(!SR)return false;const m=micMode();if(m==='cloud')return true;if(m==='device')return F.asr==='available';return false}
function listen(){return new Promise((res,rej)=>{let done=false;const r=new SR();r.lang='fr-FR';r.interimResults=false;r.maxAlternatives=4;r.continuous=false;
 if(micMode()==='device'){try{r.processLocally=true}catch(e){}}
 r.onresult=e=>{done=true;const out=[];const res0=e.results[0];for(let i=0;i<res0.length;i++)out.push(res0[i].transcript);res(out)};
 r.onerror=e=>{done=true;rej(e.error||'errore')};r.onend=()=>{if(!done)res([])};
 try{r.start()}catch(e){rej('start')}})}
async function hear(){if(F.asrBusy)return null;F.asrBusy=true;schedule();
 try{return await listen()}catch(e){toast(e==='not-allowed'?'Serve il permesso del microfono per Pippi.':e==='language-not-supported'?'Su questo telefono il francese non si riconosce senza rete.':e==='no-speech'?'Non ho sentito niente: riprova un po’ più vicino.':'Non sono riuscita a sentire, riprova.');return null}
 finally{F.asrBusy=false;schedule()}}

/* ---------- progressi (privati) ---------- */
const docPath=()=>'data/users/'+S.me+'/francais';
function normP(d){const p=Object.assign({v:1,done:{},srs:{},errs:[],mic:'rec'},d||{});if(!p.done||typeof p.done!=='object')p.done={};if(!p.srs||typeof p.srs!=='object')p.srs={};if(!Array.isArray(p.errs))p.errs=[];return p}
function ensureSub(){if(!F.P)F.P=normP(readLocalP());if(!S.db||!S.me||S.me==='ospite'||F.subMe===S.me)return;F.subMe=S.me;
 try{S.db.doc(docPath()).onSnapshot(d=>{if(d.exists){F.P=normP(d.data());writeLocalP()}schedule()},()=>{})}catch(e){}}
function readLocalP(){try{return JSON.parse(localStorage.getItem(LSK+'p:'+(S.me||''))||'null')}catch(e){return null}}
function writeLocalP(){try{localStorage.setItem(LSK+'p:'+(S.me||''),JSON.stringify(F.P))}catch(e){}}
function saveP(){if(!F.P)return;writeLocalP();if(!S.db||!S.me||S.me==='ospite'||S.ro)return;const data=JSON.parse(JSON.stringify(F.P));
 return q('fr',()=>S.db.doc(docPath()).set(data))}

/* ---------- contenuti ---------- */
async function getJSON(p){const k=LSK+'json:'+p;
 try{const r=await fetch(BASE+p,{cache:'no-cache'});if(!r.ok)throw new Error(r.status);const j=await r.json();try{localStorage.setItem(k,JSON.stringify(j))}catch(e){}return j}
 catch(e){const c=localStorage.getItem(k);if(c)return JSON.parse(c);throw e}}
async function load(){if(F.loading||F.idx)return;F.loading=true;F.loadErr=false;
 try{const idx=await getJSON('indice.json');for(const p of idx.pacchetti||[]){try{F.packs[p.id]=await getJSON(p.file)}catch(e){F.loadErr=true}}F.idx=idx}
 catch(e){F.loadErr=true}F.loading=false;schedule()}
function lessons(){const out=[];if(!F.idx)return out;for(const p of F.idx.pacchetti||[]){const pk=F.packs[p.id];if(!pk)continue;for(const l of pk.lezioni||[])out.push(Object.assign({pack:p.id,packTitle:pk.titolo||p.titolo},l))}return out}
const lessonById=id=>lessons().find(l=>l.id===id);
function stepsOf(l){const st=[];(l.esercizi||[]).forEach((e,ei)=>{
 if(e.t==='dial'||e.t==='match')st.push({t:e.t,e,key:l.id+'#'+ei,lid:l.id});
 else (e.items||[]).forEach((it,ii)=>st.push({t:e.t,e,it,key:l.id+'#'+ei+'.'+ii,lid:l.id}))});return st}
function stepByKey(key){const [lid,rest]=key.split('#');const l=lessonById(lid);if(!l||!rest)return null;const [ei,ii]=rest.split('.').map(Number);const e=(l.esercizi||[])[ei];if(!e||e.t==='dial'||!e.items||!e.items[ii])return null;return {t:e.t,e,it:e.items[ii],key,lid}}
function vocabMap(){const m=new Map();for(const l of lessons())for(const v of l.parole||[])m.set(l.id+':'+v.fr,Object.assign({lid:l.id},v));return m}
const dueKeys=()=>{if(!F.P)return [];const t=today(),vm=vocabMap();return Object.entries(F.P.srs).filter(([k,s])=>s.d<=t&&vm.has(k)).map(([k])=>k)};
const errKeys=()=>F.P?[...new Set(F.P.errs.map(e=>e.k))].filter(k=>stepByKey(k)):[];

/* ---------- avvio di una lezione o di un ripasso ---------- */
function newRun(steps,opts){recDrop();return Object.assign({steps,i:0,fb:null,att:0,first:{},tot:0,ok:0,val:'',end:false},opts||{},{st:null})}
function enter(r){const s=r.steps[r.i];r.fb=null;r.att=0;r.val='';r.pickd=[];r.chosen=null;recDrop();
 if(!s)return;
 if(s.t==='qcm')r.ord=shuffle(s.it.opts.map((_,i)=>i));
 if(s.t==='order'){const w=fmt(s.it.fr).split(' ');let sh=shuffle(w.map((t,i)=>({t,i})));if(sh.length>2&&sh.every((x,k)=>x.i===k))sh=sh.reverse();r.tiles=sh}
 if(s.t==='dial'){r.dl={pos:0,log:[],wait:false,hint:false,att:0};dlAdvance(r,true)}
 if(s.t==='dict'||s.t==='listen'||(s.t==='emoji'&&autoVoice()))setTimeout(()=>speak(s.it.fr),250);
 if(s.t==='emoji'||s.t==='listen')r.ord=shuffle(s.it.opts.map((_,i)=>i));
 if(s.t==='spell'){let sh=shuffle([...s.it.fr].map((t,i)=>({t,i})));if(sh.length>2&&sh.map(x=>x.t).join('')===s.it.fr)sh=sh.reverse();r.tiles=sh}
 if(s.t==='match'){const n=s.e.pairs.length;r.m={L:shuffle([...Array(n).keys()]),R:shuffle([...Array(n).keys()]),sel:null,done:new Set(),bad:null,wrong:0}}}
function lineIdx(L,id){const i=L.findIndex(x=>x.id===id);return i<0?L.length:i}
function dlAdvance(r,talk){const d=r.dl,L=r.steps[r.i].e.lines;
 while(d.pos<L.length){const ln=L[d.pos];if(ln.me!==undefined)return;
  d.log.push({k:ln.narr?'narr':'npc',ln});if(talk&&!ln.narr&&ln.fr&&autoVoice())speak(ln.fr);
  if(ln.end){d.pos=L.length;break}d.pos=ln.go?lineIdx(L,ln.go):d.pos+1}}
const autoVoice=()=>!F.P||F.P.voice!=='off';
function grade(r,key,lvl){if(r.first[key])return;r.first[key]=lvl;r.tot++;if(lvl!=='no')r.ok++;
 if(r.mode==='errs'&&lvl!=='no'&&F.P){F.P.errs=F.P.errs.filter(e=>e.k!==key)}
 if(lvl==='no'&&F.P&&!key.includes('@')){F.P.errs=F.P.errs.filter(e=>e.k!==key);F.P.errs.unshift({k:key,at:Date.now()});F.P.errs=F.P.errs.slice(0,40)}}
function markDay(){if(!F.P)return;const t=today();const d=(F.P.days||[]).filter(x=>x>t-90);if(!d.includes(t))d.push(t);F.P.days=d}
function finish(r){r.end=true;recDrop();if(!F.P)F.P=normP(null);markDay();
 if(r.mode==='lesson'){const l=lessonById(r.lid);const sc=r.tot?Math.round(100*r.ok/r.tot):100;const old=F.P.done[r.lid]||{};
  F.P.done[r.lid]={at:Date.now(),last:sc,best:Math.max(sc,old.best||0),n:(old.n||0)+1,ok:r.ok,tot:r.tot};
  let added=0;for(const v of (l&&l.parole)||[]){const k=r.lid+':'+v.fr;if(!F.P.srs[k]){F.P.srs[k]={b:0,d:today()+1};added++}}r.added=added}
 const p=saveP();if(p&&p.then)p.then(ok=>{if(ok)toast(r.mode==='lesson'?'✓ Lezione salvata':'✓ Esercizi salvati')})}

/* ---------- viste ---------- */
VIEWS.francais=()=>{ensureSub();load();if(micMode()==='device')asrCheck();
 const h=F.rev?revView():F.run?(F.run.end?endView(F.run):runView(F.run)):F.les?lessonView():homeView();
 return `<div class="fr-zone">${h}</div>`};

function myName(){try{const m=S.members&&S.members[S.me];return (m&&m.name)||''}catch(e){return ''}}
function weekDots(P){const t=today(),days=new Set(P.days||[]);const dow=(new Date().getDay()+6)%7;const L=['L','M','M','G','V','S','D'];let n=0,h='';
 for(let i=0;i<7;i++){const d=t-dow+i;const on=days.has(d);if(on)n++;h+=`<span class="${on?'on':''} ${d===t?'today':''}" title="${on?'fatto':''}">${L[i]}</span>`}
 return `<div class="fr-week" aria-label="Giorni di francese questa settimana">${h}<small>${n?n+(n===1?' giorno':' giorni')+' di francese questa settimana':'Nessun giorno ancora: oggi è perfetto'}</small></div>`}
function homeView(){
 const ls=lessons();const P=F.P||normP(null);
 const nd=ls.filter(l=>P.done[l.id]).length;const due=dueKeys().length;const errs=errKeys().length;
 const v=frVoice();const nm=myName();const next=ls.find(l=>!P.done[l.id]);
 let list;
 if(!F.idx&&F.loading)list='<p class="empty">Sto prendendo le lezioni… 🥐</p>';
 else if(!ls.length)list=`<p class="empty">${F.loadErr?'Non riesco a scaricare le lezioni. Controlla la rete e riapri la sezione.':'Ancora nessuna lezione.'}</p>`;
 else{let h='',cur='',k=0;
  for(const l of ls){if(l.packTitle!==cur){if(cur)h+='</div>';cur=l.packTitle;h+=`<p class="day" style="margin-top:4px">${esc(cur)}</p><div class="fr-grid">`}
   const d=P.done[l.id];const isNext=next&&next.id===l.id;
   h+=`<button class="fr-tl ${isNext?'next':''}" style="--c:${TILE[k++%TILE.length]}" data-act="fr-les" data-id="${esc(l.id)}"><span class="nb">${esc(l.n||'')}</span><span class="em" aria-hidden="true">${esc(l.emoji||'🇫🇷')}</span><span class="t">${ex(l.titolo)}</span><span class="s">${esc(l.it||'')} · ${esc(l.livello||'')}</span>${d?'<span class="st">FAIT !</span>':isNext?'<span class="st">À TOI !</span>':''}</button>`}
  list=h+'</div>'}
 const m=micMode();
 const asrNote=!SR?'Questo browser non ha il riconoscimento vocale: resta la registrazione.'
  :F.asr==='available'?'Questo telefono riconosce il francese da solo, senza rete.'
  :F.asr==='downloadable'?'Il riconoscimento senza rete si può scaricare (il pacchetto francese).'
  :F.asr==='downloading'?'Sto scaricando il pacchetto francese…':F.asr==='checking'||F.asr===null?'':'Su questo telefono il riconoscimento senza rete non c’è.';
 const opt=(k,t,s)=>`<button data-act="fr-mic" data-m="${k}" aria-pressed="${m===k}"><b>${t}</b><span>${s}</span></button>`;
 const mixN=ls.filter(l=>P.done[l.id]).length;
 return `<div class="fr-hero"><span class="fr-deco" aria-hidden="true">🗼</span><span class="fr-deco2" aria-hidden="true">🥐</span>
  <h1>Bonjour${nm?', <span>'+esc(nm)+'</span>':''}&nbsp;!</h1><p class="lead">${esc(pick(HELLO))}</p>
  <p class="fr-emojis" aria-hidden="true">🥖 🧀 🍷 🎨 🚲 🌻 🥐 ☕</p>${weekDots(P)}</div>
 <div class="cols">
  <div class="stack"><div class="card tri"><h3><span class="fr-flag3" aria-hidden="true"><i></i><i></i><i></i></span> Les leçons <span class="n">${ls.length?nd+' di '+ls.length:''}</span></h3>${list}</div></div>
  <div class="stack">
   <div class="card tri"><h3>Per oggi</h3>
    <button class="fr-big-act" style="--c:#f7e39a" data-act="fr-rev" ${due?'':'disabled'}><span class="em" aria-hidden="true">🃏</span><span><b>${due?'Ripasso: '+due+(due===1?' parola':' parole'):'Ripasso'}</b><span>${due?'Le parole che stanno per scappare.':Object.keys(P.srs).length?'Per oggi niente: le parole tornano al momento giusto.':'Le parole delle lezioni finite arrivano qui il giorno dopo.'}</span></span></button>
    <button class="fr-big-act" style="--c:#d6ccf2" data-act="fr-mix" ${mixN?'':'disabled'}><span class="em" aria-hidden="true">🎲</span><span><b>Mélange</b><span>${mixN?'Dieci esercizi a sorpresa dalle lezioni fatte.':'Si sblocca con la prima lezione finita.'}</span></span></button>
    ${errs?`<button class="fr-big-act" style="--c:#ffd0d4" data-act="fr-errs"><span class="em" aria-hidden="true">💪</span><span><b>Da rifare: ${errs}</b><span>Gli esercizi non riusciti al primo colpo. Azzeccati, spariscono.</span></span></button>`:''}
   </div>
   <div class="card tri"><h3>🔊 Voce e microfono</h3>
    <p class="small" style="margin-bottom:8px">${v?'Voce francese: <b>'+esc(v.name)+'</b>.':'<b>Manca una voce francese.</b> Su Android: Impostazioni › Sistema › Lingue › Output sintesi vocale › motore Google › installa «Français (France)».'}</p>
    <div class="row2" style="margin-bottom:12px"><button class="btn ghost" data-act="fr-say" data-t="Bonjour${nm?' '+esc(nm):''} ! On commence ?">${I_SPK} Prova la voce</button><button class="btn ghost" data-act="fr-auto" aria-pressed="${autoVoice()}">${autoVoice()?'Lettura automatica: sì':'Lettura automatica: no'}</button></div>
    <div class="fr-radio" role="group" aria-label="Uso del microfono">
     ${opt('rec','🎙️ Solo registrazione','Ti registri e ti riascolti accanto alla voce di esempio. La registrazione resta sul telefono e sparisce quando passi all’esercizio dopo.')}
     ${opt('device','📱 Controllo automatico, solo sul telefono','Pippi ascolta e ti dice cosa ha capito, ma solo se il telefono riconosce il francese da sé, senza mandare la voce fuori.')}
     ${opt('cloud','☁️ Controllo automatico anche tramite Google','Funziona su ogni Android, ma la voce viene mandata ai server di Google per essere trascritta.')}
    </div>
    ${asrNote?`<p class="muted small" style="margin-top:8px">${asrNote}</p>`:''}
    ${m==='device'&&F.asr==='downloadable'?'<div class="row2" style="margin-top:8px"><button class="btn ghost" data-act="fr-install">Scarica il francese sul telefono</button></div>':''}
   </div>
   <div class="card tri"><h3>💡 Un consiglio</h3><p class="small">Per scrivere gli accenti senza fatica aggiungi la tastiera francese: Gboard › Lingue › Aggiungi tastiera › Français. Negli esercizi trovi comunque i tasti <b>é è à ç</b> sotto la casella.</p></div>
  </div>
 </div>`}

function lessonView(){const l=lessonById(F.les);if(!l){F.les=null;return homeView()}
 const d=F.P&&F.P.done[l.id];const k=lessons().findIndex(x=>x.id===l.id);
 const types=[...new Set((l.esercizi||[]).map(e=>e.t))];
 return `<div class="row2" style="margin-bottom:10px"><button class="btn ghost" data-act="fr-home">← Tutte le lezioni</button></div>
 <div class="fr-hero" style="background:linear-gradient(135deg,${TILE[k%TILE.length]} 0%,#fffdf8 70%)"><span class="fr-deco" aria-hidden="true" style="font-size:56px">${esc(l.emoji||'🇫🇷')}</span>
  <h1>${ex(l.titolo)}</h1><p class="lead">${esc(l.it||'')}${l.livello?' · '+esc(l.livello):''}${l.durata?' · circa '+esc(l.durata)+' minuti':''}</p>
  <div class="row2">${types.map(t=>KIND[t]?`<span class="fr-pill" style="--c:${KIND[t][2]}"><b aria-hidden="true">${KIND[t][0]}</b>${KIND[t][1]}</span>`:'').join('')}</div></div>
 <div class="cols">
  <div class="stack">
   <div class="card tri"><h3>📝 In breve</h3>${(l.spiegazione||[]).map(p=>`<p style="margin-bottom:8px">${ex(p)}</p>`).join('')}
    <div class="row2" style="margin-top:12px"><button class="btn quartz" data-act="fr-start" data-id="${esc(l.id)}">${d?'Rifai la lezione':'C’est parti !'}</button></div></div>
  </div>
  <div class="stack"><div class="card tri"><h3>🔤 Parole e frasi <span class="n">${(l.parole||[]).length}</span></h3>
   <ul class="fr-voc">${(l.parole||[]).map(v=>`<li><button class="fr-ic" data-act="fr-say" data-t="${esc(v.fr)}" aria-label="Ascolta ${esc(v.fr)}">${I_SPK}</button><b>${ex(v.fr)}</b><span>${esc(v.it)}</span></li>`).join('')}</ul></div></div>
 </div>`}

function topBar(r){const s=r.steps[r.i];const pct=Math.round(100*r.i/Math.max(1,r.steps.length));const K=KIND[s.t]||['','',''];
 const title=r.mode==='errs'?'💪 Da rifare':r.mode==='mix'?'🎲 Mélange':(lessonById(r.lid)||{}).titolo||'';
 return `<div class="fr-top"><button class="xb" data-act="fr-exit" style="padding-left:0">← Esci</button><span class="muted small">${ex(title)} · ${r.i+1}/${r.steps.length}</span><span class="fr-pill" style="--c:${K[2]};margin-left:auto"><b aria-hidden="true">${K[0]}</b>${K[1]}</span></div><div class="fr-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>`}

function runView(r){const s=r.steps[r.i];if(!s){finish(r);return endView(r)}
 const body=s.t==='dial'?dialHTML(r,s):s.t==='qcm'?qcmHTML(r,s):(s.t==='order'||s.t==='spell')?orderHTML(r,s):s.t==='say'?sayHTML(r,s):(s.t==='emoji'||s.t==='listen')?pickHTML(r,s):s.t==='genre'?genreHTML(r,s):s.t==='vf'?vfHTML(r,s):s.t==='match'?matchHTML(r,s):inputHTML(r,s);
 return topBar(r)+`<div class="card tri" style="max-width:720px">${body}</div>`}

function fbHTML(fb){if(!fb)return '';
 const h=fb.lvl==='ok'?(fb.praise||'Giusto! ✨'):fb.lvl==='quasi'?'Quasi! 🤏':'Non ancora 💪';
 const right=fb.lvl!=='ok'&&fb.right?`<p class="fr-right">${fb.html||ex(shown(fb.right))} ${!fb.right.includes('*')&&!fb.nosay?`<button class="fr-ic" data-act="fr-say" data-t="${esc(fb.right)}" aria-label="Ascolta la soluzione">${I_SPK}</button>`:''}</p>`:'';
 return `<div class="fr-fb ${fb.lvl}" role="status"><span class="h">${esc(h)}</span>${fb.msg?`<p>${ex(fb.msg)}</p>`:''}${right}${fb.why?`<p class="fr-why">${ex(fb.why)}</p>`:''}</div>`}
const accBar=id=>`<div class="fr-acc" aria-label="Lettere francesi">${['é','è','à','ç','ê','ù','ô','î','û','ë','œ','«','»'].map(c=>`<button type="button" class="fr-k" data-act="fr-k" data-c="${c}" data-for="${id}">${c}</button>`).join('')}</div>`;
function nextBtns(r,canRetry){return `<div class="fr-acts">${canRetry?'<button class="btn ghost" data-act="fr-retry">Riprova</button>':''}<button class="btn pri" data-act="fr-next">${r.i+1>=r.steps.length?'Fine':'Avanti'}</button></div>`}
const inputAttrs='autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" lang="fr"';
function micBtn(id){return asrUsable()?`<button type="button" class="fr-ic ${F.asrBusy?'on':''}" data-act="fr-listen" data-for="${id}" aria-label="Detta la risposta">${I_MIC}</button>`:''}

function inputHTML(r,s){const it=s.it,id='fr-a-'+r.i+'-'+r.att;let head='';
 if(s.t==='fill')head=`<p class="fr-sent">${ex(it.s).replace(/___/g,'<span class="fr-blank">…</span>')}</p>${it.it?`<p class="fr-sub">${esc(it.it)}</p>`:''}`;
 if(s.t==='tr')head=`<p class="fr-q">${esc(it.it)}</p>`;
 if(s.t==='dict')head=`<div class="row2" style="margin:4px 0 12px"><button class="btn ghost" data-act="fr-say" data-t="${esc(it.fr)}">${I_SPK} Ascolta</button><button class="btn ghost" data-act="fr-say" data-t="${esc(it.fr)}" data-s="1">Piano</button></div>${frVoice()||('speechSynthesis' in window)?'':'<p class="banner">Manca la voce del telefono: questo esercizio si può saltare.</p>'}`;
 const done=!!r.fb;
 return `<p class="fr-kind" style="margin-bottom:2px">${esc(s.e.consegna||'')}</p>${head}
 <form data-form="fr-check" class="fr-in"><input id="${id}" ${inputAttrs} ${done?'readonly':''} value="${esc(done?r.val:'')}" placeholder="${s.t==='fill'?'La parola che manca':'Scrivi in francese'}" aria-label="Risposta">${done?'':micBtn(id)}</form>
 ${done?'':accBar(id)}
 ${done?fbHTML(r.fb)+nextBtns(r,r.fb.lvl==='no'&&r.att<1):`<div class="fr-acts"><button class="btn pri" data-act="fr-check">Controlla</button><button class="btn ghost" data-act="fr-dunno">Non lo so</button></div>`}`}

function qcmHTML(r,s){const it=s.it,ch=r.chosen;
 return `<p class="fr-kind" style="margin-bottom:2px">${esc(s.e.consegna||'')}</p><p class="fr-q">${ex(it.q)}</p>
 <div class="fr-opts">${r.ord.map(i=>{const cls=ch==null?'':i===it.a?'ok':i===ch?'no':'';return `<button class="fr-opt ${cls}" data-act="fr-qcm" data-i="${i}" ${ch!=null?'disabled':''}>${ex(it.opts[i])}</button>`}).join('')}</div>
 ${r.fb?fbHTML(r.fb)+nextBtns(r,false):''}`}

function orderHTML(r,s){const used=new Set(r.pickd);const sp=s.t==='spell';
 return `<p class="fr-kind" style="margin-bottom:2px">${esc(s.e.consegna||'Rimetti in ordine')}</p>${s.it.it?`<p class="fr-q">${esc(s.it.it)}</p>`:''}
 <div class="fr-tiles" aria-label="La tua frase">${r.pickd.map((k,j)=>`<button class="fr-tile" data-act="fr-untile" data-j="${j}" ${r.fb?'disabled style="opacity:1"':''}>${esc(r.tiles[k].t)}</button>`).join('')||`<span class="muted small" style="align-self:center;padding-left:4px">${sp?'Tocca le lettere qui sotto, in ordine':'Tocca le parole qui sotto, in ordine'}</span>`}</div>
 ${r.fb?'':`<div class="fr-pool">${r.tiles.map((x,k)=>`<button class="fr-tile" data-act="fr-tile" data-k="${k}" ${used.has(k)?'disabled':''}>${esc(x.t)}</button>`).join('')}</div>`}
 ${r.fb?fbHTML(r.fb)+nextBtns(r,r.fb.lvl==='no'&&r.att<1):`<div class="fr-acts"><button class="btn pri" data-act="${sp?'fr-spell':'fr-order'}" ${r.pickd.length===r.tiles.length?'':'disabled'}>Controlla</button>${r.pickd.length?'<button class="btn ghost" data-act="fr-clear">Ricomincia</button>':''}</div>`}`}

function sayHTML(r,s){const it=s.it,key=s.key,rec=F.rec&&F.rec.key===key?F.rec:null;const auto=asrUsable();
 return `<p class="fr-kind" style="margin-bottom:2px">${esc(s.e.consegna||'Ascolta e ripeti')}</p><p class="fr-sent">${ex(it.fr)}</p>${it.it?`<p class="fr-sub">${esc(it.it)}</p>`:''}
 ${it.tip?`<p class="fr-tip">${ex(it.tip)}</p>`:''}
 <div class="row2" style="margin-top:12px"><button class="fr-ic big" data-act="fr-say" data-t="${esc(it.fr)}">${I_SPK} Esempio</button><button class="fr-ic big" data-act="fr-say" data-t="${esc(it.fr)}" data-s="1">Piano</button></div>
 <div class="row2" style="margin-top:8px">${auto?`<button class="fr-ic big ${F.asrBusy?'on':''}" data-act="fr-try">${I_MIC} ${F.asrBusy?'Ti ascolto…':'Prova a dirla'}</button>`:''}
  <button class="fr-ic big ${rec&&rec.on?'on':''}" data-act="fr-rec" data-k="${esc(key)}">${rec&&rec.on?I_STOP+' Ferma':I_MIC+(rec&&rec.url?' Registrati di nuovo':' Registrati')}</button>
  ${rec&&rec.url?`<button class="fr-ic big" data-act="fr-play">${I_PLAY} Riascoltati</button>`:''}</div>
 ${r.fb?fbHTML(r.fb):''}
 <div class="fr-acts"><button class="btn pri" data-act="fr-next">${r.i+1>=r.steps.length?'Fine':'Avanti'}</button></div>`}

/* ---------- esercizi nuovi: indovina, ascolta e capisci, un/une, lettere, vero o falso, abbina ---------- */
function pickHTML(r,s){const it=s.it,ch=r.chosen;const emo=s.t==='emoji';
 const head=emo?`<p class="fr-word">${ex(it.fr)} ${sayBtns(it.fr)}</p>`
  :`<div class="row2" style="margin:4px 0 14px"><button class="fr-ic big" data-act="fr-say" data-t="${esc(it.fr)}">${I_SPK} Ascolta</button><button class="fr-ic big" data-act="fr-say" data-t="${esc(it.fr)}" data-s="1">Piano</button></div><p class="fr-q" style="font-size:18px">Che cosa vuol dire?</p>`;
 const btn=i=>{const cls=ch==null?'':i===it.a?'ok':i===ch?'no':'';return `<button class="${emo?'':'fr-opt'} ${cls}" data-act="fr-pickx" data-i="${i}" ${ch!=null?'disabled':''} ${emo?'aria-label="'+esc(it.opts[i])+'"':''}>${esc(it.opts[i])}</button>`};
 return `<p class="fr-kind" style="margin-bottom:6px">${esc(s.e.consegna||'')}</p>${head}<div class="${emo?'fr-emo':'fr-opts'}">${r.ord.map(btn).join('')}</div>${r.fb?fbHTML(r.fb)+nextBtns(r,false):''}`}
function genreHTML(r,s){const it=s.it,ch=r.chosen;
 return `<p class="fr-kind" style="margin-bottom:6px">${esc(s.e.consegna||'Un o une?')}</p><p class="fr-word"><span style="color:var(--soft)">___</span> ${ex(it.w)}</p>${it.it?`<p class="fr-sub">${esc(it.it)}</p>`:''}
 <div class="fr-gen"><button class="m ${ch==='m'&&it.g==='m'?'ok':''}" data-act="fr-gen" data-g="m" ${ch&&ch!=='m'?'disabled':ch?'disabled style="opacity:1"':''}>un</button><button class="f ${ch==='f'&&it.g==='f'?'ok':''}" data-act="fr-gen" data-g="f" ${ch&&ch!=='f'?'disabled':ch?'disabled style="opacity:1"':''}>une</button></div>
 ${r.fb?fbHTML(r.fb)+nextBtns(r,false):''}`}
function vfHTML(r,s){const it=s.it,ch=r.chosen;
 return `<p class="fr-kind" style="margin-bottom:6px">${esc(s.e.consegna||'Leggi e rispondi')}</p><div class="fr-text">${ex(s.e.testo)}<div class="fr-bt" style="margin-top:6px">${sayBtns(s.e.testo)}${s.e.it?`<details><summary>traduzione</summary>${esc(s.e.it)}</details>`:''}</div></div>
 <p class="fr-q">${esc(it.s)}</p>
 <div class="fr-vf"><button class="v ${ch===true?'pick':''}" data-act="fr-vf" data-v="1" ${ch!=null?'disabled':''}>Vrai · vero</button><button class="f ${ch===false?'pick':''}" data-act="fr-vf" data-v="0" ${ch!=null?'disabled':''}>Faux · falso</button></div>
 ${r.fb?fbHTML(r.fb)+nextBtns(r,false):''}`}
function matchHTML(r,s){const m=r.m,P=s.e.pairs;
 const b=(side,i)=>{const done=m.done.has(i);const sel=m.sel&&m.sel.side===side&&m.sel.i===i;const bad=m.bad&&m.bad.side===side&&m.bad.i===i;
  const col=done?TILE[[...m.done].indexOf(i)%TILE.length]:'';
  return `<button class="${done?'done':''} ${sel?'sel':''} ${bad?'bad':''}" ${done?`style="--c:${col}"`:''} data-act="fr-m" data-side="${side}" data-i="${i}" ${done?'disabled':''}>${side==='l'?ex(P[i].fr):esc(P[i].it)}</button>`};
 return `<p class="fr-kind" style="margin-bottom:6px">${esc(s.e.consegna||'Abbina le coppie')}</p><p class="fr-q" style="font-size:18px">Tocca una parola francese e poi la sua traduzione.</p>
 <div class="fr-match"><div class="l">${m.L.map(i=>b('l',i)).join('')}</div><div class="r">${m.R.map(i=>b('r',i)).join('')}</div></div>
 ${r.fb?fbHTML(r.fb)+nextBtns(r,false):''}`}

function bubble(e){const ln=e.ln||{};
 if(e.k==='narr')return `<p class="fr-narr">${esc(ln.narr)}</p>`;
 if(e.k==='npc')return `<div class="fr-b npc"><span class="who"><span class="fr-av" aria-hidden="true">${AV[ln.who]||'🙂'}</span>${esc(ln.who||'')}</span><span class="fr">${ex(ln.fr)}</span><div class="fr-bt">${sayBtns(ln.fr)}${ln.it?`<details><summary>traduzione</summary>${esc(ln.it)}</details>`:''}</div></div>`;
 const fb=e.fb;let fx='';
 if(fb&&fb.lvl==='ok')fx=`<span class="fx">✓ ${esc(fb.praise||'')}</span>`;
 else if(fb&&fb.lvl==='quasi')fx=`<span class="fx">≈ ${fb.msg?ex(fb.msg)+' ':''}${fb.right&&!fb.right.includes('*')?'<b>'+ex(fb.right)+'</b>':''}</span>`;
 else if(fb&&fb.lvl==='no')fx=`<span class="fx">${fb.msg?ex(fb.msg):'Si dice meglio così.'}</span>`;
 return `<div class="fr-b me">${e.shown?'<span class="who">Si poteva dire</span>':''}<span class="fr">${fb&&fb.lvl==='no'?'<s>'+ex(e.text)+'</s>':ex(e.text)}</span>${fx}</div>`}

function dialHTML(r,s){const d=r.dl,L=s.e.lines;
 let h=`<p class="fr-q" style="margin-bottom:2px">${ex(s.e.titolo||'Dialogo')}</p>${s.e.scena?`<p class="fr-sub">${esc(s.e.scena)}</p>`:''}<div class="fr-chat">${d.log.map(bubble).join('')}</div>`;
 if(d.pos>=L.length)return h+`<div class="fr-fb ok"><span class="h">Dialogo finito!</span><p>Puoi riascoltare le battute toccando ${I_SPK.replace('<svg','<svg style="width:16px;height:16px;vertical-align:-3px"')}.</p></div>`+nextBtns(r,false);
 const ln=L[d.pos];
 if(d.wait){const fb=d.fb;return h+`<div class="fr-turn"><span class="tw">${esc(ln.me)}</span>${fbHTML(fb)}<div class="fr-acts"><button class="btn ghost" data-act="fr-dretry">Riprova</button><button class="btn pri" data-act="fr-dshow">${ln.ch?'Continua':'Va bene, continua'}</button></div></div>`}
 if(ln.ch)return h+`<div class="fr-turn"><span class="tw">${esc(ln.me)}</span><div class="fr-opts" style="margin-top:10px">${(d.ord||[]).map(i=>`<button class="fr-opt" data-act="fr-dch" data-i="${i}">${ex(ln.ch[i].fr||ln.ch[i].t)}</button>`).join('')}</div></div>`;
 const id='fr-d-'+r.i+'-'+d.pos+'-'+d.att;
 return h+`<div class="fr-turn"><span class="tw">${esc(ln.me)}</span>${d.hint?`<p class="fr-tip" style="margin-top:6px">${ex(ln.hint||hintOf(ln))}</p>`:''}
  <form data-form="fr-dsay" class="fr-in" style="margin-top:10px"><input id="${id}" ${inputAttrs} placeholder="Rispondi in francese" aria-label="La tua battuta">${micBtn(id)}</form>${accBar(id)}
  <div class="fr-acts"><button class="btn pri" data-act="fr-dsay">Rispondi</button>${d.hint?'':'<button class="btn ghost" data-act="fr-hint">Un aiuto</button>'}<button class="btn ghost" data-act="fr-dskip">Non so</button></div></div>`}
function hintOf(ln){const a=shown((ln.ok||[])[0]||'');const w=a.split(' ');return w.slice(0,Math.max(1,Math.ceil(w.length/3))).join(' ')+'…'}
function prepTurn(r){const d=r.dl,L=r.steps[r.i].e.lines,ln=L[d.pos];d.hint=false;if(ln&&ln.ch)d.ord=shuffle(ln.ch.map((_,i)=>i))}

function endView(r){const sc=r.tot?Math.round(100*r.ok/r.tot):100;const l=r.mode==='lesson'?lessonById(r.lid):null;const ls=lessons();const nx=l?ls[ls.findIndex(x=>x.id===l.id)+1]:null;
 const em=sc>=90?'🏆':sc>=70?'🥐':sc>=50?'🌻':'💪';const tit=sc>=90?'Magnifique !':sc>=70?'Bravo !':sc>=50?'Bien joué !':'Courage !';
 const msg=sc>=90?'Splendido. Si sente che il francese c\u2019è.':sc>=70?'Molto bene! Qualcosa da limare, ma la strada è giusta.':sc>=50?'Buon lavoro: gli esercizi sbagliati ti aspettano in «Da rifare».':'Era tosta. Rifarla domani fa miracoli.';
 const lab=r.mode==='lesson'?'Lezione finita':r.mode==='mix'?'Mélange finito':'Esercizi finiti';
 return `<div class="card tri" style="max-width:720px"><div class="fr-end"><div class="em" aria-hidden="true">${em}</div><h2>${tit}</h2><p class="fr-kind">${lab}</p><p class="fr-score" style="margin:12px 0 4px">${r.ok} su ${r.tot}</p><p class="muted">al primo colpo</p><p style="margin-top:14px">${esc(msg)}</p>${r.added?`<p class="muted small" style="margin-top:6px">🃏 ${r.added} parole nuove entrano nel ripasso da domani.</p>`:''}</div>
 <div class="fr-acts" style="justify-content:center">${l?`<button class="btn ghost" data-act="fr-start" data-id="${esc(l.id)}">Rifalla</button>`:''}${nx?`<button class="btn quartz" data-act="fr-les" data-id="${esc(nx.id)}">${esc(nx.emoji||'')} Prossima: ${ex(nx.titolo)}</button>`:''}<button class="btn pri" data-act="fr-home">Torna alle lezioni</button></div></div>`}

function revView(){const v=F.rev;if(v.i>=v.cards.length)return `<div class="card tri" style="max-width:560px"><div class="fr-flash"><div style="font-size:56px" aria-hidden="true">🃏</div><p class="fr-kind">Ripasso finito</p><p class="fr-score" style="margin:10px 0">${v.ok} su ${v.n}</p><p>${v.ok===v.n?'Tutte! Ci rivediamo nei prossimi giorni.':'Quelle che non ricordavi tornano domani.'}</p></div><div class="fr-acts" style="justify-content:center"><button class="btn pri" data-act="fr-home">Fatto</button></div></div>`;
 const c=v.cards[v.i];const pct=Math.round(100*v.i/v.cards.length);
 return `<div class="fr-top"><button class="xb" data-act="fr-home" style="padding-left:0">← Esci</button><span class="fr-pill" style="--c:#f7e39a;margin-left:auto"><b aria-hidden="true">🃏</b>Ripasso · ${v.i+1} di ${v.cards.length}</span></div><div class="fr-prog"><i style="width:${pct}%"></i></div>
 <div class="card tri" style="max-width:560px"><div class="fr-flash"><p class="x">Come si dice… 🤔</p><p class="w">${esc(c.it)}</p>
 ${v.show?`<p class="w" style="color:var(--leccio)">${ex(c.fr)}</p><div class="row2" style="justify-content:center">${sayBtns(c.fr)}</div>`:''}</div>
 <div class="fr-acts" style="justify-content:center">${v.show?'<button class="btn ghost" data-act="fr-know" data-y="0">Ancora no</button><button class="btn sun" data-act="fr-know" data-y="1">La sapevo</button>':'<button class="btn pri" data-act="fr-show">Mostra</button>'}</div></div>`}

/* ---------- azioni ---------- */
const cur=()=>F.run&&F.run.steps[F.run.i];
function inputVal(){const el=document.querySelector('#view .fr-in input');return el?el.value:''}
function doCheck(){const r=F.run,s=cur();if(!r||!s||r.fb)return;const v=inputVal();
 let fb=null;
 if(s.t==='fill')fb=check(v,s.it.a,s.it.err);
 else if(s.t==='tr')fb=check(v,s.it.a,s.it.err);
 else if(s.t==='dict')fb=check(v,[s.it.fr],s.it.err);
 if(!fb){toast('Scrivi qualcosa, anche a metà: va bene sbagliare.');return}
 finishStep(r,s,fb,v)}
function finishStep(r,s,fb,v){r.val=v;if(fb.lvl==='ok')fb.praise=pick(PRAISE)+' '+pick(YAY);fb.why=fb.why||(s.it||{}).why;r.fb=fb;grade(r,s.key,fb.lvl);
 if(fb.lvl!=='no'&&(s.t==='tr'||s.t==='dict'||s.t==='order')&&autoVoice())speak(fb.right&&!fb.right.includes('*')?fb.right:(s.it.fr||''));render()}

Object.assign(ACT,{
 'fr-home':()=>{F.les=null;F.run=null;F.rev=null;recDrop();render();window.scrollTo(0,0)},
 'fr-les':el=>{F.les=el.dataset.id;F.run=null;F.rev=null;render();window.scrollTo(0,0)},
 'fr-start':el=>{const l=lessonById(el.dataset.id);if(!l)return;F.les=l.id;F.run=newRun(stepsOf(l),{mode:'lesson',lid:l.id});enter(F.run);render();window.scrollTo(0,0)},
 'fr-errs':()=>{const st=errKeys().slice(0,15).map(stepByKey).filter(Boolean);if(!st.length)return;F.run=newRun(st,{mode:'errs'});enter(F.run);render();window.scrollTo(0,0)},
 'fr-exit':()=>{const r=F.run;F.run=null;recDrop();if(r&&r.tot)saveP();if(r&&r.mode==='errs')F.les=null;render();window.scrollTo(0,0)},
 'fr-say':el=>{if(!speak(el.dataset.t,el.dataset.s==='1'))toast('Questo telefono non ha la sintesi vocale.')},
 'fr-auto':()=>{F.P=F.P||normP(null);F.P.voice=autoVoice()?'off':'on';saveP();render()},
 'fr-mic':el=>{F.P=F.P||normP(null);F.P.mic=el.dataset.m;saveP();if(el.dataset.m!=='rec'&&!SR)toast('Questo browser non ha il riconoscimento vocale.');if(el.dataset.m==='device')asrCheck();render()},
 'fr-install':async()=>{if(!SR||!SR.install)return;F.asr='downloading';render();let ok=false;try{ok=await SR.install({langs:['fr-FR'],processLocally:true})}catch(e){}F.asr='retry';await asrCheck();toast(ok?'✓ Francese scaricato sul telefono':'Il download non è riuscito: riprova con il Wi-Fi.')},
 'fr-k':el=>{const i=document.getElementById(el.dataset.for);if(!i||i.readOnly)return;const a=i.selectionStart??i.value.length,b=i.selectionEnd??a;i.value=i.value.slice(0,a)+el.dataset.c+i.value.slice(b);i.dataset.dirty='1';i.focus();try{i.setSelectionRange(a+1,a+1)}catch(e){}},
 'fr-check':()=>doCheck(),
 'fr-dunno':()=>{const r=F.run,s=cur();if(!r||r.fb)return;const right=s.t==='dict'?s.it.fr:(s.t==='fill'||s.t==='tr')?s.it.a[0]:'';finishStep(r,s,{lvl:'no',right,msg:'Ecco la risposta: la prossima volta la sai.'},'')},
 'fr-retry':()=>{const r=F.run;if(!r)return;r.fb=null;r.att++;r.val='';r.pickd=[];r.chosen=null;render()},
 'fr-next':()=>{const r=F.run;if(!r)return;if(r.i+1>=r.steps.length){finish(r);render();window.scrollTo(0,0);return}r.i++;enter(r);render();window.scrollTo(0,0)},
 'fr-qcm':el=>{const r=F.run,s=cur();if(!r||r.chosen!=null)return;const i=+el.dataset.i;r.chosen=i;const ok=i===s.it.a;finishStep(r,s,{lvl:ok?'ok':'no',right:ok?'':s.it.opts[s.it.a],nosay:true},'')},
 'fr-tile':el=>{const r=F.run;if(!r||r.fb)return;const k=+el.dataset.k;if(!r.pickd.includes(k))r.pickd.push(k);render()},
 'fr-untile':el=>{const r=F.run;if(!r||r.fb)return;r.pickd.splice(+el.dataset.j,1);render()},
 'fr-clear':()=>{const r=F.run;if(r&&!r.fb){r.pickd=[];render()}},
 'fr-order':()=>{const r=F.run,s=cur();if(!r||r.fb)return;const v=r.pickd.map(k=>r.tiles[k].t).join(' ');const fb=check(v,[s.it.fr].concat(s.it.alt||[]));
  if(fb.lvl==='quasi')fb.lvl='no';finishStep(r,s,fb,v)},
 'fr-rec':el=>recToggle(el.dataset.k),
 'fr-play':()=>{if(F.rec&&F.rec.url){const a=new Audio(F.rec.url);a.play().catch(()=>toast('Non riesco a riprodurre la registrazione.'))}},
 'fr-try':async()=>{const r=F.run,s=cur();if(!r||s.t!=='say')return;const alts=await hear();if(!alts)return;if(!alts.length){toast('Non ho sentito niente: riprova.');return}
  let best=null;for(const a of alts){const fb=check(a,[s.it.fr]);if(!best||rank(fb)>rank(best.fb))best={a,fb}}
  const fb=best.fb;fb.msg=(fb.lvl==='ok'?'':'Ho capito: «'+best.a+'». ')+(fb.lvl==='quasi'&&fb.msg?fb.msg:fb.lvl==='no'?'Le parole evidenziate sono quelle da curare.':'');
  if(fb.lvl==='ok')fb.msg='Ho capito proprio: «'+best.a+'».';fb.praise=pick(PRAISE);r.fb=fb;grade(r,s.key+'@say',fb.lvl);render()},
 'fr-listen':async el=>{const id=el.dataset.for;const alts=await hear();if(!alts||!alts.length)return;const i=document.getElementById(id);if(i){i.value=alts[0];i.dataset.dirty='1';i.focus()}},
 'fr-pickx':el=>{const r=F.run,s=cur();if(!r||r.chosen!=null)return;const i=+el.dataset.i;r.chosen=i;const ok=i===s.it.a;
  if(s.t==='emoji'&&autoVoice())speak(s.it.fr);
  finishStep(r,s,{lvl:ok?'ok':'no',right:ok?'':s.it.opts[s.it.a],nosay:true,msg:s.t==='listen'?'Diceva: «'+s.it.fr+'»':''},'')},
 'fr-gen':el=>{const r=F.run,s=cur();if(!r||r.chosen!=null)return;const g=el.dataset.g;r.chosen=g;const art=(s.it.g==='m'?'un ':'une ')+s.it.w;if(autoVoice())speak(art);
  finishStep(r,s,{lvl:g===s.it.g?'ok':'no',right:g===s.it.g?'':art,msg:g===s.it.g?'«'+art+'»':(s.it.g==='m'?'È maschile.':'È femminile.')},'')},
 'fr-vf':el=>{const r=F.run,s=cur();if(!r||r.chosen!=null)return;const v=el.dataset.v==='1';r.chosen=v;const ok=v===!!s.it.v;
  finishStep(r,s,{lvl:ok?'ok':'no',right:'',msg:s.it.why||(ok?'':'Era '+(s.it.v?'vero':'falso')+'.')},'')},
 'fr-spell':()=>{const r=F.run,s=cur();if(!r||r.fb)return;const v=r.pickd.map(k=>r.tiles[k].t).join('');const ok=v===s.it.fr;
  finishStep(r,s,{lvl:ok?'ok':'no',right:ok?'':s.it.fr,msg:ok?'«'+s.it.fr+'»: '+(s.it.it||''):''},v);if(ok&&autoVoice())speak(s.it.fr)},
 'fr-m':el=>{const r=F.run,s=cur();if(!r||!r.m||r.fb)return;const m=r.m,side=el.dataset.side,i=+el.dataset.i;if(m.done.has(i))return;m.bad=null;
  if(side==='l'&&autoVoice())speak(s.e.pairs[i].fr);
  if(!m.sel||m.sel.side===side){m.sel={side,i};render();return}
  if(m.sel.i===i){m.done.add(i);m.sel=null}else{m.wrong++;m.bad={side,i};m.sel=null}
  if(m.done.size===s.e.pairs.length){const w=m.wrong;finishStep(r,s,{lvl:w===0?'ok':w<=2?'quasi':'no',right:'',msg:w===0?'Tutte giuste al primo colpo!':w===1?'Un solo scambio: quasi perfetto.':w+' scambi: ripassale con calma.'},'');return}
  render()},
 'fr-mix':()=>{const ls=lessons().filter(l=>F.P&&F.P.done[l.id]);let st=[];for(const l of ls)st=st.concat(stepsOf(l).filter(x=>x.t!=='dial'&&x.t!=='say'));
  st=shuffle(st).slice(0,10);if(!st.length)return;F.run=newRun(st,{mode:'mix'});enter(F.run);render();window.scrollTo(0,0)},
 // dialogo
 'fr-hint':()=>{const r=F.run;if(r&&r.dl){r.dl.hint=true;render()}},
 'fr-dsay':()=>{const r=F.run,s=cur();if(!r||!r.dl)return;const d=r.dl,ln=s.e.lines[d.pos];if(!ln||ln.ch)return;const v=inputVal();const fb=check(v,ln.ok,ln.err);
  if(!fb){toast('Scrivi la tua battuta, anche solo un pezzo.');return}
  const key=s.key+'@'+d.pos;
  if(fb.lvl==='no'){d.wait=true;d.fb=fb;d.tried=v;grade(r,key,'no');render();return}
  fb.praise=pick(PRAISE);grade(r,key,fb.lvl);d.log.push({k:'me',text:v,fb});d.pos=ln.go?lineIdx(s.e.lines,ln.go):d.pos+1;d.att=0;dlAdvance(r,true);prepTurn(r);render()},
 'fr-dskip':()=>{const r=F.run,s=cur();if(!r||!r.dl)return;const d=r.dl,ln=s.e.lines[d.pos];grade(r,s.key+'@'+d.pos,'no');d.wait=true;d.fb={lvl:'no',right:(ln.ok||[])[0],msg:'Si poteva rispondere così:'};render()},
 'fr-dretry':()=>{const r=F.run;if(!r||!r.dl)return;const d=r.dl;d.wait=false;d.fb=null;d.att++;render()},
 'fr-dshow':()=>{const r=F.run,s=cur();if(!r||!r.dl)return;const d=r.dl,L=s.e.lines,ln=L[d.pos];
  if(ln.ch){const good=ln.ch.find(c=>!c.msg)||ln.ch[0];d.log.push({k:'me',text:good.fr||good.t,shown:true});d.pos=good.go?lineIdx(L,good.go):d.pos+1}
  else{const right=(d.fb&&d.fb.right)||(ln.ok||[])[0]||'';d.log.push({k:'me',text:shown(right),shown:true});if(!right.includes('*')&&autoVoice())speak(right);d.pos=ln.go?lineIdx(L,ln.go):d.pos+1}
  d.wait=false;d.fb=null;d.att=0;dlAdvance(r,true);prepTurn(r);render()},
 'fr-dch':el=>{const r=F.run,s=cur();if(!r||!r.dl)return;const d=r.dl,L=s.e.lines,ln=L[d.pos],c=ln.ch[+el.dataset.i];const key=s.key+'@'+d.pos;
  if(c.msg){grade(r,key,'no');d.wait=true;d.fb={lvl:'no',msg:c.msg};render();return}
  grade(r,key,'ok');d.log.push({k:'me',text:c.fr||c.t,fb:{lvl:'ok',praise:''}});if(c.fr&&autoVoice())speak(c.fr);d.pos=c.go?lineIdx(L,c.go):d.pos+1;dlAdvance(r,true);prepTurn(r);render()},
 // ripasso
 'fr-rev':()=>{const vm=vocabMap();const ks=shuffle(dueKeys()).slice(0,20);if(!ks.length)return;F.rev={cards:ks.map(k=>Object.assign({k},vm.get(k))),i:0,show:false,ok:0,n:ks.length,miss:new Set()};render();window.scrollTo(0,0)},
 'fr-show':()=>{if(!F.rev)return;F.rev.show=true;const c=F.rev.cards[F.rev.i];if(c&&autoVoice())speak(c.fr);render()},
 'fr-know':el=>{const v=F.rev;if(!v)return;const c=v.cards[v.i];const y=el.dataset.y==='1';const s=F.P.srs[c.k]||{b:0,d:today()};
  if(y){if(!v.miss.has(c.k)){s.b=Math.min(s.b+1,BOX.length-1);v.ok++}s.d=today()+BOX[s.b]}
  else{s.b=0;s.d=today()+1;if(!v.miss.has(c.k)){v.miss.add(c.k);v.cards.push(c)}}
  F.P.srs[c.k]=s;v.i++;v.show=false;if(v.i>=v.cards.length){markDay();saveP()}render()}
});
function rank(fb){return fb.lvl==='ok'?2:fb.lvl==='quasi'?1:0}
FORM['fr-check']=()=>doCheck();
FORM['fr-dsay']=()=>ACT['fr-dsay']();
// i tasti delle lettere non devono togliere il cursore dalla casella
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.fr-k'))e.preventDefault()},true);

/* ---------- la sezione tra le schede ---------- */
if(!SECS.some(x=>x[0]==='francais'))SECS.push(['francais','Français','--sky']);
if(location.hash==='#francais'&&S.route!=='francais'){S.route='francais';schedule()}
else if(S.route==='francais')schedule();

// tasto indietro del telefono: prima esce dall'esercizio, poi torna alla lista delle lezioni
if(C.BACK)C.BACK.push({active:()=>S.route==='francais'&&!!(F.run||F.rev||F.les),back:()=>{if(F.run)ACT['fr-exit']();else ACT['fr-home']()}});

// per i test: window.PippiFR.check(...)
window.PippiFR={check,norm,core,stepsOf,lessons,state:F};
})();
