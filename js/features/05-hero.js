import {$,$$,RM,WIDE,CFG,vis,src,safe,img} from "../core.js";
import {W,HERO} from "../data/portfolio.js";

export default function iniciar(){
  /* 5. Hero: colunas de fotos no desktop, apresentação em tela cheia no celular */
  let heroTimer=0;
  safe(()=>{
    const box=$("#heroMedia");
    const build=()=>{
      clearInterval(heroTimer);box.replaceChildren();
      if(CFG.video){
        const v=document.createElement("video");v.src=CFG.video;v.muted=true;v.loop=true;v.playsInline=true;v.autoplay=true;v.preload="auto";v.setAttribute("aria-hidden","true");
        // as fotos ficam até o vídeo estar pronto; se ele falhar, o topo continua com as fotos
        v.addEventListener("canplay",()=>{if(!v.isConnected)return;v.classList.add("on");$("#inicio").classList.add("hv");$$(".cols,.slides>img",box).forEach(n=>n.remove());clearInterval(heroTimer);v.play().catch(()=>{})},{once:true});
        box.append(v);
      }
      if(WIDE.matches){
        const cols=document.createElement("div");cols.className="cols";
        HERO.cols.forEach((list0,ci)=>{
          const list=list0.filter(vis);if(!list.length)return;
          const c=document.createElement("div");c.className="col "+(ci%2?"down":"up");
          const tr=document.createElement("div");tr.className="track";
          [...list,...list].forEach((n,k)=>{const w=W[n];const i=img(w,{sizes:"(min-width:1300px) 20vw, 24vw",lazy:k>2});if(k>=list.length)i.setAttribute("aria-hidden","true");tr.append(i)});
          c.append(tr);cols.append(c)});
        box.append(cols);
      }else{
        const imgs=HERO.slides.filter(vis).map((n,k)=>{const w=W[n];const i=img(w,{k:"full",set:`${src(w,800)} 800w, ${src(w,"full")} ${w.w}w`,sizes:"100vw",lazy:k>0});i.style.objectPosition="center 35%";if(k===0)i.className="on";box.append(i);return i});
        let p=0;if(!RM&&imgs.length>1)heroTimer=setInterval(()=>{if(document.hidden)return;imgs[p].classList.remove("on");p=(p+1)%imgs.length;imgs[p].classList.add("on")},5500);
      }
    };
    build();WIDE.addEventListener("change",build);document.addEventListener("anza:rebuild",build);
  });
}
