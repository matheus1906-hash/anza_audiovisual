import {$,$$,RM,root,CFG,HIDDEN,src,AZ,splitEl,sset,safe,applyWa} from "../core.js";
import {W,NICHOS} from "../data/portfolio.js";

export default function iniciar(){
  /* 17. Configuração feita no painel: aviso, contatos, textos, fotos, vídeos e atalho de administrador */
  safe(()=>{
    if(!CFG.api||!window.fetch)return;
    const okWa=/^\d{10,15}$/,okIg=/^[A-Za-z0-9._]{1,30}$/,okYt=/^@[A-Za-z0-9._-]{3,50}$/,okSlug=/^[a-z0-9-]{1,40}$/,okPid=/^u[a-z0-9]{8,14}$/,okYid=/^[A-Za-z0-9_-]{11}$/,okHero=/^hero-[a-z0-9]{8,14}\.mp4$/,okKey=/^[a-z0-9_-]{1,40}$/;
    const D={wa:CFG.wa,ig:CFG.ig,yt:CFG.yt};
    const nm=k=>(NICHOS.find(n=>n[0]===k)||[])[1]||"";
    const phone=d=>/^55\d{10,11}$/.test(d)?`(${d.slice(2,4)}) ${d.length===13?d.slice(4,9)+"-"+d.slice(9):d.slice(4,8)+"-"+d.slice(8)}`:"+"+d;
    const contacts=ct=>{
      if(ct.wa===D.wa&&ct.instagram===D.ig&&ct.youtube===D.yt)return;
      CFG.wa=ct.wa;CFG.ig=ct.instagram;CFG.yt=ct.youtube; // a lista de links permitidos usa estes valores
      $$('a[href^="https://www.instagram.com/"]').forEach(a=>{a.href="https://www.instagram.com/"+CFG.ig});
      $$('a[href^="https://www.youtube.com/@"]').forEach(a=>{a.href="https://www.youtube.com/"+CFG.yt});
      $$('a[href^="https://wa.me/"]:not([data-wa]):not([data-msg])').forEach(a=>{a.href="https://wa.me/"+CFG.wa});
      applyWa();
      const set=(k,t)=>$$(`[data-ct="${k}"]`).forEach(e=>{e.textContent=t});
      set("phone",phone(CFG.wa));set("ig","@"+CFG.ig);set("yt",CFG.yt);set("igline","instagram.com/"+CFG.ig);set("ytline","youtube.com/"+CFG.yt);
    };
    // textos editados: só entram como texto puro (textContent), nunca como HTML
    const texts=tx=>{
      if(!tx||typeof tx!=="object"||Array.isArray(tx))return;
      let niches=false;
      for(const [k,v] of Object.entries(tx)){
        if(!okKey.test(k)||typeof v!=="string"||!v||v.length>400)continue;
        const m=/^nicho_([a-z0-9-]+)_([td])$/.exec(k),n=m&&NICHOS.find(x=>x[0]===m[1]);
        if(m&&!n)continue;
        if(n){if(m[2]==="t"){n[1]=v;niches=true;const chip=$(`#chips a[href="#nicho-${m[1]}"]`);if(chip&&chip.firstChild&&chip.firstChild.nodeType===3)chip.firstChild.nodeValue=v+" "}else n[2]=v}
        $$(`[data-tx="${k}"]`).forEach(el=>{el.textContent=v;if(el.id==="h1")splitEl(el,"w");else if(el.hasAttribute("data-split"))splitEl(el,"sw")});
      }
      if(niches)$$(".card .cap i").forEach(i=>{const c=i.closest(".card"),w=c&&W[+c.dataset.i];if(w)i.textContent=nm(w.n)});
    };
    // fotos enviadas pelo painel entram no fim do nicho escolhido
    const addPhotos=list=>{
      if(!Array.isArray(list))return 0;
      let n=0;
      list.slice(0,150).forEach(p=>{
        if(!p||typeof p!=="object"||typeof p.id!=="string"||!okPid.test(p.id)||!NICHOS.some(x=>x[0]===p.n)||W.some(w=>w.s===p.id))return;
        const w=+p.w,h=+p.h;if(!(w>=100&&w<=6000&&h>=100&&h<=6000))return;
        const sec=$("#nicho-"+p.n),grid=sec&&$(".grid",sec);if(!grid)return;
        const t=String(p.t||"").slice(0,60),alt=String(p.a||t).slice(0,160);
        const o={s:p.id,n:p.n,t,a:alt,w,h,m:1},i=W.push(o)-1;
        const b=document.createElement("button");b.type="button";b.className="card";b.dataset.i=String(i);b.setAttribute("aria-label","Ampliar: "+t);
        const im=new Image();im.src=src(o,800);im.srcset=sset(o);im.sizes="(min-width:1100px) 300px, (min-width:760px) 33vw, 50vw";im.width=w;im.height=h;im.alt=alt;im.loading="lazy";im.decoding="async";
        const ok=()=>im.classList.add("ld");im.complete&&im.naturalWidth?ok():(im.addEventListener("load",ok,{once:true}),im.addEventListener("error",ok,{once:true}));
        const cap=document.createElement("span");cap.className="cap";const bt=document.createElement("b");bt.textContent=t;const bi=document.createElement("i");bi.textContent=nm(p.n);cap.append(bt,bi);
        b.append(im,cap);grid.append(b);
        b.addEventListener("click",()=>document.dispatchEvent(new CustomEvent("anza:open",{detail:i})));
        if(AZ.reveal)AZ.reveal(b);else b.classList.add("in");
        if(AZ.tilt)AZ.tilt(b);
        n++;
      });
      return n;
    };
    // fotos ocultas saem; contagens, nichos vazios e faixas do topo se refazem
    const refresh=()=>{
      $$(".card").forEach(c=>{const w=W[+c.dataset.i];if(w&&HIDDEN.has(w.s))c.remove()});
      for(const [slug] of NICHOS){
        const sec=$("#nicho-"+slug);if(!sec)continue;
        const chip=$(`#chips a[href="#nicho-${slug}"]`),n=$$(".card",sec).length;
        if(!n){sec.remove();if(chip)chip.remove();continue}
        const b=$(".cnt b",sec);if(b){b.dataset.n=String(n);b.textContent=String(n);const t=b.parentNode.lastChild;if(t)t.textContent=n===1?" foto":" fotos"}
        const sm=chip&&$("small",chip);if(sm)sm.textContent=String(n);
        const g=$(".grid",sec);if(g)g.className="grid g-"+(n<=2?2:n<=6?3:4);
      }
      document.dispatchEvent(new CustomEvent("anza:rebuild")); // topo, fundo e barra de nichos se refazem
      dispatchEvent(new Event("resize"));
    };
    // vídeos do YouTube: só a miniatura é carregada; o player (youtube-nocookie) só abre ao clicar
    const videos=items=>{
      const box=$("#vgrid"),vd=$("#vd");if(!box||!vd||!Array.isArray(items))return;
      const list=items.filter(v=>v&&typeof v==="object"&&typeof v.id==="string"&&okYid.test(v.id)).slice(0,12);if(!list.length)return;
      list.forEach(v=>{
        const t=typeof v.t==="string"?v.t.slice(0,80):"";
        const b=document.createElement("button");b.type="button";b.className="vc";b.dataset.id=v.id;b.setAttribute("aria-label",t?"Assistir: "+t:"Assistir ao vídeo");
        const im=new Image();im.src="https://i.ytimg.com/vi/"+v.id+"/hqdefault.jpg";im.alt="";im.width=480;im.height=360;im.loading="lazy";im.decoding="async";im.referrerPolicy="no-referrer";
        const pl=document.createElement("span");pl.className="pl";pl.setAttribute("aria-hidden","true");
        b.append(im,pl);if(t){const bt=document.createElement("b");bt.textContent=t;b.append(bt)}
        box.append(b);
      });
      box.hidden=false;
      const fr=$("#vfr"),close=()=>{fr.replaceChildren();document.body.classList.remove("lock")};
      box.addEventListener("click",e=>{
        const b=e.target.closest&&e.target.closest(".vc");if(!b||!okYid.test(b.dataset.id))return;
        const f=document.createElement("iframe");
        f.src="https://www.youtube-nocookie.com/embed/"+b.dataset.id+"?autoplay=1&rel=0&playsinline=1";
        f.title=b.getAttribute("aria-label")||"Vídeo";f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";f.allowFullscreen=true;
        f.referrerPolicy="strict-origin-when-cross-origin";f.setAttribute("sandbox","allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox");
        fr.replaceChildren(f);vd.showModal();document.body.classList.add("lock");
      });
      vd.addEventListener("close",close);
      $("#vdX").addEventListener("click",()=>vd.close());
      vd.addEventListener("click",e=>{if(e.target===vd||e.target.id==="vwrap")vd.close()});
    };
    const heroVideo=name=>{
      if(typeof name!=="string"||!okHero.test(name)||RM||(navigator.connection&&navigator.connection.saveData))return false;
      CFG.video="/media/"+name;return true;
    };
    const banner=text=>{
      const el=document.createElement("div");el.className="topbar";el.setAttribute("role","status");el.textContent=text;document.body.prepend(el);
      const sync=()=>root.style.setProperty("--bn",el.offsetHeight+"px");sync();addEventListener("resize",sync);
    };
    const pill=maint=>{
      const a=document.createElement("a");a.className="adm";a.href="/admin/";a.textContent=maint?"Painel · manutenção ligada":"Painel";
      a.setAttribute("aria-label","Abrir o painel de manutenção (somente administradores)");document.body.append(a);
    };
    const apply=c=>{
      if(!c||typeof c!=="object")return;
      const ct=c.contacts;if(ct&&okWa.test(ct.wa)&&okIg.test(ct.instagram)&&okYt.test(ct.youtube))contacts(ct);
      texts(c.texts);
      const ph=c.photos||{},h=Array.isArray(ph.hidden)?ph.hidden.filter(s=>typeof s==="string"&&okSlug.test(s)).slice(0,400):[];
      h.forEach(s=>HIDDEN.add(s));
      const added=addPhotos(ph.added),hv=c.videos&&heroVideo(c.videos.hero);
      if(HIDDEN.size||added)refresh();
      else if(hv)document.dispatchEvent(new CustomEvent("anza:rebuild"));
      if(c.videos)videos(c.videos.items);
      const b=c.banner;if(b&&b.on===true&&typeof b.text==="string"&&b.text.length>=1&&b.text.length<=140)banner(b.text);
      if(c.admin===true)pill(!!(c.maintenance&&c.maintenance.on===true));
    };
    const ctl=new AbortController();setTimeout(()=>ctl.abort(),6000);
    fetch(CFG.api,{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"},signal:ctl.signal})
      .then(r=>{if(!r.ok||!(r.headers.get("content-type")||"").includes("application/json"))throw new Error("api");return r.text()})
      .then(t=>{if(t.length>60000)throw new Error("grande");apply(JSON.parse(t))})
      .catch(()=>{}); // sem painel ou sem rede, o site segue com o conteúdo original
  });
}
