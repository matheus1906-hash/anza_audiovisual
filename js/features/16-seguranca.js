import {$,$$,CFG,safe} from "../core.js";

export default function iniciar(){
  /* 16. Segurança: só links permitidos, travas contra automação, fotos protegidas e aviso anti-golpe */
  safe(()=>{
    const OK=()=>[["wa.me","/"+CFG.wa],["www.instagram.com","/"+CFG.ig],["www.youtube.com","/"+CFG.yt],["github.com","/matheus1906-hash"],["www.google.com","/maps/"]];
    const allowed=h=>{
      if(h==="/admin/")return true;
      if(h[0]==="#")return /^#[\w-]{1,40}$/.test(h);
      let u;try{u=new URL(h)}catch(_){return false}
      return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&OK().some(([d,p])=>u.hostname===d&&u.pathname.startsWith(p));
    };
    const guard=a=>{
      const h=a.getAttribute("href");if(h===null)return;
      if(!allowed(h)){a.removeAttribute("href");a.setAttribute("aria-disabled","true");console.warn("Link bloqueado por segurança.");return}
      const t=a.getAttribute("target");
      if(t&&t!=="_blank")a.removeAttribute("target");
      if(a.target==="_blank"&&a.rel!=="noopener noreferrer")a.rel="noopener noreferrer";
    };
    $$("a[href]").forEach(guard);
    const scan=n=>{if(n.nodeType!==1)return;if(n.matches("a[href]"))guard(n);n.querySelectorAll("a[href]").forEach(guard)};
    new MutationObserver(ms=>ms.forEach(m=>m.type==="attributes"?guard(m.target):m.addedNodes.forEach(scan)))
      .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["href","target"]});
    // nenhuma ação de formulário/base injetada
    $$("base,iframe,object,embed").forEach(n=>n.remove());
  });
  safe(()=>{
    // fotos: bloqueia arrastar e menu de contexto sobre imagens (dificulta cópia automática; não é proteção absoluta)
    const isImg=e=>e.target&&e.target.tagName==="IMG";
    document.addEventListener("contextmenu",e=>{if(isImg(e))e.preventDefault()});
    document.addEventListener("dragstart",e=>{if(isImg(e))e.preventDefault()});
    // a página nunca rola para os lados
    addEventListener("scroll",()=>{if(scrollX)scrollTo(0,scrollY)},{passive:true});
    // aviso contra colar código no console (golpe de "self-XSS")
    console.log("%cPARE!","color:#d33;font:700 40px sans-serif");
    console.log("Esta área é para desenvolvedores. Se alguém pediu para você colar algo aqui, é golpe e pode dar acesso às suas contas.");
  });
}
