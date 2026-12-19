import { reconcile, changes, same, prepareImport, validTree, TYPES, DEFPLAN, normCfg, indexTasks } from './model.js';
const $=s=>document.querySelector(s);
const RM=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const vt=fn=>{if(document.startViewTransition&&!RM()){try{document.startViewTransition(fn);return}catch(e){}}fn()};
const anim=(el,k,o)=>{if(el&&el.animate&&!RM())el.animate(k,o)};
const clearHero=()=>document.querySelectorAll('svg.tree').forEach(e=>e.style.viewTransitionName='');
const heroOn=el=>{clearHero();if(el)el.style.viewTransitionName='hero'};
function flyFruit(el,kind){if(RM()||!el)return;const r=el.getBoundingClientRect(),d=document.createElement('div');d.className='fly';d.style.left=(r.left+r.width/2)+'px';d.style.top=r.top+'px';
  d.innerHTML=`<svg viewBox="-11 -1 22 22" aria-hidden="true">${shape(kind||'fruit')}</svg>`;
  document.body.appendChild(d);setTimeout(()=>d.remove(),950)}
let pane='ov',pick=null,PV=false,hero=null,entering=false,justAdded=null,lastHarvest=null;
const seenL=new Map(),seenB=new Map();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KINDS=['派','人','想','拆'];
const KC={派:'kp',人:'kr',想:'kx',拆:'kc'};
const KI={
'派':'<path class="f" d="M5.4 10.4h8.4l-.9 8.6c-.1.8-.7 1.3-1.5 1.3H7.8c-.8 0-1.4-.5-1.5-1.3z"/><path d="M5.4 12.2c-2.6 0-3 4.6-.1 4.8"/><path d="M6.2 10.4c.6-2.2 6.2-2.2 6.8 0"/><path d="M13.3 15.2l5.2-5.6"/><path class="f" d="M17.5 8.4l3-1.2-1.2 3z"/><circle class="d" cx="21.2" cy="11.2" r=".8"/><circle class="d" cx="20" cy="13.2" r=".75"/><circle class="d" cx="21.8" cy="14.5" r=".65"/>',
'人':'<g transform="rotate(38 12 12)"><path class="f" d="M12 2.4c2.7 1.7 3.7 4.6 3.7 7.3 0 1.6-1.5 2.6-3.7 2.6s-3.7-1-3.7-2.6c0-2.7 1-5.6 3.7-7.3z"/><path d="M12 5.6v4.2"/><path d="M12 12.3v2.2"/><path class="f" d="M10.6 14.6h2.8v5.6c0 .8-.6 1.4-1.4 1.4s-1.4-.6-1.4-1.4z"/></g>',
'想':'<path d="M8.6 21.2c-.4-4.6.6-8.6 4-11 3-2.1 6.8-.6 6.8 2.6 0 2.3-1.9 3.6-3.6 3.3-1.5-.3-2-1.9-1.1-2.8.8-.7 1.9-.3 2 .6"/><path class="f" d="M9.2 16.4c-2.4-.2-4-1.9-4.2-4 2.2.1 3.9 1.7 4.2 4z"/><path class="f" d="M10.3 12.6c-.4-2 .5-3.9 2.2-4.8.4 2-.4 3.9-2.2 4.8z"/>',
'拆':'<circle class="f" cx="6.6" cy="17.6" r="2.7"/><circle class="f" cx="17.4" cy="17.6" r="2.7"/><path d="M8.5 15.6L16.8 3.8"/><path d="M15.5 15.6C13.4 12.6 10.4 8 8 4.4c2.4.3 4.4 1.8 5.6 4"/><circle class="d" cx="12" cy="10.6" r="1"/>'
};
const AXE='<path d="M4.8 21.6C8.4 17.2 11.6 13.2 14.6 9.8" stroke-width="2"/><path class="f" d="M11.4 7.4l4.4-4.8c3.4.6 5.9 3.1 6.4 6.4l-4.6 4.4c-.5-2.9-3.1-5.5-6.2-6z"/><path d="M12.8 6l-1.9-1.9"/>';
const axeI=`<svg class="ki" viewBox="0 0 24 24" aria-hidden="true"><g filter="url(#inks)">${AXE}</g></svg>`;
const SOILI=`<svg class="ki soili" viewBox="0 0 24 24" aria-hidden="true"><g filter="url(#inks)"><path class="f" d="M2.5 15.5C5 12.4 9 11.4 12 11.4s7 1 9.5 4.1v3.2H2.5z"/><path d="M2 18.7h20"/><circle class="d" cx="7.5" cy="15.4" r=".9"/><circle class="d" cx="12.5" cy="14.3" r=".8"/><circle class="d" cx="16.6" cy="15.8" r=".9"/><path d="M12 11.4V6.6"/><path class="f" d="M12 8.2C10 8.4 8.3 7 8 5c2 0 3.7 1.3 4 3.2z"/></g></svg>`;
const BAGI=`<svg class="ki bagi" viewBox="0 0 24 24" aria-hidden="true"><g filter="url(#inks)"><path class="f" d="M8.4 9.8C4.8 11.8 3.8 17.8 6.4 20.4c2 1.6 9.2 1.6 11.2 0 2.6-2.6 1.6-8.6-2-10.6z"/><path class="f" d="M9.6 7.6C7.8 6.8 7.2 5 8 3.8c1.3.7 2.6.5 4-.1 1.4.6 2.7.8 4 .1.8 1.2.2 3-1.6 3.8"/><path d="M9.6 7.6c.2.8-.2 1.6-1.2 2.2M14.4 7.6c-.2.8.2 1.6 1.2 2.2"/><path d="M8.6 8.8c2.3.8 4.5.8 6.8 0"/><path d="M12.6 9.1c.3 1.3 1.2 2.1 2.4 2.3M12.6 9.1c-.6 1.1-1.5 1.7-2.6 1.8"/><path class="d" d="M10 16.4c.5-1.1 1.7-1.5 2.4-.8-.4 1.1-1.7 1.5-2.4.8zM13.4 18.4c.4-.9 1.4-1.2 2-.6-.4.9-1.4 1.2-2 .6zM8.4 18.6c.3-.7 1.1-.9 1.6-.5-.3.7-1.1.9-1.6.5z"/></g></svg>`;
const BI={
patrol:'<path d="M7 11.2C7 6.6 17 6.6 17 11.2"/><path class="f" d="M4.5 11.2h15l-1.8 8c-.2.9-1 1.5-1.9 1.5H8.2c-.9 0-1.7-.6-1.9-1.5z"/><path d="M6.2 14.4h11.6M7 17.5h10M10 11.2l-.6 9.4M14 11.2l.6 9.4"/><path d="M9.3 11V8.4"/><circle class="f" cx="9.2" cy="6.6" r="1.9"/><circle class="d" cx="9.2" cy="6.6" r=".7"/>',
deep:'<path d="M2.8 10.6h18.4"/><path d="M12 10.6V6.4"/><path class="f" d="M12 8C10.2 8.1 8.7 7 8.5 5.1c1.8 0 3.3 1.1 3.5 2.9z"/><path class="f" d="M12 7.1c1.6-.1 2.9-1.2 3-2.9-1.7 0-2.9 1.2-3 2.9z"/><path d="M12 10.6c.3 3.4-.3 6.8.2 10.2M12.1 13.6l-3 2.4M12.2 12.8l3 2M12.2 17.4l-2.3 2.2M12.3 16.4l2.6 1.9"/><circle class="d" cx="5.6" cy="13.6" r=".8"/><circle class="d" cx="18.6" cy="13.2" r=".8"/><circle class="d" cx="6.8" cy="18.6" r=".7"/><circle class="d" cx="17.6" cy="19" r=".7"/>',
muse:'<path d="M12 21.5c0-3.6-1.2-7 .6-10.4"/><circle class="f" cx="12.6" cy="9.4" r="1.6"/><path d="M12.9 7.7L13.4 5.1M14.0 8.4L16.2 6.9M14.3 9.7L16.9 10.2M13.6 10.8L15.1 13.0M12.3 11.1L11.8 13.7M11.2 10.4L9.0 11.9M10.9 9.1L8.3 8.6M11.6 8.0L10.1 5.8"/><circle class="d" cx="13.5" cy="4.6" r=".75"/><circle class="d" cx="16.6" cy="6.6" r=".75"/><circle class="d" cx="17.4" cy="10.3" r=".75"/><circle class="d" cx="15.4" cy="13.4" r=".75"/><circle class="d" cx="11.7" cy="14.2" r=".75"/><circle class="d" cx="8.6" cy="12.2" r=".75"/><circle class="d" cx="7.8" cy="8.5" r=".75"/><circle class="d" cx="9.8" cy="5.4" r=".75"/><path d="M20.2 3.6l-1.6 1.9" stroke-width="1.2"/><circle class="d" cx="18.4" cy="5.8" r=".7"/><path class="f" d="M11.6 18.4c-1.8-.2-3-1.4-3-3 1.7.1 3 1.3 3 3z"/>',
prune:'<path d="M3.8 20.2C8.6 15.8 12.2 12.8 16 10.8"/><path d="M15 9.4l1.9 2.9" stroke-width="1.9"/><path d="M18.6 8.2l2.6-1.4M19.4 6.4l.9 2.2" stroke-width="1.3"/><path d="M9.6 14.6c-.3-1.6.1-3 1.2-4.1"/><path class="f" d="M10.8 10.5c-.4-1.9.5-3.5 2.3-4 .4 1.9-.5 3.5-2.3 4z"/><path class="f" d="M6.6 17.8c-1.9-.2-3.1-1.5-3.1-3.2 1.9.1 3.1 1.4 3.1 3.2z"/><path class="f" d="M13.2 14.4c1.7-.9 3.4-.4 4.3 1-1.7.9-3.4.5-4.3-1z"/><path d="M12.6 13.2l.9 1"/>'};
const bIcon=t=>BI[t]?`<svg class="ki bi bi-${t}" viewBox="0 0 24 24" aria-hidden="true"><g filter="url(#inks)">${BI[t]}</g></svg>`:'';
const kIcon=k=>KI[k]?`<svg class="ki i-${KC[k]}" viewBox="0 0 24 24" aria-hidden="true"><g filter="url(#inks)">${KI[k]}</g></svg>`:'';
const KHINT={派:tt('交给 agent'),人:tt('自己做'),想:tt('先想清楚'),拆:tt('继续拆')};
const STATUS=['待处理','进行中','待检验','通过','返工','搁置'];
const CHECKS=[['goal',tt('目标清楚')],['ctx',tt('背景充分')],['verify',tt('容易检验')],['undo',tt('可以撤回')],['learn',tt('需要亲手练')]];
const CAUSES={指令不清:tt('补上目的和完成标准；反复出现的问题，记进你的指令模板。'),背景缺失:tt('把缺的信息补进这棵树的土壤，之后整棵树的任务派发时都会带上。'),能力不足:tt('拆得更细再派，或者改成“人”，自己做。'),目标本身变了:tt('回到上级任务重新想；不再需要的子任务改为“搁置”。')};
const LS='zhiye.tasks.v1',LS2='zhiye.cfg.v1',LS3='zhiye.bag.v1';
const SOIL=[['bg',tt('背景'),tt('这个课题的来龙去脉、已经知道的事')],['tried',tt('试过的路'),tt('试过什么、为什么没用，免得 agent 再提')],['terms',tt('术语与约定'),tt('领域术语、变量命名、格式要求')],['data',tt('数据与文件'),tt('数据在哪、什么格式、代码仓库')]];
const soilList=t=>{const o=t?.soil;if(Array.isArray(o))return o.filter(e=>e&&typeof e.text==='string');if(o&&typeof o==='object')return SOIL.filter(([k])=>String(o[k]||'').trim()).map(([k])=>({id:'s'+k,k,text:String(o[k])}));return[]};
const soilN=rid=>soilList(T.get(rid)).filter(e=>e.text.trim()).length;
const soilC=n=>n>=4?'soil r2':n?'soil r1':'soil';
let cfg=normCfg({});

let B=new Map(),T=new Map(),sel=null,view='garden',cur=null,mode='loading',loaded=false;
let ft=null;

const nid=()=>'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const blank=(parent,order)=>({title:'',parent:parent||null,order:order||0,kind:'',status:'待处理',checks:{goal:false,ctx:false,verify:false,undo:true,learn:false},why:'',done:'',check:'',input:'',log:'',cause:'',collapsed:false,created:Date.now(),updated:Date.now()});
// 只有增删、换父节点、调整顺序和载入新快照会改变索引。文字和状态编辑可沿用它。
let treeIndex=null;
const structure=()=>treeIndex??=indexTasks(T);
const kids=pid=>structure().kids(pid);
function putTask(id,t){
  T.set(id,t);treeIndex=null;save(id);
}
function reposition(id,parent,order){
  const t=T.get(id);
  t.parent=parent;t.order=order;treeIndex=null;save(id);
}
const anc=id=>{const a=[];let p=T.get(id)?.parent;while(p&&T.has(p)&&!a.includes(p)){a.unshift(p);p=T.get(p).parent}return a};
function sub(id){
  const result=[],stack=[id];
  while(stack.length){
    const next=stack.pop(),children=kids(next);
    result.push(next);
    for(let i=children.length-1;i>=0;i--)stack.push(children[i]);
  }
  return result;
}
const rootOf=id=>structure().root(id)??anc(id)[0]??id;
const name=id=>T.get(id)?.title?.trim()||tt('未命名');
const leaves=rid=>sub(rid).slice(1).filter(x=>!kids(x).length);
const ripe=rid=>{if(!T.has(rid)||!planted(rid))return false;const L=leaves(rid);return L.length>0&&L.every(x=>['通过','搁置'].includes(T.get(x).status))&&L.some(x=>T.get(x).status==='通过')};
const grown=rid=>!!T.get(rid)?.grownAt;
const archived=rid=>!!T.get(rid)?.archived;
const liveRoots=()=>kids(null).filter(r=>!archived(r));
const hueOf=rid=>hs(rid)%360;
const ttag=rid=>`<span class="ttag" style="--h:${hueOf(rid)}" title="${esc(name(rid))}">${esc(name(rid))}</span>`;
const planted=id=>{const t=T.get(id);return t.planted??(kids(id).length>0||!!t.checks?.goal)};

function suggest(id){
  const t=T.get(id),c=t.checks||{};
  if(!t.parent&&!planted(id))return{k:'想',a:'还是一颗种子',b:'把研究问题想清楚，就可以播种'};
  if(kids(id).length)return{k:null,a:'已经长出枝叶',b:'看下面的子任务'};
  if(!t.parent)return{k:null,a:'刚发芽',b:'往下拆出第一个任务'};
  if(!c.goal)return{k:'想',a:'先想清楚',b:'目标还说不清，先别派'};
  if(c.learn)return{k:'人',a:'自己做',b:'这是你要练的能力'};
  if(!c.verify)return{k:'拆',a:'继续拆',b:'拆到每一步都好检验；拆不动就自己做'};
  if(!c.ctx)return{k:'派',a:'可以派，先补背景',b:'把整棵树都要用的背景写进土壤'};
  if(!c.undo)return{k:'派',a:'可以派，最后一步你来',b:'不可撤回的动作留给自己'};
  return{k:'派',a:'可以直接派给 agent',b:'目标清楚、好检验、能撤回'};
}
function instruction(id){
  const t=T.get(id),p=anc(id).map(name);
  const L=[tt('任务：')+name(id)];
  if(p.length)L.push(tt('所属：')+p.join(' › '));
  if(t.why.trim())L.push('',tt('为什么做：')+t.why.trim());
  if(t.done.trim())L.push('',tt('完成标准：')+t.done.trim());
  if(t.check.trim())L.push('',tt('我会这样检验：')+t.check.trim());
  if(t.input.trim())L.push('',tt('输入 / 背景：')+t.input.trim());
  const so=soilList(T.get(rootOf(id))).filter(e=>e.text.trim());
  if(so.length&&t.parent){L.push('',tt('项目背景：'));for(const[k,l]of SOIL){const es=so.filter(e=>e.k===k);if(es.length)L.push(tt('{0}：',l),...es.map(e=>'- '+e.text.trim().replace(/\n+/g,' ')))}}
  L.push('',tt('开始前，请先用几句话复述你对任务的理解和打算怎么做；有不清楚的地方先问我，不要猜。'));
  if(!t.checks?.undo)L.push(tt('涉及覆盖、提交、发送这类不可撤回的操作时，停在最后一步，等我确认。'));
  return L.join('\n');
}

/* ---------- drawing ---------- */
const hs=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const f1=n=>Math.round(n*10)/10;
const LEAF=s=>`M0 0Q${f1(s*.45)} ${f1(-s*.44)} ${s} 0Q${f1(s*.45)} ${f1(s*.44)} 0 0Z`;
const FR=k=>k==='fruit'||k==='apple';
function look(id){const t=T.get(id);if(t.kind==='想'&&['待处理','进行中'].includes(t.status))return'curl';return{待处理:'bud',进行中:'leaf',待检验:'flower',通过:t.kind==='派'?'fruit':'apple',返工:'yellow',搁置:'fall'}[t.status]||'bud'}
function shape(k,big){
  switch(k){
    case'bud':return`<path d="${LEAF(9)}" fill="#cfe7ab" stroke="#6f9f55" stroke-width="1"/>`;
    case'leaf':return`<path d="${LEAF(17)}" fill="#92ca7c" fill-opacity=".9" stroke="#4f8a45" stroke-width="1.1"/><path d="M1 0L14 0" stroke="#4f8a45" stroke-width=".7" fill="none"/>`;
    case'yellow':return`<g transform="rotate(28)"><path d="${LEAF(15)}" fill="#e9c763" fill-opacity=".9" stroke="#b08a34" stroke-width="1.1"/><circle cx="9" cy="1.2" r="1.7" fill="#a3713a"/></g>`;
    case'flower':return[0,72,144,216,288].map(a=>`<ellipse cx="0" cy="-4.4" rx="3.2" ry="4.2" transform="rotate(${a})" fill="#f6c0c3" stroke="#d4848f" stroke-width=".8"/>`).join('')+`<circle r="2.4" fill="#f0c24f" stroke="#c99a2e" stroke-width=".6"/>`;
    case'apple':return`<path d="M0 4.6L.8 .2" stroke="#6b4c33" stroke-width="1.2" stroke-linecap="round"/><path d="M0 5.6C-2.4 3.8-7.2 4.4-7.2 9.8C-7.2 14.2-3.8 17.2-1.7 16.7C-.6 16.4.6 16.4 1.7 16.7C3.8 17.2 7.2 14.2 7.2 9.8C7.2 4.4 2.4 3.8 0 5.6Z" fill="#e0584f" stroke="#a63a33" stroke-width="1.1"/><path d="M-4.2 8.4q.8-2.2 2.8-2.4" stroke="#fff" stroke-opacity=".7" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="${LEAF(6.5)}" transform="translate(.6 2.2) rotate(-20)" fill="#92ca7c" stroke="#4f8a45" stroke-width=".7"/>`;
    case'fruit':return`<path d="M0 0L0 4" stroke="#6b4c33" stroke-width="1.1"/><circle cx="0" cy="10" r="6.4" fill="#ee9450" stroke="#bf6a2b" stroke-width="1.1"/><path d="M-3 7.5q1.5-2 3.5-1.6" stroke="#fff" stroke-opacity=".75" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="${LEAF(7)}" transform="translate(0 3) rotate(-35)" fill="#92ca7c" stroke="#4f8a45" stroke-width=".7"/>`;
    case'curl':return`<path d="M0 0C3-6 10-6 10-1C10 3 5 4 4.5 1.2C4.2-.6 6-1.2 6.8 0" fill="none" stroke="#9a83cf" stroke-width="1.8" stroke-linecap="round"/>`;
    case'fall':return`<path d="${LEAF(12)}" fill="#d8b373" fill-opacity=".85" stroke="#a07c3c" stroke-width="1"/>`;
  }return'';
}
function grow(rid){
  const R=rng(hs(rid)),out={br:[],lf:[],fall:[]};
  const {size}=structure(),N=size(rid)-1;
  const bz=(a,c,b,t)=>({x:(1-t)**2*a.x+2*(1-t)*t*c.x+t*t*b.x,y:(1-t)**2*a.y+2*(1-t)*t*c.y+t*t*b.y});
  const tg=(a,c,b,t)=>Math.atan2(2*(1-t)*(c.y-a.y)+2*t*(b.y-c.y),2*(1-t)*(c.x-a.x)+2*t*(b.x-c.x));
  function br(id,p0,ang,len,w,d){
    ang=Math.max(-1.45,Math.min(1.45,ang));
    const p1={x:p0.x+len*Math.sin(ang),y:p0.y-len*Math.cos(ang)};
    const bend=(R()-.5)*len*.28,c={x:(p0.x+p1.x)/2+Math.cos(ang)*bend,y:(p0.y+p1.y)/2+Math.sin(ang)*bend};
    out.br.push({id,p0,c,p1,w1:w,w2:Math.max(w*.5,1.3),d});
    const subs=[],lfs=[];
    for(const k of kids(id)){if(kids(k).length)subs.push(k);else if(T.get(k).status==='搁置')out.fall.push(k);else lfs.push(k)}
    lfs.forEach((k,i)=>{
      const t=(d?.28:.5)+(d?.68:.48)*(i+.5)/lfs.length,p=bz(p0,c,p1,t),a=tg(p0,c,p1,t);
      const side=(i+(d%2))%2?1:-1,la=a+side*(1+R()*.45),tw=5+R()*6;
      out.lf.push({id:k,p,q:{x:p.x+Math.cos(la)*tw,y:p.y+Math.sin(la)*tw},a:la});
    });
    const m=subs.length;
    subs.forEach((k,j)=>{
      const t=m===1?.86+R()*.1:.55+.43*j/(m-1),p=bz(p0,c,p1,t);
      const sp=Math.min(.42+.17*m,1.15),off=m===1?(R()-.5)*.8:sp*(j/(m-1)*2-1);
      const f=Math.min(.92,Math.max(.5,Math.sqrt(size(k))/Math.sqrt(size(id))+.2));
      br(k,p,ang+off+(R()-.5)*.22,len*f*(.8+R()*.12),w*.62,d+1);
    });
  }
  if(N)br(rid,{x:0,y:0},(R()-.5)*.12,Math.min(70+17*Math.sqrt(N),200),Math.min(5+2.2*Math.sqrt(N),17),0);
  return out;
}
function branchPath(b){
  const L=[],Rt=[],n=9;
  for(let i=0;i<=n;i++){
    const t=i/n,x=(1-t)**2*b.p0.x+2*(1-t)*t*b.c.x+t*t*b.p1.x,y=(1-t)**2*b.p0.y+2*(1-t)*t*b.c.y+t*t*b.p1.y;
    const dx=2*(1-t)*(b.c.x-b.p0.x)+2*t*(b.p1.x-b.c.x),dy=2*(1-t)*(b.c.y-b.p0.y)+2*t*(b.p1.y-b.c.y),l=Math.hypot(dx,dy)||1;
    let w=(b.w1+(b.w2-b.w1)*t)/2;if(!b.d&&t<.15)w*=1+(.15-t)*4;
    L.push([x-dy/l*w,y+dx/l*w]);Rt.push([x+dy/l*w,y-dx/l*w]);
  }
  const pts=[...L,...Rt.reverse()].map(p=>f1(p[0])+' '+f1(p[1]));
  const sk=L.slice(1,-1).map(p=>f1(p[0]+.9)+' '+f1(p[1]-.6));
  return{d:'M'+pts.join('L')+'Z',sk:'M'+sk.join('L')};
}
const SEEDP='M-6 0C-6-9 0-15 3-17C6-13 8-7 5-1C2 3-6 3-6 0Z';
const BUMP='<path d="M-16 2C-11-6.5 11-6.5 16 2" style="fill:var(--soil)" stroke="#8a6a4c" stroke-width="1.1"/><circle cx="-7" cy="-1.2" r=".9" fill="#8a6a4c"/><circle cx="3" cy="-2.6" r=".8" fill="#8a6a4c"/><circle cx="9" cy="-.4" r=".7" fill="#8a6a4c"/>';
const VB=cls=>cls==='big'?'-170 -110 340 135':'-80 -70 160 90';
function seedSVG(cls,buried,n){
  return`<svg class="tree ${cls||''}" viewBox="${VB(cls)}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g filter="url(#ink)">
<path class="gr" d="M-76 4Q-40 0 -10 3T40 2T76 4"/><ellipse class="${soilC(n||0)}" cx="0" cy="5" rx="38" ry="9"/>
${buried?BUMP:`<path d="${SEEDP}" fill="#b98a5c" stroke="#6b4c33" stroke-width="1.2" transform="rotate(18)"/>
<path d="M-24-12l-3-4M24-14l3-4M-30 -2l-4-2M31-3l4-2" class="gr" stroke-width="1"/>`}</g></svg>`;
}
function plantAnim(){
  const st=$('#stage');if(!st||RM())return;
  const dirt=[-14,-9,9,14].map((x,i)=>`<circle class="dirt" cx="${x*.6}" cy="0" r="1.3" style="--dx:${x}px;--dy:${-6-i%2*4}px"/>`).join('');
  st.innerHTML=`<svg class="tree big planting" viewBox="${VB('big')}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs><clipPath id="sinkc"><rect x="-60" y="-60" width="120" height="62"/></clipPath></defs>
<g filter="url(#ink)"><path class="gr" d="M-76 4Q-40 0 -10 3T40 2T76 4"/><ellipse class="soil" cx="0" cy="5" rx="38" ry="9"/></g>
<g clip-path="url(#sinkc)"><g class="sink"><path d="${SEEDP}" fill="#b98a5c" stroke="#6b4c33" stroke-width="1.2" transform="rotate(18)"/></g></g>
<g class="bumpin">${BUMP}</g>${dirt}</svg>`;
  clearTimeout(stT);stT=setTimeout(()=>{if(view==='tend'){const s2=$('#stage');if(s2&&s2.querySelector('.planting'))s2.innerHTML=treeSVG(cur,'big',true)}},2600);
}
function treeSVG(rid,cls,interactive){
  if(!planted(rid))return seedSVG(cls,false,soilN(rid));
  const g=grow(rid);
  if(!g.br.length)return seedSVG(cls,true,soilN(rid));
  let x0=-60,x1=60,y0=-40;
  const P=[],C=[],RC=rng(hs(rid+'c'));
  for(const b of g.br){P.push(b.p0,b.p1,b.c);const len=Math.hypot(b.p1.x-b.p0.x,b.p1.y-b.p0.y);
    if(b.d||g.br.length===1){C.push([b.p1.x,b.p1.y,12+len*(b.d?.3:.16),1]);if(b.d)C.push([(b.c.x+b.p1.x)/2,(b.c.y+b.p1.y)/2,8+len*.18,2])}}
  for(const l of g.lf){P.push(l.q);C.push([l.q.x+(RC()-.5)*6,l.q.y+(RC()-.5)*6,9+RC()*6,RC()<.5?1:2])}
  for(const p of P){x0=Math.min(x0,p.x-24);x1=Math.max(x1,p.x+24);y0=Math.min(y0,p.y-24)}
  for(const c of C){x0=Math.min(x0,c[0]-c[2]-4);x1=Math.max(x1,c[0]+c[2]+4);y0=Math.min(y0,c[1]-c[2]-4)}
  const fw=Math.max(60,g.fall.length*16+40);x0=Math.min(x0,-fw);x1=Math.max(x1,fw);
  const W=x1-x0,H=-y0+22,sw=g.br[0].w1;
  const R=rng(hs(rid+'g'));
  const prevL=interactive?seenL.get(rid):null,prevB=interactive?seenB.get(rid):null,nowL=new Map(),fresh=[];
  const grew=prevB!=null&&g.br.length>prevB;
  let s=`<svg class="tree ${cls||''}${grew?' grow':''}" viewBox="${f1(x0)} ${f1(y0)} ${f1(W)} ${f1(H)}" preserveAspectRatio="xMidYMax meet" role="img" aria-label="${tt('{0} 的树',esc(name(rid)))}">`;
  s+=`<g filter="url(#ink)"><ellipse class="${soilC(soilN(rid))}" cx="0" cy="4" rx="${f1(sw*3+26)}" ry="${f1(5+sw*.3)}"/><path class="gr" d="M${f1(x0+4)} 4Q${f1(x0+W*.25)} 0 ${f1(x0+W*.5)} 3T${f1(x1-4)} 3"/>`;
  s+='</g><g filter="url(#wash)">'+C.filter(c=>c[3]===1).map(c=>`<circle class="cn1" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(c[2])}"/>`).join('')+C.filter(c=>c[3]===2).map(c=>`<circle class="cn2" cx="${f1(c[0])}" cy="${f1(c[1])}" r="${f1(c[2])}"/>`).join('')+'</g><g filter="url(#ink)">';
  for(let i=0;i<6;i++){const x=x0+12+R()*(W-24);if(Math.abs(x)<sw*2+8)continue;s+=`<path class="gr" stroke-width="1" d="M${f1(x)} 3l-2-6M${f1(x+3)} 3l1-7M${f1(x+6)} 3l3-5"/>`}
  for(const b of [...g.br].sort((a,c)=>a.d-c.d)){const p=branchPath(b);s+=`<path class="br" d="${p.d}"/><path class="sk" d="${p.sk}"/>`}
  for(const l of g.lf)s+=`<path class="tw" d="M${f1(l.p.x)} ${f1(l.p.y)}L${f1(l.q.x)} ${f1(l.q.y)}"/>`;
  s+='</g><g filter="url(#wash)">';
  for(const l of g.lf){const k=look(l.id),deg=f1(l.a*180/Math.PI),inner=`<g transform="scale(1.35)${k==='flower'||FR(k)?'':` rotate(${deg})`}">${shape(k)}</g>`;
    nowL.set(l.id,k);
    if(prevL&&prevL.get(l.id)!==k)fresh.push([l,k,inner]);
    else s+=`<g transform="translate(${f1(l.q.x)} ${f1(l.q.y)})">${inner}</g>`}
  g.fall.forEach((id,i)=>{const x=(i%2?1:-1)*(sw*2+18+Math.floor(i/2)*16+R()*6);s+=`<g transform="translate(${f1(x)} 1) rotate(${f1(-10+R()*20+(i%2?180:0))})">${shape('fall')}</g>`});
  s+='</g>';
  for(const[l,k,inner]of fresh){
    s+=`<g transform="translate(${f1(l.q.x)} ${f1(l.q.y)})"><g class="pop">${inner}</g>`;
    if(FR(k)||k==='flower')s+=[0,60,120,180,240,300].map(a=>{const r=a*Math.PI/180;return`<circle class="sp" r="1.8" cx="0" cy="${FR(k)?13:0}" style="--dx:${f1(Math.cos(r)*18)}px;--dy:${f1(Math.sin(r)*18)}px"/>`}).join('');
    s+='</g>';
  }
  if(interactive){seenL.set(rid,nowL);seenB.set(rid,g.br.length)}
  if(interactive){
    for(const b of g.br){const p=branchPath(b);s+=`<path class="hitb" d="${p.d}" fill="transparent" stroke="transparent" stroke-width="8" data-id="${esc(b.id)}"><title>${esc(name(b.id))}</title></path>`}
    for(const l of g.lf)s+=`<circle class="hit" cx="${f1(l.q.x)}" cy="${f1(l.q.y)}" r="13" data-id="${esc(l.id)}"><title>${esc(name(l.id))} · ${esc(tt(T.get(l.id).status))}</title></circle>`;
    const s2=sel&&T.has(sel)?sel:null;
    const hitL=g.lf.find(l=>l.id===s2);
    if(hitL)s+=`<circle class="ring${entering||justAdded===s2?' cue':''}" cx="${f1(hitL.q.x)}" cy="${f1(hitL.q.y)}" r="15"/>`;
  }
  return s+'</svg>';
}
const ICON=k=>`<svg class="ico" viewBox="-14 -14 28 28" aria-hidden="true"><g filter="url(#wash)"><g transform="${k==='flower'||FR(k)?(FR(k)?'translate(0 -9)':''):'translate(-8 2) rotate(-30)'}">${shape(k)}</g></g></svg>`;
function treeStats(rid){
  const c={bud:0,leaf:0,flower:0,fruit:0,apple:0,yellow:0,curl:0,fall:0};
  for(const id of sub(rid).slice(1))if(!kids(id).length)c[look(id)]++;
  return c;
}
function counts(rid){
  if(!planted(rid))return`<p class="cts"><span class="seedtag">${tt('种子')}</span></p>`;
  const c=treeStats(rid),x=[['flower',c.flower,tt('待验收')],['yellow',c.yellow,tt('返工')],['fruit',c.fruit,tt('agent 结的果')],['apple',c.apple,tt('亲手结的果')]].filter(a=>a[1]);
  return`<p class="cts">${x.map(([k,n,l])=>`<span title="${l}">${ICON(k)}${n}</span>`).join('')}${grown(rid)?`<span class="seedtag grown">${tt('长成了')}</span>`:''}</p>`;
}
function statLine(rid){
  if(!planted(rid))return tt('还是一颗种子，等你把问题想清楚');
  const c=treeStats(rid),p=[];
  if(c.flower)p.push(tt('{0} 朵花等你验收',c.flower));
  if(c.yellow)p.push(tt('{0} 片黄叶',c.yellow));
  if(c.fruit+c.apple)p.push(tt('结了 {0} 颗果',c.fruit+c.apple));
  const g=c.leaf+c.bud+c.curl;if(g)p.push(tt('{0} 片叶子在长',g));
  return p.length?p.join(' · '):tt('刚发芽，往下拆出第一根枝吧');
}

/* ---------- storage ---------- */
/* 数据存在本机运行的果园服务里（SQLite）。改动先记在待存清单里，攒一小会儿一起发给服务。 */
function setSync(txt,warn){const s=$('#sync');s.classList.toggle('warn',!!warn);$('#b-more').classList.toggle('warn',!!warn);s.lastElementChild.textContent=txt}
const CID=Math.random().toString(36).slice(2,10);
let base=null, revision=null, dirty=false, pulling=false, online=false, saving=null, retry=0;
const current=()=>({tasks:Object.fromEntries(T),bag:Object.fromEntries(B),cfg});
function queue(){
  dirty=true;
  clearTimeout(ft);
  ft=setTimeout(flush,400);
  setSync(tt('保存中…'));
}
function save(id){
  const t=T.get(id);if(!t)return;
  if(placeholders.has(id)&&!isPlaceholder(t))placeholders.delete(id);
  t.updated=Date.now();queue();
}
function isPlaceholder(t){
  const expected=blank(t.parent,t.order);
  if(!t.parent)expected.planted=false;
  return Object.keys(t).every(k=>['created','updated'].includes(k)||same(t[k],expected[k]));
}
const saveCfg=queue;

const draftKey='guoyuan.conflicts';
function showDrafts(){
  $('#conflict').classList.add('on');
  $('#drafts').focus();
}
$('#b-conflict').onclick=showDrafts;
$('#conflict-x').onclick=()=>$('#conflict').classList.remove('on');
try{
  $('#drafts').value=sessionStorage.getItem(draftKey)||'';
  $('#b-conflict').hidden=!$('#drafts').value;
}catch{}
function keepDraft(local, conflicts){
  const draft={at:new Date().toISOString(),conflicts,...changes(base,local)};
  const el=$('#drafts');
  el.value=JSON.stringify(draft,null,2)+'\n'+el.value;
  try{sessionStorage.setItem(draftKey,el.value)}catch{}
  $('#b-conflict').hidden=false;
  showDrafts();
}
function adoptState(s){
  revision=s.revision;
  const remote={tasks:s.tasks,bag:s.bag,cfg:normCfg(s.cfg||{})};
  const local=current();
  const {result,conflicts}=dirty?reconcile(base,local,remote):{result:remote,conflicts:[]};
  if(conflicts.length)keepDraft(local,conflicts);
  base=structuredClone(remote);
  dirty=!same(result,remote);
  if(loaded&&same(result,local))return;
  T=new Map(Object.entries(result.tasks));treeIndex=null;
  B=new Map(Object.entries(result.bag));
  cfg=result.cfg;
  adoptFocus();
  bagCount();
  if(loaded){
    reconcileTimer();
    renderAll();
  }
}
// 串行读取与写入。只推进已确认的快照，等待期间输入的改动留给下一批。
async function sync(){
  try{
    while(pulling||dirty){
      if(pulling){
        pulling=false;
        const state=await GY.state(revision);
        if(state&&(!revision||state.revision!==revision))adoptState(state);
        continue;
      }
      const next=structuredClone(current());
      if(!validTree(next.tasks))throw new Error('invalid tree');
      const b=changes(base,next);
      dirty=false;
      if(!b.cfg&&!b.del.length&&!b.delBag.length&&!Object.keys(b.tasks).length&&!Object.keys(b.bag).length)continue;
      try{
        const ack=await GY.batch({...b,origin:CID},revision);
        base=next;
        revision=ack.revision;
      }catch(e){
        dirty=true;
        if(e.status===409){pulling=true;continue}
        throw e;
      }
    }
    retry=0;
    setSync(online?tt('已保存'):tt('和服务断开了，正在重连'),!online);
    return true;
  }catch(e){
    pulling=true;
    retry=Math.min(retry+1,5);
    setSync(tt('没连上果园服务，改动先留在页面里，稍后重试'),true);
    clearTimeout(ft);
    ft=setTimeout(flush,1000*2**retry);
    return false;
  }
}
function flush(){
  if(saving)return saving;
  if(!loaded)return Promise.resolve(false);
  clearTimeout(ft);
  saving=sync().finally(()=>{saving=null});
  return saving;
}
function refreshState(){
  pulling=true;
  setSync(tt('正在同步…'),true);
  return flush();
}
function bagAdd(text,seed){
  const id='_b'+nid().slice(1),it={text,created:Date.now(),...(seed?{seed}:{})};B.set(id,it);
  queue();bagCount();return id;
}
function bagDrop(id){B.delete(id);queue();bagCount()}
function discardBag(id){
  const item=B.get(id);
  if(!item)return;
  bagDrop(id);
  if(view==='today')renderToday();
  toast(tt('丢掉了'),()=>{
    B.set(id,item);queue();bagCount();
    if(view==='today')renderToday();
  });
}
function bagCount(){const n=B.size,c=$('#bag-n');if(c){c.textContent=n||'';c.hidden=!n}const p=$('#bagp');if(p&&!p.hidden)renderBagL()}
function fromSeed(t,sd,dest){
  if(!sd)return;for(const k of['why','done','check','input'])if(typeof sd[k]==='string')t[k]=sd[k];
  const so=Array.isArray(sd.soil)?sd.soil.filter(e=>e&&typeof e.text==='string'&&e.text.trim()):[];
  if(so.length){const r=T.get(rootOf(dest));if(r){r.soil=[...soilList(r),...so.map(e=>({id:'s'+nid().slice(1),k:SOIL.some(x=>x[0]===e.k)?e.k:'bg',text:e.text}))];save(rootOf(dest))}}
}
const seedInfo=sd=>{if(!sd)return'';const p=[];if(sd.why?.trim())p.push(tt('目的'));if(sd.done?.trim())p.push(tt('完成标准'));const n=Array.isArray(sd.soil)?sd.soil.filter(e=>e?.text?.trim()).length:0;if(n)p.push(tt('{0} 条土壤',n));return p.length?tt('带着{0}',p.join(tt('、'))):''};
function bagMove(id,dest){
  const it=B.get(id);if(!it)return;
  if(dest==='_new'){const r=kids(null),n=nid(),t=blank(null,r.length?T.get(r.at(-1)).order+1:1);t.title=it.text;if(it.seed){for(const k of['why','done','check','input'])if(typeof it.seed[k]==='string')t[k]=it.seed[k];if(Array.isArray(it.seed.soil))t.soil=it.seed.soil;if(it.seed.checks&&typeof it.seed.checks==='object')t.checks={...t.checks,...it.seed.checks}}t.planted=false;putTask(n,t);bagDrop(id);toast(tt('成了一颗新种子'));renderAll();return n}
  else if(T.has(dest)){const ks=kids(dest),n=nid(),t=blank(dest,ks.length?T.get(ks.at(-1)).order+1:1);t.title=it.text;fromSeed(t,it.seed,dest);putTask(n,t);regrow(n,true);bagDrop(id);toast(tt('放进了「{0}」',name(dest)))}
  renderAll();
}
function drop(ids){
  for(const id of ids)T.delete(id);
  treeIndex=null;
  queue();
}
/* 以前的版本把数据存在浏览器 localStorage 里。服务端还是空的时候，提出把它搬过来。 */
const MIG='guoyuan.migrated';
function checkMigrate(s){
  if(Object.keys(s.tasks).length||Object.keys(s.bag).length)return;
  try{if(localStorage.getItem(MIG))return}catch(e){return}
  let t={},b={},c=null;
  try{t=JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){}
  try{b=JSON.parse(localStorage.getItem(LS3)||'{}')||{}}catch(e){}
  try{c=JSON.parse(localStorage.getItem(LS2)||'null')}catch(e){}
  const n=Object.keys(t).length,nb=Object.keys(b).length;if(!n&&!nb)return;
  $('#mig-p').textContent=tt('这个浏览器里还留着之前存在本机浏览器的果园：{0}。要把它们搬进果园服务吗？浏览器里的旧数据会原样留着，不会删。',tt('{0} 个任务',n)+(nb?tt('、')+tt('{0} 颗种子袋里的种子',nb):''));
  const close=()=>$('#mig').classList.remove('on');
  $('#mig-n').onclick=()=>{try{localStorage.setItem(MIG,'skip')}catch(e){}close()};
  $('#mig-y').onclick=()=>{
    for(const k in t)if(t[k]&&typeof t[k]==='object'){T.set(k,t[k])}
    treeIndex=null;
    for(const k in b)if(b[k]&&typeof b[k].text==='string'){B.set(k,b[k])}
    if(c&&typeof c==='object'){cfg=normCfg(c);adoptFocus()}
    queue();flush().then(ok=>{if(ok)try{localStorage.setItem(MIG,new Date().toISOString())}catch{}})
    close();bagCount();renderAll();toast(tt('搬过来了 {0}',tt('{0} 个任务',n)+(nb?tt('、')+tt('{0} 颗种子',nb):'')));
  };
  $('#mig').classList.add('on');$('#mig-y').focus();
}
addEventListener('pagehide',()=>{
  if(loaded&&dirty&&!saving&&validTree(current().tasks))GY.batch({...changes(base,current()),origin:CID},revision,true).catch(()=>{});
});
addEventListener('pageshow',e=>{if(e.persisted&&loaded)refreshState()});
async function boot(){
  setSync(tt('正在载入…'));
  renderAll();
  let s;
  try{s=await GY.state()}
  catch(e){
    const msg=tt('连不上果园服务，请重试');
    setSync(msg,true);
    $('#left').innerHTML='<div class="empty"><p>'+msg+'</p><button class="btn pri" id="retry">'+tt('重试')+'</button></div>';
    $('#retry').onclick=boot;
    return;
  }
  adoptState(s);
  mode='srv';loaded=true;
  $('gy-header').inert=false;
  reconcileTimer();
  route();
  GY.events(m=>{if(m.origin!==CID)refreshState()},ok=>{
    online=ok;
    if(ok)refreshState();
    else setSync(tt('和服务断开了，正在重连'),true);
  });
  checkMigrate(s);
}
/* ---------- views ---------- */
function setView(v,id){
  R.classList.remove('open');view=v;mini=false;if(id!==undefined)cur=id;
  if(v==='today'){pane='ov';pick=null}
  document.body.dataset.view=v;
  $('#tab-garden').setAttribute('aria-selected',v==='garden'||v==='tend');$('#tab-today').setAttribute('aria-selected',v==='today');$('#tab-stats').setAttribute('aria-selected',v==='stats');
  const h=v==='tend'&&cur?'#tree-'+cur:'#'+v;
  if(location.hash!==h)try{location.hash=h}catch(e){}
  $('#left').setAttribute('aria-label',tt({garden:'林间',tend:'一棵树',today:'朝夕',stats:'四时'}[v]));
  entering=true;renderAll();entering=false;$('#left').scrollTop=0;
}
function route(){
  const h=location.hash.slice(1);
  if(h.startsWith('today/start/')){enterBlock(h.slice(12));return}
  if(h.startsWith('tree-')&&T.has(h.slice(5))){sel=sel&&rootOf(sel)===h.slice(5)?sel:h.slice(5);setView('tend',h.slice(5))}
  else setView(h==='today'||h==='stats'?h:'garden');
}
/* 状态栏图标点了某个时段（#today/start/<id>）。先把网址换回 #today，刷新或后退时不会再开始一次。 */
function enterBlock(id){
  history.replaceState(null,'','#today');setView('today');
  const b=blk(id);if(mode!=='srv'||!b||(focusB===id&&focusDay===ymd(new Date())))return;
  if(focusB){const m=stopTask();if(m)toast(tt('记了 {0}',fmtMin(m)))}
  startFocus(id,b.done?0:cfg.durs[b.type]);
}
window.addEventListener('hashchange',()=>{if(!loaded)return;const h=view==='tend'&&cur?'#tree-'+cur:'#'+view;if(location.hash!==h)route()});
function renderAll(){
  if(!loaded){$('#left').innerHTML=`<div class="loading">${tt('正在载入…')}</div>`;renderDetail();return}
  reconcileTimer();
  if(view==='tend'&&!T.has(cur)){setView('garden');return}
  ({garden:renderGarden,tend:renderTend,today:renderToday,stats:renderStats})[view]();
  if(view==='today'&&pane!=='task')return; // 朝夕总览和时段预览已经与左栏一起绘制。
  // 路由和选择变化时必须更换表单。只有同一任务的文本编辑器才恢复光标。
  const a=document.activeElement;
  const editing=detailBound()&&R.contains(a)&&a.matches('textarea');
  const field=editing&&(a.id?'#d-title':a.dataset.f?'[data-f="'+a.dataset.f+'"]':
    a.dataset.sid?'[data-sid="'+CSS.escape(a.dataset.sid)+'"]':null);
  const start=editing&&a.selectionStart,end=editing&&a.selectionEnd;
  renderDetail();
  if(field&&detailBound()){
    const input=R.querySelector(field);
    if(input){input.focus({preventScroll:true});input.setSelectionRange(start,end)}
  }
}

let barnOpen=false;
function renderGarden(){
  const L=$('#left'),all=kids(null),roots=all.filter(r=>!archived(r)),barn=all.filter(archived);
  if(!all.length){
    L.innerHTML=`<div class="empty">${seedSVG()}<h2>${tt('空空的果园')}</h2><p>${tt('每个研究主题是一颗种子。把问题想清楚了就播种，往下拆出的任务会长成枝叶。')}</p>
<div class="acts"><button class="btn pri" data-a="seed">${tt('播下第一颗种子')}</button><button class="btn" data-a="sample">${tt('看看示例')}</button></div></div>`;return}
  const bits=[];  L.innerHTML=`<div class="gh"><h2>${tt('你的果园')}</h2></div>
<div class="plots${entering?' enter':''}">${roots.map((r,i)=>`<button class="plot" style="--i:${i}" data-tree="${esc(r)}">${treeSVG(r)}<h3>${esc(name(r))}</h3>${counts(r)}</button>`).join('')}
<button class="plot new" style="--i:${roots.length}" data-a="seed">${seedSVG()}<span>${tt('＋ 播下新种子')}</span></button></div>
${barn.length?`<details class="barn"${barnOpen?' open':''}><summary>${tt('果仓 · {0} 棵长成的树',barn.length)}</summary><div class="plots">${barn.map(r=>`<button class="plot small" data-tree="${esc(r)}">${treeSVG(r)}<h3>${esc(name(r))}</h3>${counts(r)}</button>`).join('')}</div></details>`:''}`;
  L.querySelector('.barn')?.addEventListener('toggle',e=>{barnOpen=e.target.open});
  if(hero){const el=document.querySelector(`.plot[data-tree="${CSS.escape(hero)}"] svg.tree`);if(el)el.style.viewTransitionName='hero';hero=null}
}
const KEY=[['bud',tt('嫩芽 待处理')],['leaf',tt('绿叶 进行中')],['flower',tt('花苞 待验收')],['fruit',tt('橘子 agent 结的')],['apple',tt('苹果 亲手结的')],['yellow',tt('黄叶 返工')],['curl',tt('卷芽 还在想')]];
function renderTend(){
  const L=$('#left'),rid=cur;
  const a=document.activeElement;let fid=null,off=null;
  if(a?.classList?.contains('t')){fid=a.closest('.row').dataset.id;off=caret(a)}
  let h=`<div class="tend-h"><button class="back" data-a="garden">‹ ${tt('林间')}</button><span class="sp"></span><button class="soilb" data-a="soil" title="${tt('这棵树的项目背景，派发时会带进指令')}">${SOILI}${tt('土壤')} <b>${soilN(rid)||''}</b></button></div>
${archived(rid)?`<p class="barnnote">${tt('这棵树在果仓里。给它加新任务，或者有任务返工，它会自动回到林间。')}</p>`:''}<div class="stage${mini?' shrunk':''}${entering?' enter':''}" id="stage">${treeSVG(rid,'big',true)}</div>`;
  if(planted(rid)&&kids(rid).length)h+=`<div class="key">${KEY.map(([k,l])=>`<span>${ICON(k)}${l}</span>`).join('')}</div>`;
  h+=`<div class="ol">`;
  if(planted(rid))h+=`<div class="hint"><span><kbd>Enter</kbd> ${tt('新任务')}</span><span><kbd>Tab</kbd> ${tt('缩进')} · <kbd>Shift</kbd>+<kbd>Tab</kbd> ${tt('提出')}</span><span><kbd>Alt</kbd>+<kbd>↑↓</kbd> ${tt('调整顺序')}</span><span><kbd>Ctrl/⌘</kbd>+<kbd>⌫</kbd> ${tt('砍掉')}</span></div>`;
  const walk=(id,d)=>{h+=rowHTML(id,d);if(!T.get(id).collapsed)kids(id).forEach(k=>walk(k,d+1))};
  walk(rid,0);
  if(planted(rid)&&!kids(rid).length)h+=`<button class="firstb" data-a="first">${tt('＋ 长出第一根枝')}</button>`;
  L.innerHTML=h+'</div>';
  if(hero===rid){const sv=$('#stage svg');if(sv)sv.style.viewTransitionName='hero';hero=null}
  if(fid&&T.has(fid))focusT(fid,off);
}
function rowHTML(id,d){
  const t=T.get(id),ks=kids(id),k=t.kind;
  let meta='';
  if(!d&&!planted(id))meta=`<span class="seedtag">${tt('种子')}</span>`;
  else if(ks.length&&d&&t.closed)meta=`<span class="seedtag grown">${tt('结完了')}</span>`;
  else if(ks.length&&d&&ripe(id))meta=`<span class="seedtag ripe" title="${tt('下面的果都收了，去确认一下')}">${tt('果都收了')}</span>`;
  else if(!ks.length&&d)meta=`<span class="lfst" title="${esc(tt(t.status))}" aria-label="${esc(tt(t.status))}">${ICON(look(id))}</span>`;
  return`<div class="row${id===justAdded?' enter':''}${d?'':' root'}${id===sel?' sel':''}${t.status==='通过'&&!ks.length&&d?' done':''}" data-id="${esc(id)}">
<span class="gd" style="--d:${d}"></span>
<button class="car${ks.length?'':' none'}" aria-expanded="${!t.collapsed}" aria-label="${t.collapsed?tt('展开'):tt('折叠')}" tabindex="${ks.length?0:-1}"><svg viewBox="0 0 12 12"><path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
${d?`<span class="kd ${KC[k]||''}" title="${k?esc(tt(k)+' · '+KHINT[k]):tt('还没归类')}">${k?kIcon(k):'·'}</span>`:''}
<span class="t" data-placeholder="${tt('写下任务…')}" contenteditable="plaintext-only" spellcheck="false">${esc(t.title)}</span>
<span class="meta">${meta}</span>
<button class="add" aria-label="${tt('长出子任务')}" title="${tt('长出子任务')}">＋</button>${d?`<button class="rm" aria-label="${tt('砍掉')}" title="${tt('砍掉（Ctrl/⌘ + Backspace）')}">${axeI}</button>`:''}</div>`;
}
function caret(el){const s=getSelection();return s.rangeCount&&el.contains(s.anchorNode)?s.anchorOffset:null}
function focusT(id,pos){
  const el=document.querySelector(`#left .row[data-id="${CSS.escape(id)}"] .t`);if(!el)return;
  el.focus();const r=document.createRange(),tn=el.firstChild;
  if(tn&&pos!=null&&pos!=='end')r.setStart(tn,Math.min(pos,tn.length));else{r.selectNodeContents(el);r.collapse(false)}
  r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r);
}
let stT=null,mini=false;
const L0=$('#left');
L0.addEventListener('scroll',()=>{
  if(view!=='tend')return;const st=$('#stage'),th=document.querySelector('#left .tend-h');if(!st||!th)return;
  const S0=th.getBoundingClientRect().bottom-L0.getBoundingClientRect().top+L0.scrollTop;
  if(!mini){const H=st.offsetHeight;if(L0.scrollTop>S0+H-140){mini=true;st.classList.add('shrunk');const d=H-st.offsetHeight;if(d>0)L0.scrollTop-=d}}
  else if(L0.scrollTop<S0){const h=st.offsetHeight;mini=false;st.classList.remove('shrunk');const d=st.offsetHeight-h;if(d>0)L0.scrollTop+=d}
},{passive:true});
// 选中、改名、编辑土壤都不改变树形。保留原 SVG 和正在播放的动画。
function highlightLeaf(id){
  const svg=$('#stage svg.tree');
  if(!svg)return;
  const hit=svg.querySelector('.hit[data-id="'+CSS.escape(id)+'"]');
  // 切换叶子时只替换圆环，快速连选也只保留最后一次提示。
  svg.querySelector('.ring')?.remove();
  if(!hit)return;
  const ring=document.createElementNS(svg.namespaceURI,'circle');
  ring.setAttribute('class','ring cue');ring.setAttribute('r','15');
  for(const attr of ['cx','cy'])ring.setAttribute(attr,hit.getAttribute(attr));
  svg.append(ring);
}
function refreshTreeTitle(id){
  if(view!=='tend')return;
  const hit=$('#stage [data-id="'+CSS.escape(id)+'"]');
  if(hit)hit.querySelector('title').textContent=name(id)+(hit.classList.contains('hit')?' · '+tt(T.get(id).status):'');
  if(id===cur)$('#stage svg[role="img"]')?.setAttribute('aria-label',tt('{0} 的树',name(id)));
}
function visible(){return[...document.querySelectorAll('#left .row')].map(r=>r.dataset.id)}

// 只有刚插入、从未填写过的空行允许用退格直接移除。
const placeholders=new Set();
function newSeed(pick){
  if(pick&&B.size){setTimeout(()=>bagOpen(true,true),0);return}
  const r=kids(null),n=nid();
  const t=blank(null,r.length?T.get(r.at(-1)).order+1:1);placeholders.add(n);t.planted=false;putTask(n,t);
  sel=n;setView('tend',n);focusT(n);
}
function needPlant(id){
  const r=rootOf(id);if(planted(r))return false;
  sel=r;renderAll();openD();toast(tt('先播种：把问题想清楚，勾上“目标清楚”再点“播种”'));return true;
}
function regrow(id,quiet){
  if(!T.has(id))return;
  reconcileTimer();
  for(const a of [...anc(id),id]){const t=T.get(a);if(t?.parent&&t.closed&&!ripe(a)){t.closed=null;save(a)}}
  const r=rootOf(id),rt=T.get(r);
  if($('#rw.on')&&$('#rw-a').dataset.r===r&&!ripe(r))$('#rw').classList.remove('on');
  if(rt&&rt.archived&&!ripe(r)){rt.archived=null;rt.grownAt=null;save(r);if(!quiet)toast(tt('「{0}」从果仓回到林间，继续长',name(r)))}
}
function addChild(pid){
  if(needPlant(pid))return;
  const p=T.get(pid),ks=kids(pid);
  if(p.collapsed){p.collapsed=false;save(pid)}
  const n=nid();placeholders.add(n);putTask(n,blank(pid,ks.length?T.get(ks.at(-1)).order+1:1));regrow(n);
  sel=n;justAdded=n;renderTend();justAdded=null;renderDetail();focusT(n);
}
function addAfter(id){
  const t=T.get(id);if(!t.parent){addChild(id);return}
  const s=kids(t.parent),i=s.indexOf(id),nx=s[i+1],n=nid();
  placeholders.add(n);putTask(n,blank(t.parent,nx?(t.order+T.get(nx).order)/2:t.order+1));regrow(n);
  sel=n;justAdded=n;renderTend();justAdded=null;renderDetail();focusT(n);
}
function indent(id){
  const t=T.get(id);if(!t.parent)return;
  const s=kids(t.parent),i=s.indexOf(id);if(i<1)return;
  const p=s[i-1],pk=kids(p);
  reposition(id,p,pk.length?T.get(pk.at(-1)).order+1:1);T.get(p).collapsed=false;save(p);regrow(id,true);renderAll();
}
function outdent(id){
  const t=T.get(id);if(!t.parent)return;
  const old=t.parent,p=T.get(old);if(!p.parent){toast(tt('已经长在主干上了'));return}
  const s=kids(p.parent),i=s.indexOf(t.parent),nx=s[i+1];
  reposition(id,p.parent,nx?(p.order+T.get(nx).order)/2:p.order+1);regrow(old,true);regrow(id,true);renderAll();
}
function move(id,dir){
  const t=T.get(id);if(!t.parent)return;
  const s=kids(t.parent),i=s.indexOf(id),j=i+dir;if(j<0||j>=s.length)return;
  const old=t.order;
  reposition(id,t.parent,T.get(s[j]).order);reposition(s[j],t.parent,old);renderTend();focusT(id);
}
let undoBuf=null,toastT=null;
function toast(msg,undo,label){
  $('#toast-t').textContent=msg;$('#toast-u').hidden=!undo;$('#toast-u').textContent=label||tt('撤销');undoBuf=undo||null;
  $('#toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>{$('#toast').classList.remove('on');undoBuf=null},5000);
}
function remove(id,quiet){
  if(!T.has(id))return;
  const ids=sub(id),parent=T.get(id).parent;
  if(curT&&ids.includes(curT.id))stopTask();
  const bak=ids.map(i=>[i,JSON.parse(JSON.stringify(T.get(i)))]),wasRoot=!T.get(id).parent;
  const v=visible(),prev=v[v.indexOf(id)-1];
  drop(ids);if(parent)regrow(parent,true);if(ids.includes(sel))sel=null;
  if(wasRoot&&view==='tend')setView('garden');else renderAll();
  if(!quiet)toast(wasRoot?tt('这棵树砍掉了'):ids.length>1?tt('砍掉了 {0} 个任务',ids.length):tt('砍掉了 1 个任务'),()=>{if(parent&&!T.has(parent)){toast(tt('上级任务已删除，无法撤销'));return}
    for(const[k,t]of bak)putTask(k,t);regrow(id,true);renderAll()});
  return prev;
}

const L=$('#left');
L.addEventListener('click',e=>{
  if(e.target.closest('select'))return;
  const bd=e.target.closest('[data-bagdel]');
  if(bd){discardBag(bd.closest('[data-bag]').dataset.bag);return}
  const tf=e.target.closest('[data-tf]');if(tf){treeF=tf.dataset.tf||null;renderToday();return}
  const bk=e.target.closest('[data-blk]');if(bk){blockAct(bk.dataset.blk);return}
  const bc=e.target.closest('.blk[data-b]');if(bc&&!focusB){pick=bc.dataset.b;pane='blk';document.querySelectorAll('.blk.picked').forEach(x=>x.classList.remove('picked'));bc.classList.add('picked');renderTodayRight();[...$('#right').children].forEach(c=>anim(c,[{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'}));openD();return}
  const a=e.target.closest('[data-a]');
  if(a){const x=a.dataset.a;if(x==='seed')newSeed(true);if(x==='first')addChild(cur);if(x==='soil')goSoil(cur);if(x==='sample')sample();if(x==='garden'){heroOn($('#stage svg'));hero=cur;vt(()=>setView('garden'))}return}
  const pl=e.target.closest('[data-tree]');if(pl){const id=pl.dataset.tree;heroOn(pl.querySelector('svg.tree'));hero=id;vt(()=>{sel=id;setView('tend',id)});return}
  const hit=e.target.closest('svg [data-id]');if(hit){select(hit.dataset.id);openD();return}
  const rb=e.target.closest('[data-rg]');if(rb){rg=rb.dataset.rg;renderStats();return}
  const it=e.target.closest('.it');
  if(it&&view==='stats'){
    const id=it.dataset.id;
    clearHero();vt(()=>{locateTask(id);openD()});return
  }
  if(it){todayAct(e,it);return}
  const r=e.target.closest('.row');if(!r)return;const id=r.dataset.id;
  if(e.target.closest('.car')){const t=T.get(id);t.collapsed=!t.collapsed;save(id);renderTend();return}
  if(e.target.closest('.add')){addChild(id);return}
  if(e.target.closest('.rm')){remove(id);return}
  if(!e.target.closest('.t')){select(id);openD()}
});
L.addEventListener('change',e=>{
  const tr=e.target.dataset?.tr;if(tr&&curT){const v=e.target.value;if(!/^\d\d:\d\d$/.test(v)){renderToday();return}const ts=tsOf(v);
    if(tr==='s'){if(ts>Date.now()){toast(tt('开始时间不能晚于现在'))}else if(focusStart&&ts<focusStart-6e4){toast(tt('不能早于这段深耕开始的 {0}',hmOf(focusStart)))}else curT.s=ts}
    else{const se=sessEnd();if(ts<=curT.s)toast(tt('结束时间要晚于开始时间'));else if(se&&ts>se){curT.e=null;toast(tt('最晚只能到深耕结束的 {0}',hmOf(se)))}else curT.e=ts}
    saveFocus();renderToday();return}const sl=e.target.closest('.bagsel');if(sl&&sl.value){const it=sl.closest('[data-bag]');it.classList.add('out');const v=sl.value;setTimeout(()=>bagMove(it.dataset.bag,v),RM()?0:220)}});
L.addEventListener('focusin',e=>{if(e.target.classList.contains('t'))select(e.target.closest('.row').dataset.id)});
L.addEventListener('input',e=>{
  if(!e.target.classList.contains('t'))return;
  const id=e.target.closest('.row').dataset.id,t=T.get(id);if(!t)return;
  t.title=e.target.textContent.replace(/\n/g,' ');save(id);
  refreshTreeTitle(id);
  if(id===sel){const d=$('#d-title');if(d&&document.activeElement!==d){d.value=t.title;grow2(d)}refreshInstruction()}
});
L.addEventListener('paste',e=>{
  if(!e.target.classList.contains('t'))return;e.preventDefault();
  document.execCommand('insertText',false,(e.clipboardData?.getData('text/plain')||'').replace(/\s*\n\s*/g,' '));
});
function activateItem(e){
  if(e.key!=='Enter'||!e.target.matches('.tx[tabindex]')||e.isComposing)return false;
  e.preventDefault();e.target.click();return true;
}
L.addEventListener('keydown',e=>{
  const el=e.target;
  if(activateItem(e))return;
  if(!el.classList.contains('t')||e.isComposing||e.keyCode===229)return;
  const id=el.closest('.row').dataset.id;
  if(e.key==='Enter'){e.preventDefault();addAfter(id)}
  else if(e.key==='Tab'){e.preventDefault();e.shiftKey?outdent(id):indent(id)}
  else if((e.metaKey||e.ctrlKey)&&e.key==='Backspace'){e.preventDefault();if(T.get(id).parent){const p=remove(id);if(p&&T.has(p))focusT(p)}}
  else if(e.key==='Backspace'&&!el.textContent&&!kids(id).length){e.preventDefault();
    if(placeholders.has(id)&&isPlaceholder(T.get(id))){const p=remove(id,true);if(p)focusT(p)}
    else toast(tt('已保留这条记录，需要删除请点“砍掉”'))}
  else if(e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();move(id,e.key==='ArrowUp'?-1:1)}
  else if(e.key==='ArrowUp'||e.key==='ArrowDown'){const v=visible(),n=v[v.indexOf(id)+(e.key==='ArrowUp'?-1:1)];if(n){e.preventDefault();focusT(n)}}
  else if(e.key==='Escape')el.blur();
});

/* ---------- detail ---------- */
function grow2(t){t.style.height='auto';t.style.height=t.scrollHeight+2+'px'}
function fitDetailFields(){
  // 高度分批读写，避免逐项触发布局。字体切换后需重新测量折行。
  const fields=[...R.querySelectorAll('textarea')];
  for(const el of fields)el.style.height='auto';
  const heights=fields.map(el=>el.scrollHeight+2);
  fields.forEach((el,i)=>{el.style.height=heights[i]+'px'});
}
function select(id,keep){
  if(sel===id&&!keep)return;
  sel=id;
  document.querySelectorAll('#left .row.sel').forEach(r=>r.classList.remove('sel'));
  document.querySelector(`#left .row[data-id="${CSS.escape(id||'')}"]`)?.classList.add('sel');
  if(view==='tend')highlightLeaf(id);
  if(view==='today')pane='task';
  renderDetail();
  [...$('#right').children].forEach(c=>anim(c,[{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'}));
}
function sRm(id){return`<button class="srm" data-srm="${esc(id)}" aria-label="${tt('删掉这条')}" title="${tt('删掉这条')}">${axeI}</button>`}
function sGhost(k){const ph=(SOIL.find(x=>x[0]===k)||[])[2]||'';return`<div class="sent"><textarea data-snew="${k}" rows="1" placeholder="${esc(ph)}"></textarea></div>`}
function soilHTML(id){
  const L2=soilList(T.get(id)),n=soilN(id);
  return`<div class="sec soilsec" id="d-soilsec"><h3>${SOILI}${tt('土壤')}<small>${n?tt('{0} 条',n):''}</small></h3>${SOIL.map(([k,l])=>{const es=L2.filter(e=>e.k===k);
    return`<div class="sgrp" data-k="${k}"><div class="sgh"><span>${l}</span><button class="sadd" data-sadd="${k}" aria-label="${tt('再加一条{0}',l)}" title="${tt('再加一条')}">＋</button></div>${es.map(e=>`<div class="sent"><textarea data-sid="${esc(e.id)}" rows="1">${esc(e.text)}</textarea>${sRm(e.id)}</div>`).join('')}${es.length?'':sGhost(k)}</div>`}).join('')}</div>`;
}
function soilCount(){
  const n=soilN(sel),sm=$('#d-soilsec h3 small');if(sm)sm.textContent=n?tt('{0} 条',n):'';
  const sb=$('.soilb b');if(sb)sb.textContent=n||'';
  $('#stage .soil')?.setAttribute('class',soilC(n));
}
function soilDel(sid,quiet){const t=T.get(sel);if(!t)return;t.soil=soilList(t).filter(e=>e.id!==sid);save(sel);soilCount()}
function goSoil(rid){
  if(!T.has(rid))return;
  const run=()=>{sel=rid;if(view!=='tend')setView('tend',rid);else renderAll();select(rid,true);openD();setTimeout(()=>{const x=$('#d-soilsec');if(x){x.scrollIntoView({behavior:RM()?'auto':'smooth',block:'start'});x.querySelector('textarea')?.focus({preventScroll:true})}},80)};
  if(view!=='tend'){clearHero();vt(run)}else run();
}
function openD(){if(matchMedia('(max-width:860px)').matches)$('#right').classList.add('open')}
const SPR=`<svg viewBox="0 0 40 40" aria-hidden="true"><g filter="url(#ink)"><ellipse cx="20" cy="35" rx="11" ry="2.6" style="fill:var(--soil)"/><path d="M20 35C20 27 19.5 22 20.5 15" stroke="#6b4c33" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M20.3 19C15 19.5 9.5 16 9 9.5c6-.6 11 3 11.3 9.5z" fill="#94cb7f" stroke="#5d9a52"/><path d="M20.6 15.5C25 15 30.5 11 30.6 5c-6 .1-10.4 4.4-10 10.5z" fill="#b5dc9f" stroke="#5d9a52"/></g></svg>`;
function renderDetail(){
  if(view==='today'&&pane!=='task'){renderTodayRight();return}
  const R=$('#right');
  if(!sel||!T.has(sel)){delete R.dataset.task;R.innerHTML=`<div class="dempty">${SPR}</div>`;R.classList.remove('open');return}
  const id=sel,t=T.get(id),p=anc(id),ks=kids(id),isRoot=!t.parent,seed=isRoot&&!planted(id);
  if(R.dataset.task!==id||R.dataset.view!==view)R.scrollTop=0;
  R.dataset.task=id;R.dataset.view=view;
  const FL=[['why',tt('目的（为什么做）'),tt('做这件事是为了…')],['done',tt('完成标准'),tt('做到什么程度算完成')],['check',tt('检验方式'),tt('你打算怎么检查结果')],['input',tt('输入 / 背景'),tt('需要的数据、文件、背景信息')]].filter(x=>!seed&&!isRoot||x[0]==='why'||x[0]==='done');
  const chk=list=>`<div class="chks">${list.map(([k,l])=>`<button class="chk" data-c="${k}" aria-pressed="${!!t.checks?.[k]}"><i>✓</i>${l}</button>`).join('')}</div>`;
  const pb=view==='today'&&pick&&blk(pick);
  let h=`<div class="dh">${view==='today'?`<button class="back2" data-back>‹ ${esc(pb?bname(pb):tt('朝夕'))}</button>`:`<button class="close" id="d-close">‹ ${tt('返回')}</button>`}
<div class="crumb">${p.length?p.map(x=>`<button data-go="${esc(x)}">${esc(name(x))}</button>`).join('<span>›</span>'):`<span>${seed?tt('一颗种子'):tt('一棵树的主干')}</span>`}</div>
<textarea class="dt" id="d-title" rows="1" placeholder="${isRoot?tt('这个课题想回答什么问题？'):tt('写下任务…')}" aria-label="${tt('名称')}">${esc(t.title)}</textarea></div>
<div class="sec">${FL.map(([f,l,ph])=>`<label class="fld"><span>${l}</span><textarea data-f="${f}" rows="1" placeholder="${ph}">${esc(t[f])}</textarea></label>`).join('')}</div>`;
  if(view==='today'){
    h+=`<div class="sec acts"><button class="mini" data-locate>${tt('定位到树上')}</button>
      ${!isRoot?`<button class="mini ok" data-split>${tt('新增子任务')}</button>`:''}</div>`;
  }
  if(isRoot)h+=soilHTML(id);
  if(seed)h+=`<div class="sec seedbox"><h3>${tt('想清楚了吗')}</h3>${chk(CHECKS.slice(0,1))}<button class="btn pri plant" id="d-plant"${t.checks?.goal?'':' disabled'}>${tt('播种')}</button><button class="mini tobag" id="d-tobag">${BAGI}${tt('还没想好，收回种子袋')}</button></div>`;
  else if(isRoot&&t.archived)h+=`<div class="sec grownbox"><h3>${tt('在果仓里')}</h3>${counts(id)}<p>${tt('想再长新枝，就把它拿回林间。')}</p><button class="btn" id="d-unarch">${tt('拿回林间')}</button></div>`;
  else if(isRoot&&ripe(id))h+=`<div class="sec grownbox"><h3>${tt('果都收了')}</h3>${counts(id)}<p>${esc(ripeNote(id))}</p><button class="btn pri" id="d-arch">${tt('长成了，收进果仓')}</button></div>`;
  else if(isRoot)h+=`<div class="sec">${counts(id)}</div>`;
  else h+=(ks.length&&ripe(id)?`<div class="sec grownbox"><h3>${t.closed?tt('这根枝结完了'):tt('这根枝的果都收了')}</h3><p>${t.done.trim()?tt('它的完成标准是“{0}”。',esc(t.done.trim())):''}${t.closed?tt('要是还得往下做，就再长新枝，它会自动重新打开。'):tt('达到了就点“结完了”；还没有，就继续往下长新枝。')}</p>${t.closed?`<button class="btn" id="d-reopen">${tt('还要再长')}</button>`:`<button class="btn pri" id="d-closebr">${tt('结完了')}</button>`}</div>`:'')+`<div class="sec"><h3>${tt('能派给 agent 吗')}</h3>${chk(CHECKS)}<div class="sug" id="d-sug"></div></div>
<div class="sec"><h3>${tt('归类')}</h3><div class="seg kinds">${KINDS.map(k=>`<button class="${KC[k]}" data-k="${k}" aria-pressed="${t.kind===k}" title="${KHINT[k]}">${kIcon(k)}${tt(k)}</button>`).join('')}</div></div>
${planSec(t,ks)}
<div class="sec ins" id="d-ins" hidden><h3>${tt('给 agent 的指令')}</h3><pre id="d-pre"></pre><button class="btn pri" id="d-copy">${t.status==='返工'?tt('复制指令，重新派发'):t.status==='待处理'?tt('复制指令，派出去'):tt('复制指令')}</button>
${t.sentText?`<details class="sent-copy"><summary>${tt('上次派发的指令')}</summary><pre>${esc(t.sentText)}</pre></details>`:''}</div>
<div class="sec"><h3>${tt('状态')}</h3><div class="seg">${STATUS.map(s=>`<button data-s="${s}" aria-pressed="${t.status===s}">${tt(s)}</button>`).join('')}</div></div>
<div class="sec"><label class="fld"><span>${tt('检验记录')}</span><textarea data-f="log" rows="1" placeholder="${tt('验收时发现了什么')}">${esc(t.log)}</textarea></label>
<div class="cause" id="d-cause"${t.status==='返工'?'':' hidden'}><h3>${tt('没做好的原因')}</h3><div class="seg">${Object.keys(CAUSES).map(c=>`<button data-cz="${c}" aria-pressed="${t.cause===c}">${tt(c)}</button>`).join('')}</div><p id="d-cz">${esc(CAUSES[t.cause]||'')}</p><button class="mini ok" data-gosoil${t.cause==='背景缺失'?'':' hidden'}>${SOILI}${tt('去补土壤')}</button></div></div>`;
  R.innerHTML=h+`<div class="dfoot"><span></span><button class="del" id="d-del">${axeI}${isRoot?tt('砍掉这棵树'):tt('砍掉')+(ks.length?tt('（含下级）'):'')}</button></div>`;
  refreshD();
  fitDetailFields();
}
function refreshD(){
  const id=sel,t=T.get(id);if(!t)return;
  const box=$('#d-sug');
  if(box){const s=suggest(id);box.innerHTML=`<span class="kd ${KC[s.k]||''}">${s.k?kIcon(s.k):'⋯'}</span><p>${esc(tt(s.a))}</p>${s.a==='可以派，先补背景'?`<button class="mini" data-gosoil>${SOILI}${tt('补土壤')}</button>`:''}${s.k&&s.k!==t.kind&&t.parent?`<button class="mini ok" id="d-take">${tt('归为“{0}”',esc(tt(s.k)))}</button>`:''}`}
  const pl=$('#d-plant');if(pl)pl.disabled=!t.checks?.goal;
  const ins=$('#d-ins');if(ins){ins.hidden=t.kind!=='派';refreshInstruction()}
}
function refreshInstruction(){
  const pre=$('#d-ins:not([hidden]) #d-pre');
  if(pre)pre.textContent=instruction(sel);
}
const R=$('#right');
function detailBound(){
  return R.dataset.task===sel&&R.dataset.view===view&&T.has(sel)&&
    (view==='tend'?rootOf(sel)===cur:view==='today'&&pane==='task');
}
R.addEventListener('input',e=>{
  if(!detailBound())return;
  const el=e.target,t=T.get(sel);
  if(el.id==='d-title'){t.title=el.value.replace(/\n/g,' ');grow2(el);save(sel);const r=document.querySelector(`#left .row[data-id="${CSS.escape(sel)}"] .t`);if(r)r.textContent=t.title;
    if(view==='today')document.querySelectorAll('#left .it[data-id="'+CSS.escape(sel)+'"] .tx').forEach(tx=>{
      if(tx.firstChild?.nodeType===Node.TEXT_NODE)tx.firstChild.data=name(sel);
    });
    refreshTreeTitle(sel);refreshInstruction();return}
  if(el.dataset.sid||el.dataset.snew){
    const L2=soilList(t).map(e=>({...e}));
    if(el.dataset.snew){
      const k=el.dataset.snew,e={id:'s'+nid().slice(1),k,text:el.value};
      const prev=[...el.closest('.sgrp').querySelectorAll('textarea[data-sid]')].filter(x=>x.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING).pop();
      const i=prev?L2.findIndex(x=>x.id===prev.dataset.sid):-1;
      if(i>=0)L2.splice(i+1,0,e);else L2.push(e);
      el.dataset.sid=e.id;delete el.dataset.snew;
      el.insertAdjacentHTML('afterend',sRm(e.id));
    }else{const e=L2.find(x=>x.id===el.dataset.sid);if(e)e.text=el.value}
    t.soil=L2;grow2(el);save(sel);soilCount();return}
  const f=el.dataset.f;if(!f)return;t[f]=el.value;grow2(el);save(sel);if(f!=='log')refreshInstruction();
});
R.addEventListener('keydown',activateItem);
R.addEventListener('keydown',e=>{if(e.target.id==='d-title'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();e.target.blur()}});
R.addEventListener('keydown',e=>{
  const el=e.target;if(!detailBound()||!(el.dataset?.sid||el.dataset?.snew)||e.isComposing||e.keyCode===229)return;
  const g=el.closest('.sgrp'),k=g.dataset.k;
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!el.value.trim())return;el.closest('.sent').insertAdjacentHTML('afterend',sGhost(k));el.closest('.sent').nextElementSibling.querySelector('textarea').focus()}
  else if(e.key==='Backspace'&&!el.value){
    const all=[...g.querySelectorAll('textarea')],i=all.indexOf(el);if(all.length<2&&!el.dataset.sid)return;
    e.preventDefault();if(el.dataset.sid)soilDel(el.dataset.sid,true);el.closest('.sent').remove();
    if(!g.querySelector('textarea'))g.insertAdjacentHTML('beforeend',sGhost(k));
    const nx=[...g.querySelectorAll('textarea')][Math.max(0,i-1)];if(nx){nx.focus();nx.setSelectionRange(nx.value.length,nx.value.length)}
  }
});
R.addEventListener('click',e=>{
  const bk=e.target.closest('[data-blk]');if(bk){R.classList.remove('open');blockAct(bk.dataset.blk);return}
  if(e.target.closest('[data-back]')){
    pane=!focusB&&pick&&blk(pick)?'blk':'ov';
    if(pane==='ov')R.classList.remove('open');
    renderDetail();return
  }
  const tr=e.target.closest('[data-tree]');if(tr){const id=tr.dataset.tree;R.classList.remove('open');vt(()=>{sel=id;setView('tend',id)});return}
  const it=e.target.closest('.it[data-id]');if(it&&!e.target.closest('button')){select(it.dataset.id,true);return}
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='d-close'){R.classList.remove('open');return}
  if(!detailBound())return;
  if(b.hasAttribute('data-locate')||b.hasAttribute('data-split')){
    locateTask(sel,b.hasAttribute('data-split'));return
  }
  if(b.hasAttribute('data-gosoil')){goSoil(rootOf(sel));return}
  if(b.dataset.sadd){const g=b.closest('.sgrp'),gh=g.querySelector('textarea[data-snew]');if(gh){gh.focus();return}g.insertAdjacentHTML('beforeend',sGhost(b.dataset.sadd));g.lastElementChild.querySelector('textarea').focus();return}
  if(b.dataset.srm){const se=b.closest('.sent'),g=b.closest('.sgrp');soilDel(b.dataset.srm);se.classList.add('out');setTimeout(()=>{se.remove();if(!g.querySelector('textarea'))g.insertAdjacentHTML('beforeend',sGhost(g.dataset.k))},RM()?0:200);return}
  const t=T.get(sel);if(!t)return;
  if(b.dataset.go){select(b.dataset.go);return}
  if(b.dataset.c){t.checks={...t.checks,[b.dataset.c]:!t.checks?.[b.dataset.c]};b.setAttribute('aria-pressed',t.checks[b.dataset.c]);b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');save(sel);refreshD();return}
  if(b.id==='d-plant'){
    const rid=sel;t.planted=true;save(rid);R.classList.remove('open');
    if(view!=='tend'){sel=rid;setView('tend',rid)}else renderAll();
    plantAnim();toast(tt('种下了'));
    return}
  if(b.id==='d-take'){setKind(suggest(sel).k);return}
  if(b.id==='d-tobag'){seedToBag(sel);return}
  if(b.id==='d-closebr'){t.closed=Date.now();save(sel);renderDetail();if(view==='tend')renderTend();toast(tt('「{0}」结完了',name(sel)));return}
  if(b.id==='d-reopen'){t.closed=null;save(sel);renderDetail();if(view==='tend')renderTend();return}
  if(b.id==='d-arch'){archive(sel,true);return}
  if(b.id==='d-unarch'){archive(sel,false);return}
  if(b.dataset.k){setKind(t.kind===b.dataset.k?'':b.dataset.k);return}
  if(b.dataset.s){setStatus(sel,b.dataset.s);return}
  if(b.dataset.cz){t.cause=t.cause===b.dataset.cz?'':b.dataset.cz;save(sel);
    document.querySelectorAll('[data-cz]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.cz===t.cause));$('#d-cz').textContent=CAUSES[t.cause]||'';const gs=$('#d-cause [data-gosoil]');if(gs)gs.hidden=t.cause!=='背景缺失';return}
  if(b.dataset.sz){t.size=+b.dataset.sz;save(sel);document.querySelectorAll('[data-sz]').forEach(x=>x.setAttribute('aria-pressed',+x.dataset.sz===t.size));if(view==='today')renderToday();return}
  if(b.dataset.pl!==undefined){t.plan=b.dataset.pl==='today'?ymd(new Date()):b.dataset.pl==='tomorrow'?ymd(tmr()):'';save(sel);reconcileTimer();renderDetail();if(view==='today')renderToday();return}
  if(b.id==='d-copy'){dispatch(sel,b);return}
  if(b.id==='d-del'){remove(sel);R.classList.remove('open');return}
});
function setKind(k){
  const t=T.get(sel);t.kind=k;save(sel);reconcileTimer();
  renderDetail();
  const pk=document.querySelector(`#right [data-k="${CSS.escape(k||'-')}"] .ki`);if(pk){pk.classList.add('go');pk.addEventListener('animationend',()=>pk.classList.remove('go'),{once:true})}
  if(view==='tend'){renderTend();}else if(view==='today')renderToday();
}
function locateTask(id,split=false){
  if(!T.has(id))return;
  for(const parent of anc(id)){
    const t=T.get(parent);
    if(t.collapsed){t.collapsed=false;save(parent)}
  }
  sel=id;
  setView('tend',rootOf(id));
  if(split)addChild(id);
  else focusT(id);
  L.querySelector('.row.sel')?.scrollIntoView({block:'center'});
}
function goTask(id){if(!T.has(id))return;const r=rootOf(id),sc=()=>setTimeout(()=>{const g=$('#right .grownbox');if(g)g.scrollIntoView({block:'start',behavior:RM()?'auto':'smooth'});else $('#right').scrollTop=0},80);if(view==='tend'&&cur===r){select(id,true);openD();sc();return}clearHero();vt(()=>{sel=id;setView('tend',r)});setTimeout(openD,50);sc()}
function seedToBag(id){
  const t=T.get(id);if(!t||t.parent||planted(id))return;const txt=(t.title||'').trim();
  if(!txt){toast(tt('先写一句这颗种子是什么，再收回去'));$('#d-title')?.focus();return}
  const bak=JSON.parse(JSON.stringify(t));R.classList.remove('open');
  const sd={};for(const k of['why','done','check','input'])if((t[k]||'').trim())sd[k]=t[k];const so=soilList(t).filter(e=>e.text.trim());if(so.length)sd.soil=so;if(t.checks?.goal)sd.checks={goal:true};
  drop([id]);if(sel===id)sel=null;const bid=bagAdd(txt,Object.keys(sd).length?sd:null);
  const b=$('#bagb');b.classList.remove('got');void b.offsetWidth;b.classList.add('got');
  vt(()=>setView('garden'));
  toast(tt('收回种子袋了，写过的内容也一起带着，修枝时再决定种不种'),()=>{putTask(id,bak);bagDrop(bid);renderAll()});
}
function archive(rid,on){
  const t=T.get(rid);if(!t||t.parent||(on&&!ripe(rid))){$('#rw').classList.remove('on');return}t.archived=on?Date.now():null;t.grownAt=on?(t.grownAt||Date.now()):null;save(rid);$('#rw').classList.remove('on');R.classList.remove('open');
  if(on){if(view==='tend'&&cur===rid){clearHero();vt(()=>setView('garden'))}else renderAll();toast(tt('「{0}」收进果仓了',name(rid)),()=>{t.archived=null;t.grownAt=null;save(rid);renderAll()})}
  else{barnOpen=false;renderAll();toast(tt('「{0}」回到林间了',name(rid)))}
}
function ripeNote(rid){const d=(T.get(rid)?.done||'').trim();return(d?tt('主干的完成标准是“{0}”。',d):'')+tt('达到了，就算长成了，可以收进果仓；还没有，就继续往下长新枝。')}
function celebrate(rid){
  if(!ripe(rid)||archived(rid)||grown(rid)||$('#rw.on'))return;
  const c=treeStats(rid);
  $('#rw-h').textContent=tt('「{0}」的果都收了',name(rid));
  $('#rw-p').textContent=tt('一共结了 {0}。',[c.fruit?tt('{0} 颗橘子',c.fruit):'',c.apple?tt('{0} 颗苹果',c.apple):''].filter(Boolean).join(tt('、')));
  $('#rw-s').textContent=ripeNote(rid);
  $('#rw-i').innerHTML=treeSVG(rid);$('#rw-a').hidden=false;$('#rw-a').dataset.r=rid;$('#rw-a').textContent=tt('长成了，收进果仓');$('#rw-x').textContent=tt('还要继续长');
  $('#rw').classList.add('on');$('#rw-a').focus();
}
function setStatus(id,s){
  if(!T.has(id))return;
  const rr=rootOf(id),was=ripe(rr),brs=anc(id).filter(a=>T.get(a).parent),wasB=new Map(brs.map(a=>[a,ripe(a)]));
  const t=T.get(id),previous=t.status,now=Date.now();
  t.status=s;
  t.doneAt=s==='通过'?(t.doneAt||now):null;
  const append=(log,first)=>[...(log?.length?log:first?[first]:[]),now];
  if(s==='进行中'&&t.kind==='派'&&previous!=='进行中'){
    t.sentLog=append(t.sentLog,t.sentAt);
    t.sentAt??=now;
  }
  if(s==='返工'&&previous!=='返工'){
    t.redoLog=append(t.redoLog,t.redoAt);
    t.redoAt=now;
  }
  save(id);
  if(id===sel){document.querySelectorAll('[data-s]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.s===s));const c=$('#d-cause');if(c)c.hidden=s!=='返工'}
  regrow(id);
  if(view==='tend'||view==='today')renderAll();
  if(!was&&ripe(rr)&&!archived(rr)&&!grown(rr)){setTimeout(()=>celebrate(rr),RM()?0:700);return}
  const nb=[...brs].reverse().find(a=>!wasB.get(a)&&ripe(a)&&!T.get(a).closed);
  if(nb)setTimeout(()=>toast(tt('「{0}」下面的果都收了，对照它的完成标准看看结完了没有',name(nb)),()=>{goTask(nb)},tt('去看看')),RM()?0:500);
}
async function copy(txt,ok){
  try{await navigator.clipboard.writeText(txt);toast(ok);return true}
  catch{toast(tt('浏览器没让复制，请手动选中文字复制'));return false}
}

/* ---------- today ---------- */
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const tmr=()=>{const d=new Date();d.setDate(d.getDate()+1);return d};
const hm=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
const mins=(a,b)=>{const[x,y]=a.split(':').map(Number),[u,v]=b.split(':').map(Number);return u*60+v-(x*60+y)};
const BT={patrol:{n:tt('巡园'),v:tt('采花 · 照料黄叶 · 浇水'),m:tt('挑错和判断，节奏快')},deep:{n:tt('深耕'),v:tt('亲手栽培'),m:tt('长时间专注，一次只照料一件事')},muse:{n:tt('漫想'),v:tt('在园子里走走'),m:tt('发散，不赶时间')},prune:{n:tt('修枝'),v:tt('修剪 · 嫁接 · 安排明天'),m:tt('结构化地规划')}};
const plan=(day=ymd(new Date()))=>cfg.plans?.[day]||DEFPLAN();
const capacity=day=>plan(day).filter(b=>b.type==='deep').length*cfg.durs.deep/60;
function setPlan(arr,td=ymd(new Date())){const old=ymd(new Date(Date.now()-14*864e5)),P={};for(const k in cfg.plans||{})if(k>=old)P[k]=cfg.plans[k];P[td]=arr;cfg.plans=P;saveCfg()}
const blocks=plan;
const CN='一二三四五六七八九十';
const bname=(b,day)=>{const same=plan(day).filter(x=>x.type===b?.type);const n=BT[b?.type]?.n||tt('时段');if(same.length<2)return n;const i=same.findIndex(x=>x.id===b.id);return i>=0?`${n} · ${LANG==='en'?i+1:CN[i]||i+1}`:n};
const blk=(id,day)=>plan(day).find(x=>x.id===id);
const SIZES=[[.5,tt('半小时')],[1,tt('1 小时')],[2,tt('2 小时')],[4,tt('半天')]];
const szl=h=>(SIZES.find(s=>s[0]===h)||[0,tt('{0} 小时',h)])[1];
const hrs=ids=>ids.reduce((s,id)=>s+(T.get(id).size||1),0);
let focusB=null,focusDay=null,focusStart=null,focusEnd=null,focusWarned=false,curT=null;
const LS4='zhiye.focus.v1';
function adoptFocus(){
  let f=cfg.focus;
  if(f===undefined){
    try{f=JSON.parse(localStorage.getItem(LS4)||'null')}catch{}
    if(f?.day!==ymd(new Date()))f=null;
  }
  if(focusB!==f?.id||focusStart!==f?.start)focusWarned=false;
  focusB=f?.id||null;focusDay=f?.day||null;
  focusStart=f?.start||null;focusEnd=f?.end||null;
  curT=f?.cur?.s?{...f.cur}:null;
  if(focusB)pick=null;
  try{localStorage.removeItem(LS4)}catch{}
}
function saveFocus(){
  cfg.focus=focusB?{id:focusB,day:focusDay,start:focusStart,end:focusEnd,cur:curT?{...curT}:null}:null;
  saveCfg();
}
function clearFocus(){
  focusB=focusDay=focusEnd=focusStart=null;
  saveFocus();
}
const hmOf=ts=>{const d=new Date(ts);return pad(d.getHours())+':'+pad(d.getMinutes())};
const focusLeft=()=>focusEnd?Math.ceil((focusEnd-Date.now())/6e4):null;
const fmtMin=m=>m<60?tt('{0} 分钟',m):m%60===0||m%60===30?tt('{0} 小时',m/60):tt('{0} 小时 {1} 分',Math.floor(m/60),m%60);
let durFor=null,durSel=null;
const tsOf=h=>{
  const [a,b]=h.split(':').map(Number),d=new Date(focusStart??Date.now());
  d.setHours(a,b,0,0);
  if(d.getTime()<focusStart-6e4&&ymd(new Date(sessEnd()))!==focusDay)d.setDate(d.getDate()+1);
  return d.getTime();
};
function sessEnd(){if(focusEnd)return focusEnd;return focusStart?focusStart+4*36e5:null}
const capOf=()=>Math.min(curT?.e||Infinity,sessEnd()||Infinity);
const curMin=()=>curT?Math.max(0,Math.floor((Math.min(Date.now(),capOf())-curT.s)/6e4)):0;
function stopTask(at){
  if(!curT)return 0;const id=curT.id,t=T.get(id),end=Math.min(at??Date.now(),capOf()),m=Math.max(0,Math.round((end-curT.s)/6e4));
  if(t&&m>0){t.spent=(t.spent||0)+m;t.timeLog=[...(t.timeLog||[]),{s:curT.s,e:end}];save(id)}
  curT=null;saveFocus();return m;
}
// 计时属于开始那一天的时段。切换视图、修改任务、跨日和刷新走同一个结算入口。
function reconcileTimer(){
  if(!focusB)return false;
  const active=blk(focusB,focusDay);
  const expired=Date.now()>=capOf();
  const stale=focusDay!==ymd(new Date())&&(!sessEnd()||Date.now()>=sessEnd());
  let changed=false;
  if(curT){
    const {id}=curT,t=T.get(id);
    const eligible=active?.type==='deep'&&t?.kind==='人'&&t.plan&&t.plan<=ymd(new Date())&&
      !['通过','搁置'].includes(t.status)&&!kids(id).length;
    if(!eligible||expired||stale){
      const m=stopTask();
      if(expired&&t)toast(tt('到点了，「{0}」自动停下，记了 {1}',name(id),fmtMin(m)));
      changed=true;
    }
  }
  if(!active||stale){clearFocus();changed=true}
  return changed;
}
function startTask(id){
  if(Date.now()>=sessEnd()){toast(tt('时间到了，收个尾吧'));return}

  let msg='';if(curT&&curT.id!==id){const was=curT.id,m=stopTask();if(m)msg=tt('「{0}」记了 {1}，',name(was),fmtMin(m))}
  if(!curT)curT={id,s:Date.now(),e:null};saveFocus();renderToday();toast(msg+tt('开始计时：{0}',name(id)));
}
function openDur(id){
  const b=blk(id);if(!b)return;durFor=id;
  const full=cfg.durs[b.type]||60,O=[[full,tt('{0}（默认）',fmtMin(full))]];
  for(const m of[30,60,90,120])if(!O.some(o=>o[0]===m))O.push([m,fmtMin(m)]);
  O.push([0,tt('不计时')]);durSel=O[0][0];
  $('#dur-h').textContent=tt('开始{0}',bname(b));
  $('#dur-o').innerHTML=O.map(([m,l])=>`<button data-dm="${m}" aria-pressed="${m===durSel}">${esc(l)}</button>`).join('');
  $('#dur-n').value='';$('#dur').classList.add('on');$('#dur-ok').focus();
}
function startFocus(id,m){
  if(curT)stopTask();
  treeF=null;focusB=id;focusDay=ymd(new Date());focusStart=Date.now();focusEnd=m>0?focusStart+m*6e4:null;focusWarned=false;saveFocus();
  vt(()=>{pick=null;pane='ov';renderToday();$('#left').scrollTop=0});
}
const harvested=(id,t)=>t.parent&&t.status==='通过'&&!kids(id).length;
function lists(){
  const td=ymd(new Date()),tm=ymd(tmr());
  const result={td,tm,mine:[],sent:[],verify:[],redo:[],send:[],split:[],today:[],tomorrow:[],think:[],
    seeds:kids(null).filter(r=>!planted(r)),inflight:0,harvest:0,deepH:capacity(td),tomorrowH:capacity(tm)};
  for(const [id,t] of T){
    if(!t.parent)continue;
    const {kind,status,plan}=t;
    if(status==='搁置')continue;
    if(status==='通过'){
      if(harvested(id,t)&&t.doneAt&&ymd(new Date(t.doneAt))===td)result.harvest++;
      continue;
    }
    if(kind==='想')result.think.push(id);
    if(kids(id).length)continue;
    if(status==='待检验')result.verify.push(id);
    if(status==='返工')result.redo.push(id);
    if(kind==='人'){
      result.mine.push(id);
      if(plan&&plan<=td)result.today.push(id);
      if(plan===tm)result.tomorrow.push(id);
    }else if(kind==='派'){
      if(status==='进行中')result.sent.push(id);
      if(status==='待处理')result.send.push(id);
      if(status==='进行中'||status==='待检验')result.inflight++;
    }else if((!kind||kind==='拆')&&status==='待处理')result.split.push(id);
  }
  return result;
}
function item(id,ac,extra){
  const sm=extra||'';if(PV)ac='';
  return`<div class="it" data-id="${esc(id)}">${ICON(look(id))}<div class="tx" tabindex="0">${esc(name(id))}<small>${ttag(rootOf(id))}${sm?' · '+esc(sm):''}</small></div><div class="ac">${ac||''}</div></div>`;
}
function meter(a,b,label,unit){const pc=b?Math.min(100,Math.round(a/b*100)):0;return`<div class="meter${a>b?' over':''}"><span>${label}</span><b><i style="width:${pc}%"></i></b><span>${f1(a)}/${f1(b)}${unit}</span></div>`}
function sg(title,note,ids,fn,pre){return ids.length?`<div class="sg"><h4>${title}</h4>${pre||''}${ids.map(fn).join('')}</div>`:''}
const orCalm=h=>h.replace(/<div class="meter[^]*$/,'').trim()?h:`<p class="calm">${tt('都清空了')}</p>`+h;
const SEEDI=`<svg class="ico" viewBox="-14 -16 28 24" aria-hidden="true"><path d="M-4 0C-4-6 0-10 2-11C4-8 5-4 3 0C1 2-4 2-4 0Z" fill="#b98a5c" stroke="#6b4c33" transform="rotate(18)"/></svg>`;
let treeF=null,sentOpen=true;
document.addEventListener('toggle',e=>{
  if(e.target.matches?.('.inflight')&&e.target.isConnected)sentOpen=e.target.open;
},true);
function filtLs(Ls){if(!treeF)return Ls;const o={...Ls},f=a=>a.filter(id=>rootOf(id)===treeF);for(const k of['mine','verify','redo','send','sent','split','today','tomorrow','think'])o[k]=f(Ls[k]);return o}
function treeChips(Ls){
  const ids=new Set([...Ls.verify,...Ls.redo,...Ls.send,...Ls.sent,...Ls.split,...Ls.mine,...Ls.think]),rs=[...new Set([...ids].map(rootOf))].filter(r=>T.has(r));
  if(treeF&&!rs.includes(treeF))treeF=null;if(rs.length<2)return'';
  return`<div class="tchips"><span>${tt('只看')}</span><button class="mini" data-tf="" aria-pressed="${!treeF}">${tt('全部')}</button>${rs.map(r=>`<button class="mini tchip" data-tf="${esc(r)}" style="--h:${hueOf(r)}" aria-pressed="${treeF===r}">${esc(name(r))}</button>`).join('')}</div>`;
}
function body(b,Ls){
  const sendI=id=>item(id,`<button class="mini ok" data-q="send">${tt('复制指令')}</button>`);
  const sz=id=>szl(T.get(id).size||1);
  if(b.type==='patrol'){
    const review=sg(tt('采花'),'',Ls.verify,id=>item(id,`<button class="mini ok" data-q="通过">${tt('通过')}</button><button class="mini no" data-q="返工">${tt('返工')}</button>`));
    const redo=sg(tt('照料黄叶'),'',Ls.redo,id=>{
      const t=T.get(id);
      const cause=t.cause?`<span class="st s4"><i></i>${esc(tt(t.cause))}</span>`:'';
      const action=t.kind==='派'?`<button class="mini" data-q="resend">${tt('复制指令，重新派发')}</button>`:
        t.kind==='人'?`<button class="mini" data-q="resume">${tt('继续自己做')}</button>`:'';
      return item(id,cause+action);
    });
    const sent=Ls.sent.length?`<details class="sg inflight" ${sentOpen?'open':''}><summary>${tt('在路上')} · ${Ls.sent.length}</summary>
      ${Ls.sent.map(id=>item(id,`<button class="mini ok" data-q="receive">${tt('收到结果，待检验')}</button>`)).join('')}</details>`:'';
    return orCalm(review+redo+sent+sg(tt('浇水'),'',Ls.send,sendI,meter(Ls.inflight,cfg.verifyCap,tt('在路上'),tt(' 项'))));
  }
  if(b.type==='deep'){
    const planned=new Set(Ls.today),rest=Ls.mine.filter(id=>!planned.has(id));
    const live=!PV&&focusB===b.id,cid=live&&curT&&planned.has(curT.id)?curT.id:null;
    const spentL=id=>T.get(id).spent?tt(' · 已做 {0}',fmtMin(T.get(id).spent)):'';
    const curHTML=id=>{const cap=capOf(),se=sessEnd(),t=T.get(id),m=curMin();
      return`<div class="it curt" data-id="${esc(id)}">${ICON(look(id))}<div class="tx" tabindex="0">${esc(name(id))}<small>${ttag(rootOf(id))} · ${tt('正在做 · 这次 {0}',fmtMin(m))}${t.spent?tt(' · 之前 {0}',fmtMin(t.spent)):''}</small></div><div class="ac"><button class="mini" data-q="stop">${tt('停下')}</button><button class="mini ok" data-q="done">${tt('完成')}</button></div>
<div class="trange"><span>${tt('计时')}</span><input type="time" data-tr="s" value="${hmOf(curT.s)}" aria-label="${tt('开始时间')}"><span>–</span><input type="time" data-tr="e" value="${cap<Infinity?hmOf(cap):''}" aria-label="${tt('自动停下的时间')}"><small>${se?tt('最晚到 {0} 深耕结束，到点自动停',hmOf(se)):tt('到点自动停')}</small></div></div>`};
    const order=cid?[cid,...Ls.today.filter(x=>x!==cid)]:Ls.today;
    return`<div class="sg"><h4>${tt('今天')}</h4>${meter(hrs(Ls.today),Ls.deepH,tt('已排'),tt(' 小时'))}${order.map(id=>id===cid?curHTML(id):item(id,`<button class="mini" data-q="tomorrow">${tt('挪到明天')}</button>${live?`<button class="mini" data-q="cur" title="${tt('开始给这件计时')}">${tt('做这件')}</button>`:''}<button class="mini ok" data-q="done">${tt('完成')}</button>`,sz(id)+spentL(id)+(T.get(id).plan<Ls.td?tt(' · 之前的'):''))).join('')}</div>`
      +sg(Ls.today.length?tt('还可以放进今天'):tt('挑一两件放进今天'),'',rest,id=>item(id,`<button class="mini" data-q="today">${tt('放进今天')}</button>`,sz(id)+spentL(id)));
  }
  if(b.type==='muse')return orCalm(sg(tt('还卷着的芽'),'',Ls.think,id=>item(id,`<button class="mini ok" data-q="thought" title="${tt('想清楚了，这个芽就结成果')}">${tt('想清楚了')}</button>`))
    +(Ls.seeds.length?sg(tt('种子'),'',Ls.seeds,r=>`<div class="it">${SEEDI}<div class="tx" tabindex="0" data-tree="${esc(r)}">${esc(name(r))}</div></div>`):''));
  if(b.type==='prune'){
    const planned=new Set(Ls.today),cand=Ls.mine.filter(id=>T.get(id).plan!==Ls.tm&&!planned.has(id));
    const trees=liveRoots().filter(planted),bag=[...B.entries()].sort((a,b)=>a[1].created-b[1].created);
    return(bag.length?`<div class="sg"><h4>${BAGI}${tt('种子袋')}</h4>${bag.map(([bid,it])=>`<div class="it bagit" data-bag="${esc(bid)}">${SEEDI}<div class="tx">${esc(it.text)}${seedInfo(it.seed)?`<small>${esc(seedInfo(it.seed))}</small>`:''}</div>${PV?'':`<div class="ac"><select class="bagsel" aria-label="${tt('放到哪棵树')}"><option value="">${tt('放到…')}</option>${trees.map(r=>`<option value="${esc(r)}">${esc(name(r))}</option>`).join('')}<option value="_new">${tt('作为新种子')}</option></select><button class="mini" data-bagdel>${tt('丢掉')}</button></div>`}</div>`).join('')}</div>`:'')
      +sg(tt('修剪与归类'),'',Ls.split,id=>item(id,`<button class="mini" data-q="locate">${tt('定位到树上')}</button><button class="mini ok" data-q="split">${tt('继续拆分')}</button>`))
      +sg(tt('浇水'),'',Ls.send,sendI,meter(Ls.inflight,cfg.verifyCap,tt('在路上'),tt(' 项')))
      +`<div class="sg"><h4>${tt('明天的深耕')}</h4>${meter(hrs(Ls.tomorrow),Ls.tomorrowH,tt('已排'),tt(' 小时'))}${Ls.tomorrow.map(id=>item(id,`<button class="mini" data-q="unplan">${tt('移出')}</button>`,sz(id))).join('')}</div>`
      +sg(tt('还可以放进明天'),'',cand,id=>item(id,`<button class="mini" data-q="tomorrow">${tt('放进明天')}</button>`,sz(id)));
  }
  return'';
}
const count=(b,Ls)=>({patrol:Ls.verify.length+Ls.redo.length+Ls.send.length+Ls.sent.length,deep:Ls.today.length,muse:Ls.think.length+Ls.seeds.length,prune:B.size+Ls.split.length+Ls.send.length})[b.type];
function BASKET(n){
  const F=[];for(let i=0;i<Math.min(n,7);i++)F.push(`<circle cx="${-15+i%4*10+(i>3?5:0)}" cy="${i>3?-13:-5}" r="5.5" fill="#ee9450" stroke="#bf6a2b" stroke-width="1"/>`);
  return`<svg viewBox="-30 -26 60 44" aria-hidden="true"><g filter="url(#wash)">${F.join('')}</g><g filter="url(#ink)"><path d="M-18-2C-18-22 18-22 18-2" fill="none" stroke="#7a5436" stroke-width="1.6"/><path d="M-24-2h48l-6 18h-36z" fill="#d9b483" stroke="#7a5436" stroke-width="1.3"/><path d="M-21 4h42M-19 10h38M-12-2l-3 18M0-2v18M12-2l3 18" stroke="#7a5436" stroke-width=".8" fill="none"/></g></svg>`;
}
const SUN=`<svg viewBox="-40 -40 80 80" aria-hidden="true"><g filter="url(#wash)"><circle r="17" fill="#f6cf6a"/>${[0,45,90,135,180,225,270,315].map(a=>`<path d="M0-24L0-32" transform="rotate(${a})" stroke="#e9b23e" stroke-width="3" stroke-linecap="round"/>`).join('')}</g><g filter="url(#ink)"><path d="M-7 3q7 6 14 0" stroke="#8a5a1e" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="-6" cy="-4" r="1.5" fill="#8a5a1e"/><circle cx="6" cy="-4" r="1.5" fill="#8a5a1e"/></g></svg>`;
function renderToday(){
  reconcileTimer();
  const Ls=lists(),B=blocks(),curB=B.find(b=>!b.done);
  const d=new Date(),fb=focusB&&blk(focusB,focusDay);
  let h='<div class="today">';
  if(!fb)queueMicrotask(()=>{lastHarvest=Ls.harvest});
  if(fb){
    const left=focusLeft(),over=left!=null&&left<=0;
    if(over&&!focusWarned){focusWarned=true;queueMicrotask(()=>toast(tt('时间到了，收个尾吧')))}
    const tl=focusEnd?`${hmOf(focusStart)}–${hmOf(focusEnd)} · ${over?tt('时间到了，收个尾吧'):tt('还剩 {0} 分钟',left)}`:`${focusStart?tt('{0} 开始 · ',hmOf(focusStart)):''}${tt('不计时')}`;
    h+=`<div class="focus${over?' over':''}"><div><small>${tl}</small><h2 class="fh2"><span class="bico big bc-${fb.type}">${bIcon(fb.type)}</span>${esc(bname(fb,focusDay))}</h2></div>
<div class="acts"><button class="btn" data-blk="exit">${tt('先退出')}</button></div></div><div class="fbody">${fb.type==='prune'?'':treeChips(Ls)}${body(fb,fb.type==='prune'?Ls:filtLs(Ls))}</div><div class="fend"><button class="btn pri" data-blk="end:${fb.id}">${fb.type==='prune'?tt('收工'):tt('结束这个时段')}</button></div></div>`;
    $('#left').innerHTML=h;if(pane!=='task')renderTodayRight(Ls,B);return;
  }
  h+=`<div class="th"><h2>${fmtDay(d)}</h2>
<div class="basket${lastHarvest!=null&&Ls.harvest>lastHarvest?' bump':''}" title="${tt('今天收的果')}">${BASKET(Ls.harvest)}<b>${Ls.harvest}</b></div></div><div class="tl${entering?' enter':''}">`;
  B.forEach((b,i)=>{
    const isCur=curB?.id===b.id,n=count(b,Ls);
    h+=`<div style="--i:${i}" data-b="${esc(b.id)}" class="blk${isCur?' cur':''}${b.done?' done':''}${pick===b.id?' picked':''}"><div class="bh"><span class="tm">${b.done&&b.doneAt?hmOf(b.doneAt):i+1}</span><span class="bico bc-${b.type}">${bIcon(b.type)}</span><div class="bt"><h3>${esc(bname(b))}${isCur?`<em>${tt('接下来')}</em>`:''}${b.done?'<em class="ok">✓</em>':''}</h3><p>${esc(BT[b.type].v)}</p></div><span class="cnt">${n||''}</span>
<span class="mvs"><button class="mv" data-blk="up:${esc(b.id)}" aria-label="${tt('往前挪')}" title="${tt('往前挪')}"${i?'':' disabled'}>↑</button><button class="mv" data-blk="down:${esc(b.id)}" aria-label="${tt('往后挪')}" title="${tt('往后挪')}"${i<B.length-1?'':' disabled'}>↓</button><button class="mv rmb" data-blk="rm:${esc(b.id)}" aria-label="${tt('去掉这一段')}" title="${tt('去掉这一段')}">${axeI}</button></span>
<button class="mini${isCur?' ok':''}" data-blk="start:${esc(b.id)}">${b.done?tt('再看看'):tt('开始')}</button></div></div>`;
  });
  if(!B.length)h+=`<p class="calm">${tt('今天还没有安排时段，从下面加一段吧。')}</p>`;
  h+=`<div class="addb"><span>${tt('加一段')}</span>${TYPES.map(t=>`<button class="mini addt bc-${t}" data-blk="add:${t}">${bIcon(t)}${BT[t].n}</button>`).join('')}</div>`;
  $('#left').innerHTML=h+'</div></div>';
  if(pane!=='task')renderTodayRight(Ls,B);
}
function blockAct(a){
  if(a==='exit'){const m=stopTask();if(m)toast(tt('记了 {0}',fmtMin(m)));vt(()=>{pick=focusDay===ymd(new Date())?focusB:null;pane=pick?'blk':'ov';clearFocus();renderToday()});return}
  const[k,id]=a.split(':');
  if(k==='start'){const b=blk(id);if(!b)return;if(b.done)startFocus(id,0);else openDur(id);return}
  if(k==='add'){if(!TYPES.includes(id))return;const nb={id:'b'+nid().slice(1),type:id};setPlan([...plan(),nb]);renderToday();
    const el=document.querySelector(`.blk[data-b="${CSS.escape(nb.id)}"]`);if(el){el.scrollIntoView({block:'nearest',behavior:RM()?'auto':'smooth'});anim(el,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'})}return}
  if(k==='up'||k==='down'){const P=[...plan()],i=P.findIndex(b=>b.id===id),j=i+(k==='up'?-1:1);if(i<0||j<0||j>=P.length)return;[P[i],P[j]]=[P[j],P[i]];setPlan(P);renderToday();return}
  if(k==='rm'){if(id===focusB)return;const P=plan(),b=P.find(x=>x.id===id);if(!b)return;const nm=bname(b);
    const go=()=>{if(pick===id){pick=null;pane='ov'}setPlan(P.filter(x=>x.id!==id));renderToday();toast(tt('去掉了「{0}」',nm),()=>{setPlan(P);renderToday()})};
    const el=document.querySelector(`.blk[data-b="${CSS.escape(id)}"]`);if(el&&!RM()){el.classList.add('out');setTimeout(go,220)}else go();return}
  if(k==='end'){
    if(id!==focusB)return;
    const day=focusDay,b=blk(id,day);
    stopTask();clearFocus();pick=null;pane='ov';
    if(!b){renderToday();return}
    const Ls=lists();
    setPlan(plan(day).map(x=>x.id===id?{...x,done:true,doneAt:Date.now()}:x),day);
    renderToday();reward(b,Ls,day);
  }
}
function renderTodayRight(Ls=lists(),B=blocks()){
  if(R.dataset.task)R.scrollTop=0;
  delete R.dataset.task;
  const Rr=$('#right'),curB=B.find(b=>!b.done);
  const pb=pane==='blk'&&pick&&B.find(b=>b.id===pick);
  if(pb){
    PV=true;const bd=body(pb,Ls);PV=false;const isDone=!!pb.done;
    Rr.innerHTML=`<div class="bp"><div class="bph"><button class="close" id="d-close">‹ ${tt('返回')}</button><small>${isDone?tt('做完了')+(pb.doneAt?' · '+hmOf(pb.doneAt):''):tt('默认 {0}',fmtMin(cfg.durs[pb.type]||60))}</small><h2 class="fh2"><span class="bico bc-${pb.type}">${bIcon(pb.type)}</span>${esc(bname(pb))}</h2><p>${BT[pb.type].v}</p></div>
<div class="bpb">${bd}</div><div class="bpf"><button class="btn pri wide" data-blk="start:${esc(pb.id)}">${isDone?tt('再看看'):tt('开始{0}',bname(pb))}</button></div></div>`;return;
  }
  Rr.classList.remove('open');
  const fb=focusB&&blk(focusB,focusDay);
  if(fb){const left=focusLeft(),on=left!=null;
    Rr.innerHTML=`<div class="ovw"><span class="bico huge bc-${fb.type}">${bIcon(fb.type)}</span><div class="ovh"><small>${esc(bname(fb,focusDay))}</small><h2>${on?(left>0?tt('{0} 分钟',left):tt('时间到了')):tt('专注中')}</h2><p>${on?(left>0?tt('还剩 · {0} 结束',hmOf(focusEnd)):tt('收个尾，点“结束这个时段”')):tt('不计时')}</p>${curT&&T.has(curT.id)?`<p class="curp">${tt('正在做：')}${esc(name(curT.id))}<br><b>${fmtMin(curMin())}</b></p>`:''}</div></div>`;return}
  Rr.innerHTML=`<div class="ovw"><div class="ovh">${curB?`<span class="bico huge bc-${curB.type}">${bIcon(curB.type)}</span><small>${tt('接下来')}</small><h2>${esc(bname(curB))}</h2><p>${esc(BT[curB.type].m)}</p>`:B.length?`<small>${tt('今天')}</small><h2>${tt('都做完了')}</h2><p>${tt('可以休息了')}</p>`:`<small>${tt('今天')}</small><h2>${tt('还没有安排')}</h2>`}</div>
<div class="figs"><div class="fig">${BASKET(Ls.harvest)}<b>${Ls.harvest}</b><span>${tt('今天的果')}</span></div>
<div class="fig"><b>${Ls.inflight}<small>/${cfg.verifyCap}</small></b><span>${tt('在路上')}</span></div>
<div class="fig"><b>${f1(hrs(Ls.today))}<small>/${f1(Ls.deepH)}h</small></b><span>${tt('今天深耕')}</span></div></div>
${curB?`<button class="btn pri wide" data-blk="start:${esc(curB.id)}">${tt('开始{0}',esc(bname(curB)))}</button>`:''}</div>`;
}
function reward(b,Ls,day){
  delete $('#rw-a').dataset.r;
  const line={
    patrol:tt('花都看过了。'),
    deep:tt('站起来走走，喝口水。'),
    muse:tt('脑子可以放空一会儿。'),
    prune:tt('今天收了 {0} 颗果。明天排了 {1} 件，安心下班。',Ls.harvest,Ls.tomorrow.length)}[b.type];
  $('#rw-h').textContent=b.type==='prune'?tt('收工啦'):tt('{0}结束了',bname(b,day));
  $('#rw-p').textContent=line;
  $('#rw-s').textContent='';
  $('#rw-i').innerHTML=b.type==='prune'||b.type==='deep'?BASKET(Ls.harvest):SUN;
  $('#rw-a').hidden=true;$('#rw-x').textContent=tt('好');
  $('#rw').classList.add('on');$('#rw-x').focus();
}
const copying=new Set();
async function dispatch(id,btn){
  const t=T.get(id);
  if(t?.kind!=='派'||copying.has(id))return;
  const status=t.status,send=['待处理','返工'].includes(status);
  const n=send?lists().inflight:0;
  if(send&&n>=cfg.verifyCap&&!btn.dataset.ok){
    btn.dataset.ok='1';btn.textContent=tt('仍要派发');
    toast(tt('在路上的已经有 {0} 项，明天可能验不过来',n));return
  }
  copying.add(id);
  btn.disabled=true;
  const text=instruction(id);
  const ok=await copy(text, status==='返工'?tt('改过的指令已复制，状态改回进行中'):
    send?tt('指令已复制，状态改为进行中'):tt('指令已复制'));
  copying.delete(id);btn.disabled=false;
  if(!T.has(id)||T.get(id).kind!=='派'||T.get(id).status!==status)return;
  if(!ok){
    if(view!=='today'&&!(view==='tend'&&rootOf(id)===cur))return;
    select(id,true);openD();
    const pre=$('#d-pre');
    if(pre){pre.scrollIntoView({block:'center'});getSelection().selectAllChildren(pre)}
    return;
  }
  if(send){
    T.get(id).sentText=text;
    setStatus(id,'进行中');
  }
}
function todayAct(e,it){
  const id=it.dataset.id,qb=e.target.closest('[data-q]'),q=qb?.dataset.q,t=T.get(id);
  if(!t)return;
  if(!q){if(e.target.closest('.tx')){select(id,true);openD()}return}
  const go=f=>{if(RM()){f();return}it.classList.add('out');it.querySelectorAll('button').forEach(x=>x.disabled=true);setTimeout(()=>{if(T.get(id)===t)f()},230)};
  if(q==='send'||q==='resend'){dispatch(id,qb);return}
  if(q==='receive'){if(t.kind==='派'&&t.status==='进行中')setStatus(id,'待检验');return}
  if(q==='resume'){if(t.kind==='人'&&t.status==='返工')setStatus(id,'进行中');return}
  if(q==='locate'||q==='split'){locateTask(id,q==='split');return}
  if(q==='thought'){flyFruit(qb,'apple');go(()=>{setStatus(id,'通过');toast(tt('想清楚了，结了一颗果'))});return}
  if(q==='cur'){startTask(id);return}
  if(q==='stop'){const m=stopTask();toast(m?tt('「{0}」记了 {1}',name(id),fmtMin(m)):tt('停下了，不到 1 分钟没有记'));renderToday();return}
  if(curT?.id===id&&['done','tomorrow','unplan','通过'].includes(q)){const m=stopTask();if(m&&q!=='done')toast(tt('「{0}」记了 {1}',name(id),fmtMin(m)))}
  if(q==='done'||q==='通过'){flyFruit(qb,t.kind==='派'?'fruit':'apple');go(()=>{setStatus(id,'通过');toast(t.kind==='派'?tt('收了一颗 agent 结的果'):tt('收了一颗亲手结的果'))});return}
  if(q==='today'||q==='tomorrow'||q==='unplan'){go(()=>{t.plan=q==='today'?ymd(new Date()):q==='tomorrow'?ymd(tmr()):'';save(id);renderToday();if(id===sel)renderDetail()});return}
  go(()=>{setStatus(id,q);if(q==='返工'){select(id,true);openD()}})
}
function planSec(t,ks){
  if(t.kind!=='人'||ks.length)return'';
  const td=ymd(new Date()),tm=ymd(tmr()),pl=t.plan===tm?'tomorrow':t.plan&&t.plan<=td?'today':'',sz=t.size||1;
  return`<div class="sec"><h3>${tt('多久')}${t.spent?`<small style="margin-left:8px">${tt('已做 {0}',fmtMin(t.spent))}</small>`:''}</h3><div class="seg">${SIZES.map(([h,l])=>`<button data-sz="${h}" aria-pressed="${sz===h}">${l}</button>`).join('')}</div>
<h3 style="margin-top:14px">${tt('哪天做')}</h3><div class="seg"><button data-pl="today" aria-pressed="${pl==='today'}">${tt('今天')}</button><button data-pl="tomorrow" aria-pressed="${pl==='tomorrow'}">${tt('明天')}</button><button data-pl="" aria-pressed="${!pl}">${tt('先不排')}</button></div></div>`;
}
function openSet(){
  $('#set-b').innerHTML=TYPES.map(t=>`<div class="srow"><label><span class="bico bc-${t}">${bIcon(t)}</span>${BT[t].n}<small style="color:var(--mute);font-size:13px">${esc(BT[t].v)}</small></label><input type="number" data-dur="${t}" min="5" max="480" value="${cfg.durs[t]}" aria-label="${tt('{0}默认分钟',BT[t].n)}"><span>${tt('分钟')}</span></div>`).join('');
  $('#set-cap').value=cfg.verifyCap;$('#set').classList.add('on');
  document.querySelectorAll('#set-lang [data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===LANG));
}
$('#set-lang').onclick=e=>{const b=e.target.closest('[data-lang]');if(!b)return;document.querySelectorAll('#set-lang [data-lang]').forEach(x=>x.setAttribute('aria-pressed',x===b))};
$('#set-ok').onclick=async()=>{
  const nd={};for(const t of TYPES){const v=Math.round(+document.querySelector(`[data-dur="${t}"]`).value);if(!(v>=5&&v<=480)){toast(tt('{0}的时长填 5 到 480 分钟',BT[t].n));return}nd[t]=v}
  cfg.durs=nd;cfg.verifyCap=Math.max(1,Math.min(30,+$('#set-cap').value||5));
  saveCfg();$('#set').classList.remove('on');
  const nl=$('#set-lang [aria-pressed="true"]')?.dataset.lang;
  if(nl&&nl!==LANG){
    if(!await flush()||dirty||pulling||$('#conflict.on')){
      toast(tt('还有改动未确认，暂不切换语言'));
      return;
    }
    setLang(nl);
    location.reload();
    return;
  }
  if(view==='today')renderToday();toast(tt('设置已保存'));
};
$('#set-x').onclick=()=>$('#set').classList.remove('on');
$('#b-set').onclick=openSet;
$('#rw-x').onclick=()=>$('#rw').classList.remove('on');
$('#rw-a').onclick=()=>{const r=$('#rw-a').dataset.r;if(r&&T.has(r))archive(r,true)};
$('#dur-o').addEventListener('click',e=>{const b=e.target.closest('[data-dm]');if(!b)return;durSel=+b.dataset.dm;$('#dur-n').value='';$('#dur-o').querySelectorAll('[data-dm]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
$('#dur-o').addEventListener('dblclick',e=>{if(e.target.closest('[data-dm]'))$('#dur-ok').click()});
$('#dur-n').addEventListener('input',()=>{if($('#dur-n').value)$('#dur-o').querySelectorAll('[data-dm]').forEach(x=>x.setAttribute('aria-pressed','false'))});
$('#dur-n').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#dur-ok').click()}});
$('#dur-x').onclick=()=>$('#dur').classList.remove('on');
$('#dur-ok').onclick=()=>{
  const v=$('#dur-n').value.trim();let m=durSel;
  if(v){m=Math.round(+v);if(!(m>=5&&m<=480)){toast(tt('填 5 到 480 之间的分钟数'));$('#dur-n').focus();return}}
  $('#dur').classList.remove('on');if(durFor)startFocus(durFor,m||0);
};

/* ---------- stats ---------- */
let rg='week';
const RG=[['day',tt('今天')],['week',tt('本周')],['month',tt('本月')],['all',tt('全部')]];
function rgStart(r){const d=new Date();d.setHours(0,0,0,0);if(r==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);else if(r==='month')d.setDate(1);else if(r==='all')return 0;return d.getTime()}
function renderStats(){
  reconcileTimer();
  const st=rgStart(rg),inR=ts=>!!ts&&ts>=st,all=[...T.entries()].filter(([,t])=>t.parent);
  const fr=all.filter(([id,t])=>harvested(id,t)&&inR(t.doneAt)).sort((a,b)=>b[1].doneAt-a[1].doneAt);
  const nA=fr.filter(([,t])=>t.kind==='派').length,nH=fr.length-nA;
  const grew=all.filter(([,t])=>inR(t.created)).length,nLog=(t,lg,one)=>Array.isArray(t[lg])&&t[lg].length?t[lg].filter(inR).length:inR(t[one])?1:0,sent=all.reduce((a,[,t])=>a+nLog(t,'sentLog','sentAt'),0),redo=all.reduce((a,[,t])=>a+nLog(t,'redoLog','redoAt'),0);
  const focusM=all.reduce((sum,[,t])=>{
    // 旧版只保留最近 50 段，但 spent 仍有总计。跨日区间仅计入范围内的部分。
    const logged=(t.timeLog||[]).reduce((n,x)=>n+Math.max(0,Math.round((x.e-Math.max(st,x.s))/6e4)),0);
    return sum+(rg==='all'?Math.max(t.spent||0,logged):logged);
  },0);
  // bars
  let bars=[];const now=new Date();
  if(rg==='week'){const d0=new Date(st);for(let i=0;i<7;i++){const d=new Date(d0);d.setDate(d0.getDate()+i);bars.push([ymd(d),wdShort(d),ymd(d)===ymd(now)])}}
  else if(rg==='month'){const n=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();for(let i=1;i<=n;i++){const d=new Date(now.getFullYear(),now.getMonth(),i);bars.push([ymd(d),[1,5,10,15,20,25,30].includes(i)?String(i):'',i===now.getDate()])}}
  let byYear=false;
  if(rg==='all'){
    const first=fr.length?new Date(fr.at(-1)[1].doneAt):now;
    const span=(now.getFullYear()-first.getFullYear())*12+now.getMonth()-first.getMonth()+1;
    byYear=span>24;
    if(byYear){
      const years=new Set([...fr.map(([,t])=>new Date(t.doneAt).getFullYear()),now.getFullYear()]);
      if(span<=24*12)for(let y=first.getFullYear();y<now.getFullYear();y++)years.add(y);
      for(const y of [...years].sort((a,b)=>a-b))bars.push([String(y),String(y),y===now.getFullYear()]);
    }else for(let i=Math.max(6,span)-1;i>=0;i--){
      const m=new Date(now.getFullYear(),now.getMonth()-i,1);
      bars.push([ymd(m).slice(0,7),monShort(m),!i]);
    }
  }
  const key=ts=>byYear?String(new Date(ts).getFullYear()):rg==='all'?ymd(new Date(ts)).slice(0,7):ymd(new Date(ts));
  const cnt={};fr.forEach(([,t])=>{const k=key(t.doneAt);cnt[k]=(cnt[k]||0)+1});
  const mx=Math.max(1,...bars.map(b=>cnt[b[0]]||0));
  const barH=bars.length?`<div class="bars">${bars.map(([k,l,on])=>{const v=cnt[k]||0;return`<div class="${on?'on':''}"><em>${v||''}</em><b style="height:${v?Math.max(6,v/mx*100):0}%"></b><span>${l}</span></div>`}).join('')}</div>`:'';
  // trees
  const byTree=new Map();
  for(const [id] of fr){
    const root=rootOf(id);
    byTree.set(root,(byTree.get(root)||0)+1);
  }
  const roots=kids(null),per=roots.map(r=>[r,byTree.get(r)||0]).sort((a,b)=>b[1]-a[1]),pm=per[0]?.[1]||1;
  // log
  let log='',last='';
  for(const[id,t]of fr){const d=new Date(t.doneAt),k=rg==='all'?fmtMonth(d):fmtDay(d);
    if(k!==last){log+=`<h4>${k}</h4>`;last=k}
    log+=`<div class="it" data-id="${esc(id)}">${ICON(look(id))}<div class="tx" tabindex="0">${esc(name(id))}<small>${esc(name(rootOf(id)))}</small></div><div class="ac">${t.kind?`<span class="kd ${KC[t.kind]}" title="${esc(tt(t.kind))}">${kIcon(t.kind)}</span>`:''}</div></div>`}
  $('#left').innerHTML=`<div class="stats${entering?' enter':''}">
<div class="sh"><h2>${tt('果园总览')}</h2><div class="seg rg">${RG.map(([k,l])=>`<button data-rg="${k}" aria-pressed="${rg===k}">${l}</button>`).join('')}</div></div>
<div class="f4">
<div class="fig big"><div class="fr">${BASKET(fr.length)}<b>${fr.length}</b></div><span>${tt('收获的果')}</span>${fr.length?`<div class="split"><i class="a" style="flex:${nA}"></i><i class="h" style="flex:${nH}"></i><i style="flex:${fr.length-nA-nH}"></i></div><div class="spl"><span title="${tt('agent 结的')}">${ICON('fruit')}${nA}</span><span title="${tt('亲手结的')}">${ICON('apple')}${nH}</span></div>`:''}</div>
<div class="fig"><b>${grew}</b><span>${tt('新长的枝')}</span></div>
<div class="fig"><b>${sent}</b><span>${tt('派出去')}</span></div>
<div class="fig"><b>${redo}</b><span>${tt('返工')}</span></div>
<div class="fig"><b>${focusM>=60?f1(focusM/60)+'<small>h</small>':focusM+`<small>${tt('分')}</small>`}</b><span>${tt('深耕计时')}</span></div>
</div>
${barH}
<div class="cols"><section><h3>${tt('各棵树')}</h3>${roots.length?per.map(([r,n])=>`<button class="trow" data-tree="${esc(r)}"><span class="tn">${esc(name(r))}</span><span class="tb"><i style="width:${n/pm*100}%"></i></span><b>${n}</b></button>`).join(''):`<p class="calm">${tt('还没有树')}</p>`}</section>
<section><h3>${tt('收获')}</h3>${log||`<p class="calm">${tt('这段时间还没有收获')}</p>`}</section></div></div>`;
}

/* ---------- app ---------- */
$('#tab-garden').onclick=()=>{if(view!=='garden'){clearHero();vt(()=>setView('garden'))}};
$('#bag-icon').innerHTML=BAGI;
let bagPrev=null;
let bagPick=false;
function bagOpen(o,pick){const p=$('#bagp');if(o){bagPick=!!pick;bagPrev=document.activeElement;p.hidden=false;$('#bagb').setAttribute('aria-expanded','true');renderBagL();if(pick)$('#bagl').querySelector('[data-bsow]')?.focus();else $('#bagi').focus()}else{p.hidden=true;$('#bagb').setAttribute('aria-expanded','false');$('#bagi').value='';if(bagPrev&&bagPrev.isConnected&&bagPrev!==document.body)bagPrev.focus({preventScroll:true});bagPrev=null}}
$('#bagb').onclick=()=>bagOpen($('#bagp').hidden);
function renderBagL(){
  const bag=[...B.entries()].sort((a,b)=>a[1].created-b[1].created),trees=liveRoots().filter(planted);
  const head=bagPick?`<div class="bh">${tt('从种子袋里挑一颗来播')}<button class="mini" data-bfresh>${tt('种一颗全新的')}</button></div>`:(bag.length?`<div class="bh">${tt('袋里有 {0} 颗',bag.length)}</div>`:'');
  $('#bagl').innerHTML=head+(bag.length?bag.map(([bid,it])=>`<div class="it" data-bag="${esc(bid)}">${SEEDI}<div class="tx">${esc(it.text)}${seedInfo(it.seed)?`<small>${esc(seedInfo(it.seed))}</small>`:''}</div><div class="ac"><button class="mini" data-bsow title="${tt('拿出来当一颗新种子，接着想清楚')}">${tt('拿出来播')}</button>${trees.length?`<select class="bagsel" aria-label="${tt('放到哪棵树')}"><option value="">${tt('放到…')}</option>${trees.map(r=>`<option value="${esc(r)}">${esc(name(r))}</option>`).join('')}</select>`:''}<button class="mini" data-bdel>${tt('丢掉')}</button></div></div>`).join(''):(bagPick?'':`<div class="none">${tt('袋子是空的。想到什么，在上面写下来就收进来了。')}</div>`));
}
function bagGo(n){bagOpen(false);if(n){sel=n;setView('tend',n);focusT(n)}}
$('#bagl').addEventListener('click',e=>{
  e.stopPropagation();
  if(e.target.closest('[data-bfresh]')){bagOpen(false);newSeed();return}
  const it=e.target.closest('[data-bag]');if(!it)return;const bid=it.dataset.bag;
  if(e.target.closest('[data-bsow]')){bagGo(bagMove(bid,'_new'));return}
  if(e.target.closest('[data-bdel]'))discardBag(bid);
});
$('#bagl').addEventListener('change',e=>{const sl=e.target.closest('.bagsel');if(!sl||!sl.value)return;const bid=sl.closest('[data-bag]').dataset.bag;bagMove(bid,sl.value)});
$('#bagf').addEventListener('submit',e=>{e.preventDefault();const v=$('#bagi').value.trim();if(!v){bagOpen(false);return}bagAdd(v);const b=$('#bagb');b.classList.remove('got');void b.offsetWidth;b.classList.add('got');toast(tt('收进种子袋了，修枝时再整理'));bagOpen(false);if(view==='today')renderToday()});
$('#bagp').addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();bagOpen(false)}});
document.addEventListener('keydown',e=>{if(loaded&&e.altKey&&e.code==='KeyS'){e.preventDefault();bagOpen($('#bagp').hidden)}});
document.addEventListener('click',e=>{if(!e.target.closest('.bagw')&&!$('#bagp').hidden)bagOpen(false)});
$('#tab-stats').onclick=()=>{if(view!=='stats'){clearHero();vt(()=>setView('stats'))}};
$('#tab-today').onclick=()=>{if(view!=='today'){clearHero();vt(()=>setView('today'))}};
$('#b-more').onclick=e=>{e.stopPropagation();const m=$('#menu'),o=m.hidden;m.hidden=!o;$('#b-more').setAttribute('aria-expanded',o)};
document.addEventListener('click',e=>{if(!e.target.closest('.more')){$('#menu').hidden=true;$('#b-more').setAttribute('aria-expanded','false')}});
$('#menu').addEventListener('click',e=>{if(e.target.closest('button')){$('#menu').hidden=true;$('#b-more').setAttribute('aria-expanded','false')}});
$('#toast-u').onclick=()=>{const u=undoBuf;undoBuf=null;$('#toast').classList.remove('on');u&&u()};
$('#b-backup').onclick=()=>{clearPreview();$('#ov-t').value=JSON.stringify({app:'果园',v:2,at:new Date().toISOString(),tasks:Object.fromEntries(T),bag:Object.fromEntries(B),cfg},null,1);$('#ov').classList.add('on');$('#ov-d').focus()};
$('#ov-x').onclick=()=>$('#ov').classList.remove('on');
document.querySelectorAll('.ov').forEach(o=>o.addEventListener('click',e=>{if(e.target===o)o.classList.remove('on')}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){['#ov','#set','#rw','#dur','#conflict'].forEach(x=>$(x).classList.remove('on'));R.classList.remove('open')}});
$('#ov-c').onclick=()=>copy($('#ov-t').value,tt('备份已复制'));
$('#ov-d').onclick=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#ov-t').value],{type:'application/json'}));a.download=`orchard-backup-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast(tt('备份文件已下载'))};
$('#ov-f').onclick=()=>$('#ov-fi').click();
$('#ov-fi').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{$('#ov-t').value=await f.text();$('#ov-i').click()}catch(er){toast(tt('读不了这个文件'))}};
let preview=null;
function clearPreview(){
  preview=null;
  $('#ov-preview').hidden=true;
  $('#ov-confirm').hidden=true;
  $('#ov-i').hidden=false;
  $('#ov-d').hidden=false;
}
$('#ov-t').oninput=clearPreview;
$('#ov-i').onclick=()=>{
  clearPreview();
  const text=$('#ov-t').value;
  let data;
  try{data=JSON.parse(text)}catch{}
  const incoming=prepareImport(data,current(),blank);
  if(!incoming){toast(tt('这段文字不是有效的备份'));return}
  const n=Object.keys(incoming.tasks).length,nb=Object.keys(incoming.bag).length;
  const timing=incoming.cfg&&!same(cfg.focus??null,incoming.cfg.focus);
  preview={text,incoming,n,nb};
  $('#ov-preview').textContent=tt('将新增 {0} 个任务、{1} 颗袋里的种子，跳过 {2} 个重复项。',n,nb,incoming.skip)+
    (incoming.cfg?tt('设置将被替换。'):'')+
    (timing?tt('当前计时将结算，并采用备份中的时段。'):'');
  $('#ov-preview').hidden=false;
  $('#ov-confirm').hidden=false;
  $('#ov-i').hidden=true;
  $('#ov-d').hidden=true;
  $('#ov-confirm').focus();
};
$('#ov-confirm').onclick=()=>{
  if(!preview)return;
  const {text,incoming,n,nb}=preview;
  // 预览期间的同步也可能改变重复项或父子关系，确认时重新校验。
  if(text!==$('#ov-t').value||!same(incoming,prepareImport(JSON.parse(text),current(),blank))){
    $('#ov-i').click();return
  }
  const {tasks,bag,cfg:settings,skip}=incoming;
  const incomingTimer=settings?.focus?.cur;
  const sameTimer=curT&&incomingTimer?.id===curT.id&&incomingTimer.s===curT.s;
  if(settings&&curT&&!sameTimer)stopTask();
  // 已经结算的时段不能因导入旧备份再次计时。
  if(incomingTimer&&T.get(incomingTimer.id)?.timeLog?.some(x=>x.s===incomingTimer.s)){
    settings.focus.cur=null;
  }
  for(const [id,t] of Object.entries(tasks))putTask(id,t);
  for(const [id,it] of Object.entries(bag))B.set(id,it);
  if(nb){queue();bagCount()}
  if(settings){cfg=settings;adoptFocus();saveCfg();pane='ov';pick=null;R.classList.remove('open')}
  for(const id of Object.keys(tasks))regrow(id,true);
  clearPreview();
  $('#ov').classList.remove('on');renderAll();
  const parts=[];if(n)parts.push(tt('{0} 个任务',n));if(nb)parts.push(tt('{0} 颗袋里的种子',nb));
  toast((parts.length?tt('导入了 {0}',parts.join(tt('、'))):tt('没有新内容要导入'))+(skip?tt('，{0} 个已经有了，跳过',skip):'')+(settings?tt('；设置已恢复'):''));
};
function sample(){
  const S=LANG==='en'?[
    ['a','','Example · Thesis chapter 3: method A vs. baselines','','进行中',{goal:1,ctx:1,undo:1},'This chapter is the core contribution of the thesis','A chapter draft ready for my advisor to review','Advisor review','Project background document'],
    ['b','a','Write down the core question this chapter answers and the expected conclusion','想','进行中',{undo:1,learn:1},'It decides how every later experiment is designed','One paragraph with the question, hypothesis and expected conclusion','Explain it to a labmate and have them repeat it back','','I first let an agent design the experiments directly. The result was scattered, and I realised my own question wasn’t clear yet.'],
    ['c','a','Literature review','拆','进行中',{goal:1,ctx:1,undo:1},'Place this work among existing research'],
    ['d','c','Search the last three years of papers on method A and list them','派','待检验',{goal:1,ctx:1,verify:1,undo:1},'Know the existing work and avoid duplicating it','Table: title, authors, year, link, one-line contribution; at least 20 papers','Spot-check 5: links open and match the description','Background document + keyword list'],
    ['e','c','Read the 5 most relevant papers closely and write how they differ from this work','人','进行中',{goal:1,ctx:1,undo:1,learn:1},'The basis for related work and for finding the novelty','One paragraph of differences per paper','My own judgement','The paper list from the previous task'],
    ['e2','c','Import the papers into the reference manager and tag them','派','通过',{goal:1,ctx:1,verify:1,undo:1},'Easier citing later','Every paper has tags and a PDF','Spot-check 10','Paper list'],
    ['f','a','Data preprocessing','拆','进行中',{goal:1,ctx:1,undo:1},'Prepare reliable data for the experiments'],
    ['g','f','Write a cleaning script: deduplicate, normalise formats, handle missing values','派','通过',{goal:1,ctx:1,verify:1,undo:1},'Clean data for the experiments that follow','The script runs and reports sample counts and missing-value stats before and after','Read the stats table, then spot-check 10 rows','Raw data path, field descriptions','The first run simply dropped missing values. It passed after I added “fill with the median”.','指令不清'],
    ['h','f','Decide the criteria for excluding outliers','人','待处理',{goal:1,undo:1},'It affects whether the conclusions hold, and reviewers will ask','Write down the criteria and the reasons','Discuss with my advisor','Field conventions, distribution plots from the pilot'],
    ['i','f','Sync the cleaned data to the group’s shared server (overwriting the old version)','派','待处理',{goal:1,ctx:1,verify:1},'So collaborators use the new data','The new version is on the server, the old one saved separately','Compare file counts and checksums','Server path, folder conventions'],
    ['f2','f','Plot the distribution of each variable','派','待检验',{goal:1,ctx:1,verify:1,undo:1},'Check the data for anomalies','One plot per variable','Look at each plot','Cleaned data'],
    ['j','a','Run baselines: 3 baselines × 3 datasets','派','返工',{goal:1,verify:1,undo:1},'The reference point for comparison','Results table + run log for each setting','Compare with the numbers in the original papers; deviation within a reasonable range','Cleaned data, baseline code repositories','Baseline B’s hyperparameters weren’t set as in its paper, so its results came out low','背景缺失'],
    ['k','a','Write the results into a chapter draft','人','待处理',{goal:1,ctx:1,undo:1,learn:1},'The main argument of the thesis should be in my own words','Chapter draft','Advisor review','Outputs of the tasks above'],
    ['l','a','Put together a progress update for my advisor','','待处理',{goal:1,ctx:1,verify:1,undo:1},'Needed for next week’s group meeting'],
    ['m','a','Try a new visualisation library','派','搁置',{goal:1,ctx:1,verify:1,undo:1},'Turned out not to be needed'],
    ['z','','Example · Chapter 4: does method A transfer to few-shot settings?','','待处理',{undo:1},'My advisor mentioned this could be the next paper','']
  ]:[
    ['a','','示例 · 论文第3章：方法A与基线的对比研究','','进行中',{goal:1,ctx:1,undo:1},'这一章是论文的核心贡献','可以交给导师审阅的章节初稿','导师审阅','项目背景文档'],
    ['b','a','写清本章要回答的核心问题和预期结论','想','进行中',{undo:1,learn:1},'决定后面所有实验怎么设计','一段话写清问题、假设和预期结论','讲给同门听，对方能复述出来','','第一次直接让 agent 设计实验，结果很散，才发现是自己问题没想清楚'],
    ['c','a','相关文献梳理','拆','进行中',{goal:1,ctx:1,undo:1},'找到这项研究在已有工作里的位置'],
    ['d','c','检索近三年方法A的相关文献，整理成清单','派','待检验',{goal:1,ctx:1,verify:1,undo:1},'了解现有工作，避免重复','表格：标题、作者、年份、链接、一句话贡献；不少于 20 篇','抽查 5 篇：链接能打开，内容和描述一致','背景文档 + 关键词列表'],
    ['e','c','精读最相关的 5 篇，写出它们与本研究的差异','人','进行中',{goal:1,ctx:1,undo:1,learn:1},'写 related work、找创新点的基础','每篇一段差异说明','自己判断','上一项的文献清单'],
    ['e2','c','把检索到的文献导入文献管理软件并打标签','派','通过',{goal:1,ctx:1,verify:1,undo:1},'方便之后引用','每篇都有标签和 PDF','抽查 10 篇','文献清单'],
    ['f','a','数据预处理','拆','进行中',{goal:1,ctx:1,undo:1},'为实验准备可靠的数据'],
    ['g','f','编写清洗脚本：去重、统一格式、处理缺失值','派','通过',{goal:1,ctx:1,verify:1,undo:1},'为后续实验准备干净数据','脚本能运行；输出清洗前后的样本数和缺失值统计','看统计表，再抽查 10 条','原始数据路径、字段说明','第一次把缺失值直接删掉了；补充“用中位数填充”后通过','指令不清'],
    ['h','f','确定异常样本的剔除标准','人','待处理',{goal:1,undo:1},'影响结论是否可信，审稿人会问','写下标准和理由','和导师讨论','领域惯例、预实验的分布图'],
    ['i','f','把清洗后的数据同步到组里的共享服务器（覆盖旧版）','派','待处理',{goal:1,ctx:1,verify:1},'让合作者用上新数据','服务器上是新版本，旧版本另存备份','对比文件数和校验值','服务器路径、目录约定'],
    ['f2','f','画出各变量的分布图','派','待检验',{goal:1,ctx:1,verify:1,undo:1},'检查数据有没有异常','每个变量一张图','逐张看','清洗后的数据'],
    ['j','a','跑基线实验：3 个基线 × 3 个数据集','派','返工',{goal:1,verify:1,undo:1},'对比实验的参照','结果表 + 每组的运行日志','和原论文报告的数值对比，偏差在合理范围内','清洗后的数据、基线代码仓库','基线 B 的超参数没按原论文设置，结果偏低','背景缺失'],
    ['k','a','把实验结果写成章节初稿','人','待处理',{goal:1,ctx:1,undo:1,learn:1},'论文的主要论点要自己写','章节初稿','导师审阅','前面各项的产出'],
    ['l','a','整理一份给导师的进展简报','','待处理',{goal:1,ctx:1,verify:1,undo:1},'下周组会要用'],
    ['m','a','试用新的可视化库','派','搁置',{goal:1,ctx:1,verify:1,undo:1},'后来发现用不上'],
    ['z','','示例 · 第4章：方法A能不能迁移到小样本场景？','','待处理',{undo:1},'导师提到这可能是下一篇的方向','']
  ];
  const ids={};S.forEach(r=>ids[r[0]]=nid());
  const base=kids(null).length;
  S.forEach((r,i)=>{const[k,p,title,kind,status,c,why='',done='',check='',input='',log='',cause='']=r;
    const t=blank(p?ids[p]:null,p?i+1:base+i+1);Object.assign(t,{title,kind,status,why,done,check,input,log,cause});
    t.checks={goal:!!c.goal,ctx:!!c.ctx,verify:!!c.verify,undo:!!c.undo,learn:!!c.learn};
    if(!p)t.planted=k==='a';
    putTask(ids[k],t)});
  const td=ymd(new Date()),H=36e5,D=864e5,X={e:{plan:td,size:2},h:{size:1},k:{size:4},g:{doneAt:Date.now()-H,sentAt:Date.now()-2*D},e2:{doneAt:Date.now()-D,sentAt:Date.now()-3*D},d:{sentAt:Date.now()-D},f2:{sentAt:Date.now()-5*H},j:{sentAt:Date.now()-2*D,redoAt:Date.now()-3*H}};
  for(const k in X){Object.assign(T.get(ids[k]),X[k]);save(ids[k])}
  renderAll();
}
let lastTick='';
function updateClock(force=false){
  if(!loaded)return;
  const settled=reconcileTimer();
  if(document.hidden)return;
  const m=ymd(new Date())+hm()+'|'+(focusLeft()??'')+'|'+curMin();
  if(!force&&!settled&&m===lastTick)return;
  const newDay=m.slice(0,10)!==lastTick.slice(0,10);
  if(view==='stats'&&(settled||newDay||force))renderStats();
  if(settled&&detailBound())renderAll();
  if(view==='today'){
    if($('#ov.on,#set.on,#rw.on,#dur.on'))return;
    const a=document.activeElement;
    if(a?.closest('#left')&&a.matches('select,input,textarea')&&!settled)return;
    if(document.querySelector('#left .it.out'))return;
    renderToday();
  }
  lastTick=m;
}
setInterval(updateClock,15000);
document.addEventListener('visibilitychange',()=>updateClock(true));
// 本机数据和交互无需等待外部字体。兼顾已命中缓存和稍后才加载成功的样式表。
const handwriting=$('#handwriting');
if(handwriting.sheet)handwriting.media='all';
else handwriting.addEventListener('load',()=>{handwriting.media='all'},{once:true});
document.fonts?.addEventListener('loadingdone',fitDetailFields);
boot();
