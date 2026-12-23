// Kit de teste: tela Ressarcimentos (pedido do dono de 27/11/2026: "por condomínios e por inquilinos, para evitar entrar direto na
// página do inquilino"; chamada pelo Fechamento do mês e aba de Inquilinos). Prédio do kit com Nina (fundo de obras de R$ 150,00
// do condomínio de 10/2026) e Otávio (a conferir). Confere as duas vistas, a aba, o "Abrir" do fechamento e o "Lançar taxa"
// (já com o mês da tela). O que os dois últimos gravam é desfeito no fim (o banco do kit fica igual).
const MES = '2026-10';

export default [
  {
    // 22/12/2026 (decisão do dono): aviso do reajuste, sem valor, no boleto anterior ao corrigido (Nina entrou em 08/2026: o
    // reajuste é o de 08/2027, e o aviso vai no boleto de 07/2027). Boleto posto e tirado aqui
    nome: 'Aviso de reajuste no boleto anterior ao corrigido', rota: '#/cobrancas?comp=2027-07', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      const criar = (comp) => t.app((A, x) => A.alterar((db) => A.R.inserir(db, 'cobrancas', A.R.montarCobranca(db, A.R.buscar(db, 'contratos', x.id), x.comp), 'kit').id), { id: t.ids.nina, comp });
      const ids = [await criar('2027-07'), await criar('2027-06')];
      try {
        await t.abrir('#/cobrancas?comp=2027-07');
        await t.esperarTexto('leva o aviso do reajuste');
        await t.abrir(`#/cobranca/${ids[0]}`);
        await t.esperarTexto('O aluguel do boleto que vence em 10/09/2027 terá o reajuste anual');
        await t.abrir(`#/cobranca/${ids[1]}`);
        await t.esperarTexto('Boleto 06/2027');
        t.conferir(!(await t.texto()).includes('terá o reajuste anual'), 'sem o aviso no boleto de dois meses antes', '');
      } finally {
        await t.app((A, l) => A.alterar((db) => { for (const x of l) A.R.excluir(db, 'cobrancas', x, 'kit'); }), ids);
      }
    },
  },
  {
    nome: 'Ressarcimentos por condomínio (prédio do kit)', rota: `#/ressarcimentos?mes=${MES}`, lugares: ['computador', 'celular', 'nuvem'],
    espera: ['Ressarcimentos do condomínio', 'Rua do Prédio do Kit, 500', 'Administradora Teste', 'Nina Condomínio Teste', 'Fundo de obras', 'R$ 150,00', 'Otávio Condomínio Teste', 'a conferir'],
  },
  {
    nome: 'Ressarcimentos por inquilino', rota: `#/ressarcimentos?mes=${MES}&ver=inquilino`, lugares: ['computador', 'celular'],
    espera: ['Por inquilino', 'Nina Condomínio Teste', 'Otávio Condomínio Teste', 'conferido até 09/2026'],
  },
  {
    nome: 'Aba Ressarcimentos em Inquilinos', rota: '#/inquilinos', lugares: ['computador'],
    async acoes(t) {
      const n = await t.pagina.locator('nav.abas a[href="#/ressarcimentos"]').count();
      t.conferir(n === 1, 'aba Ressarcimentos ao lado de Lista e Comunicações', `${n} link(s)`);
    },
  },
  {
    nome: 'Fechamento do mês abre a tela Ressarcimentos', rota: '#/fechamento?mes=2026-11', lugares: ['computador'],
    async acoes(t) {
      const n = await t.pagina.locator(`a[href="#/ressarcimentos?mes=${MES}"]`).count();
      t.conferir(n >= 1, 'etapa do condomínio com o "Abrir" para a tela', `${n} link(s)`);
    },
  },
  {
    nome: 'Lançar taxa pela tela volta para ela', rota: (k) => `#/novo/ressarcimentos?contrato=${k.ids.otavio}&de=ressarcimentos&mes=${MES}`, lugares: ['computador'],
    async acoes(t) {
      const mes = await t.pagina.locator('[name=competencia_condominio]').inputValue();
      t.conferir(mes === MES, 'já vem com o mês do condomínio da tela', mes);
      t.conferir((await t.texto()).includes('Condomínio de (mês de referência)'), 'primeira caixa é o mês de referência do condomínio', '');
    },
  },
  {
    // 22/12/2026: mês cujo boleto ainda não foi gerado é aceito já no lançamento; desfaz o que gravou
    nome: 'Lançar taxa para um boleto ainda não gerado', rota: (k) => `#/novo/ressarcimentos?contrato=${k.ids.otavio}&de=ressarcimentos&mes=${MES}`, lugares: ['computador'], limite: 60000,
    async acoes(t) {
      const id = t.ids.otavio;
      const antes = await t.app((A, x) => A.E.d.contratos.find((c) => c.id === x).condominio_conferido_ate || null, id);
      try {
        await t.pagina.locator('[name=descricao]').fill('Taxa do kit');
        await t.pagina.locator('[name=valor]').fill('10,00');
        await t.pagina.locator('[name=vencimento_abatimento]').selectOption({ label: 'Boleto de 12/2026, vence em 10/01/2027 (ainda não gerado)' });
        await t.esperarTexto('Boleto de referência 12/2026, vence 10/01/2027 (ainda não gerado)', 5000);
        await t.pagina.locator('form[data-form=cadastro] button[type=submit], form[data-form=cadastro] button:not([type])').first().click();
        await t.esperarTexto('Taxa do kit', 15000);
        const mes = await t.app((A, x) => (A.E.d.ressarcimentos.find((r) => r.contrato_id === x && r.descricao === 'Taxa do kit') || {}).competencia_abatimento || null, id);
        t.conferir(mes === '2026-12', 'gravado no boleto que vence em 01/2027 (referência 12/2026)', String(mes));
      } finally {
        await t.app(async (A, o) => A.alterar((db) => {
          for (const r of db.ressarcimentos.filter((x) => x.contrato_id === o.id && x.descricao === 'Taxa do kit')) A.R.excluir(db, 'ressarcimentos', r.id, 'kit');
          A.R.atualizar(db, 'contratos', o.id, { condominio_conferido_ate: o.antes }, 'kit');
        }), { id, antes });
      }
    },
  },
  {
    // 22/12/2026 (pedido do dono): as taxas ficam junto das descrições, acima do "Total sem desconto", que já as desconta
    nome: 'Demonstrativo: ressarcimento antes do Total sem desconto', rota: '#/cobrancas?comp=2026-11', lugares: ['computador', 'celular'], limite: 60000,
    async acoes(t) {
      const id = await t.app((A, x) => A.alterar((db) => A.R.inserir(db, 'cobrancas', A.R.montarCobranca(db, A.R.buscar(db, 'contratos', x), '2026-11'), 'kit').id), t.ids.nina);
      try {
        const total = await t.app((A, x) => { const cb = A.E.d.cobrancas.find((b) => b.id === x); return { conta: cb.aluguel + (cb.taxa_boleto || 0) + (cb.iptu || 0) + (cb.seguro || 0) - 15000, total: A.R.totais(cb).total_sem_desconto }; }, id);
        t.conferir(total.conta === total.total, 'total sem desconto = aluguel e encargos menos R$ 150,00', JSON.stringify(total));
        await t.abrir(`#/cobranca/${id}`);
        const texto = await t.pagina.locator('.demonstrativo').first().innerText();
        const [taxa, soma, pagar] = ['Fundo de obras', 'Total sem desconto', 'Valor a pagar até'].map((x) => texto.indexOf(x));
        t.conferir(taxa > 0 && taxa < soma && soma < pagar, 'taxa acima do Total sem desconto', texto);
        t.conferir(texto.split('Fundo de obras').length === 2, 'a taxa aparece uma vez só', texto);
      } finally {
        await t.app((A, x) => A.alterar((db) => { A.R.excluir(db, 'cobrancas', x, 'kit'); }), id);
      }
    },
  },
];
