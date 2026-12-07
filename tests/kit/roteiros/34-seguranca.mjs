// Kit de teste: pacote 100mil, Segurança (melhorias 65 a 72, 07/12/2026).
// 1) Página do inquilino: contato trocado pelo link do comunicado aparece com o e-mail de antes e o aviso ao e-mail antigo (68).
//    O comunicado é posto pelo kit e tirado no fim (o banco fica igual).
// 2) Nuvem, Empresas: a caixa do certificado abre com a parte dos computadores (65/72) e a fila devolve a lista dos computadores;
//    documento que não é do sistema pedido pelo administrador vai direto (70) e é tirado no fim.
const comunicado = (t) => t.pagina.evaluate(async (bruno) => {
  const A = await import('/js/app.js');
  let id = null;
  await A.alterar((db) => {
    id = A.R.inserir(db, 'comunicados', {
      modelo: 'contatos', titulo: 'Kit: confirmação de contatos', prazo: '2026-12-10', criado_em: '2026-11-20T12:00:00.000Z',
      destinos: [{ chave: `c${bruno}`, tipo: 'inquilino', contrato_id: bruno, fiador_id: null, nome: 'Bruno Fiador Teste', confirmado_em: '2026-11-24T17:05:00.000Z', aplicado_em: '2026-11-24T17:06:00.000Z',
        resposta: { em: '2026-11-24T17:05:00.000Z', email: 'novo.kit@exemplo.org', telefone: '41911112222', whatsapp: false, melhor: 'E-mail', mudou: true,
          troca: { email_antes: 'bruno.antigo@exemplo.com.br', telefone_antes: '(41) 99999-0000', email_trocado: true, aviso_antigo_em: '2026-11-24T17:05:30.000Z' } } }],
    }, 'kit').id;
  });
  return id;
}, t.ids.bruno);
const tirar = (t, id) => t.pagina.evaluate(async (x) => { const A = await import('/js/app.js'); await A.alterar((db) => A.R.excluir(db, 'comunicados', x, 'kit')); }, id);

export default [
  {
    nome: 'Contato trocado pelo link aparece na página do inquilino (Bruno)', rota: (k) => `#/contrato/${k.ids.bruno}`, lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      const id = await comunicado(t);
      try {
        await t.abrir(`#/contrato/${t.ids.bruno}`);
        await t.esperarTexto('Contato trocado pelo link de confirmação');
        const texto = await t.texto();
        t.conferir(texto.includes('bruno.antigo@exemplo.com.br') && texto.includes('novo.kit@exemplo.org'), 'o e-mail de antes e o novo', texto.slice(0, 300));
        t.conferir(texto.includes('O e-mail antigo foi avisado da troca.'), 'diz que o e-mail antigo foi avisado', 'não diz');
        t.conferir(texto.includes('Kit: confirmação de contatos'), 'o nome do comunicado', 'não aparece');
      } finally { await tirar(t, id); }
    },
  },
  {
    nome: 'Empresas: certificado e computadores que assinam (nuvem)', rota: '#/empresas', lugares: ['nuvem'], limite: 60000,
    espera: ['Certificado digital da empresa'],
    async acoes(t) {
      const n = await t.pagina.locator('[data-computadores-certificado]').count();
      t.conferir(n === 1, 'a parte dos computadores na caixa do certificado', `${n}`);
      const fila = await t.pagina.evaluate(async () => (await (await fetch('api/assinaturas', { cache: 'no-store' })).json()));
      t.conferir(Array.isArray(fila.computadores) && Array.isArray(fila.autorizados), 'a fila devolve os computadores e os autorizados', JSON.stringify(fila).slice(0, 200));
      // documento que não é recibo nem termo do sistema: do administrador vai direto (o kit entra como administrador)
      const pedido = await t.pagina.evaluate(async () => {
        const r = await fetch('api/assinaturas?titulo=Kit%20documento%20solto&chave=kit:solto&nome=kit.pdf', { method: 'POST', headers: { 'Content-Type': 'application/pdf', 'X-Sistema': 'imoveis' }, body: new Blob(['%PDF-1.3\nkit\n%%EOF\n']) });
        return (await r.json()).pedido;
      });
      try {
        t.conferir(pedido && pedido.situacao === 'pendente', 'pedido do administrador vai direto ao PC', JSON.stringify(pedido).slice(0, 200));
      } finally {
        if (pedido) await t.pagina.evaluate(async (id) => { await fetch(`api/assinaturas/${id}`, { method: 'DELETE', headers: { 'X-Sistema': 'imoveis' } }); }, pedido.id);
      }
    },
  },
];
