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
