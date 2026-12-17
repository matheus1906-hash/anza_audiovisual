import {$,RM,WIDE,safe} from "../core.js";

export default function iniciar(){
  /* 9. Poeira de luz no hero */
  safe(()=>{
    if(RM)return;const d=$("#dust"),n=WIDE.matches?9:5;
    for(let k=0;k<n;k++){const i=document.createElement("i"),s=30+Math.random()*90;i.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*100}%;width:${s}px;height:${s}px;--t:${9+Math.random()*9}s;--x:${(Math.random()-.5)*140}px;animation-delay:${-Math.random()*10}s`;d.append(i)}
  });
}
