{
const $ = id => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle("hide", !on);
const slug = window.CAMINHO_GALERIA || new URLSearchParams(location.search).get("g") || "";
const chaveCod = "seleta-cod-" + slug;
let cod = "", g = null, marc = new Set(), curt = new Set(), recado = "", soCurt = false, coms = {}, so = false, soDest = false, atual = -1, timer = null, enviando = false;

const lerCod = () => { try { return sessionStorage.getItem(chaveCod) || ""; } catch { return ""; } };
const gravarCod = v => { try { sessionStorage.setItem(chaveCod, v); } catch {} };
const fone = w => { const d = String(w || "").replace(/\D/g, ""); return d ? (d.length <= 11 ? "55" + d : d) : ""; };
const marcaEstudio = e => e?.logo ? `<img src="${esc(e.logo)}" alt="${esc(e.nome || "")}">` : `<span>${esc(e?.nome || "")}</span>`;

async function abrir(codigo) {
  const { data, error } = await sb.rpc("abrir_galeria", { p_slug: slug, p_codigo: codigo });
  if (error) { show("vCodigo", true); $("cErro").textContent = codigo ? "Código incorreto. Confira a mensagem do fotógrafo." : ""; return; }
  cod = codigo; gravarCod(codigo); g = data; marc = new Set(g.marcadas || []); coms = g.comentarios || {};
  try { const r = await sb.rpc("minhas_curtidas", { p_slug: slug, p_codigo: codigo }); if (!r.error && r.data) { curt = new Set(r.data.curtidas || []); recado = r.data.comentario || ""; } } catch {}
  show("vCodigo", false);
  const nivel = g.nivel ?? 3;
  if (nivel === 0) { document.body.innerHTML = '<main style="min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px;font-family:Montserrat,sans-serif"><div><h1 style="font-weight:400;font-size:26px;margin-bottom:10px">Galeria temporariamente indisponível</h1><p style="opacity:.7">Fale com o fotógrafo para mais informações.</p></div></main>'; return; }
  if (nivel < 2) { g.design = { protecao: false }; g.fotos.forEach(f => { f.destaque = false; }); }
  if (nivel >= 3) document.querySelectorAll(".rodape").forEach(el => el.remove());
  aplicarDesign(g.design || {});
  if (g.entrega_liberada && (g.entrega_fotos || []).length) return abrirEntrega();
  if (!g.fotos.length && !g.entrega) {
    document.title = g.titulo; $("hTopo").innerHTML = marcaEstudio(g.estudio); $("hTitulo").textContent = g.titulo;
    $("hSub").textContent = "Suas fotos estão sendo finalizadas. Assim que estiverem prontas, elas aparecem aqui para baixar.";
    $("hBtn").classList.add("hide"); show("selecao", false); $("recado").textContent = g.mensagem || ""; show("recado", !!g.mensagem);
    show("vGal", true); return;
  }
  document.title = g.titulo + (g.estudio?.nome ? " · " + g.estudio.nome : "");
  const capa = g.capa || g.fotos[0]?.caminho; capaAtual = capa;
  if (capa) $("hero").style.backgroundImage = `url('${urlFoto(capa)}')`;
  $("hTopo").innerHTML = marcaEstudio(g.estudio);
  $("hTitulo").textContent = g.titulo;
  const aberta = g.status === "aberta";
  $("hSub").textContent = aberta
    ? [`${g.fotos.length} fotos`, g.prazo && "escolha até " + new Date(g.prazo + "T12:00").toLocaleDateString("pt-BR")].filter(Boolean).join(" · ")
    : g.entrega ? "Suas fotos finais estão prontas" : "Sua seleção já foi enviada";
  if (aberta && g.prazo) {
    const h = new Date(); h.setHours(12, 0, 0, 0);
    const d = Math.round((new Date(g.prazo + "T12:00") - h) / 864e5);
    const t = d < 0 ? "O prazo para escolher terminou. Fale com o fotógrafo." : d === 0 ? "Último dia para escolher" : d === 1 ? "Falta 1 dia para escolher" : `Faltam ${d} dias para escolher`;
    $("hSub").insertAdjacentHTML("beforeend", `<br><span class="prazoTag${d <= 2 ? " urg" : ""}">${t}</span>`);
  }
  const temDest = g.fotos.some(f => f.destaque);
  $("fDest").classList.toggle("hide", !temDest);
  $("recado").textContent = g.mensagem || "";
  show("recado", !!g.mensagem);
  if (g.entrega) {
    $("blocoEntrega").innerHTML = `<div class="entrega"><h2>Suas fotos finais estão prontas</h2><p class="mute" style="margin:10px 0 20px">Baixe e guarde num lugar seguro.</p><a class="btn fill" href="${esc(g.entrega)}" target="_blank" rel="noopener">Baixar minhas fotos</a></div>`;
    $("hBtn").textContent = "Baixar minhas fotos"; $("hBtn").href = g.entrega; $("hBtn").target = "_blank"; $("hBtn").rel = "noopener";
  } else if (!aberta) { $("hBtn").classList.add("hide"); }
  show("selecao", aberta);
  const w = fone(g.estudio?.whatsapp), ig = String(g.estudio?.instagram || "").replace(/^@/, "");
  $("contato").innerHTML = (w ? `<a class="btn ghost" href="https://wa.me/${w}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : "") + (ig ? `<a class="btn ghost" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>` : "");
  show("vGal", true);
  if (aberta) pintar();
}
$("fCodigo").onsubmit = e => { e.preventDefault(); $("cErro").textContent = ""; abrir($("cod").value.trim()); };

const mostra = () => g.mostrar_pacote !== false && g.incluidas > 0;
const extrasOk = () => g.permitir_extras !== false;
function medidor() {
  const n = marc.size, inc = g.incluidas, ex = extrasOk() ? Math.max(0, n - inc) : 0;
  $("mBar").parentElement.classList.toggle("hide", !mostra());
  $("mTxt").textContent = !mostra() ? `${n} ${n === 1 ? "foto selecionada" : "fotos selecionadas"}`
    : ex ? `${n} fotos · ${ex} extra${ex > 1 ? "s" : ""} (${brl(ex * g.preco_extra)})` : `${n} de ${inc} fotos do pacote`;
  $("mBar").style.width = (inc ? Math.min(100, n / inc * 100) : (n ? 100 : 0)) + "%";
  $("mBar").classList.toggle("ex", ex > 0);
  $("enviar").disabled = n === 0;
}
function pintar() {
  const lista = g.fotos.map((f, i) => ({ f, i })).filter(o => (!so || marc.has(o.f.id)) && (!soDest || o.f.destaque) && (!soCurt || curt.has(o.f.id)));
  $("grade").innerHTML = lista.length ? lista.map(({ f, i }) => `
    <div class="tile${marc.has(f.id) ? " on" : ""}" data-i="${i}">
      <img src="${esc(urlFoto(f.caminho))}" alt="Foto ${i + 1}" loading="lazy" data-ver="${i}">
      <button class="marca" data-marcar="${i}" aria-pressed="${marc.has(f.id)}" aria-label="Selecionar foto ${i + 1}"></button>
      <button class="curtir" data-curtir="${i}" aria-pressed="${curt.has(f.id)}" aria-label="Curtir foto ${i + 1}" title="Curtir">${curt.has(f.id) ? "♥" : "♡"}</button>
      ${f.destaque ? `<span class="fav" title="O fotógrafo amou esta">♥ Favorita</span>` : ""}
      ${coms[f.id] ? `<span class="com" title="${esc(coms[f.id])}">✎</span>` : ""}
      <span class="nome">${esc(semExtensao(f.nome))}</span>
    </div>`).join("") : `<div class="vazio" style="grid-column:1/-1">${so ? "Nenhuma foto marcada ainda." : soDest ? "Nenhuma favorita." : soCurt ? "Você ainda não curtiu nenhuma foto. Toque no ♡ das que mais gostou." : "O fotógrafo ainda não subiu as fotos."}</div>`;
  medidor();
}
function alternar(i) {
  const id = g.fotos[i].id;
  if (!marc.has(id) && !extrasOk() && g.incluidas > 0 && marc.size >= g.incluidas) {
    $("salvo").textContent = `Seu pacote inclui ${g.incluidas} fotos. Desmarque uma para trocar.`;
    return;
  }
  marc.has(id) ? marc.delete(id) : marc.add(id);
  const t = document.querySelector(`.tile[data-i="${i}"]`);
  if (so) pintar();
  else if (t) { t.classList.toggle("on", marc.has(id)); t.querySelector(".marca").setAttribute("aria-pressed", marc.has(id)); medidor(); }
  if (atual === i) pintarCaixaBotoes();
  $("salvo").textContent = "Salvando…";
  clearTimeout(timer); timer = setTimeout(salvar, 700);
}
async function salvar(enviar = false) {
  clearTimeout(timer);
  const r = await sb.rpc("salvar_selecao", { p_slug: slug, p_codigo: cod, p_fotos: [...marc], p_enviar: enviar });
  $("salvo").textContent = r.error ? "Não salvou, tente de novo" : "Salvo";
  return r;
}
async function curtir(i) {
  const id = g.fotos[i].id, on = !curt.has(id);
  on ? curt.add(id) : curt.delete(id);
  const t = document.querySelector(`.tile[data-i="${i}"] .curtir`);
  if (soCurt) pintar(); else if (t) { t.textContent = on ? "♥" : "♡"; t.setAttribute("aria-pressed", on); }
  if (atual === i) pintarCaixaBotoes();
  const { error } = await sb.rpc("curtir_foto", { p_slug: slug, p_codigo: cod, p_foto: id, p_on: on });
  $("salvo").textContent = error ? "Não salvou, tente de novo" : on ? "Curtida salva" : "Salvo";
}
$("grade").onclick = e => {
  const m = e.target.closest("[data-marcar]"); if (m) return alternar(+m.dataset.marcar);
  const ct = e.target.closest("[data-curtir]"); if (ct) return curtir(+ct.dataset.curtir);
  const v = e.target.closest("[data-ver]"); if (v) caixa(+v.dataset.ver);
};
const filtro = m => { so = m === "marc"; soDest = m === "dest"; soCurt = m === "curt"; $("fTodas").setAttribute("aria-pressed", m === "todas"); $("fMarc").setAttribute("aria-pressed", so); $("fCurt").setAttribute("aria-pressed", soCurt); $("fDest").setAttribute("aria-pressed", soDest); pintar(); };
$("fTodas").onclick = () => filtro("todas"); $("fMarc").onclick = () => filtro("marc"); $("fCurt").onclick = () => filtro("curt"); $("fDest").onclick = () => filtro("dest");

/* foto ampliada + comentário */
function caixa(i) {
  atual = i; const f = g.fotos[i];
  $("cImg").src = urlFoto(f.caminho); $("cImg").alt = "Foto " + (i + 1);
  $("cNome").textContent = `${i + 1} de ${g.fotos.length} · ${semExtensao(f.nome)}`;
  pintarCaixaBotoes();
  $("cTexto").value = coms[f.id] || ""; $("cSalvarCom").textContent = "Salvar";
  show("caixa", true);
}
function pintarCaixaBotoes() {
  const f = g.fotos[atual]; if (!f) return;
  const sel = marc.has(f.id);
  $("cMarcar").textContent = sel ? "Selecionada" : "Selecionar";
  $("cMarcar").classList.toggle("fill", !sel); $("cMarcar").classList.toggle("ghost", sel);
  const ct = curt.has(f.id); $("cCurtir").textContent = ct ? "♥ Curtida" : "♡ Curtir"; $("cCurtir").setAttribute("aria-pressed", ct);
  $("cCapa").textContent = capaAtual === f.caminho ? "É a capa" : "Usar como capa";
  $("cCapa").disabled = capaAtual === f.caminho;
}
let capaAtual = null;
const fechar = () => { atual = -1; show("caixa", false); pintar(); };
$("cFechar").onclick = fechar;
$("cMarcar").onclick = () => alternar(atual);
$("cCurtir").onclick = () => curtir(atual);
$("cAnt").onclick = () => caixa((atual - 1 + g.fotos.length) % g.fotos.length);
$("cProx").onclick = () => caixa((atual + 1) % g.fotos.length);
$("cCapa").onclick = async () => {
  const f = g.fotos[atual];
  const { error } = await sb.rpc("definir_capa", { p_slug: slug, p_codigo: cod, p_foto: f.id });
  if (error) { $("cCapa").textContent = "Não deu certo"; return; }
  capaAtual = f.caminho; $("hero").style.backgroundImage = `url('${urlFoto(f.caminho)}')`;
  pintarCaixaBotoes();
};
$("cSalvarCom").onclick = async () => {
  const f = g.fotos[atual], txt = $("cTexto").value.trim();
  const { error } = await sb.rpc("comentar_foto", { p_slug: slug, p_codigo: cod, p_foto: f.id, p_texto: txt });
  if (error) { $("cSalvarCom").textContent = "Erro"; return; }
  if (txt) coms[f.id] = txt; else delete coms[f.id];
  $("cSalvarCom").textContent = "Salvo";
};
document.addEventListener("keydown", e => {
  if (atual < 0 || e.target.tagName === "TEXTAREA") return;
  if (e.key === "Escape") fechar(); if (e.key === "ArrowLeft") $("cAnt").click(); if (e.key === "ArrowRight") $("cProx").click();
});
let x0 = null;
$("caixa").addEventListener("touchstart", e => { if (e.target.tagName !== "TEXTAREA") x0 = e.touches[0].clientX; }, { passive: true });
$("caixa").addEventListener("touchend", e => { if (x0 == null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) (d > 0 ? $("cAnt") : $("cProx")).click(); x0 = null; });

/* envio */
$("enviar").onclick = () => {
  const n = marc.size, ex = extrasOk() ? Math.max(0, n - g.incluidas) : 0, nc = Object.keys(coms).length;
  $("mResumo").innerHTML = `<div class="linha"><span>Fotos selecionadas</span><b>${n}</b></div>`
    + (mostra() ? `<div class="linha"><span>Incluídas no pacote</span><b>${Math.min(n, g.incluidas)}</b></div>` : "")
    + (mostra() && ex ? `<div class="linha"><span>Fotos extras</span><b>${ex}</b></div><div class="linha"><span>Valor das extras</span><b>${brl(ex * g.preco_extra)}</b></div>` : "")
    + (curt.size ? `<div class="linha"><span>Fotos curtidas</span><b>${curt.size}</b></div>` : "")
    + (nc ? `<div class="linha"><span>Comentários</span><b>${nc}</b></div>` : "");
  $("mRecado").value = recado;
  show("modal", true); $("mConfirmar").focus();
};
$("mVoltar").onclick = () => show("modal", false);
$("mConfirmar").onclick = async () => {
  if (enviando) return; enviando = true; $("mConfirmar").disabled = true;
  const txt = $("mRecado").value.trim();
  if (txt !== recado) { const r = await sb.rpc("comentar_selecao", { p_slug: slug, p_codigo: cod, p_texto: txt }); if (!r.error) recado = txt; }
  const { error } = await salvar(true);
  enviando = false; $("mConfirmar").disabled = false;
  if (error) { $("mResumo").insertAdjacentHTML("beforeend", `<p class="small" style="color:#ff9b9b;margin-top:10px">Não deu certo: ${esc(error.message)}</p>`); return; }
  show("modal", false);
  g.status = "enviada";
  show("selecao", false);
  $("hSub").textContent = `Seleção enviada: ${marc.size} fotos. ${g.estudio?.nome || "O fotógrafo"} já recebeu a sua lista.`;
  $("hBtn").classList.add("hide");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

if (!slug) { show("vCodigo", true); $("cErro").textContent = "Link incompleto. Abra o link exatamente como o fotógrafo enviou."; $("fCodigo").classList.add("hide"); }
else { const c = lerCod(); c ? abrir(c) : show("vCodigo", true); }

/* ============ entrega das fotos finais ============ */
const urlE = c => urlArquivo("entregas", c);
const mbE = b => (b / 1048576).toFixed(b > 104857600 ? 0 : 1).replace(".", ",") + " MB";
const svgBaixar = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
let selE = new Set(), modoSel = false, baixando = false;
function abrirEntrega() {
  const fs = g.entrega_fotos, total = fs.reduce((s, f) => s + +f.bytes, 0);
  document.title = g.entrega_titulo + (g.estudio?.nome ? " · " + g.estudio.nome : "");
  $("eHero").style.setProperty("--foto", `url('${urlE(g.entrega_capa || fs[0].caminho)}')`);
  $("eTopo").innerHTML = marcaEstudio(g.estudio);
  $("eTitulo").textContent = g.entrega_titulo;
  $("eInfo").textContent = `${fs.length} ${fs.length === 1 ? "foto" : "fotos"} · ${mbE(total)}`;
  const w = fone(g.estudio?.whatsapp), ig = String(g.estudio?.instagram || "").replace(/^@/, "");
  $("eContato").innerHTML = (g.entrega ? `<a class="btn ghost" href="${esc(g.entrega)}" target="_blank" rel="noopener">Abrir pasta externa</a>` : "") + (w ? `<a class="btn ghost" href="https://wa.me/${w}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : "") + (ig ? `<a class="btn ghost" href="https://instagram.com/${encodeURIComponent(ig)}" target="_blank" rel="noopener">@${esc(ig)}</a>` : "");
  pintarE();
  show("vEntrega", true);
}
function pintarE() {
  $("eGrade").classList.toggle("modoSel", modoSel);
  $("eGrade").innerHTML = g.entrega_fotos.map((f, i) => `
    <div class="tile${selE.has(i) ? " on" : ""}" data-i="${i}">
      <img src="${esc(urlE(f.caminho))}" alt="${esc(f.nome)}" loading="lazy">
      <span class="chk"></span>
      <button class="baixar" data-b="${i}" aria-label="Baixar ${esc(f.nome)}">${svgBaixar}</button>
      <span class="nome">${esc(f.nome)}</span>
    </div>`).join("");
  $("selTxt").textContent = `${selE.size} ${selE.size === 1 ? "selecionada" : "selecionadas"}`;
  $("selBaixar").disabled = !selE.size || baixando;
  $("selTodas").textContent = selE.size === g.entrega_fotos.length ? "Limpar seleção" : "Selecionar todas";
  show("barraSel", modoSel);
  $("eSel").textContent = modoSel ? "Cancelar seleção" : "Selecionar fotos";
}
async function baixarArquivo(blob, nome) {
  const u = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
async function baixarUma(i) {
  const f = g.entrega_fotos[i];
  $("eProg").textContent = "Baixando " + f.nome + "…";
  try { const r = await fetch(urlE(f.caminho)); await baixarArquivo(await r.blob(), f.nome); $("eProg").textContent = ""; }
  catch { window.open(urlE(f.caminho), "_blank"); $("eProg").textContent = ""; }
}
async function baixarVarias(idx) {
  if (baixando) return;
  if (idx.length === 1) return baixarUma(idx[0]);
  baixando = true; pintarE();
  try {
    const zip = new JSZip(), usados = {};
    let n = 0;
    for (const i of idx) {
      const f = g.entrega_fotos[i];
      $("eProg").textContent = `Preparando ${++n} de ${idx.length}…`;
      const r = await fetch(urlE(f.caminho));
      let nome = f.nome; if (usados[nome]) nome = nome.replace(/(\.[^.]+)?$/, `-${++usados[f.nome]}$1`); else usados[nome] = 1;
      zip.file(nome, await r.blob());
    }
    $("eProg").textContent = "Compactando…";
    const blob = await zip.generateAsync({ type: "blob" }, m => { $("eProg").textContent = `Compactando ${Math.round(m.percent)}%…`; });
    await baixarArquivo(blob, (g.entrega_titulo || "fotos").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") + ".zip");
    $("eProg").textContent = "Download iniciado ✔";
  } catch (e) { $("eProg").textContent = "Não deu certo: " + e.message; }
  baixando = false; pintarE();
}
$("eTudo").onclick = () => baixarVarias(g.entrega_fotos.map((_, i) => i));
$("eSel").onclick = () => { modoSel = !modoSel; if (!modoSel) selE.clear(); pintarE(); };
$("selTodas").onclick = () => { if (selE.size === g.entrega_fotos.length) selE.clear(); else g.entrega_fotos.forEach((_, i) => selE.add(i)); pintarE(); };
$("selBaixar").onclick = () => baixarVarias([...selE].sort((a, b) => a - b));
$("eGrade").onclick = e => {
  const b = e.target.closest("[data-b]"); if (b && !modoSel) return baixarUma(+b.dataset.b);
  const t = e.target.closest(".tile"); if (!t) return;
  const i = +t.dataset.i;
  if (modoSel) { selE.has(i) ? selE.delete(i) : selE.add(i); pintarE(); }
  else window.open(urlE(g.entrega_fotos[i].caminho), "_blank", "noopener");
};
}

/* ============ design + proteção ============ */
function aplicarDesign(d) {
  const b = document.body;
  b.classList.add("t-" + (d.tema || "escuro"), "f-" + (d.fonte || "moderna"), "c-" + (d.capa || "cheia"), "g-" + (d.grade || "grade"));
  if (d.protecao !== false) protegerFotos();
}
let protegido = false;
function protegerFotos() {
  if (protegido) return; protegido = true;
  const b = document.body; b.classList.add("protegido");
  const ehFoto = el => el && (el.tagName === "IMG" || el.closest?.(".tile,.hero,.caixa,.heroE"));
  document.addEventListener("contextmenu", e => { if (ehFoto(e.target) && !document.getElementById("vEntrega").offsetParent) e.preventDefault(); });
  document.addEventListener("dragstart", e => { if (e.target.tagName === "IMG" && !document.getElementById("vEntrega").offsetParent) e.preventDefault(); });
  const borrar = on => { if (!document.getElementById("vEntrega").offsetParent) b.classList.toggle("borrado", on); };
  window.addEventListener("blur", () => borrar(true));
  window.addEventListener("focus", () => borrar(false));
  document.addEventListener("visibilitychange", () => borrar(document.hidden));
  document.addEventListener("keyup", e => { if (e.key === "PrintScreen") { borrar(true); try { navigator.clipboard.writeText(""); } catch {} setTimeout(() => borrar(false), 1500); } });
  document.addEventListener("keydown", e => { if ((e.metaKey && e.shiftKey && /[345s]/i.test(e.key)) || ((e.ctrlKey || e.metaKey) && /^[sp]$/i.test(e.key))) { borrar(true); setTimeout(() => borrar(false), 1500); if (/^[sp]$/i.test(e.key)) e.preventDefault(); } });
}
