// Vinde Entregas — app de rotas e endereços de entrega (Arraial, Trancoso e região)
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const CFG = window.VINDE_CONFIG;
const sb = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);

// ---------------------------------------------------------------- utilidades
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => new Date().toLocaleDateString("sv");
const fmtDia = d => new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
const fmtHora = t => t ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
const fmtDataHora = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
const soNumeros = t => String(t || "").replace(/\D/g, "");
const ehErroDeRede = e => !navigator.onLine || /fetch|network|load failed|timeout/i.test(String(e?.message || e));
const lerCache = (k, padrao) => { try { return JSON.parse(localStorage.getItem("vinde_" + k)) ?? padrao; } catch { return padrao; } };
const gravarCache = (k, v) => { try { localStorage.setItem("vinde_" + k, JSON.stringify(v)); } catch { } };

let avisoTimer;
function aviso(msg, ms = 2800) {
  const el = $("#aviso"); el.textContent = msg; el.hidden = false;
  clearTimeout(avisoTimer); avisoTimer = setTimeout(() => el.hidden = true, ms);
}

function distanciaM(a, b) {
  const R = 6371000, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Ícones
const I = {
  rota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/></svg>',
  mapa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
  casa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11 12 4l9 7M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>',
  lista: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
  equipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  nav: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3 3 10.5l7.2 2.3L12.5 20z"/></svg>',
  gps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>'
};

// ---------------------------------------------------------------- estado
const S = {
  perfil: null,
  perfis: lerCache("perfis", []),
  locais: lerCache("locais", []),
  aba: "hoje",
  dia: hoje(),
  diaRotas: hoje(),
  filtroRegiao: "",
  busca: "",
  filtroCasas: "todos"
};
const ehAdmin = () => S.perfil?.papel === "admin";
const nomePerfil = id => S.perfis.find(p => p.id === id)?.nome || "—";
const localPorId = id => S.locais.find(l => l.id === id);
const temPin = l => l && l.lat != null && l.lng != null;
// CPF e CNPJ aparecem só para o admin; o motorista vê o resto do texto
const RE_DOC = /\s*\((?:CPF|CNPJ)[^)]*\)/gi;
const semDoc = t => String(t ?? "").replace(RE_DOC, "").trim();
const clienteVisivel = l => ehAdmin() ? l?.cliente : semDoc(l?.cliente);
const ondeFica = l => [l?.condominio, l?.regiao].filter(Boolean).join(" · ");
const regioesEmUso = () => {
  const usadas = [...new Set(S.locais.map(l => l.regiao).filter(Boolean))];
  const pos = x => { const i = CFG.REGIOES.indexOf(x); return i < 0 ? 99 : i; };
  return usadas.sort((a, b) => pos(a) - pos(b));
};
const mostrarChipAtivo = raiz => $$(".chips", raiz).forEach(cx => { const a = $(".chip.ativo", cx); if (a) cx.scrollLeft = a.offsetLeft - cx.offsetLeft - 40; });

// ---------------------------------------------------------------- links de navegação
const linkMaps = l => `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}&travelmode=driving`;
const linkWaze = l => `https://waze.com/ul?ll=${l.lat},${l.lng}&navigate=yes`;
const linkVerNoMaps = l => `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
// Rota com várias paradas (o Google aceita ~9 por link; acima disso dividimos)
function linksRota(pontos) {
  const grupos = [];
  for (let i = 0; i < pontos.length; i += 9) grupos.push(pontos.slice(i, i + 9));
  return grupos.map((g, i) => ({
    rotulo: grupos.length > 1 ? `Rota no Maps (${i * 9 + 1}–${i * 9 + g.length})` : "Abrir rota completa no Maps",
    url: "https://www.google.com/maps/dir//" + g.map(p => `${p.lat},${p.lng}`).join("/")
  }));
}

// ---------------------------------------------------------------- GPS
// Fica ouvindo o GPS por até 20 s e devolve a leitura mais precisa.
function pegarGPS(aoAtualizar) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Este celular não tem GPS disponível no navegador."));
    let melhor = null;
    const fim = () => { navigator.geolocation.clearWatch(w); clearTimeout(t); melhor ? resolve(melhor) : reject(new Error("Não consegui sinal de GPS. Vá para um lugar aberto e tente de novo.")); };
    const w = navigator.geolocation.watchPosition(p => {
      const leitura = { lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy) };
      if (!melhor || leitura.precisao < melhor.precisao) { melhor = leitura; aoAtualizar?.(melhor); }
      if (melhor.precisao <= 12) fim();
    }, e => {
      clearTimeout(t); navigator.geolocation.clearWatch(w);
      reject(new Error(e.code === 1 ? "O GPS foi bloqueado. Libere a localização para este site nas configurações do navegador." : "Não consegui pegar o GPS. Tente de novo."));
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    const t = setTimeout(fim, 20000);
  });
}

function lerCoordenadas(texto) {
  const t = String(texto || "");
  const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (!m) return null;
  const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

// ---------------------------------------------------------------- fotos
function comprimirFoto(arquivo, max = 1280, qualidade = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image(), url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const f = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", qualidade));
    };
    img.onerror = () => reject(new Error("Não consegui ler a foto."));
    img.src = url;
  });
}
async function enviarFoto(dataUrl, pasta) {
  const blob = await (await fetch(dataUrl)).blob();
  const caminho = `${pasta}/${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.jpg`;
  const { error } = await sb.storage.from("fotos").upload(caminho, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return caminho;
}
const cacheUrls = {};
async function urlFoto(caminho) {
  if (!caminho) return null;
  if (cacheUrls[caminho]) return cacheUrls[caminho];
  const { data } = await sb.storage.from("fotos").createSignedUrl(caminho, 3600);
  return (cacheUrls[caminho] = data?.signedUrl || null);
}
async function mostrarFotos(raiz) {
  for (const img of $$("img[data-foto]", raiz)) {
    const u = await urlFoto(img.dataset.foto);
    if (u) { img.src = u; img.hidden = false; }
  }
}

// Miniaturas da lista: baixa a foto só quando ela aparece na tela, reduz e guarda no celular
const miniaturas = {};
async function urlMiniatura(caminho) {
  if (miniaturas[caminho]) return miniaturas[caminho];
  const chave = new URL("mini/" + caminho, location.href).href;
  const cofre = await caches.open("vinde-mini").catch(() => null);
  let blob = await (await cofre?.match(chave))?.blob();
  if (!blob) {
    const u = await urlFoto(caminho); if (!u) return null;
    const resp = await fetch(u); if (!resp.ok) return null;
    const img = await createImageBitmap(await resp.blob());
    const lado = Math.min(img.width, img.height), cv = document.createElement("canvas");
    cv.width = cv.height = 144;
    cv.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 144, 144);
    blob = await new Promise(ok => cv.toBlob(ok, "image/jpeg", 0.75));
    if (!blob) return null;
    await cofre?.put(chave, new Response(blob)).catch(() => { });
  }
  return (miniaturas[caminho] = URL.createObjectURL(blob));
}
const olheiro = new IntersectionObserver(vistos => vistos.forEach(async v => {
  if (!v.isIntersecting) return;
  olheiro.unobserve(v.target);
  const img = $("[data-mini]", v.target);
  try { const u = await urlMiniatura(img.dataset.mini); if (u) { img.src = u; img.hidden = false; } } catch { }
}), { rootMargin: "150px" });
const mostrarMiniaturas = raiz => $$("[data-mini]", raiz).forEach(i => olheiro.observe(i.parentElement)); // observa a moldura: imagem escondida nunca "aparece"

// ---------------------------------------------------------------- fila offline
// Em Trancoso o sinal cai muito: tudo que o motorista salva entra numa fila
// no celular e é enviado assim que a internet volta.
let fila = lerCache("fila", []);
let enviandoFila = false;

function atualizarFaixa() {
  const f = $("#faixa-offline");
  if (fila.length) { f.hidden = false; f.textContent = `Sem internet: ${fila.length} envio(s) guardado(s) no celular. Vai enviar sozinho quando o sinal voltar.`; }
  else if (!navigator.onLine) { f.hidden = false; f.textContent = "Sem internet: mostrando os dados salvos no celular."; }
  else f.hidden = true;
}

async function enfileirar(op) {
  op.uid = crypto.randomUUID();
  fila.push(op); gravarCache("fila", fila);
  atualizarFaixa();
  await enviarFila();
}

async function executar(op) {
  if (op.tipo === "casa") {
    const dados = { ...op.dados };
    if (op.foto) dados.foto_path = await enviarFoto(op.foto, "portoes");
    let id = op.localId;
    if (id) {
      const { error } = await sb.from("locais").update(dados).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await sb.from("locais").insert(dados).select("id").single();
      if (error) throw error;
      id = data.id;
    }
    if (op.paradaId) {
      const { error } = await sb.from("paradas").update({ local_id: id }).eq("id", op.paradaId);
      if (error) throw error;
    }
  } else if (op.tipo === "entrega") {
    const dados = { ...op.dados };
    if (op.foto) dados.foto_path = await enviarFoto(op.foto, "entregas");
    const { error } = await sb.from("paradas").update(dados).eq("id", op.paradaId);
    if (error) throw error;
  } else if (op.tipo === "ligar") {
    const { error } = await sb.from("paradas").update({ local_id: op.localId }).eq("id", op.paradaId);
    if (error) throw error;
  }
}

async function enviarFila() {
  if (enviandoFila || !fila.length || !navigator.onLine) { atualizarFaixa(); return; }
  enviandoFila = true;
  let mudou = false;
  try {
    while (fila.length) {
      const op = fila[0];
      try {
        await executar(op); mudou = true;
        if (op.foto) aviso("Foto enviada ✓");
      } catch (e) {
        if (ehErroDeRede(e)) break;
        console.error(e); aviso("Não deu para salvar: " + (e.message || e) + ". Tire um print e mande para o Gustavo.", 10000);
      }
      fila.shift(); gravarCache("fila", fila);
    }
  } finally { enviandoFila = false; atualizarFaixa(); }
  if (mudou) { await carregarLocais(); render(); }
}
window.addEventListener("online", enviarFila);
window.addEventListener("offline", atualizarFaixa);
setInterval(enviarFila, 30000);

// ---------------------------------------------------------------- dados
async function carregarPerfis() {
  const { data, error } = await sb.from("perfis").select("*").order("nome");
  if (!error) { S.perfis = data; gravarCache("perfis", data); }
}
async function carregarLocais() {
  const { data, error } = await sb.from("locais").select("*").order("nome_casa");
  if (!error) { S.locais = data; gravarCache("locais", data); }
}
async function carregarRotas(dia) {
  const { data, error } = await sb.from("rotas").select("*, paradas(*)").eq("data", dia).order("id");
  if (error) {
    if (ehErroDeRede(error)) return lerCache("rotas_" + dia, []);
    throw error;
  }
  data.forEach(r => r.paradas.sort((a, b) => a.ordem - b.ordem || a.id - b.id));
  gravarCache("rotas_" + dia, data);
  return data;
}

// ---------------------------------------------------------------- painel (sobe de baixo)
let aoFecharPainel = null;
function abrirPainel(titulo, html, aoFechar) {
  const p = $("#painel");
  p.innerHTML = `<div class="puxador"></div><div class="painel-cab"><h2>${esc(titulo)}</h2><button class="btn-link" data-fechar>Fechar</button></div>${html}`;
  p.hidden = false; $("#fundo").hidden = false; p.scrollTop = 0;
  aoFecharPainel = aoFechar || null;
  $("[data-fechar]", p).onclick = fecharPainel;
  return p;
}
function fecharPainel() {
  $("#painel").hidden = true; $("#fundo").hidden = true; $("#painel").innerHTML = "";
  const f = aoFecharPainel; aoFecharPainel = null; f?.();
}
$("#fundo").onclick = fecharPainel;

// ---------------------------------------------------------------- abas
const ABAS = () => [
  { id: "hoje", nome: "Entregas", ic: I.rota },
  { id: "mapa", nome: "Mapa", ic: I.mapa },
  { id: "casas", nome: "Clientes", ic: I.casa },
  ...(ehAdmin() ? [{ id: "rotas", nome: "Montar rotas", ic: I.lista }, { id: "equipe", nome: "Equipe", ic: I.equipe }] : [])
];
function desenharAbas() {
  $("#abas").innerHTML = ABAS().map(a => `<button data-aba="${a.id}" class="${S.aba === a.id ? "ativa" : ""}">${a.ic}<span>${a.nome}</span></button>`).join("");
  $$("#abas button").forEach(b => b.onclick = () => { S.aba = b.dataset.aba; render(); });
}

let mapaGrande = null;
let ultimaAba = null;
async function render() {
  desenharAbas();
  if (mapaGrande && S.aba !== "mapa") { mapaGrande.remove(); mapaGrande = null; }
  const c = $("#conteudo");
  // Mesma aba: a tela não pode pular para o topo depois de salvar algo
  const mesmaAba = ultimaAba === S.aba, rolagem = window.scrollY;
  ultimaAba = S.aba;
  if (!mesmaAba) delete c.dataset.tela;
  try {
    if (S.aba === "hoje") await telaHoje(c);
    else if (S.aba === "mapa") telaMapa(c);
    else if (S.aba === "casas") telaCasas(c);
    else if (S.aba === "rotas") await telaRotas(c);
    else if (S.aba === "equipe") telaEquipe(c);
  } catch (e) {
    console.error(e);
    c.innerHTML = `<div class="vazio">Algo deu errado: ${esc(e.message || e)}</div>`;
  }
  if (mesmaAba) window.scrollTo(0, rolagem);
}

// ================================================================ TELA: ENTREGAS DO DIA
function cardParada(p, n, aberto = true) {
  const l = localPorId(p.local_id);
  const nome = l?.nome_casa || p.descricao || "Parada sem nome";
  const st = p.status;
  if (!aberto) {
    const onde = [l?.condominio, l?.regiao].filter(Boolean).join(" · ");
    const sub = st === "pendente" ? onde : `${st === "entregue" ? "Entregue" : "Problema"} às ${fmtHora(p.entregue_em)}${p.obs_entrega ? " · " + p.obs_entrega : ""}`;
    return `<article class="card fechado ${st}" data-acao="abrir" data-id="${p.id}">
    <div class="card-topo"><div class="num">${st === "entregue" ? "✓" : st === "problema" ? "!" : n}</div>
      <div style="flex:1;display:grid;gap:2px;min-width:0"><div class="titulo">${esc(nome)}</div>${sub ? `<div class="muted pequeno">${esc(sub)}</div>` : ""}</div>
      <span class="abrir-seta">›</span></div>
  </article>`;
  }
  const pendenteFila = fila.some(o => o.paradaId === p.id);
  let selo = "";
  if (!l) selo = `<span class="selo sem">Cliente sem cadastro</span>`;
  else if (!temPin(l)) selo = `<span class="selo sem">Sem pin no mapa</span>`;
  const linhas = [];
  if (clienteVisivel(l)) linhas.push(`<div><b>Cliente:</b> ${esc(clienteVisivel(l))}</div>`);
  if (l?.condominio || l?.regiao) linhas.push(`<div><b>Onde:</b> ${esc([l.condominio, l.regiao].filter(Boolean).join(" · "))}</div>`);
  if (l?.referencia) linhas.push(`<div><b>Referência:</b> ${esc(l.referencia)}</div>`);
  if (l?.caseiro || l?.caseiro_tel) linhas.push(`<div><b>Recebe:</b> ${esc(l.caseiro || "")} ${l.caseiro_tel ? `<a href="tel:${soNumeros(l.caseiro_tel)}">${esc(l.caseiro_tel)}</a>` : ""}</div>`);
  if (l?.obs) linhas.push(`<div><b>Obs:</b> ${esc(l.obs)}</div>`);

  let acoes = "";
  if (temPin(l)) acoes += `<a class="btn btn-ouro" href="${linkMaps(l)}" target="_blank" rel="noopener">${I.nav} Google Maps</a><a class="btn" href="${linkWaze(l)}" target="_blank" rel="noopener">Waze</a>`;
  if (!l) acoes += `<button class="btn btn-ouro" data-acao="cadastrar" data-id="${p.id}">${I.gps} Cadastrar cliente aqui</button><button class="btn" data-acao="ligar" data-id="${p.id}">Já está cadastrado</button>`;
  else if (!temPin(l)) acoes += `<button class="btn btn-ouro" data-acao="pin" data-id="${p.id}">${I.gps} Salvar pin aqui</button>`;
  acoes += `<button class="btn ${l?.foto_path ? "" : "btn-ouro"}" data-acao="foto" data-id="${p.id}">${I.camera} ${l?.foto_path ? "Trocar foto" : "Foto do portão"}: ${esc(nome)}</button>`;
  if (l) acoes += `<button class="btn" data-acao="casa" data-id="${p.id}">Ver / corrigir cliente</button>`;

  let rodape;
  if (st === "pendente") rodape = `<div class="linha-btns"><button class="btn btn-ok" data-acao="entregue" data-id="${p.id}">${I.ok} Entregue</button><button class="btn btn-ruim" data-acao="problema" data-id="${p.id}">Problema</button></div>`;
  else rodape = `<div class="linha-btns" style="align-items:center"><span class="selo ${st === "entregue" ? "ok" : "ruim"}">${st === "entregue" ? "Entregue" : "Problema"} às ${fmtHora(p.entregue_em)} · ${esc(nomePerfil(p.entregue_por))}</span>${p.obs_entrega ? `<span class="muted pequeno">${esc(p.obs_entrega)}</span>` : ""}<button class="btn-link" data-acao="reabrir" data-id="${p.id}">Desfazer</button></div>`;

  return `<article class="card aberto ${st}">
    ${st === "pendente" ? `<div class="faixa-proxima">Entregando agora</div>` : ""}
    <div class="card-topo"><div class="num">${st === "entregue" ? "✓" : st === "problema" ? "!" : n}</div>
      <div style="flex:1;display:grid;gap:4px"><div class="titulo">${esc(nome)}</div><div>${selo}${pendenteFila ? ' <span class="selo sem">aguardando internet</span>' : ""}</div></div></div>
    ${linhas.length ? `<div class="info">${linhas.join("")}</div>` : ""}
    ${p.pedido ? `<div class="pedido">${esc(p.pedido)}</div>` : ""}
    ${l?.foto_path ? `<img class="foto" data-foto="${esc(l.foto_path)}" alt="Portão" hidden>` : ""}
    <div class="linha-btns">${acoes}</div>
    ${rodape}
  </article>`;
}

let rotasDoDia = [];
async function telaHoje(c) {
  if (c.dataset.tela !== "hoje-" + S.dia) {
    c.dataset.tela = "hoje-" + S.dia;
    c.innerHTML = `<div class="cab"><div><h2>Entregas</h2><div class="muted">${esc(fmtDia(S.dia))}</div></div>
    <input type="date" id="dia" value="${S.dia}" style="width:auto"></div><div id="rotas-dia" class="lista"><div class="vazio">Carregando…</div></div>`;
    $("#dia").onchange = e => { S.dia = e.target.value || hoje(); S.aberta = null; render(); };
  }
  rotasDoDia = await carregarRotas(S.dia);
  let rotas = rotasDoDia;
  if (!ehAdmin()) {
    const minhas = rotas.filter(r => r.motorista_id === S.perfil.id);
    if (minhas.length) rotas = minhas;
  }
  const alvo = $("#rotas-dia");
  if (!rotas.length) {
    alvo.innerHTML = `<div class="vazio">Nenhuma rota para este dia.${ehAdmin() ? `<br><br><button class="btn btn-ouro" id="ir-montar">Montar rota</button>` : ""}</div>`;
    $("#ir-montar")?.addEventListener("click", () => { S.aba = "rotas"; S.diaRotas = S.dia; render(); });
    return;
  }
  alvo.innerHTML = rotas.map(r => {
    const total = r.paradas.length, feitas = r.paradas.filter(p => p.status !== "pendente").length;
    const pontos = r.paradas.filter(p => p.status === "pendente").map(p => localPorId(p.local_id)).filter(temPin);
    return `<section class="lista" style="margin-bottom:18px">
      <div class="card" style="gap:12px">
        <div class="cab" style="margin:0"><div><h3>Motorista: ${esc(nomePerfil(r.motorista_id))}</h3>${r.obs ? `<div class="muted">${esc(r.obs)}</div>` : ""}</div><strong>${feitas} de ${total}</strong></div>
        <div class="progresso"><span style="width:${total ? feitas / total * 100 : 0}%"></span></div>
        ${pontos.length ? `<div class="linha-btns">${linksRota(pontos).map(x => `<a class="btn" href="${x.url}" target="_blank" rel="noopener">${I.mapa} ${x.rotulo}</a>`).join("")}</div>` : ""}
      </div>
      ${blocoParadas(r) || `<div class="vazio">Rota sem paradas.</div>`}
    </section>`;
  }).join("");
  ligarAcoesParadas(alvo);
  mostrarFotos(alvo);
}

// Só uma parada fica aberta por vez (a próxima pendente, ou a que o motorista tocou).
// As já entregues descem para o fim da lista, fechadas.
function blocoParadas(r) {
  const num = new Map(r.paradas.map((p, i) => [p.id, i + 1]));
  const pend = r.paradas.filter(p => p.status === "pendente");
  const feitas = r.paradas.filter(p => p.status !== "pendente");
  const ids = r.paradas.map(p => p.id);
  const aberta = ids.includes(S.aberta) ? S.aberta : pend[0]?.id;
  let html = pend.map(p => cardParada(p, num.get(p.id), p.id === aberta)).join("");
  if (feitas.length) html += `<div class="sep-feitas">Já feitas (${feitas.length})</div>` + feitas.map(p => cardParada(p, num.get(p.id), p.id === aberta)).join("");
  return html;
}

function acharParada(id) {
  for (const r of rotasDoDia) { const p = r.paradas.find(x => x.id === id); if (p) return p; }
}
function ligarAcoesParadas(raiz) {
  $$("[data-acao]", raiz).forEach(b => b.onclick = () => {
    const p = acharParada(Number(b.dataset.id)); if (!p) return;
    const l = localPorId(p.local_id);
    const a = b.dataset.acao;
    if (a === "abrir") { S.aberta = p.id; render().then(() => $(".card.aberto")?.scrollIntoView({ block: "start", behavior: "smooth" })); return; }
    if (a === "foto") fotoRapida(p, l);
    else if (a === "cadastrar") formCasa(null, { parada: p, gpsJa: true });
    else if (a === "pin") formCasa(l, { parada: p, gpsJa: true });
    else if (a === "casa") detalheCasa(l);
    else if (a === "ligar") escolherCasa(async local => {
      p.local_id = local.id;
      await enfileirar({ tipo: "ligar", paradaId: p.id, localId: local.id });
      fecharPainel(); render();
    });
    else if (a === "entregue" || a === "problema") formEntrega(p, a);
    else if (a === "reabrir") {
      if (!confirm("Voltar esta entrega para pendente?")) return;
      Object.assign(p, { status: "pendente", entregue_em: null });
      enfileirar({ tipo: "entrega", paradaId: p.id, dados: { status: "pendente", entregue_em: null, entregue_por: null } }).then(render);
    }
  });
}

// ---------------------------------------------------------------- foto do portão num toque
// Abre a câmera; salva a foto na casa. Se a casa ainda não tem pin, aproveita e grava o GPS.
// Se a parada ainda não tem casa cadastrada, cria a casa com o nome da parada.
function fotoRapida(p, l) {
  if (l && l.id < 0) return aviso("Esse cliente ainda está esperando internet. Tente de novo daqui a pouco.", 4000);
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*";
  inp.onchange = async () => {
    const arq = inp.files[0]; if (!arq) return;
    let foto;
    try { foto = await comprimirFoto(arq); } catch (e) { return aviso(e.message, 4000); }
    const dados = {};
    if (!temPin(l)) {
      aviso("Foto ok. Pegando o GPS…", 15000);
      try {
        const g = await pegarGPS();
        dados.lat = g.lat; dados.lng = g.lng;
      } catch { aviso("Foto salva, mas sem GPS. Use \"Salvar pin aqui\" depois.", 5000); }
    }
    if (!l) {
      dados.nome_casa = p.descricao || "Cliente sem nome";
      dados.regiao = CFG.REGIOES[0];
      const tmp = { ...dados, id: -Date.now(), criado_por: S.perfil.id, criado_em: new Date().toISOString() };
      S.locais.push(tmp); p.local_id = tmp.id;
    } else Object.assign(l, dados);
    await enfileirar({ tipo: "casa", localId: l ? l.id : null, paradaId: p.id, dados, foto });
    const nomeCli = l?.nome_casa || p.descricao || "cliente";
    if (dados.lat != null || l?.lat != null) aviso(dados.lat != null ? `Foto e pin salvos em ${nomeCli}` : `Foto salva em ${nomeCli}`, 4000);
    render();
  };
  inp.click();
}

// ---------------------------------------------------------------- confirmar entrega
function formEntrega(p, status) {
  const painel = abrirPainel(status === "entregue" ? "Confirmar entrega" : "Registrar problema", `
    <form class="form" id="f-entrega">
      <label>${status === "entregue" ? "Quem recebeu / observação (opcional)" : "O que aconteceu?"}
        <textarea name="obs" ${status === "problema" ? "required" : ""} placeholder="${status === "entregue" ? "Ex.: entregue para o caseiro Zé" : "Ex.: ninguém em casa, portão fechado"}"></textarea></label>
      <label>Foto (opcional)<input type="file" name="foto" accept="image/*"></label>
      <img id="prev" class="foto" hidden alt="">
      ${!temPin(localPorId(p.local_id)) ? `<div class="lembrete-pin">${localPorId(p.local_id)
        ? `<label class="check"><input type="checkbox" name="salvarPin" checked> <span><strong>Este cliente ainda não tem pin.</strong> Estou na porta: salvar o pin do cliente aqui também.</span></label>`
        : `<strong>Este cliente ainda não está cadastrado.</strong> Antes de sair, toque em "Foto do portão" ou "Cadastrar cliente aqui" para o próximo motorista achar.`}</div>` : ""}
      <button class="btn ${status === "entregue" ? "btn-ok" : "btn-ruim"} btn-grande" type="submit">${status === "entregue" ? "Confirmar entregue" : "Salvar problema"}</button>
    </form>`);
  let foto = null;
  $("[name=foto]", painel).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { foto = await comprimirFoto(f); } catch (err) { e.target.value = ""; return aviso("Não consegui usar essa foto. Tente outra ou tire pela câmera.", 6000); }
    const pv = $("#prev", painel); pv.src = foto; pv.hidden = false;
  };
  $("#f-entrega", painel).onsubmit = async e => {
    e.preventDefault();
    const btn = $("button[type=submit]", painel); btn.disabled = true; btn.textContent = "Salvando…";
    const dados = { status, entregue_em: new Date().toISOString(), entregue_por: S.perfil.id, obs_entrega: e.target.obs.value.trim() || null };
    // Guarda onde o motorista estava (sem esperar muito: 6 s no máximo)
    try {
      const g = await Promise.race([pegarGPS(), new Promise((_, r) => setTimeout(() => r(), 6000))]);
      if (g) { dados.lat_entrega = g.lat; dados.lng_entrega = g.lng; }
    } catch { }
    const casa = localPorId(p.local_id);
    const salvarPin = e.target.salvarPin?.checked && casa && casa.id > 0 && dados.lat_entrega != null;
    Object.assign(p, dados);
    if (S.aberta === p.id) S.aberta = null;
    fecharPainel();
    await enfileirar({ tipo: "entrega", paradaId: p.id, dados, foto });
    if (foto && casa && casa.id > 0 && !casa.foto_path) {
      await enfileirar({ tipo: "casa", localId: casa.id, dados: {}, foto });
    }
    if (salvarPin) {
      Object.assign(casa, { lat: dados.lat_entrega, lng: dados.lng_entrega });
      await enfileirar({ tipo: "casa", localId: casa.id, dados: { lat: dados.lat_entrega, lng: dados.lng_entrega } });
    } else if (e.target.salvarPin?.checked && dados.lat_entrega == null) {
      return aviso("Entrega salva, mas o GPS não respondeu. Use \"Salvar pin aqui\".", 6000), render();
    }
    aviso((status === "entregue" ? "Entrega confirmada" : "Problema registrado") + ` em ${casa?.nome_casa || p.descricao || "cliente"}` + (salvarPin ? " e pin salvo" : ""), 4000);
    render();
  };
}

// ---------------------------------------------------------------- escolher casa já cadastrada
function escolherCasa(aoEscolher) {
  const painel = abrirPainel("Escolher cliente", `
    <input id="b-casa" placeholder="Buscar cliente, caseiro, condomínio…" autofocus>
    <div id="res-casa" class="lista" style="margin-top:12px"></div>`);
  const desenhar = () => {
    const lista = filtrarLocais($("#b-casa", painel).value).slice(0, 40);
    $("#res-casa", painel).innerHTML = lista.map(l => itemCasa(l)).join("") || `<div class="vazio">Nenhum cliente encontrado.</div>`;
    $$("[data-casa]", painel).forEach(b => b.onclick = () => aoEscolher(localPorId(Number(b.dataset.casa))));
    mostrarMiniaturas(painel);
  };
  $("#b-casa", painel).oninput = desenhar; desenhar();
}

// ================================================================ CADASTRO / EDIÇÃO DE CASA
function formCasa(local, { parada = null, gpsJa = false, latlng = null } = {}) {
  const l = local || {};
  const novo = !local;
  if (l.id < 0) return aviso("Esse cliente ainda está esperando internet para ser enviado. Tente de novo daqui a pouco.", 4000);
  let pos = temPin(l) ? { lat: l.lat, lng: l.lng } : (latlng || null);
  let foto = null;
  const regioes = CFG.REGIOES.map(r => `<option ${r === (l.regiao || "Trancoso") ? "selected" : ""}>${esc(r)}</option>`).join("");
  const painel = abrirPainel(novo ? "Cadastrar cliente" : "Corrigir cliente", `
    <form class="form" id="f-casa">
      <label>Nome do cliente *<input name="nome_casa" required value="${esc(l.nome_casa || parada?.descricao || "")}" placeholder="Cabana Malibu, Casa do Fulano…"></label>
      <div class="duas">
        <label>Região<select name="regiao">${regioes}</select></label>
        <label>Condomínio / estrada<input name="condominio" value="${esc(l.condominio)}" placeholder="Ex.: Altos de Trancoso"></label>
      </div>
      <div class="gps-box">
        <strong>Localização do cliente</strong>
        <label>Cole o link ou as coordenadas do Google Maps<input id="colar" placeholder="Link do Maps ou -16.5905, -39.0963" autocomplete="off"></label>
        <button type="button" class="btn ${gpsJa ? "btn-ouro" : ""}" id="usar-gps">${I.gps} Estou na porta: usar meu GPS</button>
        <div class="gps-status" id="gps-status"></div>
        <div class="mapa-mini" id="mapa-mini"></div>
        <div class="muted pequeno">Toque no mapa ou arraste o pin para ajustar.</div>
      </div>
      <label>Como achar (referência)<textarea name="referencia" placeholder="Ex.: portão de madeira depois da pousada X, lado esquerdo">${esc(l.referencia)}</textarea></label>
      <div class="duas">
        <label>Responsável / contato<input name="cliente" value="${esc(clienteVisivel(l))}"></label>
        <label>Telefone<input name="telefone" type="tel" value="${esc(l.telefone)}"></label>
      </div>
      <div class="duas">
        <label>Caseiro / quem recebe<input name="caseiro" value="${esc(l.caseiro)}"></label>
        <label>Telefone do caseiro<input name="caseiro_tel" type="tel" value="${esc(l.caseiro_tel)}"></label>
      </div>
      <label>Observações<textarea name="obs" placeholder="Ex.: cachorro bravo, entregar só até 17h">${esc(l.obs)}</textarea></label>
      <label>Foto do portão / fachada<input type="file" name="foto" accept="image/*"></label>
      <img id="prev-casa" class="foto" ${l.foto_path ? `data-foto="${esc(l.foto_path)}"` : ""} hidden alt="">
      <div class="lembrete-pin" id="lembrete-pin" ${pos ? "hidden" : ""}><strong>Falta o pin no mapa.</strong> Quando estiver na porta do cliente, toque em "Estou na porta: usar meu GPS" lá em cima. Se não estiver lá agora, pode salvar assim e marcar o pin na próxima entrega.</div>
      <button class="btn btn-ouro btn-grande" type="submit">Salvar cliente</button>
      ${!novo && ehAdmin() ? `<button class="btn btn-ruim" type="button" id="apagar-casa">Apagar cliente</button>` : ""}
    </form>`, () => { mini?.remove(); });
  mostrarFotos(painel);

  // mini mapa
  const mini = L.map($("#mapa-mini", painel), { zoomControl: true, attributionControl: false }).setView(pos ? [pos.lat, pos.lng] : CFG.CENTRO_MAPA, pos ? 18 : CFG.ZOOM_MAPA);
  camadasMapa().satelite.addTo(mini);
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 }).addTo(mini);
  let marcador = null;
  const status = $("#gps-status", painel);
  const definir = (p, centralizar = true, txt) => {
    pos = { lat: p.lat, lng: p.lng };
    if (!marcador) {
      marcador = L.marker([pos.lat, pos.lng], { draggable: true, icon: iconePin() }).addTo(mini);
      marcador.on("dragend", () => { const ll = marcador.getLatLng(); definir({ lat: ll.lat, lng: ll.lng }, false, "Pin ajustado à mão."); });
    } else marcador.setLatLng([pos.lat, pos.lng]);
    if (centralizar) mini.setView([pos.lat, pos.lng], Math.max(mini.getZoom(), 18));
    status.innerHTML = `${txt ? esc(txt) + "<br>" : ""}<span class="muted">${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}</span>`;
    const lp = $("#lembrete-pin", painel); if (lp) lp.hidden = true;
  };
  if (pos) definir(pos, false, "Pin salvo.");
  else status.innerHTML = `<span style="color:var(--alerta)">Ainda sem pin.</span>`;
  mini.on("click", e => definir({ lat: e.latlng.lat, lng: e.latlng.lng }, false, "Pin marcado no mapa."));
  setTimeout(() => mini.invalidateSize(), 250);

  const usarGPS = async () => {
    const btn = $("#usar-gps", painel); btn.disabled = true;
    status.textContent = "Procurando sinal de GPS…";
    try {
      const g = await pegarGPS(p => status.textContent = `Melhorando precisão… (${p.precisao} m)`);
      definir(g, true, g.precisao > 40 ? `Precisão fraca (${g.precisao} m). Confira o pin no mapa ou tente de novo.` : `GPS ok, precisão de ${g.precisao} m.`);
    } catch (e) { status.innerHTML = `<span class="erro">${esc(e.message)}</span>`; }
    btn.disabled = false;
  };
  $("#usar-gps", painel).onclick = usarGPS;
  if (gpsJa && !pos) usarGPS();

  $("#colar", painel).oninput = e => { const c = lerCoordenadas(e.target.value); if (c) definir(c, true, "Localização colada.");
    else if (/goo\.gl/i.test(e.target.value)) status.innerHTML = `<span style="color:var(--alerta)">Esse link curto não traz a localização. Abra no Google Maps, segure o dedo no pin e copie as coordenadas.</span>`; };
  $("[name=foto]", painel).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { foto = await comprimirFoto(f); } catch (err) { e.target.value = ""; return aviso("Não consegui usar essa foto. Tente outra ou tire pela câmera.", 6000); }
    const pv = $("#prev-casa", painel); pv.src = foto; pv.hidden = false;
  };
  $("#apagar-casa", painel)?.addEventListener("click", async () => {
    if (!confirm(`Apagar "${l.nome_casa}"? As entregas antigas ficam sem cliente ligado.`)) return;
    const { error } = await sb.from("locais").delete().eq("id", l.id);
    if (error) return aviso("Erro: " + error.message);
    await carregarLocais(); fecharPainel(); render(); aviso("Cliente apagado");
  });

  $("#f-casa", painel).onsubmit = async e => {
    e.preventDefault();
    const f = e.target;
    const dados = {};
    for (const k of ["nome_casa", "regiao", "condominio", "referencia", "cliente", "telefone", "caseiro", "caseiro_tel", "obs"]) dados[k] = f[k].value.trim() || null;
    // o motorista não vê o CPF/CNPJ, então ele é mantido ao salvar
    if (!ehAdmin() && l.cliente) dados.cliente = (dados.cliente || "") === semDoc(l.cliente) ? l.cliente : ((dados.cliente || "") + (l.cliente.match(RE_DOC) || []).join("")).trim() || null;
    if (pos) { dados.lat = pos.lat; dados.lng = pos.lng; }
    // Evita casa repetida: outra casa a menos de 25 m
    if (pos) {
      const perto = S.locais.find(x => x.id !== l.id && temPin(x) && distanciaM(pos, x) < 25);
      if (perto && novo && !confirm(`Já existe "${perto.nome_casa}" a ${Math.round(distanciaM(pos, perto))} m daqui. É outro cliente mesmo?`)) return;
    }
    // atualiza a tela na hora (mesmo sem internet)
    if (novo) {
      const tmp = { ...dados, id: -Date.now(), criado_por: S.perfil.id, criado_em: new Date().toISOString() };
      S.locais.push(tmp);
      if (parada) parada.local_id = tmp.id;
    } else Object.assign(l, dados);
    fecharPainel();
    aviso(foto ? "Enviando foto…" : pos ? "Cliente salvo" : "Cliente salvo sem pin. Marque o pin quando estiver na porta.", 4000);
    await enfileirar({ tipo: "casa", localId: novo ? null : l.id, paradaId: parada && novo ? parada.id : null, dados, foto });
    render();
  };
}

// ---------------------------------------------------------------- detalhe da casa
async function detalheCasa(l) {
  if (!l) return;
  const linha = (rot, v) => v ? `<div><b>${rot}:</b> ${esc(v)}</div>` : "";
  const painel = abrirPainel(l.nome_casa, `
    <div class="lista">
      <div class="info">
        ${ondeFica(l) ? `<div class="muted">${esc(ondeFica(l))}</div>` : ""}
        ${temPin(l) ? "" : `<div><span class="selo sem">Sem pin no mapa</span></div>`}
      </div>
      ${temPin(l) ? `<div class="linha-btns"><a class="btn btn-ouro" href="${linkMaps(l)}" target="_blank" rel="noopener">${I.nav} Google Maps</a><a class="btn" href="${linkWaze(l)}" target="_blank" rel="noopener">Waze</a></div>` : ""}
      ${l.referencia ? `<div class="pedido"><b class="muted">Como achar:</b> ${esc(l.referencia)}</div>` : ""}
      ${l.foto_path ? `<button type="button" class="foto-det" id="foto-det" aria-label="Aumentar foto do portão"><img class="foto" data-foto="${esc(l.foto_path)}" alt="Portão" hidden><span>Toque para ampliar</span></button>` : ""}
      <div class="info">
        ${linha("Responsável", clienteVisivel(l))}
        ${l.telefone ? `<div><b>Telefone:</b> <a href="tel:${soNumeros(l.telefone)}">${esc(l.telefone)}</a></div>` : ""}
        ${linha("Caseiro", l.caseiro)}
        ${l.caseiro_tel ? `<div><b>Tel. caseiro:</b> <a href="tel:${soNumeros(l.caseiro_tel)}">${esc(l.caseiro_tel)}</a></div>` : ""}
        ${linha("Obs", l.obs)}
      </div>
      <div class="linha-btns">
        <button class="btn" id="editar">Corrigir dados / pin</button>
        ${temPin(l) ? `<button class="btn" id="copiar">Copiar localização</button>` : ""}
      </div>
      <div class="muted pequeno">Cadastrada por ${esc(nomePerfil(l.criado_por))} em ${fmtDataHora(l.criado_em)}${l.atualizado_em && l.atualizado_em !== l.criado_em ? ` · última correção por ${esc(nomePerfil(l.atualizado_por))} em ${fmtDataHora(l.atualizado_em)}` : ""}</div>
      <h3 style="margin-top:6px">Últimas entregas</h3>
      <div id="hist" class="info muted">Carregando…</div>
    </div>`);
  mostrarFotos(painel);
  const fd = $("#foto-det", painel);
  if (fd) fd.onclick = () => { const g = fd.classList.toggle("grande"); $("span", fd).textContent = g ? "Toque para diminuir" : "Toque para ampliar"; };
  $("#editar", painel).onclick = () => formCasa(l);
  $("#copiar", painel)?.addEventListener("click", async () => {
    const txt = `${l.nome_casa}\n${linkVerNoMaps(l)}`;
    try { await navigator.clipboard.writeText(txt); aviso("Localização copiada. Cole no WhatsApp."); } catch { prompt("Copie:", txt); }
  });
  if (l.id > 0) {
    const { data } = await sb.from("paradas").select("status, entregue_em, entregue_por, obs_entrega, pedido, rotas(data, motorista_id)").eq("local_id", l.id).order("id", { ascending: false }).limit(10);
    const h = $("#hist", painel); if (!h) return;
    h.innerHTML = data?.length ? data.map(p => `<div>${p.rotas ? new Date(p.rotas.data + "T12:00:00").toLocaleDateString("pt-BR") : ""} · ${esc(nomePerfil(p.rotas?.motorista_id))} · ${p.status === "entregue" ? "entregue" : p.status === "problema" ? "problema" : "pendente"}${p.obs_entrega ? " · " + esc(p.obs_entrega) : ""}</div>`).join("") : "Nenhuma entrega registrada ainda.";
  }
}

// ================================================================ TELA: MAPA
function camadasMapa() {
  return {
    satelite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "Imagens © Esri" }),
    ruas: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" })
  };
}
const iconePin = () => L.divIcon({ className: "", html: '<div class="pin-mapa"></div>', iconSize: [28, 28], iconAnchor: [14, 28], popupAnchor: [0, -26] });

function telaMapa(c) {
  const semPin = S.locais.filter(l => !temPin(l)).length;
  c.innerHTML = `<div class="cab junto"><h2>Mapa</h2>${semPin ? `<button class="btn-link" id="ver-sem">${semPin} clientes sem pin ›</button>` : ""}</div>
    <div class="busca-mapa"><input id="busca-mapa" type="search" placeholder="Buscar cliente no mapa…" autocomplete="off"><div id="res-mapa" class="res-mapa" hidden></div></div>
    <div class="chips" style="margin:10px 0"><button class="chip ${!S.filtroRegiao ? "ativo" : ""}" data-r="">Todas</button>${regioesEmUso().map(r => `<button class="chip ${S.filtroRegiao === r ? "ativo" : ""}" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    <div class="mapa-full" id="mapa"></div>
    <div class="linha-btns" style="margin-top:10px"><button class="btn" id="onde-estou">${I.gps} Onde estou</button><button class="btn btn-ouro" id="nova-aqui">+ Novo cliente</button></div>`;
  $$("[data-r]", c).forEach(b => b.onclick = () => { S.filtroRegiao = b.dataset.r; render(); });
  mostrarChipAtivo(c);
  $("#ver-sem", c)?.addEventListener("click", () => { S.aba = "casas"; S.filtroCasas = "sempin"; S.regiaoCasas = ""; render(); });

  if (mapaGrande) mapaGrande.remove();
  const cam = camadasMapa();
  mapaGrande = L.map("mapa", { zoomControl: false }).setView(CFG.CENTRO_MAPA, CFG.ZOOM_MAPA);
  cam.satelite.addTo(mapaGrande);
  // botões embaixo, para não cobrir o balão do cliente
  L.control.zoom({ position: "bottomleft" }).addTo(mapaGrande);
  L.control.layers({ "Satélite": cam.satelite, "Ruas": cam.ruas }, null, { position: "bottomright" }).addTo(mapaGrande);

  const lista = S.locais.filter(l => temPin(l) && (!S.filtroRegiao || l.regiao === S.filtroRegiao));
  const pts = [], pins = {};
  // Pins próximos viram uma bolinha com o número; ao aproximar eles se separam
  const grupo = L.markerClusterGroup
    ? L.markerClusterGroup({ maxClusterRadius: 44, showCoverageOnHover: false, iconCreateFunction: g => L.divIcon({ className: "", html: `<div class="pin-grupo">${g.getChildCount()}</div>`, iconSize: [42, 42] }) })
    : L.layerGroup();
  grupo.addTo(mapaGrande);
  for (const l of lista) {
    const div = document.createElement("div");
    div.innerHTML = `<strong>${esc(l.nome_casa)}</strong><br>${esc([l.condominio, l.regiao].filter(Boolean).join(" · "))}${l.referencia ? `<div class="ref-balao">${esc(l.referencia)}</div>` : ""}
      <div class="linha-btns" style="margin-top:8px"><a class="btn btn-ouro" href="${linkMaps(l)}" target="_blank" rel="noopener">Maps</a><a class="btn" href="${linkWaze(l)}" target="_blank" rel="noopener">Waze</a><button class="btn" data-det>Detalhes</button></div>`;
    $("[data-det]", div).onclick = () => detalheCasa(l);
    pins[l.id] = L.marker([l.lat, l.lng], { icon: iconePin(), title: l.nome_casa }).bindPopup(div).addTo(grupo);
    pts.push([l.lat, l.lng]);
  }
  if (pts.length) mapaGrande.fitBounds(pts, { padding: [30, 30], maxZoom: 16, animate: false });
  setTimeout(() => mapaGrande?.invalidateSize(), 200);

  const irPara = l => {
    const pin = pins[l.id]; if (!pin) return;
    mapaGrande.setView([l.lat, l.lng], 18, { animate: false });
    if (grupo.zoomToShowLayer) grupo.zoomToShowLayer(pin, () => pin.openPopup()); else pin.openPopup();
  };
  const bm = $("#busca-mapa", c), rm = $("#res-mapa", c);
  bm.oninput = () => {
    const achados = bm.value.trim() ? filtrarLocais(bm.value).slice(0, 8) : [];
    rm.hidden = !bm.value.trim();
    rm.innerHTML = achados.map(l => `<button type="button" data-ir="${l.id}"><strong>${esc(l.nome_casa)}</strong><span class="muted pequeno">${esc(ondeFica(l))}${temPin(l) ? "" : " · sem pin"}</span></button>`).join("") || `<div class="muted" style="padding:12px 14px">Nenhum cliente encontrado.</div>`;
    $$("[data-ir]", rm).forEach(b => b.onclick = () => {
      const l = localPorId(Number(b.dataset.ir));
      rm.hidden = true; bm.value = l.nome_casa; bm.blur();
      if (!temPin(l)) return detalheCasa(l);
      if (pins[l.id]) return irPara(l);
      S.filtroRegiao = ""; S.irNoMapa = l.id; render(); // estava escondido pelo filtro de região
    });
  };
  if (S.irNoMapa) { const l = localPorId(S.irNoMapa); S.irNoMapa = null; if (l) { bm.value = l.nome_casa; setTimeout(() => mapaGrande && irPara(l), 350); } }

  let euMarcador;
  $("#onde-estou", c).onclick = async () => {
    aviso("Procurando GPS…");
    try {
      const g = await pegarGPS();
      if (euMarcador) euMarcador.remove();
      euMarcador = L.circleMarker([g.lat, g.lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#3b82f6", fillOpacity: 1 }).addTo(mapaGrande);
      mapaGrande.setView([g.lat, g.lng], 17);
    } catch (e) { aviso(e.message, 4000); }
  };
  $("#nova-aqui", c).onclick = () => formCasa(null, { latlng: (() => { const ce = mapaGrande.getCenter(); return mapaGrande.getZoom() >= 16 ? { lat: ce.lat, lng: ce.lng } : null; })() });
}

// ================================================================ TELA: CASAS
function filtrarLocais(q) {
  const t = String(q || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return S.locais.filter(l => {
    if (!t) return true;
    const alvo = [l.nome_casa, l.cliente, l.caseiro, l.condominio, l.regiao, l.referencia, l.telefone, l.caseiro_tel].join(" ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    return t.split(/\s+/).every(p => alvo.includes(p));
  });
}
function itemCasa(l) {
  const faltas = [temPin(l) ? "" : "sem pin", l.foto_path ? "" : "sem foto"].filter(Boolean);
  return `<button class="item-casa" data-casa="${l.id}">
    <span class="mini" style="color:${temPin(l) ? "var(--ouro2)" : "var(--alerta)"}">${I.pin}${l.foto_path ? `<img data-mini="${esc(l.foto_path)}" alt="" hidden>` : ""}</span>
    <span class="tx"><strong>${esc(l.nome_casa)}</strong><span class="muted pequeno">${esc(ondeFica(l))}</span>${faltas.length ? `<span>${faltas.map(f => `<span class="selo sem">${f}</span>`).join(" ")}</span>` : ""}</span>
  </button>`;
}
const FILTROS_CASAS = [
  ["todos", "Todos", () => true],
  ["compin", "Com pin", l => temPin(l)],
  ["faltafoto", "Com pin, falta foto", l => temPin(l) && !l.foto_path],
  ["sempin", "Sem pin", l => !temPin(l)],
  ["completos", "Pin e foto ok", l => temPin(l) && !!l.foto_path]
];
function telaCasas(c) {
  const naRegiao = l => !S.regiaoCasas || l.regiao === S.regiaoCasas;
  c.innerHTML = `<div class="cab junto"><div><h2>Clientes</h2><div class="muted">${S.locais.length} cadastrados · ${S.locais.filter(l => !temPin(l)).length} sem pin</div></div><button class="btn btn-ouro" id="nova">+ Novo cliente</button></div>
    <input id="busca" placeholder="Buscar cliente, caseiro, condomínio…" value="${esc(S.busca)}">
    <div class="chips" style="margin:10px 0 6px"><button class="chip ${!S.regiaoCasas ? "ativo" : ""}" data-rc="">Todas as regiões</button>${regioesEmUso().map(r => `<button class="chip ${S.regiaoCasas === r ? "ativo" : ""}" data-rc="${esc(r)}">${esc(r)} (${S.locais.filter(l => l.regiao === r).length})</button>`).join("")}</div>
    <div class="chips" style="margin:0 0 10px">${FILTROS_CASAS.map(([id, nome, f]) => `<button class="chip fina ${(S.filtroCasas || "todos") === id ? "ativo" : ""}" data-f="${id}">${nome} (${S.locais.filter(naRegiao).filter(f).length})</button>`).join("")}</div>
    <div id="lista-casas" class="lista"></div>`;
  const desenhar = () => {
    const filtro = FILTROS_CASAS.find(f => f[0] === S.filtroCasas) || FILTROS_CASAS[0];
    const lista = filtrarLocais(S.busca).filter(naRegiao).filter(filtro[2]);
    $("#lista-casas").innerHTML = lista.map(itemCasa).join("") || `<div class="vazio">${S.locais.length ? "Nenhum cliente encontrado." : "Nenhum cliente cadastrado ainda. Eles aparecem aqui conforme os motoristas cadastram nas entregas."}</div>`;
    $$("#lista-casas [data-casa]").forEach(b => b.onclick = () => detalheCasa(localPorId(Number(b.dataset.casa))));
    mostrarMiniaturas($("#lista-casas"));
  };
  $("#busca").oninput = e => { S.busca = e.target.value; desenhar(); };
  $$("[data-f]", c).forEach(b => b.onclick = () => { S.filtroCasas = b.dataset.f; render(); });
  $$("[data-rc]", c).forEach(b => b.onclick = () => { S.regiaoCasas = b.dataset.rc; render(); });
  mostrarChipAtivo(c);
  $("#nova").onclick = () => formCasa(null);
  desenhar();
}

// ================================================================ TELA: MONTAR ROTAS (admin)
function proximosDias() {
  // hoje + próximas terças e sextas (dias de entrega)
  const out = [hoje()];
  const d = new Date();
  for (let i = 1; out.length < 5 && i < 21; i++) {
    const x = new Date(d); x.setDate(d.getDate() + i);
    if ([2, 5].includes(x.getDay())) out.push(x.toLocaleDateString("sv"));
  }
  return out;
}
const motoristasAtivos = () => S.perfis.filter(p => p.ativo);

async function telaRotas(c) {
  const dias = proximosDias();
  c.innerHTML = `<div class="cab"><h2>Montar rotas</h2><input type="date" id="dia-r" value="${S.diaRotas}" style="width:auto"></div>
    <div class="chips" style="margin-bottom:12px">${dias.map(d => `<button class="chip ${d === S.diaRotas ? "ativo" : ""}" data-d="${d}">${d === hoje() ? "Hoje" : esc(fmtDia(d).split(",")[0])} ${d.slice(8, 10)}/${d.slice(5, 7)}</button>`).join("")}</div>
    <div id="lista-rotas" class="lista"><div class="vazio">Carregando…</div></div>
    <button class="btn btn-ouro btn-grande" id="nova-rota" style="margin-top:14px">+ Nova rota para ${esc(fmtDia(S.diaRotas))}</button>`;
  $("#dia-r").onchange = e => { S.diaRotas = e.target.value || hoje(); render(); };
  $$("[data-d]", c).forEach(b => b.onclick = () => { S.diaRotas = b.dataset.d; render(); });
  const rotas = await carregarRotas(S.diaRotas);
  $("#lista-rotas").innerHTML = rotas.map(r => {
    const feitas = r.paradas.filter(p => p.status !== "pendente").length;
    return `<div class="card"><div class="cab" style="margin:0"><div><h3>${esc(nomePerfil(r.motorista_id))}</h3><div class="muted">${r.paradas.length} parada(s) · ${feitas} feita(s)${r.obs ? " · " + esc(r.obs) : ""}</div></div>
      <div class="linha-btns"><button class="btn" data-editar="${r.id}">Editar</button></div></div></div>`;
  }).join("") || `<div class="vazio">Nenhuma rota neste dia.</div>`;
  $$("[data-editar]").forEach(b => b.onclick = () => editorRota(rotas.find(r => r.id === Number(b.dataset.editar))));
  $("#nova-rota").onclick = async () => {
    const { data, error } = await sb.from("rotas").insert({ data: S.diaRotas, motorista_id: null }).select("*, paradas(*)").single();
    if (error) return aviso("Erro: " + error.message);
    editorRota(data);
  };
}

function editorRota(r) {
  const opts = `<option value="">— escolher —</option>` + motoristasAtivos().map(p => `<option value="${p.id}" ${p.id === r.motorista_id ? "selected" : ""}>${esc(p.nome)}</option>`).join("");
  const painel = abrirPainel("Rota de " + fmtDia(r.data), `
    <div class="form">
      <div class="duas">
        <label>Motorista<select id="r-mot">${opts}</select></label>
        <label>Observação da rota<input id="r-obs" value="${esc(r.obs)}" placeholder="Ex.: sair 9h, carro da loja"></label>
      </div>
      <div class="gps-box">
        <strong>Adicionar parada</strong>
        <input id="r-busca" placeholder="Digite o cliente ou caseiro…" autocomplete="off">
        <div id="r-sug" class="lista"></div>
        <label>O que vai nesta entrega (itens, nota, valor a receber)<textarea id="r-pedido" placeholder="Ex.: 2 cx Chandon + 6 Casillero · NF 1234 · receber R$ 980 no Pix"></textarea></label>
      </div>
      <div id="r-paradas" class="lista"></div>
      <div class="linha-btns"><button class="btn btn-ruim" id="r-apagar">Apagar rota</button><button class="btn btn-ouro" id="r-pronto">Pronto</button></div>
    </div>`, () => render());

  const salvarRota = async campos => { const { error } = await sb.from("rotas").update(campos).eq("id", r.id); if (error) aviso("Erro: " + error.message); else Object.assign(r, campos); };
  $("#r-mot", painel).onchange = e => salvarRota({ motorista_id: e.target.value || null });
  $("#r-obs", painel).onchange = e => salvarRota({ obs: e.target.value.trim() || null });

  const desenharParadas = () => {
    r.paradas.sort((a, b) => a.ordem - b.ordem || a.id - b.id);
    $("#r-paradas", painel).innerHTML = r.paradas.map((p, i) => {
      const l = localPorId(p.local_id);
      return `<div class="card ${p.status}"><div class="card-topo"><div class="num">${i + 1}</div>
        <div style="flex:1;display:grid;gap:4px"><div class="titulo">${esc(l?.nome_casa || p.descricao)}</div>
        <div>${!l ? '<span class="selo sem">cliente novo: motorista cadastra na entrega</span>' : !temPin(l) ? '<span class="selo sem">sem pin</span>' : `<span class="muted pequeno">${esc([l.condominio, l.regiao].filter(Boolean).join(" · "))}</span>`}</div></div></div>
        <textarea data-pedido="${p.id}" placeholder="Itens / nota / valor">${esc(p.pedido)}</textarea>
        <div class="linha-btns"><button class="btn" data-sobe="${i}" ${i === 0 ? "disabled" : ""}>↑ Subir</button><button class="btn" data-desce="${i}" ${i === r.paradas.length - 1 ? "disabled" : ""}>↓ Descer</button><button class="btn btn-ruim" data-tira="${p.id}">Tirar</button></div></div>`;
    }).join("") || `<div class="vazio">Nenhuma parada ainda.</div>`;
    $$("[data-pedido]", painel).forEach(t => t.onchange = async () => {
      const p = r.paradas.find(x => x.id === Number(t.dataset.pedido));
      p.pedido = t.value.trim() || null;
      await sb.from("paradas").update({ pedido: p.pedido }).eq("id", p.id);
    });
    const trocar = async (i, j) => {
      const a = r.paradas[i], b = r.paradas[j];
      r.paradas[i] = b; r.paradas[j] = a;
      r.paradas.forEach((p, k) => p.ordem = k);
      desenharParadas();
      await Promise.all([sb.from("paradas").update({ ordem: a.ordem }).eq("id", a.id), sb.from("paradas").update({ ordem: b.ordem }).eq("id", b.id)]);
    };
    $$("[data-sobe]", painel).forEach(b => b.onclick = () => trocar(+b.dataset.sobe, +b.dataset.sobe - 1));
    $$("[data-desce]", painel).forEach(b => b.onclick = () => trocar(+b.dataset.desce, +b.dataset.desce + 1));
    $$("[data-tira]", painel).forEach(b => b.onclick = async () => {
      const id = Number(b.dataset.tira);
      const { error } = await sb.from("paradas").delete().eq("id", id);
      if (error) return aviso("Erro: " + error.message);
      r.paradas = r.paradas.filter(p => p.id !== id); desenharParadas();
    });
  };

  const adicionar = async ({ local_id = null, descricao = null }) => {
    const ordem = r.paradas.length ? Math.max(...r.paradas.map(p => p.ordem)) + 1 : 0;
    const pedido = $("#r-pedido", painel).value.trim() || null;
    const { data, error } = await sb.from("paradas").insert({ rota_id: r.id, local_id, descricao, pedido, ordem }).select().single();
    if (error) return aviso("Erro: " + error.message);
    r.paradas.push(data);
    $("#r-busca", painel).value = ""; $("#r-pedido", painel).value = ""; $("#r-sug", painel).innerHTML = "";
    desenharParadas(); aviso("Parada adicionada");
  };

  $("#r-busca", painel).oninput = e => {
    const q = e.target.value.trim();
    const sug = $("#r-sug", painel);
    if (!q) { sug.innerHTML = ""; return; }
    const achadas = filtrarLocais(q).slice(0, 6);
    sug.innerHTML = achadas.map(itemCasa).join("") +
      `<button class="item-casa" data-nova><span class="pin-ic" style="color:var(--alerta)">+</span><span class="tx"><strong>Cliente novo: "${esc(q)}"</strong><span class="muted pequeno">O motorista cadastra o pin quando chegar lá</span></span></button>`;
    $$("[data-casa]", sug).forEach(b => b.onclick = () => adicionar({ local_id: Number(b.dataset.casa) }));
    $("[data-nova]", sug).onclick = () => adicionar({ descricao: q });
  };
  $("#r-apagar", painel).onclick = async () => {
    if (!confirm("Apagar esta rota e todas as paradas dela?")) return;
    const { error } = await sb.from("rotas").delete().eq("id", r.id);
    if (error) return aviso("Erro: " + error.message);
    fecharPainel();
  };
  $("#r-pronto", painel).onclick = fecharPainel;
  desenharParadas();
}

// ================================================================ TELA: EQUIPE (admin)
function telaEquipe(c) {
  c.innerHTML = `<div class="cab"><div><h2>Equipe</h2><div class="muted">Motorista que saiu: desative. Ele perde o acesso, e tudo que cadastrou fica.</div></div></div>
    <div class="card"><table class="tabela"><tbody>${S.perfis.map(p => `<tr>
      <td><strong>${esc(p.nome)}</strong><br><span class="muted pequeno">usuário: ${esc(p.usuario)}</span></td>
      <td><select data-papel="${p.id}" ${p.id === S.perfil.id ? "disabled" : ""}><option value="motorista" ${p.papel === "motorista" ? "selected" : ""}>Motorista</option><option value="admin" ${p.papel === "admin" ? "selected" : ""}>Admin</option></select></td>
      <td style="text-align:right"><button class="btn ${p.ativo ? "" : "btn-ok"}" data-ativo="${p.id}" ${p.id === S.perfil.id ? "disabled" : ""}>${p.ativo ? "Desativar" : "Ativar"}</button></td></tr>`).join("")}</tbody></table></div>
    <form class="card form" id="f-novo" style="margin-top:14px">
      <h3>Cadastrar motorista</h3>
      <label>Nome<input name="nome" required placeholder="Ex.: Douglas"></label>
      <div class="duas">
        <label>Usuário (para entrar)<input name="usuario" required autocapitalize="none" pattern="[a-z0-9._\\-]+" placeholder="douglas" title="Só letras minúsculas, números, ponto ou traço"></label>
        <label>Senha (mín. 6)<input name="senha" required minlength="6"></label>
      </div>
      <button class="btn btn-ouro" type="submit">Cadastrar</button>
      <p class="muted pequeno" style="margin:0">Passe o usuário e a senha para o motorista. Ele entra no mesmo link do app.</p>
    </form>`;
  $$("[data-ativo]", c).forEach(b => b.onclick = async () => {
    const p = S.perfis.find(x => x.id === b.dataset.ativo);
    const { error } = await sb.from("perfis").update({ ativo: !p.ativo }).eq("id", p.id);
    if (error) return aviso("Erro: " + error.message);
    await carregarPerfis(); render();
  });
  $$("[data-papel]", c).forEach(s => s.onchange = async () => {
    const { error } = await sb.from("perfis").update({ papel: s.value }).eq("id", s.dataset.papel);
    if (error) return aviso("Erro: " + error.message);
    await carregarPerfis(); aviso("Salvo");
  });
  $("#f-novo", c).onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = $("button[type=submit]", f);
    const usuario = f.usuario.value.trim().toLowerCase();
    btn.disabled = true; btn.textContent = "Cadastrando…";
    // cliente separado, para não deslogar o admin
    const temp = createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: "vinde-temp" } });
    const { data, error } = await temp.auth.signUp({ email: `${usuario}@${CFG.DOMINIO_LOGIN}`, password: f.senha.value, options: { data: { nome: f.nome.value.trim() } } });
    btn.disabled = false; btn.textContent = "Cadastrar";
    if (error) return aviso(/registered|exists/i.test(error.message) ? "Esse usuário já existe." : "Erro: " + error.message, 5000);
    if (!data.user) return aviso("Não consegui criar. Confira no guia o passo de desligar a confirmação de e-mail.", 6000);
    const { error: e2 } = await sb.from("perfis").update({ ativo: true, nome: f.nome.value.trim() }).eq("id", data.user.id);
    if (e2) return aviso("Criado, mas não consegui ativar: " + e2.message, 5000);
    await carregarPerfis(); aviso(`${f.nome.value.trim()} cadastrado`); render();
  };
}

// ================================================================ LOGIN E INÍCIO
async function entrar(usuario, senha) {
  const email = usuario.includes("@") ? usuario : `${usuario.trim().toLowerCase()}@${CFG.DOMINIO_LOGIN}`;
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  if (error) throw new Error(/invalid/i.test(error.message) ? "Usuário ou senha errados." : error.message);
}

$("#form-login").onsubmit = async e => {
  e.preventDefault();
  const err = $("#login-erro"); err.hidden = true;
  const btn = $("button", e.target); btn.disabled = true; btn.textContent = "Entrando…";
  try { await entrar(e.target.usuario.value, e.target.senha.value); await iniciar(); }
  catch (x) { err.textContent = x.message; err.hidden = false; }
  btn.disabled = false; btn.textContent = "Entrar";
};
$("#btn-sair").onclick = async () => {
  if (fila.length && !confirm("Ainda tem envio guardado sem internet. Se sair agora pode perder. Sair mesmo?")) return;
  await sb.auth.signOut(); localStorage.removeItem("vinde_perfil"); location.reload();
};

let canal = null, recarregarTimer;
async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { $("#tela-login").hidden = false; $("#app").hidden = true; return; }
  let perfil = null;
  const { data, error } = await sb.from("perfis").select("*").eq("id", session.user.id).maybeSingle();
  if (error && ehErroDeRede(error)) perfil = lerCache("perfil", null);
  else perfil = data;
  if (!perfil || !perfil.ativo) {
    await sb.auth.signOut();
    $("#tela-login").hidden = false; $("#app").hidden = true;
    const err = $("#login-erro"); err.textContent = "Seu acesso está desativado. Fale com o Gustavo."; err.hidden = false;
    return;
  }
  S.perfil = perfil; gravarCache("perfil", perfil);
  $("#tela-login").hidden = true; $("#app").hidden = false;
  $("#nome-usuario").textContent = perfil.nome;
  await Promise.all([carregarPerfis(), carregarLocais()]);
  render();
  enviarFila();
  // Atualiza sozinho quando alguém confirma entrega ou cadastra casa
  if (!canal) {
    canal = sb.channel("mudancas")
      .on("postgres_changes", { event: "*", schema: "public", table: "paradas" }, agendarRecarga)
      .on("postgres_changes", { event: "*", schema: "public", table: "locais" }, agendarRecarga)
      .subscribe();
  }
}
function agendarRecarga() {
  clearTimeout(recarregarTimer);
  recarregarTimer = setTimeout(async () => {
    if (!$("#painel").hidden) return; // não atrapalha quem está preenchendo
    await carregarLocais();
    if (S.aba === "hoje" || S.aba === "casas") render();
  }, 1500);
}

if (!CFG.SUPABASE_URL || CFG.SUPABASE_URL.includes("COLE-AQUI")) {
  document.body.innerHTML = `<div class="login"><div class="login-box"><h1>Falta configurar</h1><p class="muted">Abra o arquivo <b>config.js</b> e cole a URL e a chave do seu projeto Supabase.</p></div></div>`;
} else {
  iniciar();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { });
}
