import {$,root,safe} from "../core.js";

export default function iniciar(){
  /* 13. Cookies (LGPD) */
  safe(()=>{
    const ck=$("#ck"),KEY="anza-consent";let saved=null;
    try{saved=localStorage.getItem(KEY)}catch(_){}
    if(saved!=="accepted"&&saved!=="declined")saved=null;
    if(!saved){ck.hidden=false;root.classList.add("cb")}
    const choose=x=>{try{localStorage.setItem(KEY,x)}catch(_){}ck.hidden=true;root.classList.remove("cb")};
    $("#ckY").onclick=()=>choose("accepted");$("#ckN").onclick=()=>choose("declined");
  });
}
