"""Teste de ponta a ponta do site público (Playwright). Uso: python3 tests/e2e/site.py [url]
Verifica: sem erros no console, grade alinhada, cursor da logo, sem efeito azulado, lightbox, formulário, cookies, rolagem."""
import sys, re
from playwright.sync_api import sync_playwright, expect
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8790/"
fails = []
def check(ok, msg):
    print(("ok   " if ok else "FALHA"), msg)
    if not ok: fails.append(msg)
IGNORE = re.compile(r"ERR_TUNNEL|ERR_CONNECTION|ERR_NAME|fonts\.g|ytimg|Failed to load resource")
with sync_playwright() as p:
    b = p.chromium.launch()
    for nome, vw in (("desktop", {"width": 1440, "height": 900}), ("celular", {"width": 390, "height": 844})):
        ctx = b.new_context(bypass_csp=True, viewport=vw, has_touch=nome == "celular", is_mobile=nome == "celular")
        pg = ctx.new_page(); errs = []
        pg.on("console", lambda m: m.type == "error" and not IGNORE.search(m.text) and errs.append(m.text))
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL, wait_until="load"); pg.wait_for_timeout(2500)
        check(not errs, f"[{nome}] sem erros de JavaScript/CSP {errs[:2]}")
        n = pg.locator(".card").count()
        check(n >= 89, f"[{nome}] {n} fotos no portfólio")
        check(pg.locator("#cur,.cur").count() == 0, f"[{nome}] cursor de bolinha removido")
        css = pg.evaluate("""()=>{const s=[...document.styleSheets].flatMap(x=>{try{return [...x.cssRules].map(r=>r.cssText)}catch(e){return []}}).join('\\n');
          return {blend:/mix-blend-mode:\\s*difference/.test(s),backdrop:/backdrop-filter/.test(s),cursor:getComputedStyle(document.body).cursor.slice(0,30),
          glow:/card::after/.test(s)}}""")
        check(not css["blend"] and not css["backdrop"], f"[{nome}] sem mix-blend-mode / backdrop-filter")
        check(not css["glow"], f"[{nome}] sem brilho que segue o mouse nas fotos")
        check(css["cursor"].startswith("url("), f"[{nome}] cursor é a logo da ANZA ({css['cursor'][:22]}…)")
        # grade alinhada: todos os cards visíveis de um mesmo grid têm o mesmo tamanho e as linhas começam alinhadas
        pg.locator("#portfolio").scroll_into_view_if_needed(); pg.add_style_tag(content=".card{transform:none!important;clip-path:none!important;transition:none!important}"); pg.wait_for_timeout(600)
        res = pg.evaluate("""()=>[...document.querySelectorAll('.grid')].map(g=>{
          const c=[...g.querySelectorAll('.card')].filter(x=>x.offsetParent);const r=c.map(x=>x.getBoundingClientRect());
          if(!r.length)return null;const w=r[0].width,h=r[0].height;
          const sizes=r.every(a=>Math.abs(a.width-w)<1.5&&Math.abs(a.height-h)<1.5);
          const rows={};r.forEach(a=>{const k=Math.round((a.top+scrollY)/4);(rows[k]=rows[k]||[]).push(a)});
          const ks=Object.keys(rows).map(Number).sort((a,b)=>a-b);
          const full=rows[ks[0]].length;let okRows=true;
          ks.forEach((k,i)=>{if(i<ks.length-1&&rows[k].length!==full)okRows=false});
          // centralizado: sobra igual dos dois lados em cada linha
          const gb=g.getBoundingClientRect();let centered=true;
          ks.forEach(k=>{const a=rows[k];const l=Math.min(...a.map(x=>x.left))-gb.left,rr=gb.right-Math.max(...a.map(x=>x.right));if(Math.abs(l-rr)>2)centered=false});
          return {n:r.length,sizes,okRows,centered,cols:full}})""")
        res = [r for r in res if r]
        check(res and all(r["sizes"] for r in res), f"[{nome}] todas as fotos do mesmo tamanho ({len(res)} grades)")
        check(all(r["okRows"] for r in res), f"[{nome}] linhas completas alinhadas")
        check(all(r["centered"] for r in res), f"[{nome}] cada linha centralizada (inclusive a última)")
        check(not pg.evaluate("document.documentElement.scrollWidth>innerWidth+1"), f"[{nome}] sem rolagem horizontal")
        # lightbox
        pg.locator(".card").first.scroll_into_view_if_needed(); pg.locator(".card").first.click(); pg.wait_for_timeout(700)
        check(pg.locator("#lb[open], .lb.on, dialog[open]").count() > 0 or pg.locator("#lbImg").is_visible(), f"[{nome}] lightbox abre")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # formulário (validação)
        f = pg.locator("form").first
        if f.count():
            f.scroll_into_view_if_needed(); f.locator("[type=submit],button").first.click(); pg.wait_for_timeout(300)
            check(pg.locator("form [aria-invalid=true], form .err, form .bad").count() > 0 or pg.locator("form :invalid").count() > 0, f"[{nome}] formulário vazio é recusado")
        # cookies
        check(pg.locator("#ck, .cookie, [id*=cook]").count() > 0, f"[{nome}] aviso de cookies presente")
        # rolagem até o fim sem travar
        pg.evaluate("window.scrollTo(0,document.body.scrollHeight)"); pg.wait_for_timeout(800)
        check(pg.evaluate("scrollY")>1000, f"[{nome}] rolagem até o rodapé")
        pg.screenshot(path=f"/tmp/site_{nome}.png")
        ctx.close()
    b.close()
print("\nRESULTADO:", "tudo certo" if not fails else f"{len(fails)} falha(s)")
sys.exit(1 if fails else 0)
