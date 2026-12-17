import {$,waURL,safe} from "../core.js";

export default function iniciar(){
  /* 12. Formulário: valida e limpa no navegador; o envio é pelo WhatsApp (nada fica guardado) */
  safe(()=>{
    const form=$("#f"),st=$("#st"),done=$("#done"),doneA=$("#doneA");
    const today=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
    form.elements.data.min=today;
    // normaliza (NFKC desfaz "<" em largura total), tira controle, invisíveis, bidi e símbolos de marcação
    const clean=s=>String(s).normalize("NFKC").replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF<>`{}\\|]/g," ").replace(/\s+/g," ").trim();
    const LINK=/(https?:|www\.|\b[\w-]+\.(com|net|org|ru|xyz|top|click|link|info|biz|site|online|shop|app)\b|bit\.ly|t\.me|wa\.me)/i;
    const rules={
      nome:x=>(x.length>=2&&x.length<=80&&/^[\p{L}\p{M}'’ .-]+$/u.test(x)&&!LINK.test(x))||"Informe seu nome, usando apenas letras.",
      email:x=>(x.length<=120&&/^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/.test(x))||"Informe um e-mail válido.",
      data:x=>!x||(/^\d{4}-\d{2}-\d{2}$/.test(x)&&x>=today)||"Escolha uma data futura.",
      msg:x=>x.length<10||x.length>600?"Escreva entre 10 e 600 caracteres.":LINK.test(x)?"Por segurança, não coloque links aqui. Conte a ideia e a ANZA responde no WhatsApp.":true
    };
    // sinais de pessoa de verdade: eventos confiáveis, tempo de preenchimento e limite de envios
    const RK="anza-rl",WIN=36e5,MAXN=5,GAP=15e3;let t1=0,human=0,locked=false,mem=[];
    const mark=e=>{if(e.isTrusted){t1||(t1=performance.now());human++}};
    ["input","keydown","pointerdown","change"].forEach(t=>form.addEventListener(t,mark,{passive:true}));
    const sent=()=>{let a=mem;try{a=JSON.parse(localStorage.getItem(RK)||"[]")}catch(_){}const n=Date.now();return(Array.isArray(a)?a:[]).filter(x=>Number.isFinite(x)&&n-x<WIN).slice(-MAXN)};
    const hit=()=>{const a=sent();a.push(Date.now());mem=a;try{localStorage.setItem(RK,JSON.stringify(a))}catch(_){}};
    const stop=m=>{st.textContent=m};
    form.addEventListener("submit",e=>{
      e.preventDefault();
      if(locked)return;
      if(form.elements.site.value){locked=true;return}
      let ok=true;const d={};
      for(const k in rules){const el=form.elements[k];d[k]=clean(el.value);const r=rules[k](d[k]);$("#e-"+k).textContent=r===true?"":r;el.setAttribute("aria-invalid",String(r!==true));if(r!==true)ok=false}
      const c=form.elements.ok.checked;$("#e-ok").textContent=c?"":"Marque a caixa para continuar.";if(!c)ok=false;
      if(!ok){st.textContent="Corrija os campos indicados.";form.querySelectorAll("[aria-invalid=true]").forEach(x=>{const l=x.closest("label");if(l){l.classList.remove("shake");void l.offsetWidth;l.classList.add("shake")}});return}
      if(!e.isTrusted||navigator.webdriver===true||human<3){stop("Não foi possível confirmar que é uma pessoa. Use o botão do WhatsApp acima.");return}
      if(performance.now()-t1<2000){stop("Calma, conferimos os dados. Tente enviar de novo em alguns segundos.");return}
      const prev=sent();
      if(prev.length>=MAXN||(prev.length&&Date.now()-prev[prev.length-1]<GAP)){stop("Muitas tentativas seguidas. Aguarde um pouco ou chame direto no WhatsApp.");return}
      hit();locked=true;
      doneA.href=waURL(`Olá, ANZA! Sou ${d.nome} (${d.email}). Data do casamento: ${d.data||"ainda a definir"}. ${d.msg}`);
      st.textContent="";form.hidden=true;done.classList.add("show");doneA.focus();
    });
  });
}
