// Conexão com o Supabase (chave publicável: pode ficar no site, a segurança está nas regras do banco)
window.SELETA = {
  url: "https://eadobdofitwmeyayttrd.supabase.co",
  chave: "sb_publishable_1DAo7M7rj2OcnRx6UPggAQ_buX_0fuA",
  limiteBytes: 1024 * 1024 * 1024, // 1 GB do plano grátis
  ladoMaximo: 1600,               // prévias com no máximo 1600 px
  qualidade: 0.82,
  // Links de assinatura (Mercado Pago ou outro). Deixe "" enquanto não estiver configurado.
  pagamento: {
    essencial: { mensal: "https://invoice.infinitepay.io/plans/brunnopasseri/i0SoWK9m5p", anual: "https://invoice.infinitepay.io/plans/brunnopasseri/EZ5qbBr2Ag" },
    profissional: { mensal: "https://invoice.infinitepay.io/plans/brunnopasseri/cDSZLZaCDh", anual: "https://invoice.infinitepay.io/plans/brunnopasseri/cmLBSuM9ft" },
    estudio: { mensal: "https://invoice.infinitepay.io/plans/brunnopasseri/kmtkPTSOrv", anual: "https://invoice.infinitepay.io/plans/brunnopasseri/2EuLsGU3bK" }
  }
};
window.sb = window.supabase.createClient(SELETA.url, SELETA.chave);
window.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
window.brl = v => "R$ " + Number(v || 0).toFixed(2).replace(".", ",");
window.semExtensao = n => String(n).replace(/\.[^.]+$/, "");
// Armazenamento: arquivos novos vão para o Cloudflare R2 (caminho começa com "r2/"); os antigos continuam no Supabase
SELETA.r2 = "https://seleta-fotos.brunnopasseri.workers.dev";
SELETA.limitesGB = { teste: 1, essencial: 20, profissional: 80, estudio: 250 };
window.ehR2 = c => String(c || "").startsWith("r2/");
window.urlArquivo = (bucket, c) => ehR2(c) ? SELETA.r2 + "/" + c.slice(3).split("/").map(encodeURIComponent).join("/") : sb.storage.from(bucket).getPublicUrl(c).data.publicUrl;
window.urlFoto = c => urlArquivo("fotos", c);
window.caminhoDeUrl = (url, bucket = "fotos") => {
  url = String(url || "");
  if (SELETA.r2 && url.startsWith(SELETA.r2 + "/")) return "r2/" + decodeURIComponent(url.slice(SELETA.r2.length + 1));
  const m = url.split("/" + bucket + "/")[1]; return m ? decodeURIComponent(m) : null;
};
async function tokenR2() { const { data } = await sb.auth.getSession(); return data.session?.access_token || ""; }
window.enviarArquivo = async (bucket, caminho, blob, tipo) => {
  tipo = tipo || blob.type || "application/octet-stream";
  if (SELETA.r2) {
    const r = await fetch(SELETA.r2 + "/" + caminho.split("/").map(encodeURIComponent).join("/"), { method: "PUT", headers: { Authorization: "Bearer " + await tokenR2(), "Content-Type": tipo }, body: blob });
    if (!r.ok) throw new Error("Falha no envio do arquivo (" + r.status + ")");
    const cam = "r2/" + caminho;
    await sb.from("arquivos_r2").insert({ caminho: cam, bytes: blob.size });
    return cam;
  }
  const up = await sb.storage.from(bucket).upload(caminho, blob, { contentType: tipo, cacheControl: "31536000" });
  if (up.error) throw up.error;
  return caminho;
};
window.removerArquivos = async (bucket, caminhos) => {
  caminhos = (caminhos || []).filter(Boolean);
  const r2 = caminhos.filter(ehR2), sup = caminhos.filter(c => !ehR2(c));
  for (let i = 0; i < sup.length; i += 100) await sb.storage.from(bucket).remove(sup.slice(i, i + 100));
  for (let i = 0; i < r2.length; i += 500) {
    const parte = r2.slice(i, i + 500);
    const r = await fetch(SELETA.r2 + "/apagar", { method: "POST", headers: { Authorization: "Bearer " + await tokenR2(), "Content-Type": "application/json" }, body: JSON.stringify({ chaves: parte.map(c => c.slice(3)) }) });
    if (!r.ok) throw new Error("Falha ao apagar arquivos (" + r.status + ")");
    await sb.from("arquivos_r2").delete().in("caminho", parte);
  }
};
