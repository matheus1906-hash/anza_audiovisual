import {$,vis,src,safe,img} from "../core.js";
import {W,BG_ROWS} from "../data/portfolio.js";

export default function iniciar(){
  /* 6. Fotos passando ao fundo da seção de filmes */
  safe(()=>{
    const box=$("#bgrows");
    const build=()=>{
      box.replaceChildren();
      BG_ROWS.forEach(list0=>{
        const list=list0.filter(vis);if(!list.length)return;
        const r=document.createElement("div");r.className="r";const t=document.createElement("div");t.className="t";
        const half=[...list,...list];
        [...half,...half].forEach((n,k)=>{const i=img(W[n],{k:480,set:`${src(W[n],480)} 480w`,sizes:"240px",lazy:true});i.setAttribute("aria-hidden","true");t.append(i)});
        r.append(t);box.append(r)});
    };
    build();document.addEventListener("anza:rebuild",build);
  });
}
