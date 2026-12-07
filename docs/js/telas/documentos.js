// Documentos gerados: impressão, contrato por modelo, vistoria (e o modelo de vistoria), recibo de chaves, termo aditivo,
// modelos de contrato, PDF/Word e logo.
import { botaoEmail } from './emails.js';
import { alterar, bibliotecasPdf, E, login, podeCompartilharArquivo, podeUsuario } from '../app.js';
import * as S from '../armazenamento.js';
import * as AS from '../assinatura.js';
import * as C from '../calculos.js';
import { dataBr } from '../calculos.js';
import * as K from '../contratos.js';
import * as DL from '../documentos-locacao.js';
import { avisosDeCorte, faturaHtml } from '../fatura.js';
import * as F from '../formularios.js';
import { esc } from '../formularios.js';
import { MODELOS_PADRAO } from '../modelos-contrato.js';
import { documentoAtivo, TIPOS_DOCUMENTO } from '../modelos-documentos.js';
import * as REC from '../recibos.js';
import * as R from '../regras.js';
import { demonstrativo } from './cobrancas.js';
import { botao, buscar, d, link, naoEncontrado, opera, ordenar, pastaDoEscopo, urls } from './comum.js';
import { botoesReajuste, cartaReajuste } from './reajustes.js';
import { caixaAssinaturaDoc } from './assinatura-documentos.js';

export async function telaImprimir(rota) {
  const tipo = rota.partes[1];
  // "Baixar PDF" da página: o que está em ``seletor``, com o nome do arquivo
  // "Compartilhar PDF" (celular que manda arquivo pelo WhatsApp, e-mail…: melhoria 31): o mesmo PDF, pela lista do aparelho
  const voltar = (pdf = null) => `<div class="acoes nao-imprimir" style="margin:12px 0"><button data-acao="imprimir">Imprimir</button>${pdf ? botao('baixarPdfTela', 'Baixar PDF', pdf, 'secundario') : ''}${pdf && podeCompartilharArquivo() ? botao('compartilharPdfTela', '📤 Compartilhar PDF', pdf, 'secundario') : ''}<button class="secundario" data-acao="voltar">Voltar</button></div>`;
  if (tipo === 'carta') {
    const c = buscar('contratos', rota.q.contrato);
    if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
    if (!C.competenciaValida(rota.q.comp)) return naoEncontrado('Carta não encontrada: falta o mês do reajuste', '#/reajustes', 'Ver os reajustes');
    const r = R.reajusteNaCompetencia(d(), c, rota.q.comp);
    const carta = cartaReajuste(c, rota.q.comp);
    // sem o índice, não há carta (só o aviso): sem botão de PDF
    return `<div class="impressao">${voltar(carta.includes('class="carta"') ? { seletor: '.impressao .carta', nome: nomeArquivoDoc('Carta reajuste', c, rota.q.comp) } : null)}
      ${r && opera() ? `<div class="acoes nao-imprimir" style="margin-bottom:12px">${botoesReajuste(c, r, true)}</div>` : ''}
      ${await caixaAssinaturaDoc('carta_reajuste', rota.q)}${carta}</div>`;
  }
  if (['contrato', 'vistoria', 'chaves', 'aditivo', 'documento'].includes(tipo)) {
    const m = await documentoMontado(tipo, rota.q);
    if (!m) return naoEncontrado('Registro não encontrado', '#/inquilinos', 'Ver os inquilinos');
    const falta = m.exemplo ? [] : K.pendenciasDoContrato(d(), m.c);
    const volta = m.exemplo ? '#/modelos-contrato' : m.volta ? m.volta : tipo === 'documento' ? `#/documento-gerar?modelo=${m.modelo.id}&contrato=${m.c.id}`
      : tipo === 'contrato' ? `#/contrato-gerar/${m.c.id}?modelo=${m.modelo.id}` : `#/contrato/${m.c.id}?ir=${tipo === 'aditivo' ? 'aditivos' : 'documentos'}`;
    return `<div class="impressao">
      <div class="acoes nao-imprimir" style="margin:12px 0"><button data-acao="imprimir">Imprimir</button>${botao('documentoPdf', 'Baixar PDF', {}, 'secundario')}${botao('documentoWord', 'Baixar Word', {}, 'secundario')}
        ${tipo === 'vistoria' && opera() ? link(`#/vistoria/${m.v.id}`, 'Editar a vistoria', 'botao secundario') : ''}
        ${tipo === 'aditivo' && opera() && !m.a.arquivo && m.a.tipo !== K.TIPO_ADITIVO_VALOR ? link(m.a.documento ? `#/documento-gerar?modelo=${m.a.modelo_doc}&contrato=${m.c.id}` : `#/aditivo/${m.a.id}`, 'Editar o aditivo', 'botao secundario') : ''}
        ${m.registro && !m.a && opera() && !m.registro.arquivo ? link(`#/documento-gerar?modelo=${m.registro.modelo_doc}&contrato=${m.c.id}`, 'Gerar de novo (mudar os campos)', 'botao secundario') : ''}
        <a class="botao secundario" href="${volta}">Voltar</a></div>
      ${m.exemplo ? `<div class="alerta info nao-imprimir"><b>Exemplo com dados fictícios</b> (Maria de Teste Souza, CPF de teste 529.982.247-25), para ler e ajustar o texto do modelo "${esc(m.modelo.nome)}". ${opera() ? link(`#/modelo-contrato/${m.modelo.id}`, 'Editar o texto do modelo', '') : ''}</div>` : ''}
      ${m.semCampos ? `<div class="alerta aviso nao-imprimir">Os campos deste documento saíram em branco (linha para preencher à mão). ${link(volta, 'Preencher os campos', '')}</div>` : ''}
      ${!m.semCampos && m.emBranco && m.emBranco.length ? `<div class="alerta aviso nao-imprimir" data-em-branco><b>Sai em branco (linha para preencher à mão):</b> ${m.emBranco.map(esc).join('; ')}.${m.registro && !m.registro.arquivo && opera() ? ` ${link(`#/documento-gerar?modelo=${m.registro.modelo_doc}&contrato=${m.c.id}`, 'Preencher e gerar de novo', '')}` : ''}</div>` : ''}
      ${falta.length ? `<div class="alerta aviso nao-imprimir"><b>Faltam dados no cadastro:</b> ${falta.map(esc).join('; ')}.</div>` : ''}
      ${tipo === 'vistoria' && m.semSituacao ? `<div class="alerta aviso nao-imprimir">${m.semSituacao} item(ns) do modelo ficaram sem situação e não saem no documento.</div>` : ''}
      ${tipo === 'contrato' || tipo === 'aditivo' ? await caixaAssinaturaDoc(tipo, rota.q) : ''}
      ${tipo === 'chaves' && !m.temChaves ? `<div class="alerta aviso nao-imprimir">Sem a relação de chaves: o recibo sai com linhas em branco. Informe as chaves no imóvel (Editar) ou na vistoria de entrada.</div>` : ''}
      ${K.contratoHtml(m.blocos, { logo: d().logo, rodape: m.rodape })}</div>`;
  }
  if (tipo === 'declaracao') {
    const c = buscar('contratos', rota.q.contrato);
    if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
    const ano = Number(rota.q.ano) || new Date().getFullYear() - 1;
    const r = R.declaracaoAnual(d(), c.id, ano);
    const anos = [...new Set(d().faturas.map((f) => Number(String(f.emissao).slice(0, 4))))].sort((a, b) => b - a);
    const abas = `<div class="acoes nao-imprimir" style="margin-bottom:12px"><span class="suave">Ano-calendário:</span> ${(anos.length ? anos : [ano]).map((a) => link(`#/imprimir/declaracao?contrato=${c.id}&ano=${a}`, String(a), `botao ${a === ano ? '' : 'secundario '}pequeno`)).join(' ')} · ${botaoEmail('informe_ir', { contrato: c.id })}</div>`;
    const semNf = r.semNf && r.semNf.length ? `<div class="alerta aviso nao-imprimir">${r.semNf.length} aluguel(is) pago(s) em ${ano} sem NF (boleto de controle), somando ${C.reais(r.totalSemNf)}: não entram nesta declaração, que é feita pelas NFs. Confira com o contador como declarar esses valores.</div>` : '';
    return `<div class="impressao">${voltar(r.empresas.length ? { seletor: '.impressao .declaracoes', nome: nomeArquivoDoc('Declaracao anual aluguel', c, String(ano)) } : null)}${abas}${semNf}
      ${r.empresas.length ? `<div class="declaracoes">${r.empresas.map((g) => declaracaoHtml(r, g)).join('')}</div>` : `<div class="alerta info">Nenhuma NF de aluguel emitida para ${esc(c.inquilino_nome)} em ${ano}.</div>`}</div>`;
  }
  if (tipo === 'recibo') {
    const alvo = alvoDoRecibo(rota.q);
    if (!alvo) return naoEncontrado('Ficha ou inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
    const volta = alvo.ficha ? `#/ficha/${alvo.ficha.id}` : `#/contrato/${alvo.contrato.id}`;
    const disp = REC.reciboDisponivel(d(), rota.q.tipo, alvo);
    if (!disp.ok) return `<p class="suave"><a href="${volta}">← Voltar</a></p><div class="alerta aviso">${esc(disp.motivo)}</div>`;
    const r = REC.montarRecibo(d(), rota.q.tipo, alvo);
    return `<div class="impressao">${voltar({ seletor: '.impressao .carta', nome: S.limparNome(r.arquivo) })}${await caixaAssinatura(rota.q.tipo, alvo)}${reciboHtml(r)}</div>`;
  }
  if (tipo === 'demonstrativos') {
    const ids = rota.q.ids ? new Set(rota.q.ids.split(',').map(Number)) : null;
    const nomeImovel = (cb) => ((buscar('imoveis', (buscar('contratos', cb.contrato_id) || {}).imovel_id) || {}).nome || '');
    // boletos marcados (ids): todos, de qualquer mês; o mês inteiro: sem os boletos em acordo (viraram as parcelas, não se cobram)
    const lista = d().cobrancas.filter((x) => (ids ? ids.has(x.id) : x.competencia === rota.q.comp && !R.emAcordo(x)))
      .sort((a, b) => nomeImovel(a).localeCompare(nomeImovel(b), 'pt-BR'));
    const um = lista.length === 1 && buscar('contratos', lista[0].contrato_id);
    const nome = um ? nomeArquivoDoc('Demonstrativo boleto', um, lista[0].competencia) : S.limparNome(`Demonstrativos boletos ${rota.q.comp || ''}`);
    return `<div class="impressao">${voltar(lista.length ? { seletor: '.lista-demonstrativos', nome } : null)}<div class="lista-demonstrativos">${lista.map(demonstrativo).join('') || '<p>Nenhum boleto.</p>'}</div></div>`;
  }
  let fs = d().faturas.filter((f) => f.situacao === 'Emitida');
  const numeros = rota.q.numeros ? new Set(rota.q.numeros.split(',').map(Number)) : null;
  fs = numeros ? fs.filter((f) => numeros.has(f.numero)) : rota.q.numero ? fs.filter((f) => f.numero === Number(rota.q.numero)) : fs.filter((f) => f.emissao.slice(0, 7) === rota.q.mes);
  fs.sort((a, b) => a.numero - b.numero || a.id - b.id);
  // texto que não cabe na NF é cortado (fatura.js, LIMITES_NF): avisa antes de imprimir ou baixar (o aviso não sai na impressão)
  const cortes = avisosDeCorte(fs);
  const avisoCortes = cortes.length ? `<div class="alerta aviso nao-imprimir aviso-corte-nf"><b>Texto cortado na NF</b> (a NF tem tamanho fixo; sai assim na impressão, no PDF e no Excel):<ul>${cortes.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
  return `<div class="impressao">${voltar()}${avisoCortes}${rota.q.numero && fs.length ? `<p class="nao-imprimir acoes">${fs.map((f) => botao('pdf', `Baixar PDF${fs.length > 1 ? ` (${esc(buscar('emitentes', f.emitente_id).nome)})` : ''}`, { id: f.id }, 'secundario pequeno')).join('')}${botao('excel', 'Baixar este número em Excel', { numero: rota.q.numero })}</p>` : ''}
    ${fs.length ? `<div class="rolagem-nf">${fs.map((f) => faturaHtml(f, buscar('emitentes', f.emitente_id))).join('')}</div>` : '<p>Nenhuma NF.</p>'}</div>`;
}

// --------------------------------------------------------------------------
// Contrato de locação gerado a partir de um modelo
// --------------------------------------------------------------------------
/** Testemunhas usadas da última vez (só neste computador). */
function testemunhasLembradas() {
  try { return JSON.parse(localStorage.getItem('testemunhas_contrato')) || {}; } catch { return {}; }
}

function contratoMontado(q) {
  const c = buscar('contratos', q.contrato);
  if (!c) return null;
  const modelos = K.modelosDe(d());
  const modelo = modelos.find((m) => m.id === Number(q.modelo)) || modelos[0];
  const testemunhas = [[q.t1, q.c1], [q.t2, q.c2]].map(([nome, cpf]) => ({ nome: nome || '', cpf: cpf || '' }));
  const dados = K.dadosDoContrato(d(), c, { data: q.data || c.vigencia_inicio || C.hojeIso(), testemunhas });
  return { c, modelo, dados, blocos: K.montarContrato(modelo.texto, dados) };
}

/** Fim de cada linha de um parágrafo do documento, na ordem. */
function linhasDoParagrafo(p) {
  const r = document.createRange();
  r.selectNodeContents(p);
  const fins = [];
  let inicioLinha = -Infinity;
  for (const x of [...r.getClientRects()].filter((q) => q.height > 0).sort((a, b) => a.top - b.top)) {
    if (!fins.length || x.top >= fins[fins.length - 1] - 2) { fins.push(x.bottom); inicioLinha = x.top; }
    else if (x.top - inicioLinha < 2) fins[fins.length - 1] = Math.max(fins[fins.length - 1], x.bottom);
  }
  return fins;
}

/**
 * Onde a folha pode terminar (distância do topo do documento). Como no Word: nunca logo depois de um título (ele vai com o
 * texto) e o parágrafo pode continuar na folha seguinte, com pelo menos 2 linhas em cada folha.
 */
export function cortesDoDocumento(el, topo = el.getBoundingClientRect().top) {
  const blocos = [...el.querySelectorAll('.ct-pagina > * > tr > td > *, .ct-tabela tr, .ct-fotos figure, .ct-grupo-assina, .ct-assina, .demonstrativo, tr, p, li, h2, h3')]
    .filter((x) => !x.matches('h1, h2, h3')).map((x) => x.getBoundingClientRect().bottom);
  const linhas = [...el.querySelectorAll('.ct-par')].flatMap((p) => linhasDoParagrafo(p).slice(1, -2));
  return [...blocos, ...linhas].map((y) => y - topo).sort((a, b) => a - b);
}

/**
 * Marca-d'água do PDF: a logo do documento quase transparente (5%, como na tela) em PNG, com 14 cm de largura (no máximo
 * 20 cm de altura), para pôr no centro de cada folha. Null sem logo.
 */
async function marcaDaguaPdf(img) {
  if (!img || !img.getAttribute('src')) return null;
  const logo = new Image();
  logo.src = img.getAttribute('src');
  await logo.decode();
  const canvas = document.createElement('canvas');
  canvas.width = logo.naturalWidth || 1000;
  canvas.height = logo.naturalHeight || 1000;
  const g = canvas.getContext('2d');
  g.globalAlpha = 0.05;
  g.drawImage(logo, 0, 0, canvas.width, canvas.height);
  const prop = canvas.height / canvas.width;
  const largura = Math.min(140, 200 / prop);
  return { png: canvas.toDataURL('image/png'), largura, altura: largura * prop };
}

/**
 * PDF A4 do documento que está na tela: a imagem do documento é cortada em folhas entre um bloco e outro
 * (parágrafo, linha de tabela, foto, assinatura) ou entre as linhas de um parágrafo, com o rodapé das empresas e "Página X de Y" embaixo.
 */
// A imagem do documento tem limite de tamanho no navegador: 32.767 pixels de altura (Chrome) e, no iPhone, cerca de 16,7 milhões
// de pixels no total. Documento que passa disso (contrato longo, vistoria com muitas fotos) é fotografado em lotes de folhas.
const ESCALA_PDF = 2;
function alturaQueCabe(el) {
  const toque = /iP(hone|ad|od)/.test(navigator.userAgent) || !!window.matchMedia?.('(hover: none) and (pointer: coarse)').matches;
  const larguraPx = Math.max(1, Math.ceil(el.offsetWidth) * ESCALA_PDF);
  return Math.floor(Math.min(32000, (toque ? 16000000 : 200000000) / larguraPx) / ESCALA_PDF); // em pixels da tela
}

/**
 * Logo da empresa em JPEG (fundo branco, até 600 pixels de largura) para a página da assinatura digital: { bin (texto
 * binário), largura, altura }. Null sem logo ou se a imagem não abrir.
 */
async function logoJpeg(src) {
  if (!src) return null;
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    const larg = Math.min(600, img.naturalWidth || 600);
    const alt = Math.max(1, Math.round(larg * ((img.naturalHeight || 1) / (img.naturalWidth || 1))));
    const canvas = document.createElement('canvas');
    canvas.width = larg; canvas.height = alt;
    const g = canvas.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, larg, alt);
    g.drawImage(img, 0, 0, larg, alt);
    return { bin: atob(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]), largura: larg, altura: alt };
  } catch { return null; }
}

/**
 * Para a assinatura digital (24/11/2026): marca no PDF, para o programa do PC, onde fica a linha de assinatura da empresa
 * (a folha e o retângulo, em pontos do PDF, com a origem embaixo à esquerda) e leva a logo em JPEG. Vai no catálogo, em
 * /ImoveisAssinatura, que os leitores de PDF ignoram; o programa desenha ali o selo na mesma atualização que assina
 * (atualizador-pc/assinar-pdf.mjs), então o selo só aparece quando a assinatura existe de verdade e com a hora certa.
 */
function marcarAssinatura(pdf, local, logo) {
  if (!local && !logo) return;
  let nLogo = 0;
  if (logo) pdf.internal.events.subscribe('postPutResources', () => {
    nLogo = pdf.internal.newObject();
    pdf.internal.write(`<< /Type /XObject /Subtype /Image /Width ${logo.largura} /Height ${logo.altura} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bin.length} >>`);
    pdf.internal.write('stream');
    pdf.internal.write(logo.bin);
    pdf.internal.write('endstream');
    pdf.internal.write('endobj');
  });
  pdf.internal.events.subscribe('putCatalog', () => {
    const r = (v) => Math.round(v * 100) / 100;
    pdf.internal.write(`/ImoveisAssinatura << ${local ? `/Pagina ${local.pagina} /Rect [${local.rect.map(r).join(' ')}]` : ''}${nLogo ? ` /Logo ${nLogo} 0 R` : ''} >>`);
  });
}

/**
 * ``alturaMaxima`` (pixels da tela): só para testar o desenho em lotes; o normal é o limite do aparelho. ``assinatura``: { logo }
 * para o PDF que vai para a assinatura digital (marcarAssinatura).
 */
export async function pdfDoDocumento(el, rodape = [], { margemLado = 0, alturaMaxima = 0, assinatura = null } = {}) {
  const { html2canvas, jsPDF } = await bibliotecasPdf();
  const caixa = el.getBoundingClientRect();
  const topo = caixa.top;
  // o link das fotos continua clicável no PDF (área do link na folha certa)
  const links = [...el.querySelectorAll('.ct-link a')].map((a) => { const x = a.getBoundingClientRect(); return { url: a.href, x: x.left - caixa.left, y: x.top - topo, w: x.width, h: x.height }; });
  const cortes = cortesDoDocumento(el, topo);
  // [nova página] do modelo (ex.: o resumo em perguntas e respostas): a folha termina ali
  const quebras = [...el.querySelectorAll('.ct-nova-pagina')].map((x) => x.getBoundingClientRect().top - topo);
  const marca = await marcaDaguaPdf(el.querySelector('.ct-marca'));
  const opcoes = { scale: ESCALA_PDF, backgroundColor: '#ffffff', onclone: (doc) => {
    // a marca-d'água da tela repete a cada altura de A4, mas as folhas do PDF são cortadas entre os blocos: sai da imagem
    // e entra por cima de cada folha, sempre no centro (como na impressão e no Word)
    doc.querySelectorAll('.ct-rodape, .ct-marcas').forEach((x) => x.remove());
    // borda transparente, não tirada: sem ela o documento ficava 2 px mais largo, as linhas quebravam diferente e o texto
    // andava até ~25 px no fim, fora dos cortes medidos na tela (o [nova página] do resumo saía uma linha depois)
    doc.querySelectorAll('.contrato').forEach((x) => { x.style.borderColor = 'transparent'; x.style.boxShadow = 'none'; });
  } };
  const largura = 210 - 2 * margemLado;
  const pxMm = el.offsetWidth / largura;
  const [margemTopo, margemPe] = [12, 24];
  // 1ª folha: começa na logo (sem a margem branca da caixa), que fica a 1 cm da borda de cima, como na impressão e no Word
  const capa = el.querySelector('.ct-capa');
  const inicio = capa ? Math.max(0, capa.getBoundingClientRect().top - topo) : 0;
  const topoDa = (n) => (n || !capa ? margemTopo : K.LOGO.topoCm * 10);
  const alturaFolha = (297 - margemTopo - margemPe) * pxMm;
  const total = el.offsetHeight;
  const fatias = [];
  for (let ini = inicio; ini < total - 1;) {
    if (fatias.length && !cortes.some((y) => y > ini + 2)) break; // depois do último bloco só há espaço em branco
    let fim = ini + alturaFolha + (fatias.length ? 0 : (margemTopo - topoDa(0)) * pxMm);
    if (fim >= total) fim = total;
    else fim = cortes.filter((y) => y > ini + alturaFolha * 0.4 && y <= fim).pop() || fim;
    const quebra = quebras.find((y) => y > ini + 2 && y < fim);
    if (quebra !== undefined) fim = quebra;
    fatias.push([ini, fim]);
    ini = fim;
  }
  // cabe numa imagem só (o caso comum): uma fotografia do documento inteiro, como sempre. Senão, um lote de folhas por vez.
  const limite = alturaMaxima || alturaQueCabe(el);
  const lotes = [];
  if (total <= limite) lotes.push({ inteiro: true, ini: 0, fim: total, fatias });
  else {
    for (const f of fatias) {
      const ultimo = lotes.at(-1);
      if (ultimo && f[1] - ultimo.ini <= limite) { ultimo.fim = f[1]; ultimo.fatias.push(f); } else lotes.push({ ini: f[0], fim: f[1], fatias: [f] });
    }
  }
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  if (assinatura) {
    // a linha "______" da empresa: a folha onde caiu e o retângulo em pontos (1 mm = 72/25,4 pt; A4 = 841,89 pt de altura)
    // (recibos: .assina-linha; contrato e termo aditivo: a .ct-linha do quadro de assinaturas, 2026-11-24)
    const linha = el.querySelector('[data-assina-empresa] .assina-linha, [data-assina-empresa] .ct-linha');
    let local = null;
    if (linha) {
      const x = linha.getBoundingClientRect();
      const yDoc = x.top - topo;
      const k = fatias.findIndex(([ini, fim]) => yDoc >= ini && yDoc < fim);
      if (k >= 0) {
        const pt = (mm) => (mm * 72) / 25.4;
        const esq = pt(margemLado + (x.left - caixa.left) / pxMm);
        const cima = pt(topoDa(k) + (yDoc - fatias[k][0]) / pxMm);
        local = { pagina: k + 1, rect: [esq, 841.89 - cima - pt(x.height / pxMm), esq + pt(x.width / pxMm), 841.89 - cima] };
      }
    }
    marcarAssinatura(pdf, local, await logoJpeg(assinatura.logo));
  }
  let n = 0;
  for (const lote of lotes) {
    const canvas = await html2canvas(el, lote.inteiro ? opcoes : { ...opcoes, y: lote.ini, height: Math.ceil(lote.fim - lote.ini) });
    const escala = canvas.width / el.offsetWidth;
    for (const [ini, fim] of lote.fatias) {
    if (n) pdf.addPage();
    const pedaco = document.createElement('canvas');
    pedaco.width = canvas.width;
    pedaco.height = Math.round((fim - ini) * escala);
    const g = pedaco.getContext('2d');
    // fundo branco: o último pedaço pode passar 1 pixel do fim da imagem, e o pixel vazio virava um risco preto no JPEG
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, pedaco.width, pedaco.height);
    const y = Math.round((ini - lote.ini) * escala);
    const h = Math.min(pedaco.height, canvas.height - y);
    if (h > 0) g.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    pdf.addImage(pedaco.toDataURL('image/jpeg', 0.92), 'JPEG', margemLado, topoDa(n), largura, (fim - ini) / pxMm);
    if (marca) pdf.addImage(marca.png, 'PNG', 105 - marca.largura / 2, 148.5 - marca.altura / 2, marca.largura, marca.altura, 'marca-dagua');
    for (const l of links.filter((x) => x.y >= ini && x.y < fim)) pdf.link(margemLado + l.x / pxMm, topoDa(n) + (l.y - ini) / pxMm, l.w / pxMm, l.h / pxMm, { url: l.url });
    pdf.setFontSize(8).setTextColor(102);
    pdf.text(`Página ${n + 1} de ${fatias.length}`, 190, 297 - margemPe + 6, { align: 'right' });
    pdf.setDrawColor(153).line(20, 297 - margemPe + 8, 190, 297 - margemPe + 8);
    rodape.forEach((linha, k) => pdf.text(linha, 105, 297 - margemPe + 12 + k * 3.5, { align: 'center' }));
    pedaco.width = 0; pedaco.height = 0; // devolve a memória da folha já (o iPhone tem pouca para imagens)
    n += 1;
    }
    canvas.width = 0; canvas.height = 0;
  }
  return pdf.output('blob');
}

/**
 * Carta de reajuste enviada: PDF gravado na pasta "Aditivos, correções e comunicação" do inquilino (desenhada fora da tela).
 * Devolve o nome do arquivo, ou null se a carta não sai (falta o índice). Ex.: "Carta reajuste Casa 01 - Maria - 2026-11.pdf".
 */
export async function guardarCartaNaPasta(c, comp, pronta = null) {
  // pronta: a carta que foi no e-mail (a assinada digitalmente, quando houver)
  const carta = pronta || await pdfDaCarta(c, comp);
  if (!carta) return null;
  await S.escreverTexto(await pastaDoEscopo('aditivos', c.id), carta.nome, carta.blob);
  return carta.nome;
}

/**
 * PDF da carta de reajuste (desenhada fora da tela) com o nome do arquivo e o texto puro da carta (corpo do e-mail, D4).
 * Null quando a carta não sai (falta o índice).
 */
export async function pdfDaCarta(c, comp, { paraAssinar = false } = {}) {
  const html = cartaReajuste(c, comp);
  if (!html.includes('class="carta"')) return null;
  const caixa = document.createElement('div');
  caixa.className = 'impressao';
  caixa.style.cssText = 'position:absolute;left:-10000px;top:0;width:860px';
  caixa.innerHTML = html;
  document.body.append(caixa);
  try {
    const el = caixa.querySelector('.carta');
    const blob = await pdfDoDocumento(el, [], { margemLado: 15, ...(paraAssinar ? { assinatura: { logo: d().logo } } : {}) });
    // texto puro: parágrafos e linhas da tabela, sem a logo
    el.querySelectorAll('.ct-capa, .ct-marca, .ct-marcas').forEach((x) => x.remove());
    const texto = [...el.querySelectorAll('p, tr')].map((x) => (x.tagName === 'TR' ? [...x.children].map((td) => td.textContent.trim()).filter(Boolean).join(' · ') : x.innerText.replace(/\s*\n\s*/g, '\n').trim())).filter(Boolean).join('\n\n');
    return { blob, nome: `${nomeArquivoDoc('Carta reajuste', c, comp)}.pdf`, texto };
  } finally {
    caixa.remove();
  }
}

/** Cartas marcadas como enviadas antes de o sistema guardar o PDF: grava cada uma na pasta do inquilino (uma vez, ao abrir o Painel). */
let cartasGuardadas = false;

export async function guardarCartasAntigas() {
  if (cartasGuardadas || !opera()) return;
  cartasGuardadas = true;
  const feitas = [];
  for (const x of d().cartas_reajuste.filter((y) => !y.arquivo)) {
    const c = buscar('contratos', x.contrato_id);
    if (!c) continue;
    const nome = await guardarCartaNaPasta(c, x.competencia);
    if (nome) feitas.push([x.id, nome]);
  }
  if (feitas.length) await alterar((db) => feitas.forEach(([id, arquivo]) => R.atualizar(db, 'cartas_reajuste', id, { arquivo }, login(), 'Carta de reajuste guardada na pasta do inquilino')));
}

/** Nome dos arquivos baixados: "Documento Imóvel - Inquilino - ano de entrada" (ex.: "Contrato locação Loja 1 - Maria - 2026"). */

/**
 * Declaração anual de aluguéis (D9): uma folha por empresa que emitiu as NFs, para o IRPF do inquilino. Só o aluguel pago
 * (valor das NFs emitidas no ano-calendário), com a lista das NFs e o total.
 */
function declaracaoHtml(r, g) {
  const { contrato: c, imovel: i, ano } = r;
  const e = g.emitente;
  const pj = c.inquilino_tipo === 'Pessoa jurídica (empresa)';
  return `<div class="carta declaracao">
    ${d().logo ? `${K.marcaDagua(d().logo)}<p class="ct-capa"><img src="${esc(d().logo)}" alt="Logo"></p>` : ''}
    <p style="text-align:center"><b>${esc(e.razao_social || e.nome)}</b>${e.cnpj ? `<br>CNPJ ${esc(e.cnpj)}` : ''}${e.endereco ? `<br>${esc(e.endereco)}` : ''}</p>
    <h2 style="text-align:center;margin:18px 0">DECLARAÇÃO DE RENDIMENTOS DE ALUGUEL · ANO-CALENDÁRIO ${ano}</h2>
    <p>Declaramos, para fins de comprovação junto à Receita Federal (Imposto de Renda), que recebemos de <b>${esc(c.inquilino_nome)}</b>${c.inquilino_cpf ? `, ${pj ? 'CNPJ' : 'CPF'} <b>${esc(c.inquilino_cpf)}</b>` : ''},
      locatário(a) do imóvel <b>${esc(i ? `${i.nome} - ${R.enderecoCompleto(i)}${i.cidade ? `, ${i.cidade}` : ''}` : 'sem imóvel')}</b>, no ano-calendário de <b>${ano}</b>, os valores abaixo a título de <b>aluguel</b>, conforme as notas fiscais emitidas:</p>
    <table class="carta-tabela" style="width:100%"><tr><th>Aluguel de</th><th>NF nº</th><th>Emissão</th><th class="n">Valor</th></tr>
      ${g.itens.map((x) => `<tr><td>${C.compBr(x.competencia)}</td><td>${R.numeroFatura(x.numero)}</td><td>${dataBr(x.emissao)}</td><td class="n">${C.reais(x.valor)}</td></tr>`).join('')}
      <tr><td colspan="3"><b>Total recebido em ${ano}</b></td><td class="n"><b>${C.reais(g.total)}</b></td></tr></table>
    ${r.empresas.length > 1 ? `<p class="suave">O aluguel deste imóvel é dividido entre ${r.empresas.length} empresas; esta declaração traz só a parte de ${esc(e.nome)}. As demais saem em folha própria.</p>` : ''}
    <p>Os valores referem-se exclusivamente ao aluguel efetivamente pago (sem encargos repassados, como IPTU e seguro).</p>
    ${pj ? '' : `<p><b>Como declarar:</b> na ficha "Pagamentos Efetuados", código 70 (Aluguéis de imóveis), com o CNPJ ${esc(e.cnpj || 'da empresa')} e o total acima.</p>`}
    <p>Não houve retenção de imposto de renda na fonte.</p>
    <p class="carta-data">${esc((i && i.cidade) || e.municipio || e.cidade_documentos || K.dadoDaEmpresa(d(), c, 'cidade_documentos'))}, ${K.dataPorExtenso(C.hojeIso(), { zero: false })}.</p>
    <p style="margin-top:48px;text-align:center">_______________________________________<br><b>${esc(e.razao_social || e.nome)}</b>${e.cnpj ? `<br>CNPJ ${esc(e.cnpj)}` : ''}</p></div>`;
}

/** Ficha ou contrato do recibo pelo endereço (?ficha=ID ou ?contrato=ID): { ficha } ou { contrato }, ou null. */
export function alvoDoRecibo(q) {
  if (q.ficha) { const f = buscar('fichas', q.ficha); return f ? { ficha: f, ...(q.fiador ? { fiador: Number(q.fiador) } : {}) } : null; }
  const c = buscar('contratos', q.contrato);
  return c ? { contrato: c, ...(q.id ? { acordo: Number(q.id), id: Number(q.id) } : {}) } : null; // id: o acordo (termo do acordo) ou a notificação
}

/** E-mail da etapa que leva cada recibo (o "Enviar ao inquilino" da caixa da assinatura). */
const EMAIL_DO_RECIBO = { termo_reserva: 'ficha_termo_reserva', reserva: 'ficha_envio', devolucao_reserva: 'ficha_devolucao', garantia: 'contrato_assinado', quitacao: 'saida_encerramento', notificacao: 'notificacao_envio' };

/**
 * Modelo do e-mail do "Enviar ao inquilino" do recibo, ou null. Os e-mails da ficha (``ficha_…``) só servem para o recibo
 * tirado da ficha: o recibo da reserva tirado da página do inquilino (contrato) abria o "Envio de ficha cadastral", que pede a
 * ficha assinada a quem já é inquilino (busca de 24/11, DOC-01). Ex.: ('reserva', { contrato }) → null.
 */
export function emailDoRecibo(tipo, alvo) {
  const modelo = EMAIL_DO_RECIBO[tipo] || null;
  return modelo && (alvo.ficha || !/^ficha_/.test(modelo)) ? modelo : null;
}

/**
 * Caixa da assinatura digital na página do recibo (regra `assinatura_digital`, pedido do dono de 2026-11-21): o "Baixar PDF"
 * de cima é o da conferência (sem assinatura); aqui "Enviar para assinar", a situação na fila do PC e, assinado, "Baixar PDF
 * assinado" e o e-mail da etapa (que passa a levar o assinado). Desligada (ou na ficha, que a pessoa preenche), nada aparece.
 */
async function caixaAssinatura(tipo, alvo) {
  if (!R.regra('assinatura_digital') || AS.SEM_ASSINATURA_DA_EMPRESA.includes(tipo) || !opera()) return '';
  if (!E.nuvem) return '<div class="alerta info nao-imprimir">Assinatura digital: só pelo sistema na internet (a fila fica na nuvem e o PC com o certificado assina).</div>';
  const dados = { tipo, ...(alvo.ficha ? { ficha: alvo.ficha.id } : { contrato: alvo.contrato.id }), ...(alvo.id ? { id: alvo.id } : {}), ...(alvo.fiador ? { fiador: alvo.fiador } : {}) };
  let fila = null;
  try { fila = await AS.fila(); } catch (e) { return `<div class="alerta aviso nao-imprimir">Assinatura digital: ${esc(e.message)}</div>`; }
  const p = AS.pedidoDe(fila, AS.chaveDoRecibo(tipo, alvo));
  const s = AS.situacaoDoPedido(p, fila.pc);
  const modelo = emailDoRecibo(tipo, alvo);
  const alvoEmail = alvo.ficha ? { ficha: alvo.ficha.id } : { contrato: alvo.contrato.id, ...(tipo === 'notificacao' && alvo.id ? { notificacao: alvo.id } : {}) };
  return `<div class="cartao nao-imprimir" style="margin:0 0 12px"><p><b>Assinatura digital da empresa</b> · <span class="etiqueta ${s.cor}">${esc(s.texto)}</span></p>
    <p class="acoes">${p && p.situacao === 'assinado' ? `${botao('assinaturaBaixar', 'Baixar PDF assinado', { ...dados, pedido: p.id }, '')} ${modelo ? botaoEmail(modelo, alvoEmail, '✉ Enviar ao inquilino') : '<span class="suave">Para enviar: anexe o PDF assinado no e-mail.</span>'} ` : ''}
      ${botao('assinaturaPedir', p ? 'Enviar de novo para assinar' : 'Enviar para assinar', dados, p && p.situacao === 'assinado' ? 'secundario pequeno' : '')}
      ${p && p.situacao !== 'assinado' ? botao('assinaturaCancelar', 'Tirar da fila', { id: p.id }, 'secundario pequeno') : ''}
      ${botao('assinaturaAtualizar', 'Atualizar', {}, 'secundario pequeno')}</p>
    <p class="suave">Confira o documento abaixo (ou pelo "Baixar PDF", que sai sem a assinatura) antes de enviar para assinar. O programa do PC assina com o certificado da ANK e acrescenta a página "Assinatura digital" no fim. ${p && p.situacao === 'assinado' ? 'O e-mail da etapa leva o PDF assinado.' : 'O e-mail da etapa só leva este documento depois de assinado.'}</p></div>`;
}

/** Recibo ou termo (recibos.js) como carta: logo, empresa, título, texto, tabela de valores, local e data e as assinaturas. */
export function reciboHtml(r) {
  const e = r.emitente;
  // aviso em destaque (termo da reserva: "ATENÇÃO, LEIA ANTES DE ACEITAR E DE PAGAR"): negrito e moldura
  const par = (t) => (/^ATENÇÃO/.test(t) ? `<p style="font-weight:bold;border:2px solid #000;padding:8px 10px">${esc(t)}</p>`
    : `<p${/^\d\. /.test(t) ? ' style="margin-left:12px"' : ''}>${esc(t)}</p>`);
  const linha = ([a, b]) => (b === null ? `<tr><th colspan="2" style="text-align:left">${esc(a)}</th></tr>`
    // texto (proposta) à esquerda e quebrando; valor em reais à direita
    : `<tr><td style="width:34%;white-space:normal">${esc(a).replace(/^ {3}/, '&nbsp;&nbsp;&nbsp;')}</td><td style="white-space:normal${/^R\$ [\d.,]+$/.test(b) ? ';text-align:right' : ''}">${esc(b)}</td></tr>`);
  // a linha da empresa (a que assina com o certificado): onde o programa do PC põe o selo da assinatura digital
  const daEmpresa = r.assinaturas.findIndex((a) => a.nome === (e.razao_social || e.nome || 'LOCADORA'));
  return `<div class="carta recibo">
    ${d().logo ? `${K.marcaDagua(d().logo)}<p class="ct-capa"><img src="${esc(d().logo)}" alt="Logo"></p>` : ''}
    <p style="text-align:center"><b>${esc(e.razao_social || e.nome || '')}</b>${e.cnpj ? `<br>CNPJ ${esc(e.cnpj)}` : ''}${e.endereco ? `<br>${esc(e.endereco)}` : ''}</p>
    <h2 style="text-align:center;margin:18px 0">${esc(r.titulo)}</h2>
    ${r.paragrafos.map(par).join('')}
    ${r.tabela.length ? `<table class="carta-tabela" style="width:100%">${r.tabela.map(linha).join('')}</table>` : ''}
    ${r.depois.map(par).join('')}
    ${r.imagem && /^data:image\/png;base64,/.test(r.imagem.src) ? `<p>${esc(r.imagem.rotulo)}<br><img src="${esc(r.imagem.src)}" alt="Assinatura" style="max-width:320px;border-bottom:1px solid #999"></p>` : ''}
    <p class="carta-data">${esc(r.cidade)}, ${K.dataPorExtenso(r.data, { zero: false })}.</p>
    ${r.assinaturas.map((a, k) => `<p style="margin-top:48px;text-align:center"${k === daEmpresa ? ' data-assina-empresa' : ''}><span class="assina-linha">_______________________________________</span><br><b>${esc(a.nome)}</b>${a.linha ? `<br>${esc(a.linha)}` : ''}</p>`).join('')}</div>`;
}

/** PDF do recibo ou termo (desenhado fora da tela), para anexar no e-mail: { blob, nome }. ``paraAssinar``: o que vai para a fila da assinatura digital. */
export async function pdfDoRecibo(tipo, alvo, { paraAssinar = false } = {}) {
  const r = REC.montarRecibo(d(), tipo, alvo);
  const caixa = document.createElement('div');
  caixa.className = 'impressao';
  caixa.style.cssText = 'position:absolute;left:-10000px;top:0;width:860px';
  caixa.innerHTML = reciboHtml(r);
  document.body.append(caixa);
  try {
    return { blob: await pdfDoDocumento(caixa.querySelector('.carta'), [], { margemLado: 15, ...(paraAssinar ? { assinatura: { logo: d().logo } } : {}) }), nome: `${S.limparNome(r.arquivo)}.pdf` };
  } finally {
    caixa.remove();
  }
}

export function nomeArquivoDoc(documento, c, fim = String(c.data_entrada || c.vigencia_inicio || '').slice(0, 4)) {
  const i = buscar('imoveis', c.imovel_id);
  return S.limparNome(`${documento} ${i ? i.nome : 'sem imóvel'} - ${c.inquilino_nome}${fim ? ` - ${fim}` : ''}`);
}

/** Contrato, vistoria ou recibo das chaves, prontos para a tela, o PDF e o Word. */
export async function documentoMontado(tipo, q) {
  if (tipo === 'contrato') {
    const m = contratoMontado(q);
    return m && { ...m, rodape: m.dados.rodape, nome: 'Contrato', arquivo: nomeArquivoDoc('Contrato locação', m.c) };
  }
  if (tipo === 'vistoria') {
    const v = buscar('vistorias', q.id);
    const c = v && buscar('contratos', v.contrato_id);
    if (!c) return null;
    const momento = v.tipo === 'Saída' ? 'Saída do inquilino' : 'Entrada do inquilino';
    const leitura = R.leiturasDo(d(), c.id).find((l) => l.momento === momento) || null;
    // na saída, compara com a vistoria de entrada do contrato (na troca de titular, a do titular anterior)
    const entrada = v.tipo === 'Saída' ? K.vistoriaDeEntrada(d(), c) : null;
    const fotos = await fotosDaVistoria(v);
    const semSituacao = (v.itens || []).filter((x) => !x.situacao).length;
    const arquivo = nomeArquivoDoc(`Vistoria ${v.tipo.toLocaleLowerCase('pt-BR')}`, c, String(c.data_entrada || v.data || '').slice(0, 4));
    return { c, v, semSituacao, arquivo, ...K.vistoriaBlocos(d(), c, v, leitura, fotos, entrada ? entrada.itens || [] : null), nome: `Vistoria de ${v.tipo.toLocaleLowerCase('pt-BR')}` };
  }
  if (tipo === 'aditivo') {
    const a = buscar('aditivos', q.id);
    const c = a && buscar('contratos', a.contrato_id);
    if (!c || !a.texto) return null;
    // prorrogação e troca de garantia geradas em "Outros documentos" (2026-11-24, DOC-07): o texto com os campos gravados
    if (a.documento) return documentoRegistrado(a, c, 'aditivos');
    const dados = K.dadosDoAditivo(d(), c, a);
    return { c, a, blocos: K.montarContrato(a.texto, dados), rodape: dados.rodape, nome: 'Termo aditivo',
      arquivo: nomeArquivoDoc(`Termo aditivo ${a.numero || 1} ${a.tipo === K.TIPO_ADITIVO_TROCA ? 'troca de inquilino' : a.tipo === K.TIPO_ADITIVO_VALOR ? 'novo valor' : 'vencimento'}`, c, String(a.data || '').slice(0, 4)) };
  }
  if (tipo === 'documento') return documentoPorModelo(q);
  const c = buscar('contratos', q.contrato);
  if (!c) return null;
  const chaves = chavesDoContrato(c);
  return { c, temChaves: !!chaves.trim() || !!(buscar('imoveis', c.imovel_id) || {}).sem_chaves, ...K.reciboChavesBlocos(d(), c, chaves, q.data || ''), nome: 'Recibo de entrega das chaves', arquivo: nomeArquivoDoc('Recibo entrega chaves', c) };
}

// --------------------------------------------------------------------------
// Outros documentos da locação feitos por modelo (modelos-documentos.js) e o exemplo de cada modelo
// --------------------------------------------------------------------------
/** Todos os modelos (contratos, termos aditivos e outros documentos), com os padrões ainda não gravados. */
const todosOsModelos = () => Object.keys(TIPOS_MODELO).flatMap((t) => K.modelosDe(d(), t));
/** Modelos que saem com os dados de exemplo (os termos aditivos de vencimento, troca e novo valor dependem do registro do termo). */
export const temExemplo = (m) => { const t = K.tipoDoModelo(m); return t === 'contrato' || documentoAtivo(t); };

/**
 * Campos digitados na tela "Gerar documento", guardados até o PDF ou o Word (só nesta aba; nada vai para o banco).
 * Chave: "modelo:contrato". Sem eles (página recarregada), os campos saem como linha em branco.
 */
const preenchidos = new Map();

/**
 * Documento por modelo: ``q.modelo`` e ``q.contrato`` (com os campos digitados) ou ``q.exemplo`` (pessoa fictícia,
 * CPF de teste, com a empresa do cadastro). Ex.: #/imprimir/documento?modelo=-6&exemplo=1 → distrato de exemplo.
 */
function documentoPorModelo(q) {
  if (q.id) {
    const x = buscar('documentos_locacao', q.id);
    const c = x && buscar('contratos', x.contrato_id);
    return c ? documentoRegistrado(x, c, 'documentos_locacao') : null;
  }
  const modelo = todosOsModelos().find((m) => String(m.id) === String(q.modelo));
  if (!modelo) return null;
  const tipo = K.tipoDoModelo(modelo);
  if (q.exemplo) {
    if (!temExemplo(modelo)) return null;
    const ex = K.exemploDeDocumento(d().emitentes.filter((e) => e.ativo !== false));
    const dados = K.dadosDoDocumento(ex.d, ex.c, tipo, K.valoresDeExemplo(tipo), { data: C.hojeIso() });
    return { c: ex.c, modelo, exemplo: true, blocos: K.montarContrato(modelo.texto, dados), rodape: dados.rodape, nome: modelo.nome, arquivo: S.limparNome(`Exemplo - ${modelo.nome}`) };
  }
  const c = buscar('contratos', q.contrato);
  if (!c || !(tipo in TIPOS_DOCUMENTO)) return null;
  const p = preenchidos.get(`${modelo.id}:${c.id}`) || {};
  // o fim do contrato com a renovação e a troca de titular (contrato por prazo indeterminado: sem data, o texto muda);
  // sem o prazo em meses (dados antigos), a data de término gravada; indeterminado desde o início não usa o prazo que sobrou
  const dados = K.dadosDoDocumento(d(), c, tipo, p.valores || {}, { data: p.data || C.hojeIso(), fim: fimParaDocumento(c) });
  return { c, modelo, blocos: K.montarContrato(modelo.texto, dados), rodape: dados.rodape, nome: modelo.nome, semCampos: !p.valores, emBranco: p.valores ? K.camposEmBranco(modelo.texto, dados, tipo) : [],
    arquivo: nomeArquivoDoc(TIPOS_DOCUMENTO[tipo].nome.replace(/\s*\(.*\)$/, ''), c, String(p.data || C.hojeIso()).slice(0, 10)) };
}

/** Modelo de "Outros documentos" pelo código (id negativo = padrão ainda não gravado). */
export const modeloDocumento = (id) => todosOsModelos().find((m) => String(m.id) === String(id) && K.tipoDoModelo(m) in TIPOS_DOCUMENTO) || null;

/**
 * Fim do contrato usado no texto: com a renovação e a troca de titular (contrato por prazo indeterminado: sem data, o texto
 * muda); sem o prazo em meses (dados antigos), a data de término gravada; indeterminado desde o início não usa o prazo que sobrou.
 */
export const fimParaDocumento = (c) => (c.prazo_tipo === 'Indeterminado' ? (c.vigencia_fim || null) : (R.fimDoContrato(d(), c) || c.vigencia_fim || null));

/**
 * Documento registrado no contrato (2026-11-24, DOC-07): o texto e os campos gravados ao gerar, com o fim do contrato daquele
 * momento (a prorrogação assinada muda o fim, mas o termo impresso continua o mesmo). ``tabela``: 'aditivos' ou 'documentos_locacao'.
 */
function documentoRegistrado(x, c, tabela) {
  const tipo = x.documento;
  if (!(tipo in TIPOS_DOCUMENTO)) return null;
  const dados = K.dadosDoDocumento(d(), c, tipo, x.campos || {}, { data: x.data, fim: x.fim ?? fimParaDocumento(c) });
  const nome = TIPOS_DOCUMENTO[tipo].nome.replace(/\s*\(.*\)$/, '');
  return { c, registro: x, ...(tabela === 'aditivos' ? { a: x } : {}), modelo: { id: x.modelo_doc, nome: TIPOS_DOCUMENTO[tipo].nome }, blocos: K.montarContrato(x.texto, dados), rodape: dados.rodape,
    emBranco: K.camposEmBranco(x.texto, dados, tipo),
    nome: TIPOS_DOCUMENTO[tipo].nome, volta: `#/contrato/${c.id}?ir=${tabela === 'aditivos' ? 'aditivos' : 'outros-documentos'}`,
    arquivo: nomeArquivoDoc(tabela === 'aditivos' ? `${nome} ${x.numero || ''}`.trim() : nome, c, String(x.data || '').slice(0, 10)) };
}

/** Valores sugeridos ao abrir "Gerar documento" (o usuário confere e muda). Ex.: aviso de desocupação → hoje + 30 dias. */
function valoresSugeridos(tipo, c) {
  const hoje = C.hojeIso();
  const db = d();
  const v = {};
  // a mesma conta dos termos de "Gerar termo aditivo": a cadeia de contratos (troca de titular) e o maior número já usado
  if (tipo.startsWith('aditivo_')) v.numero_aditivo = String(R.proximoNumeroAditivo(db, c));
  if (tipo === 'aviso_desocupacao') v.data_saida_prevista = C.somarDias(hoje, 30);
  if (tipo === 'notificacao_desocupacao') {
    // carta com AR (advogado, 24/11/2026): 30 dias do recebimento + 10 dias para a carta chegar
    v.data_limite = C.somarDias(hoje, 40);
    // residencial de menos de 30 meses com mais de 5 anos de locação: o inciso V do art. 47 já se sabe pelo cadastro
    const entrada = c.data_entrada || c.vigencia_inicio;
    if (entrada && C.fimDoPrazo(entrada, 60) <= hoje) v.motivo_retomada = `a locação está em vigor, sem interrupção, há mais de 5 (cinco) anos, desde ${dataBr(entrada)} (art. 47, V)`;
  }
  if (tipo === 'aditivo_prazo') {
    const ini = c.vigencia_fim && c.vigencia_fim >= hoje ? C.somarDias(c.vigencia_fim, 1) : hoje;
    Object.assign(v, { novo_prazo_meses: String(c.prazo_meses || 30), nova_data_inicio: ini });
    v.nova_data_fim = C.somarDias(C.fimDoPrazo(ini, Number(v.novo_prazo_meses)), -1);
  }
  if (tipo === 'aditivo_garantia') {
    // a troca registrada mais recente (pacote de 06/12/2026): a data e as garantias vêm dela; o termo sai com a garantia nova
    const t = R.trocasGarantiaDo(db, c.id)[0];
    Object.assign(v, t ? DL.camposDaTrocaDeGarantia(db, c, t) : { data_troca: hoje });
  }
  if (tipo === 'distrato') v.data_saida = C.somarDias(hoje, 30);
  if (tipo === 'declaracao_pagamentos') Object.assign(v, { periodo_inicio: c.data_entrada || c.vigencia_inicio || '', periodo_fim: hoje });
  if (tipo === 'aviso_fiador') {
    const vencidos = db.cobrancas.filter((cb) => cb.contrato_id === c.id && R.aCobrar(cb) && C.vencido(cb.vencimento, hoje)).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    if (vencidos.length) {
      v.debitos = vencidos.map((cb) => `${R.ehBoletoAvulso(cb) ? 'boleto' : 'aluguel e encargos'} de ${K.mesPorExtenso(cb.competencia)}, vencido em ${dataBr(cb.vencimento)}`).join('; ');
      v.valor_debito = C.reais(vencidos.reduce((s, cb) => s + (R.totais(cb).a_pagar_sem_desconto || 0), 0), false);
    }
    v.prazo_pagamento = C.somarDias(hoje, 10);
  }
  return v;
}

/** Avisos antes de gerar (o sistema avisa e não proíbe). */
function avisosDoDocumento(tipo, c) {
  const hoje = C.hojeIso();
  const out = [];
  const fiadores = d().fiadores.filter((f) => f.contrato_id === c.id && !f.substituido_por_id && (!f.data_saida || f.data_saida >= hoje));
  if (tipo === 'aviso_fiador' && !fiadores.length) out.push('Este contrato não tem fiador: o aviso sai sem o nome do fiador.');
  if (tipo === 'aditivo_garantia' && !R.trocasGarantiaDo(d(), c.id).length) out.push('Este contrato ainda não tem troca de garantia registrada. Registre antes a troca na página do inquilino ("Trocar garantia ou fiador"): o termo sai com as cláusulas e as assinaturas da garantia nova.');
  if (tipo === 'notificacao_desocupacao' && c.vigencia_fim && c.vigencia_fim >= hoje) out.push(`O prazo do contrato vai até ${dataBr(c.vigencia_fim)}: antes disso, a empresa não pode pedir o imóvel de volta sem motivo (Lei 8.245/91, art. 4º).`);
  if (tipo === 'declaracao_pagamentos' && d().cobrancas.some((cb) => cb.contrato_id === c.id && R.aCobrar(cb) && C.vencido(cb.vencimento, hoje))) out.push('Há boleto vencido em aberto deste inquilino: a declaração diz que não há débito vencido.');
  return out;
}

/** Casos do art. 47 da Lei 8.245/91 em que a empresa pode pedir de volta o imóvel residencial de contrato de menos de 30 meses. */
const CASOS_ART_47 = ['I – acordo, falta de pagamento, infração do contrato ou reparos urgentes (art. 9º);',
  'II – fim do contrato de trabalho, quando a moradia está ligada ao emprego;',
  'III – uso próprio, do cônjuge ou companheiro, ou moradia de pai, mãe, filho ou neto que não tenha imóvel residencial próprio;',
  'IV – demolição ou obra aprovada pela prefeitura que aumente a área construída em 20% ou mais (50% em hotel ou pensão);',
  'V – locação em vigor, sem interrupção, há mais de 5 anos.'];

/** Orientação da notificação para desocupação (advogado, 24/11/2026, item 6.5): carta com AR e o prazo da ação de despejo. */
function orientacaoNotificacao(condicoes) {
  return `<div class="alerta info"><b>Como mandar:</b> imprima e mande <b>por carta com aviso de recebimento (AR)</b>, pelos Correios${condicoes.fiador ? ', ao inquilino e, com cópia, ao fiador' : ''}.
    O prazo de 30 dias conta do <b>recebimento</b>: a data limite sugerida dá 10 dias para a carta chegar. Quando o AR voltar, anexe-o em "Outros documentos da locação"
    com a data do recebimento: o sistema mostra o último dia para desocupar e até quando propor a ação de despejo.<br>
    <b>Se o inquilino não sair:</b> para pedir a liminar de desocupação, a ação de despejo deve ser proposta <b>em até 30 dias</b> depois do fim do prazo (Lei 8.245/91, art. 59, § 1º, VIII${condicoes.residencial ? '; no residencial, confirme com o advogado' : ''}). Ex.: prazo até 31/12/2026 → ação até 30/01/2027.</div>
    ${condicoes.retomada_livre ? '' : `<div class="alerta aviso"><b>Contrato residencial de menos de 30 meses:</b> depois do prazo, a empresa só pode pedir o imóvel de volta nos casos do art. 47 da Lei 8.245/91:
      <ul>${CASOS_ART_47.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>Escreva no campo <b>Motivo da retomada</b> qual é o caso e a prova (ex.: "uso próprio: o imóvel será a moradia do filho do sócio, que não tem imóvel próprio, conforme declaração anexa"). Sem um motivo de pelo menos ${DL.MOTIVO_MINIMO} letras, o documento não é gerado.</div>`}`;
}

/** "Gerar documento" (#/documento-gerar?contrato=&modelo=): escolhe o modelo e o inquilino e preenche os campos do tipo. */
export function telaGerarDocumento(rota) {
  const q = rota.q;
  // a prorrogação do prazo não se gera mais (advogado, 24/11/2026): só os tipos ativos aparecem
  const outros = todosOsModelos().filter((m) => documentoAtivo(K.tipoDoModelo(m)));
  const retirado = todosOsModelos().find((m) => String(m.id) === String(q.modelo) && K.tipoDoModelo(m) in TIPOS_DOCUMENTO && !documentoAtivo(K.tipoDoModelo(m)));
  const modelo = outros.find((m) => String(m.id) === String(q.modelo));
  const c = q.contrato ? buscar('contratos', q.contrato) : null;
  const topo = `<p class="suave"><a href="${c ? `#/contrato/${c.id}?ir=aditivos` : '#/modelos-contrato?ir=modelos-outros'}">← Voltar</a></p><h1>Gerar documento${c ? `: ${esc(c.inquilino_nome)}` : ''}</h1>`;
  if (!modelo) {
    return `${topo}${retirado ? `<div class="alerta aviso"><b>${esc(retirado.nome)}:</b> ${esc(TIPOS_DOCUMENTO[K.tipoDoModelo(retirado)].retirado)}</div>` : ''}<div class="cartao"><h2>Qual documento?</h2><table><tr><th>Documento</th><th></th></tr>
      ${outros.map((m) => `<tr><td><b>${esc(m.nome)}</b><div class="suave">${esc(TIPOS_DOCUMENTO[K.tipoDoModelo(m)].explica)}</div></td>
        <td class="n nw">${link(`#/documento-gerar?modelo=${m.id}${c ? `&contrato=${c.id}` : ''}`, 'Escolher', 'botao pequeno')} ${link(`#/imprimir/documento?modelo=${m.id}&exemplo=1`, 'Ver exemplo', 'botao secundario pequeno')}</td></tr>`).join('')}</table></div>`;
  }
  const tipo = K.tipoDoModelo(modelo);
  const def = TIPOS_DOCUMENTO[tipo];
  if (!c) {
    const ativos = ordenar(d().contratos.filter((x) => R.contratoAtivo(x)), 'inquilino_nome');
    return `${topo}<div class="cartao"><h2>${esc(modelo.nome)}</h2><p>${esc(def.explica)}</p>
      <form class="acoes" data-form="escolherInquilinoDocumento"><input type="hidden" name="modelo" value="${esc(modelo.id)}">
        <select name="contrato" required><option value="">Escolha o inquilino</option>${ativos.map((x) => `<option value="${x.id}">${esc(x.inquilino_nome)}${((i) => (i ? ` · ${esc(i.nome)}` : ''))(buscar('imoveis', x.imovel_id))}</option>`).join('')}</select>
        <button>Continuar</button></form></div>`;
  }
  // termo aditivo já gerado e ainda sem assinatura: abre com os campos dele (gerar de novo o atualiza, com o mesmo número)
  const pendente = DL.ehTermoAditivo(tipo) ? DL.termoAguardando(d(), c.id, tipo) : null;
  const guardado = preenchidos.get(`${modelo.id}:${c.id}`) || (pendente ? { valores: pendente.campos || {}, data: pendente.data } : null);
  const v = (guardado && guardado.valores) || valoresSugeridos(tipo, c);
  const condicoes = K.dadosDoContrato(d(), c).condicoes;
  const campo = ([k, rotulo, formato]) => (formato === 'marcar'
    ? `<div class="largo"><label><input type="checkbox" name="${k}" value="sim"${v[k] ? ' checked' : ''}> ${esc(rotulo)}</label></div>`
    : `<div${k === 'motivo_retomada' ? ' class="largo"' : ''}><label>${esc(rotulo)}</label>${formato === 'texto'
    ? `<textarea name="${k}" rows="2">${esc(v[k] || '')}</textarea>`
    : `<input name="${k}" ${formato === 'data' ? 'type="date"' : formato === 'dinheiro' ? 'inputmode="decimal" data-dinheiro' : 'inputmode="numeric"'} value="${esc(v[k] || '')}">`}</div>`);
  // campo que não vale para este contrato (ex.: a transferência do empregador com empresa locatária) não aparece
  const camposDaTela = def.campos.filter(([, , , , quando]) => !quando || quando(condicoes));
  const avisos = avisosDoDocumento(tipo, c);
  // o que falta no cadastro e sai em branco ou incompleto no documento (pacote 100mil, melhoria 22); os campos de baixo são
  // conferidos ao clicar em "Gerar o documento" (pergunta antes, com a lista do que sai como linha em branco)
  const falta = K.pendenciasDoContrato(d(), c);
  return `${topo}
    ${avisos.map((a) => `<div class="alerta aviso">${esc(a)}</div>`).join('')}
    ${falta.length ? `<div class="alerta aviso" data-falta-cadastro><b>Falta no cadastro:</b> ${falta.map(esc).join('; ')}. ${opera() ? link(`#/editar/contratos/${c.id}`, 'Completar o cadastro', '') : ''}</div>` : ''}
    ${tipo === 'notificacao_desocupacao' ? orientacaoNotificacao(condicoes) : ''}
    <form class="cartao" data-form="gerarDocumento"><h2>${esc(modelo.nome)}</h2><p class="suave">${esc(def.explica)} Campo em branco sai como uma linha para preencher à mão.</p>
      <p class="suave">${DL.ehTermoAditivo(tipo) ? `O termo fica registrado em "Termos aditivos" da página do inquilino, aguardando a assinatura${pendente ? ` (o ${pendente.numero || ''}º termo, gerado em ${dataBr(pendente.data)}, ainda sem assinatura, é atualizado)` : ''}${tipo === 'aditivo_prazo' ? '. Quando a via assinada for anexada, a data de término do contrato passa a ser a do "Fim do novo prazo"' : ''}.`
        : 'O documento fica registrado na página do inquilino ("Outros documentos da locação"), onde se anexa a via assinada.'}</p>
      <input type="hidden" name="modelo" value="${esc(modelo.id)}"><input type="hidden" name="contrato" value="${c.id}">
      <div class="grade">${camposDaTela.map(campo).join('')}<div><label>Data do documento</label><input type="date" name="data" value="${esc((guardado && guardado.data) || C.hojeIso())}"></div></div>
      <div class="acoes"><button>Gerar o documento</button>${link(`#/modelo-contrato/${modelo.id}`, 'Editar o texto do modelo', 'botao secundario')}</div></form>`;
}

/** Guarda os campos digitados em "Gerar documento" (só nesta aba) para a página do documento. */
export function guardarCamposDoDocumento(modeloId, contratoId, valores, data) {
  preenchidos.set(`${modeloId}:${contratoId}`, { valores, data: C.dataValida(data) ? data : C.hojeIso() });
}

/** Chaves do contrato: as da vistoria de entrada; senão, as cadastradas no imóvel. */
function chavesDoContrato(c) {
  const entrada = K.vistoriaDeEntrada(d(), c);
  return (entrada && entrada.chaves) || ((i) => (i.sem_chaves ? '' : i.chaves))(buscar('imoveis', c.imovel_id) || {}) || '';
}

/** Roteiro por cômodo: o que conferir em cada um (o que ficar sem preencher não sai no documento). */
const ROTEIRO_BASE = ['Piso e rodapé', 'Paredes e teto (pintura, manchas, fissuras, furos)', 'Porta, fechadura e chave', 'Janela, vidros, grade e trinco',
  'Tomadas e interruptores (quantidade e voltagem)', 'Iluminação (luminárias e lâmpadas)'];

const ROTEIROS = {
  Sala: [...ROTEIRO_BASE, 'Cortinas / persianas', 'Móveis e decoração (item, quantidade e estado)'],
  Quarto: [...ROTEIRO_BASE, 'Guarda-roupa / armários (portas, gavetas, trilhos)', 'Cortina / blackout', 'Cama, colchão e roupa de cama', 'Outros móveis e decoração'],
  Cozinha: [...ROTEIRO_BASE, 'Revestimento e rejunte', 'Pia, cuba e torneira', 'Armários (portas e gavetas)', 'Eletrodomésticos (marca, estado e funcionamento)', 'Utensílios (conforme fotos)'],
  Banheiro: [...ROTEIRO_BASE, 'Revestimento e rejunte', 'Vaso sanitário, assento e descarga', 'Pia, gabinete e torneira', 'Box e chuveiro (voltagem / potência)', 'Ducha higiênica',
    'Acessórios (papeleira, porta-toalhas, saboneteira, lixeira)', 'Espelho', 'Exaustor'],
  Lavanderia: [...ROTEIRO_BASE, 'Tanque e torneiras', 'Varal', 'Quadro de disjuntores', 'Máquina de lavar e outros itens'],
  Corredor: ['Piso e rodapé', 'Paredes e teto', 'Portas', 'Iluminação'],
  Escada: ['Piso / degraus', 'Paredes e teto', 'Corrimão', 'Porta de acesso e trancas', 'Iluminação'],
  'Área externa': ['Piso', 'Muros e pintura / textura', 'Tanque e torneiras externas', 'Tomadas externas', 'Iluminação', 'Caixa de gordura / esgoto'],
  Fachada: ['Muros, portão e pintura', 'Beiral, calhas e rufos', 'Telhado', 'Forro externo', 'Grades e janelas', 'Iluminação e tomadas externas', 'Jardim, vasos e outros itens'],
  Garagem: ['Piso', 'Portão eletrônico, controles e motor', 'Vagas (quantidade, marcadas ou não)', 'Iluminação', 'Depósito / outros'],
};

export const roteiroTexto = (comodo) => `## ${comodo}\n${ROTEIROS[comodo].map((x) => `- ${x}: `).join('\n')}\n`;

export function telaVistoria(rota) {
  const id = rota.partes[1];
  const v = id === 'novo' ? null : buscar('vistorias', id);
  if (id !== 'novo' && !v) return naoEncontrado('Vistoria não encontrada', '#/inquilinos', 'Ver os inquilinos');
  const c = buscar('contratos', v ? v.contrato_id : rota.q.contrato);
  if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
  const tipo = v ? v.tipo : (['Saída', 'Saida', 'saida'].includes(rota.q.tipo) ? 'Saída' : 'Entrada');
  const i = buscar('imoveis', c.imovel_id) || {};
  // vistoria de entrada do contrato: a deste inquilino ou, se ele continua o contrato de outro, a do titular anterior
  const entrada = K.vistoriaDeEntrada(d(), c);
  const deQuem = entrada && entrada.contrato_id !== c.id ? buscar('contratos', entrada.contrato_id) : null;
  // ponto de partida: na saída, a vistoria de entrada do contrato; na entrada, a última vistoria do imóvel
  const base = v || (tipo === 'Saída' ? entrada : R.ultimaVistoriaDoImovel(d(), i.id)) || {};
  const valor = (k, padrao = '') => esc(v ? (v[k] ?? '') : (base[k] ?? padrao));
  const data = v ? v.data : (tipo === 'Saída' ? c.data_saida : c.data_entrada) || C.hojeIso();
  // editar o modelo do imóvel no meio da vistoria: ao salvar, volta para cá (o que já foi marcado fica no rascunho)
  const aqui = v ? `#/vistoria/${v.id}` : `#/vistoria/novo?contrato=${c.id}&tipo=${tipo === 'Saída' ? 'Saida' : 'Entrada'}`;
  const linkModelo = (texto) => (opera() && i.id ? link(`#/modelo-vistoria/${i.id}?voltar=${encodeURIComponent(aqui)}`, texto) : '');
  const grade = gradeVistoria(i, v, base, tipo === 'Saída' ? entrada : null, linkModelo);
  // textos padrão que podem ser trocados: vêm desta vistoria, da anterior do imóvel ou do padrão
  const abertura = (v ? v.texto_abertura : base.texto_abertura) || (v && !v.link_fotos ? K.VISTORIA_ABERTURA_SEM_LINK : K.VISTORIA_ABERTURA);
  const textoFinal = K.textoFinalVistoria(v || base);
  return `<p class="suave"><a href="#/contrato/${c.id}?ir=documentos">← ${esc(c.inquilino_nome)}</a></p>
    <h1>Vistoria de ${tipo.toLocaleLowerCase('pt-BR')} · ${esc(i.nome || '')}</h1>
    ${!v && base.id ? `<div class="alerta info">Texto inicial copiado da ${tipo === 'Saída' ? (deQuem ? `vistoria de entrada do contrato, feita com ${esc(deQuem.inquilino_nome)} em ${dataBr(entrada.data)} (troca de titular)` : 'vistoria de entrada deste inquilino') : `última vistoria do imóvel (${esc(base.tipo.toLocaleLowerCase('pt-BR'))} de ${dataBr(base.data)})`}. Confira cômodo por cômodo e ajuste o que mudou.</div>` : ''}
    ${tipo === 'Saída' && !grade ? '<div class="alerta aviso">Na saída, compare item por item com a entrada. Onde houver dano ou falta, escreva <b>DIFERENÇA:</b> e o que mudou (ex.: "DIFERENÇA: parede da sala com furos de quadro"). Esses pontos são os que o inquilino paga.</div>' : ''}
    ${grade ? '' : `<div class="alerta info">Este imóvel ainda não tem <b>modelo de vistoria</b>. ${linkModelo('Montar o modelo do imóvel')} Montado uma vez, a vistoria vira só marcar a situação de cada item.</div>`}
    <form class="cartao" data-form="vistoria" data-rascunho="vistoria-${c.id}-${tipo === 'Saída' ? 'saida' : 'entrada'}-${v ? v.id : 'nova'}">
      <input type="hidden" name="id" value="${v ? v.id : ''}"><input type="hidden" name="contrato" value="${c.id}"><input type="hidden" name="tipo" value="${tipo}">
      <div class="formulario">
        <div><label>Data da vistoria</label><input type="date" name="data" value="${esc(data)}" required></div>
        ${tipo === 'Saída' ? `<div><label>O inquilino acompanhou?</label><select name="inquilino_presente" required>${['', ...K.PRESENCA_VISTORIA_SAIDA].map((x) => `<option value="${esc(x)}"${(v ? v.inquilino_presente || '' : '') === x ? ' selected' : ''}>${esc(x || 'Escolha…')}</option>`).join('')}</select></div>` : ''}
        ${tipo === 'Entrada' ? (() => {
          // pintura nova na entrada (decisão do dono, 24/11/2026): decide o que o inquilino paga de pintura na saída (K.sugestaoPintura)
          const pn = v ? (v.pintura_nova === true ? 'sim' : v.pintura_nova === false ? 'nao' : '') : '';
          return `<div><label>Pintura nova na entrada?</label><select name="pintura_nova" required>${[['', 'Escolha…'], ['sim', 'Sim: o imóvel foi pintado para esta entrada'], ['nao', 'Não']].map(([k, t]) => `<option value="${k}"${pn === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
            <span class="suave">Na saída: pintura nova = o inquilino devolve pintado; sem pintura nova, paga só o que faltava da vida da pintura (${Number(R.regra('pintura_vida_meses', c)) || 48} meses).</span></div>`;
        })() : ''}
        <div><label>Link das fotos (pasta na nuvem)</label><input name="link_fotos" value="${esc(v ? v.link_fotos || '' : (tipo === 'Entrada' ? c.vistoria_link || '' : ''))}" placeholder="deixe vazio se as fotos vão em anexo"></div>
      </div>
      <p><label>Texto de abertura <span class="suave">(o link das fotos sai na linha de baixo)</span></label><textarea name="texto_abertura" rows="3">${esc(abertura)}</textarea></p>
      <p><label>Chaves e controles ${tipo === 'Saída' ? 'devolvidos' : 'que serão entregues'} <span class="suave">(um por linha, com a quantidade)</span></label>
        <textarea name="chaves" rows="5">${v ? esc(v.chaves || '') : (tipo === 'Saída' && entrada ? esc(entrada.chaves || '') : esc(i.sem_chaves ? '' : i.chaves || base.chaves || ''))}</textarea></p>
      ${tipo === 'Entrada' ? '<p class="check"><label><input type="checkbox" name="atualizar_imovel" value="1" checked> Guardar esta relação de chaves também no imóvel (para o recibo e as próximas vistorias)</label></p>' : ''}
      ${grade}
      <h2>Leitura dos relógios ${tipo === 'Saída' ? 'na saída' : 'na entrada'}</h2>
      <p class="suave">${R.leituraObrigatoria() ? 'Obrigatória' : 'Não é obrigatória (Regras do sistema), mas guarda a prova do consumo'}: é aqui que se registra a leitura ${tipo === 'Saída' ? 'da saída (o cálculo final usa a mesma)' : 'da entrada'}. ${R.leituraObrigatoria() ? 'Relógio que o contrato diz "Não tem" fica opcional.' : ''}</p>
      <div class="formulario">${(() => { const lt = R.leituraDo(d(), c.id, tipo === 'Saída' ? 'Saída do inquilino' : 'Entrada do inquilino') || {}; const obrig = R.relogiosObrigatorios(c);
    return F.LEITURAS.map(([k, t]) => `<div><label>${esc(t)}${obrig.includes(k) ? ' *' : ''}</label><input name="leitura_${k}" inputmode="decimal" value="${esc(lt[k] || '')}" ${obrig.includes(k) ? 'required' : ''} placeholder="número do relógio"></div>`).join(''); })()}</div>
      <h2>Fotos que vão no documento</h2>
      <p class="suave">A fachada vai na capa; os relógios e o quadro de disjuntores, na página de registros. As fotos gerais e de detalhe continuam no link da nuvem. Enviar outra foto substitui a anterior.</p>
      <div class="formulario">${K.FOTOS_VISTORIA.map(([k, t]) => `<div><label>${esc(t)}</label><input type="file" name="foto_${k}" accept="image/*">${v && v.fotos && v.fotos[k] && opera() ? F.arquivoGuardado(k, v.fotos[k], 'excluirFotoVistoria', { vistoria: v.id }, { escopo: 'contrato', id: v.contrato_id }) : ''}</div>`).join('')}</div>
      <p><label>${grade ? 'Outras observações (opcional)' : 'Descritivo do imóvel'}</label>
        <span class="suave">Uma linha por item. <code>## SALA</code> abre um cômodo; <code>- item: estado</code> vira marcador. Item do roteiro que ficar sem preencher (termina em ":") não sai no documento.
        Use sempre as mesmas palavras para o estado: <b>novo · bom estado · com marcas de uso · com avaria (descrever) · não funciona</b>, e cite o nº da foto quando houver avaria.</span>
        <span class="acoes" style="margin:8px 0">Inserir roteiro: ${Object.keys(ROTEIROS).map((k) => `<button type="button" class="secundario pequeno" data-acao="inserirRoteiro" data-comodo="${esc(k)}">${esc(k)}</button>`).join('')}</span>
        <textarea name="descritivo" class="texto-modelo">${valor('descritivo')}</textarea></p>
      <p><label>Condições gerais</label><textarea name="condicoes" rows="6">${valor('condicoes', K.VISTORIA_CONDICOES)}</textarea></p>
      ${tipo === 'Entrada' ? `<p><label>Texto final <span class="suave">(prazo para o inquilino contestar e devolução do imóvel)</span></label><textarea name="texto_final" rows="4">${esc(textoFinal)}</textarea></p>` : ''}
      <div class="acoes"><button>Salvar e ver o documento</button><a class="botao secundario" href="#/contrato/${c.id}?ir=documentos">Cancelar</a></div></form>`;
}

/** Grade da vistoria pelo modelo do imóvel: situação de cada item, com observação. Vazio se o imóvel não tem modelo. */
function gradeVistoria(i, v, base, entrada, linkModelo = () => '') {
  const chave = (x) => `${x.comodo}|${x.item}`;
  const anteriores = new Map(((v && v.itens) || (entrada ? [] : base.itens) || []).filter((x) => x.situacao !== K.NAO_SE_APLICA).map((x) => [chave(x), x]));
  const naEntrada = new Map(((entrada && entrada.itens) || []).map((x) => [chave(x), x.situacao]));
  const comodos = K.lerModeloVistoria(i.modelo_vistoria);
  // vale o modelo do imóvel: item tirado do modelo sai também desta vistoria. Só sem modelo aparecem os itens já marcados
  if (!comodos.length) for (const x of anteriores.values()) {
    let g = comodos.find((y) => y.comodo === x.comodo);
    if (!g) comodos.push((g = { comodo: x.comodo, itens: [] }));
    if (!g.itens.includes(x.item)) g.itens.push(x.item);
  }
  if (!comodos.length) return '';
  let k = 0;
  const opcoes = (sel) => `<option value=""></option>${[...K.SITUACOES_VISTORIA, ...(sel && !K.SITUACOES_VISTORIA.includes(sel) ? [sel] : [])].map((o) => `<option ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('')}`;
  return `<h2>Situação por cômodo</h2>
    <p class="suave">Marque a situação de cada item. Os botões do cômodo preenchem os itens ainda sem situação; depois mude só o que diverge e anote a observação e o nº da foto.
      "Apagar tudo" limpa o cômodo. "Não se aplica" tira o item da tabela e, ao salvar, também do modelo do imóvel. Todo item precisa de situação para salvar. Item tirado do modelo sai também desta vistoria. O que você marcar fica guardado mesmo se sair para editar o modelo.
      ${entrada ? 'Na saída, o que ficar pior que na entrada sai destacado.' : ''} ${linkModelo('Editar o modelo do imóvel')}</p>
    ${comodos.map((g, ci) => `<div class="vistoria-comodo"><div class="cabecalho"><h3>${esc(g.comodo)}</h3><div class="acoes">
      ${ESTADOS_COMODO.map(([valor, texto]) => botao('vistoriaTudo', texto, { comodo: ci, valor })).join('')}${entrada ? botao('vistoriaTudo', 'Igual à entrada', { comodo: ci, valor: 'entrada' }) : ''}
      ${botao('vistoriaApagar', 'Apagar tudo', { comodo: ci }, 'perigo pequeno')}</div></div>
      <div class="rolagem"><table class="grade-vistoria"><colgroup><col class="g-item">${entrada ? '<col class="g-entrada">' : ''}<col class="g-situacao"><col></colgroup>
      <tr><th>Item</th>${entrada ? '<th>Na entrada</th>' : ''}<th>Situação</th><th>Observação / nº da foto</th></tr>
      ${g.itens.map((item) => {
    const n = k++;
    const a = anteriores.get(`${g.comodo}|${item}`) || {};
    const ent = naEntrada.get(`${g.comodo}|${item}`) || '';
    return `<tr><td>${esc(item)}<input type="hidden" name="ic_${n}" value="${esc(g.comodo)}"><input type="hidden" name="ii_${n}" value="${esc(item)}"></td>
      ${entrada ? `<td class="suave">${esc(ent || '—')}</td>` : ''}
      <td><select name="is_${n}" required data-comodo="${ci}" data-entrada="${esc(ent)}" class="${K.piorou(ent, a.situacao) ? 'piorou' : ''}">${opcoes(a.situacao)}</select></td>
      <td><input name="io_${n}" data-comodo="${ci}" value="${esc(a.obs || '')}"></td></tr>`;
  }).join('')}</table></div></div>`).join('')}`;
}

/** Botões do cômodo na vistoria: [situação, texto do botão]. */
const ESTADOS_COMODO = [['Novo', 'Estado de novo'], ['Bom', 'Bom estado'], ['Marcas de uso', 'Marcas de uso']];

/** Itens gerais de cada cômodo no modelo de vistoria. Linha terminada em ":" é só um lembrete (não vira item). */
const GERAIS = ['Teto', 'Paredes', 'Piso', 'Janelas', 'Portas', 'Elétrica'];

export const MODELO_COMODOS = {
  Sala: [...GERAIS, 'Móvel:'],
  Quarto: [...GERAIS, 'Móvel:'],
  Suíte: [...GERAIS, 'Móvel:'],
  Cozinha: [...GERAIS, 'Hidráulica', 'Cerâmica / revestimento', 'Armários', 'Eletrodoméstico:'],
  Banheiro: [...GERAIS, 'Hidráulica', 'Cerâmica / revestimento', 'Louças e metais (vaso, pia, torneiras, chuveiro)', 'Box e espelho'],
  Lavanderia: [...GERAIS, 'Hidráulica', 'Cerâmica / revestimento', 'Tanque', 'Eletrodoméstico:'],
  Corredor: ['Teto', 'Paredes', 'Piso', 'Portas', 'Elétrica'],
  Escada: ['Teto', 'Paredes', 'Piso / degraus', 'Corrimão', 'Porta de acesso', 'Elétrica'],
  'Área externa': ['Piso', 'Muros', 'Portão', 'Elétrica', 'Hidráulica'],
  Garagem: ['Piso', 'Portão eletrônico e controles', 'Elétrica'],
  Fachada: ['Muros e pintura', 'Telhado, beiral e calhas', 'Portão', 'Janelas e grades', 'Elétrica externa'],
};

export function telaModeloVistoria(rota) {
  const i = buscar('imoveis', rota.partes[1]);
  if (!i) return naoEncontrado('Imóvel não encontrado', '#/imoveis', 'Ver os imóveis');
  const outros = ordenar(d().imoveis.filter((x) => x.id !== i.id && x.modelo_vistoria), 'nome');
  const resumo = K.lerModeloVistoria(i.modelo_vistoria);
  // aberto pela vistoria: salvar e cancelar voltam para ela
  const voltar = /^#\/vistoria\//.test(rota.q.voltar || '') ? rota.q.voltar : `#/imovel/${i.id}`;
  return `<p class="suave"><a href="${esc(voltar)}">← ${voltar.startsWith('#/vistoria/') ? 'Voltar para a vistoria' : esc(i.nome)}</a></p>
    <h1>Modelo de vistoria · ${esc(i.nome)}</h1>
    <div class="alerta info">Monte uma vez os cômodos deste imóvel e o que verificar em cada um. Na vistoria, você só marca a situação de cada item (novo, bom, marcas de uso, avaria, não se aplica…).</div>
    <form class="cartao" data-form="modeloVistoria"><input type="hidden" name="imovel" value="${i.id}"><input type="hidden" name="voltar" value="${esc(voltar)}">
      <p class="suave">Uma linha por item. <code>## Nome do cômodo</code> abre um cômodo (ex.: <code>## Quarto fundos</code>). Para móveis e eletrodomésticos, um por linha com a descrição
        (ex.: <code>Móvel: sofá 2 lugares cinza</code>, <code>Eletrodoméstico: geladeira Electrolux</code>). Linhas terminadas em ":" são só lembretes e não viram item.</p>
      <div class="acoes" style="margin:8px 0">Inserir cômodo: ${Object.keys(MODELO_COMODOS).map((x) => `<button type="button" class="secundario pequeno" data-acao="inserirComodoModelo" data-comodo="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      ${outros.length ? `<div class="acoes" style="margin:8px 0"><label style="margin:0">Copiar de outro imóvel</label><select name="copiar_de" style="width:auto">${outros.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select>
        <button type="button" class="secundario pequeno" data-acao="copiarModeloVistoria">Copiar</button></div>` : ''}
      <textarea name="modelo" class="texto-modelo">${esc(i.modelo_vistoria || '')}</textarea>
      <p class="suave">${resumo.length ? `Salvo: ${resumo.length} cômodo(s), ${resumo.reduce((t, x) => t + x.itens.length, 0)} itens.` : 'Ainda sem modelo.'}</p>
      <div class="acoes"><button>Salvar modelo</button><a class="botao secundario" href="${esc(voltar)}">Cancelar</a></div></form>`;
}

/** Foto reduzida (até 1600 px, JPEG) para guardar na pasta e pôr no documento. */
export async function reduzirFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * escala);
  canvas.height = Math.round(img.height * escala);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
}

/** Fotos da vistoria, lidas da pasta do inquilino: { chave: { src, bytes, largura, altura } }. */
async function fotosDaVistoria(v) {
  const out = {};
  if (!v.fotos) return out;
  let dir;
  try { dir = await pastaDoEscopo('contrato', v.contrato_id); } catch { return out; }
  // todas as fotos ao mesmo tempo (uma a uma, a vistoria com 40 fotos demorava a abrir); a ordem do documento é a das chaves
  const lidas = await Promise.all(Object.entries(v.fotos).map(async ([k, nome]) => {
    try {
      const arq = await (await dir.getFileHandle(nome)).getFile();
      // o tamanho e o conteúdo (o Word usa os bytes) ao mesmo tempo; a imagem aberta só para medir é fechada em seguida
      const [img, conteudo] = await Promise.all([createImageBitmap(arq), arq.arrayBuffer()]);
      const [largura, altura] = [img.width, img.height];
      img.close?.();
      return [k, arq, { bytes: new Uint8Array(conteudo), largura, altura }];
    } catch { return null; /* foto apagada da pasta */ }
  }));
  for (const lida of lidas) {
    if (!lida) continue;
    const [k, arq, foto] = lida;
    const src = URL.createObjectURL(arq);
    urls.push(src);
    out[k] = { src, ...foto };
  }
  return out;
}

export function telaGerarContrato(rota) {
  const c = buscar('contratos', rota.partes[1]);
  if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
  const modelos = K.modelosDe(d());
  const naoRes = c.finalidade === 'Não residencial';
  const sugerido = Number(rota.q.modelo) || (modelos.find((m) => /n[ãa]o residencial|comercial/i.test(m.nome) === naoRes) || modelos[0]).id;
  const t = testemunhasLembradas();
  const falta = K.pendenciasDoContrato(d(), c);
  const garantia = c.garantia_tipo || 'Sem garantia';
  return `<p class="suave"><a href="#/contrato/${c.id}">← ${esc(c.inquilino_nome)}</a></p>
    <h1>Gerar contrato de locação</h1>
    ${falta.length ? `<div class="alerta aviso"><b>Faltam dados no cadastro</b> (o contrato sai com o espaço em branco): ${falta.map(esc).join('; ')}.
      ${opera() ? ` ${link(`#/editar/contratos/${c.id}`, 'Completar o cadastro')}` : ''}</div>` : '<div class="alerta ok">Cadastro completo para o contrato.</div>'}
    <form class="cartao formulario" data-form="gerarContrato">
      <input type="hidden" name="contrato" value="${c.id}">
      <div><label>Modelo</label><select name="modelo">${modelos.map((m) => `<option value="${m.id}" ${m.id === sugerido ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select></div>
      <div><label>Data do contrato</label><input type="date" name="data" value="${esc(rota.q.data || c.vigencia_inicio || C.hojeIso())}"></div>
      <div><label>Testemunha 1 (opcional)</label><input name="t1" value="${esc(t.t1 || '')}"></div><div><label>CPF da testemunha 1</label><input name="c1" inputmode="numeric" value="${esc(t.c1 || '')}"></div>
      <div><label>Testemunha 2 (opcional)</label><input name="t2" value="${esc(t.t2 || '')}"></div><div><label>CPF da testemunha 2</label><input name="c2" inputmode="numeric" value="${esc(t.c2 || '')}"></div>
      <div class="check"><button>Ver contrato</button></div></form>
    <div class="cartao"><h2>O que entra automaticamente</h2>
      <p>Finalidade: <b>${esc(c.finalidade || 'Residencial')}</b> · Garantia: <b>${esc(garantia)}</b>${c.solidario_nome ? ' · com locatário solidário' : ''} ·
        Locadoras: <b>${esc(K.dadosDoContrato(d(), c).locadoras.map((e) => e.nome).join(' e '))}</b></p>
      <p class="suave">As partes, valores por extenso, prazo, índice, encargos, garantia e assinaturas vêm do cadastro. Na tela do contrato, use <b>Imprimir</b>, <b>Baixar PDF</b> ou <b>Baixar Word</b> (este para ajustar algum detalhe antes de assinar).
        Os textos ficam em ${link('#/modelos-contrato', 'Modelos de contrato', '')}.</p></div>`;
}

/**
 * Termo aditivo: escolher o tipo (troca do dia do vencimento ou troca de inquilino), gerar (escolhendo o modelo) ou alterar
 * o que ainda não foi assinado (com o texto).
 */
export function telaAditivo(rota) {
  const id = rota.partes[1];
  const a = id === 'novo' ? null : buscar('aditivos', id);
  if (id !== 'novo' && !a) return naoEncontrado('Termo aditivo não encontrado', '#/inquilinos', 'Ver os inquilinos');
  const c = buscar('contratos', a ? a.contrato_id : rota.q.contrato);
  if (!c) return naoEncontrado('Inquilino não encontrado', '#/inquilinos', 'Ver os inquilinos');
  if (a && a.arquivo) return `<div class="alerta info">Este termo aditivo já foi assinado e não pode mais ser alterado. <a href="#/contrato/${c.id}?ir=aditivos">Voltar</a></div>`;
  if (!opera()) return '<h1>Sem permissão para gerar termos aditivos</h1>';
  // só o termo da troca do vencimento e o da troca de titular se editam aqui; os outros (ex.: o do novo valor, feito pela
  // renovação, ou um registrado à mão) não: um endereço guardado mostra o aviso em vez do formulário errado
  const tipo = a ? (a.tipo === K.TIPO_ADITIVO_TROCA ? 'troca' : a.tipo !== K.TIPO_ADITIVO_VALOR && a.primeiro_vencimento ? 'vencimento' : 'outro') : rota.q.tipo;
  if (tipo === 'outro') {
    return `<p class="suave"><a href="#/contrato/${c.id}?ir=aditivos">← ${esc(c.inquilino_nome)}</a></p><h1>Termo aditivo nº ${esc(a.numero || 1)}</h1>
      <div class="alerta info">${a.tipo === K.TIPO_ADITIVO_VALOR ? 'Este termo é gerado pelo novo valor do aluguel e não se edita aqui.' : 'Este termo aditivo não se edita aqui.'}
        ${a.texto ? link(`#/imprimir/aditivo?id=${a.id}`, 'Ver o termo / PDF') : ''} ${link(`#/contrato/${c.id}?ir=aditivos`, 'Voltar aos termos aditivos')}</div>`;
  }
  if (tipo === 'troca') return telaAditivoTroca(c, a);
  if (tipo !== 'vencimento') return escolherAditivo(c);
  const hoje = C.hojeIso();
  const modelos = K.modelosDe(d(), 'aditivo');
  const diaAtual = a ? a.dia_anterior : (c.dia_vencimento || 10);
  const t = a ? { t1: (a.testemunhas[0] || {}).nome, c1: (a.testemunhas[0] || {}).cpf, t2: (a.testemunhas[1] || {}).nome, c2: (a.testemunhas[1] || {}).cpf } : testemunhasLembradas();
  const falta = K.pendenciasDoContrato(d(), c);
  return `<p class="suave"><a href="#/contrato/${c.id}?ir=aditivos">← ${esc(c.inquilino_nome)}</a></p>
    <h1>${a ? `Termo aditivo nº ${a.numero || 1}: troca do dia do vencimento` : 'Gerar termo aditivo: troca do dia do vencimento'}</h1>
    ${falta.length ? `<div class="alerta aviso"><b>Faltam dados no cadastro</b> (o termo sai com o espaço em branco): ${falta.map(esc).join('; ')}.</div>` : ''}
    <div class="alerta info">Hoje o vencimento é no <b>dia ${diaAtual}</b>. Muda só o dia: o boleto continua se referindo ao mês ${c.cobranca_mes_seguinte !== false ? 'anterior' : 'do vencimento'}, sem cobrança proporcional.
      Ao anexar o termo assinado, o sistema muda sozinho o dia no cadastro e nos boletos em aberto a partir do 1º vencimento no dia novo (os pagos ficam como estão).</div>
    <form class="cartao" data-form="aditivoVencimento">
      <input type="hidden" name="id" value="${a ? a.id : ''}"><input type="hidden" name="contrato" value="${c.id}">
      <div class="formulario">
        <div><label>Data do termo aditivo</label><input type="date" name="data" value="${esc(a ? a.data : hoje)}" required></div>
        <div><label>Novo dia do vencimento</label><input type="number" name="dia_novo" min="1" max="31" value="${esc(a ? a.dia_novo : '')}" required></div>
        <div><label>Mês do 1º vencimento no novo dia</label><input type="month" name="mes" value="${esc(a ? a.primeiro_vencimento.slice(0, 7) : C.somarMeses(C.competenciaDe(hoje), 1))}" required></div>
        ${a ? '' : `<div><label>Modelo</label><select name="modelo">${modelos.map((m) => `<option value="${m.id}">${esc(m.nome)}</option>`).join('')}</select></div>`}
        <div><label>Testemunha 1 (opcional)</label><input name="t1" value="${esc(t.t1 || '')}"></div><div><label>CPF da testemunha 1</label><input name="c1" inputmode="numeric" value="${esc(t.c1 || '')}"></div>
        <div><label>Testemunha 2 (opcional)</label><input name="t2" value="${esc(t.t2 || '')}"></div><div><label>CPF da testemunha 2</label><input name="c2" inputmode="numeric" value="${esc(t.c2 || '')}"></div>
      </div>
      <p class="suave">Ex.: do dia 10 para o dia 20 a partir de novembro/2026: o aluguel de outubro vence em 20/11/2026, com o valor normal.
        Testemunhas: necessárias na assinatura em papel; na assinatura eletrônica, podem ficar em branco.</p>
      ${a ? `<p><label>Texto deste termo <span class="suave">(muda só este termo; o padrão fica em ${link('#/modelos-contrato', 'Modelos de contrato', '')})</span></label>
        <textarea name="texto" class="texto-modelo" spellcheck="true">${esc(a.texto)}</textarea></p>` : ''}
      <div class="acoes"><button>${a ? 'Salvar e ver o termo' : 'Gerar o termo'}</button><a class="botao secundario" href="#/contrato/${c.id}?ir=aditivos">Cancelar</a></div></form>
    ${a ? AJUDA_MODELO : ''}`;
}

/** Qual termo aditivo gerar. O de troca de inquilino só no contrato que continua o de outro titular. */
function escolherAditivo(c) {
  const ant = R.contratoHerdado(d(), c);
  const ir = (tipo) => `#/aditivo/novo?contrato=${c.id}&tipo=${tipo}`;
  return `<p class="suave"><a href="#/contrato/${c.id}?ir=aditivos">← ${esc(c.inquilino_nome)}</a></p>
    <h1>Gerar termo aditivo</h1>
    <div class="cartao"><h2>Alteração do dia do vencimento</h2>
      <p>O inquilino pede para pagar em outro dia do mês. Ex.: do dia 10 para o dia 20 a partir de novembro/2026, sem cobrança proporcional.</p>
      ${link(ir('vencimento'), 'Gerar aditivo de vencimento', 'botao')}</div>
    <div class="cartao"><h2>Troca de inquilino (herança do contrato)</h2>
      <p>Sai o titular e entra outro, no mesmo contrato: mesmo aluguel, vencimento e reajuste. A caução ou o depósito de quem sai é devolvido (com a poupança) e quem entra faz o depósito dele.</p>
      ${ant ? `<p>Sai <b>${esc(ant.inquilino_nome)}</b>, entra <b>${esc(c.inquilino_nome)}</b>, a partir de <b>${dataBr(c.data_entrada || c.vigencia_inicio)}</b>.</p>${link(ir('troca'), 'Gerar aditivo de troca de inquilino', 'botao')}`
    : `<p class="suave">Este inquilino não continua o contrato de outro. O termo de troca é gerado no inquilino <b>novo</b>: cadastre-o em "Novo contrato" escolhendo
      o contrato que ele continua (o do titular que sai) e gere o termo na página dele.</p>`}</div>`;
}

/** Termo aditivo de troca de inquilino: data, modelo e testemunhas (as partes, o aluguel e a garantia vêm do cadastro). */
function telaAditivoTroca(c, a) {
  const ant = R.contratoHerdado(d(), c);
  if (!ant) return escolherAditivo(c);
  const modelos = K.modelosDe(d(), 'aditivo_troca');
  const t = a ? { t1: (a.testemunhas[0] || {}).nome, c1: (a.testemunhas[0] || {}).cpf, t2: (a.testemunhas[1] || {}).nome, c2: (a.testemunhas[1] || {}).cpf } : testemunhasLembradas();
  // de quem sai, só a qualificação das pessoas importa
  // garantia nova sem valor: aviso próprio (abaixo) em vez do "caução: valor ou quantos aluguéis" da lista
  const semValor = K.garantiaNovaSemValor(c);
  const falta = [...K.pendenciasDoContrato(d(), ant).filter((x) => /^(inquilino|solidário|empresa|representante)/.test(x)).map((x) => `quem sai (${ant.inquilino_nome}), ${x}`),
    ...K.pendenciasDoContrato(d(), c).filter((x) => !(semValor && x.startsWith('caução: valor')))];
  const troca = c.data_entrada || c.vigencia_inicio;
  // garantia em dinheiro de quem sai: o valor com os rendimentos da poupança até a troca entra no termo (campos.js busca no Banco Central)
  const emDinheiro = !!R.contratoDaGarantiaNaTroca(d(), c);
  return `<p class="suave"><a href="#/contrato/${c.id}?ir=aditivos">← ${esc(c.inquilino_nome)}</a></p>
    <h1>${a ? `Termo aditivo nº ${a.numero || 1}: troca de inquilino` : 'Gerar termo aditivo: troca de inquilino'}</h1>
    ${semValor ? `<div class="alerta aviso"><b>A garantia nova de ${esc(c.inquilino_nome)} ainda não foi lançada</b>: ${semValor === 'caucao' ? 'caução' : 'depósito de garantia'} sem valor no cadastro.
      O termo sai com o valor em branco, para preencher à mão. Para sair com o valor, lance a garantia em ${link(`#/editar/contratos/${c.id}`, 'Editar contrato', '')} (ex.: caução de 3 aluguéis) e gere de novo.</div>` : ''}
    ${falta.length ? `<div class="alerta aviso"><b>Faltam dados no cadastro</b> (o termo sai com o espaço em branco): ${falta.map(esc).join('; ')}.</div>` : ''}
    <div class="alerta info">Sai <b>${esc(ant.inquilino_nome)}</b>${ant.solidario_nome ? ` (e o solidário ${esc(ant.solidario_nome)})` : ''}; entra <b>${esc(c.inquilino_nome)}</b>${c.solidario_nome ? ` com ${esc(c.solidario_nome)}` : ''}, a partir de <b>${dataBr(troca)}</b>.
      O que for do período até ${dataBr(C.somarDias(troca, -1))} fica com quem sai.
      ${R.garantiaNova(c) ? `Garantia nova: a de quem sai (<b>${esc(ant.garantia_tipo || 'Sem garantia')}</b>${R.temCaucao(ant) || R.temDeposito(ant) ? `, ${C.reais(R.valorGarantia(d(), ant))}, devolvida a ${esc(ant.inquilino_nome)}` : ', só até a véspera'}); a de quem entra: <b>${esc(c.garantia_tipo || 'Sem garantia')}</b>. O termo dá ciência disso aos dois.`
    : `Garantia: <b>${esc(c.garantia_tipo || 'Sem garantia')}</b>${R.temCaucao(c) || R.temDeposito(c) ? ' (continua na locação e passa a ser devolvida a quem entra)' : ''}.`}
      ${R.temFiador(c) ? `<br><b>Fiador:</b> ele precisa assinar o termo concordando em garantir quem entra${R.garantiaNova(c) ? '' : '; se não aceitar, troque a garantia antes'}.` : ''}</div>
    <form class="cartao" data-form="aditivoTroca">
      <input type="hidden" name="id" value="${a ? a.id : ''}"><input type="hidden" name="contrato" value="${c.id}">
      <div class="formulario">
        <div><label>Data do termo aditivo</label><input type="date" name="data" value="${esc(a ? a.data : (troca || C.hojeIso()))}" required></div>
        ${a ? '' : `<div><label>Modelo</label><select name="modelo">${modelos.map((m) => `<option value="${m.id}">${esc(m.nome)}</option>`).join('')}</select></div>`}
        <div><label>Testemunha 1 (opcional)</label><input name="t1" value="${esc(t.t1 || '')}"></div><div><label>CPF da testemunha 1</label><input name="c1" inputmode="numeric" value="${esc(t.c1 || '')}"></div>
        <div><label>Testemunha 2 (opcional)</label><input name="t2" value="${esc(t.t2 || '')}"></div><div><label>CPF da testemunha 2</label><input name="c2" inputmode="numeric" value="${esc(t.c2 || '')}"></div>
        ${emDinheiro ? `<div><label>Garantia de quem sai com a poupança até a troca (R$)</label><input name="garantia_corrigida" inputmode="decimal" data-dinheiro value="${a && a.garantia_corrigida ? C.reais(a.garantia_corrigida, false) : ''}">
          <div class="ajuda">${R.garantiaNova(c) ? `Valor devolvido a ${esc(ant.inquilino_nome)}, antes dos débitos` : `Valor que ${esc(c.inquilino_nome)} paga a ${esc(ant.inquilino_nome)}; a caução depositada não muda e o rendimento passa a ser de quem entra`}. Entra no termo. Em branco: o termo sai sem o valor.</div>
          <div class="ajuda-auto" data-auto-msg></div></div>` : ''}
      </div>
      <p class="suave">A data da troca é a entrada de ${esc(c.inquilino_nome)} no cadastro (${dataBr(troca)}); para mudar, use "Editar contrato".
        Testemunhas: necessárias na assinatura em papel; na assinatura eletrônica, podem ficar em branco.</p>
      ${a ? `<p><label>Texto deste termo <span class="suave">(muda só este termo; o padrão fica em ${link('#/modelos-contrato', 'Modelos de contrato', '')})</span></label>
        <textarea name="texto" class="texto-modelo" spellcheck="true">${esc(a.texto)}</textarea></p>` : ''}
      <div class="acoes"><button>${a ? 'Salvar e ver o termo' : 'Gerar o termo'}</button><a class="botao secundario" href="#/contrato/${c.id}?ir=aditivos">Cancelar</a></div></form>
    ${a ? AJUDA_MODELO : ''}`;
}

const AJUDA_MODELO = `<details class="cartao"><summary><b>Como escrever um modelo</b></summary>
  <ul>
    <li><code>{campo}</code> coloca um dado do cadastro. Campos: <code>{locadoras} {locatarios} {solidario} {fiadores} {fiadores_imoveis} {inquilino_nome} {objeto} {imovel_nome} {endereco_imovel}
      {finalidade} {atividade} {prazo_meses} {data_inicio} {data_fim} {aluguel_cheio} {aluguel_bonificado} {bonificacao_percentual} {dia_vencimento} {indice}
      {multa} {juros} {tarifa_boleto} {fci_percentual} {fci_indice} {encargos_inquilino} {encargos_inclusos} {representacao} {caucao_valor} {caucao_meses} {caucao_meses_aluguel} {deposito_valor} {deposito_uso} {cidade} {data_assinatura}</code>
      ({caucao_meses_aluguel}: "1 (um) mês" ou "3 (três) meses"). <code>{Campo}</code> sai com a 1ª letra maiúscula e <code>{CAMPO}</code> todo em maiúsculas.
      Campo com nome errado sai como "[campo?]": ao salvar, o sistema avisa.</li>
    <li><code>[se condição] texto [senão] outro texto [fim]</code>: o trecho só entra quando a condição vale (o [senão] é opcional; "[se não fiador]" também funciona). Condições:
      <code>fiador caucao deposito seguro_fianca sem_garantia solidario pj residencial nao_residencial bonificacao iptu_inquilino seguro_inquilino tem_incluso tarifa_boleto fci
      seguro_incluso area_comum imovel_fiador varios_fiadores varias_locadoras indeterminado retomada_livre condominio representacao testemunhas</code>.</li>
    <li>Só nos termos aditivos de vencimento: <code>{numero_aditivo} {data_contrato} {dia_vencimento_anterior} {dia_vencimento_novo} {primeiro_vencimento} {mes_referencia}</code>
      e a condição <code>mes_seguinte</code> (o boleto se refere ao mês anterior ao do vencimento).</li>
    <li>Só nos termos aditivos de troca de inquilino: <code>{numero_aditivo} {data_contrato} {data_troca} {data_vespera} {saintes} {entrantes} {aluguel_atual}</code>,
      a condição <code>varios_entrantes</code> e <code>{a:o LOCATÁRIO SAINTE|os LOCATÁRIOS SAINTES}</code> (quem sai); <code>{s:...|...}</code> escolhe por quem entra.
      Garantia escolhida na troca: a condição <code>garantia_nova</code> (quem entra presta a sua; sem ela, a garantia continua),
      <code>garantia_anterior_dinheiro</code> (caução ou depósito de quem sai, a devolver), <code>garantia_anterior_fianca</code> (fiança ou seguro fiança de quem sai)
      e o campo <code>{garantia_anterior}</code> (ex.: "caução de R$ 5.670,00 (...)"). Com o valor da poupança informado ao gerar o termo: a condição <code>garantia_corrigida</code>
      e os campos <code>{garantia_depositada}</code> e <code>{garantia_corrigida}</code> (o depositado e o depositado com os rendimentos da poupança até a troca). Nas outras condições de garantia (caucao, fiador...), vale a de quem entra.</li>
    <li>Singular ou plural: <code>{l:a LOCADORA|as LOCADORAS}</code> (locadoras), <code>{f:o FIADOR|os FIADORES}</code> (fiadores), <code>{s:...|...}</code> (locatários), <code>{i:fica|ficam}</code> (encargos incluídos no aluguel).</li>
    <li><code>CLÁUSULA #</code> numera sozinha. <code>CLÁUSULA #multa</code> dá um nome à cláusula, e <code>{cl:multa}</code> escreve o número dela ("18ª (décima oitava)").
      <code>#i.</code> numera os itens do início. <code>**Parágrafo** –</code> (sem número) numera sozinho dentro da cláusula: "Parágrafo único" quando é um só; senão primeiro, segundo...</li>
    <li>Só nos termos aditivos de novo valor: <code>{numero_aditivo} {data_contrato} {data_novo_valor} {mes_novo_valor} {aluguel_anterior} {aluguel_novo} {bonificacao_novo} {aluguel_bonificado_novo}</code>.</li>
    <li>Linha começando com <code># </code>: título; <code>## </code>: seção; <code>&gt; </code>: alinhado à direita. <code>**texto**</code>: negrito.
      Uma linha em branco separa os parágrafos. A linha <code>[assinaturas]</code> põe o quadro de assinaturas.</li>
  </ul></details>`;

const TIPOS_MODELO = { contrato: 'Contratos', aditivo: 'Termos aditivos (troca do vencimento)', aditivo_troca: 'Termos aditivos (troca de inquilino)', aditivo_valor: 'Termos aditivos (novo valor do aluguel)',
  ...Object.fromEntries(Object.entries(TIPOS_DOCUMENTO).map(([t, x]) => [t, x.nome])) };
/** Tipos com cartão próprio na página dos modelos (os outros documentos ficam juntos num cartão só). */
const TIPOS_COM_CARTAO = ['contrato', 'aditivo', 'aditivo_troca', 'aditivo_valor'];
const NOVO_MODELO = { contrato: 'Novo modelo de contrato', aditivo: 'Novo modelo de aditivo de vencimento', aditivo_troca: 'Novo modelo de aditivo de troca', aditivo_valor: 'Novo modelo de aditivo de novo valor' };

export function telaModelos() {
  const linha = (m, tipo) => `<tr><td><b>${esc(m.nome)}</b>${m.id < 0 || m.padrao ? ` <span class="suave">(padrão)</span>` : ''}</td><td class="n nw">
      ${opera() ? `${link(`#/modelo-contrato/${m.id}`, 'Editar')} ${botao('copiarModelo', 'Copiar', { id: m.id })}` : ''}
      ${opera() && m.padrao && MODELOS_PADRAO.some((x) => x.nome === m.padrao) ? botao('restaurarModelo', 'Voltar ao texto padrão', { id: m.id }, 'secundario pequeno', `Trocar o texto de "${m.nome}" pelo texto padrão? As alterações feitas nele se perdem.`) : ''}
      ${temExemplo(m) ? link(`#/imprimir/documento?modelo=${m.id}&exemplo=1`, 'Exemplo em PDF', 'botao secundario pequeno') : ''}
      ${opera() && documentoAtivo(tipo) ? link(`#/documento-gerar?modelo=${m.id}`, 'Gerar para um inquilino', 'botao secundario pequeno') : ''}
      ${podeUsuario('admin') && m.id > 0 && K.modelosDe(d(), tipo).length > 1 ? botao('excluirModelo', '×', { id: m.id }, 'x-excluir', `Excluir o modelo "${m.nome}"?`) : ''}</td></tr>`;
  const outros = Object.keys(TIPOS_DOCUMENTO).filter(documentoAtivo).flatMap((tipo) => K.modelosDe(d(), tipo).map((m) => [m, tipo]));
  return `<p class="suave"><a href="#/sistema-modelos">← Modelos de documentos</a></p>
    <h1>Modelos de contrato, termos aditivos e outros documentos</h1>
    ${TIPOS_COM_CARTAO.map((tipo) => [tipo, TIPOS_MODELO[tipo]]).map(([tipo, titulo]) => `<div class="cartao" id="modelos-${tipo}"><div class="cabecalho"><h2>${titulo}</h2>${opera() ? link(`#/modelo-contrato/novo${tipo === 'contrato' ? '' : `?tipo=${tipo}`}`, NOVO_MODELO[tipo], 'botao secundario pequeno') : ''}</div>
      <table><tr><th>Modelo</th><th></th></tr>${K.modelosDe(d(), tipo).map((m) => linha(m, tipo)).join('')}</table></div>`).join('')}
    <div class="cartao" id="modelos-outros"><h2>Outros documentos da locação</h2>
      <p class="suave">Troca de garantia, distrato, avisos e declarações (a prorrogação do prazo saiu em 24/11/2026, a pedido do advogado: o contrato vencido continua por prazo indeterminado). Para gerar, use <b>Gerar para um inquilino</b> aqui ou <b>Outros documentos</b> na página do inquilino (em "Termos aditivos"). <b>Exemplo em PDF</b> mostra o texto com uma pessoa fictícia, para ler e ajustar. Para ter outra versão de um deles, use <b>Copiar</b>.</p>
      <table><tr><th>Modelo</th><th></th></tr>${outros.map(([m, tipo]) => linha(m, tipo).replace('</b>', `</b><div class="suave">${esc(TIPOS_DOCUMENTO[tipo].explica)}</div>`)).join('')}</table></div>
    <p class="suave">Para gerar um contrato, abra o inquilino e clique em <b>Gerar contrato</b>; o termo aditivo, em <b>Gerar termo aditivo</b> (em "Termos aditivos"), escolhendo vencimento ou troca de inquilino.
      Edite à vontade: os modelos ficam guardados no banco de dados.</p>
    ${AJUDA_MODELO}`;
}

export function telaModelo(rota) {
  const id = rota.partes[1];
  const m = id === 'novo' ? { id: '', nome: '', texto: '', tipo: rota.q.tipo in TIPOS_MODELO ? rota.q.tipo : 'contrato' }
    : Object.keys(TIPOS_MODELO).flatMap((t) => K.modelosDe(d(), t)).find((x) => String(x.id) === id);
  if (!m) return naoEncontrado('Modelo não encontrado', '#/modelos-contrato', 'Ver os modelos');
  const tipo = K.tipoDoModelo(m);
  const aditivo = tipo !== 'contrato';
  const doc = TIPOS_DOCUMENTO[tipo];
  return `<p class="suave"><a href="#/modelos-contrato">← Modelos de contrato</a></p>
    <h1>${m.id === '' ? `Novo modelo de ${doc ? esc(doc.nome.toLocaleLowerCase('pt-BR')) : aditivo ? 'termo aditivo' : 'contrato'}` : `Modelo: ${esc(m.nome)}`}</h1>
    ${doc ? `<p class="suave">${esc(doc.explica)} Campos deste documento (digitados ao gerar): ${doc.campos.map(([k, r, formato]) => `<code>${formato === 'marcar' ? `[se ${k}]` : `{${k}}`}</code> (${esc(r.toLocaleLowerCase('pt-BR'))})`).join(', ')}; e também <code>{data_contrato}</code> e <code>{fiadores_nomes}</code>.</p>` : ''}
    ${m.id !== '' && temExemplo(m) ? `<p>${link(`#/imprimir/documento?modelo=${m.id}&exemplo=1`, 'Ver o exemplo em PDF (texto salvo)', 'botao secundario pequeno')}</p>` : ''}
    <form class="cartao" data-form="modeloContrato">
      <input type="hidden" name="id" value="${esc(m.id)}"><input type="hidden" name="tipo" value="${esc(tipo)}">
      <p><label>Nome do modelo</label><input name="nome" value="${esc(m.nome)}" required></p>
      <p><label>Texto</label><textarea name="texto" class="texto-modelo" spellcheck="true">${esc(m.texto)}</textarea></p>
      <div class="acoes"><button>Salvar</button><a class="botao secundario" href="#/modelos-contrato">Cancelar</a></div></form>
    ${AJUDA_MODELO}`;
}

/**
 * Na primeira alteração de um tipo (contrato ou aditivo), os modelos padrão desse tipo passam a ficar no banco (e podem ser editados).
 * Devolve o id real.
 */
export function modelosNoBanco(db, id, tipo = 'contrato') {
  const p = id < 0 ? MODELOS_PADRAO[-id - 1] : null;
  const t = p ? K.tipoDoModelo(p) : tipo;
  if (!db.modelos_contrato.some((m) => K.tipoDoModelo(m) === t)) {
    for (const x of MODELOS_PADRAO.filter((y) => K.tipoDoModelo(y) === t)) {
      R.inserir(db, 'modelos_contrato', { nome: x.nome, texto: x.texto, padrao: x.nome, ...(x.tipo ? { tipo: x.tipo } : {}) }, login(), `Modelo "${x.nome}" (padrão)`);
    }
  }
  if (p) {
    const m = db.modelos_contrato.find((x) => x.padrao === p.nome);
    return m ? m.id : null;
  }
  return id;
}

/** Logo do banco (data URL) → PNG em bytes e tamanho, para o Word. */
export async function logoPng() {
  if (!d().logo) return null;
  const img = new Image();
  img.src = d().logo;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const g = canvas.getContext('2d');
  g.drawImage(img, 0, 0);
  const png = async () => new Uint8Array(await (await new Promise((ok) => canvas.toBlob(ok, 'image/png'))).arrayBuffer());
  const bytes = await png();
  // marca-d'água: a mesma logo quase transparente (5%), para ficar suave em qualquer leitor de Word
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.globalAlpha = 0.05;
  g.drawImage(img, 0, 0);
  return { bytes, marca: await png(), largura: canvas.width, altura: canvas.height };
}
