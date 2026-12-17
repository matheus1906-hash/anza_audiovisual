/* Roda antes de tudo: impede o site de abrir dentro de outro site (clickjacking) e marca o <html> para o CSS (js, intro). */
if(top!==self){try{top.location.replace(self.location.href)}catch(e){}document.documentElement.hidden=true}
try{
  const html=document.documentElement;
  html.classList.add("js");
  if(!sessionStorage.getItem("anza-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)html.classList.add("intro-on");
}catch(e){}
