'use strict';
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function baixar(url, { timeout = 12000, headers = {} } = {}) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8', ...headers }, redirect: 'follow', signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  return { buf, tipo: r.headers.get('content-type') || '', url: r.url };
}

function decodificar(buf, tipo = '') {
  const head = buf.subarray(0, 1500).toString('latin1');
  const m = /encoding=["']([\w-]+)/i.exec(head) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head) || /charset=([\w-]+)/i.exec(tipo);
  const enc = (m && m[1] || 'utf-8').toLowerCase();
  try { return new TextDecoder(enc).decode(buf); } catch { return buf.toString('utf8'); }
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ccedil: 'ç', Ccedil: 'Ç', atilde: 'ã', Atilde: 'Ã', otilde: 'õ', Otilde: 'Õ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', uuml: 'ü', ordm: 'º', ordf: 'ª', laquo: '«', raquo: '»', copy: '©' };
function decEnt(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { try { return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)); } catch { return ' '; } }
    return ENT[e] !== undefined ? ENT[e] : m;
  });
}
function semHtml(s) {
  if (!s) return '';
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = decEnt(s);
  s = s.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, '. ').replace(/<[^>]+>/g, ' ');
  s = decEnt(s);
  return s.replace(/\s+/g, ' ').replace(/(\.\s*){2,}/g, '. ').trim();
}

function tag(x, nome) {
  const re = new RegExp('<' + nome + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + nome + '>', 'i');
  const m = re.exec(x);
  if (!m) return '';
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
}
function attr(x, nome) { const m = new RegExp('\\b' + nome + '\\s*=\\s*["\']([^"\']*)["\']', 'i').exec(x); return m ? decEnt(m[1]) : ''; }

function parseFeed(xml) {
  const out = [];
  let blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi);
  if (!blocos || !blocos.length) blocos = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi);
  if (!blocos || !blocos.length) blocos = xml.match(/<url>[\s\S]*?<\/url>/gi) || [];
  for (const b of blocos) {
    const titulo = semHtml(tag(b, 'title') || tag(b, 'news:title'));
    let link = semHtml(tag(b, 'link')) || semHtml(tag(b, 'loc'));
    if (!link || !/^https?:/i.test(link)) {
      const ls = b.match(/<link\b[^>]*>/gi) || [];
      const alt = ls.find(l => /rel=["']alternate["']/i.test(l)) || ls.find(l => /href=/i.test(l));
      if (alt) link = attr(alt, 'href') || link;
    }
    if (!link && /<guid[^>]*isPermaLink="true"/i.test(b)) link = semHtml(tag(b, 'guid'));
    if (!link) { const g = semHtml(tag(b, 'guid')); if (/^https?:/i.test(g)) link = g; }
    const dstr = tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date') || tag(b, 'news:publication_date') || tag(b, 'lastmod');
    let data = null; if (dstr) { const d = new Date(semHtml(dstr)); if (!isNaN(d) && d.getTime() < Date.now() + 864e5 * 2) data = d.toISOString(); }
    const bruto = tag(b, 'content:encoded') || tag(b, 'description') || tag(b, 'summary') || tag(b, 'content') || tag(b, 'media:description');
    let img = '', vid = '';
    const enc = (b.match(/<enclosure\b[^>]*>/gi) || []);
    for (const e of enc) { const u = attr(e, 'url'), ty = attr(e, 'type'); if (/image/i.test(ty) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u)) img = img || u; else if (/video/i.test(ty) || /\.(mp4|webm)(\?|$)/i.test(u)) vid = vid || u; }
    for (const e of (b.match(/<media:content\b[^>]*>/gi) || [])) { const u = attr(e, 'url'), ty = attr(e, 'type') + attr(e, 'medium'); if (/video/i.test(ty)) vid = vid || u; else if (u && (/image/i.test(ty) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u) || !ty)) img = img || u; }
    if (!img) { const th = (b.match(/<media:thumbnail\b[^>]*>/i) || [''])[0]; img = attr(th, 'url'); }
    if (!img) { const th = (b.match(/<image:loc>([^<]+)</i) || [])[1]; if (th) img = th.trim(); }
    if (!img) { const m = /<img\b[^>]*\bsrc=["']([^"']+)["']/i.exec(decEnt(bruto)); if (m) img = m[1]; }
    const yt = tag(b, 'yt:videoId'); if (yt) { vid = 'yt:' + yt; if (!img) img = 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg'; }
    if (img && img.startsWith('//')) img = 'https:' + img;
    if (img && !/^https?:/i.test(img)) img = '';
    const fonte = (/<source\b[^>]*url=["']([^"']+)["']/i.exec(b) || [])[1] || '';
    const fonteNome = semHtml(tag(b, 'source'));
    if (titulo && link) out.push({ titulo, link, data, resumo: semHtml(bruto), img, vid, fonteUrl: fonte, fonteNome });
  }
  return out;
}

const STOP = new Set(('de da do das dos e o a os as um uma uns umas em no na nos nas por para com sem sob sobre entre ate que se ao aos mais menos como mas ou nao sim ja ser foi sao era tem teve ter vai vao pode apos ainda seu sua seus suas esta este esse essa isso isto the of and to in is for with on that at by from as an be are was were it its this these those or not has have had will would can could after over into than new says say said about out up their his her they them what who how why when where which more most one two also but all you your we our i he she us de la el los las del por una con para que en y se lo le su al es').split(' '));
function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function tokens(s) { return norm(s).split(' ').filter(t => t.length > 2 && !STOP.has(t)); }
function h64(t) { const b = crypto.createHash('md5').update(t).digest(); return [b.readUInt32BE(0), b.readUInt32BE(4)]; }
function simhash(toks) {
  const v = new Array(64).fill(0);
  for (const t of toks) { const h = h64(t); for (let i = 0; i < 32; i++) { v[i] += (h[0] >>> i) & 1 ? 1 : -1; v[32 + i] += (h[1] >>> i) & 1 ? 1 : -1; } }
  let a = 0, b = 0; for (let i = 0; i < 32; i++) { if (v[i] > 0) a |= 1 << i; if (v[32 + i] > 0) b |= 1 << i; }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
function pop(x) { x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
function hamming(a, b) { if (!a || !b) return 64; return pop((parseInt(a.slice(0, 8), 16) ^ parseInt(b.slice(0, 8), 16)) >>> 0) + pop((parseInt(a.slice(8), 16) ^ parseInt(b.slice(8), 16)) >>> 0); }
function jaccard(a, b) { if (!a.length || !b.length) return 0; const A = new Set(a); let i = 0; const B = new Set(b); for (const x of B) if (A.has(x)) i++; return i / (A.size + B.size - i); }

const TRACK = /^(utm_|fbclid|gclid|mc_|ref$|ref_|src$|source$|igshid|yclid|_ga|cmpid|at_|cb$|amp$|output$|share|s$|si$|feature$)/i;
function canonUrl(u) {
  try {
    const x = new URL(u); x.hash = '';
    for (const k of [...x.searchParams.keys()]) if (TRACK.test(k)) x.searchParams.delete(k);
    let p = x.pathname.replace(/\/amp\/?$/, '').replace(/\/+$/, '');
    const q = x.searchParams.toString();
    return x.hostname.replace(/^(www|m|amp)\./, '').toLowerCase() + p + (q ? '?' + q : '');
  } catch { return u; }
}
function dominio(u) { try { return new URL(u).hostname.replace(/^(www|m|amp)\./, '').toLowerCase(); } catch { return ''; } }
const id12 = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

// Texto promocional: remove frases de venda/assinatura/apoio/chamada para seguir
const PROMO = /(fa[cç]a parte|participe d|entre agora|acesse agora|canal secreto|assine\b|assinatura|inscreva|inscri[cç][aã]o aberta|compre\b|comprar\b|desconto|cupom|promo[cç][aã]o|oferta|vital[ií]cio|apoie|apoio financeiro|doe\b|doa[cç][aã]o|\bpix\b|patreon|apoia\.se|seja (um )?membro|membros? premium|link na bio|siga[- ]nos|siga o canal|siga (a gente|no)|curta e compartilhe|sininho|entre (no|em nosso) grupo|junte-se|mentoria|cadastre-se|clique aqui|garanta\b|vagas limitadas|subscribe|follow us|donate|discount|sponsor|affiliate|use o c[oó]digo|newsletter|baixe o app|receba (as )?not[ií]cias|participe do grupo|whatsapp|read more|leia mais|continue (lendo|reading)|the post .* appeared first|appeared first on|saiba mais em|todos os direitos|cookies|acesse (o )?(site|nosso)|compartilhe esta)/i;
const PROMO_TITULO = /(cupom de desconto|compre agora|ofertas? imperd|black friday|% off|use o cupom|link na bio|inscreva-se|assine j[aá]|oferta rel[aâ]mpago|promo[cç][aã]o imperd|com cupom|cupom (de|na|no|da|do) |% mais barat|mais barat[oa] (em|com|na|no)|promo[cç][aã]o hist[oó]rica|cai para R\$|em oferta|chamada de encerramento|[uú]ltimas vagas|matr[ií]culas abertas|acesso vital[ií]cio|aula gratuita|garanta sua vaga)/i;
const PAGTO = /(hotmart|eduzz|kiwify|monetizze|pagseguro|mercadopago|paypal|patreon|apoia\.se|catarse|buymeacoffee|ko-fi|checkout|\bpix\b|chave pix|vakinha|picpay|gofundme|subscribestar|donorbox|pay\.)/i;
const META = /^(por:|por [A-ZÁÉÍÓÚ][a-zá-ú]+ [A-ZÁÉÍÓÚ][a-zá-ú]+\s*\.?$|fotos?:|imagem:|cr[eé]dito|fonte:|atualizad|publicad|reda[cç][aã]o\b|\d{1,2}\/\d{1,2}\/\d{2,4}|\d{1,2} de [a-zç]+ de \d{4}\.?$|\d{1,2}[:h]\d{2}\.?$|by [A-Z][a-z]+ [A-Z][a-z]+\.?$|photo:|image:|credit)/i;
function limpaPromo(txt) {
  if (!txt) return '';
  txt = txt.replace(/https?:\/\/\S+/g, ' ').replace(/[▶►➡👉🔗]+/g, '. ').replace(/\s+/g, ' ');
  const fr = txt.split(/(?<=[.!?…])\s+|\s+[-–—|]\s+(?=[A-ZÁÉÍÓÚ])/).filter(f => f.length > 3 && !PROMO.test(f) && !PAGTO.test(f) && !PROMO_TITULO.test(f) && !META.test(f.trim()));
  return fr.join(' ').trim();
}

const PT_W = [' de ', ' que ', ' nao ', ' para ', ' com ', ' uma ', ' os ', ' em ', ' do ', ' da ', ' dos ', ' as ', ' no ', ' na ', ' por ', ' mais ', ' sao ', ' foi ', ' ao ', ' se '];
const EN_W = [' the ', ' of ', ' and ', ' to ', ' in ', ' is ', ' for ', ' with ', ' on ', ' that ', ' are ', ' was ', ' by ', ' from ', ' as ', ' at ', ' it ', ' be ', ' this ', ' will '];
const ES_W = [' el ', ' los ', ' las ', ' del ', ' una ', ' con ', ' por ', ' para ', ' que ', ' en ', ' y ', ' es ', ' se ', ' un ', ' al ', ' su ', ' pero ', ' como '];
function idioma(txt, padrao = 'pt') {
  const raw = txt || '';
  if (/[\u4e00-\u9fff]/.test(raw)) return 'zh'; if (/[\u3040-\u30ff]/.test(raw)) return 'ja'; if (/[\u0400-\u04ff]/.test(raw)) return 'ru'; if (/[\u0600-\u06ff]/.test(raw)) return 'ar';
  const t = ' ' + norm(raw) + ' '; const c = l => l.reduce((n, w) => n + (t.includes(w) ? 1 : 0), 0);
  let pt = c(PT_W), en = c(EN_W), es = c(ES_W);
  if (/[çãõ]/i.test(raw)) pt += 2;
  if (/[ñ¿¡]/i.test(raw)) es += 2;
  const m = Math.max(pt, en, es);
  if (m === 0) return padrao;
  if (pt === m && (pt > en || padrao === 'pt')) return 'pt';
  if (en === m && en > pt) return 'en';
  if (es === m && es > pt) return 'es';
  return padrao;
}

// resumo extrativo simples: pontua frases pela frequência das palavras
function resumir(texto, n = 4) {
  const fr = texto.split(/(?<=[.!?…])\s+/).map(s => s.trim()).filter(s => s.length > 50 && s.length < 400 && !PROMO.test(s));
  if (fr.length <= n) return fr;
  const freq = {}; for (const f of fr) for (const t of tokens(f)) freq[t] = (freq[t] || 0) + 1;
  const pts = fr.map((f, i) => { const tk = tokens(f); const s = tk.reduce((a, t) => a + freq[t], 0) / (tk.length || 1) + (i < 3 ? 2 : 0); return { f, i, s }; });
  return pts.sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.f);
}

function extrairTexto(html) {
  html = html.replace(/<(script|style|noscript|nav|footer|aside|header|form|svg|iframe)[\s\S]*?<\/\1>/gi, ' ');
  const art = /<article[\s\S]*?<\/article>/i.exec(html);
  const base = art ? art[0] : html;
  const ps = (base.match(/<p[\s>][\s\S]*?<\/p>/gi) || []).map(p => semHtml(p)).filter(p => p.length > 60 && !PROMO.test(p));
  return ps;
}
function metaImg(html) {
  const m = /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]*content=["']([^"']+)["']/i.exec(html) || /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i.exec(html) || /<meta[^>]+name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i.exec(html);
  return m ? decEnt(m[1]) : '';
}
function metaDesc(html) {
  const m = /<meta[^>]+property=["']og:description["'][^>]*content=["']([^"']+)["']/i.exec(html) || /<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["']/i.exec(html);
  return m ? semHtml(m[1]) : '';
}

async function pool(lista, n, fn) {
  let i = 0; const res = new Array(lista.length);
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => {
    while (i < lista.length) { const k = i++; try { res[k] = await fn(lista[k], k); } catch (e) { res[k] = { erro: e.message }; } }
  }));
  return res;
}

module.exports = { UA, baixar, decodificar, semHtml, decEnt, tag, attr, parseFeed, norm, tokens, simhash, hamming, jaccard, canonUrl, dominio, id12, PROMO, PROMO_TITULO, limpaPromo, idioma, resumir, extrairTexto, metaImg, metaDesc, pool, STOP };

