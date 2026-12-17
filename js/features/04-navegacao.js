import {$,RM,WIDE,safe,applyWa} from "../core.js";

export default function iniciar(){
  /* 4. Links âncora, menu móvel e links do WhatsApp */
  safe(()=>{
    const menu=$("#menu"),burger=$("#burger");
    const setMenu=o=>{menu.classList.toggle("open",o);burger.setAttribute("aria-expanded",String(o));burger.setAttribute("aria-label",o?"Fechar menu":"Abrir menu");document.body.classList.toggle("lock",o)};
    burger.addEventListener("click",()=>setMenu(!menu.classList.contains("open")));
    addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.classList.contains("open"))setMenu(false)});
    WIDE.addEventListener("change",()=>{if(WIDE.matches)setMenu(false)});
    document.addEventListener("click",e=>{
      const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;
      const t=$(a.getAttribute("href"));if(!t)return;
      e.preventDefault();setMenu(false);
      t.scrollIntoView({behavior:RM?"auto":"smooth",block:"start"});
    });
    applyWa();
  });
}
