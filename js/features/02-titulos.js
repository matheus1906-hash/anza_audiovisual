import {$,$$,splitEl,safe} from "../core.js";

export default function iniciar(){
  /* 2. Títulos divididos em palavras */
  safe(()=>{
    splitEl($("#h1"),"w");$$("[data-split]").forEach(h=>splitEl(h,"sw"));
  });
}
