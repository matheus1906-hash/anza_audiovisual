import {$,RM,root,CFG,safe} from "../core.js";

export default function iniciar(){
  /* 18. Rolagem da roda do mouse e do touchpad: mais curta e com deslize suave (toque, teclado e links ficam como estão) */
  safe(()=>{
    if(RM||!matchMedia("(hover:hover) and (pointer:fine)").matches)return;
    const K=CFG.scroll,speed=Math.min(1.5,Math.max(.2,+K.speed||.6)),glide=Math.min(.6,Math.max(.05,+K.glide||.22));
    let cur=scrollY,tgt=scrollY,raf=0,last=0,mine=-1;
    const limit=()=>Math.max(0,root.scrollHeight-innerHeight);
    const own=el=>{ // quem tem rolagem própria (caixa de texto, lista) continua nativo
      for(let e=el;e&&e!==document.body&&e!==root;e=e.parentElement){
        if(e.nodeType!==1)continue;
        if(/(auto|scroll)/.test(getComputedStyle(e).overflowY)&&e.scrollHeight>e.clientHeight+1)return true;
      }return false};
    const step=t=>{
      const dt=Math.min(.05,(t-last)/1000||.016);last=t;
      cur+=(tgt-cur)*(1-Math.exp(-dt/glide));
      if(Math.abs(tgt-cur)<.4)cur=tgt;
      mine=Math.round(cur);scrollTo({top:cur,left:0,behavior:"instant"});
      raf=cur===tgt?0:requestAnimationFrame(step);
    };
    addEventListener("wheel",e=>{
      if(e.defaultPrevented||e.ctrlKey||e.shiftKey||e.deltaY===0||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
      if(document.body.classList.contains("lock")||$("dialog[open]")||own(e.target))return;
      e.preventDefault();
      let d=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?innerHeight:1);
      d=Math.max(-150,Math.min(150,d))*speed;
      if(!raf)cur=tgt=scrollY;
      tgt=Math.max(0,Math.min(limit(),tgt+d));
      if(!raf){last=performance.now();raf=requestAnimationFrame(step)}
    },{passive:false});
    addEventListener("scroll",()=>{ // rolou por outro meio (barra, teclado, link): cancela o deslize e acompanha
      if(raf&&Math.abs(scrollY-mine)>3){cancelAnimationFrame(raf);raf=0}
      if(!raf)cur=tgt=scrollY;
    },{passive:true});
  });
}
