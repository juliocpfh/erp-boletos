// Página do inquilino/contrato (#/contrato/ID): selos, garantia, saída, leituras, ressarcimentos, solicitações, boletos,
// documentos de entrada e termos aditivos.
import { caixaPastaFisica } from './arquivo-impresso.js';
import { botaoEmail } from './emails.js';
import { linkWhatsapp } from './horario.js';
import { siglaEmpresa } from './faturas.js';
import { botaoDesistenciaContrato } from './fichas.js';
import { caixaNotificacoes } from './notificacoes.js';
import { caixaProvasContrato } from './cobranca-provas.js';
import { caixaDinheiroParado } from './dinheiro-saida.js';
import { janela, podeUsuario } from '../app.js';
import * as C from '../calculos.js';
import * as CEL from '../celular.js';
import * as K from '../contratos.js';
import * as DL from '../documentos-locacao.js';
import { compBr, dataBr, pct, reais } from '../calculos.js';
import * as F from '../formularios.js';
import { esc } from '../formularios.js';
import * as REC from '../recibos.js';
import * as R from '../regras.js';
import * as CM from '../comunicados.js';
import { caixaReservaAbatida, linkComprovante, xAnexo } from './cadastros.js';
import { ACEITA_DOCUMENTOS, alertaArquivosFaltando, alertaDesligado, botao, buscar, caixaArquivos, caixaHistorico, classeAlerta, d, endereco, etiqueta, item, link, nomePastaContrato, opera, situacao, tabelaHistorico, ultimos } from './comum.js';

// --------------------------------------------------------------------------
// Contrato / inquilino
// --------------------------------------------------------------------------
function selosContrato(c) {
  const base = R.dataBaseCorrecao(c);
  const prazo = c.prazo_tipo === 'Indeterminado'
    ? etiqueta('Prazo indeterminado', 'aviso')
    : etiqueta(`Prazo determinado${c.vigencia_fim ? ` até ${dataBr(c.vigencia_fim)}` : ''}`, 'info');
  const car = R.periodoCarencia(c);
  return `<div class="selos">${prazo}
    ${c.inquilino_tipo === 'Pessoa jurídica (empresa)' ? etiqueta('Empresa (PJ)', 'info') : ''}
    ${c.solidario_nome ? etiqueta(`Solidário: ${c.solidario_nome}`, 'neutra') : ''}
    ${R.aditivosValidos(d(), c.id).length ? etiqueta('Possui termo aditivo', 'aviso') : ''}
    ${(() => { const n = R.solicitacoesDo(d(), c.id).filter((x) => ['Aberta', 'Em andamento'].includes(x.situacao || 'Aberta')).length; return n ? `<a href="#/contrato/${c.id}?ir=solicitacoes">${etiqueta(`${C.plural(n, 'solicitação em aberto', 'solicitações em aberto')}`, 'perigo')}</a>` : ''; })()}
    ${(() => { const l = R.notificacoesDo(d(), c.id).filter(R.notificacaoEmAberto); const r = l.filter((x) => (x.situacao || 'Rascunho') === 'Rascunho').length; return l.length ? `<a href="#/contrato/${c.id}?ir=notificacoes">${etiqueta(`${C.plural(l.length, 'notificação em aberto', 'notificações em aberto')}${r ? ` (${C.plural(r, 'rascunho')})` : ''}`, 'aviso')}</a>` : ''; })()}
    ${c.gerar_nf === false ? seloControle() : ''}
    ${c.perfil_regras_id ? `<a href="#/regras?perfil=${Number(c.perfil_regras_id)}">${etiqueta(`Regras: ${R.nomeDasRegras(d(), c)}`, 'aviso')}</a>` : ''}
    ${car ? etiqueta(`Carência ref. ${compBr(car[0])}${car[0] !== car[1] ? ` a ${compBr(car[1])}` : ''} (vence ${dataBr(R.vencimentoDoContrato(d(), c, car[0]))}${car[0] !== car[1] ? ` a ${dataBr(R.vencimentoDoContrato(d(), c, car[1]))}` : ''})`, 'aviso') : ''}
    ${c.renovacao_automatica ? etiqueta('Renovação automática', 'neutra') : ''}
    ${etiqueta(`Correção anual: ${c.indice_correcao || 'índice não informado'}${base ? ` · todo ${dataBr(base).slice(0, 5)}` : ''}`, 'ok')}
    ${etiqueta(`Garantia: ${c.garantia_tipo || 'não informada'}`, 'neutra')}
    ${R.contratoAtivo(c) ? '' : etiqueta('Encerrado', 'perigo')}</div>`;
}

/** Aluguel inicial (histórico, do contrato) com a bonificação: é o que o cadastro mostra e de onde sai o %. */
export const inicialBonificado = (c, inicial = c.aluguel_inicial, pctB = R.percentualBonificacao(c)) => inicial - C.descontoPorPercentual(inicial, pctB);

/** Aluguel atual com a bonificação de pontualidade (o que o inquilino paga em dia, sem IPTU e seguro). */
/**
 * Termo aditivo assinado excluído: o que ele já mudou continua valendo (mutirão 19/11, saida-031 e saida-043). Texto para a pergunta.
 * Ex.: vencimento do dia 10 para o 15 → "O dia do vencimento continua 15 no cadastro e nos boletos em aberto…".
 */
export function oQueContinuaDoAditivo(a, c) {
  if (a.tipo === 'Vencimento' && a.dia_novo) return ` Atenção: o dia do vencimento continua ${a.dia_novo} no cadastro e nos boletos em aberto. Se o termo foi anexado por engano, corrija o dia em "Editar" (o anterior era ${a.dia_anterior || '—'}).`;
  if (a.tipo === K.TIPO_ADITIVO_VALOR) return ' Atenção: o novo valor do aluguel continua valendo nos boletos; o termo assinado terá de ser anexado de novo.';
  if (DL.ehProrrogacao(a) && a.renovacao_id) return ` Atenção: a data de término do contrato continua ${dataBr(a.nova_vigencia_fim)} (a da prorrogação).`;
  if ((!a.tipo || a.tipo === K.TIPO_ADITIVO_TROCA) && c && c.contrato_anterior_id) return c.heranca_transferida ? ' Atenção: a troca de titular já feita continua valendo; o termo assinado terá de ser anexado de novo (o Painel volta a pedir).' : ' Atenção: sem o termo assinado, a troca de titular volta a esperar por ele.';
  return '';
}

export function valorBonificado(c) {
  const aluguel = R.aluguelAtual(d(), c);
  return aluguel - C.descontoPorPercentual(aluguel, R.percentualBonificacao(c));
}

/**
 * Valores do contrato inicial (aluguel cheio e bonificado): mudar depois de salvo pede duas confirmações.
 * O aluguel em vigor muda por "Registrar correção" ou "Renovação / novo valor". Devolve true para seguir.
 */
export async function confirmarValoresIniciais(dados, r) {
  if (!r) return true;
  // o bonificado do cadastro é sempre o do aluguel inicial (histórico), não o do aluguel atual já corrigido
  const antes = r.bonificacao === false ? null : inicialBonificado(r);
  const depois = dados.bonificacao === false ? null : inicialBonificado(r, dados.aluguel_inicial, dados.desconto_pontualidade_percentual || 0);
  const mudou = [];
  if (dados.aluguel_inicial !== r.aluguel_inicial) mudou.push(`Aluguel inicial (valor cheio): ${reais(r.aluguel_inicial)} → ${reais(dados.aluguel_inicial)}`);
  if (antes !== depois) mudou.push(`Aluguel com bonificação: ${antes === null ? 'sem bonificação' : reais(antes)} → ${depois === null ? 'sem bonificação' : reais(depois)}`);
  // reajustes já lançados são refeitos em cadeia a partir do inicial corrigido
  if (dados.aluguel_inicial !== r.aluguel_inicial) {
    for (const m of R.correcoesRecalculadas(d(), r, dados.aluguel_inicial)) {
      mudou.push(`${m.x.indice === 'Negociado' ? 'Novo valor negociado' : 'Reajuste'} de ${dataBr(m.x.data_vigencia)}: ${reais(m.x.valor_novo)} → ${reais(m.valor_novo)}${m.x.indice === 'Negociado' ? ' (valor combinado mantido)' : ` (${pct(m.percentual)} sobre ${reais(m.valor_anterior)})`}`);
    }
  }
  if (!mudou.length) return true;
  const lista = `<ul>${mudou.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const passo1 = await janela({ titulo: 'Valores do contrato inicial',
    html: `<p>O aluguel cheio e o aluguel com bonificação deste cadastro são os valores do <b>contrato inicial</b>${r.vigencia_inicio ? `, assinado a partir de ${dataBr(r.vigencia_inicio)}` : ''}.</p>
      <p>Para mudar o aluguel em vigor (reajuste ou novo valor negociado), use <b>Registrar correção</b> ou <b>Registrar renovação / novo valor</b> na página do contrato.</p>${lista}`,
    sim: 'Quero corrigir o contrato inicial', nao: 'Cancelar' });
  if (!passo1) return false;
  const passo2 = await janela({ titulo: '⚠ Confirme a mudança do contrato inicial', forte: true,
    html: `<p><b>Isto muda o histórico do contrato.</b> Os boletos em aberto deste contrato podem ser recalculados com os valores novos.</p>${lista}<p>Confirma?</p>`,
    sim: 'Confirmo a mudança', nao: 'Cancelar' });
  return !!passo2;
}

/** Selo e aviso do boleto de controle (inquilino que não emite NF e não conta nos resultados). */
export const seloControle = () => etiqueta('Boleto de controle · sem NF · fora dos resultados', 'controle');

export const AVISO_CONTROLE = 'não emite NF. O pagamento é acompanhado (em dia ou atrasado), mas não gera NF e não conta nas somas dos boletos nem nos resultados financeiros.';

export const caixaVerificar = (texto) => (texto ? `<div class="verificar"><b>A verificar:</b> ${esc(texto).replace(/\n/g, '<br>')}</div>` : '');

/** Quem entrou e quem saiu como fiador numa troca de garantia ("entra X; sai Y"). */
function mudancaFiadores(t) {
  const nome = (id) => (buscar('fiadores', id) || {}).nome || 'fiador excluído';
  const partes = [...(t.fiadores_novos || []).map((id) => `entra ${nome(id)}`), ...(t.fiadores_saida || []).map((s) => `sai ${nome(s.id)}`)];
  return partes.length ? `<br><span class="suave">${esc(partes.join('; '))}</span>` : '';
}

function caixaGarantia(c) {
  const fiadores = R.fiadoresDo(d(), c.id);
  const correcoes = R.correcoesGarantiaDo(d(), c.id);
  const aplic = R.aplicacoesDo(d(), c.id);
  const sit = R.situacaoAplicacao(d(), c);
  const sug = R.caucaoSugerida(d(), c);
  const trocas = R.trocasGarantiaDo(d(), c.id);
  const anteriores = R.fiadoresAnterioresDo(d(), c.id);
  const herdeiro = c.garantia_transferida_para && buscar('contratos', c.garantia_transferida_para);
  const anteriorDaGarantia = R.garantiaHerdada(d(), c) ? R.contratoHerdado(d(), c) : null;
  // troca de titular agendada: até a data, a garantia é cuidada no contrato anterior
  const agendada = R.herancaAgendada(d(), c);
  if (agendada && !R.garantiaNova(c) && c.garantia_tipo && c.garantia_tipo !== 'Sem garantia') {
    const a = R.contratoHerdado(d(), c);
    return `<div class="cartao garantia-compacta" id="garantia"><h2>Garantia: ${esc(c.garantia_tipo || 'não informada')}</h2>
      <div class="alerta info">A garantia é a do contrato de <a href="#/contrato/${a.id}?ir=garantia">${esc(a.inquilino_nome)}</a> e passa para cá ${R.trocaAguardaAditivo(d(), c) ? 'com o termo aditivo assinado' : `em ${dataBr(agendada)}`} (troca de titular). Até lá, registre depósitos e comprovantes lá.</div></div>`;
  }
  let html = `<div class="cartao garantia-compacta" id="garantia"><div class="cabecalho"><h2>Garantia: ${esc(c.garantia_tipo || 'não informada')}</h2>${opera() && !herdeiro ? link(`#/novo/trocas_garantia?contrato=${c.id}`, 'Trocar garantia ou fiador') : ''}</div>`;
  // troca de titular: a garantia é cuidada aqui, no contrato anterior, e aparece no novo titular
  if (herdeiro) {
    html += `<div class="alerta info">Esta garantia também vale para <a href="#/contrato/${herdeiro.id}?ir=garantia">${esc(herdeiro.inquilino_nome)}</a> (troca de titular em ${dataBr(herdeiro.data_entrada)}).
      O comprovante e o depósito anexados aqui aparecem lá. ${opera() ? botao('sincronizarGarantia', `Atualizar em ${esc(herdeiro.inquilino_nome)}`, { id: c.id }, 'mini') : ''}</div>`;
  }
  /** Título de uma parte com o botão na mesma linha (ex.: "Correções da caução · Corrigir caução"). */
  const subtitulo = (titulo, acao = '', dica = '') => `<div class="sub-garantia"><h3${dica ? ` title="${esc(dica)}"` : ''}>${titulo}</h3>${acao}</div>`;
  // "Excluir" apaga o lançamento inteiro (com o arquivo); o "×" ao lado do 📎 apaga só o arquivo; "Editar" muda os dados
  const excluir = (tabela, id, pergunta) => (opera() ? botao('excluir', '×', { tabela, id }, 'x-excluir', pergunta) : '');
  const editar = (hash) => (opera() ? link(hash, 'Editar', 'botao secundario mini') : '');
  // caução e depósito: registro em depósitos (data, valor, comprovante opcional) até completar o valor do contrato
  const formDeposito = (qual, falta) => (opera() ? `<form data-form="garantiaPaga" class="acoes linha-deposito"><input type="hidden" name="contrato" value="${c.id}"><input type="hidden" name="qual" value="${qual}">
      <input type="date" name="data" value="${esc(C.hojeIso())}" max="${esc(C.hojeIso())}" title="Data do depósito">${F.atalhosData()}
      <input name="valor" inputmode="decimal" data-dinheiro value="${esc(C.reais(falta, false))}" title="Valor depositado (R$)" class="valor">
      <label class="botao secundario mini enviar" title="Comprovante (PDF ou foto); pode anexar depois"><span data-nome-escolhido>📎 comprovante</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
      <button class="mini">Registrar depósito</button></form>` : '');
  const anexoDeposito = (qual, x) => ({ tabela: 'depositos_garantia', id: x.id, campo: 'comprovante', tipo: qual === 'caucao' ? 'caucao' : 'deposito-garantia', data: x.data });
  /** Depósitos numa tabela curta: data, valor, comprovante (com ×), Editar e Excluir (só onde pode excluir). */
  const tabelaDepositos = (qual, lista, podeExcluir) => (lista.length ? `<table class="compacta">${lista.map((x) => `<tr><td class="nw">${dataBr(x.data)}${x.complementar ? ' <span class="suave">complemento</span>' : ''}</td>
      <td class="n">${reais(x.valor)}</td><td>${linkComprovante(c.id, x.comprovante, anexoDeposito(qual, x))}</td>
      <td class="n nw">${editar(`#/editar/depositos_garantia/${x.id}`)} ${podeExcluir(x) ? excluir('depositos_garantia', x.id, `Excluir o depósito de ${reais(x.valor)} de ${dataBr(x.data)}? O comprovante também é apagado.`) : ''}</td></tr>`).join('')}</table>` : '');
  const registrar = (qual, nome, prevista) => {
    const s = R.garantiaADepositar(d(), c, qual);
    return `<div class="alerta aviso"><b>Incluir ${nome}:</b> ${reais(s.combinado)} (prevista ${dataBr(prevista)}) · depositado ${reais(s.depositado)} · <b>falta ${reais(s.falta)}</b>
    ${s.corrigida ? `<br><span class="suave">Depois de registrada, completar até ${reais(s.corrigida)} pelos reajustes (+${reais(s.corrigida - s.combinado)}).</span>` : ''}
    ${tabelaDepositos(qual, s.depositos, () => true)}
    ${formDeposito(qual, s.falta)}</div>`;
  };
  // paga em depósitos: desfaz o último (sai da lista); paga de uma vez: o "×" ao lado do comprovante (em comprovanteDa)
  const remover = (qual) => (opera() && c[`${qual}_por_depositos`] && R.podeRemoverComprovanteGarantia(d(), c, qual)
    ? ` ${botao('removerComprovanteGarantia', 'Desfazer último depósito', { contrato: c.id, qual }, 'perigo mini', 'Desfazer o último depósito? Ele sai da lista (com o arquivo, se tiver) e a garantia volta a "anexar comprovante".')}` : '');
  const irParaAnterior = anteriorDaGarantia && opera() ? ` ${link(`#/contrato/${anteriorDaGarantia.id}?ir=garantia`, `Anexar na garantia de ${esc(anteriorDaGarantia.inquilino_nome)}`, 'botao secundario mini')}` : '';
  const comprovanteDa = (qual, campo) => {
    // paga de uma vez: o "×" apaga o comprovante e a garantia volta a "anexar comprovante"
    const x = c[campo] && !c[`${qual}_por_depositos`] && R.podeRemoverComprovanteGarantia(d(), c, qual)
      ? xAnexo('removerComprovanteGarantia', { contrato: c.id, qual }, `Apagar o comprovante "${c[campo]}"? A garantia volta a "anexar comprovante".`) : '';
    // contrato anterior da troca de titular: comprovante anexado aqui (vale para o novo titular), mesmo se os depósitos passaram para lá
    if (herdeiro && !R.depositosGarantiaDo(d(), c, qual).some((x) => x.comprovante)) {
      return ` · ${linkComprovante(c[`${campo}_contrato`] || c.id, c[campo] || null, { tabela: 'contratos', id: c.id, campo, tipo: qual === 'caucao' ? 'caucao' : 'deposito-garantia', data: c[`${qual}_pago_em`] || c[`${qual}_data`] || '' })}${x}`;
    }
    // herdada, paga pelo anterior em depósitos ainda sem comprovante: anexa-se lá
    if (c[`${qual}_por_depositos`] && c[`${campo}_contrato`] && !c[campo]) return ` · ${etiqueta('sem comprovante', 'aviso')}${irParaAnterior}`;
    if (c[`${qual}_por_depositos`]) return '';
    return ` · ${c[campo] ? `<span class="nw">${linkComprovante(c[`${campo}_contrato`] || c.id, c[campo])}${x}</span>` : `${etiqueta('sem comprovante', 'aviso')}${irParaAnterior}`}`;
  };
  /** "paga em 08/06/2026 ✎": a data em que foi paga, com o botão de corrigir (na herdada, é a do pagamento de quem pagou). */
  const pagaEm = (qual) => {
    const g = R.GARANTIAS_DEPOSITADAS[qual];
    const quem = R.pagadorDaGarantia(d(), c, qual);
    const data = c[g.pago] || quem[g.pago];
    const deQuem = quem.id !== c.id ? ` por <a href="#/contrato/${quem.id}?ir=garantia">${esc(quem.inquilino_nome)}</a>` : '';
    const corrigir = opera() ? ` ${botao('corrigirDataGarantia', '✎ corrigir data', { contrato: c.id, qual }, 'link-botao')}` : '';
    return `paga${deQuem} em ${data ? dataBr(data) : etiqueta('data não informada', 'aviso')}${corrigir}`;
  };
  const herdadaDe = anteriorDaGarantia ? ` herdada de <a href="#/contrato/${anteriorDaGarantia.id}?ir=garantia">${esc(anteriorDaGarantia.inquilino_nome)}</a>` : '';
  // contrato anterior: a garantia segue com o herdeiro (o valor atual, com as correções, é o de lá)
  const atual = herdeiro ? `segue com <a href="#/contrato/${herdeiro.id}?ir=garantia">${esc(herdeiro.inquilino_nome)}</a>, atual <b>${reais(R.valorGarantia(d(), herdeiro))}</b>` : null;
  const parcelas = (qual) => tabelaDepositos(qual, R.depositosGarantiaDo(d(), c, qual).filter((x) => c[`${qual}_por_depositos`] || x.complementar), (x) => x.complementar);
  // correções da caução: aparecem também enquanto a caução não foi depositada inteira
  // histórico: a caução é corrigida junto com o reajuste, na tela Reajustes
  const correcoesHtml = () => `${subtitulo('Correções da caução', link(`#/reajustes?contrato=${c.id}`, 'Corrigir em Reajustes'))}
    ${correcoes.length ? `<table class="compacta"><tr><th>Data</th><th class="n">Novo valor</th><th class="n">Complemento</th><th>Comprovante / obs.</th></tr>
      ${correcoes.map((x) => `<tr><td class="nw">${dataBr(x.data)}</td><td class="n">${reais(x.valor_novo)}</td><td class="n">${reais(x.complemento)}</td><td>${x.comprovante || x.complemento > 0 ? linkComprovante(c.id, x.comprovante, { tabela: 'correcoes_garantia', id: x.id, campo: 'comprovante', tipo: 'complemento-caucao', data: x.data }) : ''} ${esc(x.observacoes || '')}</td></tr>`).join('')}</table>` : ''}`;
  // troca de titular com garantia nova: a garantia daqui não passou ao novo titular; a caução ou o depósito volta a este inquilino
  const seguinte = R.continuadoPor(d(), c);
  if (R.garantiaNova(seguinte)) {
    const dev = R.devolucoesDaTrocaDeTitular(d(), c.id)[0];
    const pend = R.devolucaoGarantiaPendente(d(), c);
    const quem = `<a href="#/contrato/${seguinte.id}?ir=garantia">${esc(seguinte.inquilino_nome)}</a>`;
    if (dev) {
      // reparte o que volta de fato (corrigida − débitos), não a garantia corrigida inteira
      // o crédito do ressarcimento (24/11/2026) é pago pela empresa, não sai das contas da garantia
      const contas = R.devolucaoPorRecebedor(d(), c, Math.max((dev.saldo || 0) - (dev.creditos || 0), 0));
      html += `${subtitulo('Devolução da garantia (troca de titular)', '', `${seguinte.inquilino_nome} assumiu o contrato com garantia própria`)}
        <table class="compacta"><tr><td class="nw">${dataBr(dev.data)}</td><td>${reais(dev.garantia_valor)} + poupança ${pct(dev.indice_percentual || 0)} = ${reais(dev.garantia_corrigida)}${dev.debitos ? ` − débitos ${reais(dev.debitos)}` : ''}${dev.creditos ? ` + créditos ${reais(dev.creditos)}` : ''}</td>
          <td class="n nw"><b>${dev.saldo >= 0 ? 'devolvido' : 'a cobrar'} ${reais(Math.abs(dev.saldo))}</b></td>
          <td>${dev.saldo > 0 || dev.comprovante ? linkComprovante(c.id, dev.comprovante, { tabela: 'devolucoes_garantia', id: dev.id, campo: 'comprovante', tipo: 'devolucao-garantia', data: dev.data }) : ''}</td>
          <td class="n nw">${editar(`#/editar/devolucoes_garantia/${dev.id}`)} ${excluir('devolucoes_garantia', dev.id, 'Excluir o registro da devolução? O comprovante também é apagado e volta o alerta "Devolver garantia".')}</td></tr></table>
        ${reciboDevolucaoHtml(c, dev)}
        ${contas.length > 1 ? `<p class="suave">Sai de onde foi aplicada: ${contas.map((x) => `${esc(x.nome)} ${reais(x.valor)}`).join('; ')}.</p>` : ''}
        ${dev.debitos_descricao ? `<p class="pre suave">${esc(dev.debitos_descricao)}</p>` : ''}${dev.creditos_descricao ? `<p class="pre suave">${esc(dev.creditos_descricao)}</p>` : ''}${dev.observacoes ? `<p class="pre suave">${esc(dev.observacoes)}</p>` : ''}`;
    } else if (pend) {
      html += `<div class="alerta aviso"><b>Devolver a garantia:</b> ${quem} assumiu o contrato em ${dataBr(seguinte.data_entrada)} com garantia nova. Devolva ${R.temCaucao(c) ? 'a caução' : 'o depósito'} de ${reais(pend.valor)} a ${esc(c.inquilino_nome)}
        (com a correção da poupança, descontados os débitos até ${dataBr(C.somarDias(seguinte.data_entrada, -1))}) e registre aqui. ${opera() ? link(`#/novo/devolucoes_garantia?contrato=${c.id}`, 'Registrar devolução', 'botao mini') : ''}</div>`;
    } else {
      html += `<div class="alerta info">${quem} assumiu o contrato em ${dataBr(seguinte.data_entrada)} com garantia própria: esta garantia não passou para lá${R.temFiador(c) ? ` (a fiança vale até ${dataBr(C.somarDias(seguinte.data_entrada, -1))})` : ''}.</div>`;
    }
  }
  if (anteriorDaGarantia && (R.temCaucao(c) || R.temDeposito(c)) && !R.garantiaDepositada(c)) {
    // herdada e ainda sem comprovante: o depósito e o comprovante são anexados no contrato anterior
    const qual = R.temCaucao(c) ? 'caucao' : 'deposito';
    html += `<div class="alerta aviso"><b>${qual === 'caucao' ? 'Caução' : 'Depósito de garantia'} herdada de ${esc(anteriorDaGarantia.inquilino_nome)}:</b> ${reais(qual === 'caucao' ? c.caucao_valor : c.deposito_valor)} · sem comprovante.
      Anexe o comprovante do depósito na garantia do contrato anterior: aparece aqui sozinho.${irParaAnterior}</div>${qual === 'caucao' ? correcoesHtml() : ''}`;
  } else if (R.temCaucao(c) && !R.garantiaDepositada(c)) {
    html += c.caucao_valor > 0 ? `${registrar('caucao', 'caução', c.caucao_data)}${correcoesHtml()}` : '<div class="alerta aviso">Caução sem valor: informe em "Editar contrato".</div>';
  } else if (R.temCaucao(c)) {
    const comp = R.complementoCaucao(d(), c);
    const s = R.garantiaADepositar(d(), c, 'caucao');
    // falta completar (reajuste do aluguel ou correção): boleto do complemento ou depósitos registrados aqui
    // boletos do complemento em aberto (uma ou mais parcelas): ao pagar cada um, soma na caução
    const abertos = d().cobrancas.filter((x) => x.contrato_id === c.id && R.ehComplementoCaucao(x) && !x.data_pagamento).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    // só aviso: o complemento (boleto ou depósito), de reajuste ou de novo valor negociado, é tratado na tela Reajustes
    const pendente = comp && comp.necessaria !== null && comp.complemento > 0;
    if (pendente || abertos.length || s.falta > 0) {
      const [deve, depositado, falta] = pendente ? [comp.necessaria, comp.atual, comp.complemento] : [s.necessaria, s.depositado, s.falta];
      html += `<div class="alerta aviso"><b>Complemento da caução:</b> deve ser ${reais(deve)}${c.caucao_meses ? ` (${C.plural(c.caucao_meses, 'aluguel', 'aluguéis')} com bonificação)` : ''} · depositado ${reais(depositado)} · <b>falta ${reais(falta)}</b>
        ${abertos.length ? `<br>Boleto${abertos.length > 1 ? 's' : ''} do complemento: ${abertos.map((x) => link(`#/cobranca/${x.id}`, `${x.caucao_parcela ? `${x.caucao_parcela} · ` : ''}${reais(x.caucao_complemento)} vence em ${dataBr(x.vencimento)}`, '')).join(', ')} (cada um pago soma na caução).` : ''}
        ${link(`#/reajustes?contrato=${c.id}`, 'Completar em Reajustes', 'botao mini')}</div>`;
    }
    const inicial = R.depositosGarantiaDo(d(), c, 'caucao').filter((x) => !x.complementar).reduce((t, x) => t + x.valor, 0) || c.caucao_valor;
    html += `<p class="linha-garantia">Caução <b>${reais(inicial)}</b>${herdadaDe}, ${pagaEm('caucao')}${comprovanteDa('caucao', 'comprovante_caucao')}${remover('caucao')}
      · ${atual || `atual <b class="maior">${reais(R.valorGarantia(d(), c))}</b>${c.caucao_meses ? ` <span class="suave">(combinada em ${C.plural(c.caucao_meses, 'aluguel', 'aluguéis')}; sugerido hoje ${reais(sug)})</span>` : ''}`}</p>
      ${parcelas('caucao')}${correcoesHtml()}`;
  }
  if (R.temDeposito(c) && !R.garantiaDepositada(c) && !anteriorDaGarantia) {
    html += c.deposito_valor > 0 ? registrar('deposito', 'depósito de garantia', c.deposito_data) : '<div class="alerta aviso">Depósito de garantia sem valor: informe em "Editar contrato".</div>';
  } else if (R.temDeposito(c)) {
    html += `<p class="linha-garantia">Depósito de garantia <b>${reais(R.valorGarantia(d(), c))}</b>${herdadaDe}, ${pagaEm('deposito').replace(/^paga/, 'pago')}${comprovanteDa('deposito', 'comprovante_deposito')}${remover('deposito')}${atual ? ` · ${atual}` : ''}
      · uso: ${esc(c.deposito_uso || 'não informado')}</p>${parcelas('deposito')}`;
  }
  if (R.temFiador(c) || fiadores.length) {
    html += `${subtitulo('Fiadores')}<table class="compacta"><tr><th>Nome</th><th>CPF / RG</th><th>Contato</th><th>Vínculo</th><th></th></tr>
      ${fiadores.map((f) => `<tr><td><b>${esc(f.nome)}</b>${f.endereco ? `<br><span class="suave">${CEL.linkMapa(f.endereco)}</span>` : ''}</td><td>${esc(f.cpf || '-')} / ${esc(f.rg || '-')}</td>
        <td>${[f.telefone && CEL.linkTelefone(f.telefone, f.nome), f.email && esc(f.email)].filter(Boolean).join(' · ') || '-'}</td>
        <td class="nw">${f.data_entrada ? dataBr(f.data_entrada) : 'início do contrato'} a ${f.data_saida ? dataBr(f.data_saida) : 'fim do contrato'}</td>
        <td class="n">${opera() ? botao('excluirFiador', '×', { id: f.id }, 'x-excluir') : ''}</td></tr>`).join('')
      || `<tr><td colspan="5">${etiqueta('Nenhum fiador cadastrado', 'aviso')}</td></tr>`}</table>`;
  }
  // caução ou depósito em dinheiro: a aplicação aparece também enquanto não foi depositado tudo (aplica o que já entrou)
  // troca de titular: a garantia passou ao novo titular; as aplicações são dele (lançadas e mostradas lá)
  if (herdeiro && (R.temCaucao(c) || R.temDeposito(c))) {
    html += `${subtitulo('Onde o valor foi aplicado', opera() ? link(`#/novo/aplicacoes?contrato=${herdeiro.id}`, `Registrar aplicação em ${esc(herdeiro.inquilino_nome)}`) : '')}
      <p class="suave">A aplicação desta garantia fica em <a href="#/contrato/${herdeiro.id}?ir=garantia">${esc(herdeiro.inquilino_nome)}</a>, com o comprovante.${aplic.length ? ` ${aplic.length} aplicação(ões) ainda aqui passam para lá ao abrir o Painel (ou em "Conferir arquivos agora", em Sistema).` : ''}</p>`;
  } else if (R.temCaucao(c) || R.temDeposito(c) || aplic.length) {
    const situacaoTotal = sit.ok ? etiqueta('100% aplicado', 'ok') : sit.total ? etiqueta(`falta aplicar ${reais(sit.falta)}`, 'aviso') : '';
    html += `${subtitulo('Onde o valor foi aplicado', opera() ? link(`#/novo/aplicacoes?contrato=${c.id}`, 'Registrar aplicação') : '', 'Na saída, o valor é devolvido corrigido pela poupança (informado no cálculo final), pela conta em que foi depositado.')}
      <table class="compacta">${aplic.map((a) => { const rec = R.recebedorDaAplicacao(d(), a); return `<tr><td class="nw">${dataBr(a.data)}</td><td>${esc(rec.nome)}${rec.pessoa ? ` ${etiqueta('outra pessoa', 'info')}` : ''}${R.aplicacaoBaixada(d(), a) ? ` ${etiqueta('garantia anterior, devolvida na troca', 'info')}` : ''}</td><td class="n">${reais(a.valor)}</td>
        <td>${linkComprovante(c.id, a.comprovante, { tabela: 'aplicacoes', id: a.id, campo: 'comprovante', tipo: 'aplicacao-garantia', data: a.data })} ${esc(a.observacoes || '')}</td>
        <td class="n nw">${editar(`#/editar/aplicacoes/${a.id}?contrato=${c.id}`)} ${excluir('aplicacoes', a.id, 'Excluir esta aplicação? O comprovante também é apagado.')}</td></tr>`; }).join('')}
      <tr class="total"><td colspan="7">Aplicado de ${reais(sit.total)}${R.garantiaDepositada(c) ? '' : ' <span class="suave">(já depositado)</span>'}</td><td class="n">${reais(sit.soma)}</td><td colspan="2">${situacaoTotal}</td></tr></table>`;
    // falta aplicar: observação do porquê, com a data do registro (pedido do dono, 27/11/2026); as antigas ficam enquanto falta
    const notas = R.notasAplicacao(c);
    if (sit.total && !sit.ok) {
      html += `<div class="alerta info notas-aplicacao"><b>Por que ainda não foi aplicado:</b>
        ${notas.length ? `<ul>${notas.map((n, k) => `<li><span class="nw">${dataBr(n.data)}</span> · ${esc(n.texto)}${n.usuario ? ` <span class="suave">(${esc(n.usuario)})</span>` : ''}
          ${opera() ? botao('retirarNotaAplicacao', '×', { contrato: c.id, indice: k }, 'x-excluir', 'Tirar esta observação?') : ''}</li>`).join('')}</ul>` : ' <span class="suave">nenhuma observação.</span>'}
        ${opera() ? botao('anotarAplicacao', 'Anotar observação', { contrato: c.id }, 'secundario mini') : ''}</div>`;
    }
  }
  // fiadores anteriores e trocas de garantia (com a devolução da troca): no fim do card, depois da aplicação (pedido do dono, 27/11/2026)
  if (anteriores.length) {
    html += `${subtitulo('Fiadores anteriores')}<table class="compacta suave"><tr><th>Nome</th><th>CPF / RG</th><th>Fim do vínculo</th><th>Substituído por</th><th></th></tr>
      ${anteriores.map((f) => `<tr><td>${esc(f.nome)}</td><td>${esc(f.cpf || '-')} / ${esc(f.rg || '-')}</td><td>${dataBr(f.data_saida)}</td><td>${esc((buscar('fiadores', f.substituido_por_id) || {}).nome || '-')}</td>
        <td class="n">${opera() ? botao('excluirFiador', '×', { id: f.id }, 'x-excluir') : ''}</td></tr>`).join('')}</table>`;
  }
  if (trocas.length) {
    html += `${subtitulo('Trocas de garantia')}<table class="compacta suave"><tr><th>Data</th><th>De</th><th>Para</th><th class="n">Valor anterior</th><th>Obs.</th><th></th></tr>
      ${trocas.map((t, i) => `<tr><td class="nw">${dataBr(t.data)}</td><td>${esc(t.tipo_anterior || '-')}</td><td>${esc(t.tipo_novo)}${mudancaFiadores(t)}</td><td class="n">${t.valor_anterior ? reais(t.valor_anterior) : '-'}</td><td>${esc(t.observacoes || '')}</td>
        <td class="n">${opera() && i === 0 ? botao('cancelarTrocaGarantia', 'Cancelar troca', { id: t.id }, 'perigo mini', `Cancelar esta troca? O contrato volta para a garantia anterior (${t.tipo_anterior || 'não informada'}${t.valor_anterior ? ` de ${reais(t.valor_anterior)}` : ''}), com os mesmos valores, datas e comprovantes. Fiadores cadastrados depois da troca continuam no cadastro.`) : ''}</td></tr>`).join('')}</table>`;
  }
  // troca de garantia em que saiu caução ou depósito: a devolução ao inquilino, com a poupança (decisão da direção, 2026-11-13)
  for (const t of trocas.filter((x) => x.devolucao_movimentos)) {
    const dev = R.devolucaoDaTrocaDeGarantia(d(), t.id);
    if (dev) {
      html += `${subtitulo(`Devolução da garantia (troca de ${dataBr(t.data)})`, '', `${t.tipo_anterior} → ${t.tipo_novo}`)}
        <table class="compacta"><tr><td class="nw">${dataBr(dev.data)}</td><td>${reais(dev.garantia_valor)} + poupança ${pct(dev.indice_percentual || 0)} = ${reais(dev.garantia_corrigida)}${dev.debitos ? ` − débitos ${reais(dev.debitos)}` : ''}${dev.creditos ? ` + créditos ${reais(dev.creditos)}` : ''}</td>
          <td class="n nw"><b>${dev.saldo >= 0 ? 'devolvido' : 'a cobrar'} ${reais(Math.abs(dev.saldo))}</b></td>
          <td>${dev.saldo > 0 || dev.comprovante ? linkComprovante(c.id, dev.comprovante, { tabela: 'devolucoes_garantia', id: dev.id, campo: 'comprovante', tipo: 'devolucao-garantia', data: dev.data }) : ''}</td>
          <td class="n nw">${editar(`#/editar/devolucoes_garantia/${dev.id}`)} ${excluir('devolucoes_garantia', dev.id, 'Excluir o registro da devolução? O comprovante também é apagado e volta o alerta "Devolver garantia".')}</td></tr></table>
        ${reciboDevolucaoHtml(c, dev)}
        ${dev.debitos_descricao ? `<p class="pre suave">${esc(dev.debitos_descricao)}</p>` : ''}${dev.creditos_descricao ? `<p class="pre suave">${esc(dev.creditos_descricao)}</p>` : ''}${dev.observacoes ? `<p class="pre suave">${esc(dev.observacoes)}</p>` : ''}`;
    } else if (t.valor_anterior > 0) {
      html += `<div class="alerta aviso"><b>Devolver a garantia:</b> na troca de ${dataBr(t.data)} (${esc(t.tipo_anterior)} → ${esc(t.tipo_novo)}), ${t.tipo_anterior === 'Caução' ? 'a caução' : 'o depósito'} de ${reais(t.valor_anterior)} volta a ${esc(c.inquilino_nome)},
        com a correção da poupança. Devolva e registre aqui. ${opera() ? link(`#/novo/devolucoes_garantia?contrato=${c.id}&troca=${t.id}`, 'Registrar devolução', 'botao mini') : ''}</div>`;
    }
  }
  return `${html}${linkRecibo('garantia', c, `Recibo da ${R.temCaucao(c) || (REC.garantiaPaga(d(), c) || {}).qual === 'caucao' ? 'caução' : 'garantia'} (para o inquilino)`)}</div>`;
}

/**
 * Link do recibo ou termo (recibos.js) que já pode sair: abre a página para imprimir, baixar o PDF ou mandar por e-mail.
 * Ex.: caução paga → "🧾 Recibo da caução (para o inquilino)". ``solto``: só o link, sem parágrafo.
 */
/**
 * Recibo da devolução da garantia para a pessoa assinar e o assinado anexado (item 4 de PENDENCIAS_4000, 2026-11-21). Sem saldo
 * devolvido, não há recibo. Ex.: "🧾 Recibo da devolução para assinar · Recibo assinado: anexar".
 */
function reciboDevolucaoHtml(c, dev) {
  if (!REC.reciboDisponivel(d(), 'devolucao_garantia', { contrato: c, id: dev.id }).ok) return '';
  return `<p class="suave">${link(`#/imprimir/recibo?tipo=devolucao_garantia&contrato=${c.id}&id=${dev.id}`, '🧾 Recibo da devolução para assinar (a pessoa assina que recebeu)', '')}
    · Recibo assinado: ${linkComprovante(c.id, dev.termo_assinado, { tabela: 'devolucoes_garantia', id: dev.id, campo: 'termo_assinado', tipo: 'recibo-devolucao-garantia-assinado', data: dev.data })}</p>`;
}

function linkRecibo(tipo, c, texto, solto = false) {
  if (!REC.reciboDisponivel(d(), tipo, { contrato: c }).ok) return '';
  const a = link(`#/imprimir/recibo?tipo=${tipo}&contrato=${c.id}`, `🧾 ${texto}`, '');
  return solto ? a : `<p class="suave">${a}</p>`;
}

/** E-mail de cada etapa da entrada e da saída (modelos-email.js): etapa do sistema → chave do modelo. */
const EMAIL_ENTRADA = { contrato_gerado: 'contrato_assinar', contrato_assinado: 'contrato_assinado', vistoria_assinada: 'vistoria_assinada' };
const EMAIL_SAIDA = { aviso: 'saida_aviso', vistoria: 'saida_vistoria', chaves: 'saida_chaves', calculo: 'saida_calculo', garantia: 'saida_encerramento' };

/** Roteiro da saída (D6): as etapas na ordem, com ✓ nas feitas, o detalhe e o e-mail de cada uma. */
function roteiroSaidaHtml(c, e) {
  const hoje = C.hojeIso();
  const etapas = R.roteiroSaida(d(), c, hoje);
  if (!etapas.length) return '';
  const feitas = etapas.filter((x) => x.feito).length;
  const acao = (x) => {
    // B4: termo de devolução das chaves para imprimir e o assinado (anexar ou abrir), também com a etapa já feita
    if (x.chave === 'chaves' && (c.termo_chaves_saida || (opera() && !x.feito))) {
      return `${opera() ? link(`#/imprimir/recibo?tipo=devolucao_chaves&contrato=${c.id}`, '🧾 Termo de devolução das chaves', 'botao secundario pequeno') : ''}
        <span class="suave">Assinado:</span> ${linkComprovante(c.id, c.termo_chaves_saida, { tabela: 'contratos', id: c.id, campo: 'termo_chaves_saida', tipo: 'termo-devolucao-chaves', data: c.data_saida }).replace('📎 comprovante', '📎 termo assinado').replace('anexar comprovante', 'anexar o termo assinado')}`;
    }
    // B5: valor de cada reparo da vistoria de saída (vai para o cálculo final), também com a vistoria já feita
    // Arquivo impresso ligado: a pasta da saída se monta na tela da pasta, depois da devolução da garantia
    if (x.pasta) return x.feito || x.pronta ? link(`#/pasta-fisica/${c.id}`, x.feito ? 'Ver a pasta' : 'Montar a pasta', x.feito ? 'botao secundario pequeno' : 'botao pequeno') : '';
    const res = x.chave === 'vistoria' && x.feito ? K.resultadoVistoriaSaida(d(), c) : null;
    if (res && res.pendencias.length && opera() && !e) return botao('valoresReparos', res.semValor ? 'Valores dos reparos' : 'Mudar os valores', { id: res.vistoria.id }, res.semValor ? 'pequeno' : 'secundario pequeno');
    // devolução da garantia (ou saldo cobrado) já marcada: corrigir a data ou desfazer (a data vai para o termo de quitação)
    if (x.chave === 'garantia' && x.feito && e && e.garantia_devolvida_em && opera()) {
      return `${botao('garantiaDevolvida', 'Mudar a data', { id: e.id }, 'secundario pequeno')} ${botao('garantiaDevolvida', 'Desfazer', { id: e.id, desfazer: '1' }, 'link-botao')}`;
    }
    if (!opera() || x.feito) return '';
    if (x.chave === 'vistoria') return `${botao('marcarVistoriaSaida', c.vistoria_saida_data ? 'Mudar a data marcada' : 'Marcar data e hora', { id: c.id }, 'secundario pequeno')} ${link(`#/vistoria/novo?contrato=${c.id}&tipo=Sa%C3%ADda`, 'Registrar vistoria de saída', 'botao pequeno')}`;
    if (x.chave === 'contas') return `${/falta o protocolo/.test(x.detalhe) && c.imovel_id ? link(`#/novo/titularidades?imovel=${c.imovel_id}&contrato=${c.id}&tipo=volta`, 'Registrar protocolo', 'botao pequeno') : ''} ${/falta a leitura/.test(x.detalhe) && c.imovel_id ? link(`#/novo/leituras?imovel=${c.imovel_id}&contrato=${c.id}`, 'Registrar leitura', 'botao pequeno') : ''}`;
    if (x.chave === 'calculo' && c.data_saida <= hoje) return link(`#/novo/encerramentos?contrato=${c.id}`, 'Fazer cálculo final', 'botao pequeno');
    if (x.chave === 'garantia' && e && e.saldo < 0) {
      // saldo a pagar pelo inquilino (2026-11-20): cobrado por boleto avulso (sem NF), que pode ser emitido no C6
      const bs = R.boletoDoSaldo(d(), e);
      return `${bs ? link(`#/cobranca/${bs.id}`, `Ver o boleto do saldo (${reais(bs.outros)}, vence ${dataBr(bs.vencimento)})`, 'botao secundario pequeno')
        : botao('boletoDoSaldo', `Gerar boleto do saldo (${reais(-e.saldo)})`, { id: e.id }, 'pequeno')} ${botao('garantiaDevolvida', 'Marcar saldo cobrado', { id: e.id }, bs && bs.data_pagamento ? 'pequeno' : 'secundario pequeno')}`;
    }
    if (x.chave === 'garantia' && e) return botao('garantiaDevolvida', e.saldo >= 0 ? 'Marcar garantia devolvida' : 'Marcar saldo cobrado', { id: e.id }, 'pequeno');
    if (x.chave === 'boleto') return x.cobranca_id ? link(`#/cobranca/${x.cobranca_id}`, 'Ver o boleto', 'botao pequeno') : link(`#/cobrancas?comp=${C.competenciaDe(c.data_saida)}`, 'Gerar na tela Boletos', 'botao pequeno');
    if (x.chave === 'arquivo' && c.data_saida <= hoje) return `${link(`#/contrato/${c.id}?ir=documentos`, 'Ver os documentos', 'botao secundario pequeno')} ${botao('arquivoFisico', 'Marcar arquivado', { id: c.id }, 'pequeno')}`;
    return '';
  };
  const email = (x) => (EMAIL_SAIDA[x.chave] ? botaoEmail(EMAIL_SAIDA[x.chave], { contrato: c.id }) : '');
  const desfazer = (x) => (x.chave === 'arquivo' && !x.pasta && x.feito && opera() ? botao('arquivoFisico', 'Desfazer', { id: c.id, desfazer: '1' }, 'link-botao') : '');
  return `<p class="suave">Roteiro da saída: <b>${feitas} de ${etapas.length}</b> etapas feitas. A ordem é a do dia a dia; cada etapa fica marcada sozinha quando o registro dela existe.</p>
    <ol class="fechamento roteiro-saida">${etapas.map((x) => `<li class="${x.feito ? 'feito' : ''}"><div class="cabecalho"><div>${x.feito ? '✅' : '⬜'} <b>${esc(x.titulo)}</b><br><span class="suave">${esc(x.detalhe)}</span></div><div class="acoes">${acao(x)} ${email(x)} ${desfazer(x)}</div></div></li>`).join('')}</ol>`;
}

function caixaSaida(c) {
  const e = R.encerramentoDo(d(), c.id);
  const seguinte = R.fimDeVinculo(d(), c) ? R.continuadoPor(d(), c) : null;
  if (!e && seguinte) {
    return `<div class="cartao" id="saida"><h2>Fim do vínculo em ${dataBr(c.data_saida)}</h2>
      <p>O contrato continua com <a href="#/contrato/${seguinte.id}">${esc(seguinte.inquilino_nome)}</a> desde ${dataBr(seguinte.data_entrada)}: mesmo contrato, mesmas regras e mesmos documentos de entrada. Não houve saída do imóvel, por isso não há vistoria de saída nem cálculo final.</p></div>`;
  }
  // saída em duas etapas, só aqui: 1) a data (quando o inquilino avisa; o último boleto sai proporcional); 2) o cálculo final
  if (!e) {
    if (!opera()) return c.data_saida ? `<div class="cartao" id="saida"><h2>Saída em ${dataBr(c.data_saida)}</h2><p class="suave">Falta o cálculo final.</p></div>` : '';
    if (!c.data_saida) {
      const legado = c.ativo === false ? `<div class="alerta aviso">Inquilino marcado como inativo sem data de saída (antes desta mudança): informe a data de saída ou reative. ${botao('desfazerSaida', 'Reativar', { id: c.id }, 'secundario pequeno', 'Reativar o inquilino (volta a gerar boleto)?')}</div>` : '';
      return `<div class="cartao" id="saida"><div class="cabecalho"><h2>Saída do inquilino</h2><div class="acoes">${link(`#/simular-saida?contrato=${c.id}`, 'Simular a saída')} ${botao('informarSaida', 'Informar data de saída', { id: c.id }, 'botao')}</div></div>${legado}
        <p class="suave">1º quando o inquilino avisar: a data de saída (o boleto do último mês sai proporcional aos dias). 2º depois que ele sair: o cálculo final (garantia corrigida, débitos e leitura dos relógios, a mesma da vistoria de saída).</p></div>`;
    }
    const temVistoria = R.vistoriasDo(d(), c.id).some((v) => v.tipo === 'Saída');
    return `<div class="cartao" id="saida"><div class="cabecalho"><h2>Saída em ${dataBr(c.data_saida)}</h2>
        <div class="acoes">${botao('informarSaida', 'Adiar ou mudar a data', { id: c.id }, 'secundario pequeno')} ${botao('desfazerSaida', 'Desfazer a saída', { id: c.id }, 'perigo pequeno', 'Tirar a data de saída? O inquilino volta a ativo; a data marcada da vistoria de saída e o termo de devolução das chaves (se anexado) saem junto.')}</div></div>
      ${roteiroSaidaHtml(c, null)}
      ${(() => { const s = R.saldoFci(d(), c); return s.depositos.length ? `<div class="alerta info">💰 Crédito do inquilino no FCI: <b>${reais(s.corrigido)}</b>${s.ate ? ` (corrigido até ${compBr(s.ate)})` : ' (sem correção: use "Calcular atualização" na caixa do FCI)'}. Paga só os reparos de danos da vistoria de saída; o que sobrar volta ao inquilino.</div>` : ''; })()}
      ${c.data_saida > C.hojeIso() ? `<div class="alerta info">O cálculo final é feito depois da saída, a partir de ${dataBr(c.data_saida)}.</div></div>` : `<div class="alerta aviso">Falta o cálculo final. ${temVistoria ? '' : `Faça antes a ${link(`#/vistoria/novo?contrato=${c.id}&tipo=Sa%C3%ADda`, 'vistoria de saída', '')} (com a leitura dos relógios). `}${link(`#/novo/encerramentos?contrato=${c.id}`, 'Fazer cálculo final', 'botao pequeno')}</div></div>`}`;
  }
  const lembrete = R.alertaTitularidade(d(), c);
  return `<div class="cartao" id="saida"><h2>Saída em ${dataBr(e.data_saida)}</h2>
    ${roteiroSaidaHtml(c, e)}
    ${lembrete ? `<div class="alerta aviso"><b>Lembrete</b> ${esc(lembrete.texto)} ${opera() && c.imovel_id ? link(`#/novo/titularidades?imovel=${c.imovel_id}&contrato=${c.id}&tipo=volta`, 'Registrar protocolo') : ''}</div>` : ''}
    <div class="grade">
    ${item('Garantia a devolver', reais(e.garantia_valor))}${item('Correção (poupança)', `${pct(e.indice_percentual || 0)} → ${reais(e.garantia_corrigida)}`)}
    ${item('Débitos descontados', reais(e.debitos))}
    ${e.creditos ? item('Créditos do inquilino (ressarcimento do condomínio)', reais(e.creditos)) : ''}
    ${e.fci_credito ? `${item('💰 FCI corrigido (crédito do inquilino)', reais(e.fci_credito))}${item('Reparos de danos pagos com o FCI', reais(e.fci_usado || 0))}${item('FCI a devolver', reais(e.fci_devolver || 0))}` : ''}
    ${item(e.saldo >= 0 ? 'Saldo a devolver ao inquilino' : 'Saldo a cobrar do inquilino', `<span class="maior">${reais(Math.abs(e.saldo))}</span>`)}
    ${item('Vistoria de saída', (() => { const v = K.resultadoVistoriaSaida(d(), c); return `${esc(K.textoVistoriaSaida(d(), c, e))}${v.vistoria ? ` · ${link(`#/imprimir/vistoria?id=${v.vistoria.id}`, `vistoria de ${dataBr(v.vistoria.data)}`)}` : ''}`; })())}</div>
    ${e.fci_danos > (e.fci_usado || 0) ? `<p class="suave">Os reparos passaram do FCI em ${reais(e.fci_danos - e.fci_usado)}: a diferença entrou como débito.</p>` : ''}
    ${(() => { const dev = R.devolucaoPorRecebedor(d(), c, R.garantiaADevolverNaSaida(e)); return dev.length ? `<h3>Devolução da garantia: sai de onde foi depositada</h3><table>${dev.map((x) => `<tr><td>Devolver pela ${x.pessoa ? 'conta de ' : ''}${esc(x.nome)}${x.pessoa ? ` ${etiqueta('outra pessoa', 'info')}` : ''}</td><td class="n">${reais(x.valor)}</td></tr>`).join('')}</table>` : ''; })()}
    ${e.debitos_descricao ? `<p class="pre">${esc(e.debitos_descricao)}</p>` : ''}${e.creditos_descricao ? `<p class="pre">${esc(e.creditos_descricao)}</p>` : ''}${e.creditos && R.devolucaoPorRecebedor(d(), c, R.garantiaADevolverNaSaida(e)).length ? `<p class="suave">Os créditos (${reais(e.creditos)}) são pagos pela empresa, à parte das contas da garantia.</p>` : ''}${e.observacoes ? `<p class="pre">${esc(e.observacoes)}</p>` : ''}
    ${e.saldo !== 0 && e.garantia_devolvida_em ? `<p>${e.saldo > 0 ? 'Comprovante da devolução do saldo' : 'Comprovante do pagamento do saldo'}: ${linkComprovante(c.id, e.comprovante, { tabela: 'encerramentos', id: e.id, campo: 'comprovante', tipo: e.saldo > 0 ? 'devolucao-saldo' : 'pagamento-saldo', data: e.garantia_devolvida_em })}</p>` : ''}
    ${linkRecibo('quitacao', c, 'Termo de entrega do imóvel, acerto final e quitação (assinam a locadora e o inquilino)')}
    <p>Termo de quitação assinado por todos: ${linkComprovante(c.id, e.termo_assinado, { tabela: 'encerramentos', id: e.id, campo: 'termo_assinado', tipo: 'termo-quitacao-assinado', data: e.garantia_devolvida_em || e.data_saida })} <span class="suave">(anexe o termo assinado pelo inquilino e por nós: vai junto no e-mail do encerramento)</span></p>
    ${podeUsuario('admin') ? botao('excluir', 'Desfazer cálculo final', { tabela: 'encerramentos', id: e.id }, 'perigo pequeno', 'Apagar o cálculo final da saída? A data de saída e a leitura dos relógios continuam.') : ''}</div>`;
}

/** FCI (fundo de conservação do imóvel): valor do mês, soma paga e saldo corrigido pelos índices do Banco Central. */
function caixaFci(c) {
  const s = R.saldoFci(d(), c);
  if (!R.temFci(c) && !s.depositos.length) return '';
  const aluguel = R.aluguelAtual(d(), c);
  const bonificado = aluguel - C.descontoPorPercentual(aluguel, R.percentualBonificacao(c));
  return `<div class="cartao" id="fci"><div class="cabecalho"><h2>💰 FCI: fundo de conservação do imóvel</h2>${opera() && s.depositos.length ? botao('calcularFci', 'Calcular atualização', { id: c.id }, 'secundario') : ''}</div>
    <div class="grade">${item('Cobrado por mês', R.temFci(c) ? `${reais(R.fciDoMes(c, bonificado, 0))} <span class="suave">(${pct(c.fci_percentual)} de ${reais(bonificado)})</span>` : 'não cobra mais')}
      ${item('Pago até agora', `${reais(s.total)} <span class="suave">(${s.depositos.length} depósito(s))</span>`)}
      ${item(`Corrigido (${esc(c.fci_indice || 'índice não escolhido')})`, s.ate ? `<span class="maior">${reais(s.corrigido)}</span><br><span class="suave">índices até ${compBr(s.ate)} · calculado em ${dataBr(s.calculado_em)}</span>` : `${reais(s.corrigido)}<br><span class="suave">${s.depositos.length ? 'clique em "Calcular atualização"' : 'sem pagamentos ainda'}</span>`)}</div>
    ${s.depositos.length ? `<details><summary>Pagamentos (${s.depositos.length})</summary><div class="rolagem"><table><tr><th>Origem</th><th>Pago em</th><th class="n">Valor</th><th class="n">Corrigido</th></tr>
      ${s.depositos.map((x) => `<tr><td>${x.previo ? 'Lançado à mão' : `Boleto ${compBr(x.competencia)}`}</td><td>${dataBr(x.data)}</td><td class="n">${reais(x.valor)}</td><td class="n">${reais(x.corrigido)}</td></tr>`).join('')}</table></div></details>` : ''}
    ${opera() ? editorFciPrevios(c) : ''}
    <p class="suave">Entra no boleto todo mês, fora da NF, da multa e dos juros. Cada pagamento é corrigido a partir do mês seguinte (nunca fica abaixo do que foi pago). Na saída, paga só os reparos de danos da vistoria (nunca aluguel ou contas); o que sobrar volta corrigido ao inquilino.</p></div>`;
}

/** Depósitos do FCI de antes do sistema: caixa que abre para lançar, editar e remover (a linha em branco do fim cresce ao preencher). */
function editorFciPrevios(c) {
  const lista = [...(c.fci_previos || []), { data: '', valor: 0 }];
  const linha = (x) => `<tr><td><input type="date" name="fci_data" value="${esc(x.data)}"></td>
    <td><input name="fci_valor" data-dinheiro inputmode="decimal" placeholder="0,00" value="${x.valor ? reais(x.valor, false) : ''}"></td>
    <td><button type="button" class="x-excluir" data-remover-linha title="Remover">×</button></td></tr>`;
  return `<details id="fci-previos"><summary>Depósitos anteriores ao sistema (${(c.fci_previos || []).length}): lançar, editar, remover</summary>
    <p class="suave">Preencha a data e o valor de cada depósito. Ao preencher a última linha, aparece outra em branco. Remover só vale depois de salvar.</p>
    <table><tr><th>Data do depósito</th><th>Valor (R$)</th><th></th></tr><tbody data-linhas-fci>${lista.map(linha).join('')}</tbody></table>
    <p>${botao('salvarFciPrevios', 'Salvar depósitos', { id: c.id }, 'pequeno')}</p></details>`;
}

/** Histórico das leituras dos relógios de água, energia e gás. */
export function caixaLeituras(lista, botaoNovo, comInquilino, contratoId = null) {
  return `<div class="cartao"><div class="cabecalho"><h2>Leitura dos relógios (água, energia, gás)</h2>${botaoNovo}</div>
    <div class="rolagem"><table><tr><th>Data</th><th>Momento</th>${comInquilino ? '<th>Inquilino</th>' : ''}<th>Água</th><th>Energia</th><th>Gás</th><th>Obs.</th><th></th></tr>
    ${lista.map((l) => { const c = l.contrato_id ? buscar('contratos', l.contrato_id) : null; return `<tr><td>${dataBr(l.data)}</td><td>${esc(l.momento)}</td>
      ${comInquilino ? `<td>${c ? `<a href="#/contrato/${c.id}">${esc(c.inquilino_nome)}</a>` : '<span class="suave">imóvel vazio</span>'}</td>` : ''}
      <td>${esc(l.agua || '-')}</td><td>${esc(l.energia || '-')}</td><td>${esc(l.gas || '-')}</td><td>${esc(l.observacoes || '')}</td>
      <td class="n">${!opera() ? '' : l.contrato_id && ['Entrada do inquilino', 'Saída do inquilino'].includes(l.momento) ? '<span class="suave" title="A leitura de entrada e de saída é feita e corrigida na vistoria">na vistoria</span>'
    : `${link(`#/editar/leituras/${l.id}${contratoId ? `?contrato=${contratoId}` : ''}`, 'Editar')} ${botao('excluir', '×', { tabela: 'leituras', id: l.id }, 'x-excluir', 'Excluir esta leitura?')}`}</td></tr>`; }).join('')
    || `<tr><td colspan="${comInquilino ? 8 : 7}" class="suave">Nenhuma leitura registrada.</td></tr>`}</table></div></div>`;
}

/** O que o contrato inclui: IPTU, água, energia, gás, condomínio, internet e contas adicionais. */
/**
 * O que está incluso no contrato, numa linha embaixo dos selos: os itens agrupados por situação, com os símbolos da
 * lista de Imóveis (💧 ⚡ 🔥 📶 🏢; IPTU 🏛️ e seguro 🛡️). Ex.: "Incluso no aluguel: 🏛️ IPTU 🛡️ Seguro · Por conta do inquilino: 💧 Água…".
 */
const SIMBOLOS_CONTAS = { conta_agua: '💧', conta_energia: '⚡', conta_gas: '🔥', conta_internet: '📶', conta_condominio: '🏢' };

function linhaIncluso(c) {
  // IPTU e seguro são atalhos para a caixa deles (IPTU na página do imóvel; seguro aqui, quando a caixa aparece)
  const seguro = c.conta_seguro || (c.cobrar_seguro === false ? R.SITUACOES[1] : R.SITUACOES[0]);
  const temCaixaSeguro = c.imovel_id && (seguro !== R.SITUACOES[2] || R.segurosDoContrato(d(), c.id).length);
  const itens = [['🏛️', 'IPTU', c.conta_iptu || (c.cobrar_iptu ? R.SITUACOES[0] : R.SITUACOES[1]), c.imovel_id ? `#/imovel/${c.imovel_id}?ir=iptu` : ''],
    ['🛡️', 'Seguro', seguro, temCaixaSeguro ? `#/contrato/${c.id}?ir=seguros` : ''],
    ...F.CONTAS.map(([k, t]) => [SIMBOLOS_CONTAS[k], t, c[k]])];
  // FCI: só aparece quando o contrato cobra (com o % do aluguel bonificado); é sempre por conta do inquilino (azul)
  const fci = R.temFci(c) ? `<a href="#/contrato/${c.id}?ir=fci" class="ic inq" title="Fundo de conservação do imóvel: sempre por conta do inquilino (vem no boleto)">💰 FCI ${pct(c.fci_percentual)}</a>` : '';
  const grupos = [['Incluso no aluguel', 'inc'], ['Por conta do inquilino', 'inq'], ['Não tem', 'nao'], [null, 'ni']].map(([sit, cls]) => {
    const l = itens.filter(([, , v]) => (sit ? v === sit : !R.SITUACOES.includes(v)));
    const extra = cls === 'inq' ? fci : '';
    return l.length || extra ? `<span class="suave">${sit || 'Não informado'}:</span>${l.map(([s, t, , href]) => (href ? `<a href="${href}" class="ic ${cls}" title="Abrir a caixa do ${esc(t)}">${s} ${esc(t)}</a>` : `<span class="ic ${cls}">${s} ${esc(t)}</span>`)).join('')}${extra}` : '';
  }).filter(Boolean);
  return `<div class="incluso" title="O que está incluso no contrato">${grupos.join('<span class="sep"></span>')}${c.contas_adicionais ? `<span class="sep"></span><span class="suave">+ ${esc(c.contas_adicionais)}</span>` : ''}</div>`;
}

/** Histórico de solicitações do inquilino (pequenos reparos e pedidos). */
/**
 * Etiqueta do ressarcimento sem boleto deste contrato no mês: depois da saída ou da troca de titular é crédito de quem pagou
 * (decisões do dono de 24/11/2026), no cálculo final ou na devolução da garantia.
 */
function etiquetaSemBoleto(c, x) {
  const sem = R.semBoletoNoMes(d(), c, x.competencia_abatimento);
  if (!sem) return etiqueta('entra quando o boleto for gerado', 'neutra');
  if (sem.motivo === 'entrada') return etiqueta('sem boleto neste mês: não abatido', 'aviso');
  const saida = R.acertoDoCredito(d(), c).tipo === 'saida';
  const onde = saida ? 'no cálculo final' : 'na devolução da garantia';
  const sit = R.situacaoDoCredito(d(), c, x);
  return sit === 'incluido' ? etiqueta(`crédito ${onde}`, 'ok') : sit === 'a_incluir' ? etiqueta(`crédito: entra ${onde}`, 'info')
    : sit === 'fora' ? etiqueta(`crédito fora ${saida ? 'do cálculo final' : 'da devolução da garantia'}: acerte`, 'aviso') : etiqueta('crédito: devolver à parte', 'aviso');
}

/** Taxas do proprietário pagas pelo inquilino no condomínio: o que já foi ressarcido e o botão para lançar. */
function caixaRessarcimentos(c) {
  const lista = R.ressarcimentosDo(d(), c.id);
  if (!R.inquilinoPagaCondominio(c) && !lista.length) return '';
  const aConferir = R.condominioAConferir(c);
  return `<div class="cartao" id="ressarcimentos"><div class="cabecalho"><h2>Condomínio: taxas do proprietário (ressarcimento)</h2>
      ${opera() ? link(`#/novo/ressarcimentos?contrato=${c.id}`, 'Lançar ressarcimento') : ''}</div>
    <p class="suave">O inquilino paga o condomínio. Quando o boleto do condomínio trouxer taxas que são do proprietário (fundo de obras, fundo de reserva, chamadas extras de obra…), lance aqui (pode ser antes do pagamento: sem a data, fica "falta o comprovante" e o desconto só entra no boleto quando a data for posta): o valor é abatido no boleto do aluguel do mês seguinte ao pagamento${R.regra('ressarcimento_na_nf', c) ? ' e também sai do valor da NF' : ' e conta como gasto nos Resultados (a NF sai com o aluguel cheio)'}.</p>
    ${aConferir ? `<div class="alerta info">Condomínio de ${compBr(aConferir)} ainda não conferido. ${opera() ? botao('condominioConferido', `Conferido: sem taxa do proprietário em ${compBr(aConferir)}`, { id: c.id, mes: aConferir }, 'secundario pequeno') : ''}</div>`
    : R.inquilinoPagaCondominio(c) ? `<p class="suave">Conferido até ${c.condominio_conferido_ate ? compBr(c.condominio_conferido_ate) : '-'}.${(() => {
      // o boleto do condomínio do mês corrente chega antes do fim do mês (ex.: o de 11/2026 vence em 05/12 e chega em 24/11):
      // dá para conferir já, sem esperar o alerta do mês seguinte
      const mesHoje = C.competenciaDe(C.hojeIso());
      const atual = R.condominioAConferir(c, C.hojeIso(), { ate: mesHoje });
      return atual && opera() ? ` Se o boleto do condomínio de ${compBr(atual)} já chegou: ${link(`#/novo/ressarcimentos?contrato=${c.id}`, 'lance a taxa do proprietário', '')} ou ${botao('condominioConferido', `Conferido: sem taxa do proprietário em ${compBr(atual)}`, { id: c.id, mes: atual }, 'secundario pequeno')}` : '';
    })()}</p>` : ''}
    ${lista.length ? `<div class="rolagem"><table><tr><th>Condomínio de</th><th>Taxa</th><th class="n">Valor</th><th>Pago pelo inquilino em</th><th>Abatido no boleto (referência e vencimento)</th><th></th></tr>
      ${lista.map((x) => { const cb = R.boletoDoMes(d(), c.id, x.competencia_abatimento); return `<tr><td>${compBr(x.competencia_condominio)}</td><td>${esc(x.descricao)}</td><td class="n">${reais(x.valor)}</td><td>${x.data_pagamento ? dataBr(x.data_pagamento) : etiqueta('falta o comprovante', 'aviso')}</td>
        <td>${compBr(x.competencia_abatimento)} <span class="suave">(vence ${dataBr(cb ? cb.vencimento : R.vencimentoDoContrato(d(), c, x.competencia_abatimento))})</span> ${!R.ressarcimentoConfirmado(x) ? etiqueta(cb && (cb.data_pagamento || R.emAcordo(cb)) ? 'saiu sem o desconto' : 'entra com a data do pagamento', 'aviso') : cb ? (cb.data_pagamento ? etiqueta('abatido', 'ok') : R.emAcordo(cb) ? etiqueta('em acordo: não abatido', 'aviso') : R.quitadoNaSaida(cb) ? etiqueta(R.ressarcimentosEmCredito(d(), c).includes(x) ? 'boleto descontado da garantia: crédito' : 'abatido', R.ressarcimentosEmCredito(d(), c).includes(x) ? 'aviso' : 'ok') : etiqueta('no boleto em aberto', 'info')) : etiquetaSemBoleto(c, x)}</td>
        <td class="n nw">${opera() && !(cb && cb.data_pagamento && R.ressarcimentoConfirmado(x)) ? `${link(`#/editar/ressarcimentos/${x.id}`, 'Editar')} ${botao('excluir', '×', { tabela: 'ressarcimentos', id: x.id }, 'x-excluir', 'Excluir este ressarcimento?')}` : ''}</td></tr>`; }).join('')}</table></div>` : ''}</div>`;
}

function caixaSolicitacoes(c) {
  const lista = R.solicitacoesDo(d(), c.id);
  const cor = { Aberta: 'perigo', 'Em andamento': 'aviso', Concluída: 'ok', 'Não atendida': 'neutra' };
  return `<div class="cartao" id="solicitacoes"><div class="cabecalho"><h2>Histórico de solicitações do inquilino</h2>${opera() ? link(`#/novo/solicitacoes?contrato=${c.id}`, 'Nova solicitação') : ''}</div>
    <p class="suave">Pequenos reparos e pedidos do inquilino: o que pediu, o que foi feito, quem fez e quanto custou.</p>
    <div class="rolagem"><table><tr><th>Data</th><th>O que pediu</th><th>O que foi feito</th><th>Situação</th><th class="n">Custo</th><th></th></tr>
    ${lista.map((x) => `<tr><td class="nw">${dataBr(x.data)}</td><td class="pre">${esc(x.descricao)}</td>
      <td class="pre">${esc(x.providencia || '')}${x.responsavel ? `<br><span class="suave">${esc(x.responsavel)}</span>` : ''}</td>
      <td>${etiqueta(x.situacao || 'Aberta', cor[x.situacao] || 'neutra')}${x.data_conclusao ? `<br><span class="suave">em ${dataBr(x.data_conclusao)}</span>` : ''}</td>
      <td class="n">${x.valor ? `${reais(x.valor)}${x.pago_por ? `<br><span class="suave">${esc(x.pago_por)}</span>` : ''}` : '-'}</td>
      <td class="n nw">${opera() ? `${link(`#/editar/solicitacoes/${x.id}`, 'Editar')} ${botao('excluir', '×', { tabela: 'solicitacoes', id: x.id }, 'x-excluir', 'Excluir esta solicitação?')}` : ''}</td></tr>`).join('')
    || '<tr><td colspan="6" class="suave">Nenhuma solicitação registrada.</td></tr>'}</table></div></div>`;
}

/** Seguro obrigatório: cada inquilino tem a sua apólice (sai com ele; quem entra precisa de outra). */
export function caixaSeguros(c) {
  const i = buscar('imoveis', c.imovel_id);
  const seguros = R.segurosDoContrato(d(), c.id).sort((a, b) => String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)));
  // apólices que passaram ao novo titular na troca: continuam aqui, só para consulta (o histórico do anterior)
  const passados = R.segurosPassadosAoHerdeiro(d(), c.id).sort((a, b) => String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)));
  const tabelaPassados = !passados.length ? '' : `<h3 style="margin:12px 0 4px">Passaram ao novo titular na troca</h3><div class="rolagem"><table><tr><th>Seguradora / apólice</th><th>Vigência</th><th class="n">Valor</th><th>Agora com</th></tr>
      ${passados.map((s) => { const novo = buscar('contratos', s.contrato_id); return `<tr><td>${esc(s.seguradora || '-')}<br><span class="suave">${esc(s.apolice || '')}</span>${s.arquivo_apolice && novo ? `<br><a href="#" data-acao="abrirArquivo" data-escopo="seguro" data-id="${novo.id}" data-nome="${esc(s.arquivo_apolice)}">📎 apólice</a>` : ''}</td><td>${dataBr(s.vigencia_inicio)} a ${dataBr(s.vigencia_fim)}</td><td class="n">${reais(s.valor_total)}</td><td>${novo ? link(`#/contrato/${novo.id}?ir=seguros`, esc(novo.inquilino_nome), '') : '-'}</td></tr>`; }).join('')}</table></div>
    <p class="suave">Histórico: a apólice continuou valendo para a locação e passou ao novo titular (as parcelas seguem nos boletos dele). Para mudar, abra a página dele.</p>`;
  if (!i || (c.conta_seguro === R.SITUACOES[2] && !seguros.length && !passados.length)) return '';
  const seguroDesligado = R.alertasDesligados(d(), C.hojeIso(), { contrato_id: c.id }, []).find((x) => x.tipo === 'Seguro obrigatório');
  const alerta = seguroDesligado ? null : [R.alertaSeguroImovel(d(), i)].find((a) => a && a.contrato_id === c.id);
  const vigente = R.seguroVigente(d(), c.id); // o × da apólice vigente apaga direto; o das anteriores pede para conferir o arquivo
  const agendada = R.herancaAgendada(d(), c);
  return `<div class="cartao" id="seguros"><div class="cabecalho"><h2>Seguro obrigatório</h2>${opera() ? link(`#/novo/seguros?contrato=${c.id}`, 'Cadastrar apólice') : ''}</div>
    ${alerta ? `<div class="alerta ${alerta.nivel}">${esc(alerta.texto)}</div>` : ''}
    ${seguroDesligado ? alertaDesligado(seguroDesligado, false) : ''}
    ${agendada ? `<div class="alerta info">Troca de titular em ${dataBr(agendada)}: a apólice em vigência de ${esc(R.contratoHerdado(d(), c).inquilino_nome)} passa para cá ${R.trocaAguardaAditivo(d(), c) ? 'com o termo aditivo assinado' : 'nesse dia'}.</div>` : ''}
    <div class="rolagem"><table><tr><th>Seguradora / apólice</th><th>Contratado em</th><th>Vigência</th><th class="n">Valor</th><th>Parcelas</th><th></th></tr>
      ${seguros.map((s) => `<tr><td>${esc(s.seguradora || '-')}<br><span class="suave">${esc(s.apolice || '')}</span>${s.telefone_assistencia ? ` <span class="nw">· 📞 Assistência: <b>${esc(s.telefone_assistencia)}</b></span>` : ''}${s.arquivo_apolice ? `<br><span class="nw"><a href="#" data-acao="abrirArquivo" data-escopo="seguro" data-id="${c.id}" data-nome="${esc(s.arquivo_apolice)}">📎 apólice</a>${!opera() ? '' : vigente && vigente.id === s.id ? ` ${botao('excluirArquivoSeguro', '×', { contrato: c.id, seguro: s.id, nome: s.arquivo_apolice }, 'x-excluir', `Apagar o arquivo da apólice "${s.arquivo_apolice}"? O seguro continua e fica o alerta para anexar de novo.`)}`
        : ` ${botao('excluirArquivoSeguro', '×', { contrato: c.id, seguro: s.id, nome: s.arquivo_apolice, conferir: '1' }, 'x-excluir')}`}</span>` : `<br>${etiqueta('sem arquivo da apólice', 'aviso')}`}</td><td>${dataBr(s.data_contratacao)}</td><td>${dataBr(s.vigencia_inicio)} a ${dataBr(s.vigencia_fim)}</td><td class="n">${reais(s.valor_total)}</td><td>${s.num_parcelas}x a partir do boleto que vence em ${compBr(R.mesVencimentoDaCompetencia(c, s.primeira_competencia))} <span class="suave">(ref. ${compBr(s.primeira_competencia)})</span></td>
        <td class="n">${opera() ? `${link(`#/editar/seguros/${s.id}`, 'Editar')} ${botao('excluir', '×', { tabela: 'seguros', id: s.id }, 'x-excluir', 'Excluir esta apólice?')}` : ''}</td></tr>`).join('') || `<tr><td colspan="6" class="suave">${passados.length ? 'Nenhuma apólice com este inquilino agora.' : 'Nenhuma apólice cadastrada.'}</td></tr>`}</table></div>
    ${tabelaPassados}
    <p class="suave">As parcelas entram nos boletos deste inquilino (se o contrato dele inclui o seguro). A apólice é dele: quando ele sai, ela vai junto, e quem entra precisa de uma apólice nova.</p>
    ${caixaArquivos('seguro', c.id, 'Documentos', 'apolices', 'Apólices e outros documentos do seguro (boleto, proposta, comprovante), com a vigência ao lado. A apólice vigente se apaga pelo × ao lado dela, acima.', true)}</div>`;
}

/** Contrato, vistoria e recibo das chaves: gerar cada um e marcar quando foi assinado. */
/** Botões para gerar cada documento de entrada (contrato, vistoria de entrada, recibo das chaves). */
function geradoresDocumentos(c, cls = 'botao secundario pequeno') {
  // a vistoria de entrada do contrato (na troca de titular, a do anterior: só se vê aqui, edita-se lá)
  const entrada = K.vistoriaDeEntrada(d(), c);
  return {
    doc_contrato_em: link(`#/contrato-gerar/${c.id}`, 'Gerar contrato', cls),
    doc_vistoria_em: entrada ? `${link(`#/imprimir/vistoria?id=${entrada.id}`, 'Ver vistoria', cls)} ${opera() && entrada.contrato_id === c.id ? link(`#/vistoria/${entrada.id}`, 'Editar vistoria', cls) : ''}`
      : (opera() ? link(`#/vistoria/novo?contrato=${c.id}&tipo=Entrada`, 'Fazer vistoria de entrada', cls) : ''),
    doc_chaves_em: link(`#/imprimir/chaves?contrato=${c.id}`, 'Gerar termo de entrega das chaves', cls),
  };
}

/** Marca única da situação do boleto: paga em dia, paga com atraso, vencida, em aberto ou carência. */
export function situacaoBoleto(cb, hoje = C.hojeIso()) {
  if (R.aCobrar(cb) && C.vencido(cb.vencimento, hoje)) return etiqueta('Vencida', 'perigo');
  if (R.cobertoPelaReserva(cb)) return situacao(R.QUITADO_RESERVA);
  // descontado da garantia: em qual cálculo e por quanto, ao passar o mouse (pacote 100mil, melhoria 8; o detalhe está na página do boleto)
  const g = R.quitadoNaSaida(cb) ? R.descontoDaGarantia(d(), cb) : null;
  if (g) return `<span title="${esc(`${g.tipo === 'saida' ? 'No cálculo final da saída' : 'Na devolução da garantia (troca de titular)'} de ${dataBr(g.data)}${g.valor !== null ? `, por ${reais(g.valor)}` : ''}`)}">${situacao(cb.situacao)}</span>`;
  return cb.pagou_em_dia ? `<span title="Pagou até o vencimento; o banco compensou depois">${situacao(cb.situacao)}</span>` : situacao(cb.situacao);
}

/**
 * As NFs de um boleto, uma por empresa (decisão do dono, 21/11/2026, comunicacoes-027): o número é o mesmo nas duas, então cada
 * uma leva a sigla da empresa e o valor. Ex.: "Nº 0077 ANK R$ 609,25" e "Nº 0077 JCK R$ 609,25"; com uma empresa, só "Nº 0077".
 */
function nfsDoBoleto(fs) {
  const sigla = (f) => { const e = buscar('emitentes', f.emitente_id); return e ? siglaEmpresa(e) : ''; };
  const um = (f) => link(`#/imprimir/faturas?numero=${f.numero}`, `Nº ${R.numeroFatura(f.numero)}${fs.length > 1 ? ` ${esc(sigla(f))}` : ''}`, '')
    + (fs.length > 1 ? ` <span class="suave">${reais(f.valor)}</span>` : '');
  return fs.map(um).join('<br>');
}

/** Boletos na página do inquilino: os 12 mais recentes numa tabela compacta; os anteriores ficam recolhidos. */
const BOLETOS_INQUILINO = 12;

function caixaBoletosInquilino(c, cobs, hoje) {
  const nfs = R.indiceFaturas(d()); // as NFs de todos os boletos numa passada só (em vez de varrer as NFs a cada linha)
  const linha = (x) => {
    const fs = nfs.nfs('cobranca', x.id);
    const atraso = x.dias_atraso ? `<br><span class="suave">${C.plural(x.dias_atraso, 'dia')} · multa ${reais(x.multa)} + juros ${reais(x.juros)}</span>` : '';
    return `<tr><td class="nw"><a href="#/cobranca/${x.id}">${compBr(x.competencia)}</a>${x.carencia ? ` ${etiqueta('carência', 'aviso')}` : ''}${R.ehComplementoCaucao(x) ? ` ${etiqueta('caução', 'info')}` : ''}${R.ehParcelaAcordo(x) ? ` ${etiqueta(`acordo ${x.acordo_parcela || ''}`.trim(), 'info')}` : ''}</td>
      <td class="nw">${dataBr(x.vencimento)}</td><td class="n">${reais(R.totais(x).a_pagar_pontual)}</td>
      <td>${situacaoBoleto(x, hoje)}${x.data_pagamento ? ` <span class="suave">em ${dataBr(x.data_pagamento)}</span>` : ''}${atraso}${R.aCobrar(x) && opera() ? ` ${botao('lembrete', C.vencido(x.vencimento, hoje) ? 'Cobrar' : 'Lembrete', { id: x.id }, 'secundario mini')}` : ''}</td>
      <td class="n">${x.valor_nf !== null ? reais(x.valor_nf) : '-'}</td><td class="nw">${fs.length ? nfsDoBoleto(fs) : (c.gerar_nf === false ? etiqueta('controle', 'controle') : '-')}</td></tr>`;
  };
  const cab = '<tr><th>Mês de referência</th><th>Vencimento</th><th class="n">Valor pontual</th><th>Situação</th><th class="n">Valor NF</th><th>NF</th></tr>';
  const recentes = cobs.slice(0, BOLETOS_INQUILINO);
  const antigos = cobs.slice(BOLETOS_INQUILINO);
  const anoDecl = new Date().getFullYear() - 1;
  return `<div class="cartao"><div class="cabecalho"><h2>Boletos <span class="suave">· ${cobs.length > BOLETOS_INQUILINO ? `${BOLETOS_INQUILINO} mais recentes de ${cobs.length}` : `${cobs.length}`}</span></h2>
      ${R.geraNf(c) && cobs.some((x) => x.data_pagamento) ? `${link(`#/imprimir/declaracao?contrato=${c.id}&ano=${anoDecl}`, 'Declaração anual de aluguéis (IRPF)', 'botao secundario pequeno')} ${botaoEmail('informe_ir', { contrato: c.id })}` : ''}</div>
    <div class="rolagem"><table class="compacta">${cab}${recentes.map(linha).join('') || '<tr><td colspan="6" class="suave">Nenhum boleto gerado ainda. Gere na tela "Boletos".</td></tr>'}</table></div>
    ${antigos.length ? `<details><summary>Mostrar os ${antigos.length} boleto(s) anteriores</summary><div class="rolagem"><table class="compacta">${cab}${antigos.map(linha).join('')}</table></div></details>` : ''}
    ${R.cadeiaDeContratos(d(), c).antes.reverse().map((x) => { const l = d().cobrancas.filter((y) => y.contrato_id === x.id).sort((a, b) => b.competencia.localeCompare(a.competencia));
    return l.length ? `<details><summary>Boletos do titular anterior: ${esc(x.inquilino_nome)} (${l.length})</summary><div class="rolagem"><table class="compacta">${cab}${l.map(linha).join('')}</table></div></details>` : ''; }).join('')}</div>`;
}

/** Termo de novo valor do aluguel (renovação) ou anexado com "reajuste" no assunto: no atalho sai "Termo de reajuste", não "Aditivo". */
const ehTermoDeReajuste = (a) => a.tipo === K.TIPO_ADITIVO_VALOR || /reajust/i.test(a.assunto || '');

/** Cabeçalho do inquilino: botões para abrir na hora os documentos já anexados (entrada, assinatura faltante e aditivos). */
function atalhosDocumentos(c) {
  const abrir = (escopo, id, nome, texto) => `<a href="#" class="botao secundario pequeno" data-acao="abrirArquivo" data-escopo="${escopo}" data-id="${id}" data-nome="${esc(nome)}" title="${esc(nome)}">📎 ${esc(texto)}</a>`;
  const curto = { doc_contrato_em: 'Contrato', doc_vistoria_em: 'Vistoria de entrada', doc_chaves_em: 'Termo das chaves' };
  const botoes = R.DOCUMENTOS_ENTRADA.map(([k]) => {
    const doc = R.documentoEntrada(d(), c, k);
    if (doc && doc.arquivo) return abrir('assinados', doc.contrato.id, doc.arquivo, curto[k]);
    const p = R.documentoParcial(d(), c, k);
    return p ? abrir('assinados', c.id, p.arquivo, `${curto[k]} (falta assinatura)`) : '';
  }).filter(Boolean);
  for (const a of [...R.aditivosDo(d(), c.id)].reverse()) botoes.push(abrir('aditivos', a.contrato_id, a.arquivo, `${ehTermoDeReajuste(a) ? 'Termo de reajuste' : 'Aditivo'} ${dataBr(a.data)}`));
  return botoes.length ? `<div class="atalhos-docs"><span class="suave">Documentos:</span> ${botoes.join(' ')}</div>` : '';
}

/**
 * Topo da página do inquilino, com a rotina de entrada recolhida: o que falta dos documentos (a mesma fonte do alerta,
 * documentosPendentes), com os botões para gerar. Marcar como assinado é só na caixa "Contrato, Vistoria, Termos e Aditivos".
 */
function faixaDocumentosEntrada(c) {
  if (!R.contratoAtivo(c)) return '';
  const falta = R.documentosPendentes(d(), c).filter((x) => x.situacao === 'falta');
  if (!falta.length) return '';
  const g = geradoresDocumentos(c, 'botao pequeno');
  return `<div class="alerta aviso"><b>Rotina de entrada:</b> falta ${esc(falta.map((x) => x.nome.toLocaleLowerCase('pt-BR')).join(', '))}.
    <div class="acoes" style="margin-top:6px">${falta.map((x) => g[x.campo]).join(' ')} ${link(`#/contrato/${c.id}?ir=documentos`, 'Marcar como assinado', 'botao secundario pequeno')}</div></div>`;
}

const rotinaAberta = (c, hoje) => R.contratoAtivo(c, hoje) && !R.resumoRotinaEntrada(d(), c, hoje).concluida && R.rotinaRecente(c, hoje);

/** Marcar um documento de entrada como assinado: data, arquivo assinado e "Marcar" (com "Falta assinatura", se pedido). */
function formMarcarDocumento(c, k, feito, comParcial = true) {
  return `<form data-form="marcarDocumento" class="acoes" style="justify-content:flex-end"><input type="hidden" name="contrato" value="${c.id}"><input type="hidden" name="campo" value="${k}">
        <input type="date" name="data" value="${C.hojeIso()}" max="${C.hojeIso()}" style="width:auto">${F.atalhosData()}
        <label class="botao secundario pequeno enviar" title="Arquivo assinado (PDF ou foto)"><span data-nome-escolhido>Anexar</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
        <button class="secundario pequeno">Marcar ${feito}</button>
        ${comParcial ? botao('documentoParcial', 'Falta assinatura', { contrato: c.id, campo: k }, 'secundario pequeno') : ''}</form>`;
}

/**
 * Rotina de entrada do inquilino novo, no topo da página: o passo a passo (reserva, contrato, garantia, vistoria, chaves,
 * contas e seguro), cada etapa com a situação, a data em que foi feita e o atalho para fazer (a caixa de baixo, que
 * continua com o histórico). Aberta enquanto falta algo para quem entrou há até 6 meses; depois, recolhida.
 */
function caixaRotinaEntrada(c, hoje = C.hojeIso()) {
  // depois da saída (ou do fim do vínculo), a rotina de entrada sai da página: vale o roteiro da saída
  if (c.data_saida && c.data_saida <= hoje) return '';
  const { etapas, feitas, total, concluida } = R.resumoRotinaEntrada(d(), c, hoje);
  if (!total) return '';
  const aberta = rotinaAberta(c, hoje);
  const anterior = R.contratoHerdado(d(), c);
  const ir = (ancora) => `#/contrato/${c.id}?ir=${ancora}`;
  const mini = 'botao secundario mini';
  const vistoria = K.vistoriaDeEntrada(d(), c);
  const doc = { contrato_assinado: 'assinado', vistoria_assinada: 'assinada', chaves_assinado: 'assinado' };
  const atalhos = {
    reserva: () => (c.reserva_valor > 0 ? link(ir('reserva'), 'Anexar o comprovante', mini) : link(`#/editar/contratos/${c.id}`, 'Informar a reserva', mini)),
    contrato_gerado: () => link(`#/contrato-gerar/${c.id}`, 'Gerar contrato', mini),
    aditivo: () => `${link(`#/aditivo/novo?contrato=${c.id}&tipo=troca`, 'Gerar termo aditivo', mini)} ${link(ir('aditivos'), 'Anexar assinado', mini)}`,
    garantia: () => link(ir('garantia'), R.temCaucao(c) || R.temDeposito(c) ? 'Registrar o depósito' : 'Ver a garantia', mini),
    vistoria_gerada: () => link(`#/vistoria/novo?contrato=${c.id}&tipo=Entrada`, 'Fazer vistoria de entrada', mini),
    chaves_gerado: () => link(`#/imprimir/chaves?contrato=${c.id}`, 'Gerar termo das chaves', mini),
    seguro: () => link(`#/novo/seguros?contrato=${c.id}`, 'Cadastrar apólice', mini),
  };
  const conta = (e) => (e.titularidade ? link(`#/editar/titularidades/${e.titularidade}?contrato=${c.id}`, 'Atualizar protocolo', mini)
    : link(`#/novo/titularidades?imovel=${c.imovel_id}&contrato=${c.id}&concessionaria=${encodeURIComponent(e.concessionaria || '')}`, 'Registrar protocolo', mini));
  const situacaoDe = (e) => {
    const data = e.data ? ` em ${dataBr(e.data)}` : '';
    const texto = e.texto ? ` <span class="suave">${esc(e.texto)}</span>` : '';
    if (e.situacao === 'feita') return `${etiqueta(`✓ feita${data}`, 'ok')}${texto}`;
    if (e.situacao === 'pulada') return `${etiqueta(`${e.texto === 'não se aplica' ? 'não se aplica' : esc(e.texto)}${data}`, 'neutra')}`;
    if (e.situacao === 'andamento') return etiqueta(e.texto, 'aviso');
    return etiqueta('pendente', 'perigo');
  };
  const acoes = (e) => {
    // Arquivo impresso: a pasta se monta na tela da pasta (não se marca à mão)
    if (e.chave === 'contra_vistoria') return acoesContraVistoria(e);
    if (e.chave === 'pasta_fisica') return e.situacao === 'feita' ? link(`#/pasta-fisica/${c.id}`, 'Ver a pasta', mini) : link(`#/pasta-fisica/${c.id}`, 'Montar a pasta', e.situacao === 'pendente' ? 'botao mini' : mini);
    if (!opera()) return '';
    if (['feita', 'pulada'].includes(e.situacao)) return e.manual ? botao('desfazerEtapaEntrada', 'Desfazer', { contrato: c.id, chave: e.chave }, 'link-botao') : '';
    const pular = botao('pularEtapaEntrada', 'Não se aplica', { contrato: c.id, chave: e.chave }, 'link-botao');
    // documento assinado: marca-se num lugar só, a caixa "Contrato, Vistoria, Termos e Aditivos" (data, arquivo e "Marcar")
    if (e.doc) {
      if (anterior) return link(`#/contrato/${anterior.id}?ir=documentos`, `Marcar em ${esc(anterior.inquilino_nome)}`, mini);
      if (e.situacao === 'andamento') return link(ir('documentos'), 'Anexar o arquivo completo', mini);
      const ver = e.chave === 'vistoria_assinada' && vistoria ? `${link(`#/imprimir/vistoria?id=${vistoria.id}`, 'Ver vistoria', mini)} ` : '';
      return `${ver}${link(ir('documentos'), `Marcar ${doc[e.chave]}`, mini)}`;
    }
    const atalho = e.concessionaria !== null ? conta(e) : (atalhos[e.chave] || (() => ''))();
    return `<div class="acoes" style="justify-content:flex-end">${atalho}
      <form data-form="etapaEntrada" class="acoes"><input type="hidden" name="contrato" value="${c.id}"><input type="hidden" name="chave" value="${e.chave}">
        <input type="date" name="data" value="${hoje}" max="${hoje}" style="width:auto" title="Data em que foi feita">${F.atalhosData()}<button class="secundario mini">Marcar feita</button></form>${pular}</div>`;
  };
  // contra-vistoria (2026-11-15): o arquivo que o inquilino mandou (com o "×") ou a data + o arquivo para anexar; "Não houve" fecha
  // a etapa. Passado o prazo, continua pendente até um dos dois. Na troca de titular vale a do anterior: pendente lá, anexa-se ou
  // marca-se "Não houve" daqui mesmo, gravando no contrato anterior (27/11: a rotina do anterior sai da página depois da troca e
  // não havia onde dar baixa).
  function acoesContraVistoria(e) {
    if (c.contra_vistoria) {
      return linkComprovante(c.id, c.contra_vistoria, { tabela: 'contratos', id: c.id, campo: 'contra_vistoria', tipo: 'contra-vistoria', data: c.contra_vistoria_em })
        .replace('📎 comprovante', '📎 contra-vistoria').replace('anexar comprovante', 'anexar a contra-vistoria').replace('Apagar o comprovante', 'Apagar a contra-vistoria');
    }
    if (!opera()) return '';
    if (e.manual) return botao('desfazerEtapaEntrada', 'Desfazer', { contrato: c.id, chave: e.chave }, 'link-botao');
    if (e.marcada_em) return botao('desfazerEtapaEntrada', 'Desfazer', { contrato: e.marcada_em.id, chave: e.chave }, 'link-botao');
    if (anterior && e.situacao !== 'andamento') return '';
    const alvo = anterior || c; // herdado: grava no contrato anterior (onde a contra-vistoria ficou pendente)
    return `<div class="acoes" style="justify-content:flex-end"><form data-form="contraVistoria" class="acoes"><input type="hidden" name="contrato" value="${alvo.id}">
        <input type="date" name="data" value="${hoje}" max="${hoje}" style="width:auto" title="Data em que o inquilino mandou">${F.atalhosData()}
        <label class="botao secundario mini enviar" title="Arquivo que o inquilino mandou (PDF, foto ou o e-mail salvo em PDF)"><span data-nome-escolhido>Escolher arquivo</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
        <button class="secundario mini">Anexar</button></form>
      ${e.situacao === 'pulada' ? '' : botao('pularEtapaEntrada', 'Não houve', { contrato: alvo.id, chave: e.chave }, 'link-botao')}</div>${alvo !== c ? `<p class="suave" style="text-align:right;margin:0">Fica registrado no contrato de ${esc(alvo.inquilino_nome)}.</p>` : ''}`;
  }
  const extra = (e) => `${EMAIL_ENTRADA[e.chave] ? ` ${botaoEmail(EMAIL_ENTRADA[e.chave], { contrato: c.id })}` : ''}`;
  const tabela = `<div class="rolagem"><table class="compacta">${etapas.map((e, n) => `<tr><td class="n nw">${n + 1}º</td><td><b>${esc(e.titulo)}</b>${extra(e)}</td>
    <td>${situacaoDe(e)}</td><td class="n">${acoes(e)}</td></tr>`).join('')}</table></div>`;
  const ajuda = `<p class="suave">Siga a ordem ou pule etapas. O que for registrado nas caixas abaixo (comprovante, documento assinado, protocolo, apólice) marca a etapa sozinho; o resto, marque com a data em que foi feito. As caixas abaixo continuam com o histórico.</p>`;
  const titulo = `Rotina de entrada do inquilino <span class="suave">· ${concluida ? '✓ concluída' : `${feitas} de ${total} feitas`}</span>`;
  // sempre recolhível: aberta ou fechada, fica como estava depois de marcar uma etapa
  return `<details class="cartao" id="rotina"${aberta ? ' open' : ''}><summary><b>${titulo}</b> <span class="suave">· clique para abrir ou fechar</span></summary>${ajuda}${tabela}</details>`;
}

function caixaDocumentos(c) {
  const vistorias = R.vistoriasDo(d(), c.id);
  const gerar = geradoresDocumentos(c);
  const doc = (k) => R.documentoEntrada(d(), c, k);
  const herdado = (k) => doc(k) && doc(k).contrato.id !== c.id;
  const abrir = (k) => (doc(k).arquivo ? `<a href="#" data-acao="abrirArquivo" data-escopo="assinados" data-id="${doc(k).contrato.id}" data-nome="${esc(doc(k).arquivo)}">📎 ${esc(doc(k).arquivo)}</a>` : '<span class="suave">sem arquivo</span>');
  // assinado neste contrato: o "×" apaga só o arquivo (continua assinado) e, sem arquivo, "⚠ anexar" põe o arquivo de volta
  const abrirProprio = (k) => (c[R.campoArquivoDoc(k)] ? `<span class="nw">${abrir(k)}${xAnexo('removerArquivoDocumento', { contrato: c.id, campo: k }, `Apagar o arquivo "${c[R.campoArquivoDoc(k)]}"? O documento continua marcado como assinado; anexe o arquivo certo depois.`)}</span>`
    : opera() ? `<label class="anexar-falta" title="Anexar o arquivo assinado (PDF ou foto)">⚠ anexar arquivo<input type="file" accept="${ACEITA_DOCUMENTOS}" data-acao-arquivo="anexarArquivoDocumento" data-contrato="${c.id}" data-campo="${k}"></label>` : abrir(k));
  // troca de titular: os documentos de entrada vêm do contrato original (não se gera novo, não fica pendente)
  const original = R.contratoHerdado(d(), c);
  const perdido = (k) => R.documentoPerdido(d(), c, k);
  const aguardaPerda = (k) => perdido(k) && c[R.campoPerdidoPendente(k)];
  const perdaAnterior = (k) => R.perdaHerdada(d(), c, k);
  const parcial = (k) => R.documentoParcial(d(), c, k);
  const adm = podeUsuario('admin');
  const analise = (k, tipo) => (adm ? ` ${botao('analisarDocumento', tipo === 'perdido' ? 'Confirmar perda' : 'Conferido', { contrato: c.id, campo: k, tipo, aceitar: 1 }, 'pequeno')}
    ${botao('analisarDocumento', 'Recusar', { contrato: c.id, campo: k, tipo, aceitar: 0 }, 'perigo pequeno', tipo === 'perdido' ? 'Recusar a perda? O documento volta a pendente.' : 'Recusar este anexo com assinatura faltante? O documento volta a pendente e o arquivo é apagado.')}` : '');
  const situacaoDoc = (k, feito) => {
    if (aguardaPerda(k)) return `${etiqueta(`perdido? aguardando o administrador (${c[R.campoPerdidoPendente(k)]}, ${dataBr(perdido(k))})`, 'aviso')}${analise(k, 'perdido')}`;
    if (perdido(k)) return etiqueta(`perdido (registrado em ${dataBr(perdido(k))})`, 'perigo');
    if (parcial(k)) {
      const p = parcial(k);
      return `${etiqueta(`falta assinatura: ${p.falta.join(', ')}`, 'aviso')}<br><span class="suave">anexado em ${dataBr(p.data)} por ${esc(p.por || '-')}:</span>
        <a href="#" data-acao="abrirArquivo" data-escopo="assinados" data-id="${c.id}" data-nome="${esc(p.arquivo)}">📎 ${esc(p.arquivo)}</a>
        ${p.pendente ? `<br>${etiqueta('aguardando análise do administrador', 'info')}${analise(k, 'parcial')}` : ''}`;
    }
    if (doc(k)) return `${etiqueta(`${feito} em ${dataBr(doc(k).data)}`, 'ok')}${herdado(k) ? `<br><span class="suave">herdado de <a href="#/contrato/${doc(k).contrato.id}?ir=documentos">${esc(doc(k).contrato.inquilino_nome)}</a></span>` : ''}`;
    if (perdaAnterior(k)) {
      const { data, contrato: a } = perdaAnterior(k);
      return `${etiqueta(`perdido (registrado em ${dataBr(data)})`, 'perigo')}<br><span class="suave">registrado em <a href="#/contrato/${a.id}?ir=documentos">${esc(a.inquilino_nome)}</a>${a[R.campoPerdidoPendente(k)] ? ', aguardando o administrador' : ''}</span>`;
    }
    if (original) return `${etiqueta(`herdado de ${original.inquilino_nome}`, 'info')}<br><span class="suave">ainda não marcado no contrato anterior: marque lá, em <a href="#/contrato/${original.id}?ir=documentos">${esc(original.inquilino_nome)}</a></span>`;
    return etiqueta('pendente', 'perigo');
  };
  const linhas = R.DOCUMENTOS_ENTRADA.map(([k, nome, feito]) => `<tr${(perdido(k) && !aguardaPerda(k)) || perdaAnterior(k) ? ' class="doc-perdido"' : parcial(k) ? ' class="doc-parcial"' : ''}><td><b>${esc(nome)}</b></td>
    <td>${situacaoDoc(k, feito)}</td>
    <td class="nw">${doc(k) || perdido(k) || parcial(k) || original ? '' : gerar[k]}</td>
    <td class="n nw"><div class="doc-acoes">${herdado(k) ? abrir(k) : c[k] ? `${abrirProprio(k)}
      ${opera() ? botao('desmarcarDocumento', 'Desfazer', { contrato: c.id, campo: k }, 'link-botao', `Voltar "${nome}" para pendente? O arquivo assinado também é apagado.`) : ''}`
    : !opera() || perdido(k) || original ? '' : formMarcarDocumento(c, k, feito, !parcial(k))}
      ${opera() && !doc(k) && !original ? (perdido(k) ? botao('desmarcarPerdido', 'Desfazer "perdido"', { contrato: c.id, campo: k }, 'link-botao')
        : parcial(k) ? botao('desfazerParcial', 'Desfazer "falta assinatura"', { contrato: c.id, campo: k }, 'link-botao', 'Tirar o registro de assinatura faltante? O documento volta a pendente e o arquivo é apagado.')
        : botao('documentoPerdido', 'Documento perdido', { contrato: c.id, campo: k }, 'perigo pequeno', `Registrar "${nome}" como perdido? A linha fica em vermelho, sem alerta geral.${adm ? '' : ' O administrador vai analisar.'}`)) : ''}</div></td></tr>`).join('');
  return `<div class="cartao" id="documentos"><div class="cabecalho"><h2>Contrato, Vistoria, Termos e Aditivos</h2>
      ${opera() && !R.fimDeVinculo(d(), c) ? link(`#/vistoria/novo?contrato=${c.id}&tipo=Saída`, 'Fazer vistoria de saída') : ''}</div>
    <div class="rolagem"><table>${linhas}</table></div>
    ${vistorias.length ? `<h3>Vistorias</h3><table><tr><th>Tipo</th><th>Data</th><th></th></tr>${vistorias.map((v) => `<tr><td>${esc(v.tipo)}</td><td>${dataBr(v.data)}</td>
      <td class="n nw">${link(`#/imprimir/vistoria?id=${v.id}`, 'Ver / imprimir')} ${opera() ? link(`#/vistoria/${v.id}`, 'Editar') : ''}
      ${podeUsuario('admin') ? botao('excluir', '×', { tabela: 'vistorias', id: v.id }, 'x-excluir', `Excluir a vistoria de ${v.tipo.toLocaleLowerCase('pt-BR')} de ${dataBr(v.data)}?`) : ''}</td></tr>`).join('')}</table>` : ''}
    <p id="vistoria">${c.vistoria_link ? `<a class="botao secundario pequeno" href="${esc(c.vistoria_link)}" target="_blank" rel="noopener noreferrer">Abrir a pasta das fotos da vistoria</a> <span class="suave">${esc(c.vistoria_link)}</span>`
    : '<span class="suave">Link das fotos da vistoria: use "Editar" e cole o link da pasta na nuvem (ou informe direto na vistoria).</span>'}</p>
    <p class="suave">Para marcar como assinado, escolha a data, anexe o arquivo assinado (PDF ou foto) e clique em "Marcar". Se ainda falta a assinatura de alguém, anexe o arquivo e clique em "Falta assinatura": fica um alerta até chegar o arquivo completo.</p>
    ${caixaAditivos(c)}
    ${caixaOutrosDocumentos(c)}</div>`;
}

/**
 * Outros documentos da locação gerados por modelo (decisão do dono de 24/11/2026, DOC-07): distrato, avisos, autorização de obra,
 * declaração e aviso ao fiador, com a data, o que foi digitado e a via assinada (a prorrogação e a troca de garantia são termos
 * aditivos: ficam na caixa acima). Mostra o histórico: todos os gerados, do mais recente ao mais antigo.
 */
function caixaOutrosDocumentos(c) {
  const lista = DL.documentosDo(d(), c.id);
  const abrir = (x) => `<a href="#" data-acao="abrirArquivo" data-escopo="aditivos" data-id="${x.contrato_id}" data-nome="${esc(x.arquivo)}">📎 ${esc(x.arquivo)}</a>`;
  // notificação para desocupação (advogado, 24/11/2026): vai por carta com AR; o anexo é o AR, com a data do recebimento
  const prazos = (x) => {
    if (!DL.ehNotificacaoComAr(x)) return '';
    const p = DL.prazosDaNotificacao(x);
    return p.desocupar ? `<div class="suave">Desocupar até ${dataBr(p.desocupar)}${p.recebida ? '' : ' (pela data limite; confira quando o AR voltar)'}; sem a saída, ação de despejo com pedido de liminar até <b>${dataBr(p.acaoAte)}</b>.</div>` : '';
  };
  const assinatura = (x) => {
    const ar = DL.ehNotificacaoComAr(x);
    return x.arquivo ? `${etiqueta(`${ar ? 'recebida (AR) em' : 'assinado em'} ${dataBr(x.assinado_em)}`, 'ok')}<br>${abrir(x)}${xAnexo('tirarArquivoDocumento', { id: x.id })}${prazos(x)}`
      : `${etiqueta(ar ? 'aguardando o AR (carta com aviso de recebimento)' : 'aguardando a via assinada', 'aviso')}${R.seloAguardando(x, C.hojeBrasilia(), { ar }) ? ` ${etiqueta(R.seloAguardando(x, C.hojeBrasilia(), { ar }), R.diasAguardandoAssinatura(x) > 7 ? 'perigo' : 'aviso')}` : ''}${opera() ? `<form data-form="anexarDocumentoLocacao" class="acoes" style="margin-top:4px"><input type="hidden" name="id" value="${x.id}">
      <input type="date" name="data" value="${C.hojeIso()}" style="width:auto" title="${ar ? 'Data do recebimento (a do AR)' : 'Data da assinatura'}">${F.atalhosData()}
      <label class="botao secundario pequeno enviar" title="${ar ? 'AR devolvido pelos Correios (PDF ou foto)' : 'Via assinada (PDF ou foto)'}"><span data-nome-escolhido>Anexar</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
      <button class="pequeno">${ar ? 'Anexar o AR' : 'Anexar assinado'}</button></form>` : ''}${prazos(x)}`;
  };
  return `<div class="cabecalho"><h3 id="outros-documentos">Outros documentos da locação</h3>${opera() ? link(`#/documento-gerar?contrato=${c.id}`, 'Gerar documento', 'botao secundario') : ''}</div>
    ${lista.length ? `<div class="rolagem"><table><tr><th>Data</th><th>Documento</th><th>Via assinada</th><th></th></tr>${lista.map((x) => `<tr><td class="nw">${dataBr(x.data)}</td>
      <td><b>${esc(x.nome)}</b><br><span class="suave">${esc(x.assunto || '')}</span></td><td>${assinatura(x)}</td>
      <td class="n nw">${link(`#/imprimir/documento?id=${x.id}`, 'Ver / PDF')} ${opera() ? botao('excluir', '×', { tabela: 'documentos_locacao', id: x.id }, 'x-excluir', `Excluir o registro do documento de ${dataBr(x.data)}${x.arquivo ? ' e a via assinada' : ''}?`) : ''}</td></tr>`).join('')}</table></div>`
    : '<p class="suave">Nenhum documento gerado. Distrato, aviso de desocupação, autorização de obra, declaração de pagamentos e aviso ao fiador ficam registrados aqui quando gerados em "Gerar documento".</p>'}`;
}

/** Termos aditivos: depois do contrato (mudança de vencimento, garantia, valor etc.), cada um com o arquivo assinado. */
function caixaAditivos(c) {
  const lista = R.aditivosValidos(d(), c.id);
  const adm = podeUsuario('admin');
  // perdido: assinado, mas o papel se perdeu (vale como assinado, sem arquivo); quem não é administrador aguarda a análise
  const perdido = (a) => (a.perdido_pendente ? etiqueta(`perdido? aguardando o administrador (${a.perdido_pendente}, ${dataBr(a.perdido_em)})`, 'aviso')
    : etiqueta(`perdido (registrado em ${dataBr(a.perdido_em)})`, 'perigo'));
  const abrir = (a) => (R.aditivoPerdido(a) ? perdido(a) : `<a href="#" data-acao="abrirArquivo" data-escopo="aditivos" data-id="${a.contrato_id}" data-nome="${esc(a.arquivo)}">📎 ${esc(a.arquivo)}</a>`);
  const acoesPerdido = (a) => `${adm && a.perdido_pendente ? `${botao('analisarAditivoPerdido', 'Confirmar perda', { id: a.id, aceitar: 1 }, 'pequeno')}
    ${botao('analisarAditivoPerdido', 'Recusar', { id: a.id, aceitar: 0 }, 'perigo pequeno', 'Recusar a perda? O termo aditivo volta a "aguardando assinatura".')} ` : ''}${opera() ? botao('desmarcarAditivoPerdido', 'Desfazer "perdido"', { id: a.id }, 'link-botao', 'Tirar o registro de perdido? O termo aditivo volta a "aguardando assinatura" (o dia do vencimento já mudado não volta sozinho).') : ''}`;
  const anteriores = R.cadeiaDeContratos(d(), c).antes.reverse().map((x) => [x, R.aditivosValidos(d(), x.id)]).filter(([, l]) => l.length);
  const ant = R.contratoHerdado(d(), c);
  const aguardando = R.aditivosAguardando(d(), c.id);
  // troca de titular: só o termo da troca assinado faz o contrato passar (outro termo assinado não conta)
  const faltaTroca = ant && !R.aditivoDaTroca(d(), c);
  const ver = (a) => (a.texto ? link(`#/imprimir/aditivo?id=${a.id}`, 'Ver / PDF') : '');
  return `<div class="cabecalho"><h3 id="aditivos">Termos aditivos</h3>${opera() ? `${link(`#/aditivo/novo?contrato=${c.id}`, 'Gerar termo aditivo')} ${link(`#/documento-gerar?contrato=${c.id}`, 'Outros documentos', 'botao secundario')}` : ''}</div>
    ${faltaTroca ?`<div class="alerta perigo">Obrigatório: termo aditivo da troca de titular (${esc(ant.inquilino_nome)} → ${esc(c.inquilino_nome)}). ${aguardando.some((a) => a.tipo === K.TIPO_ADITIVO_TROCA) ? 'Colha as assinaturas e anexe o arquivo assinado.' : `Gere o termo em ${opera() ? link(`#/aditivo/novo?contrato=${c.id}&tipo=troca`, '"Gerar termo aditivo"', '') : '"Gerar termo aditivo"'} ou registre o arquivo já assinado.`}</div>` : ''}
    ${aguardando.length ? `<div class="alerta aviso"><b>Aguardando assinatura:</b> imprima ou baixe o PDF, colha as assinaturas e anexe o arquivo assinado.
      <div class="rolagem"><table>${aguardando.map((a) => `<tr><td class="nw">${dataBr(a.data)}</td><td>${esc(a.assunto)}${R.seloAguardando(a) ? ` ${etiqueta(R.seloAguardando(a), R.diasAguardandoAssinatura(a) > 7 ? 'perigo' : 'aviso')}` : ''}</td>
      <td class="n nw">${a.tipo === K.TIPO_ADITIVO_VALOR ? `${botaoEmail('novo_valor', { contrato: c.id, aditivo: a.id }, '✉ E-mail: termo para assinar')} ` : ''}${ver(a)} ${opera() ? `${a.texto && a.tipo !== K.TIPO_ADITIVO_VALOR ? link(a.documento ? `#/documento-gerar?modelo=${a.modelo_doc}&contrato=${c.id}` : `#/aditivo/${a.id}`, 'Editar') : ''} ${botao('excluir', '×', { tabela: 'aditivos', id: a.id }, 'x-excluir', `Excluir o termo aditivo de ${dataBr(a.data)} (ainda não assinado)?`)}
        ${a.tipo === 'Troca de titular' || DL.ehProrrogacao(a) ? '' : botao('aditivoPerdido', 'Perdido', { id: a.id }, 'perigo pequeno', `Registrar o termo aditivo de ${dataBr(a.data)} como perdido (foi assinado, mas o papel se perdeu)? Passa a valer como assinado, sem o arquivo${a.dia_novo ? `: o vencimento muda para o dia ${a.dia_novo} a partir de ${dataBr(a.primeiro_vencimento)}` : ''}.${adm ? '' : ` O administrador vai analisar${a.dia_novo ? ' (a troca do dia só vale depois da confirmação)' : ''}.`}`)}` : ''}
      ${opera() ? `<form data-form="assinarAditivo" class="acoes" style="justify-content:flex-end;margin-top:4px"><input type="hidden" name="id" value="${a.id}">
        <input type="date" name="data" value="${C.hojeIso()}" style="width:auto" title="Data da assinatura">${F.atalhosData()}
        <label class="botao secundario pequeno enviar" title="Termo aditivo assinado (PDF ou foto)"><span data-nome-escolhido>Anexar</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
        <button class="pequeno">Marcar assinado</button></form>` : ''}</td></tr>`).join('')}</table></div></div>` : ''}
    ${lista.length ? `<div class="rolagem"><table><tr><th>Data</th><th>Assunto</th><th>Arquivo</th><th></th></tr>${lista.map((a) => `<tr><td class="nw">${dataBr(a.data)}</td><td>${esc(a.assunto)}${a.ciencia_por ? `<br><span class="suave mini">ciência da herança: ${esc(a.ciencia_por)} em ${C.dataBrDe(a.ciencia_em)}</span>` : ""}</td><td class="nw">${R.aditivoPerdido(a) ? `${abrir(a)} ${acoesPerdido(a)}` : `${abrir(a)}${xAnexo('excluirAditivoAssinado', { id: a.id, so: 'arquivo' })}`}</td>
      <td class="n nw">${a.arquivo ? `${botaoEmail('aditivo_assinado', { contrato: c.id, aditivo: a.id })} ` : ''}${ver(a)} ${opera() ? (a.arquivo ? botao('excluirAditivoAssinado', '×', { id: a.id, so: 'termo' }, 'x-excluir') : botao('excluir', '×', { tabela: 'aditivos', id: a.id }, 'x-excluir', `Excluir o termo aditivo de ${dataBr(a.data)}?${oQueContinuaDoAditivo(a, c)}`)) : ''}</td></tr>`).join('')}</table></div>`
    : '<p class="suave">Nenhum termo aditivo registrado.</p>'}
    ${anteriores.map(([x, l]) => `<details open><summary>Histórico: aditivos do contrato anterior de <a href="#/contrato/${x.id}?ir=aditivos">${esc(x.inquilino_nome)}</a> (${l.length})</summary>
      <div class="rolagem"><table>${l.map((a) => `<tr><td class="nw">${dataBr(a.data)}</td><td>${esc(a.assunto)}</td><td>${abrir(a)}</td></tr>`).join('')}</table></div></details>`).join('')}
    ${opera() ? `<form data-form="aditivo" class="acoes"><input type="hidden" name="contrato" value="${c.id}">
      <input type="date" name="data" value="${C.hojeIso()}" style="width:auto">${F.atalhosData()}
      <input name="assunto" placeholder="Assunto (ex.: troca do dia do vencimento para 15)" style="flex:1;min-width:240px">
      <label class="botao secundario pequeno enviar" title="Termo aditivo assinado (PDF ou foto)"><span data-nome-escolhido>Anexar</span><input type="file" name="arquivo" accept="${ACEITA_DOCUMENTOS}" data-arquivo-doc></label>
      ${faltaTroca ? `<input type="hidden" name="pergunta_troca" value="1"><label class="check" style="margin:0"><input type="checkbox" name="troca" value="1" checked> É o termo da troca de titular (${esc(ant.inquilino_nome)} → ${esc(c.inquilino_nome)})</label>` : ''}
      <button class="secundario pequeno">Registrar aditivo</button>
      ${botao('registrarAditivoPerdido', 'Registrar como perdido', { contrato: c.id }, 'perigo pequeno')}</form>
      <p class="suave">Termo assinado cujo papel se perdeu: "Perdido" (nos que aguardam assinatura) ou "Registrar como perdido" (termo antigo, sem o arquivo) vale como assinado. O termo da troca de titular não pode ser dado como perdido.</p>` : ''}`;
}

/**
 * "Alertas deste inquilino": os tipos de alerta desligados para ele (com "Religar") e, para quem opera, a escolha de mais um
 * tipo para desligar (ex.: não cobrar mais o seguro obrigatório dele). Recolhida quando não há nenhum desligado.
 */
function caixaAlertasDesligados(c, hoje, alertasDoContrato) {
  const lista = R.alertasDesligados(d(), hoje, { contrato_id: c.id }, alertasDoContrato);
  const podeDesligar = opera() && R.contratoAtivo(c, hoje);
  if (!lista.length && !podeDesligar) return '';
  const tipos = R.TIPOS_ALERTA.filter((t) => !R.TIPOS_ALERTA_DO_IMOVEL.includes(t) && !lista.some((x) => x.tipo === t));
  return `<details class="alertas-do-inquilino" id="alertas-desligados"${lista.length ? ' open' : ''}><summary class="suave">Alertas deste inquilino: ${lista.length ? `${lista.length} desligado(s)` : 'desligar algum'}</summary>
    ${lista.map((x) => alertaDesligado(x, false)).join('')}
    ${podeDesligar ? `<form data-form="desligarAlerta" data-contrato="${c.id}" class="acoes"><label class="suave" for="tipo-alerta-desligar">Não avisar mais sobre</label>
      <select name="tipo" id="tipo-alerta-desligar" style="width:auto">${tipos.map((t) => `<option>${esc(t)}</option>`).join('')}</select><button class="secundario pequeno">Desligar para este inquilino</button></form>
      <p class="suave">O alerta escolhido deixa de aparecer para este inquilino (no Painel, nas Pendências e aqui) até alguém clicar em "Religar". Os outros inquilinos continuam com o alerta.</p>` : ''}</details>`;
}

export function telaContrato(c) {
  const i = buscar('imoveis', c.imovel_id);
  const hoje = C.hojeIso();
  const aluguel = R.aluguelAtual(d(), c);
  const pctBonif = R.percentualBonificacao(c);
  const desconto = C.descontoPorPercentual(aluguel, pctBonif);
  // documentos de entrada e contas a transferir aparecem na rotina de entrada (recolhida: também na faixa dos documentos)
  // alertas adiados no Painel ("adiar 7 dias" / "já estou cuidando") ficam de fora aqui também
  // os desligados para este inquilino também (lista e "Religar" na caixa "Alertas deste inquilino", logo abaixo dos alertas)
  const alertasDoContrato = R.alertasDoInquilino(d(), c, hoje).map((a) => ({ ...a, contrato_id: c.id }));
  const alertas = alertasDoContrato.filter((a) => !['A verificar', 'Rotina de entrada'].includes(a.tipo) && !R.adiamentoDe(d(), R.chaveAlerta(a), hoje) && !R.desligamentoDe(d(), a));
  const rotina = caixaRotinaEntrada(c, hoje);
  const agendada = R.herancaAgendada(d(), c, hoje);
  const anteriorAgendado = agendada && R.contratoHerdado(d(), c);
  const cobs = d().cobrancas.filter((x) => x.contrato_id === c.id).sort((a, b) => b.competencia.localeCompare(a.competencia));
  const renovs = d().renovacoes.filter((r) => r.contrato_id === c.id).sort((a, b) => b.data.localeCompare(a.data));
  // novo valor: o aceite é o termo aditivo assinado (gerado ao registrar; anexado em "Termos aditivos")
  const aceiteDaRenovacao = (r) => {
    const t = R.aditivoDaRenovacao(d(), r.id);
    if (!t) return '';
    return t.arquivo || t.perdido_em ? `<br>${etiqueta('aceite assinado', 'ok')}` : `<br>${etiqueta('aguardando o aceite assinado', 'aviso')} <a href="#/contrato/${c.id}?ir=aditivos">termo para assinar</a>`;
  };
  const cadeia = R.cadeiaDeContratos(d(), c);
  const tel = (c.inquilino_telefone || '').replace(/\D/g, '');
  const lig = (x) => `<a href="#/contrato/${x.id}">${esc(x.inquilino_nome)}</a> (${dataBr(x.data_entrada)} a ${dataBr(x.data_saida)})`;
  const historicoIds = new Set([c.id, ...cadeia.antes.map((x) => x.id), ...cadeia.depois.map((x) => x.id)]);
  // outros imóveis da pessoa: sem os contratos da mesma cadeia de troca de titular e sem repetir o imóvel
  const daCadeia = new Set([...cadeia.antes, ...(cadeia.depois || [])].map((x) => x.id));
  const outros = R.outrosContratosDaPessoa(d(), c, hoje).filter((x, k, l) => !daCadeia.has(x.id) && x.imovel_id !== c.imovel_id && l.findIndex((y) => y.imovel_id === x.imovel_id) === k);
  const car = R.periodoCarencia(c);
  const pj = c.inquilino_tipo === 'Pessoa jurídica (empresa)';
  // telefone que liga ao tocar (no celular; no computador abre o programa de ligação, se houver)
  const pessoa = (pre) => [c[`${pre}_cpf`] && esc(`CPF/CNPJ ${c[`${pre}_cpf`]}`), c[`${pre}_rg`] && esc(`RG ${c[`${pre}_rg`]}`), c[`${pre}_telefone`] && CEL.linkTelefone(c[`${pre}_telefone`], c[`${pre}_nome`]), c[`${pre}_email`] && esc(c[`${pre}_email`])].filter(Boolean).join(' · ');
  // inquilino novo (até 2 meses da entrada): troca de titularidade e leitura dos relógios ficam acima dos boletos;
  // depois, vão para o fim da página, antes da saída. Ex.: entrada em 05/10/2026 → acima até 04/12/2026.
  const novo = !!c.data_entrada && hoje < C.somarMesesData(c.data_entrada, 2);
  // as duas caixas mudam de lugar juntas; a posição de "inquilino novo" e a de depois são arrumadas à parte (ícone ☰)
  const contas = `<div data-caixa="Titularidade e leituras · ${novo ? 'inquilino novo' : 'depois de 2 meses'}"><div class="cartao"><div class="cabecalho"><h2>Trocas de titularidade deste inquilino</h2>${opera() && i ? link(`#/novo/titularidades?imovel=${i.id}&contrato=${c.id}`, 'Registrar protocolo') : ''}</div>
      ${((tt) => tt.length ? `<div class="rolagem"><table><tr><th>Data</th><th>Concessionária</th><th>Tipo</th><th>Protocolo</th><th>Situação</th></tr>
      ${tt.map((t) => `<tr><td>${dataBr(t.data)}</td><td>${esc(t.concessionaria)}</td><td>${esc(t.tipo || '-')}</td><td><b>${esc(t.protocolo || '-')}</b></td><td>${esc(t.situacao || '-')}</td></tr>`).join('')}</table></div>`
    : '<p class="suave">Nenhum protocolo registrado.</p>')(d().titularidades.filter((t) => t.contrato_id === c.id))}</div>
    ${caixaLeituras(R.leiturasDo(d(), c.id), opera() && i ? link(`#/novo/leituras?imovel=${i.id}&contrato=${c.id}`, 'Registrar leitura') : '', false, c.id)}</div>`;
  return `<p class="suave">${i ? `<a href="#/imovel/${i.id}">← ${esc(i.nome)}</a> · ` : ''}<a href="#/inquilinos">Todos os inquilinos</a></p>
    <div class="cabecalho"><h1>${esc(c.inquilino_nome)}${c.inquilino_apelido ? ` <span class="suave">(${esc(c.inquilino_apelido)})</span>` : ''}</h1><div class="acoes">
      ${opera() ? botao('editarContrato', 'Editar contrato', { id: c.id }, 'botao') : ''}
      ${opera() && c.imovel_id && !cobs.some((cb) => cb.data_pagamento) ? botao('corrigirImovel', 'Corrigir imóvel', { id: c.id }, 'secundario') : ''}
      ${opera() ? link(`#/novo/contratos?pessoa=${c.id}`, 'Novo contrato desta pessoa em outro imóvel', 'botao secundario') : ''}
      ${botaoDesistenciaContrato(c)}
      ${podeUsuario('admin') ? botao('excluir', 'Excluir', { tabela: 'contratos', id: c.id }, 'perigo') : ''}</div></div>
    ${i ? `<div class="endereco">📍 ${esc(i.nome)} · ${CEL.linkMapa(endereco(i), endereco(i, ', '))}</div>` : `<div class="alerta aviso">Sem imóvel vinculado. Use "Editar contrato" para escolher o imóvel.${R.dataApagarSemImovel(c) ? ` Se não for vinculado, este contrato será apagado em <b>${dataBr(R.dataApagarSemImovel(c))}</b>.` : ''}</div>`}
    ${c.ativo === false ? `<div class="alerta info">Inquilino inativo: não gera boleto.</div>` : ''}
    ${alertaArquivosFaltando(c.id)}
    ${alertaTrocaDeContato(c)}
    ${i && R.geraNf(c) && R.contratoAtivo(c, hoje) && !R.participacoesDo(d(), i.id).length ? `<div class="alerta aviso"><b>Imóvel sem empresa que emite a NF.</b> Os boletos saem normalmente, mas não dá para numerar a NF dos pagamentos até definir a empresa (e o percentual) ${link(`#/imovel/${i.id}?ir=empresas`, 'na página do imóvel')}.</div>` : ''}
    ${R.geraNf(c) ? '' : `<div class="alerta controle"><b>Boleto de controle.</b> Este inquilino ${AVISO_CONTROLE} ${opera() ? botao('alternarNf', 'Passar a emitir NF', { id: c.id }, 'secundario pequeno', 'Este inquilino passa a emitir NF e a contar nos resultados?') : ''}</div>`}
    ${selosContrato(c)}
    ${linhaIncluso(c)}
    ${atalhosDocumentos(c)}
    ${anteriorAgendado && R.trocaAguardaAditivo(d(), c) ? `<div class="alerta info"><b>Troca de titular em ${dataBr(agendada)}, aguardando o termo aditivo assinado.</b> Até assinar, os boletos, as correções do aluguel, a garantia, o seguro e a reserva continuam com <a href="#/contrato/${anteriorAgendado.id}">${esc(anteriorAgendado.inquilino_nome)}</a>, mesmo depois dessa data.</div>` : anteriorAgendado ? `<div class="alerta info"><b>Troca de titular em ${dataBr(agendada)}.</b> Até ${dataBr(C.somarDias(agendada, -1))}, os boletos, a garantia, o seguro e a reserva continuam com <a href="#/contrato/${anteriorAgendado.id}">${esc(anteriorAgendado.inquilino_nome)}</a>. A partir de ${dataBr(agendada)}, os boletos saem no nome de ${esc(c.inquilino_nome)} e o resto passa para cá (ao abrir o Painel nesse dia).</div>` : ''}
    ${rotinaAberta(c, hoje) ? '' : faixaDocumentosEntrada(c)}
    ${rotina}
    ${caixaPastaFisica(c)}
    ${caixaVerificar(c.verificar)}
    ${outros.length ? `<div class="alerta info">Este inquilino também aluga: ${outros.map((x) => `<a href="#/contrato/${x.id}">${esc((buscar('imoveis', x.imovel_id) || {}).nome || 'sem imóvel')}</a>`).join(', ')}.</div>` : ''}
    ${cadeia.antes.length || cadeia.depois.length ? `<div class="alerta info">${cadeia.antes.length ? `Continua o contrato de ${cadeia.antes.map(lig).join(' → ')}. ` : ''}${cadeia.depois.length ? `Continuado por ${cadeia.depois.map(lig).join(' → ')}.` : ''}</div>` : ''}
    ${alertas.map((a) => `<div class="${classeAlerta(a)}"><b>${esc(a.tipo)}</b> ${esc(a.texto)}</div>`).join('')}
    ${caixaAlertasDesligados(c, hoje, alertasDoContrato)}
    <div class="cartao"><h2>Identificação e contato</h2><div class="grade">
      ${item(pj ? 'Nome da empresa' : 'Nome', `<b>${esc(c.inquilino_nome || '-')}</b>`)}
      ${item('Telefone', `${CEL.linkTelefone(c.inquilino_telefone, c.inquilino_nome)}${c.inquilino_whatsapp && tel ? ` ${linkWhatsapp(tel.length <= 11 ? `55${tel}` : tel, { rotulo: 'WhatsApp', classe: 'etiqueta ok' })}` : ''}`)}
      ${item('E-mail', c.inquilino_email ? `<a href="mailto:${esc(c.inquilino_email)}">${esc(c.inquilino_email)}</a>` : '-')}
      ${item('CPF / CNPJ', esc(c.inquilino_cpf || '-'))}${item('RG', esc(c.inquilino_rg || '-'))}
      ${c.responsavel_nome ? item('Outro contato', [esc(c.responsavel_nome), c.responsavel_telefone && CEL.linkTelefone(c.responsavel_telefone, c.responsavel_nome), c.responsavel_email && esc(c.responsavel_email)].filter(Boolean).join(' · ')) : ''}</div>
      ${pj ? `<h3>Representante da empresa</h3>${c.representante_nome ? `<p><b>${esc(c.representante_nome)}</b>${c.representante_cargo ? ` (${esc(c.representante_cargo)})` : ''} · ${pessoa('representante')}</p>` : '<div class="alerta aviso">Empresa sem representante cadastrado. Use "Editar contrato".</div>'}` : ''}
      ${c.solidario_nome ? `<h3>Inquilino solidário</h3><p><b>${esc(c.solidario_nome)}</b> · ${pessoa('solidario')}</p><p class="suave">O boleto sai no nome do inquilino principal.</p>` : ''}</div>
    <div class="cartao"><h2>Contrato e valores</h2><div class="grade">
      ${item(R.fimDeVinculo(d(), c) ? 'Entrada / fim do vínculo' : 'Entrada / saída', c.data_saida ? `${dataBr(c.data_entrada)} a ${dataBr(c.data_saida)}` : `desde ${dataBr(c.data_entrada)}`)}
      ${item('Contrato', `${dataBr(c.data_entrada || c.vigencia_inicio)} a ${c.prazo_tipo === 'Indeterminado' ? 'prazo indeterminado' : `${dataBr(c.vigencia_fim)}${R.prazoDoContrato(d(), c) ? ` (${R.prazoDoContrato(d(), c)} meses)` : ''}`}`)}
      ${item('Aluguel inicial (histórico)', reais(c.aluguel_inicial))}${item('Aluguel atual (cheio)', `<span class="maior">${reais(aluguel)}</span>`)}
      ${item('Bonificação de pontualidade', c.bonificacao === false ? 'não tem' : `${pct(pctBonif)} = ${reais(desconto)}`)}${item('Aluguel com bonificação', reais(aluguel - desconto))}
      ${item('Vencimento', `dia ${c.dia_vencimento} ${c.cobranca_mes_seguinte !== false ? 'do mês seguinte' : 'do próprio mês'}`)}${item('Taxa do boleto', c.nao_cobrar_tarifa ? 'não cobra' : `${reais(R.tarifaDoContrato(c))}${R.usaTarifaPadrao(c) ? ' <span class="suave">(padrão de Regras do sistema)</span>' : ''}`)}
      ${item('Multa por atraso', `${pct(C.multaDoContrato(c))}${c.multa_percentual == null ? ' (em branco: vale o padrão)' : ''}`)}${item('Juros por atraso', `${pct(C.jurosDoContrato(c))} ao mês${c.juros_mensal_percentual == null ? ' (em branco: vale o padrão)' : ''}`)}
      ${item('NF', c.gerar_nf === false ? 'não emite (só controle do pagamento)' : 'emite')}
      ${car ? item('Carência', `${R.referenciaEVencimento(d(), c, car[0])}${car[0] !== car[1] ? `<br>até a ${R.referenciaEVencimento(d(), c, car[1]).replace(/^R/, 'r')}` : ''}<br>cobra: ${['iptu', 'seguro', 'taxa'].filter((k) => c[`carencia_cobrar_${k}`]).map((k) => ({ iptu: 'IPTU', seguro: 'seguro', taxa: 'tarifa' })[k]).join(', ') || 'nada'}`) : ''}</div>
      ${c.reserva_valor > 0 ? `<div class="cabecalho"><h3 id="reserva">Reserva dada na visita</h3>${opera() ? link(`#/editar/contratos/${c.id}`, 'Editar', 'botao secundario mini') : ''}</div><div class="grade">${item('Valor / data', `${reais(c.reserva_valor)} em ${dataBr(c.reserva_data)}<br>${linkComprovante(c.id, c.comprovante_reserva, { tabela: 'contratos', id: c.id, campo: 'comprovante_reserva', tipo: 'reserva', data: c.reserva_data })} ${linkRecibo('reserva', c, 'recibo', true)}`)}${item('Usar no aluguel de', `${R.referenciaEVencimento(d(), c, R.competenciaReserva(c))}${!c.reserva_competencia ? ' (primeiro aluguel)' : c.reserva_competencia !== R.competenciaReserva(c) ? ` (o mês marcado, ${compBr(c.reserva_competencia)}, é de carência)` : ''}`)}${item('Saldo ainda não usado', reais(R.saldoReserva(d(), c)))}</div>
        ${caixaReservaAbatida(c)}` : ''}
      ${c.observacoes ? `<h3>Observações</h3><p class="pre">${esc(c.observacoes)}</p>` : ''}</div>
    ${caixaRessarcimentos(c)}
    ${caixaSolicitacoes(c)}
    ${caixaNotificacoes(c)}
    ${caixaProvasContrato(c)}
    ${caixaGarantia(c)}
    ${caixaSeguros(c)}
    ${caixaFci(c)}
    ${novo ? contas : ''}
    ${caixaBoletosInquilino(c, cobs, hoje)}
    <div class="cartao"><div class="cabecalho"><h2>Correção anual do aluguel (${esc(c.indice_correcao || 'índice não informado')})</h2>${link(`#/reajustes?contrato=${c.id}`, 'Ir para Reajustes')}</div>
      <p class="suave">Aqui fica só o histórico. Os reajustes do aluguel e da caução, de qualquer ano, são aplicados e desfeitos na tela Reajustes.</p>
      ${(() => { const abertos = R.reajustesAbertos(d(), C.hojeIso(), { contratoId: c.id });
    if (!abertos.length) { const p = R.mesDeAniversario(c); return p ? `<p class="suave">Reajuste no 13º mês (${R.regra('reajuste_inicio', c) === 'mes_seguinte' ? 'entrada depois do dia 1º: o 1º mês é o seguinte' : 'o mês de entrada conta como o 1º'}): aluguel de ${compBr(R.competenciaDoReajuste(c, Math.max(1, Math.floor(C.mesesEntre(p, C.competenciaDe(C.hojeIso())) / 12) + 1)))}.</p>` : ''; }
    return `<div class="alerta aviso"><b>Reajuste do aluguel em aberto:</b> ${abertos.map((r) => `${compBr(r.competencia)} (${r.anos} ano(s)${r.corrigido ? ', falta a carta' : ''})`).join(', ')} ${link(`#/reajustes?contrato=${c.id}`, 'Ir para Reajustes', 'botao pequeno')}</div>`; })()}
      ${(() => { const m = R.correcoesRecalculadas(d(), c, c.aluguel_inicial); return m.length ? `<div class="alerta aviso"><b>As correções abaixo não batem com o aluguel inicial de ${reais(c.aluguel_inicial)}</b> (ex.: o inicial foi corrigido depois).
        Refeitas em cadeia: ${m.map((x) => `${dataBr(x.x.data_vigencia)} ${reais(x.x.valor_novo)} → <b>${reais(x.valor_novo)}</b>`).join('; ')}. O novo valor negociado fica como combinado.
        ${opera() ? `<div class="acoes" style="margin-top:6px">${botao('recalcularCorrecoes', 'Refazer as correções a partir do aluguel inicial', { id: c.id }, 'pequeno', 'Refazer as correções a partir do aluguel inicial? Os boletos em aberto são recalculados.')}</div>` : ''}</div>` : ''; })()}
      <table><tr><th>Vale a partir de</th><th>Previsto no contrato</th><th>Índice usado</th><th class="n">%</th><th class="n">Valor anterior</th><th class="n">Novo valor</th><th></th></tr>
      ${cadeia.antes.flatMap((x) => [`<tr class="suave"><td>${dataBr(x.vigencia_inicio)}</td><td colspan="4">Valor inicial · titular anterior: ${esc(x.inquilino_nome)}</td><td class="n">${reais(x.aluguel_inicial)}</td><td></td></tr>`,
    ...R.correcoesDo(d(), x.id).map((y) => `<tr class="suave"><td>${dataBr(y.data_vigencia)}</td><td>${esc(y.indice_contrato || '-')}</td><td>${esc(y.indice || '-')} <span class="suave">(${esc(x.inquilino_nome)})</span></td><td class="n">${pct(y.percentual)}</td><td class="n">${reais(y.valor_anterior)}</td><td class="n">${reais(y.valor_novo)}</td><td></td></tr>`)]).join('')}
      <tr><td>${dataBr(c.vigencia_inicio)}</td><td colspan="4" class="suave">${cadeia.antes.length ? 'Valor inicial deste titular (continuação do contrato)' : 'Valor inicial do contrato'}</td><td class="n">${reais(c.aluguel_inicial)}</td><td></td></tr>
      ${R.correcoesDo(d(), c.id).map((x) => `<tr><td>${dataBr(x.data_vigencia)}</td><td>${esc(x.indice_contrato || '-')}</td><td>${x.indice === 'Negociado' ? etiqueta('Negociado', 'aviso') : `${esc(x.indice || '-')}${x.data_indice ? ` <span class="suave">(${compBr(x.data_indice)})</span>` : ''}`}</td><td class="n">${pct(x.percentual)}</td><td class="n">${reais(x.valor_anterior)}</td><td class="n"><b>${reais(x.valor_novo)}</b></td><td></td></tr>`).join('')}</table></div>
    <div class="cartao" id="renovacoes"><div class="cabecalho"><h2>Renovação e novo valor negociado</h2>${opera() ? link(`#/novo/renovacoes?contrato=${c.id}`, 'Registrar renovação / novo valor') : ''}</div>
      <p class="suave">No aniversário vale a correção pelo índice do contrato. No fim do prazo, o novo valor é negociado com o inquilino e registrado aqui.</p>
      <table><tr><th>Data</th><th>O que aconteceu</th><th>Novo término</th><th class="n">Novo valor</th><th>Obs.</th><th></th></tr>
      ${renovs.map((r) => `<tr><td>${dataBr(r.data)}</td><td>${esc(r.tipo)}</td><td>${dataBr(r.nova_vigencia_fim)}</td><td class="n">${r.novo_valor ? reais(r.novo_valor) : '-'}${r.novo_percentual > 0 ? `<br><span class="suave">bonificado ${reais(r.novo_valor - C.descontoPorPercentual(r.novo_valor, r.novo_percentual))}</span>` : ''}${r.novo_valor > 0 && r.vale_desde ? `<br><span class="suave">a partir da ${R.referenciaEVencimento(d(), c, r.vale_desde).replace(/^R/, 'r')}</span>` : ''}</td><td>${esc(r.observacoes || '')}${aceiteDaRenovacao(r)}</td>
        <td class="n">${opera() ? botao('excluirRenovacao', '×', { id: r.id }, 'x-excluir', `Excluir este registro${r.novo_valor ? ' e o novo valor negociado' : ''}? A data de término do contrato não volta sozinha: confira em "Editar contrato".`) : ''}</td></tr>`).join('')
      || '<tr><td colspan="6" class="suave">Nenhuma renovação registrada.</td></tr>'}</table></div>
    ${caixaDocumentos(c)}
    ${caixaArquivos('contrato', c.id, `Arquivos do inquilino · 📁 ${c.pasta || nomePastaContrato(c)}`, 'arquivos', 'Fichas cadastrais, Documentos de Identificação, Consulta Serasa, Contra Vistorias')}
    ${novo ? '' : contas}
    ${caixaDinheiroParado(c)}
    ${caixaSaida(c)}
    ${caixaHistorico(`Histórico deste inquilino${historicoIds.size > 1 ? ' e dos contratos ligados' : ''}`, tabelaHistorico(ultimos((h) => historicoIds.has(h.contrato_id), 80)))}`;
}

/**
 * Contato trocado pelo link do comunicado (pacote 100mil, melhoria 68): a equipe vê na página do inquilino, por 90 dias, o
 * e-mail e o celular de antes e se o e-mail antigo foi avisado (golpe do boleto com o link encaminhado).
 */
function alertaTrocaDeContato(c) {
  const trocas = CM.trocasDeContatoPeloLink(d(), c.id);
  if (!trocas.length) return '';
  const linha = (t) => {
    const partes = [];
    if (t.email_trocado) partes.push(`e-mail de <b>${esc(t.email_antes)}</b> para <b>${esc(t.email_novo)}</b>`);
    if (t.telefone_novo && String(t.telefone_antes || '').replace(/\D/g, '').replace(/^55/, '') !== String(t.telefone_novo).replace(/\D/g, '').replace(/^55/, '')) partes.push(`celular de <b>${esc(t.telefone_antes || '(sem celular)')}</b> para <b>${esc(t.telefone_novo)}</b>`);
    const aviso = t.email_trocado ? (t.aviso_antigo_em ? ' O e-mail antigo foi avisado da troca.' : ' O aviso ao e-mail antigo não saiu: confirme a troca com a pessoa por telefone.') : '';
    return `<li>${esc(t.nome)}: ${partes.join(' e ') || 'contatos'} pelo link do comunicado "${esc(t.titulo)}" em ${esc(C.dataHoraBr(t.em))}.${aviso}</li>`;
  };
  return `<div class="alerta aviso"><b>Contato trocado pelo link de confirmação.</b> Se a pessoa disser que não pediu a troca, volte o contato no cadastro e mande os boletos e as NFs de novo para o contato certo.<ul>${trocas.map(linha).join('')}</ul></div>`;
}
