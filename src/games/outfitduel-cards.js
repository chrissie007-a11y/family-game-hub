// Outfit Duel cards: 48 clothing cards (top, bottom, shoes, extra), each with
// style tags, and 24 styling prompts with two vibe tags. art(card) draws a
// card as a small navy-outlined SVG. All original; no real brands.

/* ---------- Cards ---------- */
// k = drawing, c = main color, c2 = pattern color, p = pattern, t = style tags
export const CARDS=[
// tops
{n:'Navy cable-knit sweater',s:'top',k:'crew',c:'#1f3561',p:'knit',c2:'#2c4a80',t:['Preppy','Cozy']},
{n:'White oxford button-down',s:'top',k:'oxford',c:'#fbfbf8',t:['Preppy','Classy']},
{n:'Red and navy rugby shirt',s:'top',k:'polo',c:'#14284b',p:'stripe',c2:'#c8202f',t:['Preppy','Sporty']},
{n:'Pastel pink polo',s:'top',k:'polo',c:'#f4b9c6',t:['Preppy','Sporty']},
{n:'Gray zip hoodie',s:'top',k:'hood',c:'#8d929e',t:['Street','Cozy']},
{n:'Vintage band tee',s:'top',k:'tee',c:'#25262b',p:'logo',c2:'#e8e2d0',t:['Street','Loud']},
{n:'Double-breasted blazer',s:'top',k:'blazer',c:'#1a2238',t:['Classy']},
{n:"Grandpa's cardigan",s:'top',k:'cardi',c:'#a98657',t:['Cozy']},
{n:'Tropical print shirt',s:'top',k:'oxford',c:'#1f8f84',p:'floral',c2:'#f6c445',t:['Loud']},
{n:'Sequin party top',s:'top',k:'tee',c:'#b9bfca',p:'sequin',c2:'#ffffff',t:['Loud','Classy']},
{n:'Varsity jacket',s:'top',k:'varsity',c:'#c8202f',c2:'#f5f1e6',t:['Sporty','Street']},
{n:'Camel turtleneck',s:'top',k:'turtle',c:'#c49a68',t:['Classy','Cozy']},
// bottoms
{n:'Khaki chinos',s:'bottom',k:'pants',c:'#cdb78a',t:['Preppy','Classy']},
{n:'Dark-wash jeans',s:'bottom',k:'jeans',c:'#2c3f69',t:['Street','Cozy']},
{n:'Pleated tennis skirt',s:'bottom',k:'skirt',c:'#fbfbf8',t:['Preppy','Sporty']},
{n:'Tailored suit trousers',s:'bottom',k:'pants',c:'#232b3f',t:['Classy']},
{n:'Faded salmon shorts',s:'bottom',k:'shorts',c:'#e5826f',t:['Preppy','Loud']},
{n:'Gray joggers',s:'bottom',k:'jogger',c:'#8d929e',t:['Cozy','Sporty']},
{n:'Tartan mini skirt',s:'bottom',k:'skirt',c:'#c8202f',p:'check',c2:'#14284b',t:['Loud','Preppy']},
{n:'Cargo shorts, many pockets',s:'bottom',k:'cargo',c:'#7b7a52',t:['Street']},
{n:'Shiny leather pants',s:'bottom',k:'pants',c:'#121318',p:'shine',c2:'#5b6070',t:['Loud','Street']},
{n:'Wide-leg linen pants',s:'bottom',k:'wide',c:'#ece5d3',t:['Classy','Cozy']},
{n:'Black bike shorts',s:'bottom',k:'shorts',c:'#16171c',t:['Sporty','Street']},
{n:'Seersucker shorts',s:'bottom',k:'shorts',c:'#ffffff',p:'stripe',c2:'#8fb3dd',t:['Preppy']},
// shoes
{n:'Penny loafers',s:'shoes',k:'loafer',c:'#6d3d21',t:['Preppy','Classy']},
{n:'Boat shoes',s:'shoes',k:'boat',c:'#a06b3c',t:['Preppy']},
{n:'Clean white sneakers',s:'shoes',k:'sneaker',c:'#fbfbf8',c2:'#14284b',t:['Street','Sporty']},
{n:'Chunky dad sneakers',s:'shoes',k:'chunky',c:'#e3e3e3',c2:'#8fb3dd',t:['Street','Loud']},
{n:'Chelsea boots',s:'shoes',k:'boot',c:'#3b2a20',t:['Classy','Street']},
{n:'Socks with sandals',s:'shoes',k:'sandal',c:'#4b4f58',c2:'#ffffff',t:['Loud','Cozy']},
{n:'Fuzzy slippers',s:'shoes',k:'slipper',c:'#f2cfdc',t:['Cozy']},
{n:'Mirror-shine dress shoes',s:'shoes',k:'loafer',c:'#121318',t:['Classy']},
{n:'Cowboy boots',s:'shoes',k:'cowboy',c:'#a4642c',t:['Loud']},
{n:'Duck boots',s:'shoes',k:'duck',c:'#7a5233',c2:'#3a3f35',t:['Preppy','Cozy']},
{n:'Neon running shoes',s:'shoes',k:'sneaker',c:'#c9f23a',c2:'#14284b',t:['Sporty','Loud']},
{n:'Velvet slippers',s:'shoes',k:'loafer',c:'#5e1f3f',t:['Classy','Loud']},
// extras
{n:'Aviator sunglasses',s:'extra',k:'glasses',c:'#c9a64a',t:['Classy','Street']},
{n:'Navy ball cap',s:'extra',k:'cap',c:'#14284b',t:['Sporty','Street']},
{n:'Striped canvas tote',s:'extra',k:'tote',c:'#fbfbf8',p:'stripe',c2:'#14284b',t:['Preppy','Cozy']},
{n:'Silk neck scarf',s:'extra',k:'scarf',c:'#c8202f',p:'floral',c2:'#f6c445',t:['Classy','Preppy']},
{n:'Gold watch',s:'extra',k:'watch',c:'#d4b04c',t:['Classy']},
{n:'Bucket hat',s:'extra',k:'bucket',c:'#7fae9f',t:['Street','Loud']},
{n:'Sweater over the shoulders',s:'extra',k:'tied',c:'#f4b9c6',t:['Preppy']},
{n:'Neon fanny pack',s:'extra',k:'fanny',c:'#ff5ea0',t:['Loud','Sporty']},
{n:'Red puffer vest',s:'extra',k:'vest',c:'#c8202f',t:['Cozy','Sporty']},
{n:'Pearl necklace',s:'extra',k:'pearls',c:'#f5f1e6',t:['Classy','Preppy']},
{n:'Terry sweatband',s:'extra',k:'band',c:'#fbfbf8',c2:'#c8202f',t:['Sporty']},
{n:'Mirrored ski goggles',s:'extra',k:'goggles',c:'#ff8a3d',t:['Loud','Sporty']},
];
CARDS.forEach((c,i)=>c.i=i);

export const PROMPTS=[
['First date at a rooftop bar',['Classy','Loud']],['Yacht weekend',['Preppy','Classy']],['Meeting the parents',['Preppy','Classy']],
['Job interview at a law firm',['Classy','Preppy']],['Music festival, day three',['Loud','Street']],['Snow day with nowhere to be',['Cozy','Street']],
['Group gym selfie',['Sporty','Street']],['Lazy Sunday brunch',['Cozy','Preppy']],['Country club tennis match',['Preppy','Sporty']],
['Surviving the holiday rush shift',['Sporty','Cozy']],["Your ex's wedding (you must win)",['Classy','Loud']],['Karaoke night',['Loud','Street']],
['College campus tour',['Preppy','Cozy']],['Ski lodge after-party',['Cozy','Loud']],['Influencer coffee run',['Street','Loud']],
['Fall apple picking',['Cozy','Preppy']],["The regional manager's surprise visit",['Classy','Preppy']],['Six-hour road trip',['Cozy','Sporty']],
['Beach bonfire',['Cozy','Street']],['Front row at fashion week',['Loud','Classy']],['Sneaker drop line at 5 a.m.',['Street','Sporty']],
['Golf with the boss',['Preppy','Sporty']],['Ugly sweater party',['Loud','Cozy']],['Courtside seats',['Sporty','Loud']],
];
export const SLOTS=[['top','Top'],['bottom','Bottom'],['shoes','Shoes'],['extra','Extra']];

/* ---------- Drawings ---------- */
const N='#14284b';
const P={
 shirt:'M30 20 L42 15 Q50 21 58 15 L70 20 L90 38 L80 47 L71 40 L71 90 L29 90 L29 40 L20 47 L10 38 Z',
 tee:'M30 20 L42 15 Q50 21 58 15 L70 20 L86 32 L78 42 L71 37 L71 90 L29 90 L29 37 L22 42 L14 32 Z',
 vest:'M33 16 L42 14 Q50 26 58 14 L67 16 L72 30 L74 88 L26 88 L28 30 Z',
 pants:'M29 12 L71 12 L75 92 L56 92 L50 38 L44 92 L25 92 Z',
 wide:'M31 12 L69 12 L82 92 L56 92 L50 40 L44 92 L18 92 Z',
 jogger:'M29 12 L71 12 L73 84 L57 84 L50 38 L43 84 L27 84 Z',
 shorts:'M27 22 L73 22 L78 66 L55 68 L50 44 L45 68 L22 66 Z',
 skirt:'M34 22 L66 22 L82 76 L18 76 Z',
 low:'M10 60 Q12 46 28 48 L50 52 Q70 54 86 62 Q92 66 90 72 L12 72 Z',
 boot:'M24 18 L46 18 L48 54 Q72 56 86 64 Q92 70 88 78 L22 78 Z',
 cap:'M22 60 Q22 30 50 28 Q76 30 76 60 Z',
 bucket:'M32 36 Q50 26 68 36 L74 58 L26 58 Z',
 tote:'M24 40 L76 40 L72 88 L28 88 Z',
 scarf:'M30 14 Q50 30 70 14 L74 22 Q58 40 60 88 L46 88 Q46 44 26 22 Z',
 fanny:'M22 48 Q50 38 78 48 Q84 64 74 72 Q50 78 26 72 Q16 64 22 48 Z',
};
let uid=0;
function pat(c,id){
 const b=c.c2||N;
 switch(c.p){
  case 'stripe':return `<pattern id="${id}" width="10" height="14" patternUnits="userSpaceOnUse"><rect width="10" height="7" fill="${b}"/></pattern>`;
  case 'check':return `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="6" height="12" fill="${b}" opacity=".45"/><rect width="12" height="6" fill="${b}" opacity=".45"/><path d="M0 9h12M9 0v12" stroke="#f6c445" stroke-width=".8"/></pattern>`;
  case 'floral':return `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2.6" fill="${b}"/><circle cx="12" cy="12" r="2.6" fill="#fff" opacity=".85"/><path d="M12 2c3 2 3 5 0 7" stroke="#0e5d55" stroke-width="1.4" fill="none"/></pattern>`;
  case 'sequin':return `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="${b}"/><circle cx="5.5" cy="5.5" r="1.2" fill="#e5c86b"/></pattern>`;
  case 'knit':return `<pattern id="${id}" width="8" height="10" patternUnits="userSpaceOnUse"><path d="M4 0 Q8 5 4 10 Q0 5 4 0" fill="none" stroke="${b}" stroke-width="2"/></pattern>`;
  case 'shine':return `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M6 0 L14 0 L4 40 L-4 40Z" fill="${b}" opacity=".7"/></pattern>`;
  case 'logo':return `<pattern id="${id}" width="100" height="100" patternUnits="userSpaceOnUse"><circle cx="50" cy="52" r="12" fill="none" stroke="${b}" stroke-width="3"/><path d="M42 58 L50 44 L58 58" fill="none" stroke="#c8202f" stroke-width="3"/></pattern>`;
 }
 return '';
}
function shape(d,c,id){return `<path d="${d}" fill="${c.c}" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`+(c.p?`<path d="${d}" fill="url(#${id})" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`:'');}
const L=(d,w=2,col=N)=>`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export function art(c){
 const id='pt'+(++uid);let s='';
 const k=c.k;
 if(['crew','oxford','polo','hood','blazer','cardi','varsity','turtle'].includes(k)){
  if(k==='hood')s+=`<path d="M36 18 Q50 2 64 18 Q50 26 36 18Z" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`;
  s+=shape(P.shirt,c,id);
  if(k==='crew')s+=L('M42 15 Q50 24 58 15',3);
  if(k==='turtle')s+=`<rect x="41" y="8" width="18" height="12" rx="3" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`;
  if(k==='oxford')s+=`<path d="M42 15 L50 26 L46 30 L38 20Z M58 15 L50 26 L54 30 L62 20Z" fill="${c.c}" stroke="${N}" stroke-width="2"/>`+L('M50 26 V88',1.5)+[38,52,66,80].map(y=>`<circle cx="53" cy="${y}" r="1.4" fill="${N}"/>`).join('');
  if(k==='polo')s+=`<path d="M42 15 L50 22 L44 28 L38 19Z M58 15 L50 22 L56 28 L62 19Z" fill="#fff" stroke="${N}" stroke-width="2"/>`+L('M50 22 V38',1.5);
  if(k==='hood')s+=L('M50 22 V88',2)+L('M46 22 V36 M54 22 V36',1.5,'#fff');
  if(k==='blazer')s+=`<path d="M42 15 L50 50 L58 15 L62 20 L54 34 L50 50 L46 34 L38 20Z" fill="#2c3a5c" stroke="${N}" stroke-width="2"/>`+[[44,58],[56,58],[44,70],[56,70]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#d4b04c"/>`).join('')+L('M33 76 h10',1.5);
  if(k==='cardi')s+=L('M42 15 L50 44 L58 15',2)+L('M50 44 V88',1.5)+[52,62,72,82].map(y=>`<circle cx="50" cy="${y}" r="2" fill="#efe3c8" stroke="${N}"/>`).join('')+L('M34 66 h10 v10 h-10z',1.5);
  if(k==='varsity')s+=`<path d="M10 38 L20 47 L29 40 L29 90 L71 90 L71 40 L80 47 L90 38 L70 20 L58 15 Q50 21 42 15 L30 20 Z" fill="none"/><path d="M30 20 L10 38 L20 47 L29 40 Z M70 20 L90 38 L80 47 L71 40Z" fill="${c.c2}" stroke="${N}" stroke-width="2"/>`+L('M29 84 H71',3,c.c2)+L('M42 15 Q50 24 58 15',3,c.c2)+`<text x="38" y="58" font-family="Georgia,serif" font-size="16" font-weight="700" fill="${c.c2}">D</text>`;
 }
 else if(k==='tee'){s+=shape(P.tee,c,id)+L('M42 15 Q50 24 58 15',3);}
 else if(['pants','jeans','wide','jogger'].includes(k)){
  const d=k==='wide'?P.wide:k==='jogger'?P.jogger:P.pants;s+=shape(d,c,id)+L('M29 20 H71',2);
  if(k==='jeans')s+=L('M32 24 Q36 32 44 26 M68 24 Q64 32 56 26',1.5,'#d9a441')+L('M50 20 V38',1.5,'#d9a441');
  if(k==='jogger')s+=L('M27 80 H43 M57 80 H73',3)+L('M47 20 L45 30 M53 20 L55 30',1.5,'#fff');
  if(k==='pants')s+=L('M38 22 L37 90 M62 22 L63 90',1,'rgba(255,255,255,.35)');
 }
 else if(['shorts','cargo'].includes(k)){s+=shape(P.shorts,c,id)+L('M27 30 H73',2);if(k==='cargo')s+=`<rect x="27" y="44" width="12" height="12" fill="none" stroke="${N}" stroke-width="2"/><rect x="61" y="44" width="12" height="12" fill="none" stroke="${N}" stroke-width="2"/>`+L('M27 48 h12 M61 48 h12',1.5);}
 else if(k==='skirt'){s+=shape(P.skirt,c,id)+L('M34 30 H66',2)+L('M42 30 L36 76 M50 30 V76 M58 30 L64 76',1.5);}
 else if(['loafer','boat','sneaker','chunky','slipper'].includes(k)){
  if(k==='chunky')s+=`<path d="M8 66 Q8 76 18 78 L88 78 Q94 72 90 64Z" fill="${c.c2}" stroke="${N}" stroke-width="2.5"/>`;
  s+=shape(P.low,c,id);
  if(k==='loafer')s+=L('M34 56 Q46 62 62 58',3)+L('M40 59 h12',2,'#d4b04c')+L('M12 72 H90',3);
  if(k==='boat')s+=L('M12 72 H90',4,'#f5f1e6')+L('M30 50 Q46 58 66 56',2,'#f5f1e6')+L('M36 52 l-4 6 M44 54 l-3 6 M52 55 l-2 6',1.5,'#f5f1e6');
  if(k==='sneaker'||k==='chunky')s+=L('M12 70 H90',4,k==='sneaker'?'#e4e6ea':c.c2)+L('M36 52 l8 3 M40 50 l8 3 M44 50 l8 3',2,c.c2||N)+L('M58 60 Q70 58 80 64',3,c.c2||N);
  if(k==='slipper')s+=`<path d="M10 60 Q12 46 28 48 L50 52 Q70 54 86 62" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="2 3" stroke-linecap="round"/>`+L('M12 72 H90',2);
 }
 else if(['boot','cowboy','duck'].includes(k)){
  if(k==='cowboy')s+=`<path d="M22 14 L48 14 L50 54 Q74 54 94 70 L86 80 L24 80 L22 74 L18 80 L14 80 Z" fill="${c.c}" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`+L('M28 24 Q34 40 30 50 M42 24 Q36 40 40 50',2,'#e7c38f')+L('M36 18 l-3 8 m6-8 l3 8',1.5,'#e7c38f');
  else s+=shape(P.boot,c,id);
  if(k==='boot')s+=`<path d="M46 22 Q40 40 47 52" fill="none" stroke="#5a5a5a" stroke-width="5"/>`+L('M22 76 H88',3);
  if(k==='duck')s+=`<path d="M22 56 L48 54 Q72 56 86 64 Q92 70 88 78 L22 78Z" fill="${c.c2}" stroke="${N}" stroke-width="2.5"/>`+L('M48 54 Q60 50 70 58',1.5,'#eee')+L('M28 26 h14 M28 34 h14 M28 42 h14',1.5,'#e7c38f');
 }
 else if(k==='sandal'){s+=`<path d="M30 14 L48 14 L50 50 Q74 52 86 60 Q90 66 86 70 L30 70 Z" fill="${c.c2}" stroke="${N}" stroke-width="2.5"/>`+L('M30 22 H48',3,'#c8202f')+L('M30 28 H48',3,'#14284b')+`<path d="M18 72 L90 72 L90 80 L18 80Z" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`+L('M34 54 L44 72 M56 54 L66 72 M30 60 H50',4,c.c);}
 else if(k==='cap'){s+=shape(P.cap,c,id)+`<path d="M58 56 Q86 54 94 62 L60 62Z" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`+L('M50 28 V58',1.5)+`<circle cx="50" cy="28" r="3" fill="${c.c}" stroke="${N}" stroke-width="2"/>`+`<path d="M36 50 l6 -10 6 10" fill="none" stroke="#c8202f" stroke-width="2.5"/>`;}
 else if(k==='bucket'){s+=shape(P.bucket,c,id)+`<path d="M14 62 Q50 54 86 62 L80 70 Q50 62 20 70Z" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`+L('M28 50 Q50 44 72 50',1.5);}
 else if(k==='tote'){s+=L('M34 40 Q34 14 50 14 Q66 14 66 40',4)+shape(P.tote,c,id);}
 else if(k==='scarf'){s+=shape(P.scarf,c,id)+`<path d="M46 88 L44 96 M52 88 L52 96 M58 88 L60 96" stroke="${N}" stroke-width="2"/>`;}
 else if(k==='tied'){s+=`<path d="M16 20 H84 V42 Q50 50 16 42Z" fill="${c.c}" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`+L('M24 24 v14 M32 24 v16 M40 24 v17 M48 24 v18 M56 24 v17 M64 24 v16 M72 24 v15',1.2,'rgba(20,40,75,.35)')+`<path d="M38 44 Q30 66 34 88 L46 88 Q44 66 50 52Z M62 44 Q70 66 66 88 L54 88 Q56 66 50 52Z" fill="${c.c}" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="50" cy="50" rx="9" ry="7" fill="${c.c}" stroke="${N}" stroke-width="2.5"/>`+L('M34 82 h12 M54 82 h12',2);}
 else if(k==='fanny'){s+=L('M4 52 Q14 46 22 50 M78 50 Q88 46 96 52',4)+shape(P.fanny,c,id)+L('M24 56 Q50 48 76 56',2)+`<circle cx="70" cy="56" r="2" fill="${N}"/>`;}
 else if(k==='vest'){s+=shape(P.vest,c,id)+L('M50 24 V88',2)+L('M28 44 H72 M27 58 H73 M26 72 H74',1.5);}
 else if(k==='glasses'){s+=`<path d="M14 42 Q14 38 18 38 L42 38 Q44 60 30 62 Q14 62 14 42Z M58 38 L82 38 Q86 38 86 42 Q86 62 70 62 Q56 60 58 38Z" fill="#3c4c63" stroke="${c.c}" stroke-width="3"/>`+L('M42 40 Q50 34 58 40',3,c.c)+L('M14 40 L6 36 M86 40 L94 36',3,c.c)+L('M22 44 l8 -4 M66 44 l8 -4',2,'rgba(255,255,255,.55)');}
 else if(k==='goggles'){s+=L('M8 50 H92',7,'#14284b')+`<rect x="16" y="34" width="68" height="32" rx="16" fill="${c.c}" stroke="${N}" stroke-width="3"/>`+L('M28 44 l14 -4 M30 54 l22 -8',3,'rgba(255,255,255,.6)');}
 else if(k==='watch'){s+=`<rect x="38" y="8" width="24" height="84" rx="6" fill="#8a6a2b" stroke="${N}" stroke-width="2.5"/><circle cx="50" cy="50" r="20" fill="${c.c}" stroke="${N}" stroke-width="3"/><circle cx="50" cy="50" r="14" fill="#fbfbf8" stroke="${N}" stroke-width="1.5"/>`+L('M50 50 V40 M50 50 L57 54',2);}
 else if(k==='pearls'){s+=Array.from({length:15},(_,i)=>{const a=Math.PI*(.12+.76*i/14);return `<circle cx="${(50-36*Math.cos(a)).toFixed(1)}" cy="${(24+46*Math.sin(a)).toFixed(1)}" r="5.2" fill="${c.c}" stroke="${N}" stroke-width="1.8"/>`}).join('');}
 else if(k==='band'){s+=`<ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke="${N}" stroke-width="16"/><ellipse cx="50" cy="50" rx="40" ry="18" fill="none" stroke="${c.c}" stroke-width="11"/>`+L('M14 47 Q50 30 86 47',2.5,c.c2);}
 if(['loafer','boat','sneaker','chunky','slipper'].includes(k))s=`<g transform="translate(-7.5 -22) scale(1.15)">${s}</g>`;
 return `<svg viewBox="0 0 100 100" role="img" aria-label="${c.n.replace(/"/g,'')}"><defs>${pat(c,id)}</defs>${s}</svg>`;
}


export const STYLES = ['Preppy', 'Classy', 'Street', 'Sporty', 'Cozy', 'Loud'];
