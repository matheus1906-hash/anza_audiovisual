import {$,$$,RM,FINE,root,AZ,safe} from "../core.js";

export default function iniciar(){
  /* 15. Ondas nos cliques, dica do WhatsApp, inclinação dos cards, contadores e zoom do visualizador */
  safe(()=>{
    if(!RM)document.addEventListener("pointerdown",e=>{
      const t=e.target.closest&&e.target.closest(".btn,.chips a,.fab");if(!t)return;
      const r=t.getBoundingClientRect(),z=Math.max(r.width,r.height)*2,p=document.createElement("span");
      p.className="rip";p.style.cssText=`width:${z}px;height:${z}px;left:${e.clientX-r.left-z/2}px;top:${e.clientY-r.top-z/2}px`;
      t.append(p);p.addEventListener("animationend",()=>p.remove(),{once:true});
    },{passive:true});
  });
  safe(()=>{
    const f=$(".fab");if(!f||RM)return;let seen=null;
    try{seen=sessionStorage.getItem("anza-fabtip")}catch(_){}
    if(seen)return;
    setTimeout(()=>{f.classList.add("tip");setTimeout(()=>f.classList.remove("tip"),5200);try{sessionStorage.setItem("anza-fabtip","1")}catch(_){}},5000);
  });
  safe(()=>{
    if(!FINE||RM)return;
    AZ.tilt=c=>{
      c.addEventListener("pointerenter",()=>c.classList.add("tilting"));
      c.addEventListener("pointermove",e=>{
        const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
        c.style.setProperty("--ry",((x-.5)*8).toFixed(2)+"deg");c.style.setProperty("--rx",((.5-y)*8).toFixed(2)+"deg");
      });
      c.addEventListener("pointerleave",()=>{c.classList.remove("tilting");c.style.setProperty("--rx","0deg");c.style.setProperty("--ry","0deg")});
    };
    $$(".card").forEach(AZ.tilt);
  });
  safe(()=>{
    if(RM||!root.classList.contains("rvon"))return;
    $$(".nh").forEach(h=>{
      const b=$("b[data-n]",h);if(!b)return;b.textContent="0";
      h.addEventListener("revealed",()=>{
        const n=+b.dataset.n,t0=performance.now(),d=1100;
        const f=t=>{const p=Math.min(1,(t-t0)/d);b.textContent=Math.round(n*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)};
        requestAnimationFrame(f);
      },{once:true});
    });
  });
  safe(()=>{
    const im=$("#lbImg");if(!im)return;
    im.addEventListener("load",()=>im.classList.remove("zoomed"));
    im.addEventListener("click",e=>{
      if(!FINE)return;const z=im.classList.toggle("zoomed");
      if(z){const r=im.getBoundingClientRect();im.style.transformOrigin=`${((e.clientX-r.left)/r.width*100).toFixed(1)}% ${((e.clientY-r.top)/r.height*100).toFixed(1)}%`}
    });
    im.addEventListener("pointermove",e=>{
      if(!im.classList.contains("zoomed"))return;
      const r=im.getBoundingClientRect();
      im.style.transformOrigin=`${Math.min(100,Math.max(0,(e.clientX-r.left)/r.width*100)).toFixed(1)}% ${Math.min(100,Math.max(0,(e.clientY-r.top)/r.height*100)).toFixed(1)}%`;
    });
  });
}
