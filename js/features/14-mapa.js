import {$,RM,FINE,safe} from "../core.js";

export default function iniciar(){
  /* 14. Mapa de Rio Verde: ilustração leve primeiro; o mapa real do Google entra no clique */
  safe(()=>{
    const svg=$("#mapSvg"),NS="http://www.w3.org/2000/svg";let seed=11;
    const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
    const el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||svg).append(e);return e};
    const defs=el("defs",{});const cl=el("clipPath",{id:"city"},defs);el("ellipse",{cx:610,cy:300,rx:440,ry:250},cl);
    el("rect",{width:1200,height:640,fill:"#1a1917"});
    const pan=el("g",{id:"pan"});
    for(let k=0;k<9;k++){const y=30+k*75;let d=`M-60 ${y}`;for(let x=0;x<=1300;x+=160)d+=` S${x+80} ${y+(rnd()-.5)*90} ${x+160} ${y+(rnd()-.5)*50}`;el("path",{d,fill:"none",stroke:"rgba(239,233,222,.07)","stroke-width":1.2},pan)}
    [[300,190,120,60,-20],[930,430,150,70,15],[470,470,90,45,10],[820,170,100,50,-10]].forEach(([x,y,rx,ry,r])=>el("ellipse",{cx:x,cy:y,rx,ry,transform:`rotate(${r} ${x} ${y})`,fill:"rgba(120,150,105,.12)"},pan));
    const cg=el("g",{"clip-path":"url(#city)",class:"streets"},pan),g=el("g",{transform:"rotate(-14 610 300)"},cg);
    for(let x=-300,k=0;x<1500;x+=58,k++)el("line",{x1:x,y1:-300,x2:x,y2:1000,stroke:k%4?"rgba(239,233,222,.09)":"rgba(239,233,222,.2)","stroke-width":k%4?1.6:3.2},g);
    for(let y=-300,k=0;y<1000;y+=46,k++)el("line",{x1:-300,y1:y,x2:1500,y2:y,stroke:k%4?"rgba(239,233,222,.09)":"rgba(239,233,222,.2)","stroke-width":k%4?1.6:3.2},g);
    el("path",{d:"M-60 470 C 200 420 350 520 600 450 S 950 330 1260 390",fill:"none",stroke:"#26363b","stroke-width":30,"stroke-linecap":"round",class:"river",pathLength:1},pan);
    el("path",{d:"M-60 470 C 200 420 350 520 600 450 S 950 330 1260 390",fill:"none",stroke:"#3a5258","stroke-width":2,"stroke-dasharray":"2 14","stroke-linecap":"round"},pan);
    el("ellipse",{cx:610,cy:300,rx:440,ry:250,fill:"none",stroke:"rgba(211,178,122,.28)","stroke-width":1.4,"stroke-dasharray":"5 9"},pan);
    const px=640,py=270;
    el("circle",{cx:px,cy:py+34,r:26,fill:"none",stroke:"#d3b27a","stroke-width":2,class:"pulse"});
    el("circle",{cx:px,cy:py+34,r:26,fill:"none",stroke:"#d3b27a","stroke-width":2,class:"pulse b"});
    const pin=el("g",{class:"pin"});
    el("path",{d:`M${px} ${py+36} C ${px-26} ${py+4} ${px-30} ${py-14} ${px-30} ${py-24} A30 30 0 1 1 ${px+30} ${py-24} C ${px+30} ${py-14} ${px+26} ${py+4} ${px} ${py+36} Z`,fill:"#d3b27a"},pin);
    el("circle",{cx:px,cy:py-24,r:11,fill:"#141312"},pin);
    const lab=el("text",{class:"mlabel",x:px,y:py-88,"text-anchor":"middle","font-family":"Cormorant Garamond,Georgia,serif","font-size":30,fill:"#efe9de"});lab.textContent="ANZA Wedding";
    const n=el("g",{transform:"translate(1110 96)"});
    el("circle",{r:30,fill:"rgba(20,19,18,.7)",stroke:"rgba(239,233,222,.3)"},n);el("path",{d:"M0 -22 L9 6 L0 0 L-9 6 Z",fill:"#efe9de"},n);
    const nt=el("text",{y:-34,"text-anchor":"middle","font-family":"Inter,sans-serif","font-size":13,fill:"#a8a195"},n);nt.textContent="N";
    const map=$("#map");
    if(FINE&&!RM){map.addEventListener("pointermove",e=>{const r=map.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;pan.style.transform=`translate(${-x*26}px,${-y*18}px)`});map.addEventListener("pointerleave",()=>{pan.style.transform=""})}
  });
  /* Mapa real do Google (só carrega com o clique em "Ver mapa real", ou sozinho se a pessoa já aceitou os cookies) */
  safe(()=>{
    const box=$("#map"),btn=$("#mapGo");if(!box||!btn)return;
    const URL_MAPA="https://www.google.com/maps?q=Rio+Verde,+Goi%C3%A1s&z=12&hl=pt-BR&output=embed";
    const carregar=()=>{
      if(box.querySelector("iframe"))return;
      const f=document.createElement("iframe");
      f.src=URL_MAPA;f.title="Mapa de Rio Verde, Goiás";f.loading="lazy";f.referrerPolicy="no-referrer";
      f.allowFullscreen=true;f.setAttribute("sandbox","allow-scripts allow-same-origin allow-popups");
      box.prepend(f);box.classList.add("real");btn.hidden=true;
    };
    btn.addEventListener("click",carregar);
    let aceito=false;try{aceito=localStorage.getItem("anza-consent")==="accepted"}catch(_){}
    if(aceito&&"IntersectionObserver" in window){
      const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){io.disconnect();carregar()}},{rootMargin:"400px"});io.observe(box);
    }
  });
}
