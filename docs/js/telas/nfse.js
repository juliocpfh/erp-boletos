// NFS-e nacional (decisão do dono de 06/12/2026): prévia da nota de cada NF (#/nfse?id=<id da NF>), o pedido à fila da nuvem
// (/api/nfse, nuvem/nfse.mjs), o cancelamento e a volta da resposta do governo para a NF (`faturas.nfse` na nota de verdade,
// `faturas.nfse_teste` no teste do governo). Quem assina e manda é o programa do PC. A montagem fica em ../nfse.js.
// Tela rara: carregada só quando usada (PARTES_ADIADAS, comum.js). Desligada pela regra `nfse_nacional`: só a prévia.
// Nota em dobro (pacote 100mil, 06/12): o número da DPS sai dentro da gravação (na nuvem é um contador: dois aparelhos nunca
// usam o mesmo); o código do pedido é dado aqui antes de mandar (sem resposta da nuvem, repetir não cria outro, e a NF já sabe
// qual pedido procurar); pedido que o PC já buscou e ficou sem resposta certa continua "na fila" (o PC manda a mesma DPS de novo).
import { alterar, aviso, baixar, confirmar, E, jsPdf, jsZip, login, mostrar } from '../app.js';
import * as S from '../armazenamento.js';
import * as C from '../calculos.js';
import { dataBr, reais } from '../calculos.js';
import { regra } from '../config-regras.js';
import { esc, mascarar } from '../formularios.js';
import * as N from '../nfse.js';
import { limiteDeTempo } from '../nuvem.js';
import * as R from '../regras.js';
import { botao, buscar, buscarComLimite, d, etiqueta, link, naoEncontrado, opera, pastaDoEscopo } from './comum.js';
import { ultimoEnvio } from './emails.js';

// --------------------------------------------------------------------------
// Fila da nuvem
// --------------------------------------------------------------------------
const ehJson = (r) => (r.headers.get('content-type') || '').includes('json');
async function pedir(caminho, opcoes = {}, tempo = 20000) {
  if (!E.nuvem) throw new C.ErroUsuario('A NFS-e nacional só sai pela internet (o programa do PC busca a nota na nuvem).');
  if (globalThis.navigator?.onLine === false) throw new C.ErroUsuario('Sem internet: tente de novo quando a conexão voltar.');
  let r;
  try { r = await fetch(`api/${caminho}`, { cache: 'no-store', credentials: 'same-origin', signal: limiteDeTempo(tempo), ...opcoes }); } catch (e) {
    throw new C.ErroUsuario(e?.name === 'TimeoutError' ? 'A nuvem demorou demais para responder. Tente de novo.' : 'Sem internet: tente de novo quando a conexão voltar.');
  }
  if (r.redirected) throw new C.ErroUsuario('Seu acesso pela internet venceu. Recarregue a página para entrar de novo.');
  return r;
}
async function pedirJson(caminho, opcoes) {
  const r = await pedir(caminho, opcoes);
  const dados = ehJson(r) ? await r.json().catch(() => ({})) : {};
  if (!r.ok) throw new C.ErroUsuario(dados.erro || `A nuvem recusou (erro ${r.status}).`);
  return dados;
}
/** Código do pedido na fila, dado por este aparelho (o mesmo formato da nuvem). */
const novoIdPedido = () => `${Date.now().toString(36)}${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36).padStart(2, '0')).join('')}`.slice(0, 24);
/** Série e número da DPS lidos do Id (DPS + município 7 + 1 + CNPJ 14 + série 5 + número 15). */
const doIdDps = (id) => (/^DPS\d{42}$/.test(String(id || '')) ? { serie: String(Number(id.slice(25, 30))), numero_dps: Number(id.slice(30)) } : {});
async function baixarDaFila(id, arquivo) {
  const r = await pedir(`nfse/${encodeURIComponent(id)}/${arquivo}`, {}, 60000);
  if (!r.ok) throw new C.ErroUsuario(`Não consegui baixar o arquivo da nota (erro ${r.status}).`);
  return arquivo.endsWith('.pdf') ? new Blob([await r.arrayBuffer()], { type: 'application/pdf' }) : r.text();
}

const ANDAMENTO = ['preparada', 'na_fila', 'cancelando'];
const DEZ_MINUTOS = 10 * 60000;
const emAndamento = (f) => ['nfse', 'nfse_teste'].some((k) => f[k] && ANDAMENTO.includes(f[k].situacao));
const sigla = (e) => (e.aba_modelo || e.nome.split(/\s+/)[0]).toLocaleUpperCase('pt-BR');

/** Grava a situação da NFS-e da NF (`campo`: nfse ou nfse_teste). ``mudar(n)`` devolve o objeto novo. */
const gravarNfse = (id, campo, mudar, descricao) => alterar((db) => {
  const f = R.buscar(db, 'faturas', id);
  if (!f) throw new C.ErroUsuario('A NF não existe mais (pode ter sido desfeita).');
  R.atualizar(db, 'faturas', id, { [campo]: mudar(f[campo] || null, f) }, login(), descricao);
});

// --------------------------------------------------------------------------
// Tela
// --------------------------------------------------------------------------
const linha = (rotulo, valor) => `<tr><th style="width:34%">${esc(rotulo)}</th><td>${valor}</td></tr>`;
const listaErros = (erros) => `<ul>${(erros || []).map((e) => `<li>${e.codigo ? `<b>${esc(e.codigo)}</b>: ` : ''}${esc(e.descricao)}${e.complemento ? ` <span class="suave">(${esc(e.complemento)})</span>` : ''}</li>`).join('')}</ul>`;

export function telaNfse(q) {
  if (q.id) {
    const f = buscar('faturas', q.id);
    return f ? telaDaNf(f) : naoEncontrado('NF não encontrada', '#/faturas', 'Voltar às NFs');
  }
  return telaDaFila(q);
}

/** Caixa "Emitir as NFS-e do mês" e "Fechamento do mês para o contador" (pacote 100mil, melhorias 44 e 53). */
function caixaDoMes(mes, ambiente) {
  const campo = N.campoNfse(ambiente);
  const ligada = regra('nfse_nacional') && E.nuvem && opera();
  const { prontas, comProblema } = N.nfsDoMes(d(), mes, ambiente);
  const nav = `${link(`#/nfse?mes=${C.somarMeses(mes, -1)}`, '←')} <b>${C.compBr(mes)}</b> ${link(`#/nfse?mes=${C.somarMeses(mes, 1)}`, '→')}`;
  const total = prontas.reduce((t, x) => t + x.f.valor, 0);
  const empresas = [...new Set(d().faturas.filter((f) => String(f.emissao || '').slice(0, 7) === mes && f[campo] && ['autorizada', 'cancelada'].includes(f[campo].situacao)).map((f) => f.emitente_id))]
    .map((id) => buscar('emitentes', id)).filter(Boolean);
  return `<div class="cartao"><h2>Notas do mês ${nav}</h2>
    <p class="suave">NFs pagas no mês (pela data do pagamento) que ainda não têm NFS-e neste ambiente (${N.nomeDoAmbiente(ambiente)}).</p>
    ${prontas.length ? `<table><tr><th>NF</th><th>Empresa</th><th>Cliente</th><th class="n">Valor</th><th></th></tr>
      ${prontas.map(({ f }) => `<tr><td>${R.numeroFatura(f.numero)}</td><td>${esc((buscar('emitentes', f.emitente_id) || {}).nome || '?')}</td><td>${esc(f.tomador_nome)}</td><td class="n">${reais(f.valor)}</td><td>${link(`#/nfse?id=${f.id}`, 'Prévia')}</td></tr>`).join('')}</table>
      ${ligada ? `<p>${botao('emitirNfseDoMes', `Emitir as ${prontas.length} NFS-e do mês (${reais(total)})`, { mes })}</p>` : `<p class="suave">${C.plural(prontas.length, 'nota pronta', 'notas prontas')} para emitir quando a emissão estiver ligada.</p>`}`
    : '<p class="suave">Nenhuma NF pronta para emitir neste mês.</p>'}
    ${comProblema.length ? `<div class="alerta aviso"><b>Ficam de fora (falta acertar):</b><ul>${comProblema.map(({ f, problemas }) => `<li>${link(`#/nfse?id=${f.id}`, `NF ${R.numeroFatura(f.numero)}`)} · ${esc(f.tomador_nome)}: ${esc(problemas.join(' '))}</li>`).join('')}</ul></div>` : ''}
    ${empresas.length && E.nuvem ? `<p><b>Fechamento do mês para o contador:</b> ${empresas.map((e) => botao('baixarFechamentoNfse', `Baixar ${sigla(e)} (.zip)`, { mes, empresa: e.id }, 'secundario pequeno')).join(' ')}
      <span class="suave">Os XML das notas autorizadas e canceladas e uma planilha com o imposto calculado pelo governo ao lado da estimativa.</span></p>` : ''}</div>`;
}

function caixaLigada(ambiente) {
  if (!regra('nfse_nacional')) {
    return `<div class="alerta info"><b>Só a prévia.</b> A emissão da NFS-e nacional está desligada (Sistema → Regras do sistema → Nota fiscal nacional): nada vai ao governo.
      Confira aqui se os dados da nota estão certos; quando a nota começar de verdade, o administrador liga a regra.</div>`;
  }
  return `<div class="alerta ${ambiente === 'producao' ? 'aviso' : 'info'}">Emissão ligada, no <b>${N.nomeDoAmbiente(ambiente)}</b>${ambiente === 'producao' ? ': a nota vale de verdade e vai para o governo e para o inquilino.' : ': a nota não vale (é o ambiente de testes do governo, para conferir antes de ligar a de verdade).'}
    ${E.nuvem ? '' : ' A emissão só funciona pela internet (o programa do PC busca a nota na nuvem).'}</div>`;
}

/**
 * Lugar do aviso sobre o programa do PC (desligado, sem o certificado da empresa): a fila vem da nuvem e o aviso entra depois
 * do desenho (`preencherSituacaoDoPc`, chamado por _ligarDesconto em telas.js). Só com a emissão ligada e na nuvem.
 */
const caixaDoPc = (empresas) => (regra('nfse_nacional') && E.nuvem
  ? `<div data-nfse-pc="${esc(JSON.stringify(empresas.filter(Boolean).map((e) => ({ nome: e.nome, cnpj: String(e.cnpj || '').replace(/\D/g, '') }))))}"></div>` : '');

/** Preenche o aviso do programa do PC (pacote 100mil, melhoria 41): "não aparece desde…", "não tem o certificado da JCK". */
export async function preencherSituacaoDoPc(raiz) {
  const el = raiz.querySelector('[data-nfse-pc]');
  if (!el) return;
  let empresas = [];
  try { empresas = JSON.parse(el.dataset.nfsePc || '[]'); } catch { empresas = []; }
  const { pc } = await pedirJson('nfse');
  const avisos = N.avisosDoPc(pc, empresas);
  if (el.isConnected) el.innerHTML = avisos.map((t) => `<div class="alerta aviso">🖥 ${esc(t)}</div>`).join('');
}

function telaDaNf(f) {
  const ambiente = N.ambienteEmUso();
  const campo = N.campoNfse(ambiente);
  const n = f[campo];
  const e = buscar('emitentes', f.emitente_id);
  const { dados, problemas, avisos } = N.dadosDaNfse(d(), f, { ambiente, numero: n && n.numero_dps });
  const sit = N.situacaoDaNfse(f, ambiente);
  const ligada = regra('nfse_nacional') && E.nuvem && opera();
  const xml = dados ? N.xmlDaDps(dados) : '';
  const est = dados && dados.estimativa;
  const voltar = link(`#/faturas?mes=${f.emissao.slice(0, 7)}`, '← NFs');
  return `<div class="cabecalho"><h1>NFS-e nacional · NF nº ${R.numeroFatura(f.numero)} · ${esc(e ? e.nome : '?')}</h1><div class="acoes">${voltar}</div></div>
    ${caixaLigada(ambiente)}
    ${caixaDoPc([e])}
    <div class="cartao"><h2>Situação ${etiqueta(sit.texto, sit.cor)}</h2>
      ${n && n.situacao === 'autorizada' ? caixaAutorizada(f, n, campo) : ''}
      ${n && n.situacao === 'cancelada' ? `<p>Cancelada em ${esc(C.dataBrDe(n.cancelada_em) || '')}. ${n.motivo ? `Motivo: ${esc(n.motivo)}.` : ''}</p>` : ''}
      ${n && ['rejeitada', 'erro'].includes(n.situacao) ? `<div class="alerta perigo">${esc(n.erro || 'O governo recusou a nota.')}${listaErros(n.erros)}
        ${N.versaoRecusada(n.erros) ? `<p><b>O governo recusou a versão do modelo da nota (${esc(N.VERSAO_DPS)}).</b> Saiu uma nota técnica nova: o sistema precisa ser atualizado antes de pedir de novo (avise o suporte; pedir de novo agora dá a mesma recusa).</p>` : ''}
        <p class="suave">Corrija o que o governo apontou (no cadastro do inquilino, do imóvel ou da empresa) e peça a nota de novo: o sistema usa o próximo número.</p></div>` : ''}
      ${n && n.cancelar_erro ? `<div class="alerta perigo">O cancelamento não foi aceito: ${esc(n.cancelar_erro)}${listaErros(n.cancelar_erros)}</div>` : ''}
      ${n && ANDAMENTO.includes(n.situacao) ? `<p>Pedida em ${esc(C.dataBrDe(n.pedido_em) || '')} por ${esc(n.pedido_por || '')}. O programa do PC olha a fila a cada minuto.</p>
        ${n.aviso_fila ? `<div class="alerta aviso">${esc(n.aviso_fila)}</div>` : ''}
        ${n.tentativa_erro ? `<div class="alerta aviso"><b>Ainda sem resposta certa do governo</b> (${esc(n.tentativa_erro)}). O programa do PC confere no governo e manda a mesma ${n.situacao === 'cancelando' ? 'ordem de cancelamento' : 'nota (mesmo número: o governo não faz duas notas da mesma DPS)'} de novo${n.tentar_de_novo_em ? `, a partir de ${esc(C.dataHoraBr(n.tentar_de_novo_em))}` : ''}. Deixe o computador do certificado ligado e não peça outra nota enquanto isso.</div>` : ''}
        ${ligada ? `<p>${botao('conferirNfse', 'Conferir a resposta do governo')} ${botao('tirarNfseDaFila', 'Tirar da fila', { id: f.id }, 'secundario pequeno', 'Tirar este pedido da fila? Só dá se o programa do PC ainda não o buscou (depois disso, ele pode já ter virado nota no governo).')}</p>` : ''}` : ''}
      ${!n ? '<p class="suave">Nenhuma NFS-e pedida para esta NF neste ambiente.</p>' : ''}
      ${problemas.length ? `<div class="alerta aviso"><b>Falta acertar antes de emitir:</b><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        ${problemas.some((p) => p.includes('código IBGE')) && opera() ? botao('completarIbge', 'Completar os códigos IBGE pelo CEP') : ''}</div>` : ''}
      ${avisos.length ? `<div class="alerta info"><b>Para conferir:</b><ul>${avisos.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
      ${ligada && N.podeEmitir(f, ambiente) && !problemas.length ? `<p>${botao('pedirNfse', `Emitir a NFS-e (${N.nomeDoAmbiente(ambiente)})`, { id: f.id }, '')}</p>` : ''}</div>
    ${dados ? `<div class="cartao"><h2>Prévia da nota</h2><table>
      ${linha('Empresa (prestador)', `${esc(dados.empresa)} · CNPJ ${esc(mascarar('cnpj', dados.cnpj))}${dados.im ? ` · IM ${esc(dados.im)}` : ''}`)}
      ${linha('Inquilino (tomador)', `${esc(dados.toma.nome)} · ${dados.toma.cpf ? `CPF ${esc(mascarar('cpf', dados.toma.cpf))}` : `CNPJ ${esc(mascarar('cnpj', dados.toma.cnpj))}`}`)}
      ${linha('Serviço', `99.03.01 · Locação de bem imóvel ${dados.residencial ? 'residencial' : 'não residencial'} (NBS ${dados.nbs})`)}
      ${linha('Descrição na nota', esc(dados.descricao))}
      ${dados.observacoes ? linha('Observações', esc(dados.observacoes)) : ''}
      ${linha('Imóvel', `${esc(dados.imovel.nome)}${dados.imovel.cib ? ` · CIB ${esc(dados.imovel.cib)}` : ` · ${esc(dados.imovel.rua)}, ${esc(dados.imovel.numero)}${dados.imovel.complemento ? `, ${esc(dados.imovel.complemento)}` : ''} · CEP ${esc(mascarar('cep', dados.imovel.cep))}`}${dados.imovel.inscricao ? ` · inscrição ${esc(dados.imovel.inscricao)}` : ''}`)}
      ${linha('Data da competência', `${dataBr(dados.dCompet)} (dia do pagamento) · vencimento ${dataBr(dados.dVencOrig)}`)}
      ${linha('Valor da nota', `<b>${reais(dados.vServ)}</b>${dados.pCopropriedade < 100 ? ` (${String(dados.pCopropriedade).replace('.', ',')}% de ${reais(dados.vTotOper)})` : ''}`)}
      ${linha('Tributação', `CST ${dados.classificacao.cst} / ${dados.classificacao.classe}: ${dados.redutor > 0 ? `redução de ${regra('nfse_reducao_locacao')}% e redutor social de ${reais(dados.redutor)}` : `redução de ${regra('nfse_reducao_locacao')}%`}`)}
      ${linha('Imposto estimado (o governo calcula)', `base ${reais(est.base)} · CBS ${reais(est.cbs)} · IBS ${reais(est.ibs_uf + est.ibs_mun)} · <b>total ${reais(est.total)}</b>`)}
      ${linha('Número da DPS', `série ${esc(dados.serie)}, nº ${dados.numero}${n ? '' : ' (o próximo; só é gasto ao emitir)'}`)}
      </table>
      <details><summary class="suave">Ver o XML que vai ao governo (sem a assinatura, que o programa do PC põe)</summary><pre style="white-space:pre-wrap;word-break:break-all;font-size:12px">${esc(xml.replace(/></g, '>\n<'))}</pre></details></div>` : ''}`;
}

function caixaAutorizada(f, n, campo) {
  const imp = n.impostos || {};
  const ligada = regra('nfse_nacional') && E.nuvem && opera();
  return `<table>
      ${linha('Número da NFS-e', `<b>${esc(n.numero || '?')}</b> · autorizada em ${esc(C.dataBrDe(n.autorizada_em) || '')}`)}
      ${linha('Chave de acesso', `<code>${esc(n.chave)}</code> · <a href="${N.CONSULTA_PUBLICA}${esc(n.chave)}" target="_blank" rel="noopener noreferrer">consultar no site do governo</a>`)}
      ${imp.total != null ? linha('Impostos calculados pelo governo', `base ${reais(imp.base || 0)} · CBS ${reais(imp.cbs || 0)} · IBS ${reais((imp.ibs_uf || 0) + (imp.ibs_mun || 0))}`) : ''}
      ${linha('Arquivos', `${n.arquivos ? `guardados na pasta do contador (${esc(Object.values(n.arquivos).join(', '))})` : 'na nuvem'} · ${botao('baixarNfse', 'Baixar o XML', { id: f.id, campo, qual: 'xml' }, 'link-botao')} ${botao('baixarNfse', 'Baixar o PDF', { id: f.id, campo, qual: 'pdf' }, 'link-botao')}`)}
    </table>
    ${campo === 'nfse' && opera() ? `<p>${botao('enviarNfseEmail', 'Enviar a NFS-e por e-mail', { id: f.id }, 'secundario')}${(() => { const u = ultimoEnvio('nfse_envio', { contrato: (buscar('cobrancas', f.origem_id) || {}).contrato_id, fatura: f.id }); return u ? ` <span class="suave">${u.como === 'enviado' ? 'enviado' : 'aberto'} em ${dataBr(u.data)}</span>` : ''; })()}
      <span class="suave">Vai com o PDF da nota e o link de consulta do governo.</span></p>` : ''}
    ${ligada && campo === N.campoNfse(N.ambienteEmUso()) ? `<details><summary class="link-botao">Cancelar a NFS-e</summary>
      <form data-form="cancelarNfse" data-id="${f.id}" class="acoes" style="margin-top:8px;flex-wrap:wrap">
        <select name="motivo">${N.MOTIVOS_CANCELAMENTO.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>
        <input name="texto" minlength="15" maxlength="255" placeholder="Explique (ex.: valor do aluguel informado errado)" style="min-width:320px" required>
        <button class="perigo pequeno">Pedir o cancelamento</button></form>
      <p class="suave">O governo só cancela dentro do prazo do município (depois, é preciso pedir à prefeitura). Cancelada, a NF do sistema pode ser cancelada ou corrigida e a NFS-e pedida de novo.</p></details>` : ''}`;
}

function telaDaFila(q = {}) {
  const ambiente = N.ambienteEmUso();
  const campo = N.campoNfse(ambiente);
  const com = d().faturas.filter((f) => f[campo]).sort((a, b) => b.numero - a.numero).slice(0, 200);
  // mês das notas (pela data do pagamento): o do endereço (?mes=), senão o mês de hoje
  const mes = C.competenciaValida(q.mes, C.competenciaDe(C.hojeIso()));
  const empresasDoPc = [...new Set(d().faturas.filter((f) => f.situacao === 'Emitida').map((f) => f.emitente_id))].map((id) => buscar('emitentes', id));
  return `<div class="cabecalho"><h1>NFS-e nacional</h1><div class="acoes">${link('#/faturas', '← NFs')}</div></div>
    ${caixaLigada(ambiente)}
    ${caixaDoPc(empresasDoPc)}
    ${caixaDoMes(mes, ambiente)}
    <div class="cartao"><h2>Notas pedidas (${N.nomeDoAmbiente(ambiente)})</h2>
      ${com.some(emAndamento) && regra('nfse_nacional') && E.nuvem ? `<p data-nfse-pendente>${botao('conferirNfse', 'Conferir as respostas do governo')}</p>` : ''}
      ${com.length ? `<table><tr><th>NF</th><th>Empresa</th><th>Cliente</th><th class="n">Valor</th><th>NFS-e</th><th></th></tr>
        ${com.map((f) => { const s = N.situacaoDaNfse(f, ambiente); const e = buscar('emitentes', f.emitente_id); return `<tr><td>${R.numeroFatura(f.numero)}</td><td>${esc(e ? e.nome : '?')}</td><td>${esc(f.tomador_nome)}</td><td class="n">${reais(f.valor)}</td><td>${etiqueta(s.texto, s.cor)}</td><td>${link(`#/nfse?id=${f.id}`, 'Abrir')}</td></tr>`; }).join('')}</table>`
    : '<p class="suave">Nenhuma NFS-e pedida ainda. Na tela de NFs, abra "NFS-e" na linha da empresa para ver a prévia.</p>'}</div>`;
}

// --------------------------------------------------------------------------
// Respostas do governo (fila → NF)
// --------------------------------------------------------------------------
/** O PDF da nota feito pelo sistema (a API do PDF do governo está suspensa); com o PDF do governo, usa o dele. */
async function pdfDaNota(nota, f) {
  const JsPDF = await jsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  let y = 18;
  const escrever = (texto, { tam = 10, negrito = false, espaco = 5 } = {}) => {
    doc.setFont('helvetica', negrito ? 'bold' : 'normal'); doc.setFontSize(tam);
    for (const l of doc.splitTextToSize(String(texto), 180)) { if (y > 280) { doc.addPage(); y = 18; } doc.text(l, 15, y); y += espaco; }
  };
  escrever('NFS-e - Nota Fiscal de Serviço eletrônica (padrão nacional)', { tam: 14, negrito: true, espaco: 8 });
  escrever(`Número ${nota.numero} · emitida em ${C.dataBrDe(nota.processada_em) || ''} · ${nota.municipio || ''}`, { negrito: true });
  escrever(`Chave de acesso: ${nota.chave}`);
  escrever(`Consulta: ${N.CONSULTA_PUBLICA}${nota.chave}`, { tam: 8 });
  y += 3;
  escrever('Prestador', { negrito: true }); escrever(`${nota.prestador.nome} · CNPJ ${nota.prestador.cnpj}`);
  escrever('Tomador', { negrito: true }); escrever(`${nota.tomador.nome} · ${nota.tomador.documento}`);
  escrever('Serviço', { negrito: true }); escrever('99.03.01 - Locação de bem imóvel'); escrever(nota.descricao);
  y += 3;
  escrever('Valores', { negrito: true });
  escrever(`Valor do serviço: ${reais(nota.valor || 0)} · competência ${dataBr(nota.competencia)}`);
  if (nota.base != null) escrever(`Base de cálculo do IBS/CBS: ${reais(nota.base)} · CBS ${reais(nota.cbs || 0)} · IBS estadual ${reais(nota.ibs_uf || 0)} · IBS municipal ${reais(nota.ibs_mun || 0)}`);
  if (nota.total != null) escrever(`Total da nota: ${reais(nota.total)}`, { negrito: true });
  y += 6;
  escrever(`NF do sistema nº ${R.numeroFatura(f.numero)}. Documento auxiliar gerado pelo sistema a partir do XML autorizado; vale o XML.`, { tam: 8 });
  return doc.output('blob');
}

/** Guarda o XML (num .zip: o sistema não guarda .xml solto) e o PDF na pasta do contador da empresa, no mês do pagamento. */
async function guardarNaPasta(f, nome, xml, pdf) {
  const dir = await pastaDoEscopo('contador', R.idContador(f.emitente_id, f.emissao.slice(0, 7)));
  const JSZip = await jsZip();
  const zip = new JSZip();
  zip.file(`${nome}.xml`, xml);
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const arquivos = { xml: await S.salvarArquivo(dir, new File([zipBlob], S.limparNome(`${nome} XML.zip`), { type: 'application/zip' }), { compactar: false }) };
  if (pdf) arquivos.pdf = await S.salvarArquivo(dir, new File([pdf], S.limparNome(`${nome}.pdf`), { type: 'application/pdf' }), { compactar: false });
  return arquivos;
}

/** Busca a fila e passa para as NFs o que o governo respondeu. Devolve quantas mudaram. */
export async function conferirRespostas({ silencioso = false } = {}) {
  const pendentes = d().faturas.filter(emAndamento);
  if (!pendentes.length) return 0;
  // só os pedidos destas NFs, inteiros (a lista da fila traz só o resumo de cada um: pacote 100mil, melhoria 42)
  const ids = [...new Set(pendentes.flatMap((f) => ['nfse', 'nfse_teste'].map((k) => f[k] && (f[k].situacao === 'cancelando' ? f[k].cancelar_pedido_id : f[k].pedido_id)).filter(Boolean)))];
  if (!ids.length) return 0;
  const { pedidos = [] } = await pedirJson(`nfse?ids=${ids.map(encodeURIComponent).join(',')}`);
  const porId = new Map(pedidos.map((p) => [p.id, p]));
  let mudou = 0;
  for (const f of pendentes) {
    for (const campo of ['nfse', 'nfse_teste']) {
      const n = f[campo];
      if (!n || !ANDAMENTO.includes(n.situacao)) continue;
      const cancelando = n.situacao === 'cancelando';
      const p = porId.get(cancelando ? n.cancelar_pedido_id : n.pedido_id);
      if (!p) {
        // ainda indo para a fila (o código do pedido é deste aparelho: se a nuvem não o tem 10 minutos depois, não chegou)
        if (Date.parse(cancelando ? n.cancelar_pedido_em || n.pedido_em : n.pedido_em) > Date.now() - DEZ_MINUTOS) continue;
        await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'autorizada', cancelar_erro: 'O pedido de cancelamento não chegou à fila (ou foi tirado antes de ir ao governo). Peça de novo.', cancelar_erros: [], tentativa_erro: null, aviso_fila: null }
          : { ...x, situacao: 'erro', erro: 'O pedido não chegou à fila da nuvem (ou foi tirado antes de ir ao governo). Peça a nota de novo.', erros: [], tentativa_erro: null, aviso_fila: null }), `NFS-e da NF nº ${R.numeroFatura(f.numero)}: pedido não está na fila`);
        mudou += 1;
        continue;
      }
      if (p.situacao === 'pendente') {
        // na fila (a resposta do POST pode ter se perdido) ou sem resposta certa do governo: o PC tenta de novo com a mesma DPS
        const tentativa = p.erro || null;
        if (n.situacao === 'preparada' || (n.tentativa_erro || null) !== tentativa || n.aviso_fila) {
          await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: cancelando ? 'cancelando' : 'na_fila', tentativa_erro: tentativa, tentar_de_novo_em: p.tentar_depois_de || null, aviso_fila: null }),
            `NFS-e da NF nº ${R.numeroFatura(f.numero)}: ${tentativa ? 'sem resposta certa do governo, o programa do PC tenta de novo' : 'na fila do programa do PC'}`);
        }
        continue;
      }
      const producao = campo === 'nfse';
      const nome = `${producao ? '' : 'TESTE '}NFSe ${p.resultado && p.resultado.numero ? p.resultado.numero : ''} NF ${R.numeroFatura(f.numero)} ${sigla(buscar('emitentes', f.emitente_id) || { nome: 'empresa' })}`;
      if (p.situacao === 'erro') {
        await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'autorizada', cancelar_erro: p.erro, cancelar_erros: p.erros || [], tentativa_erro: null, aviso_fila: null }
          : { ...x, situacao: p.recusada ? 'rejeitada' : 'erro', erro: p.erro, erros: p.erros || [], alertas: p.alertas || [], tentativa_erro: null, aviso_fila: null }),
        `NFS-e da NF nº ${R.numeroFatura(f.numero)}: ${cancelando ? 'cancelamento não aceito' : p.recusada ? 'recusada pelo governo' : 'não foi mandada'}`);
        mudou += 1;
        continue;
      }
      // feito
      const xml = await baixarDaFila(p.id, 'nfse.xml');
      if (cancelando) {
        const arquivos = producao ? await guardarNaPasta(f, `NFSe ${n.numero} NF ${R.numeroFatura(f.numero)} CANCELAMENTO`, xml, null) : null;
        await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'cancelada', cancelada_em: p.feito_em, cancelar_erro: null, cancelar_erros: [], tentativa_erro: null, aviso_fila: null, ...(arquivos ? { arquivo_cancelamento: arquivos.xml } : {}) }),
          `NFS-e nº ${n.numero} da NF nº ${R.numeroFatura(f.numero)} cancelada no governo`);
      } else {
        const nota = N.lerNotaAutorizada(xml);
        const pdf = p.resultado.com_pdf ? await baixarDaFila(p.id, 'danfse.pdf') : await pdfDaNota({ ...nota, chave: nota.chave || p.resultado.chave_acesso, numero: nota.numero || p.resultado.numero }, f);
        const arquivos = producao ? await guardarNaPasta(f, nome, xml, pdf) : null;
        await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'autorizada', chave: p.resultado.chave_acesso, numero: nota.numero || p.resultado.numero, autorizada_em: nota.processada_em || p.resultado.data || p.feito_em,
          impostos: { base: nota.base, cbs: nota.cbs, ibs_uf: nota.ibs_uf, ibs_mun: nota.ibs_mun, total: nota.total }, alertas: p.alertas || [], erro: null, erros: [], tentativa_erro: null, aviso_fila: null, ...(arquivos ? { arquivos } : {}) }),
        `NFS-e nº ${nota.numero || p.resultado.numero} autorizada para a NF nº ${R.numeroFatura(f.numero)}`);
      }
      mudou += 1;
    }
  }
  if (!silencioso || mudou) aviso(mudou ? `NFS-e: ${mudou} resposta(s) do governo passada(s) para as NFs.` : 'Nenhuma resposta nova do governo ainda (o programa do PC olha a fila a cada minuto).', mudou ? 'ok' : 'info');
  return mudou;
}

// --------------------------------------------------------------------------
// Ações
// --------------------------------------------------------------------------
/**
 * Manda o pedido à fila (o código `corpo.id` já está gravado na NF). Sem resposta da nuvem (internet, tempo, erro 5xx): a nuvem
 * pode ter guardado; a NF continua esperando e `conferirRespostas` acha o pedido pelo código (ou, 10 minutos depois sem ele,
 * diz que não chegou). Recusa da nuvem: volta como estava. Já existe outro pedido para esta NF (nota feita, cancelamento
 * feito ou pedido que o PC já mandou): a NF passa a apontar para ele.
 */
async function mandarPedido(f, campo, corpo) {
  const cancelando = corpo.tipo === 'cancelar';
  const nf = `NF nº ${R.numeroFatura(f.numero)}`;
  let r; let dados = {};
  try {
    r = await pedir('nfse', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sistema': 'imoveis' }, body: JSON.stringify(corpo) });
    dados = ehJson(r) ? await r.json().catch(() => ({})) : {};
  } catch (err) { r = null; dados = { erro: err.message }; }
  if (r && r.ok && dados.pedido) {
    await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'cancelando', cancelar_pedido_id: dados.pedido.id, aviso_fila: null } : { ...x, situacao: 'na_fila', pedido_id: dados.pedido.id, aviso_fila: null }),
      `NFS-e da ${nf}: ${cancelando ? 'cancelamento' : 'pedido'} na fila do programa do PC`);
    return 'ok';
  }
  if (!r || r.status >= 500 || !ehJson(r)) {
    await gravarNfse(f.id, campo, (x) => ({ ...x, aviso_fila: `A nuvem não confirmou se o pedido chegou à fila (${dados.erro || `erro ${r.status}`}). O sistema confere sozinho ao abrir esta tela ou a de NFs: não peça de novo.` }),
      `NFS-e da ${nf}: sem resposta da nuvem ao pedir`);
    return 'incerto';
  }
  const outro = r.status === 409 && dados.pedido && dados.pedido.fatura_id === f.id && dados.pedido.tipo === corpo.tipo && dados.pedido.ambiente === corpo.ambiente ? dados.pedido : null;
  if (outro) {
    await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'cancelando', cancelar_pedido_id: outro.id, aviso_fila: null }
      : { ...x, situacao: 'na_fila', pedido_id: outro.id, id_dps: outro.id_dps || x.id_dps, ...doIdDps(outro.id_dps), aviso_fila: null }), `NFS-e da ${nf}: ligada ao pedido que já estava na fila`);
    return 'ligado';
  }
  await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'autorizada', cancelar_pedido_id: null, cancelar_erro: dados.erro || `A nuvem recusou (erro ${r.status}).`, cancelar_erros: [] }
    : { ...x, situacao: 'erro', erro: `Não foi para a fila: ${dados.erro || `a nuvem recusou (erro ${r.status})`}`, erros: [] }), `NFS-e da ${nf}: não foi para a fila`);
  throw new C.ErroUsuario(dados.erro || `A nuvem recusou (erro ${r.status}).`);
}

/**
 * Pede a NFS-e de uma NF (sem perguntar): o número é gasto antes de ir à fila (nunca se repete, nem se a internet cair no meio)
 * e sai dentro da gravação, do mais novo: na nuvem é um contador, e se outro aparelho usou o número a gravação é refeita com o
 * seguinte. Devolve 'ok', 'ligado' ou 'incerto' (mandarPedido); erro do cadastro ou da nuvem: exceção.
 */
async function pedirUma(f, ambiente) {
  const campo = N.campoNfse(ambiente);
  const e = buscar('emitentes', f.emitente_id);
  const pedidoEm = new Date().toISOString();
  const pedidoId = novoIdPedido();
  let dados = null;
  await alterar((db) => {
    const fa = R.buscar(db, 'faturas', f.id);
    if (!fa || !N.podeEmitir(fa, ambiente)) throw new C.ErroUsuario('Esta NF já tem NFS-e pedida ou autorizada (talvez em outro aparelho).');
    const ea = R.buscar(db, 'emitentes', fa.emitente_id);
    const serie = N.serieDa(ea);
    const numero = N.proximoNumeroDps(db, ea.id, ambiente, serie);
    const r = N.dadosDaNfse(db, fa, { ambiente, numero });
    if (r.problemas.length) throw new C.ErroUsuario(r.problemas.join(' '));
    dados = r.dados;
    N.guardarNumeroDps(db, ea.id, ambiente, serie, numero);
    R.atualizar(db, 'faturas', fa.id, { [campo]: { situacao: 'preparada', ambiente, serie, numero_dps: numero, id_dps: dados.id, pedido_id: pedidoId, pedido_em: pedidoEm, pedido_por: login() } }, login(), `NFS-e da NF nº ${R.numeroFatura(fa.numero)} pedida (${N.nomeDoAmbiente(ambiente)})`);
  });
  return mandarPedido(f, campo, { id: pedidoId, tipo: 'emitir', ambiente, cnpj: dados.cnpj, fatura_id: f.id, titulo: `NF ${dados.nf} · ${sigla(e)} · ${dados.toma.nome}`, xml: N.xmlDaDps(dados), id_dps: dados.id });
}

function conferirLigada() {
  if (!regra('nfse_nacional')) throw new C.ErroUsuario('A emissão da NFS-e nacional está desligada (Sistema → Regras do sistema).');
  if (!opera()) throw new C.ErroUsuario('Só operador ou administrador emite a NFS-e.');
}

export const ACOES_NFSE = {
  async pedirNfse({ id }) {
    conferirLigada();
    const ambiente = N.ambienteEmUso();
    const f = buscar('faturas', id);
    if (!f || !N.podeEmitir(f, ambiente)) throw new C.ErroUsuario('Esta NF já tem NFS-e pedida ou autorizada.');
    const e = buscar('emitentes', f.emitente_id);
    const previa = N.dadosDaNfse(d(), f, { ambiente });
    if (previa.problemas.length) throw new C.ErroUsuario(previa.problemas.join(' '));
    if (!await confirmar(`Emitir a NFS-e de ${reais(previa.dados.vServ)} da ${e.nome} para ${previa.dados.toma.nome}? ${ambiente === 'producao' ? 'É a nota de verdade: vai para o governo e o inquilino pode consultá-la.' : 'É o teste do governo: a nota não vale.'}`, { titulo: 'NFS-e nacional', sim: 'Emitir' })) return;
    const r = await pedirUma(f, ambiente);
    if (r === 'ok') aviso('NFS-e na fila: o programa do PC manda ao governo em até 1 minuto (o computador com o certificado precisa estar ligado).', 'ok');
    else if (r === 'ligado') { aviso('Esta NF já tinha um pedido na fila da nuvem: a NF passou a acompanhar esse pedido (nenhuma nota nova).', 'aviso'); await conferirRespostas({ silencioso: true }); }
    else aviso('A nuvem não confirmou o pedido: o sistema confere sozinho se ele chegou. Não peça de novo.', 'aviso');
    await mostrar();
  },
  /**
   * "Emitir as NFS-e do mês" (pacote 100mil, melhoria 44): as NFs prontas do mês, uma confirmação só; as que têm problema no
   * cadastro ficam de fora (a tela mostra o motivo). Uma nota por vez, cada uma com o seu número (o mesmo caminho de "Emitir").
   */
  async emitirNfseDoMes({ mes }) {
    conferirLigada();
    const ambiente = N.ambienteEmUso();
    const m = C.competenciaValida(mes, '');
    if (!m) return;
    const { prontas, comProblema } = N.nfsDoMes(d(), m, ambiente);
    if (!prontas.length) throw new C.ErroUsuario('Nenhuma NF pronta para emitir neste mês.');
    const total = prontas.reduce((t, x) => t + x.f.valor, 0);
    if (!await confirmar(`Emitir ${C.plural(prontas.length, 'NFS-e', 'NFS-e')} das NFs pagas em ${C.compBr(m)}, ${reais(total)} no total?${comProblema.length ? ` ${C.plural(comProblema.length, 'NF fica', 'NFs ficam')} de fora por falta de dados no cadastro (veja a lista na tela).` : ''} ${ambiente === 'producao' ? 'São notas de verdade: vão para o governo.' : 'É o teste do governo: as notas não valem.'}`, { titulo: 'NFS-e do mês', sim: 'Emitir todas', forte: ambiente === 'producao' })) return;
    const conta = { ok: 0, ligado: 0, incerto: 0, erro: [] };
    for (const { f } of prontas) {
      try { conta[await pedirUma(f, ambiente)] += 1; } catch (err) { conta.erro.push(`NF ${R.numeroFatura(f.numero)}: ${err.message}`); }
    }
    const partes = [`${C.plural(conta.ok, 'nota foi', 'notas foram')} para a fila`];
    if (conta.ligado) partes.push(`${conta.ligado} já tinha(m) pedido na fila`);
    if (conta.incerto) partes.push(`${conta.incerto} sem confirmação da nuvem (o sistema confere sozinho: não peça de novo)`);
    if (conta.erro.length) partes.push(`${conta.erro.length} não foi(ram): ${conta.erro.slice(0, 5).join('; ')}`);
    aviso(`${partes.join('; ')}. O programa do PC manda ao governo em até 1 minuto por nota.`, conta.erro.length || conta.incerto ? 'aviso' : 'ok');
    await mostrar();
  },
  /**
   * Fechamento do mês para o contador (pacote 100mil, melhoria 53): um .zip com o XML de cada NFS-e autorizada ou cancelada da
   * empresa no mês (pela data do pagamento) e a planilha com o imposto do governo ao lado da estimativa. O XML vem da fila da
   * nuvem (guardada 120 dias); depois disso, a planilha diz que ele está na pasta do contador.
   */
  async baixarFechamentoNfse({ mes, empresa }) {
    const m = C.competenciaValida(mes, '');
    const e = buscar('emitentes', empresa);
    if (!m || !e) return;
    const ambiente = N.ambienteEmUso();
    const campo = N.campoNfse(ambiente);
    const nfs = d().faturas.filter((f) => f.emitente_id === e.id && String(f.emissao || '').slice(0, 7) === m && f[campo] && ['autorizada', 'cancelada'].includes(f[campo].situacao))
      .sort((a, b) => a.numero - b.numero);
    if (!nfs.length) throw new C.ErroUsuario(`Nenhuma NFS-e autorizada ou cancelada da ${e.nome} em ${C.compBr(m)}.`);
    const JSZip = await jsZip();
    const zip = new JSZip();
    const linhas = [];
    for (const f of nfs) {
      const n = f[campo];
      const est = (N.dadosDaNfse(d(), f, { ambiente, numero: n.numero_dps }).dados || {}).estimativa || {};
      const imp = n.impostos || {};
      const nome = `${ambiente === 'producao' ? '' : 'TESTE '}NFSe ${n.numero || ''} NF ${R.numeroFatura(f.numero)}`;
      let xml = 'na pasta do contador (a fila da nuvem guarda 120 dias)';
      try { zip.file(S.limparNome(`${nome}.xml`), await baixarDaFila(n.pedido_id, 'nfse.xml')); xml = `${nome}.xml`; } catch { /* fora da fila: fica o aviso na planilha */ }
      if (n.situacao === 'cancelada' && n.cancelar_pedido_id) {
        try { zip.file(S.limparNome(`${nome} CANCELAMENTO.xml`), await baixarDaFila(n.cancelar_pedido_id, 'nfse.xml')); xml += ` e ${nome} CANCELAMENTO.xml`; } catch { /* idem */ }
      }
      linhas.push({ nf: R.numeroFatura(f.numero), numero: n.numero, chave: n.chave, situacao: n.situacao === 'cancelada' ? 'cancelada' : 'autorizada', data: dataBr(f.emissao), inquilino: f.tomador_nome,
        valor: f.valor, base: imp.base ?? null, cbs: imp.cbs ?? null, ibs: imp.ibs_uf == null && imp.ibs_mun == null ? null : (imp.ibs_uf || 0) + (imp.ibs_mun || 0),
        est_base: est.base ?? null, est_cbs: est.cbs ?? null, est_ibs: est.ibs_uf == null ? null : (est.ibs_uf || 0) + (est.ibs_mun || 0), xml });
    }
    zip.file(S.limparNome(`Impostos ${sigla(e)} ${m}.csv`), N.planilhaDoFechamento(linhas));
    baixar(await zip.generateAsync({ type: 'blob' }), S.limparNome(`NFS-e ${sigla(e)} ${m}.zip`));
  },
  async conferirNfse() {
    await conferirRespostas();
    await mostrar();
  },
  async tirarNfseDaFila({ id }) {
    conferirLigada();
    const campo = N.campoNfse(N.ambienteEmUso());
    const f = buscar('faturas', id);
    const n = f && f[campo];
    if (!n || !ANDAMENTO.includes(n.situacao)) return;
    const pedidoId = n.situacao === 'cancelando' ? n.cancelar_pedido_id : n.pedido_id;
    if (pedidoId) {
      const r = await pedir(`nfse/${encodeURIComponent(pedidoId)}`, { method: 'DELETE', headers: { 'X-Sistema': 'imoveis' } });
      if (!r.ok && r.status !== 404) { const x = ehJson(r) ? await r.json().catch(() => ({})) : {}; throw new C.ErroUsuario(x.erro || `Não consegui tirar da fila (erro ${r.status}).`); }
    }
    await gravarNfse(f.id, campo, (x) => (x.situacao === 'cancelando' ? { ...x, situacao: 'autorizada', cancelar_pedido_id: null, tentativa_erro: null, aviso_fila: null } : { ...x, situacao: 'erro', erro: 'Tirada da fila antes de ir ao governo.', erros: [], tentativa_erro: null, aviso_fila: null }),
      `NFS-e da NF nº ${R.numeroFatura(f.numero)} tirada da fila`);
    aviso('Pedido tirado da fila.', 'ok');
    await mostrar();
  },
  async baixarNfse({ id, campo, qual }) {
    const f = buscar('faturas', id);
    const n = f && f[campo === 'nfse' ? 'nfse' : 'nfse_teste'];
    if (!n || !n.pedido_id) throw new C.ErroUsuario('Esta NF não tem NFS-e autorizada.');
    const nome = `NFSe ${n.numero || ''} NF ${R.numeroFatura(f.numero)}`;
    if (qual === 'xml') baixar(new Blob([await baixarDaFila(n.pedido_id, 'nfse.xml')], { type: 'application/xml' }), S.limparNome(`${nome}.xml`));
    else {
      const comPdf = (await pedirJson(`nfse/${encodeURIComponent(n.pedido_id)}`)).pedido?.resultado?.com_pdf;
      const pdf = comPdf ? await baixarDaFila(n.pedido_id, 'danfse.pdf') : await pdfDaNota({ ...N.lerNotaAutorizada(await baixarDaFila(n.pedido_id, 'nfse.xml')), chave: n.chave, numero: n.numero }, f);
      baixar(pdf, S.limparNome(`${nome}.pdf`));
    }
  },
  /** Código IBGE do município dos imóveis (e o que falta), pelo CEP: a nota nacional pede o código. */
  async completarIbge() {
    if (!opera()) return;
    const faltam = d().imoveis.filter((i) => !/^\d{7}$/.test(String(i.codigo_municipio || '')) && String(i.cep || '').replace(/\D/g, '').length === 8);
    const porCep = new Map();
    for (const cep of [...new Set(faltam.map((i) => String(i.cep).replace(/\D/g, '')))].slice(0, 60)) {
      try { const r = await (await buscarComLimite(`https://viacep.com.br/ws/${cep}/json/`)).json(); if (/^\d{7}$/.test(String(r.ibge || ''))) porCep.set(cep, r.ibge); } catch { /* sem resposta: fica para depois */ }
    }
    const achados = faltam.filter((i) => porCep.has(String(i.cep).replace(/\D/g, '')));
    if (achados.length) await alterar((db) => achados.forEach((i) => R.atualizar(db, 'imoveis', i.id, { codigo_municipio: porCep.get(String(i.cep).replace(/\D/g, '')) }, login(), `${i.nome}: código IBGE do município pelo CEP`)));
    const sem = d().imoveis.filter((i) => !/^\d{7}$/.test(String(i.codigo_municipio || '')));
    aviso(`${achados.length} imóvel(is) com o código IBGE completado.${sem.length ? ` Ainda sem código: ${sem.map((i) => i.nome).slice(0, 8).join(', ')} (confira o CEP no cadastro).` : ''}`, sem.length ? 'aviso' : 'ok');
    await mostrar();
  },
};

export const FORMULARIOS_NFSE = {
  async cancelarNfse(form) {
    conferirLigada();
    const id = Number(form.dataset.id);
    const { motivo, texto } = Object.fromEntries(new FormData(form));
    const ambiente = N.ambienteEmUso();
    const campo = N.campoNfse(ambiente);
    const f = buscar('faturas', id);
    const n = f && f[campo];
    if (!n || n.situacao !== 'autorizada') throw new C.ErroUsuario('Esta NF não tem NFS-e autorizada para cancelar.');
    const e = buscar('emitentes', f.emitente_id);
    const xml = N.xmlDoCancelamento({ ambiente, cnpj: e.cnpj, chave: n.chave, motivo, texto });
    if (!await confirmar(`Pedir ao governo o cancelamento da NFS-e nº ${n.numero} (${reais(f.valor)}, ${f.tomador_nome})?`, { titulo: 'Cancelar a NFS-e', sim: 'Pedir o cancelamento', forte: ambiente === 'producao' })) return;
    const motivoTexto = `${(N.MOTIVOS_CANCELAMENTO.find(([v]) => v === motivo) || [])[1] || ''}: ${String(texto).trim()}`;
    // o código do pedido fica na NF antes de mandar: sem resposta da nuvem, a NF continua "cancelando" até saber
    const pedidoId = novoIdPedido();
    await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'cancelando', cancelar_pedido_id: pedidoId, cancelar_pedido_em: new Date().toISOString(), motivo: motivoTexto, cancelar_erro: null, cancelar_erros: [], tentativa_erro: null, aviso_fila: null }), `NFS-e nº ${n.numero} da NF nº ${R.numeroFatura(f.numero)}: cancelamento pedido`);
    const r = await mandarPedido(f, campo, { id: pedidoId, tipo: 'cancelar', ambiente, cnpj: String(e.cnpj).replace(/\D/g, ''), fatura_id: f.id, titulo: `Cancelar NFS-e ${n.numero} · NF ${R.numeroFatura(f.numero)}`, xml, chave_acesso: n.chave });
    if (r === 'ok') aviso('Cancelamento na fila: o programa do PC manda ao governo em até 1 minuto.', 'ok');
    else if (r === 'ligado') { aviso('Esta NFS-e já tinha um cancelamento na fila: a NF passou a acompanhá-lo.', 'aviso'); await conferirRespostas({ silencioso: true }); }
    else aviso('A nuvem não confirmou o pedido de cancelamento: o sistema confere sozinho se ele chegou. Não peça de novo.', 'aviso');
    await mostrar();
  },
};
