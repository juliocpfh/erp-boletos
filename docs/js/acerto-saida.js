// Contas da saída que só leem o banco (pacote 100mil, melhorias 9, 10 e 11, 07/12/2026): o dinheiro do inquilino que está com a
// empresa (reserva, créditos, pago a mais, garantia a devolver), a simulação da saída antes de informar a data e o detalhe de cada
// boleto descontado da garantia no termo de quitação. Funções puras (rodam no Node, tests/acerto-saida.test.mjs): nada é gravado.
import * as C from './calculos.js';
import * as R from './regras.js';

// --------------------------------------------------------------------------------------------------------------------------------
// Melhoria 9: dinheiro do inquilino parado
// --------------------------------------------------------------------------------------------------------------------------------

/**
 * Dinheiro do inquilino que está com a empresa, num lugar só: { itens: [{ tipo, texto, valor, cobranca_id? }], total }.
 * Tipos: 'reserva' (reserva ainda não usada), 'credito' (ressarcimento do condomínio sem boleto onde abater), 'sobra' (ressarcimento
 * que passou do boleto), 'a_mais' (boleto pago a mais), 'garantia' (saldo do cálculo final a devolver, garantia da troca de titular
 * ainda não devolvida, ou garantia e FCI de quem já saiu sem o cálculo final). Ex.: Maria saiu em 05/12/2026 com reserva de
 * R$ 2.000,00 e boletos de R$ 668,50 e R$ 308,50 → "Reserva não usada: R$ 1.023,00 (entra como crédito no cálculo final)".
 * A garantia de quem continua no imóvel não entra (só é devolvida na saída).
 */
export function dinheiroDoInquilino(d, c, hoje = C.hojeIso()) {
  const itens = [];
  if (!c) return { itens, total: 0 };
  const e = R.encerramentoDo(d, c.id);
  const seguinte = R.continuadoPor(d, c);
  const saiu = !!c.data_saida && c.data_saida <= hoje;

  // reserva: o saldo já desconta o usado nos boletos e o acertado no cálculo final, na devolução da troca e no "Devolvi"
  const reserva = R.saldoReserva(d, c);
  if (reserva > 0) {
    const ac = seguinte ? R.acertoDaReservaNaTroca(d, c) : null;
    const onde = seguinte ? (ac && ac.onde === 'devolucao' ? 'entra como crédito na devolução da garantia da troca de titular' : 'a devolver (botão "Devolvi" na reserva)')
      : e ? 'ficou fora do cálculo final: devolver à parte'
        : c.data_saida && R.reservaParadaNaSaida(d, c) > 0 ? 'entra como crédito no cálculo final'
          : c.data_saida ? 'abate o boleto do último mês; o que sobrar entra no cálculo final'
            : 'abate os próximos boletos';
    itens.push({ tipo: 'reserva', valor: reserva, texto: `Reserva ainda não usada: ${C.reais(reserva)} (${onde})` });
  }

  // ressarcimentos do condomínio que viraram crédito (sem boleto onde abater) e ainda não entraram num cálculo feito
  for (const r of R.ressarcimentosEmCredito(d, c)) {
    const s = R.situacaoDoCredito(d, c, r);
    if (s === 'incluido') continue;
    const onde = s === 'a_incluir' ? (seguinte ? 'entra na devolução da garantia da troca' : 'entra no cálculo final') : 'devolver à parte';
    itens.push({ tipo: 'credito', valor: r.valor, texto: `Ressarcimento do condomínio: ${r.descricao || 'taxa'} (condomínio ${C.compBr(r.competencia_condominio)}): ${C.reais(r.valor)} (${onde})` });
  }
  const sobra = R.sobraDeRessarcimento(d, c);
  if (sobra.valor > 0) {
    itens.push({ tipo: 'sobra', valor: sobra.valor, texto: `Ressarcimento do condomínio que passou do boleto${sobra.de ? ` de ${C.compBr(sobra.de)}` : ''}: ${C.reais(sobra.valor)} (${sobra.credito ? 'crédito no cálculo final ou na devolução da garantia' : 'abate o próximo boleto'})` });
  }

  // boletos pagos a mais e ainda não devolvidos
  for (const cb of R.boletosDoContrato(d, c.id).filter((x) => x.contrato_id === c.id)) {
    const a = R.pagoAMaisDo(cb);
    if (a > 0) itens.push({ tipo: 'a_mais', valor: a, cobranca_id: cb.id, texto: `Pago a mais no boleto de ${C.compBr(cb.competencia)}: ${C.reais(a)} (a devolver)` });
  }

  // garantia: saldo do cálculo final ainda não devolvido; troca de titular com garantia nova sem a devolução registrada; quem já
  // saiu e ainda não tem o cálculo final (garantia depositada e FCI, sem a correção e sem os débitos)
  if (e) {
    if (e.saldo > 0 && !e.garantia_devolvida_em) itens.push({ tipo: 'garantia', valor: e.saldo, texto: `Saldo do cálculo final da saída a devolver: ${C.reais(e.saldo)}` });
  } else if (seguinte) {
    const g = R.garantiaNova(seguinte) && !R.devolucoesDaTrocaDeTitular(d, c.id).length ? R.garantiaRecebida(d, c) : 0;
    if (g > 0) itens.push({ tipo: 'garantia', valor: g, texto: `Garantia da troca de titular ainda não devolvida: ${C.reais(g)} (sem a correção; os débitos dele saem dela)` });
  } else if (saiu) {
    const g = R.garantiaRecebida(d, c);
    if (g > 0) itens.push({ tipo: 'garantia', valor: g, texto: `${R.temCaucao(c) ? 'Caução' : 'Garantia'} depositada, ainda sem o cálculo final: ${C.reais(g)} (sem a correção; os débitos saem dela)` });
    const fci = R.saldoFci(d, c).corrigido;
    if (fci > 0) itens.push({ tipo: 'garantia', valor: fci, texto: `FCI (fundo de conservação), ainda sem o cálculo final: ${C.reais(fci)} (paga os reparos; o resto volta)` });
  }
  return { itens, total: itens.reduce((t, x) => t + x.valor, 0) };
}

/** Todos os inquilinos com dinheiro parado na empresa, do maior para o menor: [{ contrato, itens, total }]. */
export function dinheiroDosInquilinos(d, hoje = C.hojeIso()) {
  return d.contratos.map((c) => ({ contrato: c, ...dinheiroDoInquilino(d, c, hoje) })).filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total || String(a.contrato.inquilino_nome).localeCompare(String(b.contrato.inquilino_nome), 'pt-BR'));
}

// --------------------------------------------------------------------------------------------------------------------------------
// Melhoria 10: simulação da saída antes de informar a data
// --------------------------------------------------------------------------------------------------------------------------------

/** Valor do boleto no dia ``data``: vencido (pelo dia limite de pagar em dia) = cheio + multa + juros; senão o valor em dia. */
function valorNoDia(cb, data) {
  if (C.vencido(cb.vencimento, data)) {
    const l = C.liquidar(cb, data);
    return { valor: l.valor_devido, multa: l.multa, juros: l.juros, vencido: true };
  }
  return { valor: C.totaisCobranca(cb, cb.reserva_utilizada || 0).a_pagar_pontual, multa: 0, juros: 0, vencido: false };
}

/**
 * Simula a saída do inquilino em ``data`` sem gravar nada (para responder no telefone): aluguel do último mês proporcional, boletos
 * em aberto, multa da saída (antecipada ou falta do aviso, vale a maior, ``R.multasDaSaida``), garantia, FCI, reserva e créditos.
 * ``aviso``: dia em que ele avisa por escrito (padrão: hoje); ``semAviso``: sai sem avisar. Os boletos que vencem até a saída e ainda
 * não venceram hoje ficam em ``aPagar`` (ele paga normalmente); os que vencem depois da saída e os já vencidos saem da garantia.
 * Ex.: aluguel R$ 2.000,00 (R$ 1.800,00 em dia), caução de R$ 5.400,00, saída em 15/01/2027 avisada em 15/12/2026, faltando 10 dos
 * 30 meses → aluguel de 15/30 em dia R$ 900,00 + multa antecipada R$ 2.000,00 → devolve R$ 2.500,00 (mais o rendimento da poupança).
 * Devolve { data, aviso, semAviso, mes, debitos, aPagar, creditos, multas, multa, garantia, fci, totalDebitos, totalCreditos, saldo, avisos }.
 */
export function simularSaida(d, c, data, { aviso = null, semAviso = false, hoje = C.hojeIso() } = {}) {
  if (!c) throw new C.ErroUsuario('Inquilino não encontrado.');
  if (!C.dataValida(data || '')) throw new C.ErroUsuario('Informe a data de saída para simular.');
  if (R.encerramentoDo(d, c.id)) throw new C.ErroUsuario('Este inquilino já tem o cálculo final da saída.');
  if (R.fimDeVinculo(d, c)) throw new C.ErroUsuario('O contrato continua com o novo titular: não há saída a simular.');
  if (c.data_entrada && data < c.data_entrada) throw new C.ErroUsuario('A saída não pode ser antes da entrada.');
  const avisoData = semAviso ? null : (aviso || (hoje <= data ? hoje : data));
  if (avisoData && !C.dataValida(avisoData)) throw new C.ErroUsuario('Data do aviso inválida.');
  if (avisoData && avisoData > data) throw new C.ErroUsuario('O aviso de saída não pode ser depois da data de saída.');
  const cs = { ...c, data_saida: data, aviso_saida_data: avisoData, aviso_saida_sem: !!semAviso };
  const mes = C.competenciaDe(data);
  // multa e juros dos boletos já vencidos: até o dia do cálculo final (a saída, ou hoje se ela já passou)
  const diaConta = data > hoje ? data : hoje;
  const debitos = [];
  const aPagar = [];
  const avisos = [];
  const separar = (nome, cb) => {
    if (!C.vencido(cb.vencimento, hoje) && C.limitePagamento(cb.vencimento) <= data) {
      const v = valorNoDia(cb, hoje).valor;
      if (v > 0) aPagar.push({ texto: `${nome}: ${C.reais(v)} (vence ${C.dataBr(cb.vencimento)}, antes da saída: ele paga normalmente)`, valor: v });
      return;
    }
    const v = valorNoDia(cb, diaConta);
    if (!(v.valor > 0)) return;
    const conta = v.vencido ? (v.multa || v.juros ? ` (vencido: com multa de ${C.reais(v.multa)} e juros de ${C.reais(v.juros)} até ${C.dataBr(diaConta)})` : ' (vencido)') : ` (vence ${C.dataBr(cb.vencimento)}, depois da saída: sai da garantia pelo valor em dia)`;
    debitos.push({ texto: `${nome}: ${C.reais(v.valor)}${conta}`, valor: v.valor });
  };

  // boletos que já existem e estão a cobrar; o do mês da saída é refeito pelos dias, os de depois deixam de ser cobrados
  let reservaDeVolta = 0;
  for (const cb of R.cobrancasEmAberto(d, c.id).sort((a, b) => (a.vencimento || '').localeCompare(b.vencimento || ''))) {
    if (!R.ehBoletoAvulso(cb) && cb.competencia >= mes) {
      reservaDeVolta += cb.reserva_utilizada || 0;
      if (cb.competencia > mes) avisos.push(`O boleto de ${C.compBr(cb.competencia)} (depois da saída) deixa de ser cobrado${cb.banco || cb.boleto_pdf ? ': cancele no banco' : ''}.`);
      continue;
    }
    separar(R.nomeDebitoSaida(cb), cb);
  }
  // meses até a saída ainda sem boleto (o do mês da saída sai proporcional aos dias)
  const mensais = d.cobrancas.filter((cb) => cb.contrato_id === c.id && !R.ehBoletoAvulso(cb));
  const ultimo = mensais.reduce((m, cb) => (cb.competencia > m ? cb.competencia : m), '');
  let m = ultimo && ultimo < mes ? C.somarMeses(ultimo, 1) : (ultimo ? mes : C.competenciaDe(c.data_entrada || data));
  for (; m <= mes; m = C.somarMeses(m, 1)) {
    const existente = R.boletoDoMes(d, c.id, m);
    if (existente && (m < mes || !R.aCobrar(existente))) {
      if (m === mes && existente.data_pagamento) avisos.push(`O boleto de ${C.compBr(m)} já foi pago pelo mês inteiro: a diferença dos dias depois da saída é acertada no cálculo final.`);
      continue;
    }
    const sim = R.montarCobranca(d, cs, m);
    if (!sim) continue;
    const dias = sim.dias_cobrados < sim.dias_mes ? ` (${sim.dias_cobrados}/${sim.dias_mes} dias)` : '';
    separar(`Aluguel ${C.compBr(m)}${dias}`, sim);
  }
  // o que já estava esperando o próximo boleto (diferença antiga, multa de notificação não cobrada)
  for (const x of R.debitosDaSaida(d, c, diaConta).itens.filter((y) => !y.cobranca)) debitos.push({ texto: x.texto, valor: x.valor });

  // multa da saída: só a maior das duas (saída antecipada ou falta do aviso de 30 dias)
  const multas = R.multasDaSaida(d, cs);
  const multa = multas.vale ? multas[multas.vale] : null;
  if (multa) debitos.push({ texto: R.linhaDaMultaSaida(d, cs, multas.vale), valor: multa.valor, multa: true });
  const outra = multas.vale === 'antecipada' ? multas.aviso : multas.vale === 'aviso' ? multas.antecipada : null;
  if (outra) avisos.push(`A multa ${multas.vale === 'antecipada' ? 'pela falta do aviso' : 'pela saída antecipada'} (${C.reais(outra.valor)}) não entra: vale só a maior.`);

  // créditos do inquilino: reserva não usada, ressarcimentos sem boleto e a sobra de ressarcimento
  const creditos = [];
  const reserva = R.saldoReserva(d, c) + reservaDeVolta;
  if (reserva > 0) creditos.push({ texto: `Reserva ainda não usada: ${C.reais(reserva)}`, valor: reserva });
  for (const x of R.creditosDaSaida(d, c).itens.filter((y) => !y.reserva && !y.sobra)) creditos.push({ texto: x.texto, valor: x.valor });
  const sobra = R.sobraDeRessarcimento(d, c);
  if (sobra.valor > 0) creditos.push({ texto: R.textoCreditoSobra(sobra.valor, sobra.de), valor: sobra.valor });

  const garantia = R.garantiaRecebida(d, c);
  if (!garantia && R.valorGarantia(d, c) > 0) avisos.push(`A ${R.temCaucao(c) ? 'caução' : 'garantia'} de ${C.reais(R.valorGarantia(d, c))} foi combinada, mas nada foi registrado como depositado: a simulação conta sem ela.`);
  const fci = R.temFci(c) || R.depositosFci(d, c).length ? R.saldoFci(d, c).corrigido : 0;
  const totalDebitos = debitos.reduce((t, x) => t + x.valor, 0);
  const totalCreditos = creditos.reduce((t, x) => t + x.valor, 0);
  return { data, aviso: avisoData, semAviso: !!semAviso, mes, debitos, aPagar, creditos, multas, multa, garantia, fci, totalDebitos, totalCreditos,
    saldo: garantia + fci + totalCreditos - totalDebitos, avisos };
}

// --------------------------------------------------------------------------------------------------------------------------------
// Melhoria 11: detalhe de cada boleto descontado da garantia no termo de quitação
// --------------------------------------------------------------------------------------------------------------------------------

const RE_VALOR = /em aberto: R\$ (-?[\d.]+,\d{2})/;
const RE_MULTA = /com multa de R\$ ([\d.]+,\d{2}) e juros de R\$ ([\d.]+,\d{2})/;

/**
 * Partes de um boleto descontado da garantia, pela linha dele nos débitos do cálculo final (o valor, a multa e os juros são os da
 * linha, do dia do cálculo): [[rótulo, valor em centavos]], ou null se a soma não bater com a linha (boleto mudado à mão, linha
 * reescrita): aí o termo fica só com o total, como antes. Ex.: "Aluguel 11/2026 em aberto: R$ 1.808,50 (ainda não venceu…)" →
 * Aluguel R$ 2.000,00 · (−) Bonificação R$ 200,00 · Tarifa do boleto R$ 8,50.
 */
export function partesDoDescontado(cb, linha) {
  const mv = RE_VALOR.exec(String(linha || ''));
  if (!cb || !mv) return null;
  const total = C.centavos(mv[1]);
  const mj = RE_MULTA.exec(linha);
  const emDia = /ainda não venceu/.test(linha);
  const multa = mj ? C.centavos(mj[1]) : 0;
  const juros = mj ? C.centavos(mj[2]) : 0;
  const partes = [];
  const por = (rotulo, valor) => { if (valor) partes.push([rotulo, valor]); };
  const dias = cb.dias_cobrados && cb.dias_mes && cb.dias_cobrados < cb.dias_mes ? ` (${cb.dias_cobrados}/${cb.dias_mes} dias)` : '';
  por(`Aluguel${dias}`, cb.aluguel || 0);
  if (emDia) por('(-) Bonificação (pago em dia)', -(cb.desconto || 0));
  por('IPTU', cb.iptu || 0);
  por('Seguro', cb.seguro || 0);
  por('FCI (fundo de conservação)', cb.fci || 0);
  for (const p of R.partesDosOutros(cb)) por(p.texto || 'Ajuste', p.valor);
  por('Tarifa do boleto', cb.taxa_boleto || 0);
  por('(-) Ressarcimento do condomínio', -(cb.ressarcimento || 0));
  por('(-) Reserva abatida', -(cb.reserva_utilizada || 0));
  por('Multa', multa);
  por('Juros', juros);
  const soma = partes.reduce((t, [, v]) => t + v, 0);
  return soma === total && partes.length > 1 ? partes : null;
}

/**
 * Linhas do detalhe de cada boleto descontado no cálculo final ``enc``: { [linha da descrição]: [[rótulo, valor]] }, só para as
 * linhas cuja soma bate (``partesDoDescontado``). O termo de quitação põe as partes logo abaixo da linha do boleto.
 */
export function detalheDosDescontados(d, enc) {
  const out = {};
  if (!d || !enc) return out;
  const boletos = d.cobrancas.filter((cb) => cb.quitado_saida === enc.id);
  for (const l of String(enc.debitos_descricao || '').split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
    const cb = boletos.find((b) => l.startsWith(`${R.nomeDebitoSaida(b)} em aberto`));
    const partes = cb ? partesDoDescontado(cb, l) : null;
    if (partes) out[l] = partes;
  }
  return out;
}
