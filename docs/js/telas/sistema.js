// As páginas de dentro de "Sistema" (#/dados, a antiga "Dados e backup"), pedido do dono de 22/11/2026: Banco
// (#/sistema-banco), Comunicação E-mail (#/sistema-email), Modelos de documentos (#/sistema-modelos) e LGPD (#/lgpd).
// As caixas continuam nos arquivos do assunto delas (banco-c6.js, banco.js, emails.js).
import { E, podeUsuario } from '../app.js';
import * as S from '../armazenamento.js';
import { caixaConfigBanco, caixaContaDosBoletos } from './banco-c6.js';
import { caixaConfigBanco2 } from './banco.js';
import * as C from '../calculos.js';
import { esc } from '../formularios.js';
import * as R from '../regras.js';
import { botao, d, etiqueta, link, opera } from './comum.js';
import { caixaGmailHtml } from './emails.js';

const topo = (titulo, acoes = '') => `<p class="suave"><a href="#/dados">← Sistema</a></p><div class="cabecalho"><h1>${titulo}</h1>${acoes ? `<div class="acoes">${acoes}</div>` : ''}</div>`;
const soAdministrador = (titulo) => `${topo(titulo)}<div class="alerta aviso">Só o administrador vê esta página.</div>`;

/** Os botões das páginas no topo de Sistema (Banco e LGPD só têm coisas do administrador). */
export function botoesDoSistema() {
  const admin = podeUsuario('admin');
  return [['#/empresas', 'Empresas'], admin && ['#/sistema-banco', 'Banco'], ['#/sistema-email', 'Comunicação E-mail'],
    ['#/sistema-modelos', 'Modelos de documentos'], admin && ['#/sistema-fechamento', 'Etapas do fechamento'], admin && ['#/lgpd', 'LGPD']]
    .filter(Boolean).map(([endereco, nome]) => link(endereco, nome, 'botao secundario')).join('');
}

/**
 * Endereço de antes de 22/11/2026 (favorito, aviso aberto, volta do Google) → a página em que a caixa está agora, ou ''.
 * Ex.: ('dados', { ir: 'banco' }) → '#/sistema-banco?ir=banco'; ('dados', {}) → '' (continua sendo Sistema).
 */
export function enderecoMudado(tela, q = {}) {
  if (tela === 'dados' && q.gmail) return `#/sistema-email?gmail=${q.gmail}`;
  const mudaram = { dados: ['banco', 'config-banco2'], empresas: ['conta-boletos'] }[tela] || [];
  return mudaram.includes(q.ir) ? `#/sistema-banco?ir=${q.ir}` : '';
}

/**
 * Etapas do fechamento do mês (#/sistema-fechamento, pedido do dono de 07/12/2026): para cada etapa, o nome, a explicação, o
 * atalho (página de destino), a partir de que dia vale, a ordem e se aparece; e etapas novas da própria empresa (marcadas à mão).
 * Campo em branco = como o sistema faz (o texto de hoje aparece de exemplo, com o mês do fechamento passado).
 */
export function telaSistemaFechamento() {
  if (!podeUsuario('admin')) return soAdministrador('Etapas do fechamento do mês');
  const hoje = C.hojeIso();
  const mes = C.mesEmFechamento(hoje);
  const [anterior, seguinte] = [C.somarMeses(mes, -1), C.somarMeses(mes, 1)];
  // os campos vêm preenchidos com o que vale hoje, escrito com {mes}/{mes_anterior}/{mes_seguinte} (pedido do dono, 07/12/2026:
  // com o exemplo só em cinza parecia que não dava para editar); o que ficar igual ao do sistema não é gravado (data-padrao)
  const molde = (t) => String(t || '').replace(/,? a partir de \d{2}\/\d{2}\/\d{4}( \(depois da virada do mês\))?/, '')
    .replaceAll(C.compBr(seguinte), '{mes_seguinte}').replaceAll(C.compBr(mes), '{mes}').replaceAll(C.compBr(anterior), '{mes_anterior}');
  const moldeLink = (l) => String(l || '').replaceAll(`=${seguinte}`, '={mes_seguinte}').replaceAll(`=${mes}`, '={mes}').replaceAll(`=${anterior}`, '={mes_anterior}');
  const diaPadrao = (e) => (!e.aPartirDe ? null : e.aPartirDe.slice(0, 7) === mes ? { dia: Number(e.aPartirDe.slice(8)), ref: 'mes' }
    : e.aPartirDe.slice(0, 7) === seguinte ? { dia: Number(e.aPartirDe.slice(8)), ref: 'seguinte' } : null);
  const padrao = R.etapasFechamento(d(), mes, hoje, { semPersonalizar: true });
  const conf = new Map((d().etapas_fechamento || []).map((c) => [c.chave, c]));
  const sistema = padrao.map((e, n) => ({ e, c: conf.get(e.chave) || {}, natural: (n + 1) * 10 }));
  const daEmpresa = (d().etapas_fechamento || []).filter((c) => c.personalizada).map((c, n) => ({ e: { chave: c.chave }, c, nova: true, natural: 10000 + n }));
  const ordemDe = (x) => (x.c.ordem !== null && x.c.ordem !== undefined && x.c.ordem !== '' && Number.isFinite(Number(x.c.ordem)) ? Number(x.c.ordem) : x.natural);
  const linhas = [...sistema, ...daEmpresa].sort((a, b) => ordemDe(a) - ordemDe(b) || a.natural - b.natural);
  linhas.push({ e: { chave: '' }, c: {}, nova: true, vazia: true, natural: 20000 });
  const lista = `<datalist id="links-fechamento">${R.LINKS_FECHAMENTO.map(([l, t]) => `<option value="${esc(l)}">${esc(t)}</option>`).join('')}</datalist>`;
  const caixa = ({ e, c, nova, vazia, natural }, n) => {
    const p = nova ? null : diaPadrao(e);
    const titulo = nova ? '' : molde(e.titulo);
    const atalho = nova ? '' : moldeLink(e.link);
    const dia = c.dia ?? (p ? p.dia : '');
    const ref = c.dia ? c.referente : p ? p.ref : 'seguinte';
    return `<li class="cartao etapa-config${c.oculta ? ' suave' : ''}" data-etapa-config data-natural="${natural}" data-chave="${esc(c.chave || e.chave)}"${vazia ? ' data-vazia' : ''}>
      <input type="hidden" name="chave_${n}" value="${esc(c.chave || e.chave)}"><input type="hidden" name="personalizada_${n}" value="${nova ? '1' : ''}"><input type="hidden" name="ordem_${n}" value="">
      <div class="cabecalho"><b>${vazia ? 'Nova etapa da empresa' : `<span data-posicao>${n + 1}</span>. ${nova ? 'Etapa da empresa' : 'Etapa do sistema'}`}</b>
        ${vazia ? '' : `<span class="acoes"><button type="button" class="secundario pequeno" data-mover="-1" title="Subir" aria-label="Subir">↑</button><button type="button" class="secundario pequeno" data-mover="1" title="Descer" aria-label="Descer">↓</button></span>`}</div>
      <label>Nome<input name="titulo_${n}" value="${esc(c.titulo || titulo)}" data-padrao="${esc(titulo)}" placeholder="${vazia ? 'ex.: Conferir o caixa de {mes}' : ''}" style="width:100%"></label>
      <label>Explicação (opcional)<textarea name="explicacao_${n}" rows="1" style="width:100%">${esc(c.explicacao || '')}</textarea></label>
      <div class="grade-lancar"><label>Atalho do botão "Abrir"<input name="link_${n}" list="links-fechamento" value="${esc(c.link || atalho)}" data-padrao="${esc(atalho)}" placeholder="escolha a página"></label>
        <label>A partir do dia<span class="nw"><input name="dia_${n}" inputmode="numeric" value="${esc(dia)}" data-padrao="${p ? p.dia : ''}" style="width:56px">
          <select name="referente_${n}" data-padrao="${p ? p.ref : 'seguinte'}"><option value="mes" ${ref === 'mes' ? 'selected' : ''}>do mês</option><option value="seguinte" ${ref !== 'mes' ? 'selected' : ''}>do mês seguinte</option></select></span></label>
        ${vazia ? '' : `<label class="check-mini"><input type="checkbox" name="mostra_${n}" value="1" ${c.oculta ? '' : 'checked'}> aparece no fechamento</label>`}</div>
      ${vazia ? `<input type="hidden" name="mostra_${n}" value="1">` : ''}</li>`;
  };
  return `${topo('Etapas do fechamento do mês', link(`#/fechamento?mes=${mes}`, 'Ver o fechamento', 'botao secundario'))}
    <div class="cartao"><p>Cada caixa é uma etapa, na ordem em que aparece no fechamento: use <b>↑ ↓</b> para mudar a ordem e escreva por cima do nome, do atalho e do dia para mudar. Desmarque "aparece no fechamento" para tirar a etapa. Na última caixa, crie uma etapa da sua rotina: ela fica pendente até alguém marcar como feito.</p>
      <p class="suave">{mes} vira o mês do fechamento ({mes} hoje = ${C.compBr(mes)}), {mes_anterior} e {mes_seguinte} os vizinhos. Ex.: "Conferir o caixa de {mes}", dia 3 do mês seguinte.</p></div>
    <form data-form="etapasFechamento">${lista}<ol class="sem-marcador" data-etapas-config>${linhas.map(caixa).join('')}</ol>
      <input type="hidden" name="total" value="${linhas.length}">
      <div class="acoes"><button>Salvar as etapas</button>${(d().etapas_fechamento || []).length ? botao('etapasFechamentoPadrao', 'Voltar tudo ao padrão', {}, 'secundario', 'Voltar todas as etapas do fechamento ao padrão do sistema? As etapas criadas pela empresa saem.') : ''}</div></form>`;
}

/** Sistema → Etapas do fechamento: ↑ ↓ trocam a caixa de lugar e renumeram (a nova etapa fica sempre por último). */
export function ligarEtapasConfig(raiz) {
  const ol = raiz.querySelector('[data-etapas-config]');
  if (!ol) return;
  ol.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-mover]');
    if (!b) return;
    const li = b.closest('[data-etapa-config]');
    const outro = Number(b.dataset.mover) < 0 ? li.previousElementSibling : li.nextElementSibling;
    if (!outro || outro.hasAttribute('data-vazia')) return;
    if (Number(b.dataset.mover) < 0) ol.insertBefore(li, outro); else ol.insertBefore(outro, li);
    [...ol.querySelectorAll('[data-posicao]')].forEach((s, n) => { s.textContent = String(n + 1); });
    b.focus();
  });
}

/** Banco (configuração): a ponte e as contas do C6, quem emite os boletos, conciliação e pagamentos. */
export function telaSistemaBanco() {
  if (!podeUsuario('admin')) return soAdministrador('Banco (configuração)');
  return `${topo('Banco (configuração)', link('#/banco', 'Ver extrato e movimentações', 'botao secundario'))}
    ${caixaConfigBanco()}
    ${caixaContaDosBoletos()}
    ${caixaConfigBanco2()}`;
}

/** Comunicação E-mail: o Gmail da empresa e os modelos de e-mail. `q.gmail`: aviso da volta do Google ao conectar. */
export async function telaSistemaEmail(q = {}) {
  return `${topo('Comunicação E-mail')}
    ${await caixaGmailHtml(q.gmail)}
    <div class="cartao" id="modelos-de-email"><h2>Modelos de e-mail</h2><p>Um e-mail para cada etapa da ficha, da entrada e da saída do inquilino, a régua de cobrança (lembretes antes e no dia do vencimento, boleto em atraso), as notificações ao inquilino, o novo valor do aluguel, os termos aditivos e o informe anual do Imposto de Renda (botão <b>✉ E-mail</b> em cada etapa).</p>${link('#/modelos-email', 'Ver e editar os modelos de e-mail')}</div>`;
}

/** Modelos de documentos: contrato, termos aditivos, outros documentos da locação e o Excel da NF. */
export async function telaSistemaModelos() {
  let modeloProprio = false;
  try {
    await (await E.pasta.getDirectoryHandle(S.PASTA_MODELOS)).getFileHandle(S.MODELO_FATURA);
    modeloProprio = true;
  } catch { /* usa o modelo padrão */ }
  return `${topo('Modelos de documentos')}
    <div class="cartao" id="modelos-de-contrato"><h2>Modelos de contrato</h2><p>Textos usados no botão <b>Gerar contrato</b> do inquilino (residencial, não residencial e os que você criar).</p>${link('#/modelos-contrato', 'Ver e editar os modelos de contrato')}</div>
    <div class="cartao" id="modelos-de-aditivo"><h2>Termos aditivos</h2><p>Textos usados no botão <b>Gerar termo aditivo</b> do inquilino: troca do vencimento, troca de inquilino e novo valor do aluguel.</p>${link('#/modelos-contrato?ir=modelos-aditivo', 'Ver e editar os termos aditivos')}</div>
    <div class="cartao" id="outros-documentos"><h2>Outros documentos da locação</h2><p>Troca de garantia, distrato (rescisão amigável), aviso de desocupação do inquilino, notificação para desocupação, autorização de obra, declaração de pagamentos em dia e aviso ao fiador. Cada um tem o <b>Exemplo em PDF</b> para ler e ajustar o texto; para gerar, botão <b>Outros documentos</b> na página do inquilino.</p>${link('#/modelos-contrato?ir=modelos-outros', 'Ver e editar os outros documentos')}</div>
    <div class="cartao" id="modelo-excel"><h2>Modelo Excel da NF</h2>
      <p>${modeloProprio ? `${etiqueta('Modelo próprio', 'ok')} usando o arquivo enviado (${S.PASTA_MODELOS}/${S.MODELO_FATURA}).` : 'Usando o modelo padrão do sistema (uma NF por empresa, com os dados do cadastro de Empresas).'}</p>
      <p class="suave">Para trocar, envie um .xlsx com uma aba por empresa no mesmo desenho. Os dados são preenchidos nas mesmas células da planilha original (peça ao técnico se precisar do detalhe).</p>
      ${opera() ? `<form data-form="modeloExcel" class="acoes"><input type="file" name="modelo" accept=".xlsx" style="max-width:380px"><button class="secundario">Enviar modelo</button>${modeloProprio ? botao('removerModelo', 'Voltar ao modelo padrão', {}, 'perigo pequeno', 'Voltar ao modelo padrão?') : ''}</form>` : ''}</div>`;
}

/** LGPD: os dados de uma pessoa e quem já passou dos 10 anos de guarda. */
export function telaLgpd() {
  if (!podeUsuario('admin')) return soAdministrador('LGPD');
  return `${topo('LGPD')}
    <div class="cartao" id="dados-de-uma-pessoa"><h2>Dados de uma pessoa</h2><p>Pelo CPF: onde a pessoa aparece e um arquivo com tudo dela (quando ela pedir). Dez anos depois do fim do último contrato, apagar tudo dela de uma vez.</p>
      <p class="acoes">${link('#/pessoa', 'Dados de uma pessoa', 'botao secundario pequeno')} ${link('#/pessoas-antigas', 'Pessoas com mais de 10 anos do fim do contrato', 'botao secundario pequeno')}</p></div>`;
}
