'use strict';
// PADRÕES CONSPIRACIONISTAS — versão NUVEM (GitHub Actions + Telegram).
// Uso: node src/main.js scan | comandos | resumo      (DRY_RUN=1 não envia nada ao Telegram)
// Segredos só por variável de ambiente (GitHub Secrets): TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, GEMINI_API_KEY (opcional).
const fs = require('fs');
const path = require('path');
const U = require('./util');
const { etiquetar, porId } = require('./temas');
const B = require('./busca');
const F = require('./feeds');

const DIR = path.join(__dirname, '..', 'data');
const ESTADO = path.join(DIR, 'state.json');
const CMD = path.join(DIR, 'cmd.json');
const DRY = process.env.DRY_RUN === '1';
const TOKEN = process.env.TELEGRAM_TOKEN || '';
const CHAT = String(process.env.TELEGRAM_CHAT_ID || '');
const GEMINI = process.env.GEMINI_API_KEY || '';
const MODELO = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const DIAS = 7;           // memória curta: só 7 dias (o painel do PC guarda tudo)
const MAX_ALERTAS = 6;    // por varredura, para não inundar o grupo

const agora = () => Date.now();
const lerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ---------------- estado ----------------
function carregar() {
  const s = lerJson(ESTADO, {});
  const S = Object.assign({ itens: [], vistos: {}, offset: 0, vigiar: [], alertaPalavra: {}, resumoDia: '', falhas: {}, ultimaVarredura: 0 }, s);
  S.itens = S.itens.filter(F.aceita);   // site desligado ou palavra bloqueada sai também do que já estava guardado
  return S;
}
function salvar(S) {
  const corte = agora() - DIAS * 864e5;
  // economiza espaço no git: notícia comum fica 2 dias; sinal 🔴 ou repetida fica 7
  const vivos = S.itens.filter(i => i.t >= ((i.vm || i.n > 1) ? corte : agora() - 2 * 864e5));
  const bons = vivos.filter(i => i.vm || i.n > 1), comuns = vivos.filter(i => !(i.vm || i.n > 1));
  S.itens = [...bons.slice(-2500), ...comuns.slice(-1500)].sort((a, b) => a.t - b.t);
  for (const k of Object.keys(S.vistos)) if (S.vistos[k] < corte) delete S.vistos[k];
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(ESTADO, JSON.stringify(S));
}

const MENU_F = path.join(DIR, 'menu.json');
let M = { menu: {}, num: {} };
function carregarMenu() { M = Object.assign({ menu: {}, num: {} }, lerJson(MENU_F, {})); }
function salvarMenu() { if (DRY) return; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(MENU_F, JSON.stringify(M)); }
const FILA_F = path.join(DIR, 'fila.json');
const FILA = {};   // chat -> itens achados e ainda não enviados (sobrevive entre as rodadas do GitHub)
function carregarFila(S) {
  const j = lerJson(FILA_F, {}); const corte = agora() - 3 * 864e5;
  for (const [chat, l] of Object.entries(j)) { FILA[chat] = (l || []).filter(i => i.t > corte && F.aceita(i)); }
  if (S) for (const l of Object.values(FILA)) for (const i of l) { if (!S.itens.some(x => x.id === i.id)) { Object.defineProperty(i, '_s', { value: new Set(U.tokens(i.titulo)), enumerable: false, writable: true }); S.itens.push(i); } S.vistos[i.id] = i.t; }
}
function salvarFila() { if (DRY) return; fs.mkdirSync(DIR, { recursive: true }); const o = {}; for (const [c, l] of Object.entries(FILA)) if (l.length) o[c] = l; fs.writeFileSync(FILA_F, JSON.stringify(o)); }
const idsNaFila = () => new Set(Object.values(FILA).flat().map(i => i.id));
let C = { offset: 0, vigiar: [] };
function carregarCmd(S) { C = Object.assign({ offset: 0, vigiar: [] }, lerJson(CMD, {})); if (!C.offset && S.offset) C.offset = S.offset; if (!C.vigiar.length && S.vigiar && S.vigiar.length) C.vigiar = S.vigiar; }
function salvarCmd() { if (DRY) return; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(CMD, JSON.stringify(C)); }

// ---------------- Telegram ----------------
async function tg(metodo, corpo) {
  if (DRY || !TOKEN) { console.log('[DRY]', metodo, JSON.stringify(corpo).slice(0, 300)); return { ok: true, result: [] }; }
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, corpo, { _r: undefined })) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok && j.error_code === 429 && !corpo._r) { await new Promise(r2 => setTimeout(r2, ((j.parameters && j.parameters.retry_after) || 5) * 1000 + 500)); return tg(metodo, Object.assign({}, corpo, { _r: 1 })); }
  if (!j.ok) console.error('Telegram', metodo, j.error_code, j.description);
  return j;
}
async function enviar(chat, html) {
  const partes = []; let resto = html;
  while (resto.length > 3900) { let k = resto.lastIndexOf('\n', 3900); if (k < 500) k = 3900; partes.push(resto.slice(0, k)); resto = resto.slice(k); }
  partes.push(resto);
  for (const p of partes) await tg('sendMessage', { chat_id: chat, text: p, parse_mode: 'HTML', disable_web_page_preview: true });
}

// ---------------- coleta ----------------
async function lerFonte(f) {
  const r = await U.baixar(f.u, { timeout: 12000 });
  const xml = U.decodificar(r.buf, r.tipo);
  if (!/<(rss|feed|urlset|rdf:RDF|channel)\b/i.test(xml.slice(0, 4000))) throw new Error('não é feed');
  return U.parseFeed(xml);
}

const POR_H = new Map();
function juntar(o, fonte) { if (!o.fontes.includes(fonte.n)) { o.fontes.push(fonte.n); o.n = o.fontes.length; } }
function ingerir(S, fonte, it) {
  let s = F.siteDe({ url: fonte.u, s: fonte.s });
  if (fonte.gn) {   // busca por cidade: o site de verdade vem na etiqueta <source>; só vale se a cidade está no título
    if (it.fonteNome) it = Object.assign({}, it, { titulo: it.titulo.replace(/\s+[-–]\s+[^-–]+$/, '') });
    if (fonte.m && !new RegExp(fonte.m).test(U.norm(it.titulo))) return null;
    if (/previs[aã]o do tempo hoje/i.test(it.titulo)) return null;
    s = F.host(it.fonteUrl) || s; fonte = Object.assign({}, fonte, { n: it.fonteNome || fonte.n });
  }
  if (!F.aceita({ s, gn: fonte.gn, titulo: it.titulo })) return null;
  const t = it.data ? Date.parse(it.data) : agora();
  if (t < agora() - 3 * 864e5) return null;                       // só últimos 3 dias
  if (U.PROMO_TITULO.test(it.titulo)) return null;                 // sem venda/inscrição/cupom
  const url = U.canonUrl(it.link); const vk = U.id12(url); if (S.vistos[vk]) return null; S.vistos[vk] = t;
  const resumo = U.limpaPromo(it.resumo || '').slice(0, 500);
  const toks = U.tokens(it.titulo); if (toks.length < 3) return null;
  const sh = U.simhash(toks);
  // anti-repetição: mesma história de vários sites = 1 cartão
  const ex = POR_H.get(sh);
  if (ex) { juntar(ex, fonte); return null; }
  const A = new Set(toks);
  for (let k = S.itens.length - 1; k >= 0; k--) {
    const o = S.itens[k];
    if (U.hamming(sh, o.h) <= 4) { juntar(o, fonte); return null; }
    let B = o._s; if (!B) { B = new Set(U.tokens(o.titulo)); Object.defineProperty(o, '_s', { value: B, enumerable: false }); }
    let inter = 0; for (const x of A) if (B.has(x)) inter++;
    if (inter >= 3 && inter / (A.size + B.size - inter) >= 0.7) { juntar(o, fonte); return null; }
  }
  const et = etiquetar([it.titulo, resumo]);
  const novo = { id: vk, t, titulo: it.titulo, url: it.link, img: (it.img && it.img.length < 300) ? it.img : '', resumo, h: sh, i: fonte.i, fontes: [fonte.n], n: 1, tem: et.tem.slice(0, 3), ter: et.ter, vm: et.vm, gl: et.gl, forte: et.fortes, alertado: false, s };
  if (fonte.gn) novo.gn = 1; if (fonte.g === 'regiao') novo.reg = 1;
  Object.defineProperty(novo, '_s', { value: A, enumerable: false }); S.itens.push(novo); POR_H.set(sh, novo); return novo;
}

async function varrer(S) {
  const fontes = F.ativas();
  for (const o of S.itens) POR_H.set(o.h, o);
  let ok = 0, falhou = 0, novos = 0; const fila = fontes.slice(); const falhas = {};
  const trab = async () => {
    for (let f; (f = fila.pop());) {
      try { const its = await lerFonte(f); ok++; for (const it of its.slice(0, 30)) if (ingerir(S, f, it)) novos++; delete S.falhas[f.u]; }
      catch (e) { falhou++; S.falhas[f.u] = (S.falhas[f.u] || 0) + 1; falhas[f.n] = String(e.message || e).slice(0, 60); }
    }
  };
  await Promise.all(Array.from({ length: 16 }, trab));
  S.ultimaVarredura = agora();
  console.log(`varredura: ${fontes.length} fontes, ${ok} ok, ${falhou} falharam, ${novos} novas notícias`);
  return { total: fontes.length, ok, falhou, novos };
}

// ---------------- alertas ----------------
const link = i => `<a href="${esc(i.url)}">${esc(i.titulo)}</a>`;
const selo = i => (i.vm ? '🔴 ' : '') + (i.reg ? '📍 ' : '') + (i.n > 1 ? `[${i.n} sites] ` : '');
function nomeTemas(i) { return i.tem.map(id => porId[id] ? porId[id].pt : '').filter(Boolean).join(', '); }

const LOTE = 50;   // matérias por lote (o ciclo manda lote após lote sozinho até a fila acabar)
const espera = ms => new Promise(r => setTimeout(r, ms));
const RUIM = /whatsapp|logo|icon|sprite|avatar|placeholder|pixel|\.svg|\.gif/i;
async function fotoDe(i) {
  if (i.img && !RUIM.test(i.img)) return i.img;
  if (i.gn) return '';   // link da busca do Google: a página só redireciona, não tem foto da matéria
  try { const r = await U.baixar(i.url, { timeout: 8000 }); const m = U.metaImg(U.decodificar(r.buf, r.tipo)); return /^https?:/i.test(m) && !RUIM.test(m) ? m : ''; } catch { return ''; }
}
// destaque "bater o olho": termos conspiracionais = 🔴 + negrito; siglas, números e dinheiro = negrito (Telegram não tem texto colorido)
const escRe = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function negrito(txt, termos = [], vermelho = true) {
  const t = esc(txt || ''); const lista = [...new Set(termos.map(x => String(x).replace(/^👍 /, '')).filter(x => x.length >= 3))].sort((a, b) => b.length - a.length);
  const ci = x => [...x].map(ch => ch.toLowerCase() !== ch.toUpperCase() ? `[${ch.toLowerCase()}${ch.toUpperCase()}]` : escRe(ch)).join('');
  const gen = ['R\\$\\s?[\\d.,]+(?:\\s?(?:mil|milh[õo]es|bilh[õo]es|bi|mi))?', '\\d+(?:[.,]\\d+)?\\s?%', '(?<![\\p{L}\\d])(?!FATO|SINAL|HIPÓTESE)[A-ZÁÉÍÓÚ]{3,}(?![\\p{L}\\d])', '\\b(?:19|20)\\d\\d\\b'];
  const letras = (txt || '').replace(/[^A-Za-zÀ-ú]/g, ''); const gritado = letras.length > 12 && (letras.replace(/[^A-ZÀ-Ý]/g, '').length / letras.length) > 0.6;   // texto TODO EM MAIÚSCULAS: não destaca siglas
  if (gritado) gen.splice(2, 1);
  const alt = [...lista.map(x => '(?<![\\p{L}\\d])' + ci(esc(x)) + '(?![\\p{L}\\d])'), ...gen];
  const set = new Set(lista.map(x => esc(x).toLowerCase()));
  return t.replace(new RegExp(alt.join('|'), 'gu'), m => (vermelho && set.has(m.toLowerCase()) ? '🔴<b>' : '<b>') + m + '</b>');
}
const CAB = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9 ,()\/?\-]{4,40}$/;
function formatarAnalise(txt, termos) {
  return String(txt).split('\n').map(l => { const k = l.trim(); if (CAB.test(k)) return '<b>' + esc(k) + '</b>'; return negrito(l, termos).replace(/(FATO)/g, '✅ <b>$1</b>').replace(/(SINAL)/g, '🟠 <b>$1</b>').replace(/(HIPÓTESE)/g, '💭 <b>$1</b>'); }).join('\n');
}
// resumo de verdade: frases COMPLETAS (nunca cortadas no meio); a IA resume e traduz em lote, sem IA pega as primeiras frases inteiras
function fraseCompleta(t, max = 240) {
  const fr = String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/).filter(Boolean); let out = '';
  for (const f of fr) { if ((out + ' ' + f).trim().length > max) break; out = (out + ' ' + f).trim(); }
  if (out) return out;
  const x = fr[0] || ''; if (x.length <= max) return x;
  const cut = x.lastIndexOf(' ', max - 1); return x.slice(0, cut > 40 ? cut : max).replace(/[,;:\s]+$/, '') + '…';
}
async function resumirLote(itens) {
  const alvo = itens.filter(i => !i.res && (i.resumo || '').length > 20);
  for (let k = 0; k < alvo.length; k += 15) {
    const grupo = alvo.slice(k, k + 15);
    try {
      const r = await gemini('Resuma cada notícia abaixo em 1 ou 2 FRASES COMPLETAS em português do Brasil (máximo 230 caracteres), dizendo o que aconteceu. Nunca corte uma frase no meio. Não invente nada que não esteja no texto. Se estiver em outro idioma, traduza. Responda UMA linha por notícia, no formato "N|resumo", sem mais nada.\n\n' + grupo.map((i, n) => `${n + 1}|${i.titulo} — ${i.resumo}`).join('\n'));
      for (const l of r.split('\n')) { const m = /^\s*(\d+)\s*[|:.)\-]\s*(.+)$/.exec(l); if (m && grupo[m[1] - 1]) { const t = m[2].trim(); if (t.length > 20 && /[.!?…"”)]$/.test(t)) grupo[m[1] - 1].res = t.slice(0, 320); } }
    } catch (e) { console.error('resumo IA:', String(e.message).slice(0, 120)); }
  }
  for (const i of itens) if (!i.res) i.res = fraseCompleta(i.resumo, 240);
}
const dataBR = t => { const d = new Date(t - 3 * 36e5).toISOString(); return d.slice(8, 10) + '/' + d.slice(5, 7) + ' ' + d.slice(11, 16); };
const quem = i => `<i>📅 ${dataBR(i.t)} · ${esc(i.fontes[0])}${i.n > 1 ? ' +' + (i.n - 1) + ' sites' : ''}</i>`;
function porque(i) {
  if (!i.vm) return '';
  const t = i.tem.map(id => porId[id]).filter(Boolean)[0];
  const termos = i.ter.slice(0, 4).join(', ');
  return `🔴 <b>CONSPIRACIONAL — por quê:</b> ${termos ? 'cita <b>' + esc(termos) + '</b>' : 'aparece junto de temas globais'}${t ? ` · tema: ${esc(t.pt)}${t.linha ? ' — ' + esc(String(t.linha).slice(0, 130)) : ''}` : ''}${i.gl ? ' · ligado a ' + esc(i.gl) : ''}. <i>Parecido não é confirmado.</i>\n`;
}
async function cartao(chat, i, n) {
  if (!ehPt(i) && !i.tituloPt) await titulosPt([i]);
  const tit = i.tituloPt || i.titulo;
  const legenda = `${n ? '<b>#' + n + '</b> ' : ''}${i.vm ? '🔴 ' : ''}${i.reg ? '📍 ' : ''}${i.n > 1 ? `[${i.n} sites] ` : ''}${negrito(tit, i.ter)}${i.tituloPt ? ' 🌐' : ''}\n${i.tituloPt ? '<i>' + esc(i.titulo.slice(0, 120)) + '</i>\n' : ''}${porque(i)}${(i.res || i.resumo) ? negrito(i.res || fraseCompleta(i.resumo, 240), i.ter) + '\n' : ''}${nomeTemas(i) && !i.vm ? '🏷 ' + esc(nomeTemas(i)) + '\n' : ''}${quem(i)}`.slice(0, 1000);
  const botoes = { inline_keyboard: [[...(i.gn ? [] : [{ text: '📖 Ler aqui', callback_data: 'ler:' + i.id }]), { text: '🕵️ Investigar', callback_data: 'inv:' + i.id }], [{ text: '🔗 Site original', url: i.url }, { text: '🚫 Tirar este site', callback_data: 'fx:' + i.id + ':' + F.kid(F.siteDe(i)) }]] };
  marcarEnviado(i);
  const foto = await fotoDe(i);
  if (foto) { const r = await tg('sendPhoto', { chat_id: chat, photo: foto, caption: legenda, parse_mode: 'HTML', reply_markup: botoes }); if (r.ok) return; }
  await tg('sendMessage', { chat_id: chat, text: legenda, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: botoes });
}
const jaEnviado = i => i.alertado || (C.enviados || []).includes(i.id);
function marcarEnviado(i) { i.alertado = true; C.enviados = C.enviados || []; if (!C.enviados.includes(i.id)) C.enviados.push(i.id); C.enviados = C.enviados.slice(-800); }

async function alertas(S) {
  if (!CHAT) return;
  const jaEnv = new Set([...(C.enviados || []), ...idsNaFila()]);
  const novos = S.itens.filter(i => !i.alertado && !jaEnv.has(i.id) && i.t > agora() - 864e5);
  const sinais = novos.filter(i => i.vm).sort((a, b) => (b.forte + b.n) - (a.forte + a.n)).slice(0, 6);
  const resto = novos.filter(i => !i.vm).sort((a, b) => (b.n * 2 + (b.reg ? 4 : 0) + (b.img ? 1 : 0)) - (a.n * 2 + (a.reg ? 4 : 0) + (a.img ? 1 : 0))).slice(0, MAX_ALERTAS - sinais.length);
  S.alertH = S.alertH || [];
  const escolhidos = [];
  for (const i of [...sinais, ...resto]) {     // mesma história com títulos diferentes = 1 só aviso
    const t = new Set(U.tokens(i.titulo));
    const parecido = escolhidos.some(o => { const B = new Set(U.tokens(o.titulo)); let x = 0; for (const w of t) if (B.has(w)) x++; return U.hamming(i.h, o.h) <= 8 || x / (t.size + B.size - x) >= 0.45; }) || S.alertH.some(h => U.hamming(i.h, h) <= 6);
    if (!parecido) escolhidos.push(i);
  }
  const envio = escolhidos.slice(0, MAX_ALERTAS);
  for (const i of envio) S.alertH.push(i.h); S.alertH = S.alertH.slice(-400);
  if (envio.length) numerar(CHAT, envio);
  await enviar(CHAT, `🆕 <b>${novos.length} notícias novas</b> — ${envio.length} destaques abaixo\n<i>Parecido não é confirmado — confira a fonte. Toque em 🕵️ ou escreva “#2” para investigar.</i>`);
  let n = 0; for (const i of envio) { await cartao(CHAT, i, ++n); await espera(DRY ? 0 : 3500); }
  if (envio.length) await renovarMenu(CHAT);
  for (const i of novos) i.alertado = true;
  // palavras vigiadas: no máximo 1 aviso por hora por palavra
  for (const p of C.vigiar) {
    const np = U.norm(p); if ((S.alertaPalavra[p] || 0) > agora() - 36e5) continue;
    const ach = S.itens.filter(i => i.t > (S.alertaPalavra[p] || agora() - 36e5) && (' ' + U.norm(i.titulo + ' ' + i.resumo) + ' ').includes(' ' + np)).slice(0, 5);
    if (!ach.length) continue;
    S.alertaPalavra[p] = agora();
    await enviar(CHAT, `🔔 <b>${esc(p)}</b> — ${ach.length} novidade(s)\n\n` + ach.map(i => `${selo(i)}${link(i)}`).join('\n'));
  }
}

// ---------------- resumo do dia (IA gratuita na nuvem, opcional) ----------------
// várias IAs grátis em cadeia: usa a primeira que responder. Com chave (grátis nos sites) é estável; sem chave só as "públicas" (limitadas).
const PROV = [
  { n: 'Gemini', k: 'GEMINI_API_KEY', gem: true },
  { n: 'Groq', k: 'GROQ_API_KEY', url: 'https://api.groq.com/openai/v1/chat/completions', models: ['llama-3.3-70b-versatile'] },
  { n: 'Cerebras', k: 'CEREBRAS_API_KEY', url: 'https://api.cerebras.ai/v1/chat/completions', models: ['llama-3.3-70b'] },
  { n: 'OpenRouter', k: 'OPENROUTER_API_KEY', url: 'https://openrouter.ai/api/v1/chat/completions', models: ['meta-llama/llama-3.3-70b-instruct:free', 'deepseek/deepseek-chat-v3-0324:free'] },
  { n: 'Mistral', k: 'MISTRAL_API_KEY', url: 'https://api.mistral.ai/v1/chat/completions', models: ['mistral-small-latest'] },
  { n: 'OpenCode', k: 'OPENCODE_API_KEY', pub: 'public', url: 'https://opencode.ai/zen/v1/chat/completions', models: ['big-pickle', 'deepseek-v4.1-flash-free', 'mimo-v2.6-flash-free'] },
  { n: 'Pollinations', pub: '', url: 'https://text.pollinations.ai/openai', models: ['openai-fast'] }
];
const KEYED = PROV.some(p => process.env[p.k]);
let IA_ULTIMA = '';
async function chamar(p, key, prompt, modelo) {
  const ctl = AbortSignal.timeout(25000);
  if (p.gem) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, { method: 'POST', signal: ctl, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3 } }) });
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
    return (j.candidates?.[0]?.content?.parts || []).map(x => x.text).join('').trim();
  }
  const r = await fetch(p.url, { method: 'POST', signal: ctl, headers: { 'content-type': 'application/json', ...(key ? { authorization: 'Bearer ' + key } : {}) }, body: JSON.stringify({ model: modelo, temperature: 0.3, messages: [{ role: 'user', content: prompt }] }) });
  const j = await r.json().catch(() => ({})); const t = j.choices?.[0]?.message?.content;
  if (!r.ok || !t) throw new Error((j.error && (j.error.message || j.error.type)) || 'HTTP ' + r.status);
  return String(t).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}
async function gemini(prompt) {   // (nome mantido) = pergunta à primeira IA que responder
  const erros = [];
  for (const p of PROV) {
    const key = process.env[p.k] || p.pub; if (key === undefined) continue;
    for (const m of p.models || [null]) {
      try { const t = await chamar(p, key, prompt, m); if (t && t.length > 5) { IA_ULTIMA = p.n; return t; } } catch (e) { erros.push(p.n + ': ' + String(e.message).slice(0, 60)); }
    }
  }
  throw new Error('nenhuma IA respondeu — ' + erros.slice(0, 4).join(' | '));
}

function topo(S, n, horas = 24) {
  return S.itens.filter(i => i.t > agora() - horas * 36e5)
    .sort((a, b) => ((b.vm ? 3 : 0) + b.n * 2 + b.forte) - ((a.vm ? 3 : 0) + a.n * 2 + a.forte)).slice(0, n);
}

async function resumoDoDia(S, forcar) {
  const dia = new Date(agora() - 3 * 36e5).toISOString().slice(0, 10); // dia em Brasília
  if (!forcar && S.resumoDia === dia) return;
  const lista = topo(S, 12); if (!lista.length || !CHAT) return;
  let corpo = '';
  {
    try {
      const base = lista.map((i, k) => `${k + 1}. [${i.n} sites${i.vm ? ', ligado aos temas' : ''}] ${i.titulo} — ${i.resumo.slice(0, 200)} (idioma ${i.i})`).join('\n');
      corpo = await gemini(`Você escreve para leigos, em português do Brasil, simples e objetivo. Com as notícias abaixo faça:\n1) RESUMO DO DIA (5 a 8 linhas).\n2) O QUE SE REPETE (padrões entre as notícias).\n3) ANÁLISE PREDITIVA: o que pode acontecer nos próximos dias/semanas, marcando sempre HIPÓTESE (nunca como fato).\nRegras: separe FATO (o que a fonte disse), SINAL (repetido por fontes independentes) e HIPÓTESE (interpretação). Não invente nada: se faltar prova, escreva "não encontrado". Sem propaganda, sem links de venda.\n\nNOTÍCIAS:\n${base}`);
    } catch (e) { console.error('IA falhou:', e.message); }
  }
  if (!corpo) corpo = '(nenhuma IA respondeu nesta rodada — lista objetiva)\n' + lista.map(i => `• ${i.titulo}`).join('\n');
  const fontes = lista.map(i => `${selo(i)}${link(i)}`).join('\n');
  await enviar(CHAT, `📰 <b>Resumo do dia — ${dia}</b>\n\n${esc(corpo)}\n\n<b>Provas (links originais):</b>\n${fontes}`);
  S.resumoDia = dia;
  await enviarAudio(CHAT, corpo, '🎧 Resumo do dia');
}

// ---------------- tradução (grátis; Gemini se houver chave, senão Google gtx) ----------------
const CACHE_TR = new Map();
async function traduzirLote(lista) {
  const out = lista.slice(); const pend = [];
  lista.forEach((t, k) => { if (CACHE_TR.has(t)) out[k] = CACHE_TR.get(t); else pend.push(k); });
  if (!pend.length) return out;
  const junto = pend.map(k => lista[k].replace(/\n/g, ' ')).join('\n');
  let res = null;
  try {
    if (KEYED) { const r = await gemini('Traduza cada linha para português do Brasil, mantendo exatamente uma linha por linha, sem comentários:\n' + junto); res = r.split('\n'); }
    else { const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=' + encodeURIComponent(junto)); const j = await r.json(); res = j[0].map(x => x[0]).join('').split('\n'); }
  } catch (e) { console.error('tradução falhou:', e.message); }
  if (!res || res.length !== pend.length) {   // plano B: MyMemory, linha a linha (limite pequeno)
    res = [];
    for (const k of pend.slice(0, 8)) { try { const r = await fetch('https://api.mymemory.translated.net/get?langpair=en|pt-BR&q=' + encodeURIComponent(lista[k].slice(0, 300))); const j = await r.json(); const t = j.responseData && j.responseData.translatedText; res.push(t && !/MYMEMORY|QUERY LENGTH/i.test(t) ? t : ''); } catch { res.push(''); } }
    pend.slice(0, res.length).forEach((k, n) => { if (res[n]) { out[k] = res[n]; CACHE_TR.set(lista[k], res[n]); } });
    return out;
  }
  if (res && res.length === pend.length) pend.forEach((k, n) => { const t = res[n].trim(); if (t) { out[k] = t; CACHE_TR.set(lista[k], t); } });
  return out;
}
const ehPt = i => !i.i || i.i === 'pt';
async function titulosPt(itens) { const alvo = itens.filter(i => !ehPt(i)); if (alvo.length) { const tr = await traduzirLote(alvo.map(i => i.titulo)); alvo.forEach((i, k) => { i.tituloPt = tr[k]; }); } }

// ---------------- áudio (edge-tts, grátis, voz neural pt-BR) ----------------
const { spawnSync } = require('child_process');
function tts(texto) {
  const limpo = String(texto).replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 3500);
  if (!limpo) return null;
  const tmp = path.join(process.env.RUNNER_TEMP || require('os').tmpdir(), 'padroes_' + Date.now());
  fs.writeFileSync(tmp + '.txt', limpo); const mp3 = tmp + '.mp3';
  const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const r = spawnSync(py, ['-m', 'edge_tts', '--voice', process.env.VOZ || 'pt-BR-AntonioNeural', '--file', tmp + '.txt', '--write-media', mp3], { timeout: 120000 });
  return r.status === 0 && fs.existsSync(mp3) ? mp3 : (console.error('edge-tts falhou', String(r.stderr || '').slice(0, 200)), null);
}
async function enviarAudio(chat, texto, legenda) {
  if (DRY || !TOKEN) { console.log('[DRY] audio', String(texto).slice(0, 80)); return; }
  const mp3 = tts(texto); if (!mp3) { await enviar(chat, '🎧 Não consegui gerar o áudio agora.'); return; }
  const f = new FormData(); f.append('chat_id', chat); f.append('caption', legenda || '🎧'); f.append('title', 'Padrões'); f.append('audio', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), 'padroes.mp3');
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendAudio`, { method: 'POST', body: f }); const j = await r.json().catch(() => ({})); if (!j.ok) console.error('sendAudio', j.description);
}

// ---------------- botões ----------------
const MENU = [
  [{ text: '🆕 1h', callback_data: 'ult:1' }, { text: '3h', callback_data: 'ult:3' }, { text: '6h', callback_data: 'ult:6' }, { text: '24h', callback_data: 'ult:24' }],
  [{ text: '🔴 Sinais', callback_data: 'sin' }, { text: '🔎 Buscar novas agora', callback_data: 'agora' }],
  [{ text: '🎧 Áudio do resumo', callback_data: 'aud' }, { text: '🕵️ Investigar', callback_data: 'inv' }],
  [{ text: '⚙️ Meus sites (ligar / desligar)', callback_data: 'fm:novo' }]
];
const teclado = extra => ({ inline_keyboard: [...(extra ? [extra] : []), ...MENU] });
const pontuacao = i => (i.vm ? 3 : 0) + (i.reg ? 4 : 0) + i.n * 2 + i.forte + (i.img ? 0.5 : 0);
async function renovarMenu(chat, extra, texto) {   // apaga o menu velho e abre um novo no fim (economiza mensagens)
  const velho = M.menu[chat]; if (velho && !DRY) await tg('deleteMessage', { chat_id: chat, message_id: velho });
  const r = await tg('sendMessage', { chat_id: chat, text: texto || '📋 O que mais?', reply_markup: teclado(extra) });
  if (r.result && r.result.message_id) M.menu[chat] = r.result.message_id; salvarMenu();
}
function numerar(chat, itens) { M.num[chat] = itens.map(i => i.id); }
const hhmm = () => new Date(agora() - 3 * 36e5).toISOString().slice(11, 16) + ' (Brasília)';

async function ultimas(chat, H) {
  const todas = S_.itens.filter(i => i.t > agora() - H * 36e5);
  const l = todas.filter(i => !jaEnviado(i)).sort((a, b) => pontuacao(b) - pontuacao(a));   // nunca repete o que já foi enviado
  const lote = l.slice(0, LOTE);
  if (!lote.length) { await enviar(chat, `Nas últimas ${H}h há ${todas.length} notícias, mas todas já foram enviadas aqui. Toque em 🔎 Buscar novas agora ou escolha um período maior.`); await renovarMenu(chat); return; }
  await resumirLote(lote); numerar(chat, lote);
  await enviar(chat, `🆕 <b>Últimas ${H}h</b> — ${l.length} ainda não enviadas (${l.filter(i => i.vm).length} 🔴) · ${hhmm()}\n<i>Toque em 🕵️ ou escreva “#2” para investigar.</i>`);
  let n = 0; for (const i of lote) { await cartao(chat, i, ++n); await espera(DRY ? 0 : 3000); }
  await renovarMenu(chat, l.length > LOTE ? [{ text: `➕ Mais ${Math.min(LOTE, l.length - LOTE)} (restam ${l.length - LOTE})`, callback_data: 'ult:' + H }] : null);
}

async function buscarAgora(chat, auto) {
  if (!auto) await enviar(chat, '🔎 Lendo todas as fontes agora… (cerca de 1 minuto)');
  const fontes = F.ativas();
  const novos = []; const fila = fontes.slice();
  await Promise.all(Array.from({ length: 20 }, async () => { for (let f; (f = fila.pop());) { try { for (const it of (await lerFonte(f)).slice(0, 20)) { const n = ingerir(S_, f, it); if (n) novos.push(n); } } catch {} } }));
  FILA[chat] = (FILA[chat] || []).filter(i => !jaEnviado(i)).concat(novos).sort((a, b) => pontuacao(b) - pontuacao(a)); salvarFila();
  if (!FILA[chat].length) { if (!auto) { await enviar(chat, 'Nada novo nas fontes agora — tudo o que apareceu já foi mostrado.'); await renovarMenu(chat); } return; }
  if (C.ciclo && C.ciclo.ativo) {   // já tem ciclo rodando: só entra na fila dele
    C.ciclo.total += novos.length; salvarCmd();
    if (!auto) await enviar(chat, `🔎 <b>${novos.length} matérias novas</b> entraram na fila do ciclo #${C.ciclo.n} · <b>${FILA[chat].length} na fila</b> — continuo sozinho.`);
    return;
  }
  iniciarCiclo(chat, FILA[chat].length);
  await enviar(chat, `🔄 <b>Novo ciclo #${C.ciclo.n} começou</b>\n🔎 <b>${novos.length} matérias novas</b> achadas · <b>${FILA[chat].length} na fila</b> — mando de ${LOTE} em ${LOTE} sozinho, sem precisar tocar em nada, até acabar o ciclo.`);
}
function iniciarCiclo(chat, total) { C.ciclo = { ativo: true, n: ((C.ciclo && C.ciclo.n) || 0) + 1, enviadas: 0, total, chat: String(chat), ini: agora() }; salvarCmd(); }
// manda UM lote (até LOTE) e devolve quantos cartões saíram; erro em 1 cartão nunca para o ciclo; passou do limite de tempo, o resto volta à fila e o próximo job continua
async function enviarLote(chat, limite) {
  FILA[chat] = (FILA[chat] || []).filter(i => !jaEnviado(i));   // nunca repete o que já foi enviado
  const lote = FILA[chat].splice(0, LOTE); salvarFila();
  if (!lote.length) return 0;
  try { await resumirLote(lote); } catch (e) { console.error('resumo do lote falhou:', e.message); }
  numerar(chat, lote);
  const resta0 = FILA[chat].length;
  try { await enviar(chat, `📦 <b>Lote de ${lote.length}</b>${resta0 ? ` · depois dele restam ${resta0}` : ' · é o último'} — escreva “#2” ou toque em 🕵️ para investigar`); } catch (e) { console.error(e.message); }
  let n = 0, feitos = 0;
  for (let k = 0; k < lote.length; k++) {
    if (limite && agora() > limite) { FILA[chat].unshift(...lote.slice(k)); break; }
    await escutar(true);   // botões de sites respondem na hora, mesmo no meio do ciclo
    if (!F.aceita(lote[k])) continue;
    try { await cartao(chat, lote[k], ++n); feitos++; } catch (e) { console.error('cartão falhou (segue o ciclo):', e.message); }
    salvarCmd(); await espera(DRY ? 0 : 3000);
  }
  salvarFila(); salvarCmd();
  return feitos;
}
// um passo do ciclo: manda um lote; quando a fila zera, avisa que o ciclo acabou
async function passoCiclo(limite) {
  const cy = C.ciclo; if (!cy || !cy.ativo) return;
  const chat = cy.chat || CHAT;
  cy.enviadas += await enviarLote(chat, limite); salvarCmd();
  if (!(FILA[chat] || []).length) {
    cy.ativo = false; cy.fim = agora(); salvarCmd();
    await renovarMenu(chat, null, `✅ <b>Ciclo #${cy.n} concluído</b> — ${cy.enviadas} matérias enviadas.\nAviso aqui quando começar o <b>novo ciclo</b> (leio as fontes sozinho a cada ~30 min).`);
  }
}

async function lerAqui(chat, id) {
  const i = S_.itens.find(x => x.id === id);
  if (!i) { await enviar(chat, 'Essa matéria já saiu da memória (7 dias). Abra pelo link original.'); return; }
  await enviar(chat, '📖 Abrindo a matéria aqui dentro… (uns 10 s)');
  let ps = [];
  try { const r = await U.baixar(i.url, { timeout: 12000 }); ps = U.extrairTexto(U.decodificar(r.buf, r.tipo)); } catch (e) { console.error('ler:', e.message); }
  if (!ps.length) { await tg('sendMessage', { chat_id: chat, text: 'Esse site não deixou eu ler o texto. Use o botão “Site original”.', reply_markup: { inline_keyboard: [[{ text: '🔗 Site original', url: i.url }]] } }); await renovarMenu(chat); return; }
  let corpo = ps.join('\n\n').slice(0, 7000);
  const tit = (i.tituloPt || i.titulo);
  if (!ehPt(i)) { const partes = corpo.match(/[\s\S]{1,1800}(?:\s|$)/g) || []; const tr = await traduzirLote(partes.map(x => x.trim()).filter(Boolean)); corpo = tr.join('\n\n'); }
  UL[chat] = tit + '. ' + corpo;
  await enviar(chat, `📖 <b>${esc(tit)}</b>\n${quem(i)}\n\n${porque(i)}\n${negrito(corpo, i.ter)}\n\n<i>Texto extraído da página${!ehPt(i) ? ' e traduzido' : ''}; confira sempre na fonte.</i>`);
  await renovarMenu(chat, [{ text: '🎧 Ouvir', callback_data: 'aud:inv' }, { text: '🕵️ Investigar esta', callback_data: 'inv:' + i.id }], 'Continuar:');
}

async function sinais(chat) {
  const l = S_.itens.filter(i => i.vm && i.t > agora() - 864e5 && !jaEnviado(i)).sort((a, b) => pontuacao(b) - pontuacao(a)).slice(0, LOTE); await titulosPt(l);
  if (!l.length) { await enviar(chat, 'Nenhum sinal 🔴 novo: os das últimas 24 h já foram enviados.'); await renovarMenu(chat); return; }
  await resumirLote(l); numerar(chat, l); await enviar(chat, '🔴 <b>Sinais das últimas 24 h</b> — com o porquê:');
  let n = 0; for (const i of l) { await cartao(chat, i, ++n); await espera(DRY ? 0 : 2500); }
  await renovarMenu(chat);
}

async function resumoAudio(chat) {
  const top = topo(S_, 8); if (!top.length) { await enviar(chat, 'Sem notícias guardadas ainda.'); return; }
  await titulosPt(top);
  let texto = '';
  { try { texto = await gemini('Escreva em português simples, para ser lido em voz alta (máx. 12 frases), um resumo do que está acontecendo, citando que parecido não é confirmado. Notícias:\n' + top.map(i => '- ' + (i.tituloPt || i.titulo)).join('\n')); } catch {} }
  if (!texto) texto = 'Resumo das últimas horas. ' + top.map(i => (i.tituloPt || i.titulo)).join('. ') + '. Parecido não é confirmado; confira as fontes.';
  await enviar(chat, '🎧 Gerando o áudio…'); await enviarAudio(chat, texto, '🎧 Resumo das últimas horas'); await renovarMenu(chat);
}

// ---------------- o investigador ----------------
async function gnBusca(q, hl, gl, ceid) {
  try { const r = await U.baixar(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=${hl}&gl=${gl}&ceid=${ceid}`, { timeout: 12000 }); return U.parseFeed(U.decodificar(r.buf, r.tipo)).slice(0, 10).map(x => ({ titulo: x.titulo.replace(/\s+-\s+[^-]+$/, ''), url: x.link, data: x.data, fonte: x.fonteNome || (/\s-\s([^-]+)$/.exec(x.titulo) || [])[1] || 'Google News', i: hl.startsWith('pt') ? 'pt' : 'en' })); } catch { return []; }
}
async function investigarItem(chat, id) {
  const i = S_.itens.find(x => x.id === id);
  if (!i) { await enviar(chat, 'Essa matéria já saiu da memória (7 dias). Mande o tema com /investigar palavra.'); return; }
  const q = U.tokens(i.titulo).sort((a, b) => b.length - a.length).slice(0, 5).join(' ');
  await investigar(chat, q, i);
}
async function investigar(chat, tema, origem) {
  await enviar(chat, origem ? `🕵️ Investigando a matéria: <i>${esc((origem.tituloPt || origem.titulo).slice(0, 140))}</i>\njuntando as peças (uns 30 s)` : `🕵️ Investigando <b>${esc(tema)}</b>… juntando as peças (uns 30 s)`);
  const q = U.tokens(tema);
  const local = S_.itens.filter(i => { const t = ' ' + U.norm(i.titulo + ' ' + i.resumo) + ' '; return q.length && q.filter(w => t.includes(' ' + w)).length >= (origem ? Math.min(3, q.length) : q.length); }).map(i => ({ titulo: i.titulo, url: i.url, data: new Date(i.t).toISOString(), fonte: i.fontes.join(', '), n: i.n, i: i.i || 'pt' }));
  const [pt, en] = await Promise.all([gnBusca(tema, 'pt-BR', 'BR', 'BR:pt-419'), gnBusca(tema, 'en-US', 'US', 'US:en')]);
  const vistos = new Set(); const todos = [];
  for (const x of [...local, ...pt, ...en]) { const k = U.norm(x.titulo).slice(0, 45); if (vistos.has(k)) continue; vistos.add(k); todos.push(x); }
  if (!todos.length) { await enviar(chat, `🕵️ Nada encontrado sobre “${esc(tema)}”. Não vou inventar: sem prova, sem conclusão.`); await renovarMenu(chat); return; }
  todos.sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const base = todos.slice(0, 14);
  const trad = await traduzirLote(base.map(x => x.titulo)); base.forEach((x, k) => { x.pt = x.i === 'pt' ? x.titulo : trad[k]; });
  const fontes = new Set(todos.flatMap(x => String(x.fonte).split(', '))); const comEn = todos.filter(x => x.i !== 'pt').length;
  const freq = {}; for (const x of todos) for (const w of new Set(U.tokens(x.pt || x.titulo))) if (!q.includes(w)) freq[w] = (freq[w] || 0) + 1;
  const termos = Object.entries(freq).filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => `${e[0]} (${e[1]})`);
  const datas = todos.map(x => x.data).filter(Boolean).sort();
  let analise = '';
  {
    try { analise = await gemini(`Você é o "Sherlock Holmes da conspiração": investigador frio, objetivo, para leigos, em português do Brasil. Tema: "${tema}".\nUse SOMENTE o dossiê abaixo. Não invente. Estrutura (títulos em MAIÚSCULAS):\nO CASO (o que é, 3 linhas)\nLINHA DO TEMPO (datas do dossiê)\nFATO (só o que as fontes afirmam diretamente)\nSINAL (o que se repete em fontes diferentes)\nHIPÓTESE (interpretação possível; marque como hipótese; cite o contra-argumento)\nO QUE NÃO FOI ENCONTRADO\nCOMO CONFERIR (3 passos)\nParecido não é confirmado.\n\nDOSSIÊ (${todos.length} itens, ${fontes.size} fontes):\n` + base.map(x => `- [${(x.data || '').slice(0, 10)}] ${x.pt} (${x.fonte})`).join('\n')); } catch (e) { console.error('IA:', e.message); }
  }
  if (!analise) analise = `O CASO\nEncontrei ${todos.length} matérias sobre “${tema}” em ${fontes.size} fontes${comEn ? `, ${comEn} em outro idioma (traduzidas)` : ''}, de ${(datas[0] || '').slice(0, 10)} a ${(datas[datas.length - 1] || '').slice(0, 10)}.\n\nO QUE SE REPETE\n${termos.length ? termos.join(', ') : 'nenhum termo se repete em 2+ matérias'}\n\nSINAL ou FATO?\n${fontes.size >= 3 ? 'Várias fontes diferentes falam disso: é um SINAL (repetição), ainda não prova.' : 'Poucas fontes: trate como FATO ÚNICO a confirmar.'}\n\nHIPÓTESE\n(nenhuma IA respondeu agora, então não interpreto — crie uma chave GRÁTIS: GROQ_API_KEY ou GEMINI_API_KEY)\n\nCOMO CONFERIR\n1) abra 2 links abaixo de fontes diferentes; 2) procure o documento original (órgão oficial); 3) veja se a data da primeira matéria é anterior às demais.`;
  UL[chat] = analise;
  const links = base.slice(0, 8).map(x => `• <a href="${esc(x.url)}">${esc(x.pt)}</a> <i>(${esc(String(x.fonte).slice(0, 40))}${x.data ? ' · ' + dataBR(Date.parse(x.data)) : ''})</i>`).join('\n');
  await enviar(chat, `🕵️ <b>Investigação: ${esc(origem ? (origem.tituloPt || origem.titulo).slice(0, 90) : tema)}</b>\n\n${formatarAnalise(analise, [...q, ...termos.map(t => t.split(' ')[0])])}\n\n<b>Provas (links originais):</b>\n${links}`);
  await renovarMenu(chat, [{ text: '🎧 Ouvir esta investigação', callback_data: 'aud:inv' }], 'O que quer fazer agora?');
}

// ---------------- perguntas por áudio ou texto: ouve, pesquisa na web, responde com fontes ----------------
async function transcrever(m) {
  const key = process.env.GROQ_API_KEY; if (!key) throw new Error('falta o secret GROQ_API_KEY (transcrição de áudio)');
  const fid = (m.voice || m.audio || m.video_note).file_id;
  const r = await tg('getFile', { file_id: fid }); const fp = r.result && r.result.file_path; if (!fp) throw new Error('o Telegram não entregou o arquivo de áudio');
  const buf = Buffer.from(await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${fp}`, { signal: AbortSignal.timeout(30000) })).arrayBuffer());
  const f = new FormData(); f.append('file', new Blob([buf], { type: 'audio/ogg' }), 'audio.ogg'); f.append('model', 'whisper-large-v3-turbo'); f.append('language', 'pt'); f.append('response_format', 'json'); f.append('temperature', '0');
  const j = await (await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: 'Bearer ' + key }, body: f, signal: AbortSignal.timeout(60000) })).json();
  if (!j.text) throw new Error((j.error && j.error.message) || 'não consegui transcrever');
  return j.text.trim();
}
function detId(q) { C.dets = C.dets || {}; const id = agora().toString(36); C.dets[id] = q; const k = Object.keys(C.dets); if (k.length > 20) delete C.dets[k[0]]; return id; }
const ehPergunta = (chat, t) => /\?\s*$/.test(t) || /^(quant[oa]s?|qual|quais|quem|quando|onde|como|por ?qu[eê]|o que|que |existe|[eé] verdade|pesquis)/i.test(t.trim()) || ((C.conv || {})[chat] || []).some(h => agora() - h.t < 20 * 6e4);
async function perguntar(chat, pergunta, porAudio) {
  C.conv = C.conv || {}; const hist = (C.conv[chat] || []).filter(h => agora() - h.t < 6 * 36e5).slice(-4);
  await tg('sendChatAction', { chat_id: chat, action: 'typing' });
  let consulta = pergunta;
  if (hist.length || pergunta.length > 90) { try { const r = await gemini(`Transforme a pergunta numa consulta curta de buscador (máx. 10 palavras, sem aspas), considerando a conversa. Responda SÓ a consulta.\nConversa: ${hist.map(h => 'P: ' + h.q + ' | R: ' + h.a.slice(0, 120)).join(' || ') || '(nenhuma)'}\nPergunta: ${pergunta}`); consulta = (r.split('\n')[0] || '').replace(/["“”]/g, '').trim().slice(0, 120) || pergunta; } catch {} }
  const res = await B.buscar(consulta, 6);
  if (!res.length) { await enviar(chat, '🔎 Os buscadores não responderam agora. Tente de novo em instantes.'); return; }
  const paginas = await Promise.all(res.slice(0, 4).map(r => B.lerPagina(r.url)));
  const fontes = res.map((r, i) => ({ ...r, n: i + 1, texto: paginas[i] || '' }));
  const contexto = fontes.map(f => `[${f.n}] ${f.titulo}\n${f.url}\nTrecho: ${f.trecho}\n${f.texto ? 'Texto: ' + f.texto : ''}`).join('\n\n');
  const hoje = new Date(agora() - 3 * 36e5).toISOString().slice(0, 10);
  let resp = '';
  try { resp = await gemini(`Você é um assistente de pesquisa. Hoje é ${hoje}. Responda em português do Brasil, direto e objetivo (até 8 frases), à PERGUNTA, usando SOMENTE as FONTES abaixo. Cite as fontes no texto como [1], [2]. Dê números com o ano/data da fonte. Se as fontes divergirem, mostre os dois valores e a fonte de cada. Se as fontes não trazem a resposta, diga exatamente “Não encontrei isso nas fontes pesquisadas” e sugira o que buscar. NÃO invente nada.\n\nCONVERSA ANTERIOR: ${hist.map(h => 'P: ' + h.q + ' | R: ' + h.a.slice(0, 200)).join(' || ') || '(nenhuma)'}\n\nPERGUNTA: ${pergunta}\n\nFONTES:\n${contexto}`); } catch (e) { console.error('resposta IA:', String(e.message).slice(0, 150)); }
  if (!resp) resp = 'A IA não respondeu agora, então aqui vão os trechos mais relevantes que achei:\n' + fontes.slice(0, 4).map(f => `[${f.n}] ${f.trecho || f.titulo}`).join('\n');
  const citadas = [...new Set([...resp.matchAll(/\[(\d+)\]/g)].map(m => Number(m[1])))].filter(n => fontes[n - 1]); const usar = (citadas.length ? citadas : [1, 2, 3]).map(n => fontes[n - 1]).filter(Boolean);
  const ouvir = resp.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim(); UL[chat] = ouvir;
  const texto = `${porAudio ? '🎙 <b>Entendi:</b> “' + esc(pergunta) + '”\n\n' : ''}${negrito(resp, [])}\n\n<b>🔗 Fontes:</b>\n${usar.map(f => `[${f.n}] <a href="${esc(f.url)}">${esc(f.titulo.slice(0, 90))}</a>`).join('\n')}\n<i>Pesquisa: “${esc(consulta)}” · confira sempre nas fontes.</i>`;
  await tg('sendMessage', { chat_id: chat, text: texto.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: '🎧 Ouvir a resposta', callback_data: 'aud:inv' }, { text: '🔎 Detalhar', callback_data: 'det:' + detId(pergunta) }]] } });
  C.conv[chat] = [...(C.conv[chat] || []), { q: pergunta, a: ouvir.slice(0, 600), t: agora() }].slice(-6);
  if (porAudio) await enviarAudio(chat, ouvir, '🎧 Resposta');
}
async function tratarVoz(chat, m) {
  try { await tg('sendChatAction', { chat_id: chat, action: 'typing' }); const t = await transcrever(m); if (!t) { await enviar(chat, '🎙 Não entendi o áudio. Pode repetir?'); return; } await perguntar(chat, t, true); }
  catch (e) { console.error('voz:', e.message); await enviar(chat, '🎙 Não consegui processar o áudio: ' + esc(e.message)); }
}

// ---------------- meus sites: ligar, desligar, tirar, adicionar ----------------
let SUJO = 0;
function mudouSites() {   // vale na hora: grava, tira da fila e da memória o que não é mais aceito
  if (!DRY) F.salvar(); SUJO = SUJO || agora();
  S_.itens = S_.itens.filter(F.aceita); for (const c of Object.keys(FILA)) FILA[c] = FILA[c].filter(F.aceita); salvarFila();
}
function subirSites() {   // sobe a escolha logo para a varredura (outro job) já respeitar; se falhar, o passo final do workflow grava
  if (!SUJO || DRY || !process.env.GITHUB_ACTIONS || agora() - SUJO < 15000) return; SUJO = 0;
  const g = (...a) => spawnSync('git', ['-c', 'user.name=padroes-bot', '-c', 'user.email=padroes-bot@users.noreply.github.com', ...a], { encoding: 'utf8', timeout: 60000 });
  g('add', 'data/feeds.json'); if (g('commit', '-m', 'sites', '--', 'data/feeds.json').status) return;
  g('pull', '--rebase', '--autostash', '-q', '-X', 'theirs'); const r = g('push', '-q'); if (r.status) console.error('sites: push falhou, fica para o fim do job');
}
async function tela(chat, t, msg) {
  const c = Object.assign({ chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true }, t);
  if (msg) await tg('editMessageText', Object.assign(c, { message_id: msg })); else await tg('sendMessage', c);
}
async function botaoSites(chat, d, msg) {
  const [a, x, y, z] = d.split(':');
  if (a === 'fm') return tela(chat, F.telaInicio(), x === 'novo' ? null : msg);
  if (a === 'fg') return tela(chat, F.telaGrupo(x, Number(y)), msg);
  if (a === 'fp') return tela(chat, F.telaPalavras(), msg);
  if (a === 'fd') { F.soltarPalavra(x); mudouSites(); return tela(chat, F.telaPalavras(), msg); }
  if (a === 'fa') { F.mudarGrupo(x, y === '1'); mudouSites(); return tela(chat, F.telaGrupo(x, 0), msg); }
  if (a === 'ft') {
    const s = F.porKid(x); if (!s) return; F.mudar(s.s, !s.on, s.n); mudouSites();
    return tela(chat, y === '-' ? F.telaBusca(s.n) : F.telaGrupo(y, Number(z)), msg);
  }
  if (a === 'fu') { const s = F.porKid(x); if (!s) return; F.mudar(s.s, true, s.n); mudouSites(); return tela(chat, { text: `✅ <b>${esc(s.n)}</b> voltou a mandar notícias.` }, msg); }
  if (a === 'fx') {
    const i = S_.itens.find(k => k.id === x) || Object.values(FILA).flat().find(k => k.id === x); const s = i ? F.siteDe(i) : ((F.porKid(y) || {}).s);
    if (!s) return enviar(chat, 'Essa matéria já saiu da memória. Escreva <code>/sites nome</code> para achar o site e desligar.');
    const nome = i && i.gn ? i.fontes[0] : F.nomeDe(s); F.mudar(s, false, nome); mudouSites();
    return tela(chat, { text: `🚫 <b>${esc(nome)}</b> não manda mais notícias.`, reply_markup: { inline_keyboard: [[{ text: '↩️ Desfazer', callback_data: 'fu:' + F.kid(s) }, { text: '⚙️ Meus sites', callback_data: 'fm:novo' }]] } });
  }
}

// ---------------- comandos e botões do Telegram ----------------
const UL = {}; let ESPERA = null; let S_ = null;
async function tratarTexto(chat, texto) {
  const [cmd0, ...resto] = texto.trim().split(/\s+/); const cmd = cmd0.toLowerCase().replace(/@\w+$/, ''); const arg = resto.join(' ').trim();
  const mm = /^#(\d+)\s*(.*)$/.exec(texto.trim()) || (cmd === '/investigar' && /^#(\d+)$/.exec(arg) ? [0, arg.slice(1), ''] : null);
  if (mm) { const id = (M.num[chat] || [])[Number(mm[1]) - 1]; if (!id) { await enviar(chat, 'Não achei esse número. Peça uma lista (🆕 ou 🔴) e use #1, #2…'); return; } if (/^(ler|abrir|texto)/i.test(mm[2])) await lerAqui(chat, id); else await investigarItem(chat, id); return; }
  if (cmd === '/hoje') await ultimas(chat, 24);
  else if (cmd === '/menu') await renovarMenu(chat, null, '📋 Escolha:');
  else if (cmd === '/investigar') { if (arg) await investigar(chat, arg); else { ESPERA = chat; await enviar(chat, '🕵️ Qual tema investigar? Escreva a palavra na próxima mensagem.'); } }
  else if (cmd === '/audio') await resumoAudio(chat);
  else if (cmd === '/sites' || cmd === '/feeds') await tela(chat, arg ? F.telaBusca(arg) : F.telaInicio());
  else if (cmd === '/bloquear') { if (!arg) await tela(chat, F.telaPalavras()); else if (F.bloquearPalavra(arg)) { mudouSites(); await enviar(chat, `🔇 Notícia com “${esc(arg)}” no título não chega mais.`); } }
  else if (cmd === '/adicionar') {
    if (!arg) { await enviar(chat, 'Use: /adicionar site.com.br'); return; }
    const r = await F.adicionar(arg, lerFonte); if (r.ok) mudouSites();
    await enviar(chat, r.ok ? `✅ <b>${esc(r.nome)}</b> entrou nos seus sites.` : 'Esse site não tem uma lista de notícias (RSS) que eu consiga ler, então não entrou.');
  }
  else if (cmd === '/p' || cmd === '/pergunta') { if (arg) await perguntar(chat, arg, false); else await enviar(chat, 'Escreva a pergunta depois do comando, ou mande um áudio. Ex.: /p quantas aeronaves existem registradas no Brasil?'); }
  else if (cmd === '/busca') {
    if (!arg) { await enviar(chat, 'Use: /busca palavra'); return; }
    const q = U.tokens(arg); const ach = S_.itens.filter(i => { const t = ' ' + U.norm(i.titulo + ' ' + i.resumo) + ' '; return q.every(w => t.includes(' ' + w)); }).sort((a, b) => b.t - a.t).slice(0, 10); await titulosPt(ach);
    numerar(chat, ach); await enviar(chat, ach.length ? `🔎 <b>${esc(arg)}</b> (${ach.length}) — escreva “#2” para investigar\n\n` + ach.map((i, k) => `<b>#${k + 1}</b> ${selo(i)}<a href="${esc(i.url)}">${esc(i.tituloPt || i.titulo)}</a>\n    ${quem(i)}`).join('\n') : `Nada encontrado para “${esc(arg)}” nos últimos ${DIAS} dias. Tente /investigar ${esc(arg)} (busca ao vivo).`); await renovarMenu(chat);
  }
  else if (cmd === '/vigiar') { if (arg && !C.vigiar.includes(arg)) C.vigiar.push(arg); await enviar(chat, `🔔 Vigiando: ${esc(C.vigiar.join(', ') || '—')}\n(avisa no máx. 1×/hora por palavra)`); }
  else if (cmd === '/parar') { C.vigiar = C.vigiar.filter(p => U.norm(p) !== U.norm(arg)); await enviar(chat, `Vigiando: ${esc(C.vigiar.join(', ') || '—')}`); }
  else if (cmd === '/lista') await enviar(chat, `🔔 Vigiando: ${esc(C.vigiar.join(', ') || 'nada ainda')}`);
  else if (cmd === '/resumo') await resumoDoDia(S_, true);
  else if (cmd === '/status') await enviar(chat, `✅ ${S_.itens.length} notícias guardadas (${DIAS} dias)\nÚltima varredura: ${S_.ultimaVarredura ? new Date(S_.ultimaVarredura).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'nunca'}\nIA: ${KEYED ? 'com chave grátis' : 'só as públicas (limitadas)'}${IA_ULTIMA ? ' · última: ' + IA_ULTIMA : ''}\nProvedores: ${PROV.map(p => (process.env[p.k] ? '✅' : (p.pub !== undefined ? '🌐' : '—')) + p.n).join(' ')}\nÁudio: edge-tts · Tradução: ${KEYED ? 'IA' : 'Google grátis'}`);
  else if (cmd === '/ajuda' || cmd === '/start') await renovarMenu(chat, null, '<b>Painel de botões</b> — toque abaixo. Escreva “#2” para investigar a matéria 2 da última lista.\n\n🎙 <b>Mande um ÁUDIO ou escreva uma pergunta</b> (termina com ?) — eu pesquiso na web e respondo com as fontes; pode continuar a conversa.\n\nTambém: /p pergunta · /investigar tema · /busca palavra · /vigiar palavra · /parar palavra · /audio · /resumo · /status\n⚙️ Sites: /sites · /adicionar site.com.br · /bloquear palavra\n\n<i>FATO, SINAL e HIPÓTESE sempre separados; parecido não é confirmado.</i>');
  else if (!cmd.startsWith('/') && ESPERA === chat) { ESPERA = null; await investigar(chat, texto.trim()); }
  else if (!cmd.startsWith('/') && ehPergunta(chat, texto)) await perguntar(chat, texto.trim(), false);
}
async function tratarBotao(q) {
  const chat = q.message.chat.id; const d = q.data || '';
  await tg('answerCallbackQuery', { callback_query_id: q.id });
  if (/^f[a-z](:|$)/.test(d)) { await botaoSites(chat, d, q.message.message_id); return; }
  if (d.startsWith('ult:')) { const [, h] = d.split(':'); await ultimas(chat, Number(h) || 24); }
  else if (d.startsWith('inv:')) await investigarItem(chat, d.slice(4));
  else if (d.startsWith('ler:')) await lerAqui(chat, d.slice(4));
  else if (d === 'mais') { if (!(C.ciclo && C.ciclo.ativo) && (FILA[chat] || []).length) { iniciarCiclo(chat, FILA[chat].length); await enviar(chat, `🔄 <b>Ciclo #${C.ciclo.n} retomado</b> — ${FILA[chat].length} na fila, mando sozinho de ${LOTE} em ${LOTE}.`); } else if (!(FILA[chat] || []).length) await enviar(chat, 'A fila acabou. Aviso quando começar o novo ciclo.'); }
  else if (d.startsWith('det:')) { const q = (C.dets || {})[d.slice(4)]; if (!q) { await enviar(chat, 'Essa pergunta expirou. Faça de novo.'); return; } await perguntar(chat, 'Detalhe melhor, com mais números e fontes: ' + q, false); }
  else if (d === 'sin') await sinais(chat);
  else if (d === 'agora') await buscarAgora(chat);
  else if (d === 'aud') await resumoAudio(chat);
  else if (d === 'aud:inv') { if (UL[chat]) await enviarAudio(chat, UL[chat], '🎧 Investigação'); else await enviar(chat, 'Faça uma investigação primeiro.'); }
  else if (d === 'inv') { ESPERA = chat; await enviar(chat, '🕵️ Qual tema investigar? Escreva a palavra na próxima mensagem (ex.: maçonaria, Drex, OMS).'); }
}
const ESPERANDO = [];   // pedidos demorados que chegaram no meio de um lote: atendidos assim que ele termina
const ehDeSites = u => u.callback_query ? /^f[a-z](:|$)/.test(u.callback_query.data || '') : /^\/(sites|feeds|bloquear)\b/i.test((u.message && u.message.text) || '');
async function atender(u) {
  try {
    if (u.callback_query) { if (u.callback_query.message && (!CHAT || String(u.callback_query.message.chat.id) === CHAT)) await tratarBotao(u.callback_query); }
    else if (u.message && (u.message.voice || u.message.audio || u.message.video_note) && (!CHAT || String(u.message.chat.id) === CHAT)) await tratarVoz(u.message.chat.id, u.message);
    else if (u.message && u.message.text && (!CHAT || String(u.message.chat.id) === CHAT)) await tratarTexto(u.message.chat.id, u.message.text);
  } catch (e) { console.error('erro no comando:', e.message); }
}
async function escutar(soSites, timeout = 0) {
  if (!soSites) while (ESPERANDO.length) await atender(ESPERANDO.shift());
  const r = await tg('getUpdates', { offset: C.offset, timeout, allowed_updates: ['message', 'callback_query'] });
  for (const u of r.result || []) { C.offset = u.update_id + 1; if (soSites && !ehDeSites(u)) ESPERANDO.push(u); else await atender(u); }
  if (soSites) subirSites();
}
async function comandos(S) {
  S_ = S; carregarMenu(); carregarFila(S_); const minutos = Number(process.env.LOOP_MIN || 0); const fim = agora() + minutos * 6e4; let ultPull = agora();
  const limiteEnvio = minutos ? fim + 2 * 6e4 : agora() + 10 * 6e4;   // folga p/ terminar o cartão em curso antes do job morrer
  if (C.ciclo && C.ciclo.ativo && !(FILA[C.ciclo.chat] || []).length) { C.ciclo.ativo = false; }   // ciclo órfão (fila já vazia)
  do {
    const ciclando = C.ciclo && C.ciclo.ativo;
    await escutar(false, minutos && !DRY && !ciclando && !ESPERANDO.length ? 25 : 0);
    subirSites();
    salvarCmd();
    try {
      if (C.ciclo && C.ciclo.ativo) await passoCiclo(limiteEnvio);   // continua sozinho: lote após lote até a fila zerar
      else if (CHAT && minutos && !DRY && agora() > (C.proxBusca || 0)) { C.proxBusca = agora() + 30 * 6e4; salvarCmd(); await buscarAgora(CHAT, true); }   // fila vazia: a cada ~30 min procura matérias novas e, se houver, anuncia o NOVO CICLO
    } catch (e) { console.error('ciclo:', e.message); }
    if (minutos && !DRY && agora() - ultPull > 5 * 6e4) { ultPull = agora(); spawnSync('git', ['pull', '--rebase', '--autostash', '-q', '-X', 'theirs']); S_ = Object.assign(S_, carregar()); }
  } while (minutos && !DRY && agora() < fim);
  while (ESPERANDO.length) await atender(ESPERANDO.shift());
}

// ---------------- principal ----------------
(async () => {
  const modo = process.argv[2] || 'scan';
  F.carregar(); const S = carregar(); carregarCmd(S); carregarMenu(); carregarFila(modo === 'scan' ? null : null);
  if (modo === 'scan') { await varrer(S); await alertas(S); if (new Date().getUTCHours() >= 11) await resumoDoDia(S, false); }
  else if (modo === 'comandos') { await comandos(S); salvarCmd(); return; }
  else if (modo === 'resumo') await resumoDoDia(S, true);
  salvar(S);
})().catch(e => { console.error('ERRO:', e); process.exit(1); });
