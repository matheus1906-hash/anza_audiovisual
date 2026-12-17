/* Ponto de entrada: liga cada recurso do site, na ordem. Um erro num recurso não derruba os outros. */
import m01 from "./features/01-reveal.js";
import m02 from "./features/02-titulos.js";
import m03 from "./features/03-abertura.js";
import m04 from "./features/04-navegacao.js";
import m05 from "./features/05-hero.js";
import m06 from "./features/06-filmes-fundo.js";
import m07 from "./features/07-pausar-fora-da-tela.js";
import m08 from "./features/08-rolagem.js";
import m09 from "./features/09-poeira.js";
import m10 from "./features/10-lightbox.js";
import m11 from "./features/11-botoes-magneticos.js";
import m12 from "./features/12-formulario.js";
import m13 from "./features/13-cookies.js";
import m14 from "./features/14-mapa.js";
import m15 from "./features/15-efeitos.js";
import m16 from "./features/16-seguranca.js";
import m17 from "./features/17-painel.js";
import m18 from "./features/18-rolagem-suave.js";

const ordem=[m01,m02,m03,m04,m05,m06,m07,m08,m09,m10,m11,m12,m13,m14,m15,m16,m17,m18];
for(const iniciar of ordem){try{iniciar()}catch(e){console.error(e)}}
