'use strict';
// PADRÕES CONSPIRACIONISTAS — versão NUVEM (GitHub Actions + Telegram).
// Uso: node src/main.js scan | comandos | resumo      (DRY_RUN=1 não envia nada ao Telegram)
// Segredos só por variável de ambiente (GitHub Secrets): TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, GEMINI_API_KEY (opcional).
const fs = require('fs');
const path = require('path');
const U = require('./util');
const { etiquetar, porId } = require('./temas');

const DIR = path.join(__dirname, '..', 'data');
const ESTADO = path.join(DIR, 'state.json');
const DRY = process.env.DRY_RUN === '1';
const TOKEN = process.env.TELEGRAM_TOKEN || '';
const CHAT = String(process.env.TELEGRAM_CHAT_ID || '');
const GEMINI = process.env.GEMINI_API_KEY || '';
const MODELO = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const DIAS = 7;           // memória curta: só 7 dias (o painel do PC guarda tudo)
const MAX_ALERTAS = 12;   // por varredura, para não inundar o grupo

const agora = () => Date.now();
const lerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// ---------------- estado ----------------
function carregar() {
  const s = lerJson(ESTADO, {});
  return Object.assign({ itens: [], vistos: {}, offset: 0, vigiar: [], alertaPalavra: {}, resumoDia: '', falhas: {}, ultimaVarredura: 0 }, s);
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

// ---------------- Telegram ----------------
async function tg(metodo, corpo) {
  if (DRY || !TOKEN) { console.log('[DRY]', metodo, JSON.stringify(corpo).slice(0, 300)); return { ok: true, result: [] }; }
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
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
  const t = it.data ? Date.parse(it.data) : agora();
  if (t < agora() - 3 * 864e5) return null;                       // só últimos 3 dias
  if (U.PROMO_TITULO.test(it.titulo)) return null;                 // sem venda/inscrição/cupom
  const url = U.canonUrl(it.link); const vk = U.id12(url); if (S.vistos[vk]) return null; S.vistos[vk] = t;
  const resumo = U.limpaPromo(it.resumo || '').slice(0, 160);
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
  const novo = { id: vk, t, titulo: it.titulo, url: it.link, img: (it.img && it.img.length < 300) ? it.img : '', resumo, h: sh, i: fonte.i, fontes: [fonte.n], n: 1, tem: et.tem.slice(0, 3), ter: et.ter, vm: et.vm, gl: et.gl, forte: et.fortes, alertado: false };
  Object.defineProperty(novo, '_s', { value: A, enumerable: false }); S.itens.push(novo); POR_H.set(sh, novo); return novo;
}

async function varrer(S) {
  const fontes = lerJson(path.join(DIR, 'fontes.json'), []);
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
const selo = i => (i.vm ? '🔴 ' : '') + (i.n > 1 ? `[${i.n} sites] ` : '');
function nomeTemas(i) { return i.tem.map(id => porId[id] ? porId[id].pt : '').filter(Boolean).join(', '); }

const espera = ms => new Promise(r => setTimeout(r, ms));
const RUIM = /whatsapp|logo|icon|sprite|avatar|placeholder|pixel|\.svg|\.gif/i;
async function fotoDe(i) {
  if (i.img && !RUIM.test(i.img)) return i.img;
  try { const r = await U.baixar(i.url, { timeout: 8000 }); const m = U.metaImg(U.decodificar(r.buf, r.tipo)); return /^https?:/i.test(m) && !RUIM.test(m) ? m : ''; } catch { return ''; }
}
async function cartao(chat, i) {
  const legenda = `${selo(i)}<b>${esc(i.titulo)}</b>\n${i.resumo ? esc(i.resumo.slice(0, 220)) + '\n' : ''}${i.ter.length ? '↳ ' + esc(i.ter.slice(0, 4).join(', ')) + '\n' : ''}${nomeTemas(i) ? '🏷 ' + esc(nomeTemas(i)) + '\n' : ''}🔗 <a href="${esc(i.url)}">${esc(i.fontes[0])}</a>${i.n > 1 ? ` +${i.n - 1} sites` : ''}`.slice(0, 1000);
  const foto = await fotoDe(i);
  if (foto) { const r = await tg('sendPhoto', { chat_id: chat, photo: foto, caption: legenda, parse_mode: 'HTML' }); if (r.ok) return; }
  await tg('sendMessage', { chat_id: chat, text: legenda, parse_mode: 'HTML', disable_web_page_preview: false });
}

async function alertas(S) {
  if (!CHAT) return;
  const novos = S.itens.filter(i => !i.alertado && i.t > agora() - 864e5);
  const sinais = novos.filter(i => i.vm).sort((a, b) => (b.forte + b.n) - (a.forte + a.n)).slice(0, 6);
  const resto = novos.filter(i => !i.vm).sort((a, b) => (b.n * 2 + (b.img ? 1 : 0)) - (a.n * 2 + (a.img ? 1 : 0))).slice(0, MAX_ALERTAS - sinais.length);
  const envio = [...sinais, ...resto];
  if (envio.length) await enviar(CHAT, `🆕 <b>${novos.length} notícias novas</b> — destaques abaixo\n<i>Parecido não é confirmado — confira a fonte.</i>`);
  for (const i of envio) { await cartao(CHAT, i); await espera(DRY ? 0 : 3500); }
  for (const i of novos) i.alertado = true;
  // palavras vigiadas: no máximo 1 aviso por hora por palavra
  for (const p of S.vigiar) {
    const np = U.norm(p); if ((S.alertaPalavra[p] || 0) > agora() - 36e5) continue;
    const ach = S.itens.filter(i => i.t > (S.alertaPalavra[p] || agora() - 36e5) && (' ' + U.norm(i.titulo + ' ' + i.resumo) + ' ').includes(' ' + np)).slice(0, 5);
    if (!ach.length) continue;
    S.alertaPalavra[p] = agora();
    await enviar(CHAT, `🔔 <b>${esc(p)}</b> — ${ach.length} novidade(s)\n\n` + ach.map(i => `${selo(i)}${link(i)}`).join('\n'));
  }
}

// ---------------- resumo do dia (IA gratuita na nuvem, opcional) ----------------
async function gemini(prompt) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3 } })
  });
  const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
  return (j.candidates?.[0]?.content?.parts || []).map(p => p.text).join('').trim();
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
  if (GEMINI) {
    try {
      const base = lista.map((i, k) => `${k + 1}. [${i.n} sites${i.vm ? ', ligado aos temas' : ''}] ${i.titulo} — ${i.resumo.slice(0, 200)} (idioma ${i.i})`).join('\n');
      corpo = await gemini(`Você escreve para leigos, em português do Brasil, simples e objetivo. Com as notícias abaixo faça:\n1) RESUMO DO DIA (5 a 8 linhas).\n2) O QUE SE REPETE (padrões entre as notícias).\n3) ANÁLISE PREDITIVA: o que pode acontecer nos próximos dias/semanas, marcando sempre HIPÓTESE (nunca como fato).\nRegras: separe FATO (o que a fonte disse), SINAL (repetido por fontes independentes) e HIPÓTESE (interpretação). Não invente nada: se faltar prova, escreva "não encontrado". Sem propaganda, sem links de venda.\n\nNOTÍCIAS:\n${base}`);
    } catch (e) { console.error('IA falhou:', e.message); }
  }
  if (!corpo) corpo = '(sem IA nesta rodada — lista objetiva)\n' + lista.map(i => `• ${i.titulo}`).join('\n');
  const fontes = lista.map(i => `${selo(i)}${link(i)}`).join('\n');
  await enviar(CHAT, `📰 <b>Resumo do dia — ${dia}</b>\n\n${esc(corpo)}\n\n<b>Provas (links originais):</b>\n${fontes}`);
  S.resumoDia = dia;
}

// ---------------- comandos do Telegram ----------------
async function comandos(S) {
  const r = await tg('getUpdates', { offset: S.offset, timeout: 0, allowed_updates: ['message'] });
  for (const u of r.result || []) {
    S.offset = u.update_id + 1;
    const m = u.message; if (!m || !m.text) continue;
    if (CHAT && String(m.chat.id) !== CHAT) continue;      // só responde no SEU grupo
    const [cmd0, ...resto] = m.text.trim().split(/\s+/); const cmd = cmd0.toLowerCase().replace(/@\w+$/, ''); const arg = resto.join(' ').trim();
    const chat = m.chat.id;
    if (cmd === '/hoje') { const l = topo(S, 10); await enviar(chat, l.length ? '🗞 <b>Hoje</b>\n\n' + l.map(i => `${selo(i)}${link(i)}`).join('\n') : 'Nada novo guardado ainda.'); }
    else if (cmd === '/busca') {
      if (!arg) { await enviar(chat, 'Use: /busca palavra'); continue; }
      const q = U.tokens(arg); const ach = S.itens.filter(i => { const t = ' ' + U.norm(i.titulo + ' ' + i.resumo) + ' '; return q.every(w => t.includes(' ' + w)); }).sort((a, b) => b.t - a.t).slice(0, 10);
      await enviar(chat, ach.length ? `🔎 <b>${esc(arg)}</b> (${ach.length})\n\n` + ach.map(i => `${selo(i)}${link(i)}`).join('\n') : `Nada encontrado para “${esc(arg)}” nos últimos ${DIAS} dias. (A busca completa fica no painel do PC.)`);
    }
    else if (cmd === '/vigiar') { if (arg && !S.vigiar.includes(arg)) S.vigiar.push(arg); await enviar(chat, `🔔 Vigiando: ${esc(S.vigiar.join(', ') || '—')}\n(avisa no máx. 1×/hora por palavra)`); }
    else if (cmd === '/parar') { S.vigiar = S.vigiar.filter(p => U.norm(p) !== U.norm(arg)); await enviar(chat, `Vigiando: ${esc(S.vigiar.join(', ') || '—')}`); }
    else if (cmd === '/lista') await enviar(chat, `🔔 Vigiando: ${esc(S.vigiar.join(', ') || 'nada ainda')}`);
    else if (cmd === '/resumo') await resumoDoDia(S, true);
    else if (cmd === '/status') await enviar(chat, `✅ ${S.itens.length} notícias guardadas (${DIAS} dias)\nÚltima varredura: ${S.ultimaVarredura ? new Date(S.ultimaVarredura).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'nunca'}\nFontes com falha seguida: ${Object.values(S.falhas).filter(v => v >= 3).length}\nIA: ${GEMINI ? 'ligada' : 'desligada (sem GEMINI_API_KEY)'}`);
    else if (cmd === '/ajuda' || cmd === '/start') await enviar(chat, '<b>Comandos</b>\n/hoje — destaques\n/busca palavra — procura nos últimos 7 dias\n/vigiar palavra — avisa quando aparecer\n/parar palavra — para de vigiar\n/lista — palavras vigiadas\n/resumo — resumo do dia agora\n/status — situação\n\n<i>FATO, SINAL e HIPÓTESE sempre separados; parecido não é confirmado.</i>');
  }
}

// ---------------- principal ----------------
(async () => {
  const modo = process.argv[2] || 'scan';
  const S = carregar();
  if (modo === 'scan') { await varrer(S); await alertas(S); if (new Date().getUTCHours() >= 11) await resumoDoDia(S, false); }
  else if (modo === 'comandos') await comandos(S);
  else if (modo === 'resumo') await resumoDoDia(S, true);
  salvar(S);
})().catch(e => { console.error('ERRO:', e); process.exit(1); });
