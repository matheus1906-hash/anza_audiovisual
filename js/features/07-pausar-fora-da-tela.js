import {$$,safe} from "../core.js";

export default function iniciar(){
  /* 7. Pausar animações fora da tela */
  safe(()=>{
    if(!("IntersectionObserver" in window))return;
    const o=new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle("is-off",!e.isIntersecting)),{rootMargin:"120px"});
    $$("[data-play]").forEach(el=>o.observe(el));
  });
}
