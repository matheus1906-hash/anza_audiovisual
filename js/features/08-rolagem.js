import {$,$$,RM,WIDE,safe,img} from "../core.js";

export default function iniciar(){
  /* 8. Rolagem: progresso, menu, parallax, seções ativas, topo e velocidade das faixas */
  safe(()=>{
    const nav=$("#nav"),bar=$("#bar"),heroIn=$(".hero-in"),heroM=$("#heroMedia"),mt=$(".mt"),cbar=$(".chipbar"),cnav=$("#chips");
    const par=$$(".pan img");let tick=false,lastY=scrollY,rate=1,kicking=false,cur=-2,first=true;
    const grab=sel=>{const l=$$(sel);return [l,l.map(a=>$(a.getAttribute("href")))]};
    let [chips,cb]=grab("#chips a");const [nl,nb]=grab(".links a"),[dl,db]=grab(".dots a");
    const ind=document.createElement("i");ind.className="ind";cnav.prepend(ind);
    const place=(i,inst)=>{
      const a=chips[i];if(!a){ind.style.opacity="0";return}
      if(inst)ind.style.transition="none";
      ind.style.opacity="1";ind.style.width=a.offsetWidth+"px";ind.style.height=a.offsetHeight+"px";ind.style.top=a.offsetTop+"px";ind.style.transform=`translateX(${a.offsetLeft}px)`;
      if(inst)requestAnimationFrame(()=>requestAnimationFrame(()=>{ind.style.transition=""}));
      cnav.scrollTo({left:a.offsetLeft-(cnav.clientWidth-a.offsetWidth)/2,behavior:inst||RM?"auto":"smooth"});
    };
    const kick=()=>{
      if(kicking||!mt)return;kicking=true;
      const loop=()=>{rate+=(1-rate)*.07;if(rate<1.03){rate=1;kicking=false}mt.getAnimations().forEach(x=>x.updatePlaybackRate(rate));if(kicking)requestAnimationFrame(loop)};
      requestAnimationFrame(loop);
    };
    const pick=(blocks,k,vh)=>{let c=-1;blocks.forEach((b,i)=>{if(b&&b.getBoundingClientRect().top<vh*k)c=i});return c};
    const frame=()=>{
      tick=false;const y=scrollY,vh=innerHeight;
      nav.classList.toggle("solid",y>40);
      bar.style.transform=`scaleX(${Math.min(1,y/Math.max(1,document.documentElement.scrollHeight-vh))})`;
      const v=Math.abs(y-lastY);lastY=y;
      if(!RM&&v>3){rate=Math.min(9,Math.max(rate,1+v/7));kick()}
      if(!RM&&y<vh*1.2&&heroIn&&heroM){heroIn.style.transform=`translate3d(0,${y*.2}px,0)`;heroIn.style.opacity=String(Math.max(0,1-y/(vh*.7)));heroM.style.transform=`translate3d(0,${y*.12}px,0)`}
      if(!RM&&WIDE.matches)par.forEach(el=>{const r=el.parentElement.getBoundingClientRect();if(r.bottom<0||r.top>vh)return;el.style.transform=`translate3d(0,${((r.top+r.height/2)-vh/2)*-.05}px,0)`});
      const c=pick(cb,.4,vh);
      if(c!==cur){cur=c;chips.forEach((a,i)=>a.setAttribute("aria-current",String(i===c)));place(c,first);first=false}
      const n=pick(nb,.45,vh);nl.forEach((a,i)=>a.setAttribute("aria-current",String(i===n)));
      const d=pick(db,.5,vh);dl.forEach((a,i)=>a.setAttribute("aria-current",String(i===d)));
      if(cbar)cbar.classList.toggle("stuck",cbar.getBoundingClientRect().top<=(parseFloat(getComputedStyle(cbar).top)||0)+1);
    };
    addEventListener("scroll",()=>{if(!tick){tick=true;requestAnimationFrame(frame)}},{passive:true});
    addEventListener("resize",()=>{place(cur,true);frame()});
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>place(cur,true));
    document.addEventListener("anza:rebuild",()=>{[chips,cb]=grab("#chips a");cur=-2;first=true;frame()});
    frame();
  });
}
