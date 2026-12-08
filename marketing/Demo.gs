/**
 * DADOS DE DEMONSTRAÇÃO — USE SÓ NA CÓPIA "DoSim DEMO". NUNCA cole este arquivo no app de verdade.
 *
 * Gera uma padaria fictícia ("Doce Fornada") com ~6 meses de movimento: vendas de balcão, encomendas
 * (com vários produtos, taxa de entrega, a receber e atrasadas), compras, contas fixas, salários e um
 * equipamento parcelado. Tudo inventado — nomes, telefones e valores.
 *
 * Como usar: no editor do Apps Script, escolha a função  demoGerar  e clique em Executar (1 vez).
 * Os valores se ajustam ao DIA DE HOJE. Se a planilha já tiver lançamentos, a função se recusa a rodar
 * (proteção contra rodar no lugar errado). Para gerar de novo: apague as linhas de dados das abas
 * lancamentos, catalogo, contatos, categorias e config (deixe só a linha 1 de cada aba) e rode outra vez.
 */

function demoGerar(hojeIso) {
  const hoje = hojeIso || hojeISO_();
  if (Db.list('lancamentos').length || Db.list('contatos').length)
    throw new Error('Esta planilha já tem dados. A demonstração só roda em planilha vazia (cópia DEMO).');
  const r = demoRng_(2026);
  const pick = function (a) { return a[Math.floor(r() * a.length)]; };
  const inteiro = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
  const cent = function (v) { return Math.round(v * 100) / 100; };
  const dow = function (iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)).getDay(); };

  // ---------- Identidade visual ----------
  routes_()['settings.save']({ empresa: 'Doce Fornada', slogan: 'Padaria & Confeitaria', primary: '#C2410C', tema: 'light' });

  // ---------- Categorias ----------
  const cats = {};
  [['Balcão', 'entrada', '#10B981'], ['Encomendas', 'entrada', '#6366F1'], ['Festas e eventos', 'entrada', '#EC4899'],
   ['Ingredientes', 'saida', '#F97316'], ['Embalagens', 'saida', '#06B6D4'], ['Pessoal', 'saida', '#8B5CF6'], ['Aluguel', 'saida', '#0EA5E9'],
   ['Energia e gás', 'saida', '#EAB308'], ['Marketing', 'saida', '#3B82F6'], ['Equipamentos', 'saida', '#64748B']]
    .forEach(function (c) { cats[c[0]] = Db.insert('categorias', { nome: c[0], tipo: c[1], cor: c[2], ativo: true }); });
  cats.Entrega = categoriaEntrega_();

  // ---------- Contatos ----------
  const nomesPF = ['Mariana Costa', 'Roberto Almeida', 'Juliana Ferraz', 'Carlos Eduardo Lima', 'Patrícia Nogueira', 'Fernanda Rocha',
    'Thiago Martins', 'Dona Lúcia', 'Renata Duarte', 'Gustavo Pereira', 'Camila Barros', 'Eduardo Tavares', 'Beatriz Moura', 'Rafael Souza',
    'Sônia Carvalho', 'André Pacheco'];
  const nomesPJ = ['Escritório Horizonte', 'Colégio Pequeno Aprendiz', 'Buffet Sabor & Festa', 'Clínica Vida Plena'];
  const forn = ['Distribuidora Trigo Real', 'Laticínios Vale Dourado', 'Granja Santa Clara', 'Bom Pack Embalagens', 'Imobiliária Central',
    'Gás Express', 'Equipar Cozinhas', 'Agência Pixel', 'Companhia de Energia'];
  const contatos = {};
  nomesPF.concat(nomesPJ).forEach(function (n, i) {
    contatos[n] = Db.insert('contatos', { nome: n, telefone: '(31) 90000-' + ('0' + (101 + i)).slice(-4), obs: '', cliente: true, fornecedor: false, ativo: true });
  });
  forn.forEach(function (n, i) {
    contatos[n] = Db.insert('contatos', { nome: n, telefone: '(31) 90001-' + ('0' + (201 + i)).slice(-4), obs: '', cliente: false, fornecedor: true, ativo: true });
  });

  // ---------- Catálogo ----------
  // [nome, preço, qtd mínima, qtd máxima, categoria]
  const prods = [['Pão de queijo (cento)', 48, 1, 3, 'Encomendas'], ['Bolo de cenoura com chocolate', 42, 1, 2, 'Encomendas'],
    ['Torta de limão', 68, 1, 2, 'Encomendas'], ['Brigadeiro gourmet (un)', 4.5, 24, 100, 'Festas e eventos'],
    ['Coxinha (un)', 6.5, 20, 80, 'Festas e eventos'], ['Pão artesanal de fermentação natural', 19, 2, 6, 'Encomendas'],
    ['Bolo de aniversário (2 kg)', 135, 1, 2, 'Festas e eventos'], ['Cento de salgados', 150, 1, 3, 'Festas e eventos'],
    ['Cesta de café da manhã', 98, 1, 4, 'Encomendas'], ['Sonho de creme', 7.5, 6, 24, 'Encomendas'],
    ['Cookies (caixa com 6)', 32, 2, 8, 'Encomendas'], ['Quiche de alho-poró', 14, 2, 8, 'Encomendas']];
  prods.forEach(function (p) {
    p.push(Db.insert('catalogo', { tipo: 'entrada', nome: p[0], categoria_id: cats[p[4]].id, preco: p[1], ativo: true }).id);
  });
  [['Aluguel', 'Aluguel'], ['Energia elétrica', 'Energia e gás'], ['Gás de cozinha', 'Energia e gás'], ['Farinha de trigo', 'Ingredientes'],
   ['Manteiga', 'Ingredientes'], ['Ovos', 'Ingredientes'], ['Caixas e embalagens', 'Embalagens']]
    .forEach(function (c) { Db.insert('catalogo', { tipo: 'saida', nome: c[0], categoria_id: cats[c[1]].id, preco: '', ativo: true }); });

  // ---------- Lançamentos ----------
  const L = [];
  let pedNum = 0;
  const base = function (o) {   // todas as colunas com valor padrão
    return Object.assign({ id: Utilities.getUuid(), data: '', tipo: 'entrada', categoria_id: '', descricao: '', valor: 0, status: 'pago', forma: 'pix',
      item_id: '', contato_id: '', contato_nome: '', vencimento: '', parcela: '', parcelas: '', grupo_id: '', data_pagamento: '', venda_id: '',
      quantidade: '', valor_unit: '', pedido_id: '', pedido_num: '' }, o);
  };
  const comContato = function (o, nome) { if (nome) { o.contato_id = contatos[nome].id; o.contato_nome = nome; } return o; };
  const pagoEm = function (o, dia) { o.status = 'pago'; o.data_pagamento = dia; o.vencimento = ''; return o; };
  const aberto = function (o, venc) { o.status = 'pendente'; o.data_pagamento = ''; o.vencimento = venc; return o; };

  const mesAtual = hoje.slice(0, 7) + '-01';
  const inicio = addMeses_(mesAtual, -5);
  const maisAntiga = addDias_(hoje, -21);

  // dias do período
  for (let dia = inicio; dia <= hoje; dia = addDias_(dia, 1)) {
    const mi = (+dia.slice(0, 4) - +inicio.slice(0, 4)) * 12 + (+dia.slice(5, 7) - +inicio.slice(5, 7));   // 0..5
    const cresce = 0.88 + 0.04 * mi;                                                                        // negócio crescendo
    const w = dow(dia), fds = w === 0 || w === 6;
    if (w === 1 && r() < 0.5) continue;                                                                      // algumas segundas sem movimento

    // balcão: fechamento do dia em dois lançamentos
    const total = (fds ? 980 : 690) * cresce * (0.85 + r() * 0.3);
    const cartao = cent(total * (0.38 + r() * 0.1)), pix = cent(total - cartao);
    L.push(pagoEm(base({ data: dia, categoria_id: cats['Balcão'].id, descricao: 'Vendas do balcão · cartão', valor: cartao, forma: pick(['credito', 'debito']) }), dia));
    L.push(pagoEm(base({ data: dia, categoria_id: cats['Balcão'].id, descricao: 'Vendas do balcão · Pix e dinheiro', valor: pix, forma: r() < 0.8 ? 'pix' : 'dinheiro' }), dia));

    // encomendas com nome de cliente
    const n = inteiro(fds ? 2 : 1, fds ? 4 : 2);
    for (let k = 0; k < n; k++) {
      const corp = r() < 0.18, cliente = corp ? pick(nomesPJ) : pick(nomesPF);
      const itens = [], usados = {};
      const qtdItens = r() < 0.55 ? 1 : (r() < 0.6 ? 2 : 3);
      while (itens.length < qtdItens) {
        const p = pick(prods); if (usados[p[0]]) continue; usados[p[0]] = true;
        let q = inteiro(p[2], p[3]); if (corp && q < p[3]) q = Math.min(p[3], q + 1);
        itens.push({ p: p, q: q });
      }
      const num = ++pedNum, pedidoId = Utilities.getUuid(), entrega = r() < 0.3 ? pick([6, 8, 10, 12]) : 0;
      const forma = corp ? 'transferencia' : pick(['pix', 'pix', 'pix', 'credito', 'dinheiro']);
      const recente = dia >= maisAntiga;
      let situacao = 'pago', venc = '';
      if (corp && recente) { situacao = 'pendente'; venc = addDias_(dia, 15); }                 // empresa paga em 15 dias
      else if (!corp && dia >= addDias_(hoje, -3) && r() < 0.4) { situacao = 'pendente'; venc = addDias_(dia, inteiro(2, 6)); }
      const linhas = itens.map(function (it) {
        const o = comContato(base({ data: dia, categoria_id: cats[it.p[4]].id, descricao: it.p[0], valor: cent(it.q * it.p[1]), forma: forma,
          item_id: it.p[5], quantidade: it.q, valor_unit: it.p[1], pedido_id: pedidoId, pedido_num: num }), cliente);
        return situacao === 'pago' ? pagoEm(o, dia) : aberto(o, venc);
      });
      linhas.forEach(function (o) { L.push(o); });
      if (entrega) {
        const t = Object.assign({}, linhas[0], { id: Utilities.getUuid(), venda_id: linhas[0].id, categoria_id: cats.Entrega.id, valor: entrega,
          item_id: '', quantidade: '', valor_unit: '', descricao: 'Taxa de entrega · ' + linhas[0].descricao });
        L.push(t);
      }
    }
  }

  // encomendas já combinadas para os próximos dias (a receber, ainda não entregues)
  [[1, 'Bolo de aniversário (2 kg)', 1, 'Camila Barros'], [2, 'Cento de salgados', 2, 'Buffet Sabor & Festa'],
   [3, 'Brigadeiro gourmet (un)', 80, 'Mariana Costa'], [5, 'Torta de limão', 2, 'Patrícia Nogueira']].forEach(function (e) {
    const p = prods.filter(function (x) { return x[0] === e[1]; })[0], dia = addDias_(hoje, e[0]), num = ++pedNum;
    L.push(aberto(comContato(base({ data: dia, categoria_id: cats[p[4]].id, descricao: p[0], valor: cent(e[2] * p[1]), forma: 'pix', item_id: p[5],
      quantidade: e[2], valor_unit: p[1], pedido_id: Utilities.getUuid(), pedido_num: num }), e[3]), dia));
  });

  // despesas mensais
  const salarios = [['Salário · Ana (confeiteira)', 2350], ['Salário · Marcos (padeiro)', 2050], ['Salário · Júlia (atendimento)', 1800]];
  for (let m = 0; m <= 5; m++) {
    const mes = addMeses_(mesAtual, m - 5);
    const fixa = function (d, cat, desc, valor, fornecedor, forma) {
      const venc = mes.slice(0, 8) + d;
      const o = comContato(base({ data: venc, tipo: 'saida', categoria_id: cats[cat].id, descricao: desc, valor: cent(valor), forma: forma || 'transferencia' }), fornecedor);
      L.push(venc <= hoje ? pagoEm(o, venc) : aberto(o, venc));
    };
    fixa('05', 'Aluguel', 'Aluguel da loja', 3200, 'Imobiliária Central', 'pix');
    salarios.forEach(function (s) { fixa('05', 'Pessoal', s[0], s[1], '', 'pix'); });
    fixa('08', 'Marketing', 'Anúncios digitais', 450, 'Agência Pixel', 'credito');
    fixa('12', 'Energia e gás', 'Energia elétrica', 980 + inteiro(0, 260), 'Companhia de Energia', 'pix');
    fixa('15', 'Energia e gás', 'Gás de cozinha', 600 + inteiro(0, 90), 'Gás Express', 'pix');
  }

  // compras de ingredientes e embalagens
  const compra = function (dia, fornecedor, cat, desc, valor, boleto) {
    const o = comContato(base({ data: dia, tipo: 'saida', categoria_id: cats[cat].id, descricao: desc, valor: cent(valor), forma: boleto ? 'transferencia' : 'pix' }), fornecedor);
    L.push(boleto && addDias_(dia, 28) > hoje ? aberto(o, addDias_(dia, 28)) : pagoEm(o, dia));
  };
  for (let d = addDias_(inicio, 2); d <= hoje; d = addDias_(d, 7)) compra(d, 'Distribuidora Trigo Real', 'Ingredientes', 'Farinha, açúcar e fermento', 1150 + inteiro(0, 450), true);
  for (let d = addDias_(inicio, 1); d <= hoje; d = addDias_(d, 5)) compra(d, 'Laticínios Vale Dourado', 'Ingredientes', 'Manteiga, leite e creme de leite', 520 + inteiro(0, 330), false);
  for (let d = addDias_(inicio, 3); d <= hoje; d = addDias_(d, 6)) compra(d, 'Granja Santa Clara', 'Ingredientes', 'Ovos (caixas)', 250 + inteiro(0, 150), false);
  for (let d = addDias_(inicio, 4); d <= hoje; d = addDias_(d, 10)) compra(d, 'Bom Pack Embalagens', 'Embalagens', 'Caixas, sacos e fitas', 380 + inteiro(0, 240), false);

  // equipamento parcelado: forno em 8x (1ª parcela há 5 meses)
  const grupo = Utilities.getUuid(), compraForno = addMeses_(mesAtual, -5).slice(0, 8) + '02';
  for (let i = 0; i < 8; i++) {
    const venc = addMeses_(addMeses_(mesAtual, -5).slice(0, 8) + '10', i);
    const o = comContato(base({ data: compraForno, tipo: 'saida', categoria_id: cats.Equipamentos.id, descricao: 'Forno combinado 10 bandejas', valor: 890, forma: 'credito',
      parcela: i + 1, parcelas: 8, grupo_id: grupo }), 'Equipar Cozinhas');
    L.push(venc <= hoje ? pagoEm(o, venc) : aberto(o, venc));
    o.vencimento = venc;
  }

  // ---------- Gravação (uma escrita só) ----------
  L.sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); });
  demoGravar_('lancamentos', L);
  return 'Demonstração criada: ' + L.length + ' lançamentos, ' + (nomesPF.length + nomesPJ.length) + ' clientes e ' + forn.length + ' fornecedores. Atualize o app (F5).';
}

/** Grava várias linhas de uma vez mantendo os ids já definidos (as taxas de entrega apontam para o id da venda). */
function demoGravar_(nome, objs) {
  return Db.lock_(function () {
    const cols = SCHEMAS[nome], sh = Db.sheet(nome);
    const agora = Utilities.formatDate(new Date(), Db.tz_(), 'yyyy-MM-dd HH:mm:ss');
    const primeira = sh.getLastRow() + 1, falta = primeira + objs.length - 1 - sh.getMaxRows();
    if (falta > 0) sh.insertRowsAfter(sh.getMaxRows(), falta);
    sh.getRange(primeira, 1, objs.length, cols.length).setValues(objs.map(function (o) {
      o.criado_em = agora;
      return cols.map(function (c) { return o[c] === undefined ? '' : o[c]; });
    }));
    Db.inval_();
  });
}

/** Números pseudo-aleatórios repetíveis (mesma semente = mesma padaria, sempre). */
function demoRng_(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
