// Painel ANZA. Sem innerHTML: todo texto entra por textContent (a CSP ainda exige Trusted Types).
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ROLE = { owner: "Dona", dev: "Desenvolvedor" };
  const TABS = ["home", "textos", "fotos", "videos", "aviso", "contatos", "manutencao", "historico", "avancado"];
  const MAX_HERO = 20 * 1024 * 1024, MAX_PHOTOS = 150, MAX_VIDEOS = 12;
  const state = { cfg: null, draft: null, me: null, photos: null, schema: null, filter: "todas", onlyHidden: false, audit: null, saving: false, busy: false };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  // textos: o formulário sempre mostra o texto em uso (editado ou original); o servidor guarda só o que difere do original
  const expand = (c) => { const t = {}; for (const d of state.schema.texts) t[d.k] = Object.hasOwn(c.texts || {}, d.k) ? c.texts[d.k] : d.def; return t; };
  const editable = (c) => ({ maintenance: c.maintenance, banner: c.banner, contacts: c.contacts, texts: expand(c), photos: { hidden: c.photos.hidden, added: c.photos.added }, videos: { items: c.videos.items, hero: c.videos.hero } });
  const makeDraft = (c) => { const d = clone(c); d.texts = expand(c); return d; };
  const getp = (o, p) => p.split(".").reduce((a, k) => a[k], o);
  const setp = (o, p, v) => { const k = p.split("."); const last = k.pop(); k.reduce((a, x) => a[x], o)[last] = v; };
  const fmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? "-" : fmt.format(d); };
  const mb = (n) => (n / 1048576).toFixed(1).replace(".", ",") + " MB";

  // ---- rede ----
  class ApiError extends Error { constructor(msg, status, extra) { super(msg); this.status = status; Object.assign(this, extra); } }
  async function api(path, { method = "GET", body, form, raw, type } = {}) {
    const opt = { method, credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } };
    if (body !== undefined) { opt.body = JSON.stringify(body); opt.headers["Content-Type"] = "application/json"; opt.headers["X-Requested-With"] = "anza-admin"; }
    else if (form) { opt.body = form; opt.headers["X-Requested-With"] = "anza-admin"; }
    else if (raw) { opt.body = raw; opt.headers["Content-Type"] = type; opt.headers["X-Requested-With"] = "anza-admin"; }
    let r;
    try { r = await fetch(path, opt); } catch (_) { throw new ApiError("Sem conexão ou a sessão expirou. Recarregue a página.", 0); }
    let j = null;
    if ((r.headers.get("content-type") || "").includes("application/json")) { try { j = await r.json(); } catch (_) {} }
    if (!r.ok) throw new ApiError((j && j.error) || "Não foi possível concluir. Recarregue a página.", r.status, j ? { fields: j.fields } : {});
    if (!j) throw new ApiError("Resposta inesperada. Recarregue a página para entrar de novo.", r.status);
    return j;
  }

  // ---- utilidades de tela ----
  let toastTimer = 0;
  function toast(msg, err) {
    const t = $("#toast"); t.textContent = msg; t.classList.toggle("err", !!err); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 5200);
  }
  const changes = () => {
    const out = [], a = editable(state.cfg), b = editable(state.draft);
    for (const el of $$("[data-bind]")) { const p = el.dataset.bind; if (getp(a, p) !== getp(b, p)) out.push(p); }
    const x = a.photos.hidden, y = b.photos.hidden;
    for (const s of y) if (!x.includes(s)) out.push("photos+" + s);
    for (const s of x) if (!y.includes(s)) out.push("photos-" + s);
    const A = new Map(a.photos.added.map((p) => [p.id, JSON.stringify(p)])), B = new Map(b.photos.added.map((p) => [p.id, JSON.stringify(p)]));
    for (const [id, j] of B) if (A.get(id) !== j) out.push("foto~" + id);
    for (const id of A.keys()) if (!B.has(id)) out.push("foto-" + id);
    if (JSON.stringify(a.videos.items) !== JSON.stringify(b.videos.items)) out.push("videos.items");
    if (JSON.stringify(a.videos.hero) !== JSON.stringify(b.videos.hero)) out.push("videos.hero");
    return out;
  };

  // ---- abas ----
  function show(tab) {
    if (!TABS.includes(tab) || (tab === "avancado" && state.me.role !== "dev")) tab = "home";
    for (const b of $$("[role=tab]")) { const on = b.dataset.tab === tab; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }
    for (const p of $$(".panel")) p.hidden = p.id !== "p-" + tab;
    if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
    if (tab === "historico") loadAudit();
  }

  // ---- textos (campos criados a partir do esquema que o servidor envia) ----
  function buildTexts() {
    const root = $("#tx-groups"); root.replaceChildren();
    const groups = new Map();
    for (const d of state.schema.texts) { if (!groups.has(d.group)) groups.set(d.group, []); groups.get(d.group).push(d); }
    let n = 0;
    for (const [name, list] of groups) {
      const det = document.createElement("details"); det.className = "tg"; det.open = n++ < 2;
      const sum = document.createElement("summary"); sum.textContent = name; det.append(sum);
      const inner = document.createElement("div"); inner.className = "in"; det.append(inner);
      for (const d of list) {
        const id = "tx-" + d.k, f = document.createElement("div"); f.className = "field";
        const top = document.createElement("div"); top.className = "tx-top";
        const lab = document.createElement("label"); lab.htmlFor = id; lab.textContent = d.label;
        const rs = document.createElement("button"); rs.type = "button"; rs.className = "linkbtn"; rs.dataset.reset = d.k; rs.textContent = "Restaurar padrão"; rs.hidden = true;
        top.append(lab, rs);
        const inp = document.createElement(d.rows > 1 ? "textarea" : "input");
        inp.id = id; inp.dataset.bind = "texts." + d.k; inp.maxLength = d.max; inp.autocomplete = "off"; inp.spellcheck = true;
        if (d.rows > 1) inp.rows = d.rows;
        const cnt = document.createElement("span"); cnt.className = "count"; cnt.dataset.count = "texts." + d.k; cnt.dataset.max = String(d.max);
        const er = document.createElement("span"); er.className = "err"; er.dataset.err = "texts." + d.k; er.setAttribute("role", "alert");
        f.append(top, inp, cnt, er); inner.append(f);
      }
      root.append(det);
    }
  }

  // ---- renderização ----
  function setText(id, text, cls) { const el = $(id); el.textContent = text; if (cls !== undefined) el.className = el.className.replace(/\b(on|off|warn)\b/g, "").trim() + (cls ? " " + cls : ""); }
  function render() {
    const c = state.cfg, d = state.draft;
    for (const el of $$("[data-bind]")) {
      const v = getp(d, el.dataset.bind);
      if (el.type === "checkbox") { if (el.checked !== v) el.checked = v; } else if (el.value !== v) el.value = v;
    }
    for (const el of $$("[data-count]")) { const n = getp(d, el.dataset.count).length; el.textContent = `${n} de ${el.dataset.max}`; }
    for (const b of $$("[data-reset]")) { const def = state.schema.texts.find((t) => t.k === b.dataset.reset).def; b.hidden = d.texts[b.dataset.reset] === def; }
    setText("#pv-m-title", d.maintenance.title || "Título"); setText("#pv-m-msg", d.maintenance.message);
    setText("#pv-banner", d.banner.text || "Seu aviso aparece aqui");
    setText("#pv-wa", /^\d{10,15}$/.test(d.contacts.wa.replace(/\D/g, "")) ? `Abre: wa.me/${d.contacts.wa.replace(/\D/g, "")}` : "");
    setText("#pv-ig", d.contacts.instagram ? `Abre: instagram.com/${d.contacts.instagram.replace(/^@/, "")}` : "");
    setText("#pv-yt", d.contacts.youtube ? `Abre: youtube.com/${d.contacts.youtube.startsWith("@") ? d.contacts.youtube : "@" + d.contacts.youtube}` : "");
    // visão geral (sempre reflete o que está salvo no servidor)
    setText("#h-site", c.maintenance.on ? "Em manutenção" : "No ar", c.maintenance.on ? "warn" : "on");
    setText("#h-site-sub", c.maintenance.on ? "Visitantes veem a página de aviso." : "Visitantes veem o site normal.");
    setText("#h-banner", c.banner.on ? "Ativo" : "Desativado", c.banner.on ? "on" : "off");
    setText("#h-banner-sub", c.banner.on ? c.banner.text : "Nenhum aviso aparece no topo.");
    const nt = Object.keys(c.texts).length;
    setText("#h-texts", nt ? `${nt} editado${nt > 1 ? "s" : ""}` : "Originais", nt ? "on" : "off");
    setText("#h-texts-sub", nt ? "Frases trocadas por você." : "Nenhuma frase foi trocada ainda.");
    const na = c.photos.added.length, nh = c.photos.hidden.length;
    setText("#h-photos", `${na} adicionada${na === 1 ? "" : "s"}`, na ? "on" : "off");
    setText("#h-photos-sub", nh ? `${nh} foto(s) do portfólio original oculta(s).` : "Nenhuma foto oculta.");
    const nv = c.videos.items.length;
    setText("#h-videos", `${nv} no YouTube`, nv ? "on" : "off");
    setText("#h-videos-sub", c.videos.hero ? "Vídeo no topo do site: ligado." : "Sem vídeo no topo (o site mostra fotos).");
    setText("#h-last", c.updatedAt ? when(c.updatedAt) : "Nenhuma ainda");
    setText("#h-last-sub", c.updatedBy ? `por ${c.updatedBy}` : "A configuração é a original.");
    renderPhotos(); renderAdded(); renderVideos(); renderHero(); renderSavebar();
  }

  function renderSavebar() {
    const n = changes().length, bar = $("#savebar");
    bar.hidden = n === 0;
    $("#sb-text").textContent = n === 1 ? "1 alteração não salva" : `${n} alterações não salvas`;
    $("#sb-save").disabled = state.saving || state.busy;
  }

  // ---- fotos do portfólio original (ocultar/mostrar) ----
  function renderPhotos() {
    const P = state.photos; if (!P) return;
    const hidden = new Set(state.draft.photos.hidden);
    const box = $("#f-niches");
    if (!box.children.length) {
      const mk = (slug, label) => { const b = document.createElement("button"); b.type = "button"; b.dataset.n = slug; b.textContent = label; return b; };
      box.append(mk("todas", "Todas"), ...P.niches.map(([s, n]) => mk(s, n)));
    }
    for (const b of $$("button", box)) b.setAttribute("aria-pressed", String(b.dataset.n === state.filter));
    const grid = $("#f-grid"); grid.replaceChildren();
    let shown = 0;
    for (const p of P.photos) {
      if (state.filter !== "todas" && p.n !== state.filter) continue;
      if (state.onlyHidden && !hidden.has(p.s)) continue;
      const b = document.createElement("button"); b.type = "button"; b.className = "ph"; b.dataset.s = p.s;
      b.setAttribute("aria-pressed", String(hidden.has(p.s)));
      b.setAttribute("aria-label", `${p.t}. ${hidden.has(p.s) ? "Oculta. Toque para mostrar." : "Visível. Toque para ocultar."}`);
      const img = document.createElement("img"); img.src = `/img/${p.s}-480.webp`; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.width = 160; img.height = 200;
      const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = hidden.has(p.s) ? "Oculta" : "Visível";
      b.append(img, tag); grid.append(b); shown++;
    }
    $("#f-count").textContent = `${shown} foto(s) na lista · ${hidden.size} oculta(s) no total`;
  }

  // ---- fotos adicionadas pela dona ----
  function addedRow(p) {
    const row = document.createElement("div"); row.className = "urow"; row.dataset.id = p.id;
    const img = document.createElement("img"); img.src = `/media/${p.id}-480.jpg`; img.alt = ""; img.width = 96; img.height = 128; img.loading = "lazy"; img.decoding = "async";
    const f = document.createElement("div"); f.className = "f";
    const field = (label, el, key) => { const l = document.createElement("label"); l.append(label); el.dataset.f = key; l.append(el); return l; };
    const t = document.createElement("input"); t.maxLength = 60; t.autocomplete = "off";
    const a = document.createElement("input"); a.maxLength = 160; a.autocomplete = "off";
    const n = document.createElement("select"); for (const [s, name] of state.schema.niches) { const o = document.createElement("option"); o.value = s; o.textContent = name; n.append(o); }
    const btns = document.createElement("div"); btns.className = "rowbtns";
    const del = document.createElement("button"); del.type = "button"; del.className = "btn ghost danger"; del.dataset.del = p.id; del.textContent = "Excluir foto";
    btns.append(del);
    f.append(field("Título (aparece na foto)", t, "t"), field("Descrição para quem não enxerga a imagem", a, "a"), field("Nicho", n, "n"), btns);
    row.append(img, f);
    return row;
  }
  function renderAdded() {
    const list = state.draft.photos.added, box = $("#u-list");
    $("#u-empty").hidden = list.length > 0;
    const key = list.map((x) => x.id).join();
    if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...list.map(addedRow)); }
    for (const row of $$(".urow", box)) {
      const p = list.find((x) => x.id === row.dataset.id); if (!p) continue;
      for (const el of $$("[data-f]", row)) if (document.activeElement !== el && el.value !== p[el.dataset.f]) el.value = p[el.dataset.f];
    }
  }

  // ---- reduz a foto no navegador: 480, 800 e até 1800 px (JPEG), sem ampliar ----
  async function decode(file) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (_) { throw new Error("Não consegui abrir essa imagem. Use JPG, PNG ou WebP."); }
  }
  function scaled(src, w, h) {
    // reduz em etapas (metade por vez) para não serrilhar
    let cur = src, cw = src.width, ch = src.height;
    while (cw / 2 > w) {
      const c = document.createElement("canvas"); c.width = Math.ceil(cw / 2); c.height = Math.ceil(ch / 2);
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, c.width, c.height);
      cur = c; cw = c.width; ch = c.height;
    }
    const out = document.createElement("canvas"); out.width = w; out.height = h;
    const x = out.getContext("2d"); x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(cur, 0, 0, w, h);
    return out;
  }
  const toJpeg = (canvas, maxBytes) => new Promise((res, rej) => {
    const go = (q) => canvas.toBlob((b) => {
      if (!b) return rej(new Error("Não consegui converter a imagem."));
      if (b.size > maxBytes && q > 0.5) return go(q - 0.12);
      b.size > maxBytes ? rej(new Error("A foto ficou pesada demais. Tente uma imagem menor.")) : res(b);
    }, "image/jpeg", q);
    go(0.84);
  });
  async function makeSizes(file) {
    if (file.size > 40 * 1024 * 1024) throw new Error("Arquivo grande demais (máximo 40 MB por foto).");
    const bmp = await decode(file);
    try {
      if (bmp.width < 200 || bmp.height < 200) throw new Error("Imagem pequena demais (mínimo 200 px).");
      const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), fw = Math.round(bmp.width * k), fh = Math.round(bmp.height * k);
      const dims = (w) => { const ww = Math.min(w, fw); return [ww, Math.max(1, Math.round(fh * ww / fw))]; };
      const [w8, h8] = dims(800), [w4, h4] = dims(480);
      return {
        s480: await toJpeg(scaled(bmp, w4, h4), 280 * 1024),
        s800: await toJpeg(scaled(bmp, w8, h8), 650 * 1024),
        full: await toJpeg(scaled(bmp, fw, fh), 2.3 * 1024 * 1024),
      };
    } finally { if (bmp.close) bmp.close(); }
  }
  const titleFrom = (name) => {
    const t = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    return !t || /^(img|dsc|dcim|photo|foto|whatsapp|screenshot|image|\d)/i.test(t) ? "Foto nova" : t;
  };
  async function uploadFiles(files) {
    if (state.busy || !files.length) return;
    const st = $("#u-status"), niche = $("#u-niche").value;
    if (state.cfg.photos.added.length + files.length > MAX_PHOTOS) { st.textContent = `Limite de ${MAX_PHOTOS} fotos adicionadas. Exclua algumas antes de enviar mais.`; return; }
    state.busy = true; renderSavebar();
    let ok = 0; const bad = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i]; st.textContent = `Enviando ${i + 1} de ${files.length}: ${f.name}…`;
      try {
        const s = await makeSizes(f), fd = new FormData();
        fd.set("meta", JSON.stringify({ rev: state.cfg.rev, n: niche, t: titleFrom(f.name), a: "" }));
        fd.set("f480", s.s480, "480.jpg"); fd.set("f800", s.s800, "800.jpg"); fd.set("ffull", s.full, "full.jpg");
        const r = await api("/admin/api/photos", { method: "POST", form: fd });
        state.cfg = r.config; state.audit = null;
        const it = r.config.photos.added.find((x) => x.id === r.id);
        if (it && !state.draft.photos.added.some((x) => x.id === it.id)) state.draft.photos.added.push(clone(it));
        ok++; render();
      } catch (e) {
        if (e.status === 409) { $("#conflict").hidden = false; bad.push("Outra pessoa salvou antes; recarregue a página."); break; }
        bad.push(`${f.name}: ${e.message}`);
      }
    }
    state.busy = false; $("#u-file").value = "";
    st.textContent = (ok ? `${ok} foto(s) adicionada(s) e já no site (até 1 minuto para todos verem). ` : "") + bad.join(" · ");
    if (ok) toast(`${ok} foto(s) adicionada(s). Ajuste título e descrição abaixo e salve.`);
    render();
  }

  // ---- vídeos: YouTube e vídeo do topo ----
  const YT = /^[A-Za-z0-9_-]{11}$/;
  function ytId(text) {
    const v = text.trim(); if (YT.test(v)) return v;
    let u; try { u = new URL(/^https?:\/\//i.test(v) ? v : "https://" + v); } catch (_) { return null; }
    const h = u.hostname.replace(/^(www|m|music)\./, ""); let id = null;
    if (h === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (h === "youtube.com" || h === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v");
      else { const m = /^\/(shorts|embed|live|v)\/([^/?]+)/.exec(u.pathname); if (m) id = m[2]; }
    }
    return id && YT.test(id) ? id : null;
  }
  function videoRow(v, i, n) {
    const row = document.createElement("div"); row.className = "vrow"; row.dataset.id = v.id;
    const img = document.createElement("img"); img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`; img.alt = ""; img.width = 96; img.height = 54; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
    const f = document.createElement("div"); f.className = "f";
    const l = document.createElement("label"); l.append("Título"); const t = document.createElement("input"); t.maxLength = 80; t.autocomplete = "off"; t.dataset.f = "t"; l.append(t);
    const btns = document.createElement("div"); btns.className = "rowbtns";
    const mk = (txt, attr, dis, cls = "btn ghost") => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.dataset[attr] = v.id; b.textContent = txt; b.disabled = dis; return b; };
    btns.append(mk("↑ Subir", "up", i === 0), mk("↓ Descer", "down", i === n - 1), mk("Remover", "vdel", false, "btn ghost danger"));
    const a = document.createElement("a"); a.href = "https://www.youtube.com/watch?v=" + v.id; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "linkbtn"; a.textContent = "Abrir no YouTube";
    f.append(l, btns, a); row.append(img, f); return row;
  }
  function renderVideos() {
    const list = state.draft.videos.items, box = $("#y-list");
    const key = list.map((x) => x.id).join();
    if (box.dataset.key !== key) { box.dataset.key = key; box.replaceChildren(...list.map((v, i) => videoRow(v, i, list.length))); }
    for (const row of $$(".vrow", box)) { const v = list.find((x) => x.id === row.dataset.id), el = $("[data-f]", row); if (v && document.activeElement !== el && el.value !== v.t) el.value = v.t; }
  }
  function renderHero() {
    const h = state.draft.videos.hero, prev = $("#hero-prev");
    $("#hero-none").hidden = !!h; prev.hidden = !h; $("#hero-info").hidden = !h; $("#hero-rm").hidden = !h;
    if (h) {
      if (prev.dataset.n !== h.name) { prev.dataset.n = h.name; prev.src = "/media/" + h.name; }
      const saved = state.cfg.videos.hero && state.cfg.videos.hero.name === h.name;
      $("#hero-info").textContent = `Vídeo atual: ${mb(h.size)}${saved ? "" : " (será removido ao salvar)"}`;
    } else if (prev.dataset.n) { delete prev.dataset.n; prev.removeAttribute("src"); prev.load(); }
    $("#hero-info").hidden = !h;
    if (h && !(state.cfg.videos.hero && state.cfg.videos.hero.name === h.name)) $("#hero-info").hidden = false;
    if (!h && state.cfg.videos.hero) { $("#hero-none").textContent = "O vídeo do topo será removido quando você salvar."; }
    else $("#hero-none").textContent = "Nenhum vídeo no topo: o site mostra as fotos passando.";
  }
  async function uploadHero(file) {
    const st = $("#hero-status");
    if (state.busy || !file) return;
    if (!/\.mp4$/i.test(file.name) || (file.type && !/^video\/mp4$/.test(file.type))) { st.textContent = "O arquivo precisa ser um vídeo MP4."; return; }
    if (file.size > MAX_HERO) { st.textContent = `Esse vídeo tem ${mb(file.size)}. O limite é 20 MB: comprima o vídeo (1080p, 10 a 20 segundos, sem som) e envie de novo.`; return; }
    state.busy = true; renderSavebar(); st.textContent = `Enviando ${mb(file.size)}… não feche esta página.`;
    try {
      const r = await api(`/admin/api/hero?rev=${state.cfg.rev}`, { method: "POST", raw: file, type: "video/mp4" });
      state.cfg = r.config; state.draft.videos.hero = clone(r.config.videos.hero); state.audit = null;
      st.textContent = "Vídeo enviado e já no site (até 1 minuto para todos verem)."; toast("Vídeo do topo enviado.");
    } catch (e) {
      if (e.status === 409) $("#conflict").hidden = false;
      st.textContent = e.message;
    } finally { state.busy = false; $("#hero-file").value = ""; render(); }
  }
  function addVideo() {
    const err = $("#y-err"); err.textContent = "";
    const id = ytId($("#y-url").value);
    if (!id) { err.textContent = "Não reconheci esse link. Cole o endereço do vídeo, como https://www.youtube.com/watch?v=… ou https://youtu.be/…"; return; }
    const list = state.draft.videos.items;
    if (list.some((v) => v.id === id)) { err.textContent = "Esse vídeo já está na lista."; return; }
    if (list.length >= MAX_VIDEOS) { err.textContent = `Use até ${MAX_VIDEOS} vídeos.`; return; }
    list.push({ id, t: $("#y-title").value.trim().slice(0, 80) });
    $("#y-url").value = ""; $("#y-title").value = ""; render();
    toast("Vídeo adicionado à lista. Clique em Salvar alterações.");
  }

  // ---- histórico e avançado ----
  async function loadAudit() {
    if (state.audit) return paintAudit();
    try { state.audit = (await api("/admin/api/audit")).entries; paintAudit(); } catch (e) { toast(e.message, true); }
  }
  function paintAudit() {
    const body = $("#a-rows"); body.replaceChildren();
    $("#a-empty").hidden = state.audit.length > 0;
    for (const a of state.audit) {
      const tr = document.createElement("tr");
      const t = document.createElement("td"); t.textContent = when(a.t);
      const w = document.createElement("td"); w.textContent = a.by; const sm = document.createElement("div"); sm.className = "by"; sm.textContent = ROLE[a.role] || a.role; w.append(sm);
      const c = document.createElement("td"), ul = document.createElement("ul");
      for (const x of a.changes) { const li = document.createElement("li"); li.textContent = x; ul.append(li); }
      c.append(ul); tr.append(t, w, c); body.append(tr);
    }
  }
  async function runDiag() {
    const out = $("#d-out"); out.replaceChildren();
    try {
      const d = await api("/admin/api/diag");
      const rows = [["Login por senha", d.senhaConfigurada ? `ativo (${d.senhaConfigurada} usuário(s))` : "não configurado"], ["Time do Access", d.team], ["AUD (final)", "…" + d.audTail], ["Armazenamento (KV)", d.kv ? "ok" : "com erro"], ["Revisão da configuração", String(d.rev)],
        ["Itens no histórico", String(d.auditEntries)], ["Donas cadastradas", String(d.owners)], ["Desenvolvedores cadastrados", String(d.devs)], ["Hora do servidor", when(d.now)]];
      for (const [k, v] of rows) { const dt = document.createElement("dt"), dd = document.createElement("dd"); dt.textContent = k; dd.textContent = v; out.append(dt, dd); }
    } catch (e) { toast(e.message, true); }
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify(editable(state.cfg), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "anza-config.json"; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function importJson() {
    const err = $("#x-err"); err.textContent = "";
    try {
      const j = JSON.parse($("#x-json").value), cur = editable(state.draft);
      if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("O JSON precisa ser um objeto.");
      // só copia campos que já existem, com o mesmo tipo (ignora o resto, inclusive __proto__); o servidor valida de novo ao salvar.
      // Fotos enviadas e vídeo do topo só valem se o arquivo já existir no servidor.
      for (const k of Object.keys(cur)) if (j[k] && typeof j[k] === "object" && !Array.isArray(j[k]))
        for (const f of Object.keys(cur[k])) if (Object.hasOwn(j[k], f) && typeof j[k][f] === typeof cur[k][f] && Array.isArray(j[k][f]) === Array.isArray(cur[k][f])) cur[k][f] = clone(j[k][f]);
      state.draft = { ...state.draft, ...cur }; render(); toast("Carregado no formulário. Revise e salve.");
    } catch (e) { err.textContent = "JSON inválido: " + e.message; }
  }

  // ---- salvar ----
  const tabFor = (p) => (p.startsWith("maintenance") ? "manutencao" : p.startsWith("banner") ? "aviso" : p.startsWith("contacts") ? "contatos" : p.startsWith("texts") ? "textos" : p.startsWith("photos") ? "fotos" : p.startsWith("videos") ? "videos" : null);
  function showFieldErrors(fields) {
    for (const el of $$("[data-err]")) el.textContent = "";
    for (const el of $$("[data-bind]")) el.removeAttribute("aria-invalid");
    let first = null;
    for (const [p, m] of Object.entries(fields || {})) {
      let q = p, e = null;
      while (q && !(e = $(`[data-err="${CSS.escape(q)}"]`))) q = q.includes(".") ? q.slice(0, q.lastIndexOf(".")) : "";
      if (e) { e.textContent = (e.textContent ? e.textContent + " " : "") + m; first = first || e; }
      const i = $(`[data-bind="${CSS.escape(p)}"]`); if (i) i.setAttribute("aria-invalid", "true");
    }
    const k = Object.keys(fields || {})[0];
    if (k) { const t = tabFor(k); if (t) show(t); }
    if (first) { const d = first.closest("details"); if (d) d.open = true; first.scrollIntoView({ block: "center" }); }
  }
  async function save() {
    if (state.saving || state.busy || !changes().length) return;
    state.saving = true; renderSavebar(); showFieldErrors({});
    try {
      const r = await api("/admin/api/config", { method: "PUT", body: { ...clone(editable(state.draft)), rev: state.cfg.rev } });
      state.cfg = r.config; state.draft = makeDraft(r.config); state.audit = null;
      toast(r.changes.length ? "Alterações salvas. Valem para os visitantes em até 1 minuto." : "Nada mudou.");
    } catch (e) {
      if (e.status === 409) $("#conflict").hidden = false;
      else if (e.fields) { showFieldErrors(e.fields); toast("Corrija os campos indicados.", true); }
      else toast(e.message, true);
    } finally { state.saving = false; render(); }
  }

  // ---- eventos ----
  const itemOf = (el, key) => { const row = el.closest("[data-id]"); return row ? state.draft[key === "v" ? "videos" : "photos"][key === "v" ? "items" : "added"].find((x) => x.id === row.dataset.id) : null; };
  function wire() {
    $("#tabs").addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) show(b.dataset.tab); });
    $("#tabs").addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const tabs = $$("[role=tab]").filter((b) => !b.hidden), i = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true");
      const n = tabs[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length]; n.focus(); show(n.dataset.tab); e.preventDefault();
    });
    for (const b of $$("[data-go]")) b.addEventListener("click", () => show(b.dataset.go));
    for (const el of $$("[data-bind]")) el.addEventListener("input", () => { setp(state.draft, el.dataset.bind, el.type === "checkbox" ? el.checked : el.value); render(); });
    $("#tx-groups").addEventListener("click", (e) => {
      const b = e.target.closest("[data-reset]"); if (!b) return;
      state.draft.texts[b.dataset.reset] = state.schema.texts.find((t) => t.k === b.dataset.reset).def; render();
    });
    $("#f-niches").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { state.filter = b.dataset.n; renderPhotos(); } });
    $("#f-hidden").addEventListener("change", (e) => { state.onlyHidden = e.target.checked; renderPhotos(); });
    $("#f-grid").addEventListener("click", (e) => {
      const b = e.target.closest(".ph"); if (!b) return;
      const h = state.draft.photos.hidden, i = h.indexOf(b.dataset.s);
      if (i >= 0) h.splice(i, 1); else h.push(b.dataset.s);
      render();
    });
    // fotos adicionadas: editar, trocar de nicho, excluir (confirma com um segundo clique)
    $("#u-file").addEventListener("change", (e) => uploadFiles([...e.target.files]));
    const onEdit = (e) => { const el = e.target.closest("[data-f]"); if (!el) return; const it = itemOf(el, "p"); if (it) { it[el.dataset.f] = el.value; renderSavebar(); } };
    $("#u-list").addEventListener("input", onEdit); $("#u-list").addEventListener("change", onEdit);
    $("#u-list").addEventListener("click", (e) => {
      const b = e.target.closest("[data-del]"); if (!b) return;
      if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Clique de novo para excluir"; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "Excluir foto"; } }, 4000); return; }
      const a = state.draft.photos.added, i = a.findIndex((x) => x.id === b.dataset.del);
      if (i >= 0) { a.splice(i, 1); const h = state.draft.photos.hidden, j = h.indexOf(b.dataset.del); if (j >= 0) h.splice(j, 1); render(); toast("Foto tirada da lista. Clique em Salvar alterações para excluí-la de vez."); }
    });
    // vídeos
    $("#hero-file").addEventListener("change", (e) => uploadHero(e.target.files[0]));
    $("#hero-rm").addEventListener("click", () => { state.draft.videos.hero = null; render(); toast("Vídeo do topo tirado. Clique em Salvar alterações."); });
    $("#y-add").addEventListener("click", addVideo);
    $("#y-url").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addVideo(); } });
    $("#y-list").addEventListener("input", (e) => { const el = e.target.closest("[data-f]"); const it = el && itemOf(el, "v"); if (it) { it.t = el.value; renderSavebar(); } });
    $("#y-list").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const l = state.draft.videos.items, id = b.dataset.up || b.dataset.down || b.dataset.vdel, i = l.findIndex((x) => x.id === id); if (i < 0) return;
      if (b.dataset.vdel) l.splice(i, 1); else { const j = i + (b.dataset.up ? -1 : 1); if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; }
      render();
    });
    $("#sb-save").addEventListener("click", save);
    $("#sb-discard").addEventListener("click", () => { state.draft = makeDraft(state.cfg); showFieldErrors({}); render(); toast("Alterações descartadas."); });
    $("#reload").addEventListener("click", () => location.reload());
    $("#d-run").addEventListener("click", runDiag);
    $("#x-export").addEventListener("click", exportJson);
    $("#x-import").addEventListener("click", importJson);
    addEventListener("beforeunload", (e) => { if (state.busy || changes().length) { e.preventDefault(); e.returnValue = ""; } });
    addEventListener("hashchange", () => show(location.hash.slice(1)));
  }

  function showLogin() {
    $("#boot").hidden = true; $("#login").hidden = false; $("#l-user").focus();
    $("#login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#l-err"), go = $("#l-go"); err.textContent = ""; go.disabled = true;
      try {
        await api("/admin/api/login", { method: "POST", body: { usuario: $("#l-user").value, senha: $("#l-pass").value } });
        $("#l-pass").value = ""; $("#login").hidden = true; $("#boot").hidden = false; $("#boot").textContent = "Carregando o painel…";
        await boot();
      } catch (x) { err.textContent = x.message; $("#l-pass").value = ""; $("#l-pass").focus(); }
      finally { go.disabled = false; }
    }, { once: false });
  }

  async function boot() {
    try {
      const [c, p] = await Promise.all([api("/admin/api/config"), fetch("/admin/photos.json", { credentials: "same-origin" }).then((r) => r.json())]);
      state.schema = c.schema; state.cfg = c.config; state.draft = makeDraft(c.config); state.me = c.me; state.photos = p;
    } catch (e) {
      if (e.status === 401) { showLogin(); return; }
      $("#boot").textContent = e.status === 403 ? "Seu e-mail não tem permissão para usar o painel." : e.message || "Não foi possível carregar o painel.";
      return;
    }
    $("#who-email").textContent = state.me.email; $("#who-role").textContent = ROLE[state.me.role] || state.me.role;
    $("#t-avancado").hidden = state.me.role !== "dev";
    const sel = $("#u-niche"); for (const [s, n] of state.schema.niches) { const o = document.createElement("option"); o.value = s; o.textContent = n; sel.append(o); }
    buildTexts();
    $("#boot").hidden = true; $("#app").hidden = false; $("#who").hidden = false;
    $("#logout").addEventListener("click", async () => { try { await api("/admin/api/logout", { method: "POST", body: {} }); } catch (_) {} location.reload(); });
    wire(); render(); show(location.hash.slice(1) || "home");
  }
  boot();
})();
