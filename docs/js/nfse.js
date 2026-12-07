// NFS-e nacional da locação (decisão do dono de 06/12/2026: o sistema emite ligado direto ao governo; obrigatória desde
// 01/01/2027, código 99.03.01). Aqui, sem tela: monta a DPS (o XML que o governo transforma em nota, leiaute da NT 009 v1.01)
// a partir da NF do sistema, confere o que falta nos cadastros, estima a CBS e o IBS e lê a nota autorizada. Quem assina e
// manda é o programa do PC (atualizador-pc/nfse.mjs), pela fila da nuvem (nuvem/nfse.mjs); a tela fica em telas/nfse.js.
// Ligada pela regra `nfse_nacional` (desligada até a nota começar de verdade); a prévia funciona sempre.
// Decisões técnicas (documentacao/NFSE_NACIONAL.md): uma NFS-e por NF de cada empresa (pCopropriedade = a parte da empresa,
// vTotOper = o valor da NF do pagamento inteiro); a data da competência é a do pagamento (o imposto nasce no recebimento,
// LC 214, art. 254, III); o endereço do inquilino não vai (o governo recusa se não for o mesmo do cadastro da Receita); a CBS
// e o IBS não vão na DPS (o governo calcula e devolve na nota): a estimativa é só para conferir.
import * as C from './calculos.js';
import { regra } from './config-regras.js';
import { cnpjValido, cpfValido } from './formularios.js';
import * as R from './regras.js';

export const NAMESPACE = 'http://www.sped.fazenda.gov.br/nfse';
export const VERSAO_DPS = '1.01';
export const VERSAO_APLICATIVO = 'imoveis-2026.12';
export const COD_LOCACAO = '990301';
export const NBS = { residencial: '110021000', nao_residencial: '110022000' };
/**
 * CST e classificação tributária (tabela oficial de cClassTrib): redução de 70% da locação; com o redutor social do residencial.
 * A do residencial com redutor sai da regra `nfse_classificacao_residencial` (o Anexo VIII da NFS-e só traz 200027 para o
 * 99.03.01; o contador e as notas de teste decidem): trocar é só mudar a regra.
 */
export const CLASSIFICACAO = { reducao: { cst: '200', classe: '200027' }, redutor_social: { cst: '210', classe: '210003' } };
export const classificacaoDoRedutor = () => (regra('nfse_classificacao_residencial') === '200027' ? CLASSIFICACAO.reducao : CLASSIFICACAO.redutor_social);
export const MOTIVOS_CANCELAMENTO = [['1', 'Erro na emissão'], ['2', 'Serviço não prestado'], ['9', 'Outros']];
export const CONSULTA_PUBLICA = 'https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=';

/** Onde a NFS-e de cada ambiente fica guardada na NF: a de verdade em `nfse`, a do teste do governo em `nfse_teste`. */
export const campoNfse = (ambiente) => (ambiente === 'producao' ? 'nfse' : 'nfse_teste');
export const ambienteEmUso = () => (regra('nfse_ambiente') === 'producao' ? 'producao' : 'restrita');
export const nomeDoAmbiente = (a) => (a === 'producao' ? 'nota de verdade' : 'teste do governo');

const so = (t) => String(t ?? '').replace(/\D/g, '');
/**
 * CNPJ alfanumérico da Receita (desde julho de 2026: letras nas 12 primeiras posições, dígitos verificadores numéricos; cada
 * caractere vale o código ASCII menos 48). Ex.: "12.ABC.345/01DE-35". Só a NFS-e aceita por enquanto: o cadastro do inquilino
 * (formularios.js, `cnpjValido` e a máscara) ainda só guarda números (anotado em NFSE_NACIONAL.md).
 */
export function cnpjAlfanumericoValido(v) {
  const n = String(v ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (!/^[0-9A-Z]{12}\d{2}$/.test(n) || /^(\d)\1{13}$/.test(n)) return false;
  const valor = (ch) => ch.charCodeAt(0) - 48;
  const dv = (k) => { const pesos = k === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = pesos.reduce((t, p, i) => t + p * valor(n[i]), 0) % 11; return s < 2 ? 0 : 11 - s; };
  return dv(12) === Number(n[12]) && dv(13) === Number(n[13]);
}
/** Documento do inquilino para a nota: CPF (só números) ou CNPJ, numérico ou alfanumérico (maiúsculas, sem máscara). */
export function documentoDoTomador(t) {
  const alfa = String(t ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /[A-Z]/.test(alfa) ? alfa : so(t);
}
/** Texto para o XML: sem espaços nas pontas nem repetidos, sem caracteres de controle, com &, < e > escapados, cortado em ``max``. */
export function textoXml(t, max) {
  const limpo = String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  return limpo.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/** Centavos → "2000.00" (Dec15V2: ponto, sem separador de milhar). */
export const valorXml = (centavos) => (Math.round(centavos) / 100).toFixed(2);
/** Percentual → "100.00" (Dec3V2). */
export const pctXml = (p) => (Math.round(Number(p) * 100) / 100).toFixed(2);

/** Data e hora de Brasília no formato do governo: "2027-01-06T10:30:00-03:00" (o Brasil não tem horário de verão). */
export const dataHoraBrasilia = (agora = new Date()) => `${new Date(agora.getTime() - 3 * 3600000).toISOString().slice(0, 19)}-03:00`;

/** Id da DPS: "DPS" + município (7) + 2 (CNPJ) + CNPJ (14) + série (5) + número (15) = 45 caracteres. */
export const idDaDps = (cMun, cnpj, serie, numero) => `DPS${so(cMun)}2${so(cnpj)}${String(serie).padStart(5, '0')}${String(numero).padStart(15, '0')}`;

/**
 * Rua e número de um endereço escrito numa linha só. Ex.: "Rua das Flores, 100" → { rua: 'Rua das Flores', numero: '100' };
 * "Av. Brasil, 1.500, fundos" → { rua: 'Av. Brasil', numero: '1500', resto: 'fundos' }; sem número → 'S/N'.
 */
export function ruaENumero(endereco) {
  const partes = String(endereco || '').split(',').map((x) => x.trim()).filter(Boolean);
  const i = partes.findIndex((p, k) => k > 0 && /^(n[º°o.]?\s*)?\d[\d.]*[a-z]?$/i.test(p));
  if (i < 0) return { rua: partes.join(', '), numero: 'S/N', resto: '' };
  return { rua: partes.slice(0, i).join(', '), numero: partes[i].replace(/^n[º°o.]?\s*/i, '').replace(/\./g, ''), resto: partes.slice(i + 1).join(', ') };
}

/**
 * Série da empresa: de 1 a 49999 (a faixa do "aplicativo próprio" no leiaute; 50000 em diante é dos emissores do governo e a
 * nota seria recusada, regra E0010). Em branco = 1. Fora da faixa: '' (a prévia aponta o problema e a nota não sai).
 */
export function serieDa(e) {
  const t = String(e && e.nfse_serie != null ? e.nfse_serie : '').trim();
  if (!t) return '1';
  return /^\d{1,5}$/.test(t) && Number(t) >= 1 && Number(t) <= 49999 ? String(Number(t)) : '';
}

/** Chave do contador do número da DPS (raiz `nfse_numeros`): empresa, ambiente e série. */
const chaveContador = (emitenteId, ambiente, serie) => `${emitenteId}:${ambiente}:${serie}`;
/**
 * Próximo número da DPS da empresa no ambiente e na série: o maior entre o contador guardado (`nfse_numeros`, nunca volta,
 * nem quando a NF é apagada) e os números gravados nas NFs, mais 1. Número já mandado ao governo nunca se repete.
 */
export function proximoNumeroDps(d, emitenteId, ambiente, serie) {
  const campo = campoNfse(ambiente);
  const guardado = Number((d.nfse_numeros || {})[chaveContador(emitenteId, ambiente, serie)]) || 0;
  const nasNfs = d.faturas.filter((f) => f.emitente_id === emitenteId && f[campo] && String(f[campo].serie) === String(serie))
    .reduce((m, f) => Math.max(m, Number(f[campo].numero_dps) || 0), 0);
  return Math.max(guardado, nasNfs) + 1;
}
/** Grava o número usado no contador (dentro de `alterar`). */
export function guardarNumeroDps(d, emitenteId, ambiente, serie, numero) {
  const chave = chaveContador(emitenteId, ambiente, serie);
  d.nfse_numeros = { ...(d.nfse_numeros || {}), [chave]: Math.max(Number((d.nfse_numeros || {})[chave]) || 0, numero) };
}

/** As NFs do mesmo pagamento (todas as empresas): a soma é o valor total do aluguel (vTotOper). */
const nfsDoPagamento = (d, f) => d.faturas.filter((x) => x.numero === f.numero && x.origem_tipo === f.origem_tipo && x.origem_id === f.origem_id && x.situacao === 'Emitida');

/** Estimativa da CBS e do IBS (o governo calcula de verdade e devolve na nota). Centavos. */
export function estimativa(vServ, ajuste, pCopropriedade) {
  const base = Math.max(0, vServ - Math.round(ajuste * pCopropriedade / 100));
  const fator = (100 - regra('nfse_reducao_locacao')) / 100;
  const de = (pct) => Math.round(base * (pct / 100) * fator);
  const cbs = de(regra('nfse_cbs_aliquota'));
  const ibsUf = de(regra('nfse_ibs_uf_aliquota'));
  const ibsMun = de(regra('nfse_ibs_mun_aliquota'));
  return { base, cbs, ibs_uf: ibsUf, ibs_mun: ibsMun, total: cbs + ibsUf + ibsMun };
}

/**
 * Os dados da NFS-e de uma NF (fatura de uma empresa), já conferidos. Devolve { dados, problemas } — `problemas`: o que falta
 * nos cadastros, em português, com onde corrigir (com problema, não se manda). `numero`: o da DPS (sem ele, o próximo).
 */
export function dadosDaNfse(d, f, { ambiente = ambienteEmUso(), agora = new Date(), numero = null } = {}) {
  const problemas = [];
  const e = R.buscar(d, 'emitentes', f.emitente_id);
  if (f.situacao !== 'Emitida') problemas.push('A NF está cancelada.');
  if (f.origem_tipo !== 'cobranca') {
    problemas.push('A NFS-e de NF avulsa (Airbnb e outras) ainda não sai pelo sistema: o código da nota depende do que foi cobrado. Fale com o contador.');
    return { dados: null, problemas };
  }
  const cb = R.buscar(d, 'cobrancas', f.origem_id);
  const c = cb && R.buscar(d, 'contratos', cb.contrato_id);
  const i = c && R.buscar(d, 'imoveis', c.imovel_id);
  if (!e || !cb || !c || !i) { problemas.push('A NF não tem mais o boleto, o inquilino ou o imóvel de origem.'); return { dados: null, problemas }; }

  // empresa
  const cnpj = so(e.cnpj);
  if (!cnpjValido(cnpj)) problemas.push(`Empresa ${e.nome}: CNPJ ausente ou inválido (Empresas).`);
  const cLocEmi = so(e.codigo_municipio);
  if (!/^\d{7}$/.test(cLocEmi)) problemas.push(`Empresa ${e.nome}: falta o código IBGE do município da sede (Empresas → Nota fiscal nacional; Curitiba = 4106902).`);
  const opSimpNac = ['1', '2', '3'].includes(String(e.regime_simples)) ? String(e.regime_simples) : '1';
  if (opSimpNac !== '1') problemas.push(`Empresa ${e.nome} marcada como optante do Simples: a nota do Simples Nacional entra no governo em 24/12/2026 e ainda não sai pelo sistema. Fale com o contador.`);
  const im = String(e.inscricao_municipal || '').trim();
  const serie = serieDa(e);
  if (!serie) problemas.push(`Empresa ${e.nome}: a série da NFS-e tem de ser um número de 1 a 49999 (Empresas → Nota fiscal nacional; use uma série que nenhum outro sistema da empresa use, em geral 1).`);

  // inquilino (tomador): só o documento e o nome (o endereço tem de ser o da Receita, e o governo o completa)
  const doc = documentoDoTomador(f.tomador_documento || c.inquilino_cpf);
  const nomeToma = String(f.tomador_nome || c.inquilino_nome || '').trim();
  const ehCpf = doc.length === 11;
  if (!(ehCpf ? cpfValido(doc) : (cnpjValido(doc) || cnpjAlfanumericoValido(doc)))) problemas.push(`Inquilino ${nomeToma}: CPF ou CNPJ ausente ou inválido no cadastro.`);
  if (!nomeToma) problemas.push('Inquilino sem nome no cadastro.');

  // imóvel
  const cMunImovel = so(i.codigo_municipio);
  if (!/^\d{7}$/.test(cMunImovel)) problemas.push(`Imóvel ${i.nome}: falta o código IBGE do município (abra o imóvel e digite o CEP de novo, ou use "Completar os códigos pelo CEP" na prévia).`);
  const cib = String(i.cib || '').trim().toUpperCase();
  if (cib && !/^[0-9A-Z]{8}$/.test(cib)) problemas.push(`Imóvel ${i.nome}: o CIB tem de ter 8 letras ou números.`);
  const cep = so(i.cep);
  const { rua, numero: nro, resto } = ruaENumero(i.endereco);
  if (!cib) {
    if (cep.length !== 8) problemas.push(`Imóvel ${i.nome}: falta o CEP (ou o CIB).`);
    if (!rua) problemas.push(`Imóvel ${i.nome}: falta o endereço (ou o CIB).`);
  }
  const residencial = c.finalidade !== 'Não residencial';

  // valores: a NF de cada empresa é a parte dela no aluguel
  const todas = nfsDoPagamento(d, f);
  const vTotOper = todas.reduce((t, x) => t + x.valor, 0);
  const pCopropriedade = Math.round(Number(f.percentual || 100) * 100) / 100;
  const vServ = f.valor;
  if (!(vServ > 0)) problemas.push('Valor da NF zerado.');
  if (Math.abs(Math.round(vTotOper * pCopropriedade / 100) - vServ) > 1) problemas.push(`A parte de ${e.nome} (${f.percentual}%) não fecha com o valor da NF (${C.reais(vServ)} de ${C.reais(vTotOper)}): o governo aceita o percentual com até 2 casas. Acerte o percentual das empresas no imóvel.`);
  const redutor = residencial && opSimpNac === '1' ? Math.min(regra('nfse_redutor_social') || 0, vTotOper) : 0;
  const classificacao = redutor > 0 ? classificacaoDoRedutor() : CLASSIFICACAO.reducao;

  const n = numero || proximoNumeroDps(d, e.id, ambiente, serie);
  const base = R.baseDaFatura(d, 'cobranca', cb);
  const referente = R.ehParcelaAcordo(cb) ? `parcela do acordo${cb.acordo_referente ? ` (${cb.acordo_referente})` : ''}` : `referente a ${C.compBr(cb.competencia)}`;
  const enderecoImovel = [R.enderecoCompleto(i), i.bairro, i.cidade && `${i.cidade}${i.uf ? `/${i.uf}` : ''}`].filter(Boolean).join(', ');
  const dados = {
    ambiente, tpAmb: ambiente === 'producao' ? '1' : '2', serie, numero: n, id: idDaDps(cLocEmi, cnpj, serie, n),
    dhEmi: dataHoraBrasilia(agora), dCompet: f.emissao, cLocEmi, cnpj, im, opSimpNac, empresa: e.nome,
    toma: { cpf: ehCpf ? doc : '', cnpj: ehCpf ? '' : doc, nome: nomeToma },
    cLocPrestacao: cMunImovel, nbs: residencial ? NBS.residencial : NBS.nao_residencial, residencial,
    descricao: `Aluguel ${residencial ? 'residencial' : 'não residencial'} do imóvel ${enderecoImovel}, ${referente}, vencimento ${C.dataBr(cb.vencimento)}${pCopropriedade < 100 ? ` (parte de ${pctXml(pCopropriedade).replace('.', ',')}%)` : ''}`,
    observacoes: f.observacoes || base.observacoes || '', contrato: `CONTRATO-${c.id}`,
    vServ, vTotOper, pCopropriedade, dVencOrig: cb.vencimento,
    imovel: { cMun: cMunImovel, inscricao: String(i.inscricao_iptu || '').trim(), cib, cep, rua, numero: nro, complemento: [i.complemento, resto].filter(Boolean).join(', '), bairro: String(i.bairro || '').trim(), nome: i.nome },
    redutor, classificacao, estimativa: estimativa(vServ, redutor, pCopropriedade),
    nf: R.numeroFatura(f.numero), inquilino: nomeToma,
  };
  return { dados, problemas };
}

/** O XML da DPS (sem assinatura, sem espaços entre as tags), na ordem do XSD da NT 009 v1.01. */
export function xmlDaDps(x) {
  const t = (tag, valor) => (valor === '' || valor == null ? '' : `<${tag}>${valor}</${tag}>`);
  const toma = `<toma>${x.toma.cpf ? t('CPF', x.toma.cpf) : t('CNPJ', x.toma.cnpj)}${t('xNome', textoXml(x.toma.nome, 150))}</toma>`;
  const im = x.imovel;
  const unidade = `<gUnidImob>${t('inscImobFisc', textoXml(im.inscricao, 30))}${im.cib ? t('cCIB', im.cib)
    : `<end>${t('CEP', im.cep)}${t('xLgr', textoXml(im.rua, 255))}${t('nro', textoXml(im.numero, 60))}${t('xCpl', textoXml(im.complemento, 156))}${t('xBairro', textoXml(im.bairro, 60))}</end>`}${x.redutor > 0
    ? `<gAjusteBCLocImoveis><tpAjusteBCLocImoveis>04</tpAjusteBCLocImoveis><vAjusteBCLocImoveis>${valorXml(x.redutor)}</vAjusteBCLocImoveis></gAjusteBCLocImoveis>` : ''}</gUnidImob>`;
  return `<DPS xmlns="${NAMESPACE}" versao="${VERSAO_DPS}"><infDPS Id="${x.id}">`
    + `${t('tpAmb', x.tpAmb)}${t('dhEmi', x.dhEmi)}${t('verAplic', VERSAO_APLICATIVO)}${t('serie', x.serie)}${t('nDPS', String(x.numero))}${t('dCompet', x.dCompet)}`
    + `<tpEmit>1</tpEmit><finNFSe>0</finNFSe>${t('cLocEmi', x.cLocEmi)}`
    + `<prest><CNPJ>${x.cnpj}</CNPJ>${t('IM', textoXml(x.im, 15))}<regTrib><opSimpNac>${x.opSimpNac}</opSimpNac><regEspTrib>0</regEspTrib></regTrib></prest>`
    + `${toma}<indDest>0</indDest>`
    + `<serv><locPrest><cLocPrestacao>${x.cLocPrestacao}</cLocPrestacao></locPrest><cServ><cTribNac>${COD_LOCACAO}</cTribNac><cNBS>${x.nbs}</cNBS>${t('cIntContrib', textoXml(x.contrato, 20))}${t('xDescServ', textoXml(x.descricao, 2000))}</cServ>`
    + `${x.observacoes ? `<infoCompl>${t('xInfComp', textoXml(x.observacoes, 2000))}</infoCompl>` : ''}</serv>`
    + `<valores><vServPrest><vServ>${valorXml(x.vServ)}</vServ></vServPrest><trib><tribMun><tribISSQN>4</tribISSQN><tpRetISSQN>1</tpRetISSQN></tribMun><totTrib><indTotTrib>0</indTotTrib></totTrib></trib></valores>`
    + `<IBSCBS><cIndOp>020101</cIndOp><imovel><cMun>${im.cMun}</cMun><gLocacao><pCopropriedade>${pctXml(x.pCopropriedade)}</pCopropriedade><vTotOper>${valorXml(x.vTotOper)}</vTotOper>${t('dVencOrig', x.dVencOrig)}</gLocacao>${unidade}</imovel>`
    + `<valores><trib><CST>${x.classificacao.cst}</CST><cClassTrib>${x.classificacao.classe}</cClassTrib></trib></valores></IBSCBS>`
    + '</infDPS></DPS>';
}

/** O pedido de cancelamento (evento e101101), sem assinatura. ``motivo``: '1', '2' ou '9'; ``texto``: 15 a 255 letras. */
export function xmlDoCancelamento({ ambiente, cnpj, chave, motivo, texto, agora = new Date() }) {
  if (!/^[0-9A-Z]{50}$/.test(String(chave || ''))) throw new C.ErroUsuario('Chave de acesso da NFS-e inválida.');
  if (!['1', '2', '9'].includes(String(motivo))) throw new C.ErroUsuario('Escolha o motivo do cancelamento.');
  const justificativa = textoXml(texto, 255);
  if (String(texto || '').trim().length < 15) throw new C.ErroUsuario('Escreva o motivo do cancelamento com pelo menos 15 letras (ex.: "Valor do aluguel informado errado").');
  return `<pedRegEvento xmlns="${NAMESPACE}" versao="${VERSAO_DPS}"><infPedReg Id="PRE${chave}101101"><tpAmb>${ambiente === 'producao' ? '1' : '2'}</tpAmb>`
    + `<verAplic>${VERSAO_APLICATIVO}</verAplic><dhEvento>${dataHoraBrasilia(agora)}</dhEvento><CNPJAutor>${so(cnpj)}</CNPJAutor><chNFSe>${chave}</chNFSe>`
    + `<e101101><xDesc>Cancelamento de NFS-e</xDesc><cMotivo>${motivo}</cMotivo><xMotivo>${justificativa}</xMotivo></e101101></infPedReg></pedRegEvento>`;
}

/** Valor de uma tag do XML devolvido pelo governo (a primeira; dentro de ``dentro``, se informado). */
function tag(xml, nome, dentro = null) {
  const pedaco = dentro ? (new RegExp(`<${dentro}[\\s>][\\s\\S]*?</${dentro}>`).exec(xml) || [''])[0] : xml;
  const m = new RegExp(`<${nome}(?:\\s[^>]*)?>([^<]*)</${nome}>`).exec(pedaco);
  return m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&') : '';
}
const centavos = (t) => (t === '' ? null : Math.round(Number(t) * 100));

/** O que a nota autorizada diz (para a tela e o PDF): número, chave, datas, valores e os impostos calculados pelo governo. */
export function lerNotaAutorizada(xml) {
  const chave = (/<infNFSe[^>]*\sId="NFS([0-9A-Z]{50})"/.exec(xml) || [])[1] || '';
  return {
    chave, numero: tag(xml, 'nNFSe'), processada_em: tag(xml, 'dhProc'), municipio: tag(xml, 'xLocEmi'), local: tag(xml, 'xLocPrestacao'),
    prestador: { nome: tag(xml, 'xNome', 'emit'), cnpj: tag(xml, 'CNPJ', 'emit') },
    tomador: { nome: tag(xml, 'xNome', 'toma'), documento: tag(xml, 'CPF', 'toma') || tag(xml, 'CNPJ', 'toma') },
    descricao: tag(xml, 'xDescServ'), competencia: tag(xml, 'dCompet'), serie: tag(xml, 'serie'), numero_dps: tag(xml, 'nDPS'),
    valor: centavos(tag(xml, 'vServ')), base: centavos(tag(xml, 'vBC', 'IBSCBS')), cbs: centavos(tag(xml, 'vCBS')),
    ibs_uf: centavos(tag(xml, 'vIBSUF')), ibs_mun: centavos(tag(xml, 'vIBSMun')), ibs: centavos(tag(xml, 'vIBSTot')), total: centavos(tag(xml, 'vTotNF')),
    codigo_verificacao: tag(xml, 'cVerif'),
  };
}

/** Situação da NFS-e de uma NF num ambiente, em português, para a tela. */
export function situacaoDaNfse(f, ambiente = ambienteEmUso()) {
  const n = f[campoNfse(ambiente)];
  if (!n) return { codigo: 'sem', texto: 'sem NFS-e', cor: 'neutra' };
  // sem resposta certa do governo: o programa do PC confere e manda a mesma DPS de novo (nunca outra nota)
  if (n.tentativa_erro && n.situacao === 'na_fila') return { codigo: 'na_fila', texto: 'NFS-e a confirmar no governo', cor: 'aviso' };
  if (n.tentativa_erro && n.situacao === 'cancelando') return { codigo: 'cancelando', texto: 'cancelamento da NFS-e a confirmar no governo', cor: 'aviso' };
  return ({
    preparada: { codigo: 'preparada', texto: 'NFS-e indo para a fila', cor: 'aviso' },
    na_fila: { codigo: 'na_fila', texto: 'NFS-e na fila do programa do PC', cor: 'aviso' },
    autorizada: { codigo: 'autorizada', texto: `NFS-e nº ${n.numero || '?'} autorizada`, cor: 'ok' },
    rejeitada: { codigo: 'rejeitada', texto: 'NFS-e recusada pelo governo', cor: 'perigo' },
    erro: { codigo: 'erro', texto: 'NFS-e não foi mandada', cor: 'perigo' },
    cancelando: { codigo: 'cancelando', texto: 'cancelamento da NFS-e na fila', cor: 'aviso' },
    cancelada: { codigo: 'cancelada', texto: `NFS-e nº ${n.numero || '?'} cancelada`, cor: 'neutra' },
  })[n.situacao] || { codigo: n.situacao, texto: n.situacao, cor: 'neutra' };
}

/** Pode pedir (de novo) a NFS-e desta NF neste ambiente? (sem NFS-e, recusada, com erro ou cancelada) */
export const podeEmitir = (f, ambiente = ambienteEmUso()) => f.situacao === 'Emitida' && (!f[campoNfse(ambiente)] || ['rejeitada', 'erro', 'cancelada'].includes(f[campoNfse(ambiente)].situacao));
