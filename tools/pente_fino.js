'use strict';
// Pente fino de 23/12/2026: monta data/fontes.json (ligados por grupo + retirados com off:1). Uso: node tools/pente_fino.js antigas.json teste.json
const fs = require('fs'); const path = require('path');
const velhas = JSON.parse(fs.readFileSync(process.argv[2])), teste = JSON.parse(fs.readFileSync(process.argv[3]));
const host = u => new URL(u).hostname.replace(/^www\./, ''); const S = {};
const out = []; const por = (g, l) => { for (const [n, u, s, x] of l) out.push(Object.assign({ n, u, i: 'pt', c: g === 'oficial' ? 'oficial' : 'nacional', g, s: s || host(u) }, x)); };
const gn = (nome, q, m) => [`Busca: ${nome}`, `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, 'busca:' + nome, { gn: 1, m }];
const wp = (n, d) => [n, `https://${d}/feed/`, d];
por('regiao', [wp('Portal Regional (Dracena)', 'portalregional.net.br'), wp('Impacto (Adamantina)', 'impactonoticias.com.br'), wp('Adamantina Net', 'adamantinanet.com.br'),
  ['Andravirtual (Andradina)', 'https://andravirtual.com.br/rss'], ['AtaNews (Araçatuba)', 'https://atanews.com.br/rss.xml'], wp('O Liberal Regional (Araçatuba)', 'oliberalregional.com.br'), wp('Assiscity (Assis)', 'assiscity.com'),
  ['G1 Rio Preto e Araçatuba', 'https://g1.globo.com/rss/g1/sp/sao-jose-do-rio-preto-aracatuba/', 'g1.globo.com/rio-preto-aracatuba'], ['G1 Bauru e Marília', 'https://g1.globo.com/rss/g1/sp/bauru-marilia/', 'g1.globo.com/bauru-marilia'],
  gn('Junqueirópolis', 'Junqueirópolis', 'junqueiropolis'), gn('Dracena', 'Dracena SP', 'dracena'), gn('Tupi Paulista, Panorama e Ouro Verde', '"Tupi Paulista" OR "Ouro Verde" OR "Panorama" SP', 'tupi paulista|panorama sp|ouro verde sp'),
  gn('Presidente Prudente', '"Presidente Prudente"', '(?<!rua |avenida )presidente prudente'), gn('Venceslau e Epitácio', '"Presidente Venceslau" OR "Presidente Epitácio"', 'presidente (venceslau|epitacio)'),
  gn('Andradina', 'Andradina -"Nova Andradina"', '(?<!nova )andradina'), gn('Araçatuba', 'Araçatuba', 'aracatuba'), gn('Adamantina, Lucélia e Osvaldo Cruz', 'Adamantina OR Lucélia OR "Osvaldo Cruz" SP', 'adamantina|lucelia|osvaldo cruz sp'),
  gn('Alta e Oeste Paulista', '"Alta Paulista" OR "Oeste Paulista"', '(alta|oeste) paulista')]);
por('grandes', [...['brasil', 'mundo', 'politica', 'economia'].map(x => ['G1', `https://g1.globo.com/rss/g1/${x}/`, 'g1.globo.com']), ['UOL', 'https://rss.uol.com.br/feed/noticias.xml', 'uol.com.br'],
  ['Folha de S.Paulo', 'https://feeds.folha.uol.com.br/emcimadahora/rss091.xml', 'folha.uol.com.br'], ['BBC Brasil', 'https://feeds.bbci.co.uk/portuguese/rss.xml', 'bbc.com'], ['DW Brasil', 'https://rss.dw.com/rdf/rss-br-all', 'dw.com'], ['Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', 'agenciabrasil.ebc.com.br']]);
por('tec', [['G1 Tecnologia', 'https://g1.globo.com/rss/g1/tecnologia/', 'g1.globo.com/tecnologia'], wp('Olhar Digital', 'olhardigital.com.br'), ['Inovação Tecnológica', 'https://www.inovacaotecnologica.com.br/boletim/rss.xml'], wp('Meio Bit', 'meiobit.com')]);
por('curio', [wp('Superinteressante', 'super.abril.com.br'), ['Revista Galileu', 'https://revistagalileu.globo.com/rss/galileu'], wp('Aventuras na História', 'aventurasnahistoria.com.br'), ['Mistérios do Mundo', 'https://www.misteriosdomundo.org/feed/'], ['ScienceAlert (inglês)', 'https://www.sciencealert.com/feed', 'sciencealert.com', { i: 'en' }]]);
const FICA = {
  regiao: { 'sigamais.com': 'Siga Mais (Adamantina)', 'giromarilia.com.br': 'Giro Marília', 'marilianoticia.com.br': 'Marília Notícia', 'conexaomarilia.com.br': 'Conexão Marília', 'regiaonoroeste.com': 'Região Noroeste (Fernandópolis)', 'diariodevotuporanga.com.br': 'Diário de Votuporanga', 'gazetainterior.com.br': 'Gazeta do Interior (Rio Preto)', 'agenciasp.sp.gov.br': 'Agência SP (governo do estado)' },
  grandes: { 'admin.cnnbrasil.com.br': 'CNN Brasil', 'terra.com.br': 'Terra', 'metropoles.com': 'Metrópoles', 'poder360.com.br': 'Poder360', 'oantagonista.com.br': 'O Antagonista', 'revistaoeste.com': 'Revista Oeste', 'congressoemfoco.com.br': 'Congresso em Foco', 'infomoney.com.br': 'InfoMoney', 'brasilinovador.com.br': 'Brasil Inovador', 'boatos.org': 'Boatos.org (checagem)' },
  tec: { 'feeds2.feedburner.com': 'Canaltech', 'tecnoblog.net': 'Tecnoblog', 'mundoconectado.com.br': 'Mundo Conectado', 'tudocelular.com': 'TudoCelular', 'hardware.com.br': 'Hardware.com.br', 'sempreupdate.com.br': 'SempreUpdate', 'ceviu.com.br': 'CEVIU News' },
  curio: { 'socientifica.com.br': 'SoCientífica', 'clickpetroleoegas.com.br': 'Click Petróleo e Gás', 'metsul.com': 'MetSul (clima)', 'meteored.com.br': 'Meteored (clima)', 'cnpem.br': 'CNPEM (ciência)' } };
const SITE = { 'admin.cnnbrasil.com.br': 'cnnbrasil.com.br', 'feeds2.feedburner.com': 'canaltech.com.br' };
let quebrados = 0; const tem = new Set(out.map(f => f.s));
velhas.forEach((f, k) => {
  const r = teste[k]; if (r.u !== f.u) throw new Error('ordem'); if (!r.q || r.d > 60) { quebrados++; return; }
  const h = host(f.u); if (tem.has(h)) return; const g = Object.keys(FICA).find(x => FICA[x][h]);
  if (g) out.push({ ...f, n: FICA[g][h], g, s: SITE[h] || h });
  else if (k < 30) out.push({ ...f, g: f.c === 'oficial' ? 'oficial' : 'consp', s: f.u.includes('youtube') ? 'yt:' + f.n : h });
  else out.push({ ...f, s: h, off: 1 });
});
for (const g in FICA) for (const h in FICA[g]) if (!out.some(f => f.n === FICA[g][h])) console.log('FALTOU', h);
fs.writeFileSync(path.join(__dirname, '../data/fontes.json'), '[\n' + out.map(f => JSON.stringify(f)).join(',\n') + '\n]');
console.log({ ligados: out.filter(f => !f.off).length, retirados: out.filter(f => f.off).length, quebrados });
