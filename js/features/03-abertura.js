import {$,root,safe} from "../core.js";

export default function iniciar(){
  /* 3. Abertura (uma vez por sessão) */
  safe(()=>{
    if(!root.classList.contains("intro-on"))return;
    const it=$("#intro");let done=false;
    const lift=()=>{if(done)return;done=true;it.classList.add("off");try{sessionStorage.setItem("anza-intro","1")}catch(_){}};
    const t0=performance.now(),ready=()=>setTimeout(lift,Math.max(0,1000-(performance.now()-t0)));
    document.readyState==="complete"?ready():addEventListener("load",ready,{once:true});
    setTimeout(lift,3200);
  });
}
