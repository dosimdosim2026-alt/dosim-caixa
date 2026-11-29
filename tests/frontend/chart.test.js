'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { loadFront } = require('../helpers/front');

const f = loadFront(['js_core.html', 'js_dashboard.html']);
const serie = [1, 2, 3, 4, 5, 6].map(i => ({ mes: `2026-0${i}`, entradas: i * 21234.56, saidas: i * 9876.54 }));
const svg = (W, s = serie, opts = null) => f.eval(`lineChartSvg(${JSON.stringify(s)}, ${W}, ${JSON.stringify(opts)})`);

/** Rótulos de valor: horizontais, centralizados no ponto (text-anchor=middle). */
function rotulos(s) {
  const re = /<text class="v (in|out)" x="([\d.]+)" y="([\d.-]+)" text-anchor="middle" style="font-size:(\d+)px">([^<]+)<\/text>/g;
  return [...s.matchAll(re)].map(m => ({ cls: m[1], x: +m[2], y: +m[3], fs: +m[4], texto: m[5], larg: m[5].length * +m[4] * 0.62 }));
}
const pontos = s => [...s.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" [^>]*stroke="var\(--(in|out)\)"/g)].map(m => ({ x: +m[1], y: +m[2], r: +m[3], cls: m[4] }));

describe('Gráfico em linhas (entradas x saídas)', () => {
  test('uma linha por série, um ponto por período e um valor por ponto não zerado', () => {
    const s = svg(360);
    assert.equal((s.match(/<polyline/g) || []).length, 2);
    assert.equal(pontos(s).length, 12); assert.equal(rotulos(s).length, 12);
    assert.ok(!/<rect/.test(s));
  });
  test('valores na horizontal e centralizados no ponto (sem rotação)', () => {
    const s = svg(360); assert.ok(!/rotate\(/.test(s));
    const px = pontos(s).map(p => p.x);
    for (const r of rotulos(s)) assert.ok(px.some(x => Math.abs(x - r.x) < 0.01), `rótulo ${r.texto} fora do centro de um ponto`);
  });
  test('valor zerado desenha o ponto na linha de base, mas sem rótulo', () => {
    const s = svg(400, [{ mes: '2026-01', entradas: 0, saidas: 50 }, { mes: '2026-02', entradas: 0, saidas: 0 }]);
    assert.equal(pontos(s).length, 4); assert.equal(rotulos(s).length, 1);
  });
  test('o maior valor toca o topo da área e os demais são proporcionais', () => {
    const s = svg(400, [{ mes: '2026-01', entradas: 100, saidas: 50 }]), p = pontos(s);
    const e = p.find(x => x.cls === 'in'), o = p.find(x => x.cls === 'out'), base = e.y + 120;
    assert.equal(base - o.y, 60);
  });
  test('não gera NaN/undefined e usa a largura recebida', () => {
    for (const W of [252, 360, 600]) { const s = svg(W); assert.ok(!/NaN|undefined/.test(s), `W=${W}`); assert.match(s, new RegExp(`width="${W}"`)); assert.match(s, new RegExp(`viewBox="0 0 ${W} `)); }
  });
  test('mostra os 6 nomes de mês', () => {
    assert.deepEqual([...svg(360).matchAll(/text-anchor="middle"[^>]*>([a-z]{3})<\/text>/g)].map(m => m[1]), ['jan', 'fev', 'mar', 'abr', 'mai', 'jun']);
  });
  test('celular (<460px): valores sem centavos; desktop: com centavos', () => {
    assert.ok(rotulos(svg(360)).every(r => !/,\d{2}$/.test(r.texto))); assert.ok(rotulos(svg(700)).every(r => /,\d{2}$/.test(r.texto)));
  });
  test('valores em reais, nas cores das séries', () => {
    const r = rotulos(svg(360)); assert.ok(r.every(x => /^R\$\s/.test(x.texto.replace(/ /g, ' ')))); assert.ok(r.some(x => x.cls === 'in') && r.some(x => x.cls === 'out'));
  });
  test('no mesmo dia, entrada e saída nunca disputam o mesmo lugar: o maior fica em cima, o menor embaixo do ponto', () => {
    const r = rotulos(svg(360, [{ mes: '2026-01', entradas: 300, saidas: 100 }, { mes: '2026-02', entradas: 100, saidas: 300 }])), p = pontos(svg(360, [{ mes: '2026-01', entradas: 300, saidas: 100 }, { mes: '2026-02', entradas: 100, saidas: 300 }]));
    for (const x of r) { const pt = p.find(q => q.cls === x.cls && Math.abs(q.x - x.x) < 0.01), alto = r.filter(y => Math.abs(y.x - x.x) < 0.01); assert.ok(pt && alto.length === 2); }
    const jan = r.filter(x => x.x < 180), e = jan.find(x => x.cls === 'in'), o = jan.find(x => x.cls === 'out');
    assert.ok(e.y < o.y, 'maior em cima'); const pe = p.find(q => q.cls === 'in' && q.x < 180), po = p.find(q => q.cls === 'out' && q.x < 180);
    assert.ok(e.y < pe.y, 'rótulo do maior acima do ponto'); assert.ok(o.y > po.y, 'rótulo do menor abaixo do ponto');
  });
});

describe('Gráfico cabe na tela e nenhum valor fica cortado ou escondido', () => {
  const grande = serie.map(s => ({ ...s, entradas: s.entradas * 90, saidas: s.saidas * 90 }));     // até ~R$ 11 milhões
  for (const W of [252, 280, 300, 320, 360, 390, 430, 459, 460, 600, 800]) {
    test(`largura ${W}px: todos os valores ficam inteiros dentro do gráfico`, () => {
      for (const dados of [serie, grande]) {
        const s = svg(W, dados), r = rotulos(s); assert.ok(r.length > 0);
        for (const x of r) { assert.ok(x.x - x.larg / 2 >= 0, `${x.texto} sai pela esquerda`); assert.ok(x.x + x.larg / 2 <= W, `${x.texto} sai pela direita (${W})`); assert.ok(x.y - x.fs >= 0, `${x.texto} sai pelo topo`); }
        const H = +s.match(/<svg [^>]*height="([\d.]+)"/)[1]; for (const x of r) assert.ok(x.y <= H, `${x.texto} sai por baixo`);
      }
    });
  }
  test('rótulos de pontos vizinhos da mesma série não se sobrepõem no celular (360px, 6 períodos)', () => {
    const r = rotulos(svg(360)).filter(x => x.cls === 'in').sort((a, b) => a.x - b.x);
    for (let i = 1; i < r.length; i++) assert.ok(r[i].x - r[i - 1].x >= (r[i].larg + r[i - 1].larg) / 2, 'rótulos vizinhos encostam');
  });
});
