// Kit de teste: pedido do dono de 07/12/2026. O Fechamento sem mês abre o do mês que acabou (no kit, 25/11/2026: o de 10/2026,
// "Fechamento de novembro referente a outubro"); o mês que ainda corre avisa e não deixa marcar etapa prevista; etapa nova
// "Imprimir as NFs emitidas e arquivar" logo depois de numerar; Sistema → Etapas do fechamento com os campos preenchidos e as
// setas ↑ ↓; Ressarcimentos com "Desfazer" no conferido (o estado de antes volta no fim).

export default [
  {
    nome: 'Fechamento: abre o do mês que acabou; o mês corrente avisa; etapa de imprimir as NFs', rota: '#/fechamento', lugares: ['computador', 'celular', 'nuvem'], limite: 30000,
    async acoes(t) {
      await t.abrir('#/fechamento');
      const h1 = (await t.pagina.locator('main h1').first().innerText()).trim();
      t.conferir(h1 === 'Fechamento de novembro de 2026 (referente a outubro de 2026)', 'sem mês, abre o do mês que acabou', h1);
      t.conferir((await t.texto()).includes('Imprimir as NFs emitidas de 10/2026 e arquivar'), 'etapa de imprimir as NFs', '');
      await t.abrir('#/fechamento?mes=2026-11');
      const f = await t.texto();
      t.conferir(f.includes('11/2026 ainda não acabou'), 'aviso do mês que ainda corre', f.slice(0, 300));
      const contas = t.pagina.locator('ol.fechamento > li', { hasText: 'Lançar as contas pagas por nós de 11/2026' });
      t.conferir(await contas.count() === 1 && await contas.locator('button', { hasText: 'Marcar como feito' }).count() === 0, 'contas do mês corrente: prevista, sem "Marcar como feito"', await contas.innerText().catch(() => ''));
    },
  },
  {
    nome: 'Sistema → Etapas do fechamento: campos preenchidos e setas da ordem', rota: '#/sistema-fechamento', lugares: ['computador', 'celular', 'nuvem'], limite: 60000,
    async acoes(t) {
      await t.abrir('#/sistema-fechamento');
      const p = t.pagina;
      const primeiro = p.locator('[data-etapa-config]').first();
      const nome = await primeiro.locator('input[name^=titulo_]').inputValue();
      t.conferir(nome.startsWith('Gerar os boletos de {mes}'), 'nome da etapa já preenchido para editar', nome);
      t.conferir(await primeiro.locator('input[name^=dia_]').inputValue() !== '', 'dia já preenchido', '');
      if (t.lugar !== 'computador') return;
      try {
        await primeiro.locator('[data-mover="1"]').click();
        const segundo = p.locator('[data-etapa-config]').nth(1);
        t.conferir((await segundo.locator('input[name^=titulo_]').inputValue()).startsWith('Gerar os boletos'), '↓ desce a etapa', '');
        t.conferir((await segundo.locator('[data-posicao]').innerText()).trim() === '2', 'posição renumerada', '');
        await p.locator('form[data-form=etapasFechamento] button', { hasText: 'Salvar as etapas' }).click();
        await t.esperarTexto('Etapas do fechamento salvas', 15000);
        const ordem = await t.app((A) => A.R.etapasFechamento(A.E.d, '2026-10').map((e) => e.chave).slice(0, 2));
        t.conferir(JSON.stringify(ordem) === '["cartas","boletos"]', 'nova ordem no fechamento', JSON.stringify(ordem));
        const gravadas = await t.app((A) => (A.E.d.etapas_fechamento || []).filter((x) => x.titulo || x.link || x.dia).length);
        t.conferir(gravadas === 0, 'campos iguais ao do sistema não ficam gravados', String(gravadas));
      } finally {
        await t.app(async (A) => { if ((A.E.d.etapas_fechamento || []).length) await A.alterar((db) => A.R.salvarEtapasFechamento(db, [], 'kit')); });
      }
    },
  },
  {
    nome: 'Ressarcimentos: desfazer o "Conferido: sem taxa"', rota: '#/ressarcimentos?mes=2026-10', lugares: ['computador'], limite: 60000,
    async acoes(t) {
      const id = await t.app((A) => (A.E.d.contratos.find((c) => A.R.inquilinoPagaCondominio(c) && A.R.contratoAtivo(c, '2026-11-25')
        && !(A.E.d.ressarcimentos || []).some((r) => r.contrato_id === c.id && r.competencia_condominio === '2026-10')) || {}).id || null);
      t.conferir(!!id, 'contrato do kit que paga o condomínio', String(id));
      if (!id) return;
      const antes = await t.app((A, x) => A.E.d.contratos.find((c) => c.id === x).condominio_conferido_ate || null, id);
      try {
        await t.app(async (A, x) => A.alterar((db) => { A.R.atualizar(db, 'contratos', x, { condominio_conferido_ate: '2026-10' }, 'kit'); }), id);
        await t.abrir('#/ressarcimentos?mes=2026-10&ver=inquilino');
        const b = t.pagina.locator(`button[data-acao=desfazerCondominioConferido][data-id="${id}"]`);
        t.conferir(await b.count() === 1, 'botão "Desfazer" no conferido', '');
        await b.click();
        await t.pagina.locator('dialog[open] button', { hasText: 'Desfazer' }).click();
        await t.esperarTexto('Condomínio de 10/2026 volta a conferir', 15000);
        const ate = await t.app((A, x) => A.E.d.contratos.find((c) => c.id === x).condominio_conferido_ate, id);
        t.conferir(ate === '2026-09', 'conferido até volta para 09/2026', String(ate));
      } finally {
        await t.app(async (A, o) => A.alterar((db) => { A.R.atualizar(db, 'contratos', o.id, { condominio_conferido_ate: o.antes }, 'kit'); }), { id, antes });
      }
    },
  },
];
