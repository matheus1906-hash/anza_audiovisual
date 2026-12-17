import {$,$$,RM,FINE,safe} from "../core.js";

export default function iniciar(){
  /* 11. Botões magnéticos (apenas mouse; o cursor é a logo da ANZA, definido no CSS) */
  safe(()=>{
    if(!FINE||RM)return;
    $$("[data-mag]").forEach(b=>{
      b.addEventListener("pointermove",e=>{const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.22}px,${(e.clientY-r.top-r.height/2)*.3}px)`});
      b.addEventListener("pointerleave",()=>{b.style.transform=""})});
  });
}
