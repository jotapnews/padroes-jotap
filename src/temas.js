'use strict';
// Compila os temas (42 + transversais + símbolos) e etiqueta textos (destaque vermelho 🔴).
const D = require('./dados');
const U = require('./util');

const TEMAS = [];
function nomeLimpo(s) { return s && s.length < 32 && !/[(—,]/.test(s) ? [s] : []; }
D.T.forEach((r, i) => {
  const [cat, orig, pt, linha, status, assunto, simb, en, ptk, fraco] = r;
  TEMAS.push({ id: 's' + String(i + 1).padStart(2, '0'), tipo: 'sub', cat, orig, pt, linha, status, assunto, simbolos: simb, en, ptk, fraco: !!fraco });
});
D.TRANSVERSAIS.forEach((r, i) => {
  const [orig, pt, linha, status, assunto, simb, en, ptk] = r;
  TEMAS.push({ id: 't' + String(i + 1).padStart(2, '0'), tipo: 'trans', cat: 0, orig, pt, linha, status, assunto, simbolos: simb, en, ptk, fraco: false });
});
D.SIMBOLOS.forEach((r, i) => {
  const [orig, pt, linha, en, ptk] = r;
  TEMAS.push({ id: 'y' + String(i + 1).padStart(2, '0'), tipo: 'simbolo', cat: -1, orig, pt, linha, status: 'SÍMBOLO', assunto: linha, simbolos: [pt], en, ptk, fraco: false });
});
for (const t of TEMAS) {
  const brutos = [...nomeLimpo(t.orig), ...nomeLimpo(t.pt), ...t.en, ...t.ptk];
  const vistos = new Set(); t.tm = [];
  for (const o of brutos) {
    const n = U.norm(o); if (!n || vistos.has(n)) continue;
    if (/^\d+$/.test(n) && n !== '666') continue; // 33 e 322 são comuns demais para notícia
    if (n.length < 3 && n !== 'ia') continue;
    vistos.add(n); t.tm.push({ n, o, w: t.tipo === 'simbolo' && n !== '666' && n.split(' ').length < 2 });
  }
  const vs = new Set(); t.sementes = [t.orig, t.pt, ...t.en.slice(0, 4), ...t.ptk.slice(0, 4)].filter(x => { const k = U.norm(x); if (vs.has(k)) return false; vs.add(k); return true; });
}

const GRUPO = { 'nacoes unidas': 'ONU', 'united nations': 'ONU', 'world health organization': 'OMS', 'organizacao mundial da saude': 'OMS', 'forum economico mundial': 'WEF', 'world economic forum': 'WEF', 'davos': 'WEF', 'klaus schwab': 'WEF', 'moeda digital': 'Moeda digital', 'dinheiro digital': 'Moeda digital', 'digital currency': 'Moeda digital', 'drex': 'Moeda digital', 'implante de chip': 'Chip implantado', 'microchip': 'Chip implantado', 'chip subcutaneo': 'Chip implantado', 'implantable chip': 'Chip implantado', 'globalismo': 'Globalismo', 'globalist': 'Globalismo', 'nova ordem mundial': 'Globalismo' };
const G = a => a.map(o => { const n = U.norm(o); return { n, o, g: GRUPO[n] || o }; });
const GLOBAIS_FORTES = G(['ONU', 'OMS', 'WEF', 'Fórum Econômico Mundial', 'World Economic Forum', 'Nações Unidas', 'United Nations', 'World Health Organization', 'Organização Mundial da Saúde', 'Davos', 'Klaus Schwab', 'Drex', 'passaporte vacinal', 'vaccine passport', 'moeda digital', 'dinheiro digital', 'digital currency', 'implante de chip', 'microchip', 'chip subcutâneo', 'implantable chip', 'tratado pandêmico', 'Nova Ordem Mundial', 'globalismo', 'globalist']);
const GLOBAIS_FRACOS = G(['vigilância', 'surveillance', 'controle social', 'social control', 'censura', 'censorship', 'inteligência artificial', 'artificial intelligence', 'robô', 'robot', 'chip', 'biometria', 'biometric', 'reconhecimento facial', 'facial recognition', 'projeto piloto', 'pilot program', 'lei da mordaça', 'regulação das redes', 'toque de recolher', 'curfew', 'contaminação', 'contamination', 'água contaminada', 'alimento contaminado', 'toxic', 'identidade digital', 'digital identity']);

// contexto que anula o tema (ex.: o jogo Skull and Bones não é a sociedade de Yale)
const NEG = { 'Skull and Bones': /\b(ubisoft|epic games|jogo|jogos|game|games|gameplay|ps5|ps4|xbox|steam|pirata|piratas|navio|navios|temporada|season|trailer)\b/, 'Black Eye Club': /\b(boxe|ufc|mma|luta|nocaute|soco)\b/ };
function achar(txt, n) { return n.length >= 7 ? txt.includes(' ' + n) : txt.includes(' ' + n + ' '); }

// retorna { tem:[ids], ter:[termos], vm:boolean, gl:string|null, fortes, fracos }
function etiquetar(textos, likes = []) {
  const txt = ' ' + U.norm(textos.filter(Boolean).join(' . ')) + ' ';
  const ter = []; const temHits = [];
  let fortes = 0, fracos = 0, gl = null;
  for (const T of TEMAS) {
    if (NEG[T.orig] && NEG[T.orig].test(txt)) continue;
    let h = 0, w = 0; const hs = [];
    for (const m of T.tm) if (achar(txt, m.n)) { if (T.fraco || m.w) w++; else h++; hs.push(m.o); }
    if (!h && !w) continue;
    if (h) { temHits.push([T.id, h + w]); fortes += h; fracos += w; ter.push(...hs); }
    else if (w >= 2) { temHits.push([T.id, w]); fracos += w; ter.push(...hs); }
    else fracos += 1;
  }
  for (const g of GLOBAIS_FORTES) if (achar(txt, g.n)) { fortes++; ter.push(g.o); if (!gl) gl = g.g; }
  for (const g of GLOBAIS_FRACOS) if (achar(txt, g.n)) { fracos++; ter.push(g.o); }
  for (const l of likes) if (l.length > 3 && achar(txt, l)) { fortes++; ter.push('👍 ' + l); }
  temHits.sort((a, b) => b[1] - a[1]);
  return { tem: temHits.map(x => x[0]), ter: [...new Set(ter)].slice(0, 8), vm: fortes > 0 || fracos >= 2, gl, fortes, fracos };
}

const porId = Object.fromEntries(TEMAS.map(t => [t.id, t]));
const PRIO = { sub: 3, trans: 2, simbolo: 1 };
module.exports = { TEMAS, porId, etiquetar, PRIO, GLOBAIS_FORTES };
