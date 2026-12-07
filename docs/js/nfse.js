// NFS-e nacional da locação (decisão do dono de 06/12/2026: o sistema emite ligado direto ao governo; obrigatória desde
// 01/01/2027, código 99.03.01). Aqui, sem tela: monta a DPS (o XML que o governo transforma em nota, leiaute da NT 009 v1.02)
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
/**
 * Versão do leiaute que vai no atributo `versao` da DPS e do cancelamento (NT 009 v1.02 de 23/10/2026 e AnexoVI v1.04.02 ainda
 * usam "1.01"). Quando o governo trocar (nota técnica nova), muda só aqui; enquanto isso, a recusa por versão (E0001/E1260)
 * aparece na tela com o aviso de `versaoRecusada` (pacote 100mil, melhoria 48).
 */
export const VERSAO_DPS = '1.01';
/** Códigos de recusa do governo que querem dizer "versão do leiaute que não vale mais" (E0001: versão inválida; E1260: prazo da versão). */
export const CODIGOS_VERSAO = ['E0001', 'E1260'];
/** A recusa foi pela versão do leiaute? (a nota não sai até trocar `VERSAO_DPS` e o que a nota técnica nova pedir) */
export const versaoRecusada = (erros) => (erros || []).some((e) => CODIGOS_VERSAO.includes(String(e && e.codigo || '').toUpperCase()));
/**
 * Início da NFS-e nacional da locação (obrigatória para os pagamentos desde 01/01/2027; antes, a regra é a de 2026, com
 * PIS/COFINS, e o governo recusa a nota pelo leiaute novo, regra E1530). Na nota de verdade, pagamento anterior não sai; no
 * teste do governo, só avisa (para testar em dezembro com NFs de 2026). Pacote 100mil, melhoria 43.
 */
export const INICIO_NFSE_NACIONAL = '2027-01-01';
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

/** Rua e número de um endereço numa linha só (calculos.js; o imóvel também tem os campos separados `nfse_rua`/`nfse_numero`). */
export const ruaENumero = C.ruaENumero;

/**
 * CIB (Cadastro Imobiliário Brasileiro): 7 caracteres e o dígito verificador, na base 32 de Crockford sem I, L, O e U (Receita
 * Federal, manual de importação da DOI, item 4 "Regra de formação e cálculo do dígito verificador do código CIB"). Ao ler, "I" e
 * "L" valem 1 e "O" vale 0; o hífen da máscara AAAAAAA-D é ignorado. Devolve o código em 8 letras maiúsculas, ou '' se não for
 * um CIB (letra proibida, tamanho errado). Ex.: "a3n8z4f-y" → "A3N8Z4FY".
 */
const BASE32_CIB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function cibNormalizado(v) {
  const t = String(v ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(t) ? t : '';
}
/** O dígito do CIB confere? Só números: módulo 11 com os pesos 8 a 2 (resto 0 ou 1 → 0); com letra: pesos 4,3,9,5,7,1,8, resto da divisão por 31. Ex.: A3N8Z4F-Y. */
export function cibValido(v) {
  const t = cibNormalizado(v);
  if (!t) return false;
  const corpo = t.slice(0, 7);
  if (/^\d{7}$/.test(corpo)) {
    const r = [8, 7, 6, 5, 4, 3, 2].reduce((s, p, i) => s + p * Number(corpo[i]), 0) % 11;
    return t[7] === String(r < 2 ? 0 : 11 - r);
  }
  const r = [4, 3, 9, 5, 7, 1, 8].reduce((s, p, i) => s + p * BASE32_CIB.indexOf(corpo[i]), 0) % 31;
  return t[7] === BASE32_CIB[r];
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

/**
 * Chave do contador do número da DPS (raiz `nfse_numeros`): CNPJ da empresa (14 números), ambiente e série. O governo conta
 * pelo CNPJ: a empresa cadastrada de novo (outro número interno) continua do número em que parou (pacote 100mil, melhoria 51).
 * Sem CNPJ válido, o número interno da empresa (como era antes de 07/12/2026).
 */
const cnpjDaEmpresa = (d, emitenteId) => { const c = so((R.buscar(d, 'emitentes', emitenteId) || {}).cnpj); return c.length === 14 ? c : ''; };
const chaveContador = (d, emitenteId, ambiente, serie) => `${cnpjDaEmpresa(d, emitenteId) || emitenteId}:${ambiente}:${serie}`;
/** As empresas com o mesmo CNPJ (a mesma empresa cadastrada mais de uma vez); sem CNPJ, só ela. */
const mesmaEmpresa = (d, emitenteId) => { const c = cnpjDaEmpresa(d, emitenteId); return c ? d.emitentes.filter((e) => so(e.cnpj) === c).map((e) => e.id) : [emitenteId]; };
/**
 * Próximo número da DPS da empresa no ambiente e na série: o maior entre o contador guardado (`nfse_numeros`, nunca volta,
 * nem quando a NF é apagada; pelo CNPJ e, dos contadores de antes de 07/12/2026, pelo número interno de cada cadastro da mesma
 * empresa) e os números gravados nas NFs de todos os cadastros com o mesmo CNPJ, mais 1. Número já mandado nunca se repete.
 */
export function proximoNumeroDps(d, emitenteId, ambiente, serie) {
  const campo = campoNfse(ambiente);
  const ids = mesmaEmpresa(d, emitenteId);
  const guardados = d.nfse_numeros || {};
  const guardado = Math.max(Number(guardados[chaveContador(d, emitenteId, ambiente, serie)]) || 0, ...ids.map((id) => Number(guardados[`${id}:${ambiente}:${serie}`]) || 0));
  const nasNfs = d.faturas.filter((f) => ids.includes(f.emitente_id) && f[campo] && String(f[campo].serie) === String(serie))
    .reduce((m, f) => Math.max(m, Number(f[campo].numero_dps) || 0), 0);
  return Math.max(guardado, nasNfs) + 1;
}
/** Grava o número usado no contador (dentro de `alterar`). */
export function guardarNumeroDps(d, emitenteId, ambiente, serie, numero) {
  const chave = chaveContador(d, emitenteId, ambiente, serie);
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
  // `avisos`: o que vale conferir, mas não impede a nota (ex.: número do imóvel adivinhado do endereço)
  const avisos = [];
  const e = R.buscar(d, 'emitentes', f.emitente_id);
  if (f.situacao !== 'Emitida') problemas.push('A NF está cancelada.');
  if (String(f.emissao || '') < INICIO_NFSE_NACIONAL) {
    const texto = `Pagamento de ${C.dataBr(f.emissao)}: a NFS-e nacional da locação vale para os pagamentos a partir de ${C.dataBr(INICIO_NFSE_NACIONAL)} (antes, a nota é a de 2026).`;
    if (ambiente === 'producao') problemas.push(`${texto} A nota de verdade não sai.`);
    else avisos.push(`${texto} No teste do governo a nota pode sair, só para conferir; o governo pode recusar pela data.`);
  }
  if (f.origem_tipo !== 'cobranca') {
    problemas.push('A NFS-e de NF avulsa (Airbnb e outras) ainda não sai pelo sistema: o código da nota depende do que foi cobrado. Fale com o contador.');
    return { dados: null, problemas, avisos };
  }
  const cb = R.buscar(d, 'cobrancas', f.origem_id);
  const c = cb && R.buscar(d, 'contratos', cb.contrato_id);
  const i = c && R.buscar(d, 'imoveis', c.imovel_id);
  if (!e || !cb || !c || !i) { problemas.push('A NF não tem mais o boleto, o inquilino ou o imóvel de origem.'); return { dados: null, problemas, avisos }; }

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
  const cibDigitado = String(i.cib || '').trim();
  const cib = cibNormalizado(cibDigitado);
  if (cibDigitado && !cib) problemas.push(`Imóvel ${i.nome}: o CIB tem de ter 8 letras ou números (7 e o dígito, ex.: A3N8Z4F-Y; sem as letras U, nem outros sinais).`);
  else if (cib && !cibValido(cib)) problemas.push(`Imóvel ${i.nome}: o CIB ${cibDigitado} não confere (o último caractere, o dígito, não bate com os 7 primeiros). Confira no carnê do IPTU ou na prefeitura.`);
  const cep = so(i.cep);
  // rua e número: os campos separados do imóvel (Registros → "Rua/Número para a nota nacional"); sem eles, adivinhados do endereço
  const adivinhado = ruaENumero(i.endereco);
  const separados = String(i.nfse_rua || '').trim() && String(i.nfse_numero || '').trim();
  const rua = separados ? String(i.nfse_rua).trim() : adivinhado.rua;
  const nro = separados ? String(i.nfse_numero).trim() : adivinhado.numero;
  // o que vem depois do número no endereço ("fundos") vai no complemento também com os campos separados
  const resto = !separados || (adivinhado.certo && adivinhado.numero === nro) ? adivinhado.resto : '';
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!cib && separados && !semAcento(i.endereco).includes(semAcento(rua))) avisos.push(`Imóvel ${i.nome}: a rua para a nota ("${rua}") não aparece no endereço ("${i.endereco || ''}"). Se o endereço mudou, acerte também a rua e o número para a nota nacional no cadastro do imóvel.`);
  if (!cib) {
    if (cep.length !== 8) problemas.push(`Imóvel ${i.nome}: falta o CEP (ou o CIB).`);
    if (!rua) problemas.push(`Imóvel ${i.nome}: falta o endereço (ou o CIB).`);
    if (rua && !separados && !adivinhado.certo) avisos.push(`Imóvel ${i.nome}: confira a rua e o número que vão na nota ("${rua}", número ${nro}). Se estiverem errados, preencha "Rua para a nota nacional" e "Número para a nota nacional" no cadastro do imóvel.`);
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
  return { dados, problemas, avisos };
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
    // cServ na ordem do esquema (TCCServ: cTribNac, cTribMun, xDescServ, cNBS, cAtvSN, cIntContrib); até 07/12/2026 a descrição
    // ia por último e o governo recusaria a nota pela ordem (achado da conferência do leiaute, tests/nfse-leiaute.test.mjs)
    + `<serv><locPrest><cLocPrestacao>${x.cLocPrestacao}</cLocPrestacao></locPrest><cServ><cTribNac>${COD_LOCACAO}</cTribNac>${t('xDescServ', textoXml(x.descricao, 2000))}<cNBS>${x.nbs}</cNBS>${t('cIntContrib', textoXml(x.contrato, 20))}</cServ>`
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

/**
 * NFs de um mês (pela data do pagamento) que podem pedir a NFS-e no ambiente, separadas em prontas e com problema (o motivo):
 * a lista de "Emitir as NFS-e do mês" (pacote 100mil, melhoria 44). Ex.: 40 aluguéis pagos em 01/2027 → 38 prontas e 2 com
 * "Inquilino …: CPF ou CNPJ ausente".
 */
export function nfsDoMes(d, mes, ambiente = ambienteEmUso()) {
  const lista = d.faturas.filter((f) => String(f.emissao || '').slice(0, 7) === mes && f.origem_tipo === 'cobranca' && podeEmitir(f, ambiente))
    .sort((a, b) => a.numero - b.numero || a.emitente_id - b.emitente_id);
  const prontas = []; const comProblema = [];
  for (const f of lista) {
    const r = dadosDaNfse(d, f, { ambiente });
    if (r.problemas.length) comProblema.push({ f, problemas: r.problemas }); else prontas.push({ f, dados: r.dados });
  }
  return { prontas, comProblema };
}

/**
 * Planilha do fechamento do mês para o contador (pacote 100mil, melhoria 53): CSV com ";" e vírgula nos números (abre no
 * Excel), uma linha por nota, com o imposto que o governo calculou ao lado da estimativa do sistema. Valores em centavos.
 */
export function planilhaDoFechamento(linhas) {
  const v = (c) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','));
  const campo = (t) => `"${String(t ?? '').replace(/"/g, '""')}"`;
  const cab = ['NF', 'NFS-e', 'Chave de acesso', 'Situação', 'Data do pagamento', 'Inquilino', 'Valor', 'Base (governo)', 'CBS (governo)', 'IBS (governo)', 'Base (estimada)', 'CBS (estimada)', 'IBS (estimado)', 'Diferença do imposto (governo - estimado)', 'XML'];
  const corpo = linhas.map((l) => [l.nf, l.numero, l.chave, l.situacao, l.data, l.inquilino, v(l.valor), v(l.base), v(l.cbs), v(l.ibs), v(l.est_base), v(l.est_cbs), v(l.est_ibs),
    l.cbs == null || l.est_cbs == null ? '' : v((l.cbs || 0) + (l.ibs || 0) - (l.est_cbs || 0) - (l.est_ibs || 0)), l.xml].map(campo).join(';'));
  return `﻿${[cab.map(campo).join(';'), ...corpo].join('\r\n')}\r\n`;
}

/** Minutos sem o programa do PC olhar a fila para avisar "PC desligado" (ele olha a cada minuto). */
export const MINUTOS_PC_SUMIDO = 10;
/**
 * Avisos sobre o programa do PC para as empresas das notas (pacote 100mil, melhoria 41). ``pc``: o que a fila da nuvem guarda
 * da última consulta ({ visto_em, cnpjs }); ``empresas``: [{ nome, cnpj }]. Ex.: ["O programa do PC não aparece desde
 * 06/01/2027 18:12 …", "O programa do PC não tem o certificado da JCK …"]. Sem aviso: [].
 */
export function avisosDoPc(pc, empresas, agora = Date.now()) {
  if (!pc || !pc.visto_em) return ['O programa do PC (o que guarda o certificado digital) ainda não olhou a fila de notas: instale e ligue o programa no computador do certificado (Sistema → Empresas → certificado).'];
  const out = [];
  if (agora - Date.parse(pc.visto_em) > MINUTOS_PC_SUMIDO * 60000) out.push(`O programa do PC não aparece desde ${C.dataHoraBr(pc.visto_em)}: ligue o computador do certificado. Enquanto isso, as notas esperam na fila.`);
  const tem = new Set((pc.cnpjs || []).map(so));
  for (const e of empresas) {
    const cnpj = so(e.cnpj);
    if (cnpj && !tem.has(cnpj)) out.push(`O programa do PC não tem o certificado da ${e.nome}: sem ele, a nota dessa empresa fica na fila sem ir ao governo. Instale o certificado em Sistema → Empresas.`);
  }
  return out;
}

/** Pode pedir (de novo) a NFS-e desta NF neste ambiente? (sem NFS-e, recusada, com erro ou cancelada) */
export const podeEmitir = (f, ambiente = ambienteEmUso()) => f.situacao === 'Emitida' && (!f[campoNfse(ambiente)] || ['rejeitada', 'erro', 'cancelada'].includes(f[campoNfse(ambiente)].situacao));
