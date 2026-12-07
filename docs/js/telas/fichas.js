// Fichas em análise: pré-cadastro do interessado (dados, reserva e documentos), aprovar ou reprovar e, aprovada, o contrato (#/ficha/ID, caixa em Inquilinos e alerta no Painel).
import { alterar, aviso, E, ir, janela, login, mostrar, podeUsuario } from '../app.js';
import * as S from '../armazenamento.js';
import * as CP from '../conferir-pdf.js';
import * as CPT from '../compactar.js';
import * as FO from '../ficha-online.js';
import * as C from '../calculos.js';
import { dataBr, reais } from '../calculos.js';
import { esc, pctTexto } from '../formularios.js';
import * as REC from '../recibos.js';
import * as R from '../regras.js';
import { pdfDoRecibo } from './documentos.js';
import { botaoEmail } from './emails.js';
import { caixaTermoReserva, ligarTermoReserva } from './termo-reserva.js';
import { avisoForaDoHorario } from './horario.js';
import { botao, buscar, caixaArquivos, copiarDocumentosParaFicha, d, encerrarLinksDaFicha, etiqueta, item as itemGrade, link, naoEncontrado, nomePastaFicha, opera, PASTA_FICHAS, pastaDoEscopo, pastaFichaLivre } from './comum.js';

const COR_SITUACAO = { 'Em análise': 'aviso', Aprovada: 'ok', Reprovada: 'neutra', Desistiu: 'neutra' };

const nomesDosImoveis = (f) => (f.imoveis_ids || []).map((id) => (buscar('imoveis', id) || {}).nome).filter(Boolean);

/** Situação da ficha, com o que falta (ex.: "Aprovada · falta o contrato"). */
function situacaoDaFicha(f) {
  const partes = [etiqueta(f.situacao || 'Em análise', COR_SITUACAO[f.situacao] || 'aviso')];
  if (R.imoveisParaContrato(d(), f).length) partes.push(etiqueta('falta o contrato', 'aviso'));
  else if (f.situacao === 'Aprovada' && Object.keys(R.contratosDaFicha(d(), f)).length) partes.push(etiqueta('virou contrato', 'ok'));
  if (f.desistencia_empresa) partes.push(etiqueta(f.desistencia_empresa === 'sem_justificativa' ? 'a empresa desistiu (sem justificativa)' : 'a empresa desistiu', 'neutra'));
  if (R.devolucaoPendente(f)) partes.push(etiqueta('devolver a reserva', 'perigo'));
  // termo de aceite da reserva (2026-11-24): o 1º passo, antes do depósito
  if (f.situacao === 'Em análise' && !f.aceite_reserva && !(f.reserva_valor > 0)) partes.push(etiqueta(f.link_aceite ? 'esperando o aceite do termo' : 'falta o termo da reserva', 'aviso'));
  else if (f.situacao === 'Em análise' && f.aceite_reserva && !(f.reserva_valor > 0)) partes.push(etiqueta('termo aceito · falta o depósito', 'info'));
  return partes.join(' ');
}

/** Caixa da página Inquilinos: as fichas abertas e, recolhidas, as encerradas. */
export function caixaFichas() {
  const fichas = [...(d().fichas || [])].sort((a, b) => String(b.data_recebida || '').localeCompare(String(a.data_recebida || '')));
  const abertas = fichas.filter((f) => R.fichaAberta(d(), f) || R.devolucaoPendente(f));
  const encerradas = fichas.filter((f) => !abertas.includes(f));
  const linha = (f) => `<tr><td><a href="#/ficha/${f.id}"><b>${esc(f.inquilino_nome)}</b></a></td><td>${esc(nomesDosImoveis(f).join(', ') || '-')}${(f.imoveis_ids || []).length > 1 ? `<br><span class="suave">${esc(f.modo_imoveis === 'Todos juntos' ? 'todos juntos' : 'apenas um deles')}</span>` : ''}</td>
    <td class="nw">${dataBr(f.data_recebida)}</td><td class="n nw">${f.reserva_valor ? reais(f.reserva_valor) : f.reserva_combinada ? `<span class="suave">${reais(f.reserva_combinada)} a depositar</span>` : '-'}</td><td>${situacaoDaFicha(f)}</td></tr>`;
  const tabela = (lista) => `<table><tr><th>Interessado</th><th>Imóvel(is)</th><th>Recebida em</th><th class="n">Reserva</th><th>Situação</th></tr>${lista.map(linha).join('')}</table>`;
  return `<div class="cartao rolagem" id="fichas"><div class="cabecalho"><h2>Fichas abertas (${abertas.length})</h2>${opera() ? link('#/novo/fichas', 'Novo pedido de reserva', 'botao secundario pequeno') : ''}</div>
    <p class="suave">1º o pedido de reserva (imóvel, contato, proposta, o que está incluso e a reserva combinada); depois a mensagem com as condições e o termo da reserva, que a pessoa aceita pelo link; então o depósito da reserva, a ficha e os documentos pelo link. Aprovada, a ficha vira o contrato já preenchido.</p>
    ${abertas.length ? tabela(abertas) : `<p class="suave">Nenhuma ficha aberta.${!fichas.length && opera() ? ' Quando alguém quiser alugar um imóvel vago, clique em "Novo pedido de reserva": você preenche o imóvel, o contato e a proposta; o resto a pessoa preenche pelo link da ficha.' : ''}</p>`}
    ${encerradas.length ? `<details id="fichas-encerradas"><summary class="suave">${encerradas.length} ficha(s) encerrada(s): aprovadas que viraram contrato, reprovadas e desistências (clique para ver)</summary>${tabela(encerradas)}</details>` : ''}</div>`;
}

/** Painel: uma linha com o que falta nas fichas (em análise, aprovada sem contrato, reserva a devolver). */
export function alertaFichas() {
  const p = R.pendenciasDasFichas(d());
  const online = E.nuvem && opera() ? '<div data-alertas-ficha-online></div>' : '';
  if (!p.length) return online;
  const devolver = p.some((x) => /devolução/.test(x.texto));
  return `<div class="alerta ${devolver ? 'aviso' : 'info'}"><b>Fichas em análise:</b> ${p.map((x) => `<a href="#/ficha/${x.ficha.id}">${esc(x.texto)}</a>`).join('; ')}.</div>${online}`;
}

const item = (rotulo, valor) => (valor ? itemGrade(rotulo, valor) : '');
const sim = (v, texto) => `${v ? '✓' : '<span class="suave">✗</span>'} ${esc(texto)}`;

export function telaFicha(id) {
  const f = buscar('fichas', id);
  if (!f) return naoEncontrado('Ficha não encontrada', '#/inquilinos', 'Ver os inquilinos');
  const feitos = R.contratosDaFicha(d(), f);
  const paraFazer = R.imoveisParaContrato(d(), f);
  const pj = f.inquilino_tipo === 'Pessoa jurídica (empresa)';
  const abrir = (nome, texto) => `<a href="#" data-acao="abrirArquivo" data-escopo="ficha" data-id="${f.id}" data-nome="${esc(nome)}">📎 ${esc(texto)}</a>`;
  const primeiro = f.documentos_no_contrato ? buscar('contratos', f.documentos_no_contrato) : null;
  const apagarEm = R.dataApagarDocumentosFicha(f);
  const pessoa = [
    item(pj ? 'CNPJ' : 'CPF', esc(f.inquilino_cpf)), item(pj ? 'Inscrição estadual' : 'RG', esc(f.inquilino_rg)),
    item('Telefone', `${esc(f.inquilino_telefone)}${f.inquilino_whatsapp && f.inquilino_telefone ? ' (WhatsApp)' : ''}`), item('E-mail', esc(f.inquilino_email)),
    item('Profissão', esc(f.inquilino_profissao)), item('Endereço', esc(f.inquilino_endereco)),
    item('Representante', esc(f.representante_nome)), item('Inquilino solidário', esc(f.solidario_nome)),
  ].join('');
  // renda, cônjuge e quem vai morar (vão na ficha cadastral em PDF)
  const renda = [
    item('Tipo de renda', esc(f.renda_tipo)), item(pj ? 'Faturamento mensal' : 'Renda mensal', f.renda_mensal > 0 ? reais(f.renda_mensal) : ''),
    item('Fonte da renda', `${esc(f.renda_fonte)}${f.renda_fonte && f.renda_fonte_telefone ? ` · ${esc(f.renda_fonte_telefone)}` : ''}`),
    item('Desde', f.renda_desde ? C.compBr(f.renda_desde) : ''),
    item('Cônjuge', f.conjuge_nome ? `${esc(f.conjuge_nome)}${f.conjuge_cpf ? `, CPF ${esc(f.conjuge_cpf)}` : ''}${f.conjuge_renda > 0 ? ` · renda ${reais(f.conjuge_renda)}` : ''}` : ''),
    item('Quem vai morar', esc(f.moradores).replace(/\n/g, '<br>')), item('Animais', esc(f.animais)),
  ].join('');
  const fiadores = R.fiadoresDaFicha(f);
  const fichaPdf = (tipo, extra, texto) => (REC.reciboDisponivel(d(), tipo, { ficha: f }).ok ? link(`#/imprimir/recibo?tipo=${tipo}&ficha=${f.id}${extra}`, `🧾 ${texto}`, '') : '');
  const fichasPdf = [fichaPdf('ficha', '', 'Ficha cadastral para assinar'),
    ...(fiadores.length ? fiadores.map((x) => fichaPdf('ficha_fiador', `&fiador=${x.n}`, `Ficha do fiador ${esc(x.nome)}`)) : [fichaPdf('ficha_fiador', '&fiador=1', 'Ficha do fiador (em branco)')])].filter(Boolean).join(' · ');
  // proposta combinada (vai preenchida para o contrato)
  const bonificado = f.aluguel_inicial > 0 && f.bonificacao !== false && f.desconto_pontualidade_percentual > 0 ? f.aluguel_inicial - C.descontoPorPercentual(f.aluguel_inicial, f.desconto_pontualidade_percentual) : null;
  const incluso = REC.itensDaProposta(f).filter(([rot]) => ['Prazo do contrato', 'IPTU', 'Seguro contra incêndio', 'Contas'].includes(rot));
  const proposta = [
    item('Aluguel', f.aluguel_inicial > 0 ? reais(f.aluguel_inicial) : ''),
    item('Aluguel bonificado', bonificado !== null ? `${reais(bonificado)} <span class="suave">(${esc(pctTexto(Math.round(f.desconto_pontualidade_percentual * 100) / 100))}% de bonificação)</span>` : ''),
    item('Dia do vencimento', f.dia_vencimento ? `dia ${esc(f.dia_vencimento)}` : ''), item('Garantia', esc(f.garantia_tipo)),
    ...incluso.map(([rot, valor]) => item(rot, esc(valor))),
  ].join('');
  // contratos feitos e por fazer, um por imóvel
  const contratos = (f.imoveis_ids || []).map((iid) => {
    const i = buscar('imoveis', iid);
    if (!i) return '';
    const cid = feitos[iid];
    if (cid) return `<li>${esc(i.nome)}: ${link(`#/contrato/${cid}`, `contrato de ${esc((buscar('contratos', cid) || {}).inquilino_nome || '')}`, '')} ${etiqueta('feito', 'ok')}</li>`;
    if (paraFazer.includes(iid)) return `<li>${esc(i.nome)}: ${opera() ? link(`#/novo/contratos?ficha=${f.id}&imovel=${iid}`, 'Fazer o contrato', 'botao pequeno') : etiqueta('falta o contrato', 'aviso')}</li>`;
    if (f.situacao === 'Em análise') return `<li>${esc(i.nome)}</li>`;
    return `<li class="suave">${esc(i.nome)}: sem contrato${f.modo_imoveis !== 'Todos juntos' && Object.keys(feitos).length ? ' (a ficha era para apenas um dos imóveis)' : ''}</li>`;
  }).join('');
  // prazo dos documentos (pedido do advogado, 24/11/2026): lembrete à pessoa a qualquer hora; no 4º dia útil e no último, o aviso
  const semDocs = f.situacao === 'Em análise' && f.aceite_reserva && !f.reaberta_em && R.fichaSemDocumentos(f) && R.prazosDaReserva(f);
  const lembreteDocumentos = semDocs && R.prazosDaReserva(f).documentos_ate >= C.hojeIso() ? ` ${botaoEmail('ficha_lembrete_documentos', { ficha: f.id }, '✉ E-mail: lembrete dos documentos')}` : '';
  const avisoDoc = R.avisoDosDocumentos(f);
  const avisoDocumentos = avisoDoc ? `<div class="alerta aviso"><b>${avisoDoc.qual === 'ultimo' ? 'Hoje é o último dia para os documentos.' : `Faltam documentos: o prazo vai até ${dataBr(avisoDoc.ate)}.`}</b> Fale com a pessoa: a empresa continua aguardando e à disposição para tirar dúvidas e ajudar (botão "E-mail: lembrete dos documentos").</div>` : '';
  const decisao = f.situacao === 'Em análise' ? '' : `<p>${esc(f.situacao)} em <b>${dataBr(f.decisao_data)}</b>${f.decisao_por ? ` por ${esc(f.decisao_por)}` : ''}${f.decisao_motivo ? `: ${esc(f.decisao_motivo)}` : ''}</p>`;
  const devolucao = !R.fichaSemContrato(f) || !(f.reserva_valor > 0) ? ''
    : f.devolucao_data ? `<p>Reserva devolvida em <b>${dataBr(f.devolucao_data)}</b>: ${reais(f.devolucao_valor || f.reserva_valor)} ${f.comprovante_devolucao ? abrir(f.comprovante_devolucao, 'comprovante da devolução') : etiqueta('sem comprovante da devolução', 'aviso')}
        · ${link(`#/imprimir/recibo?tipo=devolucao_reserva&ficha=${f.id}`, '🧾 Termo de devolução e quitação', '')}</p>
        ${opera() ? `<p class="acoes">${botaoEmail('ficha_devolucao', { ficha: f.id }, '✉ E-mail: devolução da reserva')}</p>` : ''}`
      : (() => {
        const dv = R.devolucaoDaReserva(f);
        const ate = R.devolverReservaAte(f);
        // termo aceito com retenção de tudo (padrão de 24/11/2026): nada a devolver
        if (dv.devolver === 0) return `<p>A reserva de <b>${reais(f.reserva_valor)}</b> fica com a empresa: ${esc(dv.motivo)}. Nada a devolver.</p>`;
        return `<div class="alerta aviso"><b>${dv.dobro ? `Devolver ${reais(dv.devolver)}, o dobro da reserva de ${reais(f.reserva_valor)}` : dv.integral ? `Devolver a reserva de ${reais(f.reserva_valor)}` : `Devolver ${reais(dv.devolver)} da reserva de ${reais(f.reserva_valor)}`}${ate ? ` até ${dataBr(ate)}` : ''}.</b> ${dv.dobro ? 'A empresa desistiu sem justificativa: a lei das arras manda devolver em dobro (Código Civil, art. 418). ' : dv.integral ? '' : `A empresa fica com ${reais(dv.reter)}: ${esc(dv.motivo)}. `}Depois de devolver, registre a data e o comprovante. ${opera() ? link(`#/editar/fichas/${f.id}`, 'Devolvi', 'botao pequeno') : ''}</div>`;
      })();
  const documentos = primeiro ? `<p>Os documentos da ficha foram para a pasta do inquilino: ${link(`#/contrato/${primeiro.id}?ir=arquivos`, esc(primeiro.inquilino_nome), '')}.</p>`
    : f.documentos_apagados_em ? `<p class="suave">Os documentos pessoais foram apagados em ${dataBr(f.documentos_apagados_em)} (${R.regra('meses_documentos_ficha')} meses depois da decisão ou da devolução da reserva). Ficaram só os comprovantes da reserva e da devolução.</p>` : '';
  return `<p class="suave"><a href="#/inquilinos?ir=fichas">← Inquilinos</a></p>
    <div class="cabecalho"><h1>Ficha: ${esc(f.inquilino_nome)}</h1><div class="acoes">
      ${opera() ? link(`#/editar/fichas/${f.id}`, 'Editar') : ''}
      ${podeUsuario('admin') ? botao('excluir', 'Excluir', { tabela: 'fichas', id: f.id }, 'perigo pequeno') : ''}</div></div>
    <div class="cartao"><h2>Situação</h2><p>${situacaoDaFicha(f)} <span class="suave">· recebida em ${dataBr(f.data_recebida)}</span></p>
      ${decisao}
      ${opera() ? `<p class="acoes">${f.situacao !== 'Em análise' ? '' : f.reserva_valor > 0 ? botaoEmail('ficha_envio', { ficha: f.id }, '✉ E-mail: envio da ficha cadastral') : '<span class="suave">O e-mail com a ficha cadastral sai depois do depósito da reserva.</span>'} ${f.situacao === 'Aprovada' ? botaoEmail('ficha_aprovada', { ficha: f.id }, '✉ E-mail: ficha aprovada') : ''} ${f.situacao === 'Reprovada' ? botaoEmail('ficha_reprovada', { ficha: f.id }, '✉ E-mail: ficha reprovada (com o motivo)') : ''}${lembreteDocumentos}</p>` : ''}
      ${avisoDocumentos}
      ${f.situacao === 'Em análise' && R.reaberturaDaFicha(f) ? (() => { const x = R.reaberturaDaFicha(f); return `<div class="alerta info"><b>Reaberta em ${dataBr(x.em)} para nova análise: documentos novos até ${dataBr(x.ate)}.</b> Prazo só de guia: nada se cancela sozinho.${x.combinado ? ` Combinado com a pessoa: ${esc(x.combinado)}` : ''}</div>`; })() : ''}
      ${f.situacao === 'Reprovada' && opera() && !f.devolucao_data && !(f.devolucao_valor > 0) ? `<p class="acoes">${botao('reabrirFichaReprovada', 'Reabrir a análise (documentos novos)', { id: f.id }, 'pequeno')}</p>` : ''}
      ${f.situacao === 'Em análise' && opera() ? `<div class="acoes">${botao('decidirFicha', 'Aprovar', { id: f.id, situacao: 'Aprovada' }, 'pequeno', `Aprovar a ficha de ${f.inquilino_nome}? Depois aparece o botão para fazer o contrato.`)}
        ${link(`#/editar/fichas/${f.id}?situacao=Reprovada`, 'Reprovar (com o motivo)', 'botao perigo pequeno')}</div>
        <p class="suave">Para reprovar, escolha "Reprovada" na situação e escreva o motivo. Com reserva paga, registre a devolução (data e comprovante) quando devolver.</p>` : ''}
      ${botaoDesistencia(f)}
      ${devolucao}
      ${apagarEm ? `<p class="suave">Os documentos pessoais desta ficha serão apagados em <b>${dataBr(apagarEm)}</b> (${R.regra('meses_documentos_ficha')} meses depois da ${R.inicioPrazoApagarFicha(f) === f.decisao_data ? 'decisão' : 'devolução da reserva'}).</p>`
        : R.apagarFichaEsperaDevolucao(f) ? `<p class="suave">Os documentos e os dados pessoais desta ficha só serão apagados depois da devolução da reserva (${R.regra('meses_documentos_ficha')} meses depois dela): sem eles não há como devolver o dinheiro.</p>` : ''}</div>
    ${caixaTermoReserva(f)}
    ${caixaFichaOnline(f)}
    <div class="cartao"><h2>Imóveis de interesse</h2>
      <p>${(f.imoveis_ids || []).length > 1 ? `A ficha é para <b>${esc(f.modo_imoveis === 'Todos juntos' ? 'todos juntos' : 'apenas um dos imóveis')}</b>.` : ''}</p>
      <ul>${contratos || '<li class="suave">Nenhum imóvel marcado.</li>'}</ul>
      ${f.situacao === 'Aprovada' && paraFazer.length ? `<p class="suave">${primeiro ? 'O contrato abre com os dados da pessoa já preenchidos (a reserva e os documentos ficaram no primeiro contrato).' : 'O contrato abre com os dados da pessoa e a reserva já preenchidos. Ao salvar, os documentos da ficha vão para a pasta do inquilino.'}</p>` : ''}</div>
    <div class="cartao"><h2>${esc(pj ? 'Empresa' : 'Interessado')}</h2><div class="grade">${pessoa || '<p class="suave">Só o nome foi preenchido.</p>'}</div></div>
    <div class="cartao"><h2>Renda e moradia</h2>${renda ? `<div class="grade">${renda}</div>` : '<p class="suave">Renda, cônjuge e quem vai morar ainda não preenchidos (em "Editar", ou o interessado completa na ficha cadastral).</p>'}</div>
    ${fiadores.length ? `<div class="cartao"><h2>Fiador</h2><ul>${fiadores.map((x) => `<li><b>${esc(x.nome)}</b>${x.cpf ? `, CPF ${esc(x.cpf)}` : ''}${x.telefone ? ` · ${esc(x.telefone)}` : ''}${x.nome_conjuge ? ` · cônjuge: ${esc(x.nome_conjuge)}` : ''}</li>`).join('')}</ul><p class="suave">Ao fazer o contrato, os fiadores vão preenchidos.</p></div>` : ''}
    <div class="cartao"><h2>Proposta</h2>${proposta ? `<div class="grade">${proposta}</div>` : '<p class="suave">Aluguel, vencimento, bonificação, garantia e o que está incluso ainda não preenchidos (em "Editar"). Eles vão no e-mail da ficha, no recibo da reserva e preenchidos para o contrato.</p>'}</div>
    <div class="cartao"><h2>Reserva</h2>${f.reserva_valor > 0 ? `<p>${reais(f.reserva_valor)}${f.reserva_data ? ` em ${dataBr(f.reserva_data)}` : ''} ${f.comprovante_reserva ? abrir(f.comprovante_reserva, 'comprovante') : primeiro ? '<span class="suave">(o comprovante foi para a pasta do inquilino)</span>' : etiqueta('sem comprovante', 'aviso')}
      ${REC.reciboDisponivel(d(), 'reserva', { ficha: f }).ok ? ` · ${link(`#/imprimir/recibo?tipo=reserva&ficha=${f.id}`, '🧾 Recibo da reserva', '')}` : ''}</p>
      <p class="suave">O recibo e o comprovante vão anexos no e-mail de envio da ficha cadastral, com as condições propostas. Aprovada a ficha, a reserva é abatida do 1º aluguel.</p>` : f.reserva_combinada > 0 ? `<p>${reais(f.reserva_combinada)} combinada, ainda sem depósito registrado. <span class="suave">Quando chegar, registre o valor, a data e o comprovante em "Editar".</span></p>` : '<p class="suave">Sem reserva.</p>'}</div>
    <div class="cartao"><h2>Documentos</h2>
      ${fichasPdf ? `<p>${fichasPdf} <span class="suave">· com os dados já preenchidos, a lista de documentos e a declaração antes da assinatura (vão anexas no e-mail de envio da ficha)</span></p>` : ''}
      <p>${[sim(f.doc_ficha, 'Ficha cadastral'), sim(f.doc_pessoais, 'Documentos pessoais'), sim(f.doc_renda, 'Comprovante de renda'), sim(f.doc_residencia, 'Comprovante de residência')].join(' · ')}</p>
      ${f.analise_serasa ? `<p>Análise do Serasa: ${abrir(f.analise_serasa, f.analise_serasa)}</p>` : primeiro || f.documentos_apagados_em ? '' : '<p class="suave">Sem a análise do Serasa (anexe em "Editar").</p>'}
      ${documentos}
      ${primeiro || f.documentos_apagados_em ? '' : caixaArquivos('ficha', f.id, `Arquivos da ficha · 📁 ${f.pasta || nomePastaFicha(f)}`, 'arquivos', 'Ficha cadastral, documentos pessoais, comprovante de renda e outros (PDF ou foto). O comprovante da reserva vai no campo dele, em "Editar".', true)}</div>
    ${f.observacoes ? `<div class="cartao"><h2>Observações</h2><p>${esc(f.observacoes).replace(/\n/g, '<br>')}</p></div>` : ''}`;
}

/**
 * Botão "Desistiu antes de assinar" (ficha em análise ou aprovada): sem contrato, operador ou administrador; com contrato
 * gerado (ainda não assinado), só o administrador, porque o contrato é apagado. Bloqueado: mostra o porquê.
 */
function botaoDesistencia(f) {
  if (!opera() || R.fichaSemContrato(f)) return '';
  const contratos = R.contratosDaDesistencia(d(), { fichaId: f.id });
  const bloqueio = contratos.map((c) => R.motivoSemDesistencia(d(), c)).find(Boolean);
  if (bloqueio) return `<p class="suave">Desistência: ${esc(bloqueio)}</p>`;
  if (contratos.length && !podeUsuario('admin')) return '<p class="suave">Desistência com contrato já gerado: só o administrador cancela o contrato.</p>';
  // a empresa desiste (pedido do dono, 24/11/2026): só com a reserva depositada e antes do contrato
  const empresa = f.reserva_valor > 0 && !contratos.length ? ` ${botao('empresaDesisteReserva', 'A empresa desiste desta reserva', { id: f.id }, 'secundario pequeno')}` : '';
  return `<p class="acoes">${botao('desistirAntesDeAssinar', 'Desistiu antes de assinar', { ficha: f.id }, 'secundario pequeno')}${empresa}</p>`;
}

/** Botão "Desistiu antes de assinar" da página do inquilino (contrato ainda não assinado; só o administrador). */
export function botaoDesistenciaContrato(c) {
  if (!podeUsuario('admin') || R.motivoSemDesistencia(d(), c)) return '';
  const f = c.ficha_id ? buscar('fichas', c.ficha_id) : null;
  if (f && R.fichaSemContrato(f)) return '';
  return botao('desistirAntesDeAssinar', 'Desistiu antes de assinar', { contrato: c.id }, 'secundario');
}

// --------------------------------------------------------------------------
// Ficha pela internet (pedido do dono em 2026-11-14): um link por pessoa (interessado e fiadores), que vale 7 dias, em
// ficha.ankjck.com.br (fora do login do sistema). A pessoa preenche, manda os documentos e a ficha assinada; o que ela
// manda fica como resposta na nuvem e só entra na ficha quando a equipe confere (ficha-online.js, nuvem/ficha-publica.mjs).
// --------------------------------------------------------------------------
const TEXTO_SITUACAO_LINK = {
  Aguardando: 'link enviado, sem resposta ainda', Respondida: 'respondeu', 'Falta documento': 'falta documento', Assinar: 'falta assinar',
  Assinada: 'ficha assinada recebida', Desistiu: 'avisou que não vai seguir', Encerrado: 'link encerrado',
};
const COR_LINK = { Respondida: 'info', Assinada: 'ok', Desistiu: 'perigo', 'Falta documento': 'aviso', Assinar: 'aviso' };

/** Link guardado na ficha ainda no prazo (ou null). */
const linkValido = (f, pessoa) => { const l = (f.links_ficha || {})[pessoa]; return l && !l.encerrado && String(l.vence_em) > new Date().toISOString() ? l : null; };

/**
 * O link para mostrar: o gerado nesta aba (o endereço não fica no banco) ou, perguntando antes, um link novo que vence na mesma
 * data, com o anterior ainda valendo (decisão do dono, 21/11/2026, entrada-007). null se a pessoa da equipe preferir não gerar.
 */
async function linkParaMandar(f, pessoa) {
  const naAba = FO.urlDoLink(f.id, pessoa);
  if (naAba) return naAba;
  const vale = linkValido(f, pessoa);
  const ate = vale ? C.dataBrDe(vale.vence_em) : '';
  const ok = await janela({ titulo: 'Mandar o link de novo', sim: 'Gerar e mostrar', nao: 'Voltar',
    html: `<p>Por segurança, o link da ficha só aparece na hora em que é gerado (ele não fica guardado no sistema).</p>
      <p>Para mandar de novo a <b>${esc(FO.nomeDaPessoa(f, pessoa))}</b>, o sistema gera outro endereço${ate ? `, que vale até a mesma data (<b>${ate}</b>). O link que a pessoa já tem continua funcionando` : ''}. O que ela já mandou continua guardado.</p>` });
  if (!ok) return null;
  return novoLinkDaFicha(f, pessoa, { pdf: false, manter: !!vale });
}

/**
 * Antes de pedir algo pelo link (o que falta, a ficha para assinar): se o link da pessoa venceu ou foi encerrado, ela não
 * veria o pedido. Pergunta e gera o link novo. Devolve o link novo, false (o atual vale) ou null (a equipe preferiu não gerar:
 * nada é registrado). ``l``: o link como está na nuvem.
 */
async function linkNovoSeVencido(f, pessoa, l) {
  const vale = linkValido(f, pessoa) && l.situacao !== 'Encerrado' && String(l.vence_em) > new Date().toISOString();
  if (vale) return false;
  const ok = await janela({ titulo: 'O link venceu', sim: 'Gerar o link novo', nao: 'Voltar',
    html: `<p>O link de <b>${esc(FO.nomeDaPessoa(f, pessoa))}</b> ${l.situacao === 'Encerrado' ? 'foi encerrado' : 'venceu'}: a pessoa não consegue mais abrir, e não veria o pedido.</p>
      <p>Gere um novo para a pessoa ver o pedido (o que ela já mandou continua guardado).</p>` });
  if (!ok) return null;
  return novoLinkDaFicha(f, pessoa, { pdf: false });
}

/** Cria o link na nuvem (com a ficha em PDF, se ``pdf``), guarda na ficha só a validade e devolve { url, vence_em }. */
async function novoLinkDaFicha(f, pessoa, { pdf = true, manter = false } = {}) {
  // manter: mandar de novo um link no prazo; o anterior continua valendo e a validade não muda (entrada-007)
  const link = await FO.criarLinkNaNuvem({ ...FO.pedidoDoLink(d(), f, pessoa, f.pasta || nomePastaFicha(f)), ...(manter ? { manter: true } : {}) });
  FO.lembrarUrlDoLink(f.id, pessoa, link);
  // a ficha em PDF (com o que já se sabe) para quem prefere imprimir; sem ela, o link funciona do mesmo jeito
  let pdfSha = null;
  if (pdf) {
    try { pdfSha = await guardarFichaPdfNoLink(f, pessoa); } catch (e) { console.warn('ficha em PDF do link', e); }
  }
  // no banco, só a validade, quando e por quem (o endereço com a chave da pessoa não vai aos aparelhos nem aos backups)
  await alterar((db) => {
    const links = { ...(R.buscar(db, 'fichas', f.id).links_ficha || {}) };
    const { url, encerrado, ...anterior } = links[pessoa] || {}; // eslint-disable-line no-unused-vars
    links[pessoa] = { ...anterior, vence_em: link.vence_em, criado_em: new Date().toISOString(), por: login(), ...(pdfSha ? { pdf_sha256: pdfSha } : {}) };
    R.atualizar(db, 'fichas', f.id, { links_ficha: links }, login(), `Link da ficha de ${FO.nomeDaPessoa(f, pessoa)} ${manter ? 'mandado de novo (o anterior continua valendo)' : 'gerado'} (vale até ${C.dataBrDe(link.vence_em)})`);
  });
  return { url: link.url, vence_em: link.vence_em };
}

/**
 * Gera a ficha em PDF da pessoa (com os dados de agora), guarda no link e devolve o resumo SHA-256 dela: se a pessoa mandar
 * de volta como "ficha assinada" o mesmo arquivo, a conferência avisa que é a ficha sem assinar (mutirão 19/11, entrada-004).
 */
async function guardarFichaPdfNoLink(f, pessoa) {
  const tipo = pessoa === 'interessado' ? 'ficha' : 'ficha_fiador';
  const arquivo = await pdfDoRecibo(tipo, { ficha: f, ...(tipo === 'ficha_fiador' ? { fiador: Number(pessoa.slice(6)) } : {}) });
  await FO.guardarPdfNaNuvem(f.id, pessoa, arquivo.blob);
  return CP.resumoDoArquivo(new Uint8Array(await arquivo.blob.arrayBuffer()));
}

/** Caixa "Ficha pela internet" da página da ficha: uma linha por pessoa; o que ela mandou aparece depois (ligarFichaOnline). */
function caixaFichaOnline(f) {
  // reprovada, desistiu ou com o contrato feito: a caixa só some quando não há mais link valendo (os links são encerrados
  // na decisão; o que sobrar aparece aqui, com o botão para encerrar)
  const encerrada = R.fichaSemContrato(f) || !!f.documentos_no_contrato;
  if (!opera() || (encerrada && !FO.pessoasDaFicha(f).some((p) => linkValido(f, p)))) return '';
  const titulo = '<h2>Ficha pela internet</h2>';
  if (!E.nuvem) return `<div class="cartao">${titulo}<p class="suave">Só no sistema pela internet (na nuvem): o interessado e o fiador recebem um link para preencher os dados, mandar os documentos e a ficha assinada.</p></div>`;
  const linhas = FO.pessoasDaFicha(f).map((p) => {
    const l = (f.links_ficha || {})[p];
    const valido = linkValido(f, p);
    return `<li style="margin:6px 0"><b>${esc(FO.nomeDaPessoa(f, p))}</b>${p === 'interessado' ? '' : ' <span class="suave">(fiador)</span>'}
      <span data-situacao-link="${p}">${valido ? `<span class="suave">link até ${C.dataBrDe(l.vence_em)}</span>` : l ? etiqueta('link vencido', 'aviso') : '<span class="suave">sem link</span>'}</span><br>
      ${encerrada ? '' : botao('gerarLinkFicha', valido ? 'Gerar novo link' : 'Gerar link', { id: f.id, pessoa: p }, valido ? 'secundario pequeno' : 'pequeno', valido ? 'Gerar um link novo? O link atual deixa de valer (o que a pessoa já mandou continua guardado).' : '')}
      ${valido && !encerrada ? botao('compartilharLinkFicha', FO.urlDoLink(f.id, p) ? 'Copiar / WhatsApp' : 'Mandar de novo', { id: f.id, pessoa: p }, 'secundario pequeno') : ''}</li>`;
  }).join('');
  return `<div class="cartao" data-ficha-online="${f.id}">${titulo}
    ${encerrada ? `<div class="alerta aviso">A ficha ${f.documentos_no_contrato ? 'já virou contrato' : `está "${esc(f.situacao)}"`}, mas ainda há link valendo: o que a pessoa mandar por ele cai na pasta da ficha. ${botao('encerrarLinksDaFicha', 'Encerrar os links', { id: f.id }, 'pequeno')}</div>` : ''}
    <p class="suave">Cada pessoa recebe um link só dela, que vale ${7} dias: preenche os dados, manda os documentos e, depois, a ficha assinada (gov.br ou à mão). O que ela manda só entra na ficha quando vocês conferem. Por segurança, o link só aparece na hora em que é gerado: copie e mande na hora (o e-mail de envio da ficha, mandado logo depois, também leva o link). "Mandar de novo" gera outro endereço com a mesma validade, e o que a pessoa já tem continua valendo; "Gerar novo link" começa outro prazo de 7 dias, e o anterior deixa de valer.</p>
    <ul style="padding-left:18px">${linhas}</ul><div data-respostas-link></div><p class="suave" data-aviso-aparelho></p></div>`;
}

/** Depois de desenhar a página da ficha: busca na nuvem a situação de cada link (e o que foi mandado). */
export async function ligarFichaOnline(raiz) {
  ligarTermoReserva(raiz).catch((e) => console.warn('termo da reserva', e));
  const painel = raiz.querySelector('[data-alertas-ficha-online]');
  if (painel && E.nuvem) await avisosDoPainel(painel).catch(() => {});
  const caixa = raiz.querySelector('[data-ficha-online]');
  if (!caixa || !E.nuvem) return;
  linhaDoAvisoNoAparelho(caixa.querySelector('[data-aviso-aparelho]')).catch(() => {});
  // desenha na hora com a última lista guardada (se houver) e de novo quando a da nuvem chegar (se for outra)
  const guardada = FO.linksGuardados(Number(caixa.dataset.fichaOnline));
  if (guardada) desenharLinksDaFicha(caixa, guardada, false);
  let links;
  try { links = await FO.linksRecentes(Number(caixa.dataset.fichaOnline)); } catch (e) { const r = caixa.querySelector('[data-respostas-link]'); if (r && !guardada) r.innerHTML = `<p class="suave">Não foi possível ler as respostas da nuvem: ${esc(e.message)}</p>`; return; }
  if (!caixa.isConnected) return;
  if (links !== guardada) desenharLinksDaFicha(caixa, links, true);
  else marcarLinksVistos(Number(caixa.dataset.fichaOnline), links);
  // documentos que chegaram pelo link desde a última vez: a lista da pasta guardada neste aparelho fica velha; busca de novo
  const id = Number(caixa.dataset.fichaOnline);
  const total = links.reduce((n, l) => n + (l.arquivos || []).length, 0);
  if (arquivosDoLinkVistos.has(id) && arquivosDoLinkVistos.get(id) === total) return;
  const antes = arquivosDoLinkVistos.get(id);
  arquivosDoLinkVistos.set(id, total);
  const f = buscar('fichas', id);
  if (total && f && E.anexos?.esquecerLista) {
    E.anexos.esquecerLista(['arquivos', PASTA_FICHAS, f.pasta || nomePastaFicha(f)]);
    if (antes !== undefined || total) await mostrar();
  }
}
/** Quem abriu a ficha viu as novidades: o Painel para de avisar. */
function marcarLinksVistos(fichaId, links) {
  for (const l of links.filter((x) => !x.visto_em && ((x.respostas || []).length || (x.arquivos || []).length || x.desistiu_em))) FO.atualizarLinkNaNuvem({ ficha_id: fichaId, pessoa: l.pessoa, visto: true }).catch(() => {});
}
/** Situação de cada link e o que foi mandado, na caixa da ficha. ``marcar``: avisa a nuvem que as novidades foram vistas. */
function desenharLinksDaFicha(caixa, links, marcar) {
  for (const l of links) {
    const el = caixa.querySelector(`[data-situacao-link="${l.pessoa}"]`);
    if (!el) continue;
    const ultimo = (l.respostas || []).at(-1);
    el.innerHTML = `${etiqueta(TEXTO_SITUACAO_LINK[l.situacao] || l.situacao, COR_LINK[l.situacao] || 'neutra')}
      <span class="suave">${ultimo ? ` · dados enviados em ${C.dataHoraBr(ultimo.em)}` : ''}${(l.arquivos || []).filter((a) => !a.apagado_em).length ? ` · ${l.arquivos.filter((a) => !a.apagado_em).length} arquivo(s)` : ''}${l.situacao === 'Encerrado' ? '' : Date.parse(l.vence_em) < Date.now() ? ` · link venceu em ${C.dataBrDe(l.vence_em)}` : ` · link até ${C.dataBrDe(l.vence_em)}`}</span>`;
  }
  caixa._links = links;
  const fichaAqui = buscar('fichas', Number(caixa.dataset.fichaOnline));
  const area = caixa.querySelector('[data-respostas-link]');
  if (area && fichaAqui) {
    area.innerHTML = links.filter((l) => l.situacao !== 'Encerrado' || (l.respostas || []).length).map((l) => blocoDoLink(fichaAqui, l)).join('');
    conferirArquivosDoLink(area, fichaAqui).catch((e) => console.warn('conferência dos arquivos do link', e));
    if (marcar) marcarLinksVistos(fichaAqui.id, links);
  }
}
/** Quantos arquivos dos links de cada ficha já foram vistos nesta abertura (ficha → quantidade). */
const arquivosDoLinkVistos = new Map();

/** Linha "Avisos neste aparelho" (celular ou computador): ligar ou desligar o aviso quando chega algo pelos links. */
async function linhaDoAvisoNoAparelho(el) {
  if (!el) return;
  const e = await FO.estadoDoAviso();
  if (!e.possivel) { el.innerHTML = '🔔 Aviso no celular: abra pelo aplicativo instalado (no iPhone: Compartilhar → Adicionar à Tela de Início).'; return; }
  if (!e.ligadoNaNuvem) { el.innerHTML = '🔔 Aviso no celular: ainda não ligado na nuvem (o administrador cadastra as chaves; o Painel e o e-mail continuam avisando).'; return; }
  el.innerHTML = e.ligadoAqui
    ? `🔔 Este aparelho recebe aviso quando chega algo pelos links. ${botao('testarAvisoFicha', 'Testar o aviso', {}, 'mini')} ${botao('desligarAvisoFicha', 'Desligar neste aparelho', {}, 'secundario mini')}`
    : `🔔 Receber aviso neste aparelho quando chegar algo pelos links? ${botao('ligarAvisoFicha', 'Ligar', {}, 'mini')}${e.negado ? ' <span class="suave">(as notificações deste site estão bloqueadas no navegador)</span>' : ''}`;
}

/** Valor de um campo do link para mostrar (dinheiro em reais, datas, sim/não). */
function valorDoCampo(c, v) {
  if (v === null || v === undefined || v === '') return '<span class="suave">-</span>';
  if (c.tipo === 'dinheiro') return reais(v);
  if (c.tipo === 'data') return dataBr(v);
  if (c.tipo === 'mes') return C.compBr(v);
  if (c.tipo === 'simnao') return v ? 'Sim' : 'Não';
  return esc(v).replace(/\n/g, '<br>');
}

/** Dados do último envio que diferem da ficha: [{ campo, na_ficha, enviado }]. */
function diferencasDoEnvio(f, l) {
  const ultimo = (l.respostas || []).at(-1);
  if (!ultimo) return [];
  return (l.formulario || []).filter((c) => c.nome && ultimo.valores[c.nome] !== null && ultimo.valores[c.nome] !== undefined
    && String(ultimo.valores[c.nome]) !== String(f[c.nome] ?? '')).map((c) => ({ campo: c, na_ficha: f[c.nome], enviado: ultimo.valores[c.nome] }));
}

/** O que a pessoa mandou pelo link: desistência, dados (com o que muda na ficha), documentos (com a conferência) e as ações. */
function blocoDoLink(f, l) {
  const p = l.pessoa;
  const nome = FO.nomeDaPessoa(f, p);
  const ultimo = (l.respostas || []).at(-1);
  const guardado = (f.links_ficha || {})[p] || {};
  const trazido = ultimo && guardado.trazido_em === ultimo.em;
  const partes = [];
  if (l.situacao === 'Desistiu' && p === 'interessado' && !R.fichaSemContrato(f)) {
    partes.push(`<div class="alerta perigo"><b>${esc(nome)} avisou pelo link, em ${C.dataHoraBr(l.desistiu_em)}, que não vai seguir com a análise.</b> Registre com "Desistiu antes de assinar"${f.reserva_valor > 0 ? (() => { const dv = R.devolucaoDaReserva(f, { data: C.dataDeBrasilia(l.desistiu_em) || null }); return dv.integral ? ` e devolva a reserva de ${reais(f.reserva_valor)} por inteiro` : dv.devolver === 0 ? ` (a reserva de ${reais(f.reserva_valor)} fica com a empresa: ${esc(dv.motivo)})` : ` e devolva ${reais(dv.devolver)} da reserva de ${reais(f.reserva_valor)} (${esc(dv.motivo)})`; })() : ''}.</div><p>${botaoDesistencia(f)}</p>`);
  }
  if (ultimo && !trazido) {
    const dif = diferencasDoEnvio(f, l);
    // o que a pessoa mudou do que já tínhamos no sistema e foi no link (dono, 25/11/2026: "Já temos: … corrija se mudou")
    const corrigiu = new Set(Array.isArray(ultimo.corrigiu) ? ultimo.corrigiu : []);
    const ja = ultimo.ja_tinhamos || {};
    const campoDe = (n) => (l.formulario || []).find((c) => c.nome === n) || { nome: n, rotulo: n, tipo: 'texto' };
    const marca = (x) => (corrigiu.has(x.campo.nome) ? ` ${etiqueta('mudou o que tínhamos', 'aviso')}` : '');
    const resumoCorrigiu = !Array.isArray(ultimo.corrigiu) ? ''
      : `<p class="suave">${corrigiu.size ? `<b>Mudou do que já tínhamos:</b> ${[...corrigiu].map((n) => `${esc(campoDe(n).rotulo)} (tínhamos ${valorDoCampo(campoDe(n), ja[n])})`).join('; ')}.` : 'Confirmou o que já tínhamos (não mudou nenhum dado que o link mostrou preenchido).'}</p>`;
    partes.push(`<p><b>Dados enviados em ${C.dataHoraBr(ultimo.em)}</b> <span class="suave">(com a declaração marcada)</span></p>${resumoCorrigiu}
      ${dif.length ? `<table><tr><th>Campo</th><th>Na ficha</th><th>Enviado</th></tr>${dif.map((x) => `<tr><td>${esc(x.campo.rotulo)}${marca(x)}</td><td>${valorDoCampo(x.campo, x.na_ficha)}</td><td><b>${valorDoCampo(x.campo, x.enviado)}</b></td></tr>`).join('')}</table>` : '<p class="suave">Os dados enviados já estão na ficha.</p>'}
      <p class="acoes">${botao('trazerRespostaFicha', dif.length ? 'Trazer para a ficha…' : 'Marcar como conferido…', { id: f.id, pessoa: p }, 'pequeno')}</p>`);
  } else if (ultimo) partes.push(`<p class="suave">Dados enviados em ${C.dataHoraBr(ultimo.em)} já trazidos para a ficha.</p>`);
  // correções feitas pela pessoa (decisão do dono de 2026-11-24): cada envio guarda os campos que mudaram
  const rotulo = (n) => ((l.formulario || []).find((c) => c.nome === n) || {}).rotulo || n;
  const correcoes = (l.respostas || []).filter((x) => Array.isArray(x.mudou));
  if (correcoes.length) partes.push(`<details><summary class="suave">${correcoes.length} correção(ões) dos dados pela pessoa</summary><ul style="padding-left:18px">${correcoes.map((x) => `<li>${C.dataHoraBr(x.em)}: ${x.mudou.length ? esc(x.mudou.map(rotulo).join(', ')) : 'mandou de novo, sem mudança'}</li>`).join('')}</ul></details>`);
  const ativos = (l.arquivos || []).filter((a) => !a.apagado_em);
  const apagados = (l.arquivos || []).filter((a) => a.apagado_em);
  if (ativos.length) {
    partes.push(`<p><b>Documentos mandados pelo link</b> <span class="suave">(estão na pasta da ficha, abaixo; a conferência olha por dentro de cada arquivo)</span></p>
      <ul style="padding-left:18px">${ativos.map((a) => `<li data-conferir="${esc(a.arquivo)}" data-nome-pessoa="${esc(nome)}" data-documento="${esc(a.documento)}" data-pessoa="${esc(p)}">${esc(a.documento)}: <a href="#" data-acao="abrirArquivo" data-escopo="ficha" data-id="${f.id}" data-nome="${esc(a.arquivo)}">📎 ${esc(a.nome_original || a.arquivo)}</a> <span class="suave">${C.dataHoraBr(a.em)}</span> <span data-sinais class="suave">conferindo…</span></li>`).join('')}</ul>`);
  }
  if (apagados.length) {
    const novo = (n) => (l.arquivos.find((x) => x.arquivo === n) || {}).nome_original || n;
    partes.push(`<details><summary class="suave">${apagados.length} documento(s) trocado(s) ou apagado(s) pela pessoa</summary><ul style="padding-left:18px">${apagados.map((a) => `<li><s>${esc(a.documento)}: ${esc(a.nome_original || a.arquivo)}</s> <span class="suave">mandado em ${C.dataHoraBr(a.em)}, ${a.substituido_por ? `trocado por "${esc(novo(a.substituido_por))}"` : 'apagado'} em ${C.dataHoraBr(a.apagado_em)} (fica 30 dias na lixeira da nuvem)</span></li>`).join('')}</ul></details>`);
  }
  if (l.faltando && l.faltando.length && l.situacao === 'Falta documento') partes.push(`<p class="suave">Pedido à pessoa: ${esc(l.faltando.join('; '))}.</p>`);
  const ativo = !['Encerrado', 'Desistiu'].includes(l.situacao) && !R.fichaSemContrato(f) && !f.documentos_no_contrato;
  if (ativo && (ultimo || (l.arquivos || []).length)) {
    // mandou os dados: em análise, a pessoa não muda mais nada até vocês devolverem (decisão do dono, 25/11/2026)
    const devolver = botao('liberarCorrecaoFicha', 'Deixar a pessoa corrigir', { id: f.id, pessoa: p }, 'secundario mini', `Devolver a ficha para ${nome} conferir? O link volta com os dados e os documentos preenchidos (e o que a ficha tem agora), para ela corrigir e enviar de novo.`);
    partes.push(l.conferido_em
      ? `<p class="suave">${etiqueta('✓ conferido', 'ok')} em ${C.dataHoraBr(l.conferido_em)}: a pessoa não troca mais dados nem documentos (só manda documento novo). ${devolver}</p>`
      : l.em_analise_em ? `<p class="suave">${etiqueta('em análise', 'info')} desde ${C.dataHoraBr(l.em_analise_em)}: a pessoa mandou os dados e não troca mais nada pelo link (só manda documento novo) até vocês devolverem. ${devolver}</p>`
        : `<p class="suave">Antes de mandar os dados${l.devolvido_em ? ` (ficha devolvida em ${C.dataHoraBr(l.devolvido_em)})` : ''}, a pessoa pode trocar ou apagar o documento mandado por engano. Depois de mandar, fica em análise. Cada mudança avisa vocês e fica registrada.</p>`);
  }
  if (ativo) {
    partes.push(`<p class="acoes">${botao('pedirDocumentoFicha', 'Pedir o que falta', { id: f.id, pessoa: p })}
      ${botao('mandarAssinarFicha', 'Mandar a ficha para assinar', { id: f.id, pessoa: p }, 'secundario pequeno', `Gerar a ficha em PDF com os dados de agora e pedir a assinatura de ${nome} pelo link?`)}
      ${botao('lembrarFicha', 'Lembrar', { id: f.id, pessoa: p })}
      ${botao('encerrarLinkFicha', 'Encerrar o link', { id: f.id, pessoa: p }, 'secundario pequeno', `Encerrar o link de ${nome}? A pessoa não consegue mais abrir nem mandar nada (o que já mandou continua guardado).`)}</p>`);
  }
  if (!partes.length) return '';
  return `<div class="cartao" style="margin:8px 0"><h3>${esc(nome)}${p === 'interessado' ? '' : ' (fiador)'}</h3>${partes.join('')}</div>`;
}

/**
 * Conferência dos documentos que chegaram pelo link (programa que fez o PDF, assinatura). Na primeira vez, olha o arquivo
 * como chegou, guarda o resultado na ficha (`conferencias_link`, por nome do arquivo) e só então compacta o arquivo no lugar,
 * com o mesmo nome (compactar.js; decisão do dono em 2026-11-16: compactar depois do envio da pessoa). Das outras vezes,
 * mostra o resultado guardado (o arquivo compactado não tem mais o que a conferência olha).
 * Segurança 44 (mutirão 3000): a conferência guardada leva o resumo SHA-256 do arquivo conferido, quem conferiu e quando
 * (`CP.registroDaConferencia`), e a compactação guarda o resumo do arquivo novo (`R.registrarCompactacaoDoLink`). A cada
 * abertura o arquivo é lido e o resumo de agora decide (`CP.situacaoDaConferencia`): o mesmo arquivo é conferido de novo
 * (não depende do que está gravado), o compactado mostra a conferência guardada, e outro arquivo avisa que mudou.
 */
const conferidos = new Map(); // "ficha|arquivo" → { estado, r (o que mostrar), reg (o guardado) } nesta abertura
// uma de cada vez: a ficha é desenhada duas vezes seguidas (lista guardada e a da nuvem) e a conferência não pode correr dobrada
let filaConferencia = Promise.resolve();
function conferirArquivosDoLink(area, f) {
  const vez = filaConferencia.then(() => conferirEGuardar(area, f));
  filaConferencia = vez.catch(() => {});
  return vez;
}
async function conferirEGuardar(area, f) {
  const itens = [...area.querySelectorAll('[data-conferir]')];
  if (!itens.length) return;
  const pasta = await pastaDoEscopo('ficha', f.id, false);
  const guardadas = (buscar('fichas', f.id) || f).conferencias_link || {}; // a de agora (a da tela pode ser de antes)
  const novas = {};
  for (const li of itens) {
    const nome = li.dataset.conferir;
    const chave = `${f.id}|${nome}`;
    if (!conferidos.has(chave)) {
      try {
        const bytes = new Uint8Array(await (await S.abrirArquivo(pasta, nome)).arrayBuffer());
        const sha256 = await CP.resumoDoArquivo(bytes);
        const g = guardadas[nome];
        const estado = CP.situacaoDaConferencia(g, sha256);
        // o arquivo conferido (ou um que mudou) é olhado de novo; o compactado e o antigo (sem resumo) mostram o guardado
        const r = ['antiga', 'compactado'].includes(estado) ? g : await CP.conferirArquivo(bytes);
        let reg = g || null;
        if (estado === 'nova' && opera()) {
          reg = CP.registroDaConferencia(r, { sha256, por: login(), nome: E.usuario && E.usuario.nome });
          novas[nome] = reg;
        }
        // ficha assinada: igual ao PDF que o sistema pôs no link = a ficha sem assinar
        const assinada = /assinada/.test(li.dataset.documento || '');
        const doLink = (((buscar('fichas', f.id) || f).links_ficha || {})[li.dataset.pessoa] || {}).pdf_sha256;
        const igualAoPdf = assinada && !!doLink && (doLink === sha256 || !!(g && doLink === g.sha256));
        conferidos.set(chave, { estado, r, reg, assinada, igualAoPdf });
      } catch { conferidos.set(chave, null); }
    }
    desenharConferencia(li, f, conferidos.get(chave));
  }
  if (!Object.keys(novas).length) return;
  await alterar((db) => R.guardarConferenciasDoLink(db, f.id, novas, login()));
  if (R.regra('compactar_anexos')) await compactarDoLink(pasta, f.id, Object.keys(novas));
}

/** Escreve na linha do documento o resultado da conferência e o registro (quem conferiu, quando, se o arquivo mudou). */
function desenharConferencia(li, f, c) {
  const alvo = li.querySelector('[data-sinais]');
  if (!alvo) return;
  alvo.className = '';
  // arquivo que mudou: também o que a conferência guardada viu no de antes (trocar um PDF montado por outro não apaga o alerta)
  const antes = c && c.estado === 'mudou' && c.reg ? `<br><span class="suave"><b>No arquivo conferido antes:</b></span><br>${sinaisHtml(c.reg, li.dataset.nomePessoa)}` : '';
  alvo.innerHTML = c ? `${registroHtml(f, li.dataset.conferir, c)}${avisoDaAssinada(c)}${sinaisHtml(c.r, li.dataset.nomePessoa)}${antes}` : '<span class="suave">não foi possível conferir o arquivo</span>';
}

/**
 * Ficha assinada que chegou pelo link: é o mesmo PDF que o sistema pôs no link (não foi assinada) ou não tem assinatura
 * digital (pode ter sido assinada à mão: confira). Ex.: o interessado baixou a ficha e mandou de volta sem assinar.
 */
function avisoDaAssinada(c) {
  if (!c || !c.assinada) return '';
  if (c.igualAoPdf) return `${etiqueta('⚠ é a ficha sem assinar', 'perigo')} <span class="suave">o arquivo é igual ao PDF que o sistema pôs no link: peça a ficha assinada</span><br>`;
  const assinaturas = c.r && Array.isArray(c.r.assinaturas) ? c.r.assinaturas : [];
  return assinaturas.length ? '' : `${etiqueta('sem assinatura digital', 'aviso')} <span class="suave">confira se foi assinada à mão</span><br>`;
}

/** "17/11/2026 14:05" de um instante ISO. */
const quandoBr = (iso) => C.dataHoraBr(iso).slice(0, 17).replace(', ', ' ');

/** Linha do registro: "conferido por Fulano em 17/11/2026 14:05", a compactação depois, ou o aviso de arquivo que mudou. */
function registroHtml(f, nome, { estado, reg }) {
  if (!reg) return estado === 'nova' ? '<span class="suave">conferido agora (seu usuário só consulta: a conferência não fica guardada)</span><br>' : '';
  const quem = reg.conferido_por_nome || reg.conferido_por;
  const porTexto = `conferido${quem ? ` por ${quem}` : ''}${reg.conferido_em ? ` em ${quandoBr(reg.conferido_em)}` : ''}`;
  const por = esc(porTexto);
  if (estado === 'mudou') {
    return `${etiqueta('⚠ o arquivo mudou depois da conferência', 'perigo')} <span class="suave">${por}${reg.compactado_em ? ` (compactado em ${quandoBr(reg.compactado_em)})` : ''}; o arquivo de hoje não é o que foi conferido, e a conferência guardada não vale para ele. Abaixo, o que se vê no arquivo de agora e no de antes.</span>
      ${opera() ? botao('conferirDeNovoFicha', 'Conferir de novo', { id: f.id, nome }, 'secundario mini', `Guardar a conferência do arquivo de agora no lugar da antiga (de ${quandoBr(reg.conferido_em)})?`) : ''}<br>`;
  }
  if (estado === 'antiga') return `<span class="suave">${por} (conferência de antes do registro do arquivo: não dá para saber se o arquivo mudou depois)</span><br>`;
  const compactado = estado === 'compactado' ? ` · compactado depois${reg.compactado_em ? ` em ${quandoBr(reg.compactado_em)}` : ''} (o resultado abaixo é o do arquivo como chegou)` : '';
  return `${etiqueta(`✓ ${porTexto}`, 'ok')} <span class="suave">${compactado}</span><br>`;
}

/**
 * Compacta no lugar (mesmo nome) os documentos do link já conferidos. Ex.: foto do RG de 4 MB → ~400 KB.
 * Antes de trocar cada arquivo, guarda na conferência o resumo do compactado (sem isso a ficha acusaria "o arquivo mudou").
 */
async function compactarDoLink(pasta, fichaId, nomes) {
  const prontos = [];
  for (const nome of nomes) {
    try {
      const c = await CPT.compactarAnexo(await S.lerConteudo(await pasta.getFileHandle(nome)), { manterNome: true });
      if (c.mudou) prontos.push({ nome, c, sha256: await CP.resumoDoArquivo(new Uint8Array(await c.arquivo.arrayBuffer())) });
    } catch (e) { console.warn(`Compactar "${nome}" da ficha: ${e.message}`); }
  }
  if (!prontos.length) return;
  const em = new Date().toISOString();
  await alterar((db) => R.registrarCompactacaoDoLink(db, fichaId, Object.fromEntries(prontos.map((p) => [p.nome, p.sha256])), login(), em));
  let antes = 0; let depois = 0; let n = 0;
  for (const { nome, c, sha256 } of prontos) {
    try {
      await S.escreverTexto(pasta, nome, c.arquivo);
      antes += c.antes; depois += c.depois; n += 1;
      const vista = conferidos.get(`${fichaId}|${nome}`);
      if (vista && vista.reg) conferidos.set(`${fichaId}|${nome}`, { ...vista, estado: 'compactado', reg: CP.comCompactacao(vista.reg, sha256, em) });
    } catch (e) { console.warn(`Compactar "${nome}" da ficha: ${e.message}`); }
  }
  if (n) aviso(`${n} documento(s) do link compactado(s) depois da conferência: de ${tamanhoMb(antes)} para ${tamanhoMb(depois)}.`, 'info');
}
const tamanhoMb = (b) => `${(b / 1048576).toFixed(1).replace('.', ',')} MB`;

/** Sinais da conferência de um arquivo: alertas (editor), atenção, informação e as assinaturas (com o nome da ficha). */
function sinaisHtml(conferencia, nomePessoa) {
  // a guardada vem do banco: sem as listas (gravação antiga ou mexida), mostra como vazia em vez de quebrar a tela
  const r = { ...conferencia, sinais: Array.isArray(conferencia && conferencia.sinais) ? conferencia.sinais : [], assinaturas: Array.isArray(conferencia && conferencia.assinaturas) ? conferencia.assinaturas : [] };
  const cor = { alerta: 'perigo', atencao: 'aviso', info: 'neutra' };
  const titulo = { alerta: '⚠ possível montagem', atencao: 'atenção', info: 'impresso de página' };
  const out = r.sinais.map((s) => `<span class="etiqueta ${cor[s.nivel]}" title="${esc(s.texto)}">${titulo[s.nivel]}</span> <span class="suave">${esc(s.texto)}</span>`);
  for (const a of r.assinaturas) {
    const bate = CP.mesmoNome(a.nome, nomePessoa);
    out.push(`${etiqueta(`✓ assinado${a.govbr ? ' pelo gov.br' : a.icp ? ' (ICP-Brasil)' : ''}`, bate ? 'ok' : 'aviso')} <span class="suave">por ${esc(a.nome || 'nome não lido')}${a.data ? ` em ${dataBr(a.data.slice(0, 10))}` : ''}${bate ? '' : ` · o nome não bate com a ficha (${esc(nomePessoa)})`}</span>`);
  }
  if (r.assinaturas.length) out.push('<span class="suave">confirme a assinatura em validar.iti.gov.br</span>');
  if (!r.sinais.length) out.push(`<span class="suave">nenhum sinal de edição encontrado${r.programa ? ` (feito em: ${esc(r.programa)})` : ''}: isso não prova que é verdadeiro, confira com a fonte</span>`);
  return out.join('<br>');
}

/** Painel: o que chegou pelos links (ainda não visto), link sem resposta há dias e link vencido sem resposta. */
async function avisosDoPainel(el) {
  // na hora com a lista guardada; a da nuvem (se a guardada passou de um minuto e meio) troca quando chegar
  const guardada = FO.linksGuardados();
  if (guardada) desenharAvisosDoPainel(el, guardada);
  const links = await FO.linksRecentes();
  if (links !== guardada && el.isConnected) desenharAvisosDoPainel(el, links);
  encerrarLinksSobrando(links);
}

/**
 * Link ainda valendo de ficha reprovada, desistida, excluída ou que já virou contrato (decisão tomada sem internet, ou em
 * outro aparelho que não encerrou): encerra na nuvem, uma vez por abertura (mutirão 19/11, entrada-022).
 */
const linksVarridos = new Set();
function encerrarLinksSobrando(links) {
  const agora = new Date().toISOString();
  const porFicha = new Map();
  for (const l of links || []) {
    if (l.situacao === 'Encerrado' || !(String(l.vence_em) > agora)) continue;
    const f = buscar('fichas', l.ficha_id);
    if (f && !R.fichaSemContrato(f) && !f.documentos_no_contrato) continue;
    const k = `${l.ficha_id}|${l.pessoa}`;
    if (linksVarridos.has(k)) continue;
    linksVarridos.add(k);
    porFicha.set(l.ficha_id, [...(porFicha.get(l.ficha_id) || []), l.pessoa]);
  }
  for (const [id, pessoas] of porFicha) encerrarLinksDaFicha(id, pessoas).catch((e) => console.warn('encerrar os links da ficha', e));
}
function desenharAvisosDoPainel(el, links) {
  const agora = Date.now();
  const dias = R.regra('dias_ficha_parada');
  const linhas = [];
  for (const l of links) {
    const f = buscar('fichas', l.ficha_id);
    if (!f || l.situacao === 'Encerrado' || f.documentos_no_contrato) continue;
    const nome = esc(l.nome || FO.nomeDaPessoa(f, l.pessoa));
    const ir = `<a href="#/ficha/${f.id}">${nome}${l.pessoa === 'interessado' ? '' : ' (fiador)'}</a>`;
    if (l.situacao === 'Desistiu' && !R.fichaSemContrato(f)) { linhas.push(`${ir} avisou pelo link que não vai seguir: registre a desistência${f.reserva_valor > 0 ? ' e a devolução da reserva' : ''}`); continue; }
    if (R.fichaSemContrato(f)) continue;
    const novo = !l.visto_em && (l.ultimo_envio || l.arquivos);
    const esperando = (!l.ultimo_envio && !l.arquivos) || ['Falta documento', 'Assinar'].includes(l.situacao);
    // o texto vem da novidade mais recente: a ficha assinada, um documento ou os dados
    const docMaisNovo = l.arquivos && (!l.ultimo_envio || (l.ultimo_arquivo && l.ultimo_arquivo > l.ultimo_envio));
    const apagouPorUltimo = l.ultimo_apagado && l.ultimo_apagado >= (l.ultimo_arquivo || '') && l.ultimo_apagado >= (l.ultimo_envio || '');
    if (novo || (!l.visto_em && apagouPorUltimo)) linhas.push(`${ir} ${apagouPorUltimo ? 'trocou ou apagou um documento pelo link' : l.situacao === 'Assinada' ? 'mandou a ficha assinada' : docMaisNovo ? 'mandou documentos pelo link' : 'mandou dados pelo link'}: conferir`);
    else if (esperando) {
      const vencido = Date.parse(l.vence_em) < agora;
      // conta desde a última coisa feita: o link, o pedido da equipe (falta documento, assinar) ou o lembrete
      const lembrado = ((f.links_ficha || {})[l.pessoa] || {}).lembrado_em;
      const desde = Math.max(...[l.criado_em, ['Falta documento', 'Assinar'].includes(l.situacao) ? l.mudou_em : null, lembrado].filter(Boolean).map(Date.parse));
      const parado = Number.isFinite(desde) ? Math.floor((agora - desde) / 86400000) : 0;
      const oque = l.situacao === 'Falta documento' ? 'pedido de documento sem resposta' : l.situacao === 'Assinar' ? 'ficha para assinar sem resposta' : 'link sem resposta';
      if (vencido) linhas.push(`${ir}: o link venceu (${oque}; gere um novo na ficha)`);
      else if (parado >= dias) linhas.push(`${ir}: ${oque} há ${parado} dia(s) ${botao('lembrarFicha', 'Lembrar', { id: f.id, pessoa: l.pessoa }, 'secundario mini')}`);
    }
  }
  el.innerHTML = linhas.length ? `<div class="alerta info"><b>Ficha pela internet:</b> ${linhas.join('; ')}.</div>` : '';
}

/** Janela com o link: copiar, WhatsApp (com o texto pronto) e o lembrete do e-mail. ``lembrete``: texto de lembrar quem não respondeu. */
async function janelaDoLink(f, pessoa, link, { lembrete = false, faltando = [] } = {}) {
  const tel = FO.telefoneWhatsapp(f, pessoa);
  const texto = FO.textoWhatsapp(f, pessoa, link, { lembrete, faltando });
  await janela({
    titulo: `Link da ficha: ${FO.nomeDaPessoa(f, pessoa)}`, sim: 'Fechar', nao: 'Voltar',
    // fora do horário comercial: o aviso, como nos outros WhatsApp ao inquilino (pacote de 06/12/2026)
    html: `${avisoForaDoHorario()}<p>Vale até <b>${C.dataBrDe(link.vence_em)}</b>. É só desta pessoa: não publique.</p>
      <p class="texto-aviso"><b>Copie agora:</b> por segurança, este link não fica guardado no sistema. Para mandar de novo depois, o sistema gera outro endereço com a mesma validade (e este continua valendo).</p>
      <p><textarea rows="5" readonly data-texto-link style="width:100%">${esc(texto)}</textarea></p>
      <p class="acoes"><button type="button" class="secundario pequeno" data-copiar-link>Copiar a mensagem</button>
      ${tel ? `<a class="botao pequeno" target="_blank" rel="noopener noreferrer" href="https://wa.me/${tel}" data-abrir-zap>Copiar e abrir o WhatsApp</a>` : '<span class="suave">Sem telefone cadastrado para o WhatsApp.</span>'}</p>
      ${tel ? '<p class="suave">O WhatsApp abre a conversa com a pessoa: é só colar a mensagem lá (o link não vai no endereço da página, que fica no histórico do navegador).</p>' : ''}
      ${pessoa === 'interessado' && !lembrete ? '<p class="suave">O e-mail "Envio de ficha cadastral", mandado agora, já leva este link (e o do fiador, se houver).</p>' : ''}`,
    ligar: (dlg) => {
      const copiar = async () => { try { await navigator.clipboard.writeText(dlg.querySelector('[data-texto-link]').value); return true; } catch { dlg.querySelector('[data-texto-link]').select(); return false; } };
      dlg.querySelector('[data-copiar-link]').addEventListener('click', async (ev) => { if (await copiar()) ev.target.textContent = 'Copiado ✓'; });
      const zap = dlg.querySelector('[data-abrir-zap]');
      if (zap) zap.addEventListener('click', () => { copiar(); });
    },
  });
}

/** Botão "Aprovar" da página da ficha (operador ou administrador). */
export const ACOES_FICHAS = {
  /** Documento do link que mudou depois da conferência: tira a guardada e confere (e guarda) o arquivo de agora. */
  async conferirDeNovoFicha({ id, nome }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário só consulta: não pode conferir de novo.');
    await alterar((db) => R.refazerConferenciaDoLink(db, Number(id), nome, login()));
    conferidos.delete(`${Number(id)}|${nome}`);
    await mostrar();
  },
  /** Cria o link da pessoa na nuvem (com a ficha em PDF para baixar), guarda na ficha e mostra para copiar ou mandar. */
  async gerarLinkFicha({ id, pessoa }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário não pode gerar o link da ficha.');
    if (!E.nuvem) throw new C.ErroUsuario('A ficha pela internet só funciona no sistema na nuvem.');
    const f = buscar('fichas', id);
    if (!f || !FO.pessoasDaFicha(f).includes(pessoa)) throw new C.ErroUsuario('Ficha ou pessoa não encontrada.');
    const link = await novoLinkDaFicha(f, pessoa);
    await mostrar();
    await janelaDoLink(buscar('fichas', id), pessoa, link);
  },
  /** Traz para a ficha os dados do último envio pelo link (só os preenchidos) e marca os documentos recebidos. */
  async trazerRespostaFicha({ id, pessoa }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário não pode mudar a ficha.');
    const f = buscar('fichas', id);
    const l = (await FO.linksNaNuvem(id)).find((x) => x.pessoa === pessoa);
    const ultimo = l && (l.respostas || []).at(-1);
    if (!f || !ultimo) throw new C.ErroUsuario('Não há dados enviados por este link.');
    const sugestao = FO.dadosParaFicha(f, l);
    const dif = diferencasDoEnvio(f, l);
    const marcas = [['doc_ficha', 'Ficha cadastral assinada'], ['doc_pessoais', 'Documentos pessoais'], ['doc_renda', 'Comprovante de renda'], ['doc_residencia', 'Comprovante de residência']]
      .filter(([k]) => sugestao[k] && !f[k]);
    // a equipe escolhe: cada dado que muda (desmarque o que a ficha já tem certo) e as marcas de documento recebido
    const resp = await janela({
      titulo: `Trazer para a ficha: ${FO.nomeDaPessoa(f, pessoa)}`, sim: 'Trazer os marcados',
      html: `${dif.length ? `<p><b>Dados</b> (desmarque o que a ficha já tem certo; o que não passou na conferência vem desmarcado):</p>${dif.map((x) => {
        const erro = FO.problemaDoEnviado(x.campo, x.enviado);
        return `<p><label class="check"><input type="checkbox" name="campo" value="${esc(x.campo.nome)}"${erro ? '' : ' checked'}> ${esc(x.campo.rotulo)}: ${valorDoCampo(x.campo, x.na_ficha)} → <b>${valorDoCampo(x.campo, x.enviado)}</b></label>${erro ? `<br>${etiqueta(erro, 'perigo')}` : ''}</p>`;
      }).join('')}` : '<p>Os dados enviados já estão na ficha.</p>'}
        ${marcas.length ? `<p><b>Marcar como recebido</b> (só o que está completo e conferido; veja os avisos de cada documento):</p>${marcas.map(([k, t]) => `<p><label class="check"><input type="checkbox" name="marca" value="${k}"> ${esc(t)}</label></p>`).join('')}` : ''}`,
    });
    if (!resp) return;
    const campos = new Set(resp.campo || []);
    const tipos = Object.fromEntries((l.formulario || []).filter((c) => c.nome).map((c) => [c.nome, c]));
    const ruins = [...campos].filter((k) => tipos[k] && FO.problemaDoEnviado(tipos[k], sugestao[k]));
    if (ruins.length) throw new C.ErroUsuario(`Não passa na conferência: ${ruins.map((k) => `${tipos[k].rotulo} (${FO.problemaDoEnviado(tipos[k], sugestao[k])})`).join('; ')}. Desmarque, ou peça à pessoa para corrigir no link.`);
    const dados = Object.fromEntries([...Object.entries(sugestao).filter(([k]) => campos.has(k)).map(([k, v]) => [k, FO.formatarEnviado(tipos[k], v)]), ...(resp.marca || []).map((k) => [k, true])]);
    await alterar((db) => {
      const atual = R.buscar(db, 'fichas', f.id);
      const links = { ...(atual.links_ficha || {}) };
      links[pessoa] = { ...(links[pessoa] || {}), trazido_em: ultimo.em };
      R.atualizar(db, 'fichas', f.id, { ...dados, links_ficha: links }, login(), `Dados enviados pelo link por ${FO.nomeDaPessoa(f, pessoa)} trazidos para a ficha`);
    });
    // conferido: a pessoa não troca mais o que mandou (decisão do dono de 2026-11-24); "Deixar a pessoa corrigir" volta atrás
    FO.atualizarLinkNaNuvem({ ficha_id: f.id, pessoa, visto: true, conferido: true }).catch(() => {});
    aviso(`Dados de ${FO.nomeDaPessoa(f, pessoa)} trazidos para a ficha. Confira e, se estiver tudo certo, mande a ficha para assinar.`);
    await mostrar();
  },
  /** A pessoa volta a poder corrigir os dados e trocar ou apagar documentos pelo link. */
  async liberarCorrecaoFicha({ id, pessoa }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário não pode mudar o link.');
    // o link volta com o que a ficha tem agora ("Já temos"), pelo formulário gravado no link
    const f = buscar('fichas', id);
    const l = f && (await FO.linksNaNuvem(id)).find((x) => x.pessoa === pessoa);
    const valores = f && l && Array.isArray(l.formulario) ? FO.valoresDoLink(d(), f, pessoa, l.formulario) : undefined;
    await FO.atualizarLinkNaNuvem({ ficha_id: Number(id), pessoa, liberar: true, ...(valores ? { valores } : {}) });
    aviso('Pronto: a ficha voltou para a pessoa conferir, com os dados e os documentos preenchidos.');
    await mostrar();
  },
  /** Marca na nuvem o que falta (a pessoa vê no link) e abre a mensagem para avisar. */
  async pedirDocumentoFicha({ id, pessoa }) {
    const f = buscar('fichas', id);
    const l = f && (await FO.linksNaNuvem(id)).find((x) => x.pessoa === pessoa);
    if (!l) throw new C.ErroUsuario('Gere o link antes.');
    const docs = FO.documentosDoLink(f, l);
    const resp = await janela({
      titulo: `O que falta: ${FO.nomeDaPessoa(f, pessoa)}`, sim: 'Pedir pelo link',
      html: `<p>A pessoa vê a lista no link e manda por lá.</p>${docs.map((t, k) => `<p><label class="check"><input type="checkbox" name="doc" value="${k}"> ${esc(t)}</label></p>`).join('')}
        <p><label>Outro (escreva)</label><textarea name="outro" rows="2"></textarea></p>`,
    });
    if (!resp) return;
    const faltando = [...(resp.doc || []).map((k) => docs[Number(k)]), ...String((resp.outro || [])[0] || '').split(/\n+/).map((x) => x.trim()).filter(Boolean)];
    if (!faltando.length) throw new C.ErroUsuario('Marque ou escreva o que falta.');
    // link vencido ou encerrado: a pessoa não veria o pedido; primeiro o link novo (ou nada é registrado)
    const novo = await linkNovoSeVencido(f, pessoa, l);
    if (novo === null) return;
    await FO.atualizarLinkNaNuvem({ ficha_id: f.id, pessoa, situacao: 'Falta documento', faltando });
    aviso('Pedido registrado no link.');
    const link = novo || (linkValido(f, pessoa) && await linkParaMandar(f, pessoa));
    if (link) await janelaDoLink(buscar('fichas', id), pessoa, link, { lembrete: true, faltando });
    await mostrar();
  },
  /** Gera a ficha em PDF com os dados de agora, guarda no link e pede a assinatura (gov.br ou à mão). */
  async mandarAssinarFicha({ id, pessoa }) {
    const f = buscar('fichas', id);
    if (!f) throw new C.ErroUsuario('Ficha não encontrada.');
    const l = (await FO.linksNaNuvem(id)).find((x) => x.pessoa === pessoa);
    if (!l) throw new C.ErroUsuario('Gere o link antes.');
    const novo = await linkNovoSeVencido(f, pessoa, l);
    if (novo === null) return;
    const pdfSha = await guardarFichaPdfNoLink(f, pessoa);
    await FO.atualizarLinkNaNuvem({ ficha_id: f.id, pessoa, situacao: 'Assinar', faltando: [] });
    await alterar((db) => {
      const links = { ...(R.buscar(db, 'fichas', f.id).links_ficha || {}) };
      links[pessoa] = { ...(links[pessoa] || {}), pdf_sha256: pdfSha };
      R.atualizar(db, 'fichas', f.id, { links_ficha: links }, login(), `Ficha de ${FO.nomeDaPessoa(f, pessoa)} mandada para assinar pelo link`);
    });
    aviso('A ficha com os dados de agora está no link para assinar.');
    const link = novo || (linkValido(buscar('fichas', id), pessoa) && await linkParaMandar(f, pessoa));
    if (link) await janelaDoLink(buscar('fichas', id), pessoa, link, { lembrete: true, faltando: ['assinar a ficha (baixe no link, assine pelo gov.br ou à mão e mande por lá)'] });
    await mostrar();
  },
  async lembrarFicha({ id, pessoa }) {
    const f = buscar('fichas', id);
    if (!f || !linkValido(f, pessoa)) throw new C.ErroUsuario('O link venceu: gere um novo na página da ficha.');
    const l = await linkParaMandar(f, pessoa);
    if (!l) return;
    await janelaDoLink(buscar('fichas', id), pessoa, l, { lembrete: true });
    // a contagem de "sem resposta" do Painel recomeça do lembrete
    await alterar((db) => {
      const links = { ...(R.buscar(db, 'fichas', f.id).links_ficha || {}) };
      links[pessoa] = { ...links[pessoa], lembrado_em: new Date().toISOString() };
      R.atualizar(db, 'fichas', f.id, { links_ficha: links }, login(), `Lembrete da ficha mandado a ${FO.nomeDaPessoa(f, pessoa)}`);
    });
    await mostrar();
  },
  async encerrarLinkFicha({ id, pessoa }) {
    const f = buscar('fichas', id);
    if (!f) throw new C.ErroUsuario('Ficha não encontrada.');
    await FO.atualizarLinkNaNuvem({ ficha_id: f.id, pessoa, situacao: 'Encerrado' });
    await alterar((db) => {
      const links = { ...(R.buscar(db, 'fichas', f.id).links_ficha || {}) };
      if (links[pessoa]) { const { url, ...resto } = links[pessoa]; links[pessoa] = { ...resto, vence_em: new Date().toISOString(), encerrado: true }; } // eslint-disable-line no-unused-vars
      R.atualizar(db, 'fichas', f.id, { links_ficha: links }, login(), `Link da ficha de ${FO.nomeDaPessoa(f, pessoa)} encerrado`);
    });
    aviso('Link encerrado.');
    await mostrar();
  },
  /** Encerra todos os links da ficha (ficha decidida ou que já virou contrato). */
  async encerrarLinksDaFicha({ id }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário só consulta: não pode encerrar os links.');
    const n = await encerrarLinksDaFicha(Number(id));
    aviso(n ? `${n} link(s) encerrado(s).` : 'Nenhum link para encerrar.');
    await mostrar();
  },
  async ligarAvisoFicha() {
    await FO.ligarAviso();
    aviso('Pronto: este aparelho avisa quando chegar algo pelos links da ficha.');
    await mostrar();
  },
  async testarAvisoFicha() {
    const r = await FO.testarAviso();
    aviso(r.ok ? `Teste enviado. ${r.mensagem}` : `O aviso não saiu. ${r.mensagem}`, r.ok ? undefined : 'aviso');
  },
  async desligarAvisoFicha() {
    await FO.desligarAviso();
    aviso('Aviso desligado neste aparelho.');
    await mostrar();
  },
  async compartilharLinkFicha({ id, pessoa }) {
    const f = buscar('fichas', id);
    if (!f || !linkValido(f, pessoa)) throw new C.ErroUsuario('O link venceu: gere um novo.');
    const l = await linkParaMandar(f, pessoa);
    if (!l) return;
    await janelaDoLink(buscar('fichas', id), pessoa, l);
    await mostrar();
  },
  /**
   * Desistência antes de assinar: pergunta a data e o motivo, leva os arquivos do contrato não assinado para a pasta da
   * ficha, grava (ficha "Desistiu", contrato cancelado) e só então apaga os originais.
   */
  async desistirAntesDeAssinar({ ficha, contrato }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário não pode registrar a desistência.');
    const contratos = R.contratosDaDesistencia(d(), { fichaId: ficha ? Number(ficha) : null, contratoId: contrato ? Number(contrato) : null });
    if (contratos.length && !podeUsuario('admin')) throw new C.ErroUsuario('Cancelar um contrato é só do administrador.');
    for (const c of contratos) { const m = R.motivoSemDesistencia(d(), c); if (m) throw new C.ErroUsuario(m); }
    const f = ficha ? buscar('fichas', ficha) : contratos[0] && contratos[0].ficha_id ? buscar('fichas', contratos[0].ficha_id) : null;
    if (!f && !contratos.length) throw new C.ErroUsuario('Ficha não encontrada.');
    const nome = f ? f.inquilino_nome : contratos[0].inquilino_nome;
    const reserva = (contratos.find((c) => c.reserva_valor > 0) || f || {}).reserva_valor || 0;
    const hoje = C.hojeIso();
    // termo de aceite da reserva: depois do prazo de arrependimento, a empresa fica com a parte combinada (conta pela data de hoje)
    const dv = f && f.aceite_reserva ? R.devolucaoDaReserva({ ...f, reserva_valor: reserva, situacao: 'Desistiu' }, { data: hoje }) : { integral: true, devolver: reserva };
    const lista = contratos.map((c) => `${esc(c.inquilino_nome)}${c.imovel_id ? ` · ${esc((buscar('imoveis', c.imovel_id) || {}).nome || '')}` : ''}`).join('; ');
    const resp = await janela({
      titulo: `Desistência de ${nome}`, sim: 'Confirmar a desistência', forte: contratos.length > 0,
      html: `<p>O interessado desistiu antes de assinar: nada segue em frente.</p><ul>
        ${contratos.length ? `<li>O contrato não assinado (${lista}) é <b>cancelado</b>: sai do sistema com os boletos ainda não pagos. Os arquivos da pasta do inquilino vão para a pasta da ficha.</li>` : ''}
        <li>A ficha fica <b>"Desistiu"</b>${reserva ? (dv.devolver === 0 ? ` e a reserva de <b>${reais(reserva)}</b> <b>fica com a empresa</b> (${esc(dv.motivo)}): nada a devolver` : ` e a reserva de <b>${reais(reserva)}</b> fica para <b>${dv.integral ? 'devolver por inteiro' : `devolver ${reais(dv.devolver)}`}</b>${dv.integral ? '' : ` (${esc(dv.motivo)}; a data abaixo decide)`}. Depois de devolver, registre a data e o comprovante em "Editar": sai o termo de devolução e quitação`) : ''}.</li>
        <li>Os documentos pessoais são apagados ${R.regra('meses_documentos_ficha')} meses depois.</li></ul>
        <p><label>Data da desistência</label><input type="date" name="data" value="${hoje}" max="${hoje}" required></p>
        <p><label>Motivo (opcional)</label><textarea name="motivo" rows="2"></textarea></p>`,
    });
    if (!resp) return;
    const data = (resp.data || [])[0] || '';
    const motivo = (resp.motivo || [])[0] || '';
    const pasta = f ? f.pasta || nomePastaFicha(f) : pastaFichaLivre({ inquilino_nome: nome, data_recebida: contratos[0].reserva_data || data });
    const pedido = { fichaId: f ? f.id : null, contratoId: contratos[0] ? contratos[0].id : null, data, motivo, pasta };
    // confere antes numa cópia (data, bloqueios): os arquivos só são copiados se a gravação vai passar
    R.desistirAntesDeAssinar(structuredClone(d()), pedido, login());
    const copia = contratos.length ? await copiarDocumentosParaFicha(contratos, pasta) : { nomes: [], apagarOriginais: async () => {} };
    let salva = null;
    await alterar((db) => { salva = R.desistirAntesDeAssinar(db, { ...pedido, arquivos: copia.nomes }, login()); });
    await copia.apagarOriginais();
    try { await encerrarLinksDaFicha(salva.id); } catch (e) { console.warn('encerrar os links da ficha', e); }
    const dvSalva = R.devolucaoDaReserva(salva);
    aviso(`Desistência registrada${contratos.length ? ' e contrato cancelado' : ''}.${!reserva ? '' : dvSalva.devolver === 0 ? ` A reserva de ${reais(reserva)} fica com a empresa, como no termo: nada a devolver.` : ` Devolva ${dvSalva.integral ? `a reserva de ${reais(reserva)}` : `${reais(dvSalva.devolver)} da reserva de ${reais(reserva)} (a empresa fica com ${reais(dvSalva.reter)}, como no termo)`} e registre a devolução na ficha.`}`);
    ir(`#/ficha/${salva.id}`);
  },
  async decidirFicha({ id, situacao }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário só consulta: não pode aprovar nem reprovar fichas.');
    if (situacao !== 'Aprovada') throw new C.ErroUsuario('Para reprovar, use "Editar" e escreva o motivo.');
    const f = buscar('fichas', id);
    if (!f || f.situacao !== 'Em análise') throw new C.ErroUsuario('Esta ficha já foi decidida (talvez por outra pessoa). Atualize a página.');
    await alterar((db) => R.atualizar(db, 'fichas', f.id, { situacao: 'Aprovada', decisao_data: C.hojeIso(), decisao_por: login() }, login(), `Ficha de ${f.inquilino_nome} aprovada`));
    aviso('Ficha aprovada. Agora faça o contrato.');
    await mostrar();
  },
  /**
   * A empresa desiste da reserva (pedido do dono, 24/11/2026): com justificativa por escrito, devolve a reserva (como na ficha
   * reprovada); sem justificativa, a lei das arras manda devolver em dobro (CC art. 418). O termo da reserva não fala nisso.
   */
  async empresaDesisteReserva({ id }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário só consulta: não pode registrar a desistência.');
    const f = buscar('fichas', id);
    if (!f || !(f.reserva_valor > 0) || R.fichaSemContrato(f)) throw new C.ErroUsuario('Esta ficha não tem reserva em aberto (talvez outra pessoa já mudou). Atualize a página.');
    const prazo = R.condicoesDaReserva(f).dias_uteis_devolucao;
    const hoje = C.hojeIso();
    const resp = await janela({
      titulo: `A empresa desiste da reserva de ${f.inquilino_nome}`, sim: 'Registrar a desistência', forte: true,
      html: `<p>Reserva de <b>${reais(f.reserva_valor)}</b> depositada em ${dataBr(f.reserva_data)}. A ficha fica encerrada e o Painel avisa a devolução, em até ${C.plural(prazo, 'dia útil', 'dias úteis')}.</p>
        <p><label class="check"><input type="radio" name="tipo" value="com" checked> <b>Com justificativa</b>: devolve a reserva, <b>${reais(f.reserva_valor)}</b> (como na ficha reprovada).</label></p>
        <p><label class="check"><input type="radio" name="tipo" value="sem"> <b>Sem justificativa</b>: pela lei das arras (Código Civil, art. 418), quem recebeu a reserva e desiste devolve <b>o dobro: ${reais(f.reserva_valor * 2)}</b>.</label></p>
        <p><label>Justificativa para o cliente (obrigatória com justificativa; vai no termo de devolução e no e-mail)</label><textarea name="externa" rows="2" placeholder="Ex.: o proprietário pediu o imóvel de volta para uso próprio."></textarea></p>
        <p><label>Justificativa interna (só no sistema; o cliente não vê)</label><textarea name="interna" rows="2" placeholder="Ex.: proprietário ligou em 07/12 pedindo o imóvel para o filho."></textarea></p>
        <p><label>Data da desistência</label><input type="date" name="data" value="${hoje}" max="${hoje}"></p>`,
    });
    if (!resp) return;
    const justificada = (resp.tipo || [])[0] !== 'sem';
    const externa = String((resp.externa || [])[0] || '').trim();
    const interna = String((resp.interna || [])[0] || '').trim();
    if (justificada && !externa) throw new C.ErroUsuario('Escreva a justificativa para o cliente, ou escolha "Sem justificativa" (a lei manda devolver o dobro).');
    await alterar((db) => R.empresaDesisteDaReserva(db, f.id, { justificada, externa, interna, data: (resp.data || [])[0] || hoje }, login()));
    const dv = R.devolucaoDaReserva(buscar('fichas', id));
    aviso(`Desistência registrada. Devolver ${reais(dv.devolver)} até ${dataBr(R.devolverReservaAte(buscar('fichas', id)))}; depois, clique em "Devolvi" e anexe o comprovante.`);
    await mostrar();
  },
  /**
   * Ficha reprovada volta para análise com documentos novos que fortalecem a análise (pedido do advogado, 24/11/2026, item 1.4).
   * O motivo da reprovação fica no Histórico. Reserva já devolvida: vai pelo "Editar", que explica o que fazer com ela.
   */
  async reabrirFichaReprovada({ id }) {
    if (!opera()) throw new C.ErroUsuario('Seu usuário só consulta: não pode reabrir fichas.');
    const f = buscar('fichas', id);
    if (!f || f.situacao !== 'Reprovada') throw new C.ErroUsuario('Esta ficha não está reprovada (talvez outra pessoa já mudou). Atualize a página.');
    const hoje = C.hojeIso();
    const dias = R.regra('reserva_dias_reapresentacao');
    // decisão do dono de 25/11/2026: fica em aberto, com o combinado como guia, e mais 3 dias corridos (só guia)
    const resp = await janela({
      titulo: `Reabrir a análise da ficha de ${f.inquilino_nome}`, sim: 'Reabrir a análise',
      html: `<p>A ficha volta para "Em análise". A pessoa tem até <b>${dataBr(C.somarDias(hoje, dias))}</b> (${C.plural(dias, 'dia corrido', 'dias corridos')}) para reapresentar os documentos. O prazo é só guia: nada se cancela sozinho. O motivo da reprovação fica no Histórico.</p>
        <p><label>O que foi combinado com a pessoa (aparece na ficha como guia)</label><textarea name="combinado" rows="3" placeholder="Ex.: vai mandar o extrato do novo emprego e o holerite de dezembro."></textarea></p>`,
    });
    if (!resp) return;
    const combinado = String((resp.combinado || [])[0] || '').trim();
    await alterar((db) => R.reabrirFichaReprovada(db, f.id, { combinado, data: hoje }, login()));
    aviso(`Ficha de volta para análise: documentos novos até ${dataBr(C.somarDias(hoje, dias))}. Peça pelo link da ficha.`);
    await mostrar();
  },
};
