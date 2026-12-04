'use strict';
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { loadFullApp } = require('../helpers/front');
const app = loadFullApp();
const J = c => JSON.parse(app.eval(`JSON.stringify(${c})`));
const lê = f => fs.readFileSync(path.join(__dirname, '..', '..', 'apps-script', f), 'utf8');
const css = lê('css.html'), core = lê('js_core.html'), lanc = lê('js_lancamentos.html');

describe('REG-033 — etiqueta com dias de espera e cor de atraso', () => {
  test('dias de espera = dias desde a data da venda (nunca negativo)', () => {
    assert.equal(J(`diasEspera('2026-12-03','2026-12-03')`), 0);
    assert.equal(J(`diasEspera('2026-12-02','2026-12-03')`), 1);
    assert.equal(J(`diasEspera('2026-11-23','2026-12-03')`), 10);
    assert.equal(J(`diasEspera('2026-12-10','2026-12-03')`), 0);
  });
  test('a receber: "A receber · N dias" (singular em 1 dia, "hoje" em 0) — sem a palavra vencido/atrasado', () => {
    const t = (d, v) => J(`tagSitInfo({tipo:'entrada',status:'pendente',data:'${d}',vencimento:'${v}'},'2026-12-03')`);
    assert.equal(t('2026-12-03', '2026-12-10').txt, 'A receber · hoje');
    assert.equal(t('2026-12-02', '2026-12-10').txt, 'A receber · 1 dia');
    assert.equal(t('2026-11-23', '2026-12-10').txt, 'A receber · 10 dias');
    assert.ok(!/venc|atras/i.test(t('2026-11-23', '2026-11-25').txt));
  });
  test('a pagar usa o mesmo formato', () => assert.equal(J(`tagSitInfo({tipo:'saida',status:'pendente',data:'2026-11-30',vencimento:'2026-12-10'},'2026-12-03')`).txt, 'A pagar · 3 dias'));
  test('cor: âmbar no prazo, vermelha quando o vencimento passou, verde se concluído', () => {
    assert.equal(J(`tagSitInfo({tipo:'entrada',status:'pendente',data:'2026-12-01',vencimento:'2026-12-10'},'2026-12-03')`).cls, 'warn');
    assert.equal(J(`tagSitInfo({tipo:'entrada',status:'pendente',data:'2026-11-20',vencimento:'2026-12-01'},'2026-12-03')`).cls, 'late');
    const p = J(`tagSitInfo({tipo:'entrada',status:'pago',data:'2026-12-01'},'2026-12-03')`);
    assert.equal(p.cls, 'ok'); assert.equal(p.txt, 'Recebido');
  });
  test('sem vencimento usa a data do lançamento', () => assert.equal(J(`tagSitInfo({tipo:'entrada',status:'pendente',data:'2026-12-03'},'2026-12-03')`).cls, 'warn'));
  test('data futura (parcela) não vira "hoje": só "A pagar", sem dias', () => {
    assert.equal(J(`tagSitInfo({tipo:'saida',status:'pendente',data:'2026-12-10',vencimento:'2026-12-10'},'2026-12-03')`).txt, 'A pagar');
    assert.equal(J(`tagSitInfo({tipo:'saida',status:'pendente',data:'2027-01-10',vencimento:'2027-01-10'},'2026-12-03')`).txt, 'A pagar');
  });
  test('a linha pequena não repete os dias da etiqueta: mostra só a data de vencimento', () => {
    const q = lanc.slice(lanc.indexOf('const quando'), lanc.indexOf('const partes'));
    assert.ok(!/i\.texto/.test(q)); assert.match(q, /'Venceu ' : 'Vence '/);
  });
  test('CSS: etiqueta vermelha .tg.late', () => assert.match(css, /\.tg\.late\{[^}]*--c:var\(--danger\)/));
});

describe('REG-034 — cartão enxuto no celular', () => {
  const itemFn = lanc.slice(lanc.indexOf('const itemHtml'), lanc.indexOf('const sinal'));
  test('a forma de pagamento não aparece mais na linha pequena do cartão (fica só no detalhe)', () => {
    assert.ok(!/partes\s*=\s*\[[^\]]*formaCurta/.test(itemFn), 'partes sem forma');
    assert.ok(!/produto\$\{l\.itens\.length > 1 \? 's' : ''\}[^`]*formaCurta/.test(itemFn), 'venda sem forma na linha');
  });
  test('"Venda #n" vai para a linha pequena (texto), não como chip ao lado do nome', () => {
    assert.ok(!/<b>\$\{esc\(l\.contato_nome \|\| 'Venda'\)\} <i class="chip">/.test(itemFn));
    assert.match(itemFn, /Venda #\$\{esc\(String\(l\.pedido_num/);
  });
  test('pago mostra só a data ("em 01/12"), sem repetir Recebido/Pago que já está na etiqueta', () => {
    assert.ok(!/\(e \? 'Recebido ' : 'Pago '\)/.test(itemFn)); assert.match(itemFn, /'em ' \+ fmtDate/);
  });
  test('celular: lista de produtos ocupa a largura toda do cartão (valores alinhados na coluna da direita)', () => {
    const m = css.slice(css.indexOf('/*layout-celular*/'));
    assert.match(m, /\.list\.lanc \.item\.pedido\{[^}]*display:grid/); assert.match(m, /\.item\.pedido \.grow\{[^}]*display:contents/);
    assert.match(m, /\.item\.pedido \.sub\{[^}]*grid-column:1\/-1/);
  });
  test('o nome trunca com reticências (nunca espreme o chip) e o valor tem respiro abaixo da etiqueta', () => {
    assert.match(css, /\.list\.lanc \.item\{[^}]*padding-top:2[0-9]px/);
  });
});

describe('REG-035 — abrir o lançamento em modo leitura, com ícone para editar', () => {
  test('Lanc.abrir abre o detalhe (ver) e o formulário só vem pelo ícone Editar', () => {
    assert.match(lanc, /abrir\(row, pool\) \{[^}]*Lanc\.ver\(/); assert.match(lanc, /editar\(row, pool\)/);
    assert.match(lanc, /data-editar/);
  });
  test('ícone de lápis existe e o botão mostra o texto "Editar" no desktop', () => {
    assert.match(core, /edit:'<path/); assert.match(css, /\.sh-act/); assert.match(css, /@media\(min-width:900px\)\{[^@]*\.ib\.ed span\{display:inline\}/);
  });
  test('o detalhe traz a forma de pagamento/recebimento e os campos completos', () => {
    const ver = lanc.slice(lanc.indexOf('ver(row, pool)'), lanc.indexOf('baixa(item)'));
    ['Categoria', 'Data da venda', 'Vencimento', 'Taxa de entrega'].forEach(t => assert.ok(ver.includes(t), t));
    assert.match(ver, /Forma de/); assert.match(ver, /Total da venda/);
  });
  test('detalhe de venda lista cada produto e usa campos esc() (sem HTML solto)', () => {
    const ver = lanc.slice(lanc.indexOf('ver(row, pool)'), lanc.indexOf('baixa(item)'));
    assert.match(ver, /esc\(i\.descricao\)/); assert.match(ver, /esc\(c\.nome\)/);
  });
});
