/** Painel de lançamentos (receitas e despesas), vencimentos e parcelamento. */
const FORMAS_ = ['pix', 'dinheiro', 'credito', 'debito', 'transferencia'];
const MAX_PARCELAS_ = 60;

function validarLancamento_(p) {
  const valor = Number(p.valor);
  if (!(valor > 0)) throw new Error('Informe um valor maior que zero.');
  if (!dataValida_(p.data)) throw new Error('Informe uma data válida.');
  if (p.vencimento && !dataValida_(p.vencimento)) throw new Error('Informe um vencimento válido.');
  if (p.data_pagamento && !dataValida_(p.data_pagamento)) throw new Error('Informe uma data de pagamento válida.');
  if (['entrada', 'saida'].indexOf(p.tipo) < 0) throw new Error('Tipo inválido.');
  const cat = Db.list('categorias').filter(function (c) { return c.id === p.categoria_id; })[0];
  if (!cat || cat.tipo !== p.tipo) throw new Error('Selecione uma categoria do mesmo tipo.');
  const meiOn = p.tipo === 'entrada' && settingsGet_().mei_ativo === '1';
  const valida = function (n) { return ['produto', 'servico'].indexOf(n) > -1 ? n : ''; };
  // Tipo de receita: o que veio do formulário; senão, o da categoria (assim não se pergunta duas vezes a mesma coisa).
  const natureza = valida(p.natureza) || (p.tipo === 'entrada' ? valida(cat.mei_natureza) : '');
  const numNota = String(p.nf_numero || '').trim().slice(0, 30);
  const nf = p.tipo === 'entrada' ? (numNota ? 'sim' : (['sim', 'nao'].indexOf(p.nf) > -1 ? p.nf : (meiOn ? 'nao' : ''))) : '';   // número informado = houve nota
  if (meiOn) {                                                                    // controle MEI: o RMRB precisa saber de que tipo é cada entrada
    if (!natureza) throw new Error('Informe se a entrada é de comércio (produto) ou de serviço.');
    if (!valida(cat.mei_natureza)) Db.update('categorias', cat.id, { mei_natureza: natureza });   // aprende uma vez: da próxima vez a categoria já resolve
  }
  return {
    natureza: natureza, nf: nf, nf_numero: numNota,
    id: p.id, data: p.data, tipo: p.tipo, categoria_id: p.categoria_id,
    descricao: String(p.descricao || '').trim().slice(0, 200),
    valor: Math.round(valor * 100) / 100,
    status: p.status === 'pendente' ? 'pendente' : 'pago',
    forma: FORMAS_.indexOf(p.forma) > -1 ? p.forma : '',
    item_id: String(p.item_id || ''),
    contato_id: '', contato_nome: '',
    vencimento: p.vencimento ? String(p.vencimento) : '',
    parcela: '', parcelas: '', grupo_id: '',
    data_pagamento: p.data_pagamento ? String(p.data_pagamento) : '',
    quantidade: p.quantidade ? Number(p.quantidade) : '', valor_unit: p.valor_unit ? Number(p.valor_unit) : '',
    pedido_id: p.pedido_id ? String(p.pedido_id) : '', pedido_num: p.pedido_num ? Number(p.pedido_num) : ''
  };
}

const CAT_ENTREGA_ = 'Taxa de entrega';

/**
 * Taxa de entrega informada na venda: undefined = não veio no pedido (a taxa existente só acompanha a venda),
 * 0 = sem taxa (remove a existente), número > 0 = valor da taxa. Só vale para entrada à vista.
 */
function taxaEntregaValor_(p, d, atual, parcelar) {
  if (p.entrega_valor === undefined || p.entrega_valor === null) return undefined;
  const v = p.entrega_valor === '' ? 0 : Number(p.entrega_valor);
  if (!isFinite(v) || v < 0) throw new Error('Informe um valor válido para a taxa de entrega.');
  if (v === 0) return 0;
  if (d.tipo !== 'entrada') throw new Error('A taxa de entrega só vale para entradas (vendas).');
  if (parcelar || (atual && atual.parcelas)) throw new Error('Venda parcelada não aceita taxa de entrega: lance a taxa em separado.');
  return Math.round(v * 100) / 100;
}

/** Cria a taxa como linha própria, ligada à venda (venda_id) e com os mesmos dados de data, situação, forma e cliente. */
function inserirTaxa_(d, vendaId, valor) {
  return Db.insert('lancamentos', Object.assign({}, d, {
    id: undefined, venda_id: vendaId, categoria_id: categoriaEntrega_().id, valor: valor, item_id: '', quantidade: '', valor_unit: '',
    descricao: (CAT_ENTREGA_ + ' · ' + (d.descricao || 'venda')).slice(0, 200)
  }));
}

/** Ao editar a venda: aplica o novo valor da taxa (0 remove, > 0 cria/atualiza) e mantém a taxa igual à venda. */
function sincronizarTaxa_(d, taxa) {
  const filhos = Db.list('lancamentos').filter(function (r) { return r.venda_id === d.id; });
  if (taxa === 0) { if (filhos.length) Db.removeMany('lancamentos', filhos.map(function (r) { return r.id; })); return; }
  if (taxa > 0 && !filhos.length) { inserirTaxa_(d, d.id, taxa); return; }
  filhos.forEach(function (f) {
    const patch = {
      data: d.data, status: d.status, forma: d.forma, contato_id: d.contato_id, contato_nome: d.contato_nome, vencimento: d.vencimento,
      data_pagamento: d.data_pagamento, descricao: (CAT_ENTREGA_ + ' · ' + (d.descricao || 'venda')).slice(0, 200)
    };
    if (taxa > 0) patch.valor = taxa;
    Db.update('lancamentos', f.id, patch);
  });
}

/**
 * Taxa de entrega dentro do card da venda: tira da lista as linhas de taxa cuja venda também está na lista
 * e põe na venda a soma (taxa) e o id da taxa (taxa_id). Taxa sem venda na lista continua aparecendo sozinha.
 */
function agruparTaxas_(rows) {
  const ids = {}, soma = {}, idTaxa = {};
  rows.forEach(function (r) { ids[r.id] = true; });
  const filho = function (r) { return r.venda_id && ids[r.venda_id]; };
  rows.forEach(function (r) { if (filho(r)) { soma[r.venda_id] = (soma[r.venda_id] || 0) + Number(r.valor); idTaxa[r.venda_id] = r.id; } });
  return rows.filter(function (r) { return !filho(r); }).map(function (r) {
    return Object.assign({}, r, { taxa: Math.round((soma[r.id] || 0) * 100) / 100, taxa_id: idTaxa[r.id] || '' });
  });
}

/** Categoria "Taxa de entrega" (entrada): usa a existente ou cria na primeira vez. */
function categoriaEntrega_() {
  const chave = normalizar_(CAT_ENTREGA_);
  const achou = Db.list('categorias').filter(function (c) { return c.tipo === 'entrada' && normalizar_(c.nome) === chave; })[0];
  return achou || Db.insert('categorias', { nome: CAT_ENTREGA_, tipo: 'entrada', cor: '#F59E0B', ativo: true });
}

/** Regra de Ajustes (contato_regra): opcional | pendente (obrigatório se pendente) | sempre. */
function exigirContato_(d, nome) {
  const regra = settingsGet_().contato_regra;
  if (!nome && (regra === 'sempre' || (regra === 'pendente' && d.status === 'pendente')))
    throw new Error(d.tipo === 'entrada' ? 'Informe o cliente deste lançamento.' : 'Informe o fornecedor deste lançamento.');
}

function lancamentosRoutes_() {
  const crud = makeCrud_('lancamentos', {
    validate: validarLancamento_,
    // O mês segue a data de caixa (vencimento, se houver); com por:'venda' (tela Lançamentos) segue a data da venda.
    filter: function (rows, p) {
      return rows.filter(function (r) {
        return (!p.mes || String(p.por === 'venda' ? r.data : dataCaixa_(r)).indexOf(p.mes) === 0)
          && (!(p.de || p.ate) || dentro_(p.por === 'venda' ? r.data : dataCaixa_(r), { de: dataValida_(p.de) ? p.de : '', ate: dataValida_(p.ate) ? p.ate : '' })) && (!p.tipo || r.tipo === p.tipo) && (!p.status || r.status === p.status);
      });
    },
    sort: function (a, b) { return String(dataCaixa_(b)).localeCompare(String(dataCaixa_(a))); }
  });
  const routes = crudRoutes_('lancamentos', crud);

  routes['lancamentos.list'] = function (p) {
    const rows = agruparTaxas_(crud.list(p));
    if (p.por === 'venda') rows.sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
    else if (p.ordem === 'asc') rows.sort(function (a, b) { return String(dataCaixa_(a)).localeCompare(String(dataCaixa_(b))); });
    return rows;
  };

  // Salvar: valida tudo primeiro; só depois grava contato/item novos (se pedido) e o lançamento (ou as parcelas).
  routes['lancamentos.save'] = function (p) {
    const d = validarLancamento_(p);
    const papel = d.tipo === 'entrada' ? 'cliente' : 'fornecedor';
    const parcelar = !p.id && p.parcelado === true;
    let n = 0;
    if (parcelar) {
      n = Number(p.parcelas);
      if (!(Number.isInteger(n) && n >= 2 && n <= MAX_PARCELAS_)) throw new Error('Informe de 2 a ' + MAX_PARCELAS_ + ' parcelas.');
      if (!d.vencimento) throw new Error('Informe o vencimento da 1ª parcela.');
      d.status = 'pendente';                                   // parcelas são contas em aberto (a 1ª pode nascer paga)
    }
    const atual = p.id ? Db.list('lancamentos').filter(function (r) { return r.id === p.id; })[0] : null;
    if (p.id && !atual) throw new Error('Registro não encontrado.');
    const taxa = taxaEntregaValor_(p, d, atual, parcelar);

    // --- contato (cliente nas entradas, fornecedor nas saídas) ---
    let contato = p.contato_id ? Db.list('contatos').filter(function (c) { return c.id === p.contato_id; })[0] : null;
    const nome = contato ? contato.nome : String(p.contato_nome || '').trim().slice(0, 80);
    exigirContato_(d, nome);

    if (!contato && nome) {
      const chave = normalizar_(nome);
      contato = Db.list('contatos').filter(function (c) { return normalizar_(c.nome) === chave; })[0];
      if (!contato && p.salvar_contato) {
        contato = Db.insert('contatos', { nome: nome, telefone: '', obs: '', cliente: papel === 'cliente', fornecedor: papel === 'fornecedor', ativo: true });
      }
    }
    // contato existente só no outro papel: marca também, se o usuário confirmou (cliente que é fornecedor)
    if (contato && p.salvar_contato && !bool_(contato[papel])) {
      const patch = {}; patch[papel] = true; Db.update('contatos', contato.id, patch);
    }
    d.contato_id = contato ? contato.id : '';
    d.contato_nome = contato ? contato.nome : nome;

    // --- item do catálogo digitado manualmente ---
    if (p.salvar_catalogo && !d.item_id && d.descricao) {
      const chave = normalizar_(d.descricao);
      let item = Db.list('catalogo').filter(function (i) { return i.tipo === d.tipo && normalizar_(i.nome) === chave; })[0];
      if (!item) item = Db.insert('catalogo', {
        tipo: d.tipo, nome: d.descricao, categoria_id: d.categoria_id,
        preco: d.tipo === 'entrada' ? d.valor : '', ativo: true
      });
      d.item_id = item.id;
    }

    if (parcelar) {                                            // compra/venda parcelada: gera todas as parcelas de uma vez
      const valores = splitParcelas_(d.valor, n), grupo = Utilities.getUuid();
      return Db.insertMany('lancamentos', valores.map(function (v, i) {
        return Object.assign({}, d, {
          valor: v, vencimento: addMeses_(d.vencimento, i), parcela: i + 1, parcelas: n, grupo_id: grupo,
          status: (i === 0 && p.primeira_paga === true) ? 'pago' : 'pendente',
          data_pagamento: (i === 0 && p.primeira_paga === true) ? (d.data_pagamento || d.data) : ''
        });
      }));
    }
    // data do pagamento: só existe para lançamento realizado; sem ela, vale a data do lançamento (ou a já gravada)
    if (d.status !== 'pago') d.data_pagamento = '';
    else if (!d.data_pagamento) d.data_pagamento = (atual && atual.status === 'pago' && atual.data_pagamento) || d.data;
    if (atual) {                                               // editar uma parcela não muda a que grupo ela pertence
      d.parcela = atual.parcela; d.parcelas = atual.parcelas; d.grupo_id = atual.grupo_id;
      const salvoAtual = Db.update('lancamentos', d.id, d);
      if (!atual.venda_id) sincronizarTaxa_(d, taxa);          // a taxa acompanha a venda (situação, datas, forma, cliente)
      return salvoAtual;
    }
    const salvo = Db.insert('lancamentos', d);
    if (taxa > 0) inserirTaxa_(d, salvo.id, taxa);             // taxa de entrega: linha própria (relatórios), ligada à venda
    return salvo;
  };

  // Dar baixa (marcar como pago/recebido): grava a DATA DO PAGAMENTO (padrão: hoje) e, se informada, a forma usada
  routes['lancamentos.baixa'] = function (p) {
    const atual = Db.list('lancamentos').filter(function (r) { return r.id === p.id; })[0];
    if (!atual) throw new Error('Registro não encontrado.');
    if (p.data_pagamento && !dataValida_(p.data_pagamento)) throw new Error('Informe uma data de pagamento válida.');
    const patch = { status: 'pago' };
    if (p.data_pagamento) patch.data_pagamento = p.data_pagamento;
    else if (atual.status !== 'pago' || !ISO_.test(String(atual.data_pagamento || ''))) patch.data_pagamento = dataValida_(p.hoje) ? p.hoje : hojeISO_();
    if (FORMAS_.indexOf(p.forma) > -1) patch.forma = p.forma;
    const salvo = Db.update('lancamentos', p.id, patch);
    Db.list('lancamentos').filter(function (r) {                                  // a taxa é paga junto com a venda; a venda com vários produtos, junto
      return r.id !== p.id && r.status === 'pendente' && (r.venda_id === p.id || (atual.pedido_id && r.pedido_id === atual.pedido_id));
    }).forEach(function (f) { Db.update('lancamentos', f.id, patch); });
    return salvo;
  };

  // Excluir a venda leva a taxa junto
  routes['lancamentos.remove'] = function (p) {
    const filhos = Db.list('lancamentos').filter(function (r) { return r.venda_id === p.id; });
    const ok = crud.remove(p);
    if (filhos.length) Db.removeMany('lancamentos', filhos.map(function (r) { return r.id; }));
    return ok;
  };

  // Venda com vários produtos: um lançamento por produto (pedido_id em comum), taxa de entrega uma vez só (ligada a um produto).
  routes['lancamentos.save_pedido'] = function (p) {
    if (p.tipo !== 'entrada') throw new Error('Venda com vários produtos só vale para entradas.');
    if (p.parcelado === true) throw new Error('Venda com vários produtos não pode ser parcelada.');
    const itens = Array.isArray(p.itens) ? p.itens : [];
    if (!itens.length) throw new Error('Informe ao menos um produto.');
    const prontos = itens.map(function (it) {
      const q = Math.round(Number(it.quantidade) * 1000) / 1000, u = Math.round(Number(it.valor_unit) * 100) / 100;
      if (!(q > 0)) throw new Error('Informe a quantidade de cada produto.');
      if (!(u > 0)) throw new Error('Informe o valor de cada produto.');
      return Object.assign({}, p, { id: it.id || undefined, descricao: it.descricao, item_id: it.item_id || '', salvar_catalogo: it.salvar_catalogo === true,
        quantidade: q, valor_unit: u, valor: Math.round(q * u * 100) / 100, itens: undefined, categoria_id: it.categoria_id || p.categoria_id });
    });
    prontos.forEach(function (d) { validarLancamento_(d); });                       // valida tudo antes de gravar qualquer coisa
    const todas = Db.list('lancamentos');
    const existentes = p.pedido_id ? todas.filter(function (r) { return r.pedido_id === p.pedido_id && !r.venda_id; }) : [];
    if (p.pedido_id && !existentes.length) throw new Error('Venda não encontrada.');
    const pedidoId = p.pedido_id || Utilities.getUuid();
    const num = existentes.length ? Number(existentes[0].pedido_num) || '' : todas.reduce(function (m, r) { return Math.max(m, Number(r.pedido_num) || 0); }, 0) + 1;
    const mantidos = {}; prontos.forEach(function (d) { if (d.id) mantidos[d.id] = true; });
    existentes.forEach(function (r) { if (!mantidos[r.id]) routes['lancamentos.remove']({ id: r.id }); });   // produto tirado da venda (leva a taxa dele)
    const comTaxa = {}; Db.list('lancamentos').forEach(function (r) { if (r.venda_id && r.pedido_id === pedidoId) comTaxa[r.venda_id] = true; });
    let dono = null;                                                                  // quem guarda a taxa: quem já tem, senão o 1º produto
    prontos.forEach(function (d) { if (!dono && d.id && comTaxa[d.id]) dono = d; });
    if (!dono) dono = prontos[0];
    let primeiro = null;
    prontos.forEach(function (d) {
      d.pedido_id = pedidoId; d.pedido_num = num;
      if (d === dono) d.entrega_valor = p.entrega_valor; else delete d.entrega_valor;
      const salvo = routes['lancamentos.save'](d); if (!primeiro) primeiro = salvo;
    });
    return primeiro;
  };

  // Excluir a venda inteira (todos os produtos e a taxa de entrega)
  routes['lancamentos.remove_pedido'] = function (p) {
    const id = String(p.pedido_id || '');
    if (!id) throw new Error('Venda não informada.');
    const alvo = Db.list('lancamentos').filter(function (r) { return r.pedido_id === id; });
    if (!alvo.length) throw new Error('Venda não encontrada.');
    return { removidas: Db.removeMany('lancamentos', alvo.map(function (r) { return r.id; })) };
  };

  // Excluir um parcelamento inteiro (por padrão só as parcelas ainda pendentes; todas:true apaga também as pagas)
  routes['lancamentos.remove_grupo'] = function (p) {
    const g = String(p.grupo_id || '');
    if (!g) throw new Error('Parcelamento não informado.');
    const grupo = Db.list('lancamentos').filter(function (r) { return r.grupo_id === g; });
    if (!grupo.length) throw new Error('Parcelamento não encontrado.');
    const alvo = grupo.filter(function (r) { return p.todas === true || r.status === 'pendente'; });
    return { removidas: Db.removeMany('lancamentos', alvo.map(function (r) { return r.id; })) };
  };
  return routes;
}
