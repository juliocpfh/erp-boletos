// Kit de teste: melhorias da nuvem (Pacote 100mil, 07/12/2026, lote claude/melhorias-nuvem). Só na nuvem.
// - 62: uma recusa gravada no aparelho por OUTRA aba (direto na cópia local, sem passar pela memória desta) aparece em
//   Conflitos sem recarregar; no fim ela é esquecida (o teste das 2 abas confere #/conflitos vazio).
// - 57: a janela "Voltar para este dia" ganha a contagem do que se perde; aqui a conta sobre o banco do kit (a volta em si
//   apagaria os dados do kit; tests/melhorias-nuvem.test.mjs confere a frase).
// - 61: a faixa do topo diz "desde quando" a mudança mais velha espera (a função; a fila do kit sobe em segundos).
export default [
  {
    nome: 'Conflitos: recusa recebida por outra aba aparece sem recarregar', rota: '#/', lugares: ['nuvem'], limite: 60000,
    async acoes(t) {
      await t.app(async (A) => {
        await A.E.nuvem.guardar.gravar('recusas', [{ lote: 'kit-outra-aba-000001', id: 'kit-outra-aba-000001', em: '2026-11-25T12:00:00.000Z', erro: 'Recusa de teste do kit', mudancas: 1 }]);
      });
      await t.abrir('#/conflitos');
      await t.esperarTexto('Mudanças recusadas pela nuvem');
      await t.esperarTexto('Recusa de teste do kit');
      await t.app(async (A) => { await A.E.nuvem.esquecerRecusas(); });
      await t.abrir('#/');
      await t.abrir('#/conflitos');
      const texto = await t.pagina.innerText('main').catch(() => '');
      t.conferir(!texto.includes('Recusa de teste do kit'), 'a recusa de teste foi esquecida', texto.slice(0, 200));
    },
  },
  {
    nome: 'Backups da nuvem: contagem do que se perde ao voltar e "desde quando" na faixa', rota: '#/backups-nuvem', lugares: ['nuvem'],
    async acoes(t) {
      await t.esperarTexto('Backups da nuvem');
      const r = await t.pagina.evaluate(async () => {
        const A = await import('/js/app.js');
        const N = await import('/js/nuvem.js');
        const p = A.R.perdidosNaVolta(A.E.d, '2026-01-01T03:00:00-03:00');
        return { p, texto: A.R.textoPerdidosNaVolta(p, '2026-01-01'), desde: N.esperaDesde('2026-11-24T18:00:00-03:00', Date.parse('2026-11-25T10:00:00-03:00')) };
      });
      t.conferir(r.p.lancamentos > 0 && r.p.nfs > 0 && /^Depois de 01\/01\/2026 foram feitos [\d.]+ lançamentos, entre eles [\d.]+ NFs?/.test(r.texto) && r.texto.endsWith('tudo isso some do sistema.'),
        'a janela conta os lançamentos e as NFs feitos depois do backup', JSON.stringify(r));
      t.conferir(r.desde === 'desde ontem 18h00', 'a faixa diz desde quando espera', r.desde);
    },
  },
];
