/* Núcleo compartilhado: seletores, preferências do usuário, configuração, helpers de foto e ganchos entre os módulos. */
import {W} from "./data/portfolio.js";
export const $=(s,r=document)=>r.querySelector(s);export const $$=(s,r=document)=>[...r.querySelectorAll(s)];
export const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
export const FINE=matchMedia("(hover:hover) and (pointer:fine)").matches;
export const WIDE=matchMedia("(min-width:900px)");
export const root=document.documentElement;
export const CFG={wa:"5564981025380",ig:"anza.wedding",yt:"@anzaaudiovisual",video:"",api:"/api/config",scroll:{speed:.6,glide:.22}}; // scroll.speed: distância por giro da roda (1 = padrão do navegador); scroll.glide: segundos de deslize
export const HIDDEN=new Set(),vis=n=>!HIDDEN.has(W[n].s);
export const src=(w,k)=>w.m?`/media/${w.s}-${k}.jpg`:`img/${w.s}-${k}.${k==="full"?"jpg":"webp"}`; // w.m: foto enviada pelo painel
export const AZ={}; // ganchos entre as seções (revelar, inclinar, abrir) para o que o painel adiciona depois
export const splitEl=(el,cls)=>{const t=el.textContent.trim().split(/\s+/);el.setAttribute("aria-label",t.join(" "));el.replaceChildren();t.forEach((x,i)=>{const w=document.createElement("span"),s=document.createElement("span");w.className=cls;w.setAttribute("aria-hidden","true");s.style.setProperty("--i",i);s.textContent=x;w.append(s);el.append(w," ")})};
export const sset=w=>`${src(w,480)} 480w, ${src(w,800)} 800w, ${src(w,"full")} ${w.w}w`;
export const waURL=t=>`https://wa.me/${CFG.wa}?text=${encodeURIComponent(t)}`;
export const safe=fn=>{try{fn()}catch(e){console.error(e)}};
export const applyWa=()=>{$$("a[data-wa]").forEach(a=>{a.href=waURL("Olá, ANZA! Vim pelo site e gostaria de um orçamento para o meu casamento.")});$$("a[data-msg]").forEach(a=>{a.href=waURL(a.dataset.msg)})};
/* Cria uma <img> de foto do portfólio (lazy ou imediata) com srcset */
export const img=(w,o={})=>{const i=new Image();i.src=src(w,o.k||800);i.srcset=o.set||sset(w);i.sizes=o.sizes||"24vw";i.width=w.w;i.height=w.h;i.alt="";i.decoding="async";i.loading=o.lazy?"lazy":"eager";return i};
