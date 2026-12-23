'use strict';
// Escolha do usuário sobre os sites: ligar/desligar, bloquear, adicionar e palavras que ele não quer ver.
// data/fontes.json = catálogo (off:1 = retirado no pente fino, dá para religar) · data/feeds.json = escolhas (só o job "comandos" grava).
const fs = require('fs'); const path = require('path');
const U = require('./util');
const DIR = path.join(__dirname, '..', 'data');
const CAT_F = path.join(DIR, 'fontes.json'), ESC_F = path.join(DIR, 'feeds.json');
const PAL0 = ['anime', 'animes', 'mangá', 'mangás', 'otaku', 'crunchyroll', 'naruto', 'boruto', 'one piece', 'dragon ball', 'pokémon', 'desenho animado', 'desenhos animados', 'cosplay', 'em oferta', 'em promoção'];
const GRUPOS = { regiao: '📍 Minha região', grandes: '🌎 Grandes portais', tec: '💻 Tecnologia', curio: '🧠 Curiosidades', consp: '👁 Conspiração', oficial: '🏛 Oficiais', meus: '➕ Adicionados por mim', fora: '📦 Retirados', bloq: '🚫 Bloqueados por mim' };
const lerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const kid = s => U.id12(s);

let E = { lig: {}, add: [], nomes: {}, pal: PAL0.slice() }, CAT = [];
function usar(cat, esc) { CAT = cat; E = Object.assign({ lig: {}, add: [], nomes: {}, pal: PAL0.slice() }, esc || {}); }
function carregar() { usar(lerJson(CAT_F, []), lerJson(ESC_F, {})); }
function salvar() { fs.writeFileSync(ESC_F, JSON.stringify(E, null, 1)); }
const todas = () => CAT.concat(E.add);
const sDe = f => f.s || host(f.u);

function ligado(s) { if (s in E.lig) return !!E.lig[s]; const f = todas().find(x => sDe(x) === s); return !f || !f.off; }
const ativas = () => todas().filter(f => (sDe(f) in E.lig) ? E.lig[sDe(f)] : !f.off);
// site de uma matéria (as antigas, sem o campo s, usam o endereço do link)
function siteDe(i) { if (i.s) return i.s; const f = todas().find(x => x.n === (i.fontes || [])[0]); return f ? sDe(f) : host(i.url); }
function nomeDe(s) { const f = todas().find(x => sDe(x) === s); return (f && f.n) || E.nomes[s] || s; }
// palavra inteira e com acento: "mangá" não pode barrar a fruta "manga"
const limpo = t => ' ' + String(t || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
const palavraRuim = titulo => { const t = limpo(titulo); return E.pal.find(p => t.includes(limpo(p))) || ''; };
// matéria vinda da busca por cidade só cai se o usuário bloqueou o site dela; as outras seguem o catálogo
function aceita(i) { const s = siteDe(i); if (i.gn ? E.lig[s] === 0 : !ligado(s)) return false; return !palavraRuim(i.titulo); }

function sites() {   // 1 linha por site
  const m = new Map(); for (const f of todas()) { const s = sDe(f); if (!m.has(s)) m.set(s, { s, n: f.n, g: f.off ? 'fora' : (f.g || 'meus'), on: ligado(s) }); }
  for (const s of Object.keys(E.lig)) if (!m.has(s)) m.set(s, { s, n: nomeDe(s), g: 'bloq', on: !!E.lig[s] });
  return [...m.values()].sort((a, b) => a.n.localeCompare(b.n, 'pt'));
}
const doGrupo = g => g === 'bloq' ? sites().filter(x => E.lig[x.s] === 0) : sites().filter(x => x.g === g);
const porKid = k => sites().find(x => kid(x.s) === k);
function mudar(s, on, nome) { E.lig[s] = on ? 1 : 0; if (nome) E.nomes[s] = nome; }
function mudarGrupo(g, on) { for (const x of doGrupo(g)) mudar(x.s, on); }

// ---------------- telas (texto + botões) ----------------
const esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const POR_PAG = 10;
function telaInicio() {
  const l = Object.entries(GRUPOS).map(([g, n]) => [g, n, doGrupo(g)]).filter(x => x[2].length);
  return { text: `⚙️ <b>Meus sites</b> — ${sites().filter(x => x.on).length} ligados\n\nToque num grupo para ver os sites e ligar ou desligar cada um.\n\n🔎 Achar um site: <code>/sites uol</code>\n➕ Colocar um site: <code>/adicionar site.com.br</code>`,
    reply_markup: { inline_keyboard: [...l.map(([g, n, x]) => [{ text: `${n} (${x.filter(y => y.on).length} de ${x.length})`, callback_data: `fg:${g}:0` }]), [{ text: `🔇 Palavras que não quero (${E.pal.length})`, callback_data: 'fp' }]] } };
}
function telaGrupo(g, p) {
  const l = doGrupo(g); const np = Math.max(1, Math.ceil(l.length / POR_PAG)); p = Math.min(Math.max(0, p | 0), np - 1);
  const b = l.slice(p * POR_PAG, (p + 1) * POR_PAG).map(x => [{ text: `${x.on ? '✅' : '❌'} ${x.n}`.slice(0, 60), callback_data: `ft:${kid(x.s)}:${g}:${p}` }]);
  if (np > 1) b.push([{ text: '⬅️', callback_data: `fg:${g}:${(p - 1 + np) % np}` }, { text: `${p + 1}/${np}`, callback_data: `fg:${g}:${p}` }, { text: '➡️', callback_data: `fg:${g}:${(p + 1) % np}` }]);
  if (g !== 'fora' && g !== 'bloq') b.push([{ text: '❌ Desligar todos', callback_data: `fa:${g}:0` }, { text: '✅ Ligar todos', callback_data: `fa:${g}:1` }]);
  b.push([{ text: '⬅️ Voltar aos grupos', callback_data: 'fm' }]);
  return { text: `<b>${GRUPOS[g] || g}</b>\n✅ manda notícia · ❌ não manda. Toque no site para trocar.`, reply_markup: { inline_keyboard: b } };
}
function telaBusca(q) {
  const n = U.norm(q); const l = sites().filter(x => (U.norm(x.n) + ' ' + U.norm(x.s)).replace(/ /g, '').includes(n.replace(/ /g, '')));
  return { text: l.length ? `🔎 <b>${esc(q)}</b> — ${l.length} site(s)${l.length > 20 ? ', mostrando 20' : ''}. Toque para ligar ou desligar.` : `Não achei site com “${esc(q)}”. Para colocar um novo: <code>/adicionar site.com.br</code>`,
    reply_markup: { inline_keyboard: [...l.slice(0, 20).map(x => [{ text: `${x.on ? '✅' : '❌'} ${x.n}`.slice(0, 60), callback_data: `ft:${kid(x.s)}:-:0` }]), [{ text: '⚙️ Todos os grupos', callback_data: 'fm' }]] } };
}
function telaPalavras() {
  const b = []; E.pal.slice(0, 80).forEach((p, k) => { const c = { text: '✖️ ' + p.slice(0, 25), callback_data: 'fd:' + kid(p) }; if (k % 2) b[b.length - 1].push(c); else b.push([c]); });
  b.push([{ text: '⬅️ Voltar', callback_data: 'fm' }]);
  return { text: '🔇 <b>Palavras que não quero</b>\nNotícia com uma delas no título não chega. Toque para tirar da lista.\n\nColocar outra: <code>/bloquear futebol</code>', reply_markup: { inline_keyboard: b } };
}
function bloquearPalavra(p) { p = p.trim().toLowerCase().normalize('NFC'); if (limpo(p).trim().length < 2) return false; if (!E.pal.includes(p)) E.pal.push(p); return true; }
function soltarPalavra(k) { E.pal = E.pal.filter(p => kid(p) !== k); }

// ➕ aceita o endereço do site ou do feed; devolve {ok, nome, s} ou {ok:false}
async function adicionar(txt, ler) {
  let u; try { u = new URL(/^https?:\/\//i.test(txt) ? txt : 'https://' + txt); } catch { return { ok: false }; }
  if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return { ok: false };
  const s = host(u.href); const ja = todas().find(f => sDe(f) === s);
  if (ja) { mudar(s, 1); return { ok: true, nome: ja.n, s }; }
  for (const t of [...new Set([u.href, u.origin + '/feed/', u.origin + '/rss', u.origin + '/rss.xml'])]) {
    try { if ((await ler({ u: t })).length) { E.add.push({ n: s, u: t, i: 'pt', c: 'nacional', g: 'meus', s }); mudar(s, 1); return { ok: true, nome: s, s }; } } catch {}
  }
  return { ok: false };
}
module.exports = { carregar, salvar, usar, ativas, aceita, ligado, siteDe, nomeDe, palavraRuim, sites, doGrupo, porKid, kid, host, mudar, mudarGrupo, telaInicio, telaGrupo, telaBusca, telaPalavras, bloquearPalavra, soltarPalavra, adicionar, escolhas: () => E };
