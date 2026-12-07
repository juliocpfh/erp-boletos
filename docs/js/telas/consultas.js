// Telas de consulta: busca global, solicitações dos inquilinos, lista de inquilinos, IPTU do ano e calendário do painel.
import { podeUsuario } from '../app.js';
import * as AJ from '../ajuda.js';
import * as C from '../calculos.js';
import { compBr, dataBr, reais } from '../calculos.js';
import { esc } from '../formularios.js';
import * as R from '../regras.js';
import { ACEITA_DOCUMENTOS, botao, buscar, d, etiqueta, eventosDaTela, idGuiasDoAno, link, opera, ordenar } from './comum.js';
import { abasInquilinos, atalhosComunicacoes } from './comunicacoes.js';
import { caixaFichas } from './fichas.js';

/** Filtros da busca global (parâmetro ``tipo`` do endereço → grupo devolvido por ``R.buscarGlobal``). */
const TIPOS_BUSCA = [['inquilinos', 'Inquilinos'], ['fichas', 'Fichas em análise'], ['imoveis', 'Imóveis'], ['boletos', 'Boletos com esse valor'], ['nfs', 'NFs']];

/** Busca global (campo do cabeçalho): resultados em grupos, com filtro por tipo. */
export function telaBusca(q) {
  const texto = String(q.q || '').trim();
  const grupos = texto ? R.buscarGlobal(d(), texto) : [];
  const filtro = TIPOS_BUSCA.find(([k]) => k === q.tipo);
  const vistos = filtro ? grupos.filter((g) => g.tipo === filtro[1]) : grupos;
  const total = grupos.reduce((s, g) => s + g.itens.length, 0);
  const url = (tipo) => `#/buscar?q=${encodeURIComponent(texto)}${tipo ? `&tipo=${tipo}` : ''}`;
  return `<h1>Busca</h1>
    <form data-form="ir" data-ir="buscar" class="acoes" style="margin-bottom:12px"><input name="q" maxlength="100" value="${esc(texto)}" placeholder="Imóvel, inquilino, CPF, telefone, nº da NF ou valor" style="width:420px;max-width:100%" autofocus><button>Buscar</button></form>
    ${texto ? `<div class="abas"><a href="${url('')}" class="${filtro ? '' : 'ativo'}">Tudo (${total})</a>${TIPOS_BUSCA.map(([k, t]) => { const g = grupos.find((x) => x.tipo === t); return `<a href="${url(k)}" class="${filtro && filtro[0] === k ? 'ativo' : ''}">${t.replace(' com esse valor', '')} (${g ? g.itens.length : 0})</a>`; }).join('')}</div>` : ''}
    ${vistos.map((g) => `<div class="cartao"><h2>${esc(g.tipo)} <span class="suave">(${g.itens.length})</span></h2>
      ${g.itens.map((x) => `<p style="margin:6px 0"><a href="${x.link}"><b>${esc(x.titulo)}</b></a>${x.extra ? ` ${etiqueta(x.extra, 'neutra')}` : ''}<br><span class="suave">${esc(x.detalhe)}</span></p>`).join('')}</div>`).join('')
    || (texto ? `<div class="alerta info">Nada encontrado para "<b>${esc(texto)}</b>"${filtro ? ` em ${filtro[1].toLocaleLowerCase('pt-BR')}` : ''}. Tente parte do nome, só os números do CPF ou telefone, o número da NF (ex.: 77) ou o valor do boleto (ex.: 1.350,00).</div>` : '<p class="suave">Digite parte do nome do imóvel ou do inquilino, CPF/CNPJ, telefone, e-mail, o número da NF ou o valor de um boleto.</p>')}`;
}

/** Situações da solicitação, com o símbolo do resumo (tela Inquilinos) e da lista de solicitações. */
export const SITUACOES_SOLICITACAO = [
  { nome: 'Aberta', simbolo: '🟢', texto: 'abertas', chave: 'aberta' },
  { nome: 'Em andamento', simbolo: '➡️', texto: 'em andamento', chave: 'andamento' },
  { nome: 'Concluída', simbolo: '✅', texto: 'concluídas', chave: 'concluida' },
  { nome: 'Não atendida', simbolo: '❌', texto: 'não atendidas', chave: 'nao_atendida' },
];

/** Todas as solicitações dos inquilinos, com filtro pela situação (?filtro=aberta|andamento|concluida|nao_atendida). */
export function telaSolicitacoes(q) {
  const resumo = R.resumoSolicitacoes(d());
  // o filtro vai sem acento no endereço: "situacao=Concluída" era descartado por sanearParametros e o botão mostrava todas
  const filtro = SITUACOES_SOLICITACAO.find((s) => s.chave === q.filtro);
  const simbolo = (sit) => (SITUACOES_SOLICITACAO.find((s) => s.nome === sit) || SITUACOES_SOLICITACAO[0]).simbolo;
  const lista = d().solicitacoes.filter((x) => !filtro || (x.situacao || 'Aberta') === filtro.nome)
    .sort(C.maisRecentePrimeiro);
  const volta = filtro ? `&filtro=${filtro.chave}` : ''; // o Editar volta para a lista com o mesmo filtro
  return `<div class="cabecalho"><h1>Solicitações dos inquilinos</h1>${opera() ? link(`#/novo/solicitacoes?de=solicitacoes${volta}`, 'Nova solicitação do inquilino', 'botao') : ''}</div>
    ${atalhosComunicacoes('solicitacoes')}
    <div class="acoes" style="margin-bottom:12px;flex-wrap:wrap">${link('#/solicitacoes', `Todas (${d().solicitacoes.length})`, `botao ${filtro ? 'secundario ' : ''}pequeno`)}
      ${SITUACOES_SOLICITACAO.map((s) => link(`#/solicitacoes?filtro=${s.chave}`, `${s.simbolo} ${resumo[s.nome]} ${s.texto}`, `botao ${filtro === s ? '' : 'secundario '}pequeno`)).join(' ')}</div>
    <div class="cartao rolagem"><table><tr><th>Data</th><th>Inquilino / imóvel</th><th>O que pediu</th><th>O que foi feito</th><th>Situação</th><th class="n">Custo</th><th></th></tr>
    ${lista.map((x) => {
    const c = buscar('contratos', x.contrato_id);
    const i = c && c.imovel_id ? buscar('imoveis', c.imovel_id) : null;
    return `<tr><td class="nw">${dataBr(x.data)}</td>
      <td>${c ? `<a href="#/contrato/${c.id}?ir=solicitacoes"><b>${esc(c.inquilino_nome)}</b></a>` : '-'}${i ? `<br><span class="suave">${esc(i.nome)}</span>` : ''}</td>
      <td class="pre">${esc(x.descricao)}</td>
      <td class="pre">${esc(x.providencia || '')}${x.responsavel ? `<br><span class="suave">${esc(x.responsavel)}</span>` : ''}</td>
      <td class="nw">${simbolo(x.situacao || 'Aberta')} ${esc(x.situacao || 'Aberta')}${x.data_conclusao ? `<br><span class="suave">em ${dataBr(x.data_conclusao)}</span>` : ''}</td>
      <td class="n">${x.valor ? `${reais(x.valor)}${x.pago_por ? `<br><span class="suave">${esc(x.pago_por)}</span>` : ''}` : '-'}</td>
      <td class="n nw">${opera() ? link(`#/editar/solicitacoes/${x.id}?de=solicitacoes${volta}`, 'Editar') : ''}</td></tr>`;
  }).join('') || `<tr><td colspan="7" class="suave">Nenhuma solicitação${filtro ? ' nesta situação' : ''}.</td></tr>`}</table>
</div>`;
}

/** Inquilinos atuais e anteriores, com o resumo da saída. */
export function telaInquilinos(q) {
  const hoje = C.hojeIso();
  // como a busca do topo e a de Boletos: sem acento ("joao" acha "João") e CPF/CNPJ com ou sem pontos
  const busca = R.textoDeBusca(q.busca || '');
  const digitos = /^[\d.\-/\s]+$/.test(busca) ? busca.replace(/\D/g, '') : '';
  let todos = d().contratos.map((c) => ({ c, i: c.imovel_id ? buscar('imoveis', c.imovel_id) : null, e: R.encerramentoDo(d(), c.id) }));
  if (busca) {
    todos = todos.filter((x) => [x.c.inquilino_nome, x.c.inquilino_apelido, x.c.inquilino_cpf, x.i && x.i.nome].some((t) => R.textoDeBusca(t || '').includes(busca))
      || (digitos.length >= 3 && String(x.c.inquilino_cpf || '').replace(/\D/g, '').includes(digitos)));
  }
  const porNome = (a, b) => (a.i ? a.i.nome : '~').localeCompare(b.i ? b.i.nome : '~', 'pt-BR') || a.c.inquilino_nome.localeCompare(b.c.inquilino_nome, 'pt-BR');
  const atuais = todos.filter((x) => R.contratoAtivo(x.c, hoje)).sort(porNome);
  const anteriores = todos.filter((x) => !R.contratoAtivo(x.c, hoje)).sort((a, b) => String(b.c.data_saida || '9').localeCompare(String(a.c.data_saida || '9')));
  const anterior = (c) => (c.contrato_anterior_id ? buscar('contratos', c.contrato_anterior_id) : null);
  // no celular (fone), nome, apelido e telefone vão numa linha só (linha-inq); nome comprido diminui a letra (--letras, estilo.css)
  const nome = ({ c }, fone = '') => { const ident = `<a href="#/contrato/${c.id}"><b>${esc(c.inquilino_nome)}</b></a>${c.inquilino_apelido ? ` <span class="suave">(${esc(c.inquilino_apelido)})</span>` : ''}`;
    const letras = String(c.inquilino_nome || '').length + (c.inquilino_apelido ? String(c.inquilino_apelido).length + 3 : 0) + String(c.inquilino_telefone || '').length + 3;
    return `${fone ? `<span class="linha-inq" style="--letras:${letras}">${ident}${fone}</span>` : ident}${R.geraNf(c) ? '' : ` ${etiqueta('boleto de controle', 'controle')}`}${anterior(c) ? `<br><span class="suave">continua ${esc(anterior(c).inquilino_nome)}</span>` : ''}`; };
  // contrato sem imóvel (de antes do imóvel obrigatório): pode ser apagado (o vínculo é só no contrato novo)
  const imovel = (x) => (x.i ? `<a href="#/imovel/${x.i.id}">${esc(x.i.nome)}</a>` : `${etiqueta('Sem imóvel', 'aviso')}${podeUsuario('admin') ? ` ${botao('excluir', '×', { tabela: 'contratos', id: x.c.id }, 'x-excluir')}` : ''}`);
  const situacao = (c) => (c.data_saida && c.data_saida < hoje ? etiqueta(R.fimDeVinculo(d(), c) ? 'Fim do vínculo' : 'Saiu', 'neutra') : c.ativo === false ? etiqueta('Inativo', 'neutra') : '');
  // o botão que abre o contrato assinado; sem o arquivo, fica apagado (solicitação nova: página Solicitações)
  // troca de titular: o contrato assinado é o do titular anterior (documentoEntrada procura na cadeia)
  // no celular o botão vai ao lado da Matrícula, igual a ela (mini, só o texto)
  const botaoContrato = (c, celular = false) => { const doc = R.documentoEntrada(d(), c, 'doc_contrato_em');
    const cls = celular ? 'botao secundario mini so-celular' : 'botao secundario pequeno'; const texto = celular ? 'Contrato' : '📄 Contrato';
    return doc && doc.arquivo
      ? `<a href="#" class="${cls}" data-acao="abrirArquivo" data-escopo="assinados" data-id="${doc.contrato.id}" data-nome="${esc(doc.arquivo)}" title="Abrir o contrato assinado de ${esc(doc.contrato.inquilino_nome)}">${texto}</a>`
      : ((motivo) => `<a href="#" class="${cls} desligado" data-acao="explicarBotao" data-texto="${motivo}" title="${motivo}">${texto}</a>`)(
        `O contrato assinado de ${esc(c.inquilino_nome)} ainda não foi anexado (página do inquilino, Documentos assinados).`); };
  // no computador: Matrícula ao lado do nome do imóvel, encostada à direita da coluna (todas alinhadas) e o Contrato
  // na coluna própria; no celular os dois lado a lado embaixo do imóvel (pedido do dono, 2026-11-17)
  const registrar = (c) => `<td class="centro nw so-pc">${botaoContrato(c)}</td>`;
  const imovelComMatricula = (x) => `<div class="imovel-matricula"><span>${imovel(x)}</span>${x.i ? `<span class="so-pc">${matricula(x)}</span>` : ''}</div>`;
  // no celular (cartão): telefone ao lado do nome (toque liga)
  const comPais = (tel) => (tel.length <= 11 ? `55${tel}` : tel);
  const nomeCelular = (x) => { const tel = String(x.c.inquilino_telefone || '').replace(/\D/g, '');
    const fone = tel ? `<span class="so-celular"> · <a class="tel-inq" href="tel:+${comPais(tel)}" title="Ligar para ${esc(x.c.inquilino_nome)}">${esc(x.c.inquilino_telefone)}</a></span>` : '';
    return nome(x, fone); };
  // o botão que abre o arquivo da matrícula do imóvel
  const matricula = (x, celular = false) => (x.i ? `<a href="#" class="botao secundario ${celular ? 'mini' : 'pequeno'}" data-acao="abrirMatricula" data-imovel="${x.i.id}" data-matricula="${x.i.id}" title="Abrir o arquivo da matrícula de ${esc(x.i.nome)}">${celular ? 'Matrícula' : '📑 Matrícula'}</a>` : '');
  const documentosCelular = (x) => (x.i ? `<div class="botoes-doc so-celular">${matricula(x, true)}${botaoContrato(x.c, true)}</div>` : '');
  // nenhum ativo: sem contrato nenhum, o próximo passo (imóvel primeiro, depois a ficha ou o contrato)
  const semAtivos = () => (d().contratos.length ? `<span class="suave">${busca ? 'Nenhum inquilino ativo encontrado nesta busca.' : 'Nenhum inquilino ativo hoje.'}</span>`
    : !d().imoveis.length ? AJ.proximoPasso('Nenhum inquilino ainda.', 'O contrato liga o inquilino a um imóvel: cadastre o imóvel primeiro.', [opera() && ['#/novo/imoveis', 'Cadastrar o primeiro imóvel']])
      : AJ.proximoPasso('Nenhum inquilino ainda.', 'Já tem o contrato assinado? Cadastre o contrato. Alguém ainda vai mandar os documentos para análise? Comece pelo pedido de reserva.',
        [opera() && ['#/novo/contratos', 'Cadastrar o contrato'], opera() && ['#/novo/fichas', 'Novo pedido de reserva']]));
  // solicitações e notificações ficam só em Comunicações (pedido do dono, 2026-11-19)
  // 1ª etapa de um inquilino novo: a ficha do interessado (botão "Novo pedido de reserva", na caixa das fichas); dela sai
  // o contrato. O "Novo contrato" fica na caixa dos contratos ativos (pedido do dono, 2026-11-17: um lugar só para cada um)
  return `<div class="cabecalho"><h1>Inquilinos</h1></div>${abasInquilinos('lista')}
    <div class="acoes" style="margin-bottom:12px;flex-wrap:wrap"><form class="acoes" data-form="ir" data-ir="inquilinos" style="flex-wrap:nowrap;min-width:0;max-width:100%"><input name="busca" value="${esc(q.busca || '')}" placeholder="Buscar por nome, CPF ou imóvel" style="width:300px;max-width:100%;min-width:0"><button class="secundario">Buscar</button>${busca ? link('#/inquilinos', 'Limpar') : ''}</form></div>
    ${caixaFichas()}
    <div class="cartao rolagem" id="contratos-ativos"><div class="cabecalho"><h2>Contratos ativos (${atuais.length})</h2>${opera() ? link('#/novo/contratos', 'Novo contrato', 'botao secundario pequeno') : ''}</div>
      <table><tr><th>Imóvel</th><th>Inquilino</th><th class="centro so-pc">Contrato</th><th>Vigência do contrato</th><th class="n">Aluguel atual</th><th>Garantia</th></tr>
      ${atuais.map((x) => `<tr class="${x.c.verificar ? 'amarelo' : ''}"><td>${imovelComMatricula(x)}${documentosCelular(x)}</td><td>${nomeCelular(x)}</td>${registrar(x.c)}
        <td class="nw">${x.c.prazo_tipo === 'Indeterminado' ? `${(x.c.data_entrada || x.c.vigencia_inicio) ? `${dataBr((x.c.data_entrada || x.c.vigencia_inicio))} · ` : ''}${etiqueta('indeterminado', 'aviso')}` : `${dataBr((x.c.data_entrada || x.c.vigencia_inicio))} a ${dataBr(x.c.vigencia_fim)}`}</td><td class="n nw">${reais(R.aluguelAtual(d(), x.c))}</td>
        <td class="nw">${esc(x.c.garantia_tipo || '-')}${R.valorGarantia(d(), x.c) ? ` ${reais(R.valorGarantia(d(), x.c))}` : ''}</td></tr>`).join('') || `<tr><td colspan="6">${semAtivos()}</td></tr>`}</table>
      <p class="suave">O inquilino deixa de ser ativo (e de gerar boleto) pela saída: na página dele, "Saída do inquilino".</p></div>
    ${(() => {
    // recolhida quando passa de 10 (07/12/2026): com os anos são centenas de linhas só para consulta; na busca vem aberta
    const aberta = anteriores.length <= INATIVOS_ABERTOS_ATE || !!busca;
    return `<details class="cartao rolagem" id="inativos"${aberta ? ' open' : ''}><summary><h2 style="display:inline">Inativos e histórico de quem saiu (${anteriores.length})</h2>${aberta ? '' : ' <span class="suave">· clique para ver</span>'}</summary>`;
  })()}<table><tr><th>Imóvel</th><th>Inquilino</th><th>Situação</th><th>Entrada</th><th>Saída</th><th class="n">Garantia corrigida</th><th class="n">Débitos</th><th class="n">Saldo</th></tr>
      ${anteriores.map((x) => `<tr><td>${imovel(x)}</td><td>${nome(x)}</td><td class="nw">${situacao(x.c) || '-'}</td><td class="nw">${dataBr(x.c.data_entrada)}</td><td class="nw">${dataBr(x.c.data_saida)}</td>
        ${x.e ? `<td class="n">${reais(x.e.garantia_corrigida)}</td><td class="n">${reais(x.e.debitos)}</td><td class="n"><b>${reais(x.e.saldo)}</b></td>` : `<td colspan="3" class="suave">${R.fimDeVinculo(d(), x.c) ? `contrato continua com ${esc(R.continuadoPor(d(), x.c).inquilino_nome)}` : opera() && x.c.data_saida ? link(`#/novo/encerramentos?contrato=${x.c.id}`, 'Fazer cálculo final') : x.c.data_saida ? 'sem cálculo final' : '-'}</td>`}
</tr>`).join('')
      || '<tr><td colspan="8" class="suave">Nenhum inquilino inativo.</td></tr>'}</table></details>`;
}

/** Até quantos inquilinos inativos a caixa "Inativos e histórico" vem aberta na lista de Inquilinos. */
const INATIVOS_ABERTOS_ATE = 10;

export function telaIptu(ano) {
  const hoje = C.hojeIso();
  const imoveis = ordenar(d().imoveis, 'nome');
  const doAno = (i) => d().iptus.find((p) => p.imovel_id === i.id && p.ano === ano);
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  // valor e forma numa coluna só; entre parênteses, o valor pago à vista com desconto (quando houver)
  const valor = (p) => `<b>${reais(p.valor_total)}</b> · ${p.pago_avista ? 'à vista' : `${p.num_parcelas}x`}${p.pago_avista && p.valor_avista ? ` <span class="suave">(à vista ${reais(p.valor_avista)})</span>` : ''}`;
  const primeira = (p) => { const m = !p.pago_avista && (p.primeiro_vencimento_boleto || (p.primeira_competencia && C.somarMeses(p.primeira_competencia, 1))); return m ? `<br><span class="suave">1ª no boleto de ${compBr(m)}</span>` : ''; };
  // um quadradinho por mês (mês do boleto), na cor da situação; o valor aparece ao passar o mouse; o vermelho marca a guia paga
  const quadrado = (pc, p, mes) => {
    const sep = mes === `${ano + 1}-01` ? '<span class="sep-ano"></span>' : '';
    return sep + quadradoDoMes(pc, p, mes);
  };
  const quadradoDoMes = (pc, p, mes) => {
    if (pc && pc.avistaMes !== undefined) return quadradoAvista(pc, p, mes);
    if (!pc) return `<span class="q q-vazio" title="${rotuloMes(mes)}: sem parcela"></span>`;
    const nome = `${rotuloMes(mes)} · ${pc.n === 0 ? 'cota única' : pc.avista ? pc.rotulo : `${pc.rotulo} parcela`}`;
    if (!pc.proprietario) return `<span class="q q-inq" title="${nome}: inquilino paga ${reais(pc.valorCobrado ?? pc.valor)} no boleto"></span>`;
    // cota única paga por você; no mesmo mês pode haver um boleto do inquilino com a parcela (IPTU à vista repassado)
    const inq = pc.valorInquilino ? ` (inquilino ${reais(pc.valorInquilino)})` : pc.avista ? ` · inquilino paga ${reais(pc.avista.valor)} no boleto (${pc.avista.rotulo})` : '';
    const venc = pc.vencimento ? ` · vence ${dataBr(pc.vencimento)}` : '';
    if (pc.paga) return `<span class="q ${pc.valorInquilino || pc.avista ? 'q-div' : 'q-paga'}" title="${nome}: sua parte ${reais(pc.valorProprietario)}${inq} · paga em ${dataBr(pc.paga)}"></span>`;
    const titulo = `${nome}: sua parte ${reais(pc.valorProprietario)}${inq}${venc} · em aberto`;
    return opera() ? `<button type="button" class="q q-aberto" data-acao="iptuPago" data-id="${p.id}" data-n="${pc.n}" data-texto="${esc(titulo)}" title="${esc(titulo)} (clique para marcar como paga)"></button>`
      : `<span class="q q-aberto" title="${esc(titulo)}"></span>`;
  };
  // IPTU pago à vista por você: cada mês do esquema mostra quem arcou (verde inquilino, cinza você porque estava vazio,
  // azul dividido); o mês em que você pagou a cota única leva o risco azul
  const quadradoAvista = (pc, p, mes) => {
    const x = pc.avistaMes;
    const cota = pc.cota;
    if (cota && !cota.paga) {
      const titulo = `${rotuloMes(mes)} · cota única (IPTU à vista)${cota.vencimento ? ` · vence ${dataBr(cota.vencimento)}` : ''} · ${reais(cota.valor)} em aberto`;
      return opera() ? `<button type="button" class="q q-aberto" data-acao="iptuPago" data-id="${p.id}" data-n="0" data-texto="${esc(titulo)}" title="${esc(titulo)} (clique para marcar como paga)"></button>`
        : `<span class="q q-aberto" title="${esc(titulo)}"></span>`;
    }
    const quitou = cota ? ` · você pagou o IPTU à vista (${reais(cota.valor)}) em ${dataBr(cota.paga)}` : '';
    if (!x) return `<span class="q q-vazio q-quitado" title="${esc(`${rotuloMes(mes)}${quitou}`)}"></span>`;
    const cls = !x.valorProprietario ? 'q-inq' : !x.valorInquilino ? (p.data_quitacao ? 'q-paga' : 'q-aberto') : 'q-div';
    const partes = [x.valorInquilino ? `inquilino paga ${reais(x.valorInquilino)} no boleto` : '',
      x.valorProprietario ? `sua parte ${reais(x.valorProprietario)} (${x.valorInquilino ? 'mês de entrada ou saída' : 'sem inquilino'})` : ''].filter(Boolean).join(' · ');
    return `<span class="q ${cls}${cota ? ' q-quitado' : ''}" title="${esc(`${rotuloMes(mes)} · ${x.rotulo}: ${partes}${quitou}`)}"></span>`;
  };
  const rotuloMes = (mes) => `${MESES[Number(mes.slice(5)) - 1]}${mes.startsWith(String(ano)) ? '' : `/${mes.slice(2, 4)}`}`;
  const mesDaParcela = (pc, p) => (pc.n === 0 ? (p.data_quitacao || p.vencimento_primeira || '').slice(0, 7) : pc.mesBoleto || (pc.comp && C.somarMeses(pc.comp, 1)) || '');
  // contratos e boletos de cada imóvel separados uma vez para a tela inteira (antes, cada conta percorria todos os boletos)
  const baseDe = R.basesIptu(d());
  const mapas = new Map(imoveis.filter(doAno).map((i) => {
    const p = doAno(i);
    if (p.pago_avista) {
      const mapa = new Map(R.mapaIptuAvista(d(), p, baseDe(p.imovel_id)).map((x) => [x.mesBoleto, { avistaMes: x }]));
      const cota = R.parcelasIptu(d(), p, baseDe(p.imovel_id))[0];
      const mq = mesDaParcela(cota, p);
      if (mq) mapa.set(mq, { avistaMes: null, ...mapa.get(mq), cota });
      return [i.id, mapa];
    }
    const mapa = new Map(R.parcelasIptu(d(), p, baseDe(p.imovel_id)).map((pc) => [mesDaParcela(pc, p), pc]));
    // IPTU pago à vista por você e repassado nos boletos: um verde em cada mês em que o inquilino paga (o cinza da
    // cota única fica no mês da quitação; se cair no mesmo mês, o quadradinho mostra os dois)
    for (const m of R.mesesIptuAvista(d(), p, baseDe(p.imovel_id))) {
      const cota = mapa.get(m.mesBoleto);
      if (cota) cota.avista = m;
      else mapa.set(m.mesBoleto, { n: null, rotulo: m.rotulo, avista: m, valor: m.valor, proprietario: false });
    }
    return [i.id, mapa];
  }));
  // o ano todo e mais os meses do ano seguinte que ainda têm parcela deste IPTU (ex.: 10 parcelas a partir de abril vão até janeiro)
  const ultimo = [...mapas.values()].flatMap((m) => [...m.keys()]).filter((m) => m > `${ano}-12`).sort().pop() || `${ano}-12`;
  const meses = [];
  for (let m = `${ano}-01`; m <= ultimo; m = C.somarMeses(m, 1)) meses.push(m);
  // resumo do ano: o que os inquilinos pagam, o IPTU que você paga à prefeitura, a sobra (desconto à vista que fica com você),
  // o que fica por sua conta (imóvel vazio, IPTU não cobrado) e o que está em aberto
  const soma = { inquilino: 0, sua: 0, aberto: 0, custo: 0, sobra: 0, parte: 0 };
  // negativo = o desconto do pagamento à vista sobrou para você (o inquilino paga o valor parcelado, maior)
  const suaParte = (v, aberto) => (!v ? '-' : v < 0 ? `<span class="suave">sobra ${reais(-v)} para você</span>` : `<b class="${aberto ? 'texto-perigo' : ''}">${reais(v)}</b>`);
  const linhas = imoveis.map((i) => {
    const p = doAno(i);
    const idGuias = idGuiasDoAno(i.id, ano);
    // guias do ano: 📎1 ×, 📎2 ×… e o clipe cinza para anexar mais uma
    const guias = `<span class="clipes-iptu"><span data-arquivos="iptuano:${idGuias}:clipe"></span>${opera() ? `<label class="clipe-anexar enviar" title="Anexar a guia do IPTU ${ano}">📎<input type="file" multiple data-acao-arquivo="enviarArquivos" data-upload="iptuano:${idGuias}" accept="${ACEITA_DOCUMENTOS}"></label>` : ''}</span>`;
    const nome = `<a href="#/imovel/${i.id}?ir=iptu"><b>${esc(i.nome)}</b></a> ${guias}`;
    if (!p) return `<tr class="amarelo"><td>${nome}</td><td colspan="5">${etiqueta(`sem IPTU de ${ano} lançado`, 'aviso')} ${opera() ? link(`#/novo/iptus?imovel=${i.id}&ano=${ano}&de=iptu`, `Lançar ${ano}`, 'botao pequeno') : ''}</td></tr>`;
    const mapa = mapas.get(i.id);
    const t = R.totaisIptu(d(), p, baseDe(p.imovel_id));
    soma.inquilino += t.inquilino; soma.sua += t.proprietario; soma.aberto += t.emAberto;
    soma.custo += t.custo; if (t.proprietario < 0) soma.sobra -= t.proprietario; else soma.parte += t.proprietario;
    return `<tr><td>${nome}</td><td class="nw">${valor(p)}${primeira(p)}</td><td class="nw">${meses.map((m) => quadrado(mapa.get(m), p, m)).join('')}</td>
      <td class="n nw">${t.inquilino ? reais(t.inquilino) : '-'}</td><td class="n nw">${suaParte(t.proprietario, t.emAberto)}</td>
      <td class="n">${opera() ? link(`#/editar/iptus/${p.id}?de=iptu`, 'Editar') : ''}</td></tr>`;
  }).join('');
  const faltam = imoveis.filter((i) => !doAno(i)).length;
  const guias = R.guiasIptuAPagar(d(), hoje, 60);
  const legenda = [['q-inq', 'inquilino paga no boleto'], ['q-div', 'dividido (mês de entrada ou saída, ou cota única paga no mês de um boleto), sua parte paga'], ['q-aberto', 'sua parte, em aberto'], ['q-paga', 'sua parte, paga (no IPTU à vista: mês sem inquilino, que você arcou)'], ['q-paga q-quitado', 'mês em que você pagou o IPTU à vista (risco azul)'], ['q-vazio', 'sem parcela']]
    .map(([c, t]) => `<span><span class="q ${c}"></span> ${t}</span>`).join('');
  return `<p class="suave"><a href="#/imoveis">← Imóveis</a></p>
    <div class="cabecalho"><h1>IPTU ${ano}</h1><div class="acoes">${link(`#/iptu?ano=${ano - 1}`, `← ${ano - 1}`, 'botao secundario')} ${link(`#/iptu?ano=${ano + 1}`, `${ano + 1} →`, 'botao secundario')}</div></div>
    ${faltam ? `<div class="alerta aviso">${faltam} imóvel(is) ainda sem o IPTU de ${ano} (em amarelo).</div>` : ''}
    <div class="cartao rolagem"><h2>Guias suas a pagar <span class="suave">(vencidas e dos próximos 60 dias)</span></h2>
      <table class="compacta"><tr><th>Vence</th><th>Imóvel</th><th>Parcela</th><th>Motivo</th><th class="n">Valor</th><th></th></tr>
      ${guias.map((g) => `<tr class="${g.faltam < 0 ? 'fora' : ''}"><td class="nw">${g.faltam < 0 ? `<b class="texto-perigo">${dataBr(g.venc)} · vencida</b>` : dataBr(g.venc)}${g.estimado ? ' <span class="suave">(estimado)</span>' : ''}</td>
        <td><a href="#/imovel/${g.imovel.id}?ir=iptu">${esc(g.imovel.nome)}</a></td><td>${g.iptu.ano} · ${g.parcela.n === 0 ? 'cota única' : `${g.parcela.rotulo} parcela`}</td>
        <td class="suave">${g.parcela.n === 0 ? 'pago à vista por você' : g.parcela.valorInquilino ? `entrada ou saída (inquilino paga ${reais(g.parcela.valorInquilino)})` : 'imóvel vazio ou contrato sem IPTU'}</td>
        <td class="n nw"><b>${reais(g.parcela.valorProprietario)}</b></td>
        <td class="n nw">${opera() ? botao('iptuPago', 'Marcar como paga', { id: g.iptu.id, n: g.parcela.n, texto: `${g.imovel.nome} · IPTU ${g.iptu.ano} · ${g.parcela.n === 0 ? 'cota única' : `${g.parcela.rotulo} parcela`}: sua parte ${reais(g.parcela.valorProprietario)} · vence ${dataBr(g.venc)}` }, 'secundario pequeno') : ''}</td></tr>`).join('')
      || '<tr><td colspan="6" class="suave">Nenhuma guia sua vencida ou vencendo nos próximos 60 dias.</td></tr>'}</table></div>
    <div class="cartao rolagem"><table class="compacta mapa-iptu"><tr><th>Imóvel</th><th>IPTU ${ano}</th><th class="nw meses-iptu">${meses.map((m) => `${m === `${ano + 1}-01` ? '<span class="sep-ano"></span>' : ''}<span>${m.startsWith(String(ano)) ? rotuloMes(m) : `${rotuloMes(m).split('/')[0]}<br>/${m.slice(2, 4)}`}</span>`).join('')}</th><th class="n">Inquilino</th><th class="n">Você paga</th><th></th></tr>
      ${linhas || `<tr><td colspan="6">${d().imoveis.length ? '<span class="suave">Nenhum imóvel nesta lista.</span>' : AJ.proximoPasso('Nenhum imóvel cadastrado ainda.', 'O IPTU é lançado por imóvel: cadastre o imóvel primeiro.', [opera() && ['#/novo/imoveis', 'Cadastrar o primeiro imóvel']])}</td></tr>`}
      ${linhas ? `<tr class="total"><td>Total</td><td></td><td></td><td class="n nw">${reais(soma.inquilino)}</td><td class="n nw">${suaParte(soma.sua, soma.aberto)}${soma.aberto ? `<br><span class="texto-perigo">${reais(soma.aberto)} em aberto</span>` : ''}</td><td></td></tr>` : ''}</table>
    ${linhas ? `<h3>Resumo de ${ano}</h3><table class="compacta resumo-iptu">
      <tr><td>Inquilinos pagam nos boletos</td><td class="n nw"><b>${reais(soma.inquilino)}</b></td></tr>
      <tr><td>Você paga à prefeitura (guias e cotas únicas)</td><td class="n nw"><b>${reais(soma.custo)}</b></td></tr>
      <tr><td>Sobra para você <span class="suave">(desconto do IPTU pago à vista, ou parcela arredondada para cima: o inquilino paga o valor do boleto e você paga a guia real)</span></td><td class="n nw"><b>${reais(soma.sobra)}</b></td></tr>
      <tr><td>Fica por sua conta <span class="suave">(imóvel vazio, mês de entrada ou saída, IPTU não cobrado)</span></td><td class="n nw"><b>${reais(soma.parte)}</b></td></tr>
      <tr><td>Em aberto <span class="suave">(guias suas ainda não pagas)</span></td><td class="n nw">${soma.aberto ? `<b class="texto-perigo">${reais(soma.aberto)}</b>` : reais(0)}</td></tr>
      <tr class="total"><td>${soma.sua < 0 ? 'Resultado: sobra para você' : 'Resultado: sai do seu bolso'}</td><td class="n nw">${reais(Math.abs(soma.sua))}</td></tr></table>` : ''}
    <div class="legenda-iptu">${legenda}</div>
    <p class="suave">Cada quadradinho é o boleto do mês em que a parcela entra; <span class="so-pc">passe o mouse para ver o valor. Clique num vermelho para marcar a guia como paga.</span><span class="so-celular">toque nele para ver o mês e o valor. Toque num vermelho para marcar a guia como paga.</span> O inquilino paga pelo valor parcelado (mesmo quando você paga à vista com desconto); no IPTU pago à vista, os verdes são os boletos dele, os cinzas os meses sem inquilino que você arcou e o risco azul marca o mês em que você pagou; no mês de entrada ou de saída ele paga os dias em que ocupou e você o resto. Se a prefeitura atrasar o carnê, edite o primeiro mês de cobrança.</p></div>`;
}

/**
 * Calendário do mês no Painel: grade com os dias; em cada dia, os vencimentos e alertas (cor da situação).
 * Clicar no dia abre logo abaixo a agenda completa daquele dia.
 */
export function calendarioDoPainel(mes, hoje) {
  const eventos = eventosDaTela(mes, hoje);
  const porDia = new Map();
  for (const e of eventos) { if (!porDia.has(e.data)) porDia.set(e.data, []); porDia.get(e.data).push(e); }
  const destino = (e) => (e.fechamento ? `#/fechamento?mes=${e.fechamento}` : e.cobranca_id ? `#/cobranca/${e.cobranca_id}` : e.tipo === 'Boleto' ? `#/cobrancas?comp=${e.competencia || C.somarMeses(e.data.slice(0, 7), -1)}`
    : e.tipo === 'IPTU' ? `#/imovel/${e.imovel_id}?ir=iptu` : e.tipo === 'Seguro' ? `#/contrato/${e.contrato_id}?ir=seguros` : `#/contrato/${e.contrato_id}`);
  const curto = (e) => `${e.tipo} ${e.texto.split(' · ')[0]}`;
  const [ini] = C.limitesCompetencia(mes);
  const vazios = C.paraData(ini).getUTCDay();
  const celulas = [...Array(vazios)].map(() => '<div class="cal-dia vazio"></div>');
  for (let n = 1; n <= C.diasNoMes(mes); n += 1) {
    const dia = `${mes}-${String(n).padStart(2, '0')}`;
    const evs = porDia.get(dia) || [];
    celulas.push(`<div class="cal-dia ${dia === hoje ? 'hoje' : ''} ${evs.length ? 'com-eventos' : ''}" ${evs.length ? `data-acao="abrirDia" data-dia="${dia}" title="Ver a agenda do dia"` : ''}>
      <div class="cal-num">${n}</div>
      ${evs.slice(0, 7).map((e) => `<div class="cal-ev ${e.situacao}" title="${esc(`${e.tipo}: ${e.texto} (${e.estado})`)}">${esc(curto(e))}</div>`).join('')}
      ${evs.length > 7 ? `<div class="cal-mais">+${evs.length - 7}</div>` : ''}</div>`);
  }
  // cada coluna (dia da semana) na largura do dia mais cheio dela; coluna sem nada no mês fica estreita
  const maisCheio = Array(7).fill(0);
  for (const [dia, evs] of porDia) { const s = C.paraData(dia).getUTCDay(); maisCheio[s] = Math.max(maisCheio[s], evs.length); }
  const colunas = maisCheio.map((q) => `minmax(0, ${q ? 2 + Math.min(q, 7) : 1}fr)`).join(' ');
  const semana = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const itemDaAgenda = (e) => `<div class="evento-cal">${etiqueta(e.tipo, 'info')} <a href="${destino(e)}">${esc(e.texto)}</a> ${etiqueta(e.estado, e.situacao)}</div>`;
  const agendas = [...porDia].map(([dia, evs]) => `<div class="agenda-dia" data-agenda="${dia}" ${dia === hoje ? '' : 'hidden'}>
      <h3>${dataBr(dia)} · ${semana[C.paraData(dia).getUTCDay()]}${dia === hoje ? ' · hoje' : ''}</h3>
      ${evs.map(itemDaAgenda).join('')}</div>`).join('');
  return `<div class="cartao" id="calendario"><div class="cabecalho"><h2 style="margin:0">Calendário de ${compBr(mes)}</h2>
      <div class="acoes">${link(`#/?mes=${C.somarMeses(mes, -1)}`, `← ${compBr(C.somarMeses(mes, -1))}`)} ${link('#/', 'Mês atual')} ${link(`#/?mes=${C.somarMeses(mes, 1)}`, `${compBr(C.somarMeses(mes, 1))} →`)}</div></div>
    <div class="cal-grade" style="--cal-colunas:${colunas}">${semana.map((s) => `<div class="cal-sem">${s}</div>`).join('')}${celulas.join('')}</div>
    <div class="cal-agendas">${agendas || ''}</div>
    ${listaDasSemanas(mes, hoje, porDia, itemDaAgenda)}
    <p class="suave"><span class="so-pc">Dias e semanas sem nada ficam pequenos; a coluna cresce com a quantidade de itens. Cada dia mostra até 7 itens (passe o mouse para ler o texto inteiro); clique no dia para ver a agenda completa, com os links.</span><span class="so-celular"><b>Toque na semana</b> para abrir ou fechar a lista dela; toque num item para abrir a página dele.</span> Cores: vermelho vencido, amarelo a fazer, verde feito, cinza previsto ou no boleto do inquilino. Boletos: gerados e previstos pelos contratos; IPTU: pelo vencimento da guia.</p></div>`;
}

/**
 * No celular (a grade fica pequena demais para ler), o calendário vira uma lista por semana (domingo a sábado, dentro do mês):
 * cada semana abre e fecha; começa aberta a semana de hoje (em outro mês, a primeira semana com algo).
 */
export function listaDasSemanas(mes, hoje, porDia, itemDaAgenda) {
  const nomes = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const semanas = [];
  for (let n = 1; n <= C.diasNoMes(mes); n += 1) {
    const dia = `${mes}-${String(n).padStart(2, '0')}`;
    if (n === 1 || C.paraData(dia).getUTCDay() === 0) semanas.push([]);
    semanas.at(-1).push(dia);
  }
  const quantos = (dias) => dias.reduce((t, dia) => t + (porDia.get(dia) || []).length, 0);
  const aberta = semanas.find((dias) => dias.includes(hoje)) || semanas.find((dias) => quantos(dias)) || semanas[0];
  return `<div class="cal-lista">${semanas.map((dias) => {
    const total = quantos(dias);
    const curta = (dia) => dataBr(dia).slice(0, 5);
    const comItens = dias.filter((dia) => porDia.has(dia));
    return `<details class="cal-semana"${dias === aberta ? ' open' : ''}><summary>Semana de ${curta(dias[0])} a ${curta(dias.at(-1))}${dias.includes(hoje) ? ' · esta semana' : ''}
        <span class="suave">· ${total ? `${total} ${total === 1 ? 'item' : 'itens'}` : 'nada'}</span></summary>
      ${comItens.map((dia) => `<div class="cal-semana-dia${dia === hoje ? ' hoje' : ''}"><h4>${nomes[C.paraData(dia).getUTCDay()]}, ${curta(dia)}${dia === hoje ? ' · hoje' : ''}</h4>
        ${porDia.get(dia).map(itemDaAgenda).join('')}</div>`).join('') || '<p class="suave">Nada nesta semana.</p>'}</details>`;
  }).join('')}</div>`;
}
