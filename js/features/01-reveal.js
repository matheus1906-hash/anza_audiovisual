import {$$,RM,root,AZ,safe,img} from "../core.js";

export default function iniciar(){
  /* 1. Revelar ao rolar e carregar imagens com fade */
  let io;
  safe(()=>{
    if(!("IntersectionObserver" in window)){return}
    const tag=(sel,v)=>$$(sel).forEach(el=>{el.classList.add("rv");if(v)el.dataset.rv=v});
    tag(".pan","pan");tag(".about p.rv","left");tag(".about .pillars","left");tag(".map","zoom");tag(".films .row","zoom");tag(".films .handle","blur");tag("#f>label:not(.hp),#f>button","right");tag(".fgrid>div");tag(".legal");
    const items=$$(".rv,.sp,.pillars");
    root.classList.add("rvon");
    io=new IntersectionObserver(es=>{let k=0;es.forEach(e=>{if(!e.isIntersecting)return;const t=e.target;if(!RM&&k<7){t.style.transitionDelay=(k++)*90+"ms";setTimeout(()=>{t.style.transitionDelay=""},1800)}t.classList.add("in");io.unobserve(t);t.dispatchEvent(new CustomEvent("revealed"))})},{threshold:.12,rootMargin:"0px 0px -4% 0px"});
    items.forEach(el=>io.observe(el));
    AZ.reveal=el=>{el.classList.add("rv");io.observe(el)};
    $$(".card img").forEach(im=>{const ok=()=>im.classList.add("ld");im.complete&&im.naturalWidth?ok():(im.addEventListener("load",ok,{once:true}),im.addEventListener("error",ok,{once:true}))});
  });
}
