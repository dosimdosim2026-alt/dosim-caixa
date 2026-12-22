/** Onde a categoria está sendo usada (para o usuário saber o que ajustar antes de excluir). Exemplos: os 15 mais recentes. */
function categoriaUso_(id) {
  const ct = {}; Db.list('contatos').forEach(function (c) { ct[c.id] = c.nome; });
  const usados = Db.list('lancamentos').filter(function (l) { return l.categoria_id === id; })
    .sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
  const pai = {}; Db.list('lancamentos').forEach(function (l) { pai[l.id] = l; });
  return {
    lancamentos: usados.length,
    taxasVinculadas: usados.filter(function (l) { return !!l.venda_id; }).length,
    itens: Db.list('catalogo').filter(function (i) { return i.categoria_id === id; }).map(function (i) { return { id: i.id, nome: i.nome }; }),
    exemplos: usados.slice(0, 15).map(function (l) {
      const v = l.venda_id ? (pai[l.venda_id] || {}) : l;      // a taxa mostra a venda a que pertence
      return { id: l.venda_id || l.id, data: l.data, descricao: v.descricao || l.descricao, valor: Number(l.valor), tipo: l.tipo, taxa: !!l.venda_id,
        cliente: v.contato_nome || ct[v.contato_id] || '', pedido_num: v.pedido_num || '' };
    })
  };
}

/** Tipos de entrada e saída (categorias). */
function categoriasCrud_() {
  return makeCrud_('categorias', {
    map: function (r) {
      return Object.assign({}, r, { ativo: r.ativo === true || String(r.ativo).toLowerCase() === 'true' });
    },
    validate: function (p) {
      const nome = String(p.nome || '').trim();
      if (!nome) throw new Error('Informe o nome da categoria.');
      if (['entrada', 'saida'].indexOf(p.tipo) < 0) throw new Error('Tipo inválido.');
      const out = {
        id: p.id, nome: nome.slice(0, 60), tipo: p.tipo,
        cor: /^#[0-9A-Fa-f]{6}$/.test(p.cor) ? p.cor : '#64748B',
        ativo: p.ativo !== false
      };
      // Controle MEI: tipo de receita da categoria (a venda/lançamento herda daqui e não pergunta de novo). Só grava se veio na chamada.
      if ('mei_natureza' in p) out.mei_natureza = p.tipo === 'entrada' && ['produto', 'servico'].indexOf(p.mei_natureza) > -1 ? p.mei_natureza : '';
      return out;
    },
    beforeDelete: function (id) {
      const u = categoriaUso_(id);
      if (u.lancamentos || u.itens.length) {
        const partes = [];
        if (u.lancamentos) partes.push(u.lancamentos + ' lançamento' + (u.lancamentos > 1 ? 's' : '') + (u.taxasVinculadas ? ' (' + u.taxasVinculadas + ' ' + (u.taxasVinculadas > 1 ? 'são taxas de entrega ligadas a vendas, que aparecem dentro do cartão da venda' : 'é taxa de entrega ligada a uma venda, que aparece dentro do cartão da venda') + ')' : ''));
        if (u.itens.length) partes.push(u.itens.length + ' item' + (u.itens.length > 1 ? 's' : '') + ' do catálogo');
        throw new Error('Categoria em uso por ' + partes.join(' e ') + '. Ajuste esses registros ou marque a categoria como inativa.');
      }
    },
    sort: function (a, b) { return a.tipo.localeCompare(b.tipo) || a.nome.localeCompare(b.nome); }
  });
}
function categoriasRoutes_() {
  const r = crudRoutes_('categorias', categoriasCrud_());
  r['categorias.uso'] = function (p) { return categoriaUso_(String(p.id || '')); };
  return r;
}
