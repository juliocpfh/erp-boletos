// Banco fictício do kit de teste (node tools/kit-teste.mjs): montado pelas próprias regras do sistema (docs/js/regras.js,
// inserir, gerar boleto, acordo, troca de titular, cálculo final, normalizar), num dia fixo (HOJE), para os valores esperados
// nas telas não mudarem de um dia para o outro. Só dados fictícios (CPF 529.982.247-25, CNPJ 11.222.333/0001-81).
// Caso novo: acrescente em montarBanco() e devolva o código em `ids`; o roteiro da tela lê `kit.ids.<nome>`.
import { camposDeSenha } from '../../docs/js/auth.js';
import * as C from '../../docs/js/calculos.js';
import * as K from '../../docs/js/contratos.js';
import * as DL from '../../docs/js/documentos-locacao.js';
import * as NT from '../../docs/js/notificacoes.js';
import * as R from '../../docs/js/regras.js';

/** Dia do teste: o navegador fica com o relógio neste instante (12h de Brasília) e o banco é montado nele. */
export const HOJE = '2026-11-25';
export const INSTANTE = '2026-11-25T15:00:00.000Z';
export const FUSO = 'America/Sao_Paulo';
export const LOGIN = 'kit@exemplo.com.br'; // também o e-mail da nuvem local (EMAIL_TESTE): o cofre exige um administrador com ele
export const SENHA = 'frase do kit de teste 2026';
export const CPF = '529.982.247-25';
export const CNPJ = '11.222.333/0001-81';

/** Roda `fn` com o relógio do Node parado no INSTANTE (as regras usam new Date() para "hoje" e para as datas do histórico). */
async function noDiaDoTeste(fn) {
  const Real = globalThis.Date;
  const base = Real.parse(INSTANTE);
  const inicio = Real.now();
  class DataDoTeste extends Real {
    constructor(...a) { super(...(a.length ? a : [base + (Real.now() - inicio)])); }
    static now() { return base + (Real.now() - inicio); }
  }
  const tz = process.env.TZ;
  process.env.TZ = FUSO;
  globalThis.Date = DataDoTeste;
  try { return await fn(); } finally { globalThis.Date = Real; if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; }
}

/** Monta o banco. Devolve { banco, ids } (ids: códigos dos registros que os roteiros abrem). */
export function montarBanco() {
  return noDiaDoTeste(async () => {
    const u = 'kit';
    const d = R.bancoVazio();
    R.normalizar(d);
    R.inserir(d, 'usuarios', { login: LOGIN, email: LOGIN, nome: 'Dono do Kit', papel: 'admin', ativo: true, ...(await camposDeSenha(SENHA)), criado_em: new Date().toISOString() }, u, 'Administrador do kit de teste');
    const emp = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', razao_social: 'EMPRESA TESTE ADMINISTRADORA LTDA', cnpj: CNPJ, municipio: 'CURITIBA', endereco_sede: 'Rua Exemplo, 1', ativo: true,
      representante_nome: 'Ana Teste', email_contato: 'empresa@exemplo.com.br', conta_deposito: 'EMPRESA TESTE · Banco 336 (C6) · Ag. 0001 · C/C 1234-5 · Pix CNPJ 11.222.333/0001-81' }, u);
    const ids = { empresa: emp.id };
    let n = 0;
    const imovel = (nome) => {
      n += 1;
      const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome, endereco: `Rua do Kit, ${n * 10}`, complemento: `Casa ${n}`, bairro: 'Centro', cidade: 'Curitiba', uf: 'PR', cep: '80000-000' }, u);
      R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: emp.id, percentual: 100 }, u);
      return i;
    };
    const contrato = (i, campos) => R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_cpf: CPF, inquilino_tipo: 'Pessoa física', inquilino_email: 'inquilino@exemplo.com.br',
      inquilino_telefone: '(41) 99999-0000', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 180000, bonificacao: false, dia_vencimento: 10, cobranca_mes_seguinte: true,
      multa_percentual: 2, juros_mensal_percentual: 1, finalidade: 'Residencial', garantia_tipo: 'Fiador', nao_cobrar_tarifa: true, ...campos }, u);
    const boleto = (c, comp) => R.inserir(d, 'cobrancas', R.montarCobranca(d, R.buscar(d, 'contratos', c.id), comp), u, `Boleto ${comp} (kit)`);
    const pagar = (cb) => R.registrarPagamento(d, cb.id, cb.vencimento, R.totais(cb).a_pagar_pontual, u, { pagouEmDia: true });
    const notificarAtraso = (c, data) => {
      const x = { data, prazo_dias: 10 };
      const t = NT.textoDoModelo(d, c, x, 'atraso');
      const nt = R.criarNotificacao(d, { contrato_id: c.id, modelo: 'atraso', ...x, assunto: t.assunto, clausula: t.clausula, texto: t.texto }, u);
      R.marcarNotificacaoEnviada(d, nt.id, { data, meio: 'E-mail' }, u);
      return nt;
    };

    // 1. Contrato com caução; boleto 11/2026 em aberto (vence 10/12) com o PDF do banco anexado e a tarifa de R$ 8,50
    const ana = contrato(imovel('Kit Caução'), { inquilino_nome: 'Ana Caução Teste', data_entrada: '2026-11-01', vigencia_inicio: '2026-11-01', vigencia_fim: '2029-04-30',
      garantia_tipo: 'Caução', caucao_valor: 540000, nao_cobrar_tarifa: false, taxa_boleto: 850, inquilino_whatsapp: true });
    R.inserir(d, 'depositos_garantia', { contrato_id: ana.id, qual: 'caucao', valor: 540000, data: '2026-11-01' }, u);
    const anaNov = boleto(ana, '2026-11');
    R.anexarBoletoPdf(d, anaNov.id, 'boleto-11-2026.pdf', u);
    Object.assign(ids, { ana: ana.id, anaBoleto: anaNov.id });

    // 2. Contrato com fiador; boleto 10/2026 atrasado (venceu 10/11) com a notificação "Aluguel em atraso"; 11/2026 em aberto
    const bruno = contrato(imovel('Kit Fiador'), { inquilino_nome: 'Bruno Fiador Teste', aluguel_inicial: 200000, data_entrada: '2026-09-01', vigencia_inicio: '2026-09-01', vigencia_fim: '2029-02-28' });
    R.inserir(d, 'fiadores', { contrato_id: bruno.id, nome: 'Carlos Fiador Teste', cpf: CPF, email: 'fiador@exemplo.com.br' }, u);
    pagar(boleto(bruno, '2026-09'));
    const brunoOut = boleto(bruno, '2026-10');
    boleto(bruno, '2026-11');
    const notif = notificarAtraso(bruno, '2026-11-20');
    Object.assign(ids, { bruno: bruno.id, brunoAtrasado: brunoOut.id, notificacao: notif.id });

    // 3. Acordo com honorários (boletos 08 e 09/2026 com mais de 30 dias, aviso por escrito e advogado registrados)
    const carla = contrato(imovel('Kit Acordo'), { inquilino_nome: 'Carla Acordo Teste', data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01', vigencia_fim: '2029-01-31' });
    const ago = boleto(carla, '2026-08');
    const set = boleto(carla, '2026-09');
    pagar(boleto(carla, '2026-10'));
    boleto(carla, '2026-11');
    R.inserir(d, 'cobranca_registros', { contrato_id: carla.id, data: '2026-10-20', tipo: 'Notificação', descricao: 'Aviso por e-mail', arquivos: [] }, u);
    R.inserir(d, 'cobranca_registros', { contrato_id: carla.id, data: '2026-11-12', tipo: 'Advogado', advogado: 'Dr. Exemplo Teste, OAB/PR 12.345', descricao: 'Advogado atuando', arquivos: [] }, u);
    const total = C.liquidar(ago, HOJE).valor_devido + C.liquidar(set, HOJE).valor_devido;
    const { acordo, parcelas } = R.fazerAcordo(d, { contrato_id: carla.id, ids: [ago.id, set.id], total, parcelas: 2, primeiro_vencimento: '2026-12-10', cobranca: { honorarios: true } }, u, HOJE);
    Object.assign(ids, { carla: carla.id, acordo: acordo.id, acordoParcela: parcelas[0].id });

    // 4. Entrada no meio do mês: 16/11/2026 → 15 de 30 dias (proporcional)
    const diego = contrato(imovel('Kit Proporcional'), { inquilino_nome: 'Diego Proporcional Teste', data_entrada: '2026-11-16', vigencia_inicio: '2026-11-16', vigencia_fim: '2029-05-15' });
    const diegoNov = boleto(diego, '2026-11');
    Object.assign(ids, { diego: diego.id, diegoBoleto: diegoNov.id });

    // 5. Troca de titular: Elisa sai e Fábio entra em 01/11/2026 (termo da troca assinado, garantia fiador)
    const imElisa = imovel('Kit Troca');
    const elisa = contrato(imElisa, { inquilino_nome: 'Elisa Anterior Teste', data_entrada: '2026-07-01', vigencia_inicio: '2026-07-01', vigencia_fim: '2028-12-31' });
    for (const m of ['2026-07', '2026-08', '2026-09', '2026-10']) pagar(boleto(elisa, m));
    const { id: _id, ...resto } = R.buscar(d, 'contratos', elisa.id); // eslint-disable-line no-unused-vars
    const fabio = R.inserir(d, 'contratos', { ...resto, inquilino_nome: 'Fábio Novo Teste', contrato_anterior_id: elisa.id, data_entrada: '2026-11-01', vigencia_inicio: '2026-11-01', garantia_na_troca: 'nova' }, u);
    R.inserir(d, 'aditivos', { contrato_id: fabio.id, imovel_id: imElisa.id, tipo: 'Troca de titular', data: '2026-10-25', assunto: 'Troca de titular', texto: 'Termo da troca (kit)', arquivo: 'termo-troca.pdf' }, u);
    R.transferirHeranca(d, fabio.id, u, HOJE);
    boleto(R.buscar(d, 'contratos', fabio.id), '2026-11');
    Object.assign(ids, { elisa: elisa.id, fabio: fabio.id });

    // 6. Saída com cálculo final: Gabriel saiu em 15/11/2026; caução R$ 4.000,00 − pintura R$ 600,00 = R$ 3.400,00 a devolver
    const gabriel = contrato(imovel('Kit Saída'), { inquilino_nome: 'Gabriel Saída Teste', data_entrada: '2026-05-01', vigencia_inicio: '2026-05-01', vigencia_fim: '2028-10-31',
      garantia_tipo: 'Caução', caucao_valor: 400000 });
    R.inserir(d, 'depositos_garantia', { contrato_id: gabriel.id, qual: 'caucao', valor: 400000, data: '2026-05-01' }, u);
    for (const m of ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']) pagar(boleto(gabriel, m));
    R.atualizar(d, 'contratos', gabriel.id, { data_saida: '2026-11-15' }, u);
    const enc = R.encerrarContrato(d, gabriel.id, { data_saida: '2026-11-15', garantia_valor: 400000, indice_percentual: 0, debitos: 60000, debitos_descricao: 'Pintura: R$ 600,00',
      fci_credito: 0, fci_danos: 0, creditos: 0, vistoria_saida: 'Não feita', leitura_agua: '100', leitura_energia: '200' }, u, HOJE);
    Object.assign(ids, { gabriel: gabriel.id, encerramento: enc.id });

    // 7. Saída hoje ainda sem cálculo final: Helena, caução R$ 5.400,00 e o boleto 10/2026 de R$ 1.800,00 em aberto (PDF do banco)
    const helena = contrato(imovel('Kit Cálculo final'), { inquilino_nome: 'Helena Cálculo Teste', data_entrada: '2026-06-01', vigencia_inicio: '2026-06-01', vigencia_fim: '2028-11-30',
      garantia_tipo: 'Caução', caucao_valor: 540000, multa_percentual: 0, juros_mensal_percentual: 0, dia_vencimento: 14 });
    R.inserir(d, 'depositos_garantia', { contrato_id: helena.id, qual: 'caucao', valor: 540000, data: '2026-06-01' }, u);
    for (const m of ['2026-06', '2026-07', '2026-08', '2026-09']) pagar(boleto(helena, m));
    const helOut = boleto(helena, '2026-10');
    R.anexarBoletoPdf(d, helOut.id, 'boleto-10-2026.pdf', u);
    R.atualizar(d, 'contratos', helena.id, { data_saida: HOJE }, u);
    Object.assign(ids, { helena: helena.id, helenaBoleto: helOut.id });

    // 8. Ficha em análise com o termo da reserva aceito (reserva combinada de R$ 500,00), num imóvel vago
    const vago = imovel('Kit Ficha');
    // ficha antiga de Igor (reprovada há 15 dias: com 3 meses os dados pessoais saem, LGPD), com dados que a ficha nova não tem: o link da nova vem com eles ("Já temos", 25/11)
    const antiga = R.inserir(d, 'fichas', { inquilino_nome: 'Igor Ficha Teste', inquilino_cpf: CPF, inquilino_tipo: 'Pessoa física', inquilino_profissao: 'Analista de testes',
      inquilino_rg: '12.345.678-9', imoveis_ids: [], situacao: 'Reprovada', data_recebida: '2026-11-03', decisao_data: '2026-11-10', decisao_motivo: 'Renda abaixo do pedido (kit)' }, u);
    const ficha = R.inserir(d, 'fichas', { inquilino_nome: 'Igor Ficha Teste', inquilino_cpf: CPF, inquilino_tipo: 'Pessoa física', inquilino_email: 'ficha@exemplo.com.br',
      imoveis_ids: [vago.id], situacao: 'Em análise', data_recebida: '2026-11-23', aluguel_inicial: 190000, dia_vencimento: 10, garantia_tipo: 'Fiador', prazo_meses: 30,
      reserva_combinada: 50000, requisitos: 'Renda de pelo menos 3 vezes o aluguel' }, u);
    R.guardarAceiteReserva(d, ficha.id, { em: '2026-11-24T13:00:00.000Z', email: 'ficha@exemplo.com.br', ip: '203.0.113.7', aparelho: 'Kit/1.0',
      texto_aceito: 'TERMO DE ACEITE DA RESERVA DE IMÓVEL (kit de teste)', texto_sha256: 'a'.repeat(64), condicoes: R.condicoesDaReservaAgora(), reserva_valor: 50000 }, u);
    Object.assign(ids, { ficha: ficha.id, imovelVago: vago.id, fichaAntiga: antiga.id });

    // 9. Reserva que quita o boleto inteiro (25/11/2026): reserva de R$ 2.000,00 e boleto 11/2026 de R$ 1.800,00 → "Quitado
    // pela reserva" (sobram R$ 200,00 para o mês seguinte)
    const julia = contrato(imovel('Kit Reserva'), { inquilino_nome: 'Júlia Reserva Teste', data_entrada: '2026-11-01', vigencia_inicio: '2026-11-01', vigencia_fim: '2029-04-30',
      reserva_valor: 200000, reserva_data: '2026-10-25' });
    const juliaNov = boleto(julia, '2026-11');
    R.realocarReserva(d, R.buscar(d, 'contratos', julia.id), u);
    Object.assign(ids, { julia: julia.id, juliaBoleto: juliaNov.id });

    // 9b. Reserva que quita o boleto 10/2026 (venceu em 10/11): ao abrir o Painel, a quitação é registrada sozinha com a data
    // do vencimento e a NF entra na fila (decisão do dono de 25/11/2026, "sozinha, no vencimento")
    const kaua = contrato(imovel('Kit Quitação'), { inquilino_nome: 'Kauã Quitação Teste', data_entrada: '2026-10-01', vigencia_inicio: '2026-10-01', vigencia_fim: '2029-03-31',
      reserva_valor: 200000, reserva_data: '2026-09-25' });
    const kauaOut = boleto(kaua, '2026-10');
    R.realocarReserva(d, R.buscar(d, 'contratos', kaua.id), u);
    Object.assign(ids, { kaua: kaua.id, kauaBoleto: kauaOut.id });

    // 10. Acordo refeito (25/11/2026): 1º acordo em 24/08/2026 com honorários e a carta de R$ 73,50, parcela vencida em 10/09;
    // o 2º acordo, hoje, refaz a parcela e o termo dele cita os honorários e a despesa do 1º
    const lia = contrato(imovel('Kit Acordo Refeito'), { inquilino_nome: 'Lia Acordo Refeito Teste', data_entrada: '2026-05-01', vigencia_inicio: '2026-05-01', vigencia_fim: '2028-10-31' });
    const mai = boleto(lia, '2026-05');
    const jun = boleto(lia, '2026-06');
    for (const m of ['2026-07', '2026-08', '2026-09', '2026-10']) pagar(boleto(lia, m));
    const carta = R.inserir(d, 'cobranca_registros', { contrato_id: lia.id, cobranca_id: mai.id, data: '2026-07-20', tipo: 'Carta', valor: 7350, descricao: 'Carta com AR', arquivos: ['cobranca-carta-2026-07-20-ar.pdf'] }, u);
    R.inserir(d, 'cobranca_registros', { contrato_id: lia.id, data: '2026-08-01', tipo: 'Advogado', advogado: 'Dr. Exemplo Teste, OAB/PR 12.345', descricao: 'Advogado atuando', arquivos: [] }, u);
    const dia1 = '2026-08-24';
    const a1 = R.fazerAcordo(d, { contrato_id: lia.id, ids: [mai.id, jun.id], total: C.liquidar(mai, dia1).valor_devido + C.liquidar(jun, dia1).valor_devido, parcelas: 1,
      primeiro_vencimento: '2026-09-10', cobranca: { honorarios: true, despesas: [carta.id] } }, u, dia1);
    const velha = a1.parcelas[0];
    const a2 = R.fazerAcordo(d, { contrato_id: lia.id, ids: [velha.id], total: C.liquidar(velha, HOJE).valor_devido, parcelas: 2, primeiro_vencimento: '2026-12-15' }, u, HOJE);
    Object.assign(ids, { lia: lia.id, acordoAntigo: a1.acordo.id, acordoRefeito: a2.acordo.id });

    // 11. Saída hoje com aviso de só 15 dias (10/11 → 25/11/2026), prazo indeterminado: multa sugerida pela falta do aviso de
    // R$ 1.800,00 × 15/30 = R$ 900,00 (o roteiro muda à mão para R$ 600,00 e confere a descrição)
    const mario = contrato(imovel('Kit Aviso de Saída'), { inquilino_nome: 'Mário Aviso Teste', data_entrada: '2026-01-01', vigencia_inicio: '2026-01-01', prazo_tipo: 'Indeterminado' });
    for (const m of ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']) pagar(boleto(mario, m));
    R.informarSaida(d, mario.id, HOJE, u, HOJE, { data: '2026-11-10' });
    Object.assign(ids, { mario: mario.id });

    // 11b. Saída antes do fim depois de renovação com prazo (decisão do dono de 07/12/2026): Paulo entrou em 01/01/2026 por 6 meses
    // (até 01/07/2026), renovou em 20/06/2026 até 01/07/2027 e sai hoje, avisado em 20/10: multa sugerida pelo prazo da renovação,
    // R$ 6.000,00 × 218/365 dias = R$ 3.583,56 (o prazo todo daria × 218/546 = R$ 2.395,60), e o aviso do fiador (Súmula 214)
    const paulo = contrato(imovel('Kit Renovação'), { inquilino_nome: 'Paulo Renovação Teste', aluguel_inicial: 200000, data_entrada: '2026-01-01', vigencia_inicio: '2026-01-01',
      vigencia_fim: '2026-07-01', prazo_meses: 6 });
    for (const m of ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10']) pagar(boleto(paulo, m));
    R.registrarRenovacao(d, paulo.id, { tipo: 'Renovado com nova data de término', data: '2026-06-20', nova_vigencia_fim: '2027-07-01' }, u);
    R.informarSaida(d, paulo.id, HOJE, u, HOJE, { data: '2026-10-20' });
    Object.assign(ids, { paulo: paulo.id });

    // 12. Condomínio pago pelos inquilinos, dois apartamentos no mesmo prédio (tela Ressarcimentos, 27/11/2026): Nina com o
    // fundo de obras de R$ 150,00 do condomínio de 10/2026 lançado; Otávio ainda a conferir
    const predio = (nome, compl) => { const i = imovel(nome); R.atualizar(d, 'imoveis', i.id, { endereco: 'Rua do Prédio do Kit, 500', complemento: compl, administradora_nome: 'Administradora Teste' }, u); return i; };
    const condo = { conta_condominio: 'Por conta do inquilino', data_entrada: '2026-08-01', vigencia_inicio: '2026-08-01', vigencia_fim: '2029-01-31', condominio_conferido_ate: '2026-09' };
    const nina = contrato(predio('Kit Prédio Ap 1', 'Ap 1'), { inquilino_nome: 'Nina Condomínio Teste', ...condo });
    const otavio = contrato(predio('Kit Prédio Ap 2', 'Ap 2'), { inquilino_nome: 'Otávio Condomínio Teste', ...condo });
    R.inserir(d, 'ressarcimentos', { contrato_id: nina.id, competencia_condominio: '2026-10', descricao: 'Fundo de obras', valor: 15000, data_pagamento: '2026-11-05', competencia_abatimento: '2026-11' }, u);
    R.marcarCondominioConferido(d, nina.id, '2026-10', u);
    // terceiro apartamento (07/12/2026, "Conferido: sem taxa" do prédio inteiro): Quitéria, como Otávio, a conferir desde 10/2026
    const quiteria = contrato(predio('Kit Prédio Ap 3', 'Ap 3'), { inquilino_nome: 'Quitéria Condomínio Teste', ...condo });
    Object.assign(ids, { nina: nina.id, otavio: otavio.id, quiteria: quiteria.id, imovelQuiteria: quiteria.imovel_id });

    // 13. NFS-e nacional (06/12/2026, desligada): a NF do aluguel de 09/2026 de Bruno, para a prévia da nota; a empresa e o
    // imóvel com o código IBGE de Curitiba (só esta NF: numerar tudo mudaria as outras telas)
    R.atualizar(d, 'emitentes', emp.id, { codigo_municipio: '4106902', inscricao_municipal: '1234567', regime_simples: '1', nfse_serie: '1' }, u);
    R.atualizar(d, 'imoveis', R.buscar(d, 'contratos', bruno.id).imovel_id, { codigo_municipio: '4106902' }, u);
    const brunoSet = R.boletoDoMes(d, bruno.id, '2026-09');
    d.proxima_fatura = d.proxima_fatura || 1;
    const nf = R.inserir(d, 'faturas', { numero: d.proxima_fatura, emissao: brunoSet.data_pagamento, origem_tipo: 'cobranca', origem_id: brunoSet.id, emitente_id: emp.id, percentual: 100,
      valor: brunoSet.valor_nf, periodo_inicio: '2026-09-01', periodo_fim: '2026-09-30', municipio: 'CURITIBA', tomador_nome: 'Bruno Fiador Teste', tomador_documento: CPF,
      tomador_telefone: '', tomador_endereco: '', observacoes: '', situacao: 'Emitida', lote: 1 }, u, 'NF do kit');
    d.proxima_fatura += 1;
    d.ultimo_lote = 1;
    Object.assign(ids, { nfBruno: nf.id });

    // 14. Saída com reserva que sobrou (pacote de 06/12/2026, A2 e A5): Olga entra em 10/11/2026 com reserva de R$ 2.000,00 e sai
    // hoje (25/11); o boleto 11/2026 (16/30 = R$ 960,00) fica quitado pela reserva e sobram R$ 1.040,00, crédito no cálculo final;
    // o boleto 12/2026, feito à mão no banco (PDF) antes da saída, não tem nenhum dia ocupado e fica fora dos débitos
    const olga = contrato(imovel('Kit Reserva na Saída'), { inquilino_nome: 'Olga Reserva Teste', data_entrada: '2026-11-10', vigencia_inicio: '2026-11-10', vigencia_fim: '2029-05-09',
      reserva_valor: 200000, reserva_data: '2026-11-05' });
    boleto(olga, '2026-11');
    R.anexarBoletoPdf(d, boleto(olga, '2026-12').id, 'boleto-12-2026.pdf', u);
    R.informarSaida(d, olga.id, HOJE, u, HOJE);
    R.recalcularCobrancas(d, (cb) => cb.contrato_id === olga.id, u);
    Object.assign(ids, { olga: olga.id });

    // 15. Documento gerado e esquecido (pacote 100mil, melhoria 28): distrato de Nina gerado em 13/11/2026, ainda sem a via
    // assinada: na página dela, o selo "aguardando a assinatura há 12 dias" e o aviso no Painel
    const distrato = K.modelosDe(d, 'distrato')[0];
    const { registro: docNina } = DL.registrarDocumento(d, nina.id, { tipo: 'distrato', modelo: distrato, valores: { data_saida: '2026-12-31' }, data: '2026-11-13' }, u);
    docNina.gerado_em = '2026-11-13';
    Object.assign(ids, { distratoNina: docNina.id });

    R.normalizar(d);
    d.revisao = (d.revisao || 0) + 1;
    return { banco: d, ids };
  });
}
