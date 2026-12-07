// Kit de teste: NFS-e nacional (decisão do dono de 06/12/2026: emitir ligado direto ao governo; desligada até a nota começar).
// Com a regra desligada, só a prévia: a NF de Bruno (aluguel de 09/2026, pago em 10/10) mostra os dados da nota, o redutor social
// do residencial, o imposto estimado e o XML, sem botão de emitir. Na tela de NFs, o atalho "Prévia NFS-e" na linha da empresa.
export default [
  {
    nome: 'NFS-e nacional: prévia da nota (Bruno)', rota: (k) => `#/nfse?id=${k.ids.nfBruno}`,
    espera: ['NFS-e nacional · NF nº 0001 · EMPRESA TESTE', 'Só a prévia.', 'Bruno Fiador Teste · CPF 529.982.247-25', '99.03.01 · Locação de bem imóvel residencial',
      'R$ 2.000,00', 'redução de 70% e redutor social de R$ 600,00', 'CBS R$ 47,04', 'total R$ 47,46', 'série 1, nº 1 (o próximo; só é gasto ao emitir)'],
    naoEspera: ['Emitir a NFS-e', 'Falta acertar antes de emitir'],
  },
  { nome: 'NFs: atalho da prévia da NFS-e', rota: '#/faturas?mes=2026-10', espera: ['NFs emitidas em 10/2026', 'Prévia NFS-e'] },
  { nome: 'NFS-e nacional: lista vazia', rota: '#/nfse', espera: ['NFS-e nacional', 'Nenhuma NFS-e pedida ainda'] },
];
