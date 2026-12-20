'use strict';
// Pesquisa na web sem chave: DuckDuckGo (HTML) -> Bing (HTML) -> Wikipédia; e leitura do texto das páginas.
const U = require('./util');

const limpa = h => U.semHtml(String(h || '')).replace(/\s+/g, ' ').trim();

function decodeDdg(href) {
  try { const h = href.startsWith('//') ? 'https:' + href : href; const u = new URL(h); const r = u.searchParams.get('uddg'); return r ? decodeURIComponent(r) : h; } catch { return href; }
}
function decodeBing(href) {
  try { const u = new URL(href); if (/bing\.com$/.test(u.hostname) && u.pathname.startsWith('/ck/')) { const v = u.searchParams.get('u'); if (v && v.startsWith('a1')) return Buffer.from(v.slice(2).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); } } catch {}
  return href;
}
function parseDdg(html) {
  const links = [...html.matchAll(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  const snips = [...html.matchAll(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/g)];
  return links.map((m, i) => ({ titulo: limpa(m[2]), url: decodeDdg(U.decEnt(m[1])), trecho: limpa((snips[i] || [])[1]) })).filter(r => /^https?:/.test(r.url) && r.titulo);
}
function parseBing(html) {
  const out = [];
  for (const b of html.split(/<li class="b_algo"/).slice(1)) {
    const a = /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(b); if (!a) continue;
    const p = /<p[^>]*>([\s\S]*?)<\/p>/.exec(b);
    out.push({ titulo: limpa(a[2]), url: decodeBing(U.decEnt(a[1])), trecho: limpa(p && p[1]) });
  }
  return out.filter(r => /^https?:/.test(r.url) && r.titulo);
}

async function ddg(q) { const r = await U.baixar('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q) + '&kl=br-pt', { timeout: 12000 }); return parseDdg(U.decodificar(r.buf, r.tipo)); }
async function bing(q) { const r = await U.baixar('https://www.bing.com/search?q=' + encodeURIComponent(q) + '&setlang=pt-BR&cc=BR', { timeout: 12000 }); return parseBing(U.decodificar(r.buf, r.tipo)); }
async function wiki(q, lang = 'pt') {
  try {
    const r = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json&utf8=1`, { headers: { 'user-agent': 'padroes-bot/1.0 (pesquisa pessoal)' }, signal: AbortSignal.timeout(10000) });
    const j = await r.json(); const out = [];
    for (const x of (j.query && j.query.search) || []) {
      const t = x.title; const s = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t)}`, { headers: { 'user-agent': 'padroes-bot/1.0 (pesquisa pessoal)' }, signal: AbortSignal.timeout(10000) }).then(z => z.json()).catch(() => ({}));
      out.push({ titulo: 'Wikipédia: ' + t, url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}`, trecho: limpa(s.extract || x.snippet) });
    }
    return out;
  } catch { return []; }
}

// junta buscadores; devolve até n resultados sem repetir endereço
async function buscar(q, n = 6) {
  let r = []; const erros = [];
  try { r = await ddg(q); } catch (e) { erros.push('ddg: ' + e.message); }
  if (r.length < 3) { try { r = r.concat(await bing(q)); } catch (e) { erros.push('bing: ' + e.message); } }
  const w = await wiki(q); const vistos = new Set(), out = [];
  for (const x of [...r.slice(0, n - 1), ...w.slice(0, 2), ...r.slice(n - 1)]) { const k = x.url.replace(/[#?].*$/, ''); if (vistos.has(k)) continue; vistos.add(k); out.push(x); }
  if (!out.length && erros.length) console.error('busca sem resultado:', erros.join(' | '));
  return out.slice(0, n);
}

async function lerPagina(url, max = 2200) {
  try {
    if (/\.(pdf|docx?|xlsx?|zip|mp4|mp3)(\?|$)/i.test(url)) return '';
    const r = await U.baixar(url, { timeout: 9000 }); if (!/html|text/i.test(r.tipo || 'html')) return '';
    return U.extrairTexto(U.decodificar(r.buf, r.tipo)).join(' ').replace(/\s+/g, ' ').slice(0, max);
  } catch { return ''; }
}

module.exports = { buscar, lerPagina, parseDdg, parseBing, decodeDdg, decodeBing };
