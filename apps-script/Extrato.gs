/**
 * EXTRATO POR CLIENTE (ou fornecedor): o que está em aberto, com a busca separando "é dele" de "só cita o nome".
 *
 * Quem é "dono" de um lançamento:
 *  • contato cadastrado  → lançamentos com o contato_id dele (+ os digitados só com o mesmo nome, sem cadastro);
 *  • nome avulso         → lançamentos sem cadastro com o mesmo nome (ignora maiúsculas e acentos);
 *  • busca por texto     → tudo que contém as palavras na descrição ou no nome; cada linha diz de quem é (`de`).
 * "amiga do Evaldo" na descrição de OUTRA pessoa nunca entra na conta do Evaldo: vai para `mencoes`, separado e
 * fora dos totais, e quem usa o app decide se inclui.
 */

/** Palavras da busca: sem acento, minúsculas, até 6 palavras; palavra de 1 letra é ignorada. */
function palavras_(t) {
  return normalizar_(t).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; }).slice(0, 6);
}

/** Todas as palavras da busca começam alguma palavra do texto? ("eva" acha "amiga do Evaldo"; "aldo" não). */
function contemPalavras_(texto, ws) {
  if (!ws.length) return false;
  const alvo = palavras_(texto);
  return ws.every(function (w) { return alvo.some(function (a) { return a.indexOf(w) === 0; }); });
}

/** Linha de extrato: um lançamento, ou uma venda inteira (itens + taxa de entrega) numa conta só. */
function linhaExtrato_(rows, hoje, nomeDe) {
  const f = rows[0], ehPedido = !!f.pedido_id;
  const valor = Math.round(rows.reduce(function (t, r) { return t + Number(r.valor) + Number(r.taxa || 0); }, 0) * 100) / 100;
  const taxa = Math.round(rows.reduce(function (t, r) { return t + Number(r.taxa || 0); }, 0) * 100) / 100;
  const pago = f.status === 'pago', venc = f.vencimento || '', vence = venc || f.data;   // sem vencimento, vale a data do lançamento (como no Painel)
  const atraso = !pago && vence < hoje ? Math.round((Date.parse(hoje) - Date.parse(vence)) / 86400000) : 0;
  return {
    ids: rows.map(function (r) { return r.id; }), data: f.data, vencimento: venc, vence: vence, status: f.status, data_pagamento: f.data_pagamento || '',
    descricao: ehPedido ? 'Venda' + (f.pedido_num ? ' #' + f.pedido_num : '') : f.descricao,
    itens: ehPedido ? rows.map(function (r) { return { descricao: r.descricao, quantidade: r.quantidade === '' ? '' : Number(r.quantidade), valor: Number(r.valor) }; }) : [],
    pedido_num: f.pedido_num || '', parcela: f.parcela || '', parcelas: f.parcelas || '', taxa: taxa, valor: valor, atraso: atraso,
    de: nomeDe || f.contato_nome || ''
  };
}

/** Junta as linhas do mesmo pedido (pedido_id) e dobra a taxa de entrega na venda. */
function montarLinhas_(rows, hoje) {
  const base = agruparTaxas_(rows), idx = {}, grupos = [];
  base.forEach(function (r) {
    if (!r.pedido_id) { grupos.push([r]); return; }
    if (!(r.pedido_id in idx)) { idx[r.pedido_id] = grupos.length; grupos.push([]); }
    grupos[idx[r.pedido_id]].push(r);
  });
  return grupos.map(function (g) { return linhaExtrato_(g, hoje); });
}

/** Em aberto primeiro, do que venceu há mais tempo para o que vence depois; depois o já pago, do mais recente. */
function ordenarExtrato_(linhas) {
  const abertas = linhas.filter(function (l) { return l.status === 'pendente'; }).sort(function (a, b) { return a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : 0; });
  const pagas = linhas.filter(function (l) { return l.status !== 'pendente'; }).sort(function (a, b) {
    const ka = a.data_pagamento || a.data, kb = b.data_pagamento || b.data; return ka < kb ? 1 : ka > kb ? -1 : 0;
  });
  return abertas.concat(pagas);
}

function totaisExtrato_(linhas, hoje) {
  const t = { aberto: 0, vencido: 0, a_vencer: 0, pago: 0, qtd_aberto: 0 };
  linhas.forEach(function (l) {
    if (l.status === 'pendente') { t.aberto += l.valor; t.qtd_aberto++; if (l.vence < hoje) t.vencido += l.valor; else t.a_vencer += l.valor; }
    else t.pago += l.valor;
  });
  Object.keys(t).forEach(function (k) { if (k !== 'qtd_aberto') t[k] = Math.round(t[k] * 100) / 100; });
  return t;
}

function extratoRoutes_() {
  const dados = function (p) {
    const dir = p.direcao === 'saida' ? 'saida' : 'entrada';
    return { dir: dir, hoje: dataValida_(p.hoje) ? p.hoje : hojeISO_(), todos: Db.list('lancamentos').filter(function (r) { return r.tipo === dir; }) };
  };
  return {
    /** Opções do seletor: contatos cadastrados e nomes avulsos, cada um com o que está em aberto. */
    'extrato.opcoes': function (p) {
      const d = dados(p), abertos = d.todos.filter(function (r) { return r.status === 'pendente'; });
      const papel = d.dir === 'entrada' ? 'cliente' : 'fornecedor';
      const soma = function (rs) { return Math.round(rs.reduce(function (t, r) { return t + Number(r.valor); }, 0) * 100) / 100; };
      const contatos = Db.list('contatos').filter(function (c) { return bool_(c[papel]) && bool_(c.ativo) !== false; }).map(function (c) {
        const nc = normalizar_(c.nome);
        const meus = abertos.filter(function (r) { return r.contato_id === c.id || (!r.contato_id && normalizar_(r.contato_nome) === nc); });
        return { id: c.id, nome: c.nome, telefone: c.telefone || '', em_aberto: soma(meus), qtd: meus.length };
      });
      const por = {};
      d.todos.forEach(function (r) {
        const n = String(r.contato_nome || '').trim(); if (r.contato_id || !n) return;
        const k = normalizar_(n);
        if (contatos.some(function (c) { return normalizar_(c.nome) === k; })) return;
        const a = por[k] || (por[k] = { nome: n, em_aberto: 0, qtd: 0 });
        if (r.status === 'pendente') { a.em_aberto += Number(r.valor); a.qtd++; }
      });
      const avulsos = Object.keys(por).map(function (k) { por[k].em_aberto = Math.round(por[k].em_aberto * 100) / 100; return por[k]; });
      const cmp = function (a, b) { return (b.em_aberto - a.em_aberto) || a.nome.localeCompare(b.nome); };
      return { direcao: d.dir, contatos: contatos.sort(cmp), avulsos: avulsos.sort(cmp) };
    },


    /**
     * Visão geral do Extrato: totais, idade da dívida e quem deve (cadastrado e avulso juntos, por nome).
     * Período { de, ate } opcional: em aberto vale pelo vencimento; recebido, pela data do pagamento.
     */
    'extrato.visao': function (p) {
      const d = dados(p), hoje = d.hoje;
      const de = dataValida_(p.de) ? p.de : '', ate = dataValida_(p.ate) ? p.ate : '';
      const dentro = function (k) { return (!de || k >= de) && (!ate || k <= ate); };
      const papel = d.dir === 'entrada' ? 'cliente' : 'fornecedor';
      const contatos = Db.list('contatos'), porId = {}, porNome = {};
      contatos.forEach(function (c) { porId[c.id] = c; if (bool_(c[papel])) porNome[normalizar_(c.nome)] = c; });
      const dias = function (iso) { return Math.round((Date.parse(hoje) - Date.parse(iso)) / 86400000); };
      const r2 = function (n) { return Math.round(n * 100) / 100; };
      const tot = { aberto: 0, vencido: 0, a_vencer: 0, recebido: 0, qtd_recebido: 0 };
      const aging = { a_vencer: 0, d1_7: 0, d8_30: 0, d30p: 0 };
      const por = {};
      let proximo = null;
      agruparTaxas_(d.todos).forEach(function (r) {
        const valor = Number(r.valor) + Number(r.taxa || 0);
        if (r.status !== 'pendente') {
          if (dentro(r.data_pagamento || r.data)) { tot.recebido += valor; tot.qtd_recebido++; }
          return;
        }
        const vence = r.vencimento || r.data;
        if (!dentro(vence)) return;
        const c = (r.contato_id && porId[r.contato_id]) || porNome[normalizar_(r.contato_nome)] || null;
        const livre = String(r.contato_nome || '').trim(), nome = c ? c.nome : (livre || 'Sem nome');
        const k = c ? 'c:' + c.id : 'a:' + normalizar_(livre);
        const g = por[k] || (por[k] = c ? { tipo: 'contato', id: c.id, nome: nome, telefone: c.telefone || '' } : { tipo: 'avulso', nome: nome, sem_nome: !livre, telefone: '' });
        g.aberto = (g.aberto || 0) + valor; g.vencido = g.vencido || 0; g.qtd = (g.qtd || 0) + 1; g.atraso_max = g.atraso_max || 0;
        tot.aberto += valor;
        if (vence < hoje) {
          const a = dias(vence); tot.vencido += valor; g.vencido += valor; if (a > g.atraso_max) g.atraso_max = a;
          if (a <= 7) aging.d1_7 += valor; else if (a <= 30) aging.d8_30 += valor; else aging.d30p += valor;
        } else {
          tot.a_vencer += valor; aging.a_vencer += valor;
          if (!g.proximo || vence < g.proximo) g.proximo = vence;
          if (!proximo || vence < proximo.data) proximo = { data: vence, nome: nome };
        }
      });
      const devedores = Object.keys(por).map(function (k) {
        const g = por[k]; g.aberto = r2(g.aberto); g.vencido = r2(g.vencido); g.proximo = g.proximo || ''; return g;
      }).sort(function (a, b) { return (b.aberto - a.aberto) || a.nome.localeCompare(b.nome); });
      Object.keys(tot).forEach(function (k) { if (k !== 'qtd_recebido') tot[k] = r2(tot[k]); });
      Object.keys(aging).forEach(function (k) { aging[k] = r2(aging[k]); });
      return { direcao: d.dir, hoje: hoje, totais: tot, aging: aging, devedores: devedores, qtd_devedores: devedores.length,
               qtd_vencidos: devedores.filter(function (g) { return g.vencido > 0; }).length,
               mais_antigo: devedores.reduce(function (m, g) { return Math.max(m, g.atraso_max); }, 0), proximo: proximo };
    },

    /** Dá baixa em várias contas de uma vez (marcar como recebido/pago). Só aceita contas em aberto da direção certa. */
    'extrato.receber': function (p) {
      const d = dados(p), ids = Array.isArray(p.ids) ? p.ids : [];
      if (!ids.length) throw new Error('Selecione ao menos uma conta.');
      const alvo = {};
      d.todos.forEach(function (r) { alvo[r.id] = r; });
      ids.forEach(function (id) {
        if (!alvo[id] || alvo[id].status !== 'pendente') throw new Error('Alguma conta selecionada não está mais em aberto. Atualize a tela.');
      });
      const baixa = routes_()['lancamentos.baixa'];
      ids.forEach(function (id) { baixa({ id: id, data_pagamento: p.data_pagamento, forma: p.forma, hoje: d.hoje }); });
      return { baixados: ids.length };
    },

    /** Extrato de um alvo: { tipo:'contato', id } | { tipo:'avulso', nome } | { tipo:'texto', q }. */
    'extrato.gerar': function (p) {
      const d = dados(p), alvo = p.alvo || {}, incluirPagos = p.incluir_pagos === true;
      let nome = '', telefone = '', tokens, pertence;
      if (alvo.tipo === 'contato') {
        const c = Db.list('contatos').filter(function (x) { return x.id === alvo.id; })[0];
        if (!c) throw new Error('Contato não encontrado.');
        nome = c.nome; telefone = c.telefone || ''; const nc = normalizar_(c.nome); tokens = palavras_(c.nome);
        pertence = function (r) { return r.contato_id === c.id || (!r.contato_id && normalizar_(r.contato_nome) === nc); };
      } else if (alvo.tipo === 'avulso') {
        nome = String(alvo.nome || '').trim();
        if (alvo.sem_nome === true) { nome = 'Sem nome'; tokens = []; pertence = function (r) { return !r.contato_id && !String(r.contato_nome || '').trim(); }; }   // lançamentos sem cliente informado
        else {
          if (!nome) throw new Error('Informe o nome.');
          const nc = normalizar_(nome); tokens = palavras_(nome);
          pertence = function (r) { return !r.contato_id && normalizar_(r.contato_nome) === nc; };
        }
      } else if (alvo.tipo === 'texto') {
        nome = String(alvo.q || '').trim(); tokens = palavras_(nome);
        if (!tokens.length) throw new Error('Digite pelo menos uma palavra para buscar.');
        pertence = function (r) { return contemPalavras_(r.descricao + ' ' + r.contato_nome, tokens); };
      } else throw new Error('Escolha um cliente ou digite um nome.');

      // Período (opcional): em aberto vale pelo vencimento; o já pago, pela data do pagamento.
      const de = dataValida_(p.de) ? p.de : '', ate = dataValida_(p.ate) ? p.ate : '';
      const noPeriodo = function (r) {
        const k = r.status === 'pendente' ? (r.vencimento || r.data) : (r.data_pagamento || r.data);
        return (!de || k >= de) && (!ate || k <= ate);
      };
      const visivel = function (r) { return (incluirPagos || r.status === 'pendente') && noPeriodo(r); };
      const meus = d.todos.filter(function (r) { return pertence(r); });
      const linhas = ordenarExtrato_(montarLinhas_(meus.filter(visivel), d.hoje));
      // Só citam o nome: não são dele (ou ela), então ficam fora dos totais até a pessoa incluir.
      let mencoes = [];
      if (alvo.tipo !== 'texto' && tokens.length) {
        // Citação é pelo primeiro nome ("amiga do Evaldo" cita o "Evaldo Souza"); como vai à parte, desmarcada e fora dos totais, o excesso não machuca.
        const chave = tokens[0] && tokens[0].length >= 3 ? tokens.slice(0, 1) : tokens;
        const cit = d.todos.filter(function (r) { return !pertence(r) && visivel(r) && contemPalavras_(r.descricao + ' ' + r.contato_nome, chave); }).slice(0, 30);
        mencoes = ordenarExtrato_(montarLinhas_(cit, d.hoje));
      }
      const contagens = { em_aberto: 0, vencidas: 0, a_vencer: 0, pagas: 0 };
      linhas.forEach(function (l) {
        if (l.status !== 'pendente') contagens.pagas++;
        else { contagens.em_aberto++; if (l.vence < d.hoje) contagens.vencidas++; else contagens.a_vencer++; }
      });
      return { alvo: { tipo: alvo.tipo, nome: nome, telefone: telefone }, direcao: d.dir, hoje: d.hoje, linhas: linhas, contagens: contagens,
               totais: totaisExtrato_(linhas, d.hoje), mencoes: mencoes, totais_mencoes: totaisExtrato_(mencoes, d.hoje) };
    }
  };
}
