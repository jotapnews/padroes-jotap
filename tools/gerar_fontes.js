'use strict';
// Roda NO PC (a partir do painel): node nuvem/tools/gerar_fontes.js
// Gera nuvem/data/fontes.json só com feeds RSS/YouTube (sem chaves, sem segredos).
const fs = require('fs'), path = require('path');
const N = require('../../servidor/nucleo.js');
let corr = {}; try { corr = JSON.parse(fs.readFileSync(path.join(__dirname, '../../data/corrigidas.json'), 'utf8')); } catch {}
const out = []; const vistos = new Set();
for (const s of N.todosSensores()) {
  for (const f of s.fontes || []) {
    let url = null;
    if (f.kind === 'rss' && f.ref) url = (corr[s.id] && corr[s.id][f.ref]) || f.ref;
    else if (f.kind === 'youtube' && /^UC[\w-]{20,}$/.test(f.ref || '')) url = 'https://www.youtube.com/feeds/videos.xml?channel_id=' + f.ref;
    if (!url || vistos.has(url)) continue; vistos.add(url);
    out.push({ n: s.nome, u: url, i: s.idioma || 'pt', c: s.camada });
  }
}
fs.writeFileSync(path.join(__dirname, '../data/fontes.json'), JSON.stringify(out));
console.log('fontes:', out.length);
