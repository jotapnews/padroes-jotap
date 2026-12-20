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
