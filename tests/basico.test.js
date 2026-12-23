const test = require('node:test'); const assert = require('node:assert');
const U = require('../src/util'); const { etiquetar } = require('../src/temas');
test('etiqueta tema forte e ignora texto comum', () => {
  assert.ok(etiquetar(['OMS aprova tratado pandêmico'])['vm']);
  assert.strictEqual(etiquetar(['Previsão do tempo para o fim de semana'])['vm'], false);
});
test('jogo Skull and Bones não vira tema', () => {
  assert.strictEqual(etiquetar(['Ubisoft lança nova temporada de Skull and Bones']).tem.length, 0);
});
test('anti-repetição: títulos iguais têm simhash próximo', () => {
  const a = U.simhash(U.tokens('STF condena ex-assessor a 11 anos de prisão')), b = U.simhash(U.tokens('STF condena ex-assessor a 11 anos de prisão!'));
  assert.ok(U.hamming(a, b) <= 4);
});
test('promoção de venda é removida', () => { assert.ok(!/cupom/i.test(U.limpaPromo('Notícia importante. Use o cupom DESCONTO10 agora!'))); });

const BU = require('../src/busca');
test('parse DuckDuckGo: decodifica o redirecionamento e pega título/trecho', () => {
  const html = '<a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexemplo.gov.br%2Frab&amp;rut=x">Registro <b>Aeronáutico</b> Brasileiro</a><a class="result__snippet" href="x">Há 22 mil aeronaves <b>registradas</b>.</a>';
  const r = BU.parseDdg(html); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].url, 'https://exemplo.gov.br/rab'); assert.match(r[0].titulo, /Registro Aeronáutico/); assert.match(r[0].trecho, /22 mil aeronaves/);
});
test('parse Bing: resultado simples e link de rastreio em base64', () => {
  const alvo = 'https://www.anac.gov.br/rab'; const b64 = 'a1' + Buffer.from(alvo).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const html = `<li class="b_algo"><h2><a href="https://www.bing.com/ck/a?!&&p=1&u=${b64}&ntb=1">RAB - ANAC</a></h2><p>Consulta ao registro.</p></li>`;
  const r = BU.parseBing(html); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].url, alvo); assert.strictEqual(r[0].titulo, 'RAB - ANAC');
});

const F = require('../src/feeds');
const CAT = [{ n: 'Bom', u: 'https://bom.com/feed/', g: 'tec', s: 'bom.com' }, { n: 'Velho', u: 'https://velho.com/feed/', s: 'velho.com', off: 1 }, { n: 'Busca: X', u: 'https://news.google.com/x', g: 'regiao', s: 'busca:X', gn: 1 }];
test('sites: retirado não entra, desligar e religar funciona', () => {
  F.usar(CAT, {}); assert.deepStrictEqual(F.ativas().map(f => f.n), ['Bom', 'Busca: X']);
  F.mudar('bom.com', false); F.mudar('velho.com', true); assert.deepStrictEqual(F.ativas().map(f => f.n), ['Velho', 'Busca: X']);
  assert.strictEqual(F.aceita({ s: 'bom.com', titulo: 'Qualquer coisa' }), false);
});
test('sites: matéria da busca por cidade só cai se o usuário bloqueou o site', () => {
  F.usar(CAT, {}); const i = { s: 'velho.com', gn: 1, titulo: 'Notícia de Dracena' }; assert.ok(F.aceita(i)); F.mudar('velho.com', false); assert.ok(!F.aceita(i));
});
test('sites: palavra barrada respeita acento e palavra inteira', () => {
  F.usar(CAT, {}); const v = t => F.aceita({ s: 'bom.com', titulo: t });
  assert.ok(!v('Novo anime estreia hoje')); assert.ok(!v('Mangá ganha edição')); assert.ok(v('Safra de manga cresce no Oeste Paulista')); assert.ok(v('Projeto que anima a cidade'));
});
test('sites: botões cabem no limite do Telegram (64 bytes) e o catálogo real tem todos os grupos', () => {
  F.carregar(); const ts = [F.telaInicio(), F.telaPalavras(), F.telaBusca('uol'), ...['regiao', 'grandes', 'tec', 'curio', 'consp', 'oficial', 'fora'].map(g => { assert.ok(F.doGrupo(g).length, g); return F.telaGrupo(g, 0); })];
  for (const t of ts) { assert.ok(t.text.length < 4000); for (const b of t.reply_markup.inline_keyboard.flat()) assert.ok(Buffer.byteLength(b.callback_data) <= 64, b.callback_data); }
});
