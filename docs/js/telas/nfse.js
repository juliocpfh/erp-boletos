// NFS-e nacional (decisão do dono de 06/12/2026): prévia da nota de cada NF (#/nfse?id=<id da NF>), o pedido à fila da nuvem
// (/api/nfse, nuvem/nfse.mjs), o cancelamento e a volta da resposta do governo para a NF (`faturas.nfse` na nota de verdade,
// `faturas.nfse_teste` no teste do governo). Quem assina e manda é o programa do PC. A montagem fica em ../nfse.js.
// Tela rara: carregada só quando usada (PARTES_ADIADAS, comum.js). Desligada pela regra `nfse_nacional`: só a prévia.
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
const mandar = (corpo) => pedirJson('nfse', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sistema': 'imoveis' }, body: JSON.stringify(corpo) });
async function baixarDaFila(id, arquivo) {
  const r = await pedir(`nfse/${encodeURIComponent(id)}/${arquivo}`, {}, 60000);
  if (!r.ok) throw new C.ErroUsuario(`Não consegui baixar o arquivo da nota (erro ${r.status}).`);
  return arquivo.endsWith('.pdf') ? new Blob([await r.arrayBuffer()], { type: 'application/pdf' }) : r.text();
}

const ANDAMENTO = ['preparada', 'na_fila', 'cancelando'];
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
  return telaDaFila();
}

function caixaLigada(ambiente) {
  if (!regra('nfse_nacional')) {
    return `<div class="alerta info"><b>Só a prévia.</b> A emissão da NFS-e nacional está desligada (Sistema → Regras do sistema → Nota fiscal nacional): nada vai ao governo.
      Confira aqui se os dados da nota estão certos; quando a nota começar de verdade, o administrador liga a regra.</div>`;
  }
  return `<div class="alerta ${ambiente === 'producao' ? 'aviso' : 'info'}">Emissão ligada, no <b>${N.nomeDoAmbiente(ambiente)}</b>${ambiente === 'producao' ? ': a nota vale de verdade e vai para o governo e para o inquilino.' : ': a nota não vale (é o ambiente de testes do governo, para conferir antes de ligar a de verdade).'}
    ${E.nuvem ? '' : ' A emissão só funciona pela internet (o programa do PC busca a nota na nuvem).'}</div>`;
}

function telaDaNf(f) {
  const ambiente = N.ambienteEmUso();
  const campo = N.campoNfse(ambiente);
  const n = f[campo];
  const e = buscar('emitentes', f.emitente_id);
  const { dados, problemas } = N.dadosDaNfse(d(), f, { ambiente, numero: n && n.numero_dps });
  const sit = N.situacaoDaNfse(f, ambiente);
  const ligada = regra('nfse_nacional') && E.nuvem && opera();
  const xml = dados ? N.xmlDaDps(dados) : '';
  const est = dados && dados.estimativa;
  const voltar = link(`#/faturas?mes=${f.emissao.slice(0, 7)}`, '← NFs');
  return `<div class="cabecalho"><h1>NFS-e nacional · NF nº ${R.numeroFatura(f.numero)} · ${esc(e ? e.nome : '?')}</h1><div class="acoes">${voltar}</div></div>
    ${caixaLigada(ambiente)}
    <div class="cartao"><h2>Situação ${etiqueta(sit.texto, sit.cor)}</h2>
      ${n && n.situacao === 'autorizada' ? caixaAutorizada(f, n, campo) : ''}
      ${n && n.situacao === 'cancelada' ? `<p>Cancelada em ${esc(C.dataBrDe(n.cancelada_em) || '')}. ${n.motivo ? `Motivo: ${esc(n.motivo)}.` : ''}</p>` : ''}
      ${n && ['rejeitada', 'erro'].includes(n.situacao) ? `<div class="alerta perigo">${esc(n.erro || 'O governo recusou a nota.')}${listaErros(n.erros)}
        <p class="suave">Corrija o que o governo apontou (no cadastro do inquilino, do imóvel ou da empresa) e peça a nota de novo: o sistema usa o próximo número.</p></div>` : ''}
      ${n && n.cancelar_erro ? `<div class="alerta perigo">O cancelamento não foi aceito: ${esc(n.cancelar_erro)}${listaErros(n.cancelar_erros)}</div>` : ''}
      ${n && ANDAMENTO.includes(n.situacao) ? `<p>Pedida em ${esc(C.dataBrDe(n.pedido_em) || '')} por ${esc(n.pedido_por || '')}. O programa do PC olha a fila a cada minuto.</p>
        ${ligada ? `<p>${botao('conferirNfse', 'Conferir a resposta do governo')} ${botao('tirarNfseDaFila', 'Tirar da fila', { id: f.id }, 'secundario pequeno', 'Tirar este pedido da fila? Só dá se o programa do PC ainda não mandou ao governo.')}</p>` : ''}` : ''}
      ${!n ? '<p class="suave">Nenhuma NFS-e pedida para esta NF neste ambiente.</p>' : ''}
      ${problemas.length ? `<div class="alerta aviso"><b>Falta acertar antes de emitir:</b><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
        ${problemas.some((p) => p.includes('código IBGE')) && opera() ? botao('completarIbge', 'Completar os códigos IBGE pelo CEP') : ''}</div>` : ''}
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
    ${ligada && campo === N.campoNfse(N.ambienteEmUso()) ? `<details><summary class="link-botao">Cancelar a NFS-e</summary>
      <form data-form="cancelarNfse" data-id="${f.id}" class="acoes" style="margin-top:8px;flex-wrap:wrap">
        <select name="motivo">${N.MOTIVOS_CANCELAMENTO.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>
        <input name="texto" minlength="15" maxlength="255" placeholder="Explique (ex.: valor do aluguel informado errado)" style="min-width:320px" required>
        <button class="perigo pequeno">Pedir o cancelamento</button></form>
      <p class="suave">O governo só cancela dentro do prazo do município (depois, é preciso pedir à prefeitura). Cancelada, a NF do sistema pode ser cancelada ou corrigida e a NFS-e pedida de novo.</p></details>` : ''}`;
}

function telaDaFila() {
  const ambiente = N.ambienteEmUso();
  const campo = N.campoNfse(ambiente);
  const com = d().faturas.filter((f) => f[campo]).sort((a, b) => b.numero - a.numero).slice(0, 200);
  return `<div class="cabecalho"><h1>NFS-e nacional</h1><div class="acoes">${link('#/faturas', '← NFs')}</div></div>
    ${caixaLigada(ambiente)}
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
  const { pedidos = [] } = await pedirJson('nfse');
  const porId = new Map(pedidos.map((p) => [p.id, p]));
  let mudou = 0;
  for (const f of pendentes) {
    for (const campo of ['nfse', 'nfse_teste']) {
      const n = f[campo];
      if (!n || !ANDAMENTO.includes(n.situacao)) continue;
      const cancelando = n.situacao === 'cancelando';
      const p = porId.get(cancelando ? n.cancelar_pedido_id : n.pedido_id);
      if (!p) {
        if (n.situacao === 'preparada' && Date.parse(n.pedido_em) > Date.now() - 10 * 60000) continue; // ainda indo para a fila
        await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'autorizada', cancelar_erro: 'O pedido de cancelamento sumiu da fila. Peça de novo.', cancelar_erros: [] }
          : { ...x, situacao: 'erro', erro: 'O pedido sumiu da fila da nuvem (tirado por outra pessoa?). Peça a nota de novo.', erros: [] }), `NFS-e da NF nº ${R.numeroFatura(f.numero)}: pedido sumiu da fila`);
        mudou += 1;
        continue;
      }
      if (p.situacao === 'pendente') continue;
      const producao = campo === 'nfse';
      const nome = `${producao ? '' : 'TESTE '}NFSe ${p.resultado && p.resultado.numero ? p.resultado.numero : ''} NF ${R.numeroFatura(f.numero)} ${sigla(buscar('emitentes', f.emitente_id) || { nome: 'empresa' })}`;
      if (p.situacao === 'erro') {
        await gravarNfse(f.id, campo, (x) => (cancelando ? { ...x, situacao: 'autorizada', cancelar_erro: p.erro, cancelar_erros: p.erros || [] }
          : { ...x, situacao: p.recusada ? 'rejeitada' : 'erro', erro: p.erro, erros: p.erros || [], alertas: p.alertas || [] }),
        `NFS-e da NF nº ${R.numeroFatura(f.numero)}: ${cancelando ? 'cancelamento não aceito' : p.recusada ? 'recusada pelo governo' : 'não foi mandada'}`);
        mudou += 1;
        continue;
      }
      // feito
      const xml = await baixarDaFila(p.id, 'nfse.xml');
      if (cancelando) {
        const arquivos = producao ? await guardarNaPasta(f, `NFSe ${n.numero} NF ${R.numeroFatura(f.numero)} CANCELAMENTO`, xml, null) : null;
        await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'cancelada', cancelada_em: p.feito_em, cancelar_erro: null, cancelar_erros: [], ...(arquivos ? { arquivo_cancelamento: arquivos.xml } : {}) }),
          `NFS-e nº ${n.numero} da NF nº ${R.numeroFatura(f.numero)} cancelada no governo`);
      } else {
        const nota = N.lerNotaAutorizada(xml);
        const pdf = p.resultado.com_pdf ? await baixarDaFila(p.id, 'danfse.pdf') : await pdfDaNota({ ...nota, chave: nota.chave || p.resultado.chave_acesso, numero: nota.numero || p.resultado.numero }, f);
        const arquivos = producao ? await guardarNaPasta(f, nome, xml, pdf) : null;
        await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'autorizada', chave: p.resultado.chave_acesso, numero: nota.numero || p.resultado.numero, autorizada_em: nota.processada_em || p.resultado.data || p.feito_em,
          impostos: { base: nota.base, cbs: nota.cbs, ibs_uf: nota.ibs_uf, ibs_mun: nota.ibs_mun, total: nota.total }, alertas: p.alertas || [], erro: null, erros: [], ...(arquivos ? { arquivos } : {}) }),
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
function conferirLigada() {
  if (!regra('nfse_nacional')) throw new C.ErroUsuario('A emissão da NFS-e nacional está desligada (Sistema → Regras do sistema).');
  if (!opera()) throw new C.ErroUsuario('Só operador ou administrador emite a NFS-e.');
}

export const ACOES_NFSE = {
  async pedirNfse({ id }) {
    conferirLigada();
    const ambiente = N.ambienteEmUso();
    const campo = N.campoNfse(ambiente);
    const f = buscar('faturas', id);
    if (!f || !N.podeEmitir(f, ambiente)) throw new C.ErroUsuario('Esta NF já tem NFS-e pedida ou autorizada.');
    const e = buscar('emitentes', f.emitente_id);
    const serie = N.serieDa(e);
    const numero = N.proximoNumeroDps(d(), e.id, ambiente, serie);
    const { dados, problemas } = N.dadosDaNfse(d(), f, { ambiente, numero });
    if (problemas.length) throw new C.ErroUsuario(problemas.join(' '));
    if (!await confirmar(`Emitir a NFS-e de ${reais(dados.vServ)} da ${e.nome} para ${dados.toma.nome}? ${ambiente === 'producao' ? 'É a nota de verdade: vai para o governo e o inquilino pode consultá-la.' : 'É o teste do governo: a nota não vale.'}`, { titulo: 'NFS-e nacional', sim: 'Emitir' })) return;
    // o número é gasto antes de ir à fila: nunca se repete, nem se a internet cair no meio
    const pedidoEm = new Date().toISOString();
    await alterar((db) => {
      N.guardarNumeroDps(db, e.id, ambiente, serie, numero);
      R.atualizar(db, 'faturas', f.id, { [campo]: { situacao: 'preparada', ambiente, serie, numero_dps: numero, id_dps: dados.id, pedido_em: pedidoEm, pedido_por: login() } }, login(), `NFS-e da NF nº ${R.numeroFatura(f.numero)} pedida (${N.nomeDoAmbiente(ambiente)})`);
    });
    try {
      const { pedido } = await mandar({ tipo: 'emitir', ambiente, cnpj: dados.cnpj, fatura_id: f.id, titulo: `NF ${dados.nf} · ${sigla(e)} · ${dados.toma.nome}`, xml: N.xmlDaDps(dados), id_dps: dados.id });
      await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'na_fila', pedido_id: pedido.id }), `NFS-e da NF nº ${R.numeroFatura(f.numero)} na fila do programa do PC`);
      aviso('NFS-e na fila: o programa do PC manda ao governo em até 1 minuto (o computador com o certificado precisa estar ligado).', 'ok');
    } catch (err) {
      await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'erro', erro: `Não foi para a fila: ${err.message}`, erros: [] }), `NFS-e da NF nº ${R.numeroFatura(f.numero)}: não foi para a fila`);
      throw err;
    }
    await mostrar();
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
    await gravarNfse(f.id, campo, (x) => (x.situacao === 'cancelando' ? { ...x, situacao: 'autorizada', cancelar_pedido_id: null } : { ...x, situacao: 'erro', erro: 'Tirada da fila antes de ir ao governo.', erros: [] }),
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
    const { pedido } = await mandar({ tipo: 'cancelar', ambiente, cnpj: String(e.cnpj).replace(/\D/g, ''), fatura_id: f.id, titulo: `Cancelar NFS-e ${n.numero} · NF ${R.numeroFatura(f.numero)}`, xml, chave_acesso: n.chave });
    const motivoTexto = `${(N.MOTIVOS_CANCELAMENTO.find(([v]) => v === motivo) || [])[1] || ''}: ${String(texto).trim()}`;
    await gravarNfse(f.id, campo, (x) => ({ ...x, situacao: 'cancelando', cancelar_pedido_id: pedido.id, motivo: motivoTexto, cancelar_erro: null, cancelar_erros: [] }), `NFS-e nº ${n.numero} da NF nº ${R.numeroFatura(f.numero)}: cancelamento pedido`);
    aviso('Cancelamento na fila: o programa do PC manda ao governo em até 1 minuto.', 'ok');
    await mostrar();
  },
};
