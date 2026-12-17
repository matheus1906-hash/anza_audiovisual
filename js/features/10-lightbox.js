import {$,$$,vis,src,safe} from "../core.js";
import {W,NICHOS} from "../data/portfolio.js";

export default function iniciar(){
  /* 10. Lightbox por nicho */
  safe(()=>{
    const lb=$("#lb"),im=$("#lbImg"),stage=$("#stage");let group=[],pos=0;
    const nm=k=>(NICHOS.find(n=>n[0]===k)||[])[1]||"";
    const show=dir=>{
      const w=W[group[pos]];
      im.classList.remove("sl-l","sl-r");void im.offsetWidth;
      im.src=src(w,"full");im.srcset="";im.alt=w.a;im.width=w.w;im.height=w.h;
      if(dir)im.classList.add(dir>0?"sl-r":"sl-l");
      $("#lbT").textContent=w.t;$("#lbS").textContent=nm(w.n);$("#lbC").textContent=`${pos+1} / ${group.length}`;
      [1,-1].forEach(d=>{const o=W[group[(pos+d+group.length)%group.length]];const p=new Image();p.src=src(o,"full")});
    };
    const step=d=>{pos=(pos+d+group.length)%group.length;show(d)};
    const open=i=>{group=W.map((w,k)=>k).filter(k=>W[k].n===W[i].n&&vis(k));pos=group.indexOf(i);show(0);lb.showModal();document.body.classList.add("lock")};
    $$(".card").forEach(c=>c.addEventListener("click",()=>open(+c.dataset.i)));
    document.addEventListener("anza:open",e=>{if(Number.isInteger(e.detail)&&W[e.detail])open(e.detail)});
    lb.addEventListener("close",()=>{document.body.classList.remove("lock");im.removeAttribute("src")});
    $("#lbX").onclick=()=>lb.close();$("#lbP").onclick=()=>step(-1);$("#lbN").onclick=()=>step(1);
    lb.addEventListener("click",e=>{if(e.target===lb||e.target===stage)lb.close()});
    lb.addEventListener("keydown",e=>{if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1)});
    let sx=null;stage.addEventListener("pointerdown",e=>{sx=e.clientX});
    stage.addEventListener("pointerup",e=>{if(sx!==null&&Math.abs(e.clientX-sx)>50)step(e.clientX<sx?1:-1);sx=null});
  });
}
