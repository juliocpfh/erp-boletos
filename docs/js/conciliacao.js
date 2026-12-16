// Banco (C6), fase 2 — regras puras (sem DOM nem disco): extrato das contas, destino das movimentações, conciliação de
// boletos, nome dos comprovantes e pagamentos pelo banco. Recebe ``d`` e grava só via inserir/atualizar/excluir/registrar.
// Os dados chegam no formato EXATO do C6 (saldo-extrato.yaml, bolepix.yaml, agendamento-de-pagamentos.yaml).
import * as K from './c6-comum.js';
import * as C from './calculos.js';
import * as M from './mapa-c6.js';
import { regra } from './config-regras.js';
import {
  buscar, inserir, atualizar, excluir, registrar, registrarPagamento, previstoNoPagamento, totais, marcarIptuPago, parcelasIptu,
  lancarDespesas, lancarGanhoAirbnb, contasPermitidas, participacoesDo, tiposDespesa, contaBancaria, apelidoDaConta, pastaDoComprovante, pastaContador,
  CONFIG_BANCO_FASE2, mesDoDinheiro, contaDeOrigem, extratoImportadoAte, contasDoExtrato, contaSoArquivo, conferirValorRecebido, ehComplementoCaucao, devidoDoPago, pagoAMaisDo, devolucaoPendente,
  cobertoPelaReserva,
} from './regras.js';

export { pastaDoComprovante as escopoDoComprovante, pastaContador as escopoContador, apelidoDaConta, mesDoDinheiro, contaDeOrigem };

export const CLASSIFICACOES = {
  conta_imovel: 'Conta do imóvel (água, luz, gás, condomínio, internet, outra)',
  boleto: 'Aluguel recebido (boleto)',
  airbnb: 'Airbnb recebido (dividir entre os imóveis vagos)',
  reforma: 'Reforma / investimento no imóvel',
  iptu: 'IPTU pago na prefeitura',
  imposto: 'Imposto da empresa (PIS/COFINS, IRPJ, CSLL)',
  tarifa: 'Tarifa do banco',
  transferencia: 'Transferência entre as nossas contas',
  devolucao: 'Devolução de Pix ou estorno (dinheiro que voltou ou que devolvemos)',
  devolucao_inquilino: 'Devolução ao inquilino (pagou a mais um boleto: o valor pago dele volta ao devido; a NF não muda)',
  outro: 'Outro (só comprovante, sem imóvel)',
  ignorar: 'Não é nosso / ignorar',
};

/** Destinos que só servem para saída (dinheiro que saiu) ou só para entrada; os outros servem para as duas (mesmas recusas de vincularMovimentacao). */
const SO_SAIDA = ['conta_imovel', 'reforma', 'iptu', 'imposto', 'devolucao_inquilino'];
const SO_ENTRADA = ['airbnb'];
/** O destino pode ser dado a uma movimentação deste tipo? Ex.: ('iptu', 'entrada') → false; ('airbnb', 'saida') → false. */
export const destinoServe = (classificacao, tipo) => (tipo === 'entrada' ? !SO_SAIDA.includes(classificacao) : !SO_ENTRADA.includes(classificacao));

export const SITUACOES_PAGAMENTO = {
  rascunho: 'Rascunho',
  aguardando_aprovacao: 'Aprovado no sistema, envio ao banco pendente',
  agendado: 'Enviado ao banco (aguardando aprovação no app do C6)',
  pago: 'Pago',
  erro: 'Erro no banco',
  cancelado: 'Cancelado',
};

/** Situação do item no C6 (agendamento-de-pagamentos.yaml) → situação do pagamento no sistema. */
export const SITUACAO_C6 = {
  READ_DATA: 'agendado', SCHEDULED: 'agendado', PROCESSING: 'agendado', PROCESSED: 'pago',
  DECODE_ERROR: 'erro', ERROR: 'erro', SCHEDULING_CANCELLED: 'cancelado',
};

/**
 * Motivo do erro de um item do C6, em português: o banco responde em inglês (ex.: "It was not possible to decode: 1234…"), então
 * o DECODE_ERROR vira "O banco não conseguiu ler este código ou esta chave" com o texto do banco entre parênteses. Sem erro → null.
 */
export function erroDoItemC6(it) {
  if (!it) return null;
  const msg = it.error_message ? String(it.error_message) : '';
  if (it.status === 'DECODE_ERROR') return `O banco não conseguiu ler este código ou esta chave${msg ? ` (${msg})` : ''}`;
  return msg || null;
}

/** O que cada situação pode virar (nada sai de pago nem de cancelado). */
const TRANSICOES = {
  rascunho: ['aguardando_aprovacao', 'agendado', 'pago', 'erro', 'cancelado'],
  aguardando_aprovacao: ['rascunho', 'agendado', 'pago', 'erro', 'cancelado'],
  agendado: ['pago', 'erro', 'cancelado'],
  erro: ['rascunho', 'agendado', 'pago', 'cancelado'],
  pago: [],
  cancelado: [],
};

const cfg = (d) => d.config_banco || {};
const hoje = () => C.hojeIso();
/**
 * Data do movimento: a do banco (a do extrato), sem mudar de dia pelo horário (decisão do dono, 25/11/2026: o lançado depois do
 * horário bancário segue a data que o banco informou; a tolerância em dias úteis continua a de antes). Com hora e fuso, a data
 * de Brasília, nunca a de Londres (`toISOString`): '2026-11-25T01:30:00Z' (24/11 às 22h30 em Brasília) → '2026-11-24'. Só a
 * data, ou hora sem fuso (é o horário do banco): o dia escrito. Ex.: '2026-11-24T22:30:00' → '2026-11-24'.
 */
export const dataDoBanco = (x) => {
  const s = String(x || '').trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(s) ? C.dataDeBrasilia(s) : s.slice(0, 10);
};
const dataDe = dataDoBanco;

// --------------------------------------------------------------------------
// Dinheiro e datas no formato do C6
// --------------------------------------------------------------------------
/** "1500.00" (texto do C6, ponto decimal) → 150000 centavos, sem sinal (o tipo entrada/saída vem de outro campo). Lança se não for valor. */
export const centavosDoC6 = (texto) => Math.abs(K.centavosDoTexto(texto));
/** 150000 centavos → 1500 (número em reais, duas casas, como o C6 pede em ``amount``). */
export const reaisParaC6 = (centavos) => Number((Number(centavos || 0) / 100).toFixed(2));

// --------------------------------------------------------------------------
// Contas e empresas
// --------------------------------------------------------------------------
export const contasConfiguradas = (d) => cfg(d).contas || [];
export const empresaDaConta = (d, contaId) => {
  const c = contaBancaria(d, contaId);
  return c && c.emitente_id ? buscar(d, 'emitentes', c.emitente_id) || null : null;
};
export const contaDaEmpresa = (d, emitenteId) => contasConfiguradas(d).find((c) => c.emitente_id === Number(emitenteId)) || null;

/** Conta sugerida para pagar as contas do imóvel: a da empresa com maior participação que tem conta; empate ou sem → padrão ou a 1ª. */
export function contaSugeridaDoImovel(d, imovelId) {
  const contas = contasConfiguradas(d);
  const comConta = participacoesDo(d, Number(imovelId)).filter((p) => contaDaEmpresa(d, p.emitente_id)).sort((a, b) => b.percentual - a.percentual);
  const empate = comConta.length > 1 && comConta[0].percentual === comConta[1].percentual;
  if (comConta.length && !empate) return contaDaEmpresa(d, comConta[0].emitente_id).id;
  return cfg(d).conta_padrao_id || (contas[0] ? contas[0].id : null);
}

function exigirConta(d, contaId) {
  const c = contaBancaria(d, contaId);
  if (!c) throw new Error(`Conta bancária "${contaId}" não está configurada em Sistema → Banco → Banco (C6).`);
  return c;
}

// --------------------------------------------------------------------------
// Importação do extrato (entries[] de saldo-extrato.yaml)
// --------------------------------------------------------------------------
/**
 * Converte um lançamento do extrato do C6 (ou já normalizado: arquivo OFX, lerOfx) nos campos de movimentacoes_banco.
 * ``fonte``: 'api' (extrato pela ponte, com o ``reference`` do C6) ou 'ofx' (arquivo do app; ``id_externo`` = FITID).
 */
export function movimentacaoDoC6(contaId, e) {
  if (e.reference === undefined && e.id_externo !== undefined) {
    // formato já normalizado (lerOfx; a ponte antiga também mandava assim): { id_externo, data, valor_centavos, tipo, descricao, contrapartida, categoria, nosso_numero, saldo_apos_centavos, fonte }
    const v = Number(e.valor_centavos ?? e.valor);
    return { conta_id: contaId, id_externo: String(e.id_externo), data: dataDe(e.data), valor: Math.abs(v), tipo: e.tipo || (v < 0 ? 'saida' : 'entrada'),
      descricao: e.descricao || '', titulo: e.titulo || null, contrapartida: e.contrapartida || null, categoria_banco: e.categoria || e.categoria_banco || null,
      nosso_numero: e.nosso_numero || null, saldo_apos: e.saldo_apos_centavos ?? e.saldo_apos ?? null, end_to_end_id: e.end_to_end_id || null, local_reference: e.local_reference || null, criado_em_banco: e.created_at || null,
      fonte: e.fonte || null };
  }
  if (!e.reference) throw new Error('Lançamento do extrato sem "reference" (chave única do C6).');
  return { conta_id: contaId, id_externo: String(e.reference), data: dataDe(e.entry_date || e.created_at), valor: centavosDoC6(e.amount),
    tipo: e.operation_type === 'OUTGOING' ? 'saida' : 'entrada', descricao: e.description || e.title || '', titulo: e.title || null, contrapartida: null,
    categoria_banco: e.transaction_type || null, nosso_numero: null, saldo_apos: null, end_to_end_id: e.end_to_end_id || null,
    local_reference: e.local_reference || null, criado_em_banco: e.created_at || null, fonte: 'api' };
}

/** De onde veio a movimentação: 'api', 'ofx' ou 'ofx+api' (as duas, juntadas). Antiga sem o campo: pelo jeito do id (o reference da API é um UUID). */
const fonteDe = (m) => m.fonte || (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(m.id_externo || '')) ? 'api' : 'ofx');
/** Em maiúsculas e sem acento ("Água" → "AGUA"), para procurar palavras nas descrições do banco. */
const maiusculaSemAcento = (t) => C.semAcento(String(t || '').toUpperCase());
/** Descrição para comparar: sem acento, só letras e números. Iguais, ou uma contém a outra (o OFX pode cortar a do banco). */
const descricaoComparavel = (t) => maiusculaSemAcento(t).replace(/[^A-Z0-9]/g, '');
function mesmaDescricao(a, b) {
  const x = descricaoComparavel(a);
  const y = descricaoComparavel(b);
  return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 6 && (x.includes(y) || y.includes(x))));
}

/**
 * A movimentação já importada que é o mesmo lançamento de ``m`` (que veio com outro identificador): mesma referência local ou
 * mesmo id do Pix (end to end), com o mesmo valor e tipo; ou, entre fontes diferentes (OFX × API), mesma data, valor, tipo e
 * descrição, ainda não juntada a outra. ``usadas``: as já casadas nesta importação (dois Pix iguais no mesmo dia são dois).
 */
function mesmoLancamento(indice, m, usadas) {
  const livre = (x) => !usadas.has(x.id) && x.valor === m.valor && x.tipo === m.tipo;
  // a primeira (na ordem do extrato já importado) com a mesma referência local ou o mesmo id do Pix
  const a = m.local_reference ? (indice.porReferencia.get(m.local_reference) || []).find((it) => livre(it.x)) : null;
  const b = m.end_to_end_id ? (indice.porPix.get(m.end_to_end_id) || []).find((it) => livre(it.x)) : null;
  const porRef = a && b ? (a.pos <= b.pos ? a : b) : a || b;
  if (porRef) return porRef.x;
  const fonte = fonteDe(m);
  const daOutraFonte = (indice.porDia.get(`${m.data}|${m.valor}|${m.tipo}`) || []).filter(({ x }) => livre(x) && fonteDe(x) !== fonte && fonteDe(x) !== 'ofx+api');
  const it = daOutraFonte.find(({ x }) => mesmaDescricao(x.descricao, m.descricao))
    // descrições diferentes ("PIX RECEBIDO" × "Transferencia recebida de ANA TESTE"): com um só candidato da outra fonte no dia, é ele
    || (daOutraFonte.length === 1 ? daOutraFonte[0] : null);
  return it ? it.x : null;
}

/**
 * As movimentações já importadas da conta, separadas uma vez por importação (antes cada lançamento novo percorria o extrato
 * inteiro): por referência local, por id do Pix e por data|valor|tipo, cada lista na ordem do extrato (``pos``).
 */
function indiceDaConta(daConta) {
  const porReferencia = new Map();
  const porPix = new Map();
  const porDia = new Map();
  const guardar = (mapa, k, it) => { const l = mapa.get(k); if (l) l.push(it); else mapa.set(k, [it]); };
  daConta.forEach((x, pos) => {
    const it = { x, pos };
    if (x.local_reference) guardar(porReferencia, x.local_reference, it);
    if (x.end_to_end_id) guardar(porPix, x.end_to_end_id, it);
    guardar(porDia, `${x.data}|${x.valor}|${x.tipo}`, it);
  });
  return { porReferencia, porPix, porDia };
}

/**
 * Junta os identificadores das duas origens na movimentação que já existe: o ``reference`` da API passa a ser o id (é por ele que a
 * ponte acha o lançamento) e o do arquivo (FITID do OFX ou a chave da linha do CSV) fica em ``id_ofx``. Dois arquivos (OFX × CSV): nada muda.
 */
function juntarIdentificadores(d, x, m, usuario) {
  const fx = fonteDe(x);
  const fm = fonteDe(m);
  if (fx === fm || fx === 'ofx+api' || (fx !== 'api' && fm !== 'api')) return;
  const api = fm === 'api' ? m : x;
  const doOfx = fm === 'api' ? x : m;
  atualizar(d, 'movimentacoes_banco', x.id, { id_externo: api.id_externo, id_ofx: doOfx.id_ofx || doOfx.id_externo, fonte: 'ofx+api',
    local_reference: x.local_reference || m.local_reference || null, end_to_end_id: x.end_to_end_id || m.end_to_end_id || null }, usuario,
  'Mesmo lançamento no arquivo do banco e no extrato pela API: identificadores juntados');
}

/**
 * Identificador com que a ponte acha o lançamento no extrato (comprovante): o ``reference`` da API; só do OFX, a referência local
 * (se houver) ou o FITID. Linha que veio só do arquivo CSV, sem referência local: null (a chave "csv:data|valor|…" não existe no
 * banco; a ponte não acharia). Depois que o mesmo mês é buscado pela ponte, a linha ganha o identificador da API (juntarIdentificadores).
 */
export const referenciaNoBanco = (m) => (['ofx', 'csv'].includes(fonteDe(m)) && m.local_reference ? m.local_reference : fonteDe(m) === 'csv' ? null : m.id_externo);

/** Linha só do arquivo CSV que a ponte não tem como achar no banco (ver ``referenciaNoBanco``). */
export const soDoCsv = (m) => !!m && fonteDe(m) === 'csv' && !referenciaNoBanco(m);

const CAMPOS_DESTINO = { classificacao: null, imovel_id: null, despesa_id: null, cobranca_id: null, iptu_id: null, iptu_parcela: null, guia_imposto_id: null,
  pagamento_banco_id: null, par_movimentacao_id: null, reforma_id: null, nome_arquivo: null, comprovante: null, comprovante_contador: null, comprovante_origem: null,
  observacoes: '', classificada_em: null, classificada_por: null, despesa_criada: false, pago_a_mais: false };

/**
 * Importa o extrato de uma conta. ``lancamentos`` = ``entries[]`` do C6. Nunca repete o mesmo ``reference`` na mesma conta.
 * Devolve { novas: [mov], repetidas: n, conta }. Grava ``d.extrato_importado_ate[conta]`` = ``ate`` (ou a maior data importada), na
 * raiz e não em config_banco (o operador também importa, e config_banco só o administrador muda na nuvem). Período que chega até
 * hoje grava ontem: o dia ainda não acabou e o que entrar à tarde precisa ser buscado de novo (ex.: busca em 30/11 às 10h → 29/11).
 */
export function importarExtrato(d, contaId, lancamentos, usuario, { de = null, ate = null, hoje: dia = hoje(), contaDoArquivo = '' } = {}) {
  const conta = exigirConta(d, contaId);
  const daConta = (d.movimentacoes_banco || []).filter((m) => m.conta_id === contaId);
  // arquivo OFX: o número da conta do arquivo (ACCTID) fica em cada lançamento; arquivo de outra conta (ex.: o da ANK na aba da
  // JCK) é recusado. Na primeira importação de uma conta, o número dela fica lembrado assim.
  const numeroOfx = String(contaDoArquivo || '').replace(/\D/g, '');
  if (numeroOfx) {
    const deOutra = (d.movimentacoes_banco || []).find((m) => m.conta_ofx === numeroOfx && m.conta_id !== contaId);
    if (deOutra) throw new C.ErroUsuario(`Este arquivo é da conta nº ${numeroOfx}, que é a conta ${apelidoDaConta(d, deOutra.conta_id)} (já importada antes). Abra a aba da conta ${apelidoDaConta(d, deOutra.conta_id)} e importe lá. Nada foi importado.`);
    const lembrada = daConta.find((m) => m.conta_ofx && m.conta_ofx !== numeroOfx);
    if (lembrada) throw new C.ErroUsuario(`A conta ${apelidoDaConta(d, contaId)} é a de nº ${lembrada.conta_ofx}, e este arquivo é da conta nº ${numeroOfx}. Confira se escolheu o arquivo certo e a aba certa. Nada foi importado.`);
  }
  const existentes = new Set(daConta.flatMap((m) => [m.id_externo, m.id_ofx].filter(Boolean)));
  const usadas = new Set();
  const novas = [];
  let repetidas = 0;
  let maior = null;
  let indice = null; // só é montado se aparecer lançamento com identificador novo
  for (const e of lancamentos || []) {
    const m = movimentacaoDoC6(contaId, e);
    if (!m.data) throw new Error(`Lançamento ${m.id_externo} sem data.`);
    if (existentes.has(m.id_externo)) { repetidas += 1; continue; }
    existentes.add(m.id_externo);
    // o mesmo lançamento com outro identificador (OFX × API): não entra de novo, só junta os identificadores
    indice = indice || indiceDaConta(daConta);
    const igual = mesmoLancamento(indice, m, usadas);
    if (igual) { usadas.add(igual.id); juntarIdentificadores(d, igual, m, usuario); repetidas += 1; continue; }
    if (!maior || m.data > maior) maior = m.data;
    // sem linha de histórico por lançamento (o lançamento É o registro do banco): fica uma linha só da importação, abaixo, e quem importou no registro
    novas.push(inserir(d, 'movimentacoes_banco', { ...m, ...(numeroOfx ? { conta_ofx: numeroOfx } : {}), importada_em: new Date().toISOString(), importada_por: usuario || '', ...CAMPOS_DESTINO }, usuario, '', { historico: false }));
  }
  const ultimo = ate || maior;
  let fim = ultimo && ultimo >= dia ? C.somarDias(dia, -1) : ultimo;
  if (fim && de && de > fim) fim = null; // só o dia de hoje: nenhum dia completo ainda
  if (fim) {
    const anterior = extratoImportadoAte(d, contaId);
    if (!anterior || fim > anterior) d.extrato_importado_ate = { ...(d.extrato_importado_ate || {}), [contaId]: fim };
  }
  registrar(d, usuario, 'Alteração', 'banco', null, `Extrato ${apelidoDaConta(d, contaId)} importado${de ? ` de ${C.dataBr(de)}` : ''}${fim ? ` até ${C.dataBr(fim)}` : ''}: ${novas.length} nova(s), ${repetidas} já estava(m)`,
    { conta_id: contaId, novas: novas.length, repetidas, de, ate: fim, entradas: novas.filter((x) => x.tipo === 'entrada').reduce((s, x) => s + x.valor, 0), saidas: novas.filter((x) => x.tipo !== 'entrada').reduce((s, x) => s + x.valor, 0) });
  return { novas, repetidas, conta };
}

// --------------------------------------------------------------------------
// Arquivo OFX exportado pelo app do C6 (D5): enquanto a ponte não tem as chaves, o extrato entra por aqui
// --------------------------------------------------------------------------
/** Data do OFX ("20260930205632[-3:BRT]") → 'AAAA-MM-DD'. */
/**
 * Data do OFX → 'AAAA-MM-DD' no horário de Brasília: com hora e fuso ("20261011023000[0:GMT]" = 23:30 de 10/10 em Brasília) converte;
 * sem fuso, fica o dia escrito. Antes o mesmo Pix pela API (10/10) entrava de novo por ter virado 11/10.
 */
const dataOfx = (t) => {
  const m = /^(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2})(\d{2})?)?[^[]*(?:\[([+-]?\d+(?:\.\d+)?)(?::[^\]]*)?\])?/.exec(String(t || '').trim());
  if (!m) return '';
  const dia = `${m[1]}-${m[2]}-${m[3]}`;
  if (m[4] === undefined || m[7] === undefined) return dia;
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0)) - Number(m[7]) * 3600000;
  return C.dataDeBrasilia(utc);
};
/** Valor do OFX ("-215.00", "3298.53", ou "1.234,56" em arquivos antigos) → centavos com sinal (o mesmo leitor do C6, em c6-comum; vazio = 0). */
export function centavosDoOfx(t) {
  if (String(t ?? '').trim() === '') return 0;
  try { return K.centavosDoTexto(t); } catch { throw new Error(`Valor inválido no arquivo OFX: "${t}".`); }
}
/** Valor de uma marca SGML/XML (<TAG>valor até a próxima marca ou fim da linha). */
const marca = (bloco, tag) => { const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(bloco); return m ? m[1].trim() : ''; };

/**
 * Lê o texto de um arquivo OFX (versão 1.x SGML, como o do app do C6, ou 2.x XML) e devolve
 * { banco, conta, de, ate, lancamentos } com os lançamentos já no formato normalizado de ``importarExtrato``
 * (id_externo = FITID, data = DTPOSTED, valor_centavos com sinal, tipo, descricao = MEMO). Lança erro se não houver lançamentos.
 * Ex.: <TRNAMT>-215.00 em 30/09/2026 → { data: '2026-09-30', valor_centavos: -21500, tipo: 'saida' }.
 */
export function lerOfx(texto) {
  const s = String(texto || '');
  if (!/<OFX>/i.test(s)) throw new Error('Este arquivo não é um OFX (não achei a marca <OFX>). Exporte o extrato em "OFX" no site ou no aplicativo do banco.');
  const lancamentos = [];
  const vistos = new Set();
  for (const m of s.matchAll(/<STMTTRN>([\s\S]*?)(?=<STMTTRN>|<\/STMTTRN>|<\/BANKTRANLIST>)/gi)) {
    const b = m[1];
    const id = marca(b, 'FITID');
    const data = dataOfx(marca(b, 'DTPOSTED'));
    if (!id || !data) throw new Error('Lançamento do OFX sem FITID ou sem data.');
    if (vistos.has(id)) continue; // o app às vezes repete o lançamento no mesmo arquivo
    vistos.add(id);
    const valor = centavosDoOfx(marca(b, 'TRNAMT'));
    const ref = marca(b, 'REFNUM');
    lancamentos.push({ id_externo: id, data, valor_centavos: valor, tipo: valor < 0 ? 'saida' : 'entrada', descricao: marca(b, 'MEMO') || marca(b, 'NAME') || '',
      categoria: marca(b, 'TRNTYPE') || null, end_to_end_id: /^E\d{8}/.test(ref) ? ref : null, local_reference: ref && !/^E\d{8}/.test(ref) ? ref : null, fonte: 'ofx' });
  }
  if (!lancamentos.length) throw new Error('O arquivo OFX não tem lançamentos (período sem movimentação ou arquivo incompleto).');
  const datas = lancamentos.map((l) => l.data).sort();
  return { banco: marca(s, 'ORG') || '', conta: marca(s, 'ACCTID') || '', de: dataOfx(marca(s, 'DTSTART')) || datas[0], ate: dataOfx(marca(s, 'DTEND')) || datas[datas.length - 1], lancamentos, saldo: saldoDoOfx(s) };
}

/** Texto de um arquivo OFX: UTF-8 e, se vier com caracteres quebrados, Windows-1252 (CHARSET: 1252 do cabeçalho). */
export function textoDoOfx(bytes) {
  const u8 = new TextDecoder('utf-8').decode(bytes);
  return u8.includes('�') ? new TextDecoder('windows-1252').decode(bytes) : u8;
}

// --------------------------------------------------------------------------
// Arquivo CSV exportado do app/Web Banking do C6 (sem exemplo oficial: o leitor reconhece as colunas pelo nome)
// --------------------------------------------------------------------------
/** Nome de coluna para comparar: sem acento, minúsculo, sem "(R$)" e sem pontuação ("Valor (R$)" → "valor"). */
const nomeColuna = (t) => C.semAcento(String(t || '')).toLowerCase().replace(/\(?r\$\)?/g, ' ').replace(/[^a-z0-9/]+/g, ' ').trim();
/** Nomes aceitos de cada coluna (o primeiro que aparecer no cabeçalho vale). */
export const COLUNAS_CSV = {
  data: ['data lancamento', 'data do lancamento', 'data', 'data contabil', 'data movimento', 'data da movimentacao', 'data da transacao', 'data de lancamento'],
  titulo: ['titulo', 'tipo de transacao', 'transacao'],
  descricao: ['descricao', 'historico', 'lancamento', 'detalhes', 'descricao do lancamento', 'complemento'],
  valor: ['valor', 'valor do lancamento', 'montante', 'quantia'],
  entrada: ['entrada', 'entradas', 'credito', 'creditos', 'valor de entrada', 'valor credito'],
  saida: ['saida', 'saidas', 'debito', 'debitos', 'valor de saida', 'valor debito'],
  tipo: ['tipo', 'natureza', 'd/c', 'c/d', 'credito/debito', 'entrada/saida'],
  saldo: ['saldo', 'saldo do dia', 'saldo apos lancamento', 'saldo final', 'saldo atual'],
  id: ['id', 'identificador', 'referencia', 'id da transacao', 'codigo da transacao', 'end to end', 'end to end id', 'id end to end', 'autenticacao'],
};
/** Lista de nomes procurados, para a mensagem de "não reconheci as colunas". */
const nomesProcurados = (k) => COLUNAS_CSV[k].map((n) => `"${n}"`).join(', ');

/** Uma linha do CSV em campos (aspas duplas com o separador ou "" dentro). */
function camposCsv(linha, sep) {
  const out = [];
  let atual = '';
  let aspas = false;
  for (let i = 0; i < linha.length; i += 1) {
    const ch = linha[i];
    if (aspas) {
      if (ch === '"' && linha[i + 1] === '"') { atual += '"'; i += 1; } else if (ch === '"') aspas = false; else atual += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { out.push(atual.trim()); atual = ''; } else atual += ch;
  }
  out.push(atual.trim());
  return out;
}

/** Data do CSV ('31/10/2026', '31/10/26', '2026-10-31', '31-10-2026', com ou sem hora) → 'AAAA-MM-DD' ou ''. */
function dataCsv(t) {
  const s = String(t || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/.exec(s);
  if (!m) return '';
  const ano = m[3].length === 2 ? `20${m[3]}` : m[3];
  const iso = `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return C.dataValida(iso) ? iso : '';
}

/**
 * Valor do CSV em centavos com sinal: "1.234,56", "-1.234,56", "R$ 1.234,56", "1234.56", "(1.234,56)" (negativo), "1.234,56 D" (débito)
 * e "1.234,56 C". Com ponto e vírgula, o último é o separador dos centavos. Vazio → null.
 */
export function centavosDoCsv(t) {
  let s = String(t ?? '').trim().toUpperCase().replace(/R\$|\s/g, '');
  if (!s || s === '-') return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/D$/.test(s)) { neg = true; s = s.slice(0, -1); } else if (/C$/.test(s)) s = s.slice(0, -1);
  if (/^[-−]/.test(s)) { neg = !neg; s = s.slice(1); } else if (/^\+/.test(s)) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s)) throw new Error(`Valor que não entendi no arquivo CSV: "${t}".`);
  const ponto = s.lastIndexOf('.');
  const virgula = s.lastIndexOf(',');
  let numero;
  if (ponto >= 0 && virgula >= 0) numero = ponto > virgula ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (virgula >= 0) numero = s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) numero = s.replace(/\./g, ''); // "1.234" = mil duzentos e trinta e quatro reais
  else numero = s;
  const n = Number(numero);
  if (!Number.isFinite(n)) throw new Error(`Valor que não entendi no arquivo CSV: "${t}".`);
  const c = Math.round(n * 100 + 1e-7);
  return neg ? -c : c;
}

/**
 * Lê o texto de um extrato em CSV (separador ";", "," ou tabulação; pode ter linhas de cabeçalho da conta antes da linha dos títulos) e
 * devolve { de, ate, lancamentos, saldo } no formato normalizado de ``importarExtrato`` (fonte 'csv'). As colunas são achadas pelo nome
 * (COLUNAS_CSV): data, descrição/título, valor (com sinal) ou entrada e saída, tipo (C/D) e saldo. Sem colunas reconhecidas, o erro
 * diz quais nomes foram procurados. Com a coluna de saldo, ``saldo`` = { inicio, fim } para conferir com as movimentações daqui.
 * Ex.: "31/10/2026;PIX RECEBIDO ANA;1.218,50;5.000,00" → { data: '2026-10-31', valor_centavos: 121850, tipo: 'entrada' }.
 */
export function lerCsv(texto) {
  const linhas = String(texto || '').replace(/^﻿/, '').split(/\r?\n/);
  let cab = -1;
  let sep = ';';
  let col = null;
  const achar = (nomes, chave) => { const i = nomes.findIndex((n) => COLUNAS_CSV[chave].includes(n)); return i >= 0 ? i : null; };
  for (let i = 0; i < Math.min(linhas.length, 30) && cab < 0; i += 1) {
    const l = linhas[i];
    if (!l.trim()) continue;
    const s = [';', '\t', ','].map((x) => [x, camposCsv(l, x).length]).sort((a, b) => b[1] - a[1])[0][0];
    const nomes = camposCsv(l, s).map(nomeColuna);
    const c = Object.fromEntries(Object.keys(COLUNAS_CSV).map((k) => [k, achar(nomes, k)]));
    if (c.data !== null && (c.valor !== null || c.entrada !== null || c.saida !== null)) { cab = i; sep = s; col = c; }
  }
  if (cab < 0) {
    throw new C.ErroUsuario(`Não reconheci as colunas deste arquivo CSV. Procurei uma coluna de data (${nomesProcurados('data')}) e uma de valor (${nomesProcurados('valor')}) ou as de entrada (${nomesProcurados('entrada')}) e saída (${nomesProcurados('saida')}). Abra o arquivo, confira a linha dos títulos das colunas e, se for preciso, exporte o extrato em OFX no app do C6.`);
  }
  const lancamentos = [];
  const vezes = new Map();
  const comSaldo = [];
  for (let i = cab + 1; i < linhas.length; i += 1) {
    if (!linhas[i].trim()) continue;
    const f = camposCsv(linhas[i], sep);
    const data = dataCsv(f[col.data]);
    if (!data) continue; // linha de total, rodapé ou saldo anterior sem data
    let valor = col.valor !== null ? centavosDoCsv(f[col.valor]) : null;
    if (valor === null) {
      const ent = col.entrada !== null ? centavosDoCsv(f[col.entrada]) : null;
      const sai = col.saida !== null ? centavosDoCsv(f[col.saida]) : null;
      valor = ent ? Math.abs(ent) : sai ? -Math.abs(sai) : null;
    }
    if (valor === null || valor === 0) continue;
    const tipo = col.tipo !== null ? C.semAcento(String(f[col.tipo] || '')).toUpperCase().trim() : '';
    if (/^(D|DEBITO|SAIDA|S)$/.test(tipo)) valor = -Math.abs(valor); else if (/^(C|CREDITO|ENTRADA|E)$/.test(tipo)) valor = Math.abs(valor);
    const titulo = col.titulo !== null ? f[col.titulo] || '' : '';
    const descricao = (col.descricao !== null ? f[col.descricao] : '') || titulo; // o título fica no campo próprio (a tela mostra os dois)
    const idArquivo = col.id !== null ? String(f[col.id] || '').trim() : '';
    // sem identificador no arquivo: data, valor, descrição e a ordem entre os iguais (o mesmo arquivo importado de novo dá os mesmos)
    const chave = `${data}|${valor}|${descricaoComparavel(descricao)}`;
    const n = (vezes.get(chave) || 0) + 1;
    vezes.set(chave, n);
    const l = { id_externo: idArquivo ? `csv:${idArquivo}` : `csv:${chave}|${n}`, data, valor_centavos: valor, tipo: valor < 0 ? 'saida' : 'entrada', descricao, titulo: titulo || null,
      end_to_end_id: /^E\d{8}/.test(idArquivo) ? idArquivo : null, local_reference: idArquivo && !/^E\d{8}/.test(idArquivo) ? idArquivo : null, fonte: 'csv' };
    lancamentos.push(l);
    if (col.saldo !== null) { const s = centavosDoCsv(f[col.saldo]); if (s !== null) comSaldo.push({ l, saldo: s }); }
  }
  if (!lancamentos.length) throw new C.ErroUsuario('O arquivo CSV não tem lançamentos com data e valor (período sem movimentação ou arquivo incompleto).');
  const datas = lancamentos.map((l) => l.data).sort();
  return { de: datas[0], ate: datas[datas.length - 1], lancamentos, saldo: saldoDoArquivo(comSaldo) };
}

/**
 * Saldo do começo e do fim do período a partir da coluna de saldo (o saldo depois de cada lançamento). O arquivo pode vir do mais antigo
 * para o mais novo ou ao contrário: vale a ordem em que cada saldo é o anterior mais o valor. Sem ordem que bata, null (não confere).
 */
function saldoDoArquivo(lista) {
  if (lista.length < 1) return null;
  const bate = (l) => l.every((x, i) => i === 0 || x.saldo === l[i - 1].saldo + x.l.valor_centavos);
  const ordem = bate(lista) ? lista : bate([...lista].reverse()) ? [...lista].reverse() : null;
  if (!ordem) return null;
  const primeiro = ordem[0];
  const ultimo = ordem[ordem.length - 1];
  return { inicio: { data: primeiro.l.data, valor: primeiro.saldo - primeiro.l.valor_centavos }, fim: { data: ultimo.l.data, valor: ultimo.saldo } };
}

/** Saldo do OFX (``<LEDGERBAL><BALAMT>…<DTASOF>``) em centavos, no fim do dia de DTASOF; null se o arquivo não traz. */
function saldoDoOfx(s) {
  const m = /<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|<AVAILBAL>|<\/STMTRS>)/i.exec(s);
  if (!m || !marca(m[1], 'BALAMT')) return null;
  return { data: dataOfx(marca(m[1], 'DTASOF')) || null, valor: centavosDoOfx(marca(m[1], 'BALAMT')) };
}

// --------------------------------------------------------------------------
// Conferência do saldo: saldo do banco (arquivo ou API) × saldo pelas movimentações importadas
// --------------------------------------------------------------------------
/** Entradas menos saídas da conta com data depois de ``depoisDe`` (exclusive) e até ``ate`` (inclusive). */
export function somaDoPeriodo(d, contaId, depoisDe, ate) {
  return (d.movimentacoes_banco || []).filter((m) => m.conta_id === contaId && m.data > depoisDe && m.data <= ate)
    .reduce((s, m) => s + (m.tipo === 'entrada' ? m.valor : -m.valor), 0);
}

/** Lançamentos que parecem repetidos no período (mesma data, valor e tipo): os que sobram depois do primeiro de cada grupo. */
function repetidosDoPeriodo(d, contaId, depoisDe, ate) {
  const grupos = new Map();
  for (const m of d.movimentacoes_banco || []) {
    if (m.conta_id !== contaId || m.data <= depoisDe || m.data > ate) continue;
    const k = `${m.data}|${m.valor}|${m.tipo}`;
    const l = grupos.get(k);
    if (l) l.push(m); else grupos.set(k, [m]);
  }
  return [...grupos.values()].filter((l) => l.length > 1).flatMap((l) => l.slice(1));
}

/**
 * Confere um saldo do banco com as movimentações daqui, sem gravar. ``saldo``: { data, valor (centavos), fonte: 'api'|'ofx'|'csv',
 * inicio?: { data, valor } (saldo antes do 1º lançamento do arquivo) }. Sem ``inicio``, parte do último saldo conferido da conta
 * (``d.saldos_banco[conta].ancora``). Devolve { situacao: 'ok'|'faltam'|'dobro'|'primeira'|'sem_extrato', esperado, diferenca, desde, repetidos }.
 * Ex.: saldo conferido de R$ 5.000,00 em 31/10; em novembro entraram R$ 1.218,50 e saíram R$ 200,00 → esperado R$ 6.018,50 em 30/11;
 * o banco diz R$ 6.018,50: ok. Diz R$ 7.237,00: faltam lançamentos (R$ 1.218,50 a mais no banco). Diz R$ 4.800,00 com a entrada de
 * R$ 1.218,50 importada duas vezes: importado em dobro.
 */
export function conferirSaldo(d, contaId, saldo) {
  const ancora = saldo.inicio ? { data: C.somarDias(saldo.inicio.data, -1), valor: saldo.inicio.valor } : (((d.saldos_banco || {})[contaId] || {}).ancora || null);
  if (!ancora) return { situacao: 'primeira', esperado: null, diferenca: 0, desde: null, repetidos: [] };
  const depois = ancora.data <= saldo.data;
  const [de, ate] = depois ? [ancora.data, saldo.data] : [saldo.data, ancora.data];
  const soma = somaDoPeriodo(d, contaId, de, ate);
  const esperado = depois ? ancora.valor + soma : ancora.valor - soma;
  const diferenca = saldo.valor - esperado;
  if (diferenca === 0) return { situacao: 'ok', esperado, diferenca, desde: ancora.data, repetidos: [] };
  // o que está a mais aqui explica a diferença? (o mesmo lançamento importado duas vezes)
  const repetidos = repetidosDoPeriodo(d, contaId, de, ate);
  const aMais = repetidos.reduce((s, m) => s + (m.tipo === 'entrada' ? m.valor : -m.valor), 0) * (depois ? 1 : -1);
  if (repetidos.length && aMais === -diferenca) return { situacao: 'dobro', esperado, diferenca, desde: ancora.data, repetidos: repetidos.map((m) => m.id) };
  return { situacao: 'faltam', esperado, diferenca, desde: ancora.data, repetidos: [] };
}

/**
 * Grava a conferência do saldo da conta em ``d.saldos_banco[conta]`` (na raiz, como o "importado até": o operador também confere):
 * { ancora: o último saldo que bateu (o ponto de partida da próxima), ultima: a última conferência }. Saldo da API é o de agora: vira
 * o saldo do fim de ontem tirando o que já entrou hoje, e só confere com o extrato buscado até hoje. Devolve o resultado de ``conferirSaldo``.
 */
export function registrarSaldo(d, contaId, saldo, usuario, { hoje: dia = hoje(), convertido = false, valorBanco = null } = {}) {
  exigirConta(d, contaId);
  let s = { ...saldo };
  if (s.fonte === 'api' && !convertido) {
    const ate = extratoImportadoAte(d, contaId);
    if (!ate || ate < C.somarDias(dia, -1)) {
      const r = { situacao: 'sem_extrato', esperado: null, diferenca: 0, desde: ate, repetidos: [] };
      d.saldos_banco = { ...(d.saldos_banco || {}), [contaId]: { ...((d.saldos_banco || {})[contaId] || {}), ultima: { ...r, data: dia, valor: s.valor, fonte: 'api', em: new Date().toISOString(), por: usuario || '' } } };
      return r;
    }
    s = { data: C.somarDias(dia, -1), valor: s.valor - somaDoPeriodo(d, contaId, C.somarDias(dia, -1), dia), fonte: 'api' };
  }
  const r = conferirSaldo(d, contaId, s);
  const antes = (d.saldos_banco || {})[contaId] || {};
  const fim = { data: s.data, valor: s.valor, fonte: s.fonte };
  const ancora = r.situacao === 'ok' || r.situacao === 'primeira' ? (!antes.ancora || s.data >= antes.ancora.data ? fim : antes.ancora) : (antes.ancora || null);
  d.saldos_banco = { ...(d.saldos_banco || {}), [contaId]: { ancora, ultima: { ...r, ...fim, valor_banco: valorBanco ?? saldo.valor, em: new Date().toISOString(), por: usuario || '' } } };
  const TXT = { ok: 'bate com as movimentações', primeira: 'guardado como ponto de partida da conferência', faltam: `não bate: diferença de ${C.reais(r.diferenca)} (faltam lançamentos)`, dobro: `não bate: ${r.repetidos.length} lançamento(s) importado(s) em dobro` };
  registrar(d, usuario, 'Alteração', 'banco', null, `Saldo da conta ${apelidoDaConta(d, contaId)} em ${C.dataBr(s.data)} (${C.reais(s.valor)}, ${s.fonte === 'api' ? 'pelo banco' : `arquivo ${s.fonte.toUpperCase()}`}): ${TXT[r.situacao]}`, { conta_id: contaId, ...r });
  return r;
}

/** Usa o saldo do banco da última conferência como novo ponto de partida (o administrador explicou a diferença). */
export function aceitarSaldoDoBanco(d, contaId, usuario) {
  const atual = (d.saldos_banco || {})[contaId];
  if (!atual || !atual.ultima || atual.ultima.valor === undefined || atual.ultima.situacao === 'sem_extrato') throw new C.ErroUsuario('Não há saldo conferido para usar como ponto de partida. Consulte o saldo ou importe um arquivo antes.');
  const u = atual.ultima;
  d.saldos_banco = { ...d.saldos_banco, [contaId]: { ancora: { data: u.data, valor: u.valor, fonte: u.fonte }, ultima: { ...u, situacao: 'aceito' } } };
  registrar(d, usuario, 'Alteração', 'banco', null, `Saldo da conta ${apelidoDaConta(d, contaId)} em ${C.dataBr(u.data)} (${C.reais(u.valor)}) aceito como novo ponto de partida da conferência`, { conta_id: contaId });
}

/**
 * Apaga a cópia de um lançamento importado em dobro (aparece na conferência do saldo): só sem destino e sem comprovante, e só se houver
 * outro lançamento igual (mesma conta, data, valor e tipo). Depois confere o saldo de novo com o último saldo do banco.
 */
export function apagarCopiaRepetida(d, movId, usuario) {
  const m = buscar(d, 'movimentacoes_banco', movId);
  if (!m) throw new Error('Movimentação não encontrada.');
  if (m.classificacao || m.comprovante || m.comprovante_contador) throw new C.ErroUsuario('Esta cópia já tem destino ou comprovante: desfaça o destino antes (ou apague a outra cópia).');
  const outra = (d.movimentacoes_banco || []).find((x) => x.id !== m.id && x.conta_id === m.conta_id && x.data === m.data && x.valor === m.valor && x.tipo === m.tipo);
  if (!outra) throw new C.ErroUsuario('Não há outro lançamento igual a este: não é uma cópia. Nada foi apagado.');
  excluir(d, 'movimentacoes_banco', m.id, usuario, `Cópia repetida do lançamento de ${C.dataBr(m.data)} (${C.reais(m.valor)}) apagada (importado em dobro)`);
  const u = ((d.saldos_banco || {})[m.conta_id] || {}).ultima;
  if (u && u.situacao === 'dobro') registrarSaldo(d, m.conta_id, { data: u.data, valor: u.valor, fonte: u.fonte }, usuario, { convertido: true, valorBanco: u.valor_banco ?? u.valor });
}

// --------------------------------------------------------------------------
// Avisos do banco (webhook guardado pela ponte) e saúde do banco
// --------------------------------------------------------------------------
/**
 * Boletos nossos que o banco avisou (``notificacoes`` da ponte) recebidos depois de ``depoisDe`` (data e hora ISO) e que aqui ainda não
 * estão pagos nem cancelados: os que vale reconsultar. O aviso não tem assinatura: só diz QUAIS consultar; nada é registrado por ele.
 */
export function boletosAvisados(d, notificacoes, depoisDe = '') {
  const refs = new Set((notificacoes || []).filter((n) => n && n.external_reference_id && (!depoisDe || String(n.recebida_em || '') > depoisDe)).map((n) => String(n.external_reference_id)));
  return d.cobrancas.filter((cb) => cb.banco && refs.has(String(cb.banco.id_externo)) && !cb.data_pagamento && cb.banco.situacao !== 'cancelado');
}

/** Boletos que o banco diz pagos (ou pagos aguardando o crédito) e que aqui ainda não estão: o que propor para registrar. */
export const pagosNoBancoSemRegistro = (d, contaId = null) => d.cobrancas.filter((cb) => cb.banco && !cb.data_pagamento && (!contaId || cb.banco.conta_id === contaId)
  && (cb.banco.situacao === 'pago' || /WAIT|PEND/.test(String(cb.banco.situacao_banco || '').toUpperCase())));

/** Dias úteis que um boleto pago pode ficar "aguardando crédito" antes de virar alerta no painel de saúde. */
export const DIAS_AGUARDANDO_CREDITO = 2;

/**
 * Painel de saúde do banco (sem a ponte: o que está nos dados): por conta, até quando o extrato foi importado e quando foi a última
 * importação; boletos pagos "aguardando crédito" há mais de 2 dias úteis; emissões com erro ou sem resposta a conferir; a última
 * conferência do saldo. Ex.: pago em 10/11 (terça), aguardando crédito em 13/11 (sexta) → alerta.
 */
export function saudeDoBanco(d, dia = hoje()) {
  // as do C6 e as de outros bancos (extrato por arquivo, sem certificado nem entrada no banco); "extrato parado" pela mesma regra
  // do Fechamento (dias_extrato_recente; ex.: 7 dias, em 20/11 o extrato importado até 12/11 está parado, até 13/11 não)
  const diasExtrato = regra('dias_extrato_recente');
  const limite = C.somarDias(dia, -diasExtrato);
  const contas = contasDoExtrato(d).map((c) => {
    const movs = (d.movimentacoes_banco || []).filter((m) => m.conta_id === c.id && m.importada_em);
    const ultima = movs.reduce((x, m) => (!x || m.importada_em > x ? m.importada_em : x), null);
    const importadoAte = extratoImportadoAte(d, c.id);
    return { id: c.id, apelido: c.apelido || String(c.id).toUpperCase(), arquivo: !!contaSoArquivo(d, c.id), importado_ate: importadoAte, atrasado: !!importadoAte && importadoAte < limite, ultima_importacao: ultima, saldo: ((d.saldos_banco || {})[c.id] || {}).ultima || null };
  });
  const aguardando = d.cobrancas.filter((cb) => {
    if (!cb.banco || cb.data_pagamento || !/WAIT|PEND/.test(String(cb.banco.situacao_banco || '').toUpperCase())) return false;
    const desde = cb.banco.pago_em || String(cb.banco.consultado_em || '').slice(0, 10);
    return !!desde && C.somarDiasUteis(desde, DIAS_AGUARDANDO_CREDITO) < dia;
  });
  const comErro = d.cobrancas.filter((cb) => !cb.data_pagamento && ((cb.banco && cb.banco.situacao === 'erro') || (cb.emissao_pendente && cb.emissao_pendente.incerto)));
  return { contas, diasExtrato, aguardando, comErro, pagosSemRegistro: pagosNoBancoSemRegistro(d).filter((cb) => cb.banco.situacao === 'pago') };
}

// --------------------------------------------------------------------------
// Consulta
// --------------------------------------------------------------------------
/** Precisa de comprovante toda movimentação com destino, menos a ignorada (a transferência entre as nossas contas também: um PDF só, na pasta do contador da conta de origem). */
const semComprovante = (m) => m.classificacao && m.classificacao !== 'ignorar' && !m.comprovante && !m.comprovante_contador;

export function movimentacoesDo(d, { conta_id = null, mes = null, imovel_id = null, filtro = 'todas' } = {}) {
  return (d.movimentacoes_banco || []).filter((m) => (!conta_id || m.conta_id === conta_id) && (!mes || String(m.data).slice(0, 7) === mes)
    && (!imovel_id || m.imovel_id === Number(imovel_id))
    && (filtro === 'todas' || (filtro === 'pendentes' && !m.classificacao) || (filtro === 'entradas' && m.tipo === 'entrada')
      || (filtro === 'saidas' && m.tipo === 'saida') || (filtro === 'sem_comprovante' && semComprovante(m))))
    .sort(C.maisRecentePrimeiro);
}

// --------------------------------------------------------------------------
// Nome do comprovante
// --------------------------------------------------------------------------
/** Texto sem acento, sem caracteres proibidos em nome de arquivo, com espaços simples (a pasta de teste recusa acento). */
export const nomeSemAcento = (texto) => C.semAcento(texto)
  .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');

function tipoDoComprovante(d, mov) {
  if (mov.origem) return mov.tipo_conta || 'Conta';
  switch (mov.classificacao) {
    case 'conta_imovel': { const de = mov.despesa_id ? buscar(d, 'despesas', mov.despesa_id) : null; return (de && de.tipo) || mov.tipo_despesa || 'Conta'; }
    case 'boleto': { const cb = mov.cobranca_id ? buscar(d, 'cobrancas', mov.cobranca_id) : null; const c = cb ? buscar(d, 'contratos', cb.contrato_id) : null; return `Aluguel${c ? ` ${c.inquilino_nome}` : ''}`; }
    case 'iptu': { const p = mov.iptu_id ? buscar(d, 'iptus', mov.iptu_id) : null; return `IPTU${p ? ` ${p.ano}` : ''} ${mov.iptu_parcela ? `${mov.iptu_parcela}a parcela` : 'cota unica'}`; }
    case 'imposto': { const g = mov.guia_imposto_id ? buscar(d, 'guias_impostos', mov.guia_imposto_id) : null; return g ? `Imposto ${g.imposto} ${g.periodo}` : 'Imposto'; }
    case 'devolucao_inquilino': { const cb = mov.cobranca_id ? buscar(d, 'cobrancas', mov.cobranca_id) : null; const c = cb ? buscar(d, 'contratos', cb.contrato_id) : null; return `Devolucao${c ? ` ${c.inquilino_nome}` : ''}`; }
    case 'tarifa': return 'Tarifa';
    case 'transferencia': return 'Transferencia';
    default: return mov.titulo || 'Outro';
  }
}

/**
 * Nome padrão do comprovante pelo modelo de config_banco ("{data} {empresa} {imovel} {tipo} {valor}"): sem acento, sem caracteres
 * proibidos, no máximo 120 caracteres mais a extensão. Ex.: "2026-11-05 ANK Loja 1 Agua 123,45.pdf".
 * Tokens: {data} AAAA-MM-DD · {empresa} apelido da conta · {imovel} nome do imóvel ou "Geral" · {tipo} · {valor} 1.234,56 · {mes} AAAA-MM · {contrapartida}.
 */
export function nomeComprovante(d, mov, { modelo = null, extensao = '.pdf' } = {}) {
  const i = mov.imovel_id ? buscar(d, 'imoveis', mov.imovel_id) : null;
  const data = mov.data || mov.pago_em || mov.data_pagamento || hoje();
  const tokens = { data, empresa: apelidoDaConta(d, contaDeOrigem(d, mov)), imovel: i ? i.nome : 'Geral', tipo: tipoDoComprovante(d, mov),
    valor: C.reais(mov.valor, false), mes: mov.competencia || String(data).slice(0, 7), contrapartida: (mov.contrapartida && mov.contrapartida.nome) || (mov.beneficiario && mov.beneficiario.nome) || '' };
  const m = modelo || cfg(d).modelo_nome_comprovante || CONFIG_BANCO_FASE2.modelo_nome_comprovante;
  const nome = nomeSemAcento(m.replace(/\{(\w+)\}/g, (_, k) => tokens[k] ?? '')).slice(0, 120).trim();
  return `${nome || 'comprovante'}${extensao || ''}`;
}
export const nomePadraoComprovante = (d, mov) => nomeComprovante(d, mov);

// --------------------------------------------------------------------------
// Conciliação de boletos
// --------------------------------------------------------------------------
// (o quitado inteiro pela reserva, 25/11/2026, não espera dinheiro no banco)
const emAberto = (cb) => !cb.data_pagamento && cb.situacao !== 'Carência' && cb.situacao !== 'Em acordo' && !cobertoPelaReserva(cb);
const semDigitos = (t) => maiusculaSemAcento(t).replace(/\d+/g, '').replace(/\s+/g, ' ').trim();

/** Boleto já pago à mão que ainda pode receber a linha do extrato (sem outra linha ligada a ele). */
const ligavel = (cb, movId = null) => !!cb.data_pagamento && (!cb.movimentacao_id || cb.movimentacao_id === movId);
/** Pago (data contábil ou dia em que pagou) entre ``de`` e ``ate``. */
const pagoEntre = (cb, de, ate) => [cb.data_pagamento, cb.data_pagou].some((x) => x && x >= de && x <= ate);

/**
 * A regra de casamento de um recebimento (linha do extrato ou pagamento informado pela listagem do banco) com os boletos, a mesma
 * para a tela Banco e para a tela Boletos: [{ cobranca, certeza, previsto, pagouEmDia, jaPago, peloId, semId }].
 * 1) pelo identificador (referência do Pix do boleto, nosso número, id do pagamento) ou pelo boleto emitido no banco
 *    (external_reference_id): certeza exata, pode ser proposto já marcado (o usuário ainda confirma);
 * 2) SEM identificador igual (decisão do dono, 17/11/2026: Pix feito à mão nunca liga sozinho), só candidatos para o aviso "Pix sem
 *    identificação: vincular manualmente", sempre 'provavel' e ``semId``: o boleto JÁ PAGO com o mesmo valor na mesma data
 *    (jaPago), os em aberto pelo valor e pela data (no prazo, até ``dias`` depois do vencimento, ou com multa e juros), vencendo até
 *    dias da regra `dias_antecipacao_banco` (padrão 45) depois da entrada, e os já pagos com o mesmo valor nos 4 dias antes. Quem escolhe é o usuário.
 * ``movId``: na linha do extrato, o boleto já ligado a outra linha não conta. Ex.: boleto 07/2026 de R$ 1.318,50 pago à mão em 10/08 e
 * a entrada de 10/08 → só o 07/2026 (jaPago), e não o 08/2026 de mesmo valor, que vence em 10/09.
 */
/**
 * O dinheiro veio por Pix (entra na hora: o dia do crédito é o dia em que pagou), e não pelo código de barras do boleto (o banco leva
 * de 1 a 3 dias úteis para creditar: vale o dia em que pagou). Pela categoria do extrato, pelo tipo do pagamento ou pela descrição.
 */
export const ehPix = (x) => !!x && /\bPIX\b|_PIX_|^PIX/.test(maiusculaSemAcento(`${x.categoria_banco || ''} ${x.payment_type || ''} ${x.descricao || ''} ${x.titulo || ''}`).trim());

/**
 * Dias úteis que o banco leva para creditar um boleto pago pelo código de barras (decisão do dono, 16/11/2026: dentro deles não é
 * atraso): a regra `tolerancia_boleto_dias` (padrão 3; decisão de 24/11/2026: o botão "É o pagamento do boleto", a sugestão e o
 * início da régua de cobrança usam o mesmo número). Com o boleto (ou o contrato), vale a regra especial do contrato quando houver.
 */
export const diasCompensacaoBoleto = (x = null) => regra('tolerancia_boleto_dias', x);

/** Dias em que o inquilino pode ter pago um boleto creditado em ``credito`` (código de barras): o próprio dia e até ``dias`` dias úteis antes (a regra). */
export function datasPossiveisDoPagamento(credito, pix = false, dias = diasCompensacaoBoleto()) {
  const out = [credito];
  if (pix) return out;
  let x = credito;
  for (let i = 0; i < dias; i += 1) { x = C.diaUtilAteh(C.somarDias(x, -1)); out.push(x); }
  return out;
}

/**
 * Identificador normalizado para comparar: só letras e números, em maiúsculas; só números, sem os zeros à esquerda (o nosso número
 * "0000123456" e "123456" são o mesmo). Vale só com 6 ou mais caracteres e algum número (palavras como "RECEBIDO" nunca casam).
 */
const idNormal = (t) => { const x = String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^\d+$/.test(x) ? x.replace(/^0+/, '') : x; };
const idUtil = (x) => x.length >= 6 && /\d/.test(x);
/**
 * Identificadores de um boleto emitido no banco, guardados na emissão e nas consultas: a nossa referência, a referência do Pix, o
 * nosso número e os ids dos pagamentos que o banco informou (``external_payment_id``; ``end_to_end_id`` do Pix quando vier).
 */
export function identificadoresDoBoleto(cb) {
  const b = (cb && cb.banco) || {};
  return [...new Set([b.id_externo, b.pix_referencia, b.nosso_numero, ...(b.ids_pagamento || [])].map(idNormal).filter(idUtil))];
}
/** Identificadores de uma linha do extrato: o id do Pix (end to end), a referência local do C6 e os códigos citados na descrição. */
export function identificadoresDaMov(m) {
  const citados = `${(m && m.descricao) || ''} ${(m && m.titulo) || ''}`.match(/[A-Za-z0-9][A-Za-z0-9-]{5,}/g) || [];
  return [...new Set([m && m.end_to_end_id, m && m.local_reference, ...citados].map(idNormal).filter(idUtil))];
}
/**
 * Código citado no texto livre (descrição, título) que pode ser outra coisa: curto (o nosso número do C6 tem de 1 a 10 dígitos e
 * coincide com conta, agência ou CPF citados). A referência do Pix, o id do pagamento (26 a 32 caracteres) e a linha digitável não.
 */
const idFraco = (x) => x.length < 20;
/**
 * Os identificadores fracos da linha (``idFraco``, só do texto livre). Pacote de 06/12/2026 (A2): no Pix não contam como
 * identificador (ex.: "PIX RECEBIDO DE CARLOS AG 0001 CC 20451-8" não é o nosso número 204518 do boleto da Ana: segue pelo valor e
 * pela data, sem certeza, e quem escolhe é o usuário, na janela); fora do Pix (liquidação do boleto, "NN 123456"), só com o valor
 * exato do boleto (``casarBoletos``, ``pagoDeNovo``). Para ligar a linha ao boleto que o usuário já confirmou
 * (``entradaDoRecebimento``, mesmo valor e conta), continuam valendo.
 */
export function idsFracosDaMov(m) {
  const proprios = new Set([m && m.end_to_end_id, m && m.local_reference].map(idNormal));
  return identificadoresDaMov(m).filter((x) => idFraco(x) && !proprios.has(x));
}
/** Boletos emitidos no banco por identificador (os em aberto e os já pagos), na ordem de ``d.cobrancas``; o primeiro vale. */
function boletosPorIdentificador(cobrancas) {
  const mapa = new Map();
  for (const cb of cobrancas) if (cb.banco) for (const id of identificadoresDoBoleto(cb)) if (!mapa.has(id)) mapa.set(id, cb);
  return mapa;
}

/** Último dia em que o crédito ainda conta como pagamento em dia: o limite (vencimento ou próximo dia útil); boleto creditado depois, até mais ``dias`` dias úteis. */
const ultimoCreditoEmDia = (cb, pix, dias) => (pix ? C.limitePagamento(cb.vencimento) : C.somarDiasUteis(C.limitePagamento(cb.vencimento), dias));

/** Dias da tolerância para o boleto ``cb``: o número passado (``dias``) ou, sem ele, a regra do contrato do boleto (regra especial ou a da empresa). */
const diasDo = (cb, dias) => (dias ?? diasCompensacaoBoleto(cb));

function casarBoletos(d, valor, data, dias, { idExterno = null, nossoNumero = null, movId = null, dataCredito = null, indice = null, pix = false, pagouConhecido = false, ids = null, fracos = null } = {}) {
  // com o índice da tela (um por desenho), os boletos em aberto e os pagos por valor já estão separados, na mesma ordem
  const ib = indice && indice.boletos ? indice.boletos() : null;
  const abertos = ib ? ib.abertos : d.cobrancas.filter(emAberto);
  // 0) pelo identificador (referência do Pix, nosso número, id do pagamento) que a linha do extrato traz: antes do valor e da data
  if (ids && ids.length) {
    const porId = ib ? ib.porIdentificador : boletosPorIdentificador(d.cobrancas);
    // código fraco citado no texto (curto, ex.: nosso número): no Pix não vale; fora dele, só com o valor exato do boleto (no prazo ou
    // com os encargos de um dia possível do pagamento). Sem valer, a linha segue pelo valor e pela data, sem certeza (A2)
    const exato = (x) => (x.data_pagamento ? x.valor_pago === valor : emAberto(x) && (valor === (ib ? ib.pontual.get(x) : totais(x).a_pagar_pontual)
      || (pix ? [data] : datasPossiveisDoPagamento(data, false, diasDo(x, dias))).some((p) => valor === previstoNoPagamento(x, p).valor_devido)));
    const cb = ids.map((i) => { const x = porId.get(i); return x && (!fracos || !fracos.includes(i) || (!pix && exato(x))) ? x : null; }).find(Boolean);
    if (cb) {
      if (emAberto(cb)) {
        const pontual = ib ? ib.pontual.get(cb) : totais(cb).a_pagar_pontual;
        const noPrazo = valor === pontual && data <= (pix ? C.limitePagamento(cb.vencimento) : ultimoCreditoEmDia(cb, false, diasDo(cb, dias)));
        // valor menor que o devido (mesmo no dia de pagamento mais favorável): não existe pagamento em parte (decisão de 2026-11-20),
        // nada é proposto e o dinheiro fica sem destino
        const minimo = Math.min(...(pix ? [data] : datasPossiveisDoPagamento(data, false, diasDo(cb, dias))).map((x) => previstoNoPagamento(cb, data, { dataPagou: x }).valor_devido));
        if (!noPrazo && valor < minimo) return [];
        return [{ cobranca: cb, certeza: 'exata', previsto: noPrazo ? pontual : previstoNoPagamento(cb, data).valor_devido, pagouEmDia: noPrazo && data > cb.vencimento, peloId: true }];
      }
      if (cb.data_pagamento && ligavel(cb, movId) && cb.valor_pago === valor) return [{ cobranca: cb, certeza: 'exata', previsto: cb.valor_pago, pagouEmDia: !!cb.pagou_em_dia, jaPago: true, peloId: true }];
      // boleto em acordo, em carência ou já ligado a outra linha: nunca cai na busca por valor (iria para o boleto de outro inquilino)
      return [];
    }
  }
  if (idExterno || nossoNumero) {
    const cb = abertos.find((x) => x.banco && ((idExterno && x.banco.id_externo === idExterno) || (nossoNumero && x.banco.nosso_numero && String(x.banco.nosso_numero) === String(nossoNumero))));
    if (cb) {
      // pagou depois do vencimento com o valor do desconto: em dia só até o limite (vencimento em dia não útil vale até o próximo
      // dia útil). Depois disso o devido tem multa e juros e o valor menor não casa (decisões de 16/11 e 20/11/2026)
      const emDia = data > cb.vencimento && data <= C.limitePagamento(cb.vencimento) && valor === totais(cb).a_pagar_pontual;
      const previsto = previstoNoPagamento(cb, data, { pagouEmDia: emDia }).valor_devido;
      if (valor < previsto) return []; // pagamento a menos: nunca casa (decisão de 2026-11-20)
      return [{ cobranca: cb, certeza: 'exata', previsto, pagouEmDia: emDia }];
    }
  }
  const credito = dataCredito || data;
  const naLinha = movId !== null;
  const jaPago = (cb) => ({ cobranca: cb, certeza: 'exata', previsto: cb.valor_pago, pagouEmDia: !!cb.pagou_em_dia, jaPago: true });
  const pagos = (ib ? ib.pagosPorValor.get(valor) || [] : d.cobrancas.filter((cb) => cb.data_pagamento && cb.valor_pago === valor)).filter((cb) => !naLinha || ligavel(cb, movId));
  const pagosNaData = pagos.filter((cb) => pagoEntre(cb, data < credito ? data : credito, data > credito ? data : credito));
  const lista = [];
  const limite = C.somarDias(data, regra('dias_antecipacao_banco'));
  // com o dia do pagamento conhecido (listagem do banco) ou por Pix, "em dia" é até o limite; boleto só com a data do crédito, até
  // ``dias`` dias úteis depois (compensação). Pix pago depois do vencimento com o valor do desconto não é "em dia" (decisão de 16/11/2026).
  const exato = pix || pagouConhecido;
  for (const cb of abertos) {
    if (cb.vencimento > limite) continue;
    const pontual = ib ? ib.pontual.get(cb) : totais(cb).a_pagar_pontual;
    const diasCb = diasDo(cb, dias); // cada boleto pela regra do seu contrato (regra especial, decisão de 24/11/2026)
    const datas = exato ? [data] : datasPossiveisDoPagamento(data, false, diasCb);
    const noPrazo = valor === pontual && data <= (exato ? C.limitePagamento(cb.vencimento) : ultimoCreditoEmDia(cb, false, diasCb));
    const comEncargos = !noPrazo && data > C.limitePagamento(cb.vencimento) && datas.some((x) => valor === previstoNoPagamento(cb, x).valor_devido);
    if (noPrazo || comEncargos) lista.push({ cobranca: cb, certeza: 'exata', previsto: noPrazo ? pontual : valor, pagouEmDia: noPrazo && data > cb.vencimento });
  }
  // boleto já pago à mão com o mesmo valor na mesma data: é ele, mas se houver boleto em aberto do mesmo valor (outro inquilino),
  // as duas opções ficam incertas (quem escolhe é o usuário)
  // (o boleto em aberto do mesmo contrato, ex.: o do mês seguinte, não conta: o já pago é que é o deste dinheiro)
  if (pagosNaData.length) {
    const contratos = new Set(pagosNaData.map((cb) => cb.contrato_id));
    return semIdentificacao([...pagosNaData.map(jaPago), ...lista.filter((x) => !contratos.has(x.cobranca.contrato_id))]);
  }
  for (const cb of pagos) if (ligavel(cb, movId) && pagoEntre(cb, C.somarDias(credito, -4), credito)) lista.push(jaPago(cb));
  return semIdentificacao(lista);
}
/** Casados só pelo valor e pela data: nunca "exata", nunca marcados nem ligados sozinhos (decisão do dono, 17/11/2026). */
const semIdentificacao = (lista) => { for (const x of lista) { x.certeza = 'provavel'; x.semId = true; } return lista; };

/**
 * Pagamentos de boletos vindos da listagem do Bolepix (``content[]`` com ``external_reference_id`` e ``payments[]``, ou a lista já
 * achatada [{ external_reference_id, amount, payment_date, credit_date, payment_type }]) → sugestões, SEM gravar:
 * [{ cobranca_id, data_credito, data_pagamento, valor, certeza, pagouEmDia, external_reference_id, external_payment_id, jaPago,
 * alternativas (quantos boletos casam com o mesmo pagamento), pagamento (nº do pagamento na listagem), aguardandoCredito }].
 * Casa pela regra única (casarBoletos): primeiro o external_reference_id; sem ele, valor e data. Boleto já pago e ligado ao extrato
 * não aparece. A tela marca sozinha só o que ``prontoParaRegistrar`` aceita.
 */
export function conciliarBoletos(d, contaId, pagamentosC6, { dias = null } = {}) {
  // ``dias`` passado vale para todos; sem ele, cada boleto pela regra do seu contrato (`tolerancia_boleto_dias`, regra especial ou a da
  // empresa; antes, config_banco.tolerancia_dias)
  const tol = dias;
  const planos = [];
  for (const x of pagamentosC6 || []) {
    if (Array.isArray(x.payments)) x.payments.forEach((p, i) => planos.push({ ...p, external_reference_id: x.external_reference_id || null, status: x.status || null, vezes: x.payments.length, ordem: i }));
    else planos.push(x);
  }
  const out = [];
  planos.forEach((p, n) => {
    const valor = centavosDoC6(p.amount);
    const credito = dataDe(p.credit_date || p.payment_date);
    const pagou = dataDe(p.payment_date || p.credit_date);
    // pago e ainda não creditado (WAITING_CONFIRMATION, sem credit_date): a data contábil ainda não existe
    const aguardandoCredito = !p.credit_date || /WAIT/.test(String(p.status || '').toUpperCase());
    const conhecido = p.external_reference_id ? d.cobrancas.find((x) => x.banco && x.banco.id_externo === p.external_reference_id) : null;
    // o mesmo boleto pago mais de uma vez (Pix e código de barras): o 2º pagamento nunca some calado; fica um alerta (devolver)
    if (conhecido && p.vezes > 1 && p.ordem > 0) {
      out.push({ cobranca_id: conhecido.id, conta_id: contaId, data_credito: credito, data_pagamento: pagou, valor, certeza: 'exata', previsto: valor, pagouEmDia: false, external_reference_id: p.external_reference_id,
        external_payment_id: p.external_payment_id || null, payment_type: p.payment_type || null, jaPago: !!conhecido.data_pagamento, alternativas: 1, pagamento: n, aguardandoCredito,
        alerta: `este boleto foi pago ${p.vezes} vezes no banco: registre só um pagamento e devolva ${C.reais(valor)} ao inquilino` });
      return;
    }
    if (conhecido && conhecido.data_pagamento) return; // boleto já confirmado: nada a sugerir
    // referência de um boleto nosso que não está em aberto (em acordo ou em carência): o pagamento é DESTE boleto e nunca cai na
    // busca por valor (iria para o boleto de outro inquilino); fica um alerta, sem marcar
    if (conhecido && !emAberto(conhecido)) {
      out.push({ cobranca_id: conhecido.id, conta_id: contaId, data_credito: credito, data_pagamento: pagou, valor, certeza: 'exata', previsto: totais(conhecido).a_pagar_pontual, pagouEmDia: false,
        external_reference_id: p.external_reference_id, external_payment_id: p.external_payment_id || null, payment_type: p.payment_type || null, jaPago: false, alternativas: 1, pagamento: n, aguardandoCredito,
        alerta: `o boleto de ${C.compBr(conhecido.competencia)} está ${conhecido.situacao === 'Em acordo' ? 'em acordo' : cobertoPelaReserva(conhecido) ? 'quitado pela reserva' : 'em carência'} e recebeu este pagamento no banco: confira (ex.: devolver ou abater no acordo)` });
      return;
    }
    let achados = conhecido ? casarBoletos(d, valor, pagou, tol, { idExterno: p.external_reference_id, dataCredito: credito }) : [];
    // só pelo valor e pela data (boleto feito fora do sistema): nunca "exata" nem marcado; o usuário confere e marca à mão
    if (!achados.length) achados = casarBoletos(d, valor, pagou, tol, { dataCredito: credito, pagouConhecido: !!p.payment_date, pix: ehPix(p) });
    const mostrar = achados.filter((a) => !(a.jaPago && a.cobranca.movimentacao_id)); // já pago e ligado ao extrato: nada a mostrar
    for (const a of mostrar) {
      out.push({ cobranca_id: a.cobranca.id, conta_id: contaId, data_credito: credito, data_pagamento: pagou, valor, certeza: a.certeza, previsto: a.previsto,
        pagouEmDia: pagou <= C.limitePagamento(a.cobranca.vencimento) && credito > a.cobranca.vencimento, external_reference_id: p.external_reference_id || null,
        external_payment_id: p.external_payment_id || null, payment_type: p.payment_type || null, jaPago: !!a.jaPago, alternativas: achados.length, pagamento: n, aguardandoCredito, semId: !!a.semId });
    }
  });
  return out;
}

/**
 * A sugestão da listagem pode vir marcada para registrar: boleto em aberto, pagamento já creditado, casado com certeza (pela referência
 * do boleto emitido) e com um boleto só. Casado só pelo valor e pela data (boleto feito fora do sistema, ``semId``) fica desmarcado:
 * quem marca é o usuário.
 */
export function prontoParaRegistrar(d, s) {
  const cb = s && buscar(d, 'cobrancas', s.cobranca_id);
  return !!cb && !cb.data_pagamento && !s.jaPago && !s.aguardandoCredito && !s.alerta && !s.semId && s.certeza === 'exata' && (s.alternativas || 1) === 1;
}

/**
 * A entrada do extrato (ainda sem destino) de um recebimento, SÓ pelo identificador do pagamento (id do Pix ou do pagamento no banco,
 * referência do boleto), mesmo valor e conta; null se não há (decisão do dono, 17/11/2026: pelo valor, pela data ou pelo nome do
 * pagador nada é ligado sozinho; o usuário liga na tela Banco).
 */
export function entradaDoRecebimento(d, { conta_id = null, valor, ids = [] }) {
  const procurados = new Set((ids || []).map(idNormal).filter(idUtil));
  if (!procurados.size) return null;
  return (d.movimentacoes_banco || []).find((x) => (!conta_id || x.conta_id === conta_id) && x.tipo === 'entrada' && !x.classificacao && x.valor === valor
    && identificadoresDaMov(x).some((i) => procurados.has(i))) || null;
}

/**
 * Depois de o boleto ficar pago (ex.: confirmado na janela da tela Boletos), liga a ele a entrada do extrato desse dinheiro, se já
 * importada e com o mesmo identificador (mesma conta e valor pago, sem destino). Devolve a movimentação ligada ou null.
 */
export function ligarEntradaDoBoleto(d, cobrancaId, contaId, usuario) {
  const cb = buscar(d, 'cobrancas', cobrancaId);
  if (!cb || !cb.data_pagamento || cb.movimentacao_id) return null;
  const mov = entradaDoRecebimento(d, { conta_id: contaId, valor: cb.valor_pago, ids: identificadoresDoBoleto(cb) });
  if (mov) ligarMovimentacaoAoBoleto(d, mov.id, cb.id, usuario);
  return mov;
}

/**
 * Registra um pagamento que o banco informou (listagem ou consulta do boleto), o mesmo nas duas conferências (tela Banco e tela
 * Boletos). ``p``: { cobranca_id, valor (centavos), data_credito, data_pagamento, pagouEmDia, external_payment_id, payment_type }.
 * A linha do extrato desse dinheiro (mesma conta, valor e data de crédito, sem destino), se já importada, fica ligada ao boleto;
 * boleto já pago com o mesmo valor só ganha a ligação. Valor diferente do previsto devolve { divergente } sem gravar (a tela pede a
 * justificativa). ``opcoes.pagouEmDia``: a escolha do usuário (true/false), no lugar da conta do sistema.
 */
export function registrarPagamentoDoBanco(d, contaId, p, usuario, { pagouEmDia, valorNf = null, justificativa = '', perguntarMenor = false } = {}) {
  const cb = buscar(d, 'cobrancas', p.cobranca_id);
  if (!cb) throw new Error('Boleto não encontrado.');
  const mov = entradaDoRecebimento(d, { conta_id: contaId, valor: p.valor, ids: [p.external_payment_id, p.end_to_end_id, ...identificadoresDoBoleto(cb)] });
  if (cb.data_pagamento) {
    if (mov && ligavel(cb, mov.id) && cb.valor_pago === mov.valor) { ligarMovimentacaoAoBoleto(d, mov.id, cb.id, usuario); return { divergente: false, ligada: true, cobranca: cb }; }
    throw new Error(`Este boleto já está pago (${C.dataBr(cb.data_pagamento)}). Nada foi alterado.`);
  }
  const origem = mov ? mov.id : { amount: p.valor / 100, payment_date: p.data_pagamento, credit_date: p.data_credito, external_payment_id: p.external_payment_id || null, payment_type: p.payment_type || null };
  return confirmarPagamentoPeloBanco(d, cb.id, origem, usuario, { pagouEmDia: pagouEmDia !== undefined ? pagouEmDia : (p.pagouEmDia || null), pagou: p.data_pagamento || null, valorNf, justificativa, perguntarMenor });
}

/** Entradas do extrato que parecem boletos (em aberto, ou já pagos à mão: jaPago): [{ movimentacao_id, cobranca_id, certeza, previsto, pagouEmDia, jaPago }] (sem gravar). */
export function conciliarMovimentacoes(d, movs, { dias = null, indice = null } = {}) {
  const tol = dias; // sem número: cada boleto pela regra do seu contrato
  const out = [];
  for (const m of movs || []) {
    if (m.tipo !== 'entrada' || m.classificacao || ehDevolucao(m)) continue;
    for (const a of casarBoletos(d, m.valor, m.data, tol, { movId: m.id, indice, pix: ehPix(m), ids: identificadoresDaMov(m), fracos: idsFracosDaMov(m) })) {
      out.push({ movimentacao_id: m.id, cobranca_id: a.cobranca.id, certeza: a.certeza, previsto: a.previsto, pagouEmDia: a.pagouEmDia, jaPago: !!a.jaPago, peloId: !!a.peloId, semId: !!a.semId });
    }
  }
  return out;
}

/**
 * Confirma o pagamento de um boleto pelo banco. ``origem``: id de uma movimentação do extrato (entrada) ou um pagamento do Bolepix
 * ({ amount, payment_date, credit_date, external_payment_id }). Chama registrarPagamento com a data de crédito e liga os dois lados.
 * Valor diferente do previsto sem ``valorNf`` → devolve { divergente: true, previsto, recebido } SEM gravar (a tela pede a justificativa
 * e chama de novo). Nunca duplica: boleto já pago lança erro. ``pagou``: com a linha do extrato, o dia em que o inquilino pagou
 * (informado pelo banco), para a multa e os juros irem só até ele.
 */
/**
 * O que o boleto deve no crédito de ``valor`` em ``credito``, como "É o pagamento do boleto" confere: { emDia, dataPagou, previsto
 * (resultado de previstoNoPagamento), minimo (abaixo disto é pagamento a menos e é recusado) }. ``pagou``: dia em que pagou, se
 * conhecido; ``pagouEmDia``: a escolha do usuário (null = a conta do sistema). Ex.: regra da tolerância em 6, vence 10/08/2026, o
 * valor em dia creditado em 17/08 (5 dias úteis depois) → em dia, como na sugestão.
 */
export function devidoNoCredito(cb, valor, credito, { pix = false, pagou = null, pagouEmDia = null } = {}) {
  const pontual = totais(cb).a_pagar_pontual;
  const limite = C.limitePagamento(cb.vencimento);
  const dias = diasCompensacaoBoleto(cb);
  // Em dia (decisão do dono, 16/11/2026): com o dia do pagamento conhecido, pagou até o limite; Pix entra na hora, então o dia do
  // crédito é o do pagamento (Pix depois do vencimento com o valor do desconto NÃO é em dia); boleto só com a data do crédito: o
  // banco leva alguns dias úteis, então o valor em dia creditado até ``dias`` dias úteis (a regra) depois do limite é em dia.
  const emDia = pagouEmDia !== null ? pagouEmDia
    : pagou ? credito > cb.vencimento && pagou <= limite
      : !pix && credito > cb.vencimento && valor === pontual && credito <= ultimoCreditoEmDia(cb, false, dias);
  let dataPagou = !emDia && pagou && pagou < credito ? pagou : null;
  // boleto pago com atraso e creditado dias depois, sem o dia do pagamento: o dia útil (até ``dias`` antes do crédito) que dá o valor recebido
  if (!emDia && !pagou && !pix && credito > limite) {
    const dia = datasPossiveisDoPagamento(credito, false, dias).slice(1).find((x) => x > limite && previstoNoPagamento(cb, credito, { dataPagou: x }).valor_devido === valor);
    if (dia) dataPagou = dia;
  }
  const previsto = previstoNoPagamento(cb, credito, { pagouEmDia: emDia, dataPagou });
  // não existe pagamento em parte (decisão do dono, 2026-11-20): valor menor que o devido (também o Pix pago depois do vencimento
  // com o valor do desconto) é recusado; o boleto continua em aberto e o dinheiro fica no extrato sem destino
  // (boleto só com a data do crédito: vale o devido no dia de pagamento mais favorável, até ``dias`` dias úteis antes do crédito)
  const minimo = !emDia && !pagou && !pix ? Math.min(previsto.valor_devido, ...datasPossiveisDoPagamento(credito, false, dias).map((x) => previstoNoPagamento(cb, credito, { dataPagou: x }).valor_devido)) : previsto.valor_devido;
  return { emDia, dataPagou, previsto, minimo };
}

export function confirmarPagamentoPeloBanco(d, cobrancaId, origem, usuario, { pagouEmDia = null, valorNf = null, justificativa = '', pagou: pagouInformado = null, diferencaNoProximo = false, perguntarMenor = false, aceitarMenor = false } = {}) {
  const cb = buscar(d, 'cobrancas', cobrancaId);
  if (!cb) throw new Error('Boleto não encontrado.');
  if (cb.data_pagamento) throw new Error(`Este boleto já está pago (${C.dataBr(cb.data_pagamento)}). Nada foi alterado.`);
  if (cb.situacao === 'Em acordo') throw new C.ErroUsuario(`O boleto de ${C.compBr(cb.competencia)} está em acordo: não recebe pagamento. Valem os boletos das parcelas do acordo (ou desfaça o acordo antes). Nada foi alterado.`);
  const mov = typeof origem === 'number' || typeof origem === 'string' ? buscar(d, 'movimentacoes_banco', origem) : null;
  if (!mov && (typeof origem !== 'object' || !origem)) throw new Error('Movimentação não encontrada.');
  if (mov && mov.tipo !== 'entrada') throw new Error('Só uma entrada no extrato pode confirmar o pagamento de um boleto.');
  if (mov && mov.classificacao) throw new Error('Esta movimentação já tem destino. Desfaça antes.');
  const valor = mov ? mov.valor : centavosDoC6(origem.amount);
  const credito = mov ? mov.data : dataDe(origem.credit_date || origem.payment_date);
  const pagou = mov ? (pagouInformado ? dataDe(pagouInformado) : null) : dataDe(origem.payment_date || origem.credit_date);
  const pix = mov ? ehPix(mov) : ehPix(origem);
  const { emDia, dataPagou, previsto, minimo } = devidoNoCredito(cb, valor, credito, { pix, pagou, pagouEmDia });
  // valor menor que o devido (pedido do dono, 07/12/2026): com ``perguntarMenor`` nada é gravado e a tela pergunta; confirmado
  // (``aceitarMenor``), segue o caminho do valor diferente (justificativa obrigatória na página do boleto) e a diferença não é cobrada
  const menorAceitavel = !diferencaNoProximo && !ehComplementoCaucao(cb) && valor > 0 && valor < minimo;
  if (menorAceitavel && perguntarMenor && !aceitarMenor) return { menor: true, previsto: previsto.valor_devido, recebido: valor, cobranca: cb };
  if (!(menorAceitavel && aceitarMenor) && (diferencaNoProximo || valor < minimo || ehComplementoCaucao(cb))) conferirValorRecebido(cb, valor, ehComplementoCaucao(cb) ? previsto.valor_devido : minimo, { extrato: !!mov });
  if (valor !== previsto.valor_devido && valorNf === null) {
    return { divergente: true, previsto: previsto.valor_devido, recebido: valor, cobranca: cb, pagouEmDia: emDia, dataPagou: dataPagou || pagou || credito };
  }
  const r = registrarPagamento(d, cb.id, credito, valor, usuario, { pagouEmDia: emDia, dataPagou, valorNf, justificativa });
  const c = buscar(d, 'contratos', cb.contrato_id);
  if (mov) {
    atualizar(d, 'cobrancas', cb.id, { movimentacao_id: mov.id }, usuario, 'Pagamento confirmado pelo extrato do banco');
    atualizar(d, 'movimentacoes_banco', mov.id, { classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, classificada_em: new Date().toISOString(), classificada_por: usuario },
      usuario, `Destino: aluguel de ${c ? c.inquilino_nome : ''} (boleto de ${C.compBr(cb.competencia)})`);
  } else {
    atualizar(d, 'cobrancas', cb.id, { pagamento_c6: { external_payment_id: origem.external_payment_id || null, payment_date: pagou, credit_date: credito, valor, payment_type: origem.payment_type || null } },
      usuario, 'Pagamento confirmado pela listagem do banco (Bolepix)');
  }
  return { divergente: false, previsto: previsto.valor_devido, recebido: valor, resultado: r, cobranca: cb };
}

/**
 * Liga a entrada do extrato a um boleto JÁ PAGO (pago à mão na tela Boletos, ou pelo fluxo de divergência, FORMULARIOS.pagamentoNf):
 * nada é pago de novo, só fica registrado de onde veio o dinheiro. Lança se a entrada já tem outro destino ou o boleto outra entrada.
 */
export function ligarMovimentacaoAoBoleto(d, movId, cobrancaId, usuario) {
  const cb = buscar(d, 'cobrancas', cobrancaId);
  const mov = buscar(d, 'movimentacoes_banco', movId);
  if (!cb || !mov) return;
  if (!cb.data_pagamento) throw new Error('Este boleto ainda não está pago: confirme o pagamento pela linha do extrato ("É o pagamento do boleto…").');
  if (mov.tipo !== 'entrada') throw new Error('Só uma entrada no extrato pode ser o pagamento de um boleto.');
  if (mov.classificacao && !(mov.classificacao === 'boleto' && mov.cobranca_id === cb.id)) throw new Error('Esta movimentação já tem destino. Desfaça antes.');
  if (cb.movimentacao_id && cb.movimentacao_id !== mov.id && buscar(d, 'movimentacoes_banco', cb.movimentacao_id)) throw new C.ErroUsuario(`O boleto de ${C.compBr(cb.competencia)} já está ligado a outra entrada do extrato. Se o inquilino pagou de novo, escolha o boleto na opção "pagou de novo (a mais)".`);
  const c = buscar(d, 'contratos', cb.contrato_id);
  atualizar(d, 'cobrancas', cb.id, { movimentacao_id: mov.id }, usuario, 'Pagamento confirmado pelo extrato do banco');
  atualizar(d, 'movimentacoes_banco', mov.id, { classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, classificada_em: new Date().toISOString(), classificada_por: usuario },
    usuario, `Destino: aluguel de ${c ? c.inquilino_nome : ''} (boleto de ${C.compBr(cb.competencia)})`);
}

// --------------------------------------------------------------------------
// Sugestão de destino
// --------------------------------------------------------------------------
const PALAVRAS = [
  [/SANEPAR|SANEAMENTO|\bAGUA\b|CAGECE|SABESP|COPASA/, 'conta_imovel', 'Água'],
  [/COPEL|ENERGIA|ELETRIC|\bLUZ\b|CELESC|CEMIG|ENEL/, 'conta_imovel', 'Luz'],
  [/COMPAGAS|SUPERGASBRAS|ULTRAGAZ|\bGAS\b/, 'conta_imovel', 'Gás'],
  [/CONDOMINIO|COND\b/, 'conta_imovel', 'Condomínio'],
  [/INTERNET|VIVO|CLARO|\bOI\b|TIM\b|NET\b/, 'conta_imovel', 'Internet'],
  [/\bIPTU\b|PREFEITURA|MUNICIP/, 'iptu', null],
  [/\bDARF\b|RECEITA FEDERAL|\bPIS\b|COFINS|\bIRPJ\b|\bCSLL\b|SIMPLES NACIONAL/, 'imposto', null],
  [/TARIFA|\bTAR\b|PACOTE DE SERVICOS|MENSALIDADE|MANUTENCAO DE CONTA/, 'tarifa', null],
];
/** Número da parcela citado na descrição ("PARCELA 3/10", "PARC. 03", "3ª PARCELA", "COTA UNICA" → 0); null se não cita. */
export function parcelaCitada(texto) {
  const t = maiusculaSemAcento(texto);
  if (/COTA\s*UNICA|PARCELA\s*UNICA/.test(t)) return 0;
  const m = /PARC(?:ELA)?\.?\s*0?(\d{1,2})\b/.exec(t) || /\b0?(\d{1,2})\s*[ªA°º]?\s*PARC(?:ELA)?/.exec(t);
  return m ? Number(m[1]) : null;
}
const textoDaMov = (m) => maiusculaSemAcento(`${m.descricao || ''} ${m.titulo || ''} ${(m.contrapartida && (`${m.contrapartida.nome || ''} ${m.contrapartida.documento || ''}`)) || ''}`);

function imovelNoTexto(d, texto) {
  for (const i of d.imoveis) {
    const campos = [['sanepar_matricula', 'Água'], ['copel_uc', 'Luz'], ['gas_relogio', 'Gás'], ['administradora_nome', 'Condomínio'], ['inscricao_iptu', 'IPTU']];
    for (const [k, tipo] of campos) {
      const v = String(i[k] || '').replace(/[^A-Za-z0-9]/g, '');
      if (v.length >= 4 && texto.replace(/[^A-Z0-9]/g, '').includes(v.toUpperCase())) return { imovel: i, tipo, campo: k };
    }
  }
  for (const i of d.imoveis) {
    const nome = maiusculaSemAcento(i.nome);
    if (nome.length >= 4 && texto.includes(nome)) return { imovel: i, tipo: null, campo: 'nome' };
  }
  return null;
}

/**
 * Memória das movimentações já classificadas, para o passo 5 de `sugerirDestino`: por descrição sem números e por documento da
 * contrapartida (boleto, ignorar e transferência não servem de memória). Antes cada sugestão relia o extrato inteiro: com 6.000
 * linhas e 100 sem destino, a tela Banco levava 246 ms por desenho; com o índice, uma leitura só.
 */
export function indiceDeSugestoes(d) {
  const porDescricao = new Map();
  const porDocumento = new Map();
  const guardar = (mapa, k, m) => { const l = mapa.get(k); if (l) l.push(m); else mapa.set(k, [m]); };
  for (const m of d.movimentacoes_banco || []) {
    if (!m.classificacao || ['boleto', 'ignorar', 'transferencia', 'devolucao_inquilino'].includes(m.classificacao)) continue;
    const chave = semDigitos(m.descricao);
    if (chave) guardar(porDescricao, `${m.tipo}|${chave}`, m);
    const doc = m.contrapartida ? String(m.contrapartida.documento || '').replace(/\D/g, '') : '';
    if (doc) guardar(porDocumento, `${m.tipo}|${doc}`, m);
  }
  // montados só quando pedidos, uma vez por índice (um por desenho da tela): boletos, contas já ligadas e pontas de transferência
  let boletos = null;
  let despesasLigadas = null;
  let pontas = null;
  return { porDescricao, porDocumento,
    boletos: () => (boletos || (boletos = indiceDeBoletos(d))),
    despesasLigadas: () => (despesasLigadas || (despesasLigadas = despesasLigadasAoExtrato(d))),
    pontas: () => (pontas || (pontas = pontasDeTransferencia(d))) };
}

/** Boletos para casar com o extrato, separados uma vez: os em aberto (com o total em dia de cada um) e os pagos por valor pago, na ordem de ``d.cobrancas``. */
function indiceDeBoletos(d) {
  const abertos = [];
  const pontual = new Map();
  const pagosPorValor = new Map();
  for (const cb of d.cobrancas) {
    if (emAberto(cb)) { abertos.push(cb); pontual.set(cb, totais(cb).a_pagar_pontual); }
    if (cb.data_pagamento) { const l = pagosPorValor.get(cb.valor_pago); if (l) l.push(cb); else pagosPorValor.set(cb.valor_pago, [cb]); }
  }
  return { abertos, pontual, pagosPorValor, porIdentificador: boletosPorIdentificador(d.cobrancas) };
}

/** Contas pagas por nós que já têm uma linha do extrato ligada (ids). */
const despesasLigadasAoExtrato = (d) => new Set((d.movimentacoes_banco || []).filter((m) => m.despesa_id).map((m) => m.despesa_id));

/** Movimentação que pode ser a outra ponta de uma transferência entre as nossas contas (falta conferir conta, tipo, valor e data). */
const podeSerPonta = (m) => !m.par_movimentacao_id && !ehDevolucao(m) && (!m.classificacao || m.classificacao === 'transferencia') && /TRANSFER|PIX|TED/.test(`${m.categoria_banco || ''} ${textoDaMov(m)}`);
/** As possíveis pontas de transferência, por valor, na ordem do extrato. */
function pontasDeTransferencia(d) {
  const porValor = new Map();
  for (const m of d.movimentacoes_banco || []) {
    if (!podeSerPonta(m)) continue;
    const l = porValor.get(m.valor);
    if (l) l.push(m); else porValor.set(m.valor, [m]);
  }
  return porValor;
}

let indiceGuardado = { d: null, indice: null };
/**
 * O índice de sugestões do banco que a tela está mostrando: guardado enquanto for o mesmo objeto (cada gravação e cada novidade da
 * nuvem trocam `E.d` por outro). Só para as telas: dentro de `alterar` o banco está mudando, use `indiceDeSugestoes`.
 */
export function indiceDaTela(d) {
  if (indiceGuardado.d !== d) indiceGuardado = { d, indice: indiceDeSugestoes(d) };
  return indiceGuardado.indice;
}

/**
 * Sugestão de destino para uma movimentação (nada é gravado): { classificacao, imovel_id, tipo_despesa, cobranca_id, iptu, motivo, confianca }
 * ou null. Ordem: devolução; boleto pelo identificador; pagamento pelo banco pela referência; transferência entre as nossas contas;
 * boleto pago de novo (pelo identificador); palavras da descrição (Sanepar, Copel, IPTU, DARF, tarifa…) com o imóvel pela
 * matrícula/UC/nome; memória da última movimentação com a mesma descrição (sem números).
 * Decisão do dono (17/11/2026): só o identificador igual (código de barras/nosso número, Pix do próprio boleto, end_to_end_id, referência
 * do pagamento) liga um registro já existente (boleto, pagamento pelo banco, outra ponta). Pelo valor, data, nome ou CPF/CNPJ vem só o aviso
 * (``semIdentificacao``, com ``candidatos``/``candidatosConta``/``candidatosPar``) e o usuário escolhe na janela; ``soAviso``: nem a janela
 * resolve (o pagamento pelo banco se confirma em Pagamentos).
 */
export function sugerirDestino(d, mov, indice = null) {
  const texto = textoDaMov(mov);
  // 0) devolução de Pix ou estorno: nunca é aluguel nem transferência entre as nossas contas; a que nós enviamos é, em geral, a
  // diferença de um boleto pago a mais (devolução ao inquilino, ligada ao boleto)
  if (ehDevolucao(mov)) return mov.tipo === 'saida' ? sugestaoDeDevolucao(d, mov) : { classificacao: 'devolucao', motivo: 'devolução de Pix recebida (ou estorno): dinheiro que voltou', confianca: 'alta' };
  // 0b) entrada com o identificador de um boleto nosso (referência do Pix, nosso número, id do pagamento): é ele, antes de tudo
  const casa = mov.tipo === 'entrada' && !mov.classificacao ? conciliarMovimentacoes(d, [mov], { indice }) : [];
  if (casa.length === 1 && casa[0].peloId) return sugestaoDeBoleto(d, casa[0]);
  // 1) saída que é um pagamento feito pelo sistema: só pela referência dele no extrato ("erp-12", ou o id do item no banco); só o
  // mesmo valor e a data perto viram aviso (confirme em Pagamentos, "Confirmar pelo extrato"), nada é ligado nem marcado sozinho
  if (mov.tipo === 'saida') {
    const pendentes = (d.pagamentos_banco || []).filter((p) => ['agendado', 'pago'].includes(p.situacao) && !p.movimentacao_id && p.conta_id === mov.conta_id && p.valor === mov.valor);
    const pag = pendentes.find((p) => pagamentoCitado(p, texto));
    if (pag) return { classificacao: classificacaoDaOrigem(pag.origem), imovel_id: pag.imovel_id, tipo_despesa: pag.tipo_conta, pagamento_banco_id: pag.id, peloId: true, motivo: `pagamento pelo banco nº ${pag.id} (${pag.beneficiario && pag.beneficiario.nome ? pag.beneficiario.nome : pag.tipo_conta}; a referência dele está no extrato)`, confianca: 'alta' };
    const parecido = pendentes.find((p) => Math.abs(C.diasEntre(p.data_pagamento || p.vencimento || mov.data, mov.data)) <= 2);
    if (parecido) return { classificacao: classificacaoDaOrigem(parecido.origem), imovel_id: parecido.imovel_id, tipo_despesa: parecido.tipo_conta, semIdentificacao: true, soAviso: true, confianca: 'baixa',
      motivo: `sem identificação: o pagamento pelo banco nº ${parecido.id} (${parecido.beneficiario && parecido.beneficiario.nome ? parecido.beneficiario.nome : parecido.tipo_conta}) tem o mesmo valor; se for ele, confirme em Pagamentos ("Confirmar pelo extrato")` };
  }
  // 2) transferência entre as nossas contas. A outra ponta só fica proposta pelo identificador (o mesmo id do Pix nas duas pontas);
  // pelo valor e pela data, ou porque cita a outra empresa, o destino "transferência" é sugerido, mas a outra ponta quem escolhe é o
  // usuário, na janela (decisão do dono, 17/11/2026)
  const parId = parPeloPix(d, mov);
  if (parId) return { classificacao: 'transferencia', par_movimentacao_id: parId.id, peloId: true, motivo: `a outra ponta está no extrato ${apelidoDaConta(d, parId.conta_id)} (${C.dataBr(parId.data)}, mesmo código do Pix)`, confianca: 'alta' };
  const par = parDaTransferencia(d, mov, indice);
  if (par && (citaEmpresaDaConta(d, texto, par.conta_id) || citaEmpresaDaConta(d, textoDaMov(par), mov.conta_id))) {
    return { classificacao: 'transferencia', par_movimentacao_id: null, candidatosPar: [par.id], semIdentificacao: true, motivo: `transferência sem identificação: talvez a outra ponta seja a de ${C.dataBr(par.data)} no extrato ${apelidoDaConta(d, par.conta_id)}; escolha-a na janela`, confianca: 'media' };
  }
  for (const c of contasConfiguradas(d)) {
    if (c.id === mov.conta_id || !citaEmpresaDaConta(d, texto, c.id)) continue;
    if (/TRANSF|TED|PIX|DOC/.test(texto) || /TRANSFER|PIX/.test(String(mov.categoria_banco || ''))) { const e = empresaDaConta(d, c.id); return { classificacao: 'transferencia', motivo: `cita a outra empresa (${c.apelido || (e && e.nome)})`, confianca: 'alta' }; }
  }
  const parIncerto = par ? { classificacao: 'transferencia', par_movimentacao_id: null, candidatosPar: [par.id], semIdentificacao: true, motivo: `talvez transferência: há uma ${par.tipo} do mesmo valor no extrato ${apelidoDaConta(d, par.conta_id)} (${C.dataBr(par.data)}), mas nenhuma das duas cita a outra empresa: confira e escolha a outra ponta`, confianca: 'baixa' } : null;
  if (parIncerto && mov.tipo !== 'entrada') return parIncerto;
  // 3a) entrada do Airbnb (o Airbnb paga o total; a divisão entre os imóveis é feita na janela)
  if (mov.tipo === 'entrada' && /AIRBNB/.test(texto)) return { classificacao: 'airbnb', motivo: 'descrição do Airbnb', confianca: 'alta' };
  // 3) entrada que parece boleto: pelo identificador já saiu acima (0b); pelo valor e pela data, só o aviso "Pix sem identificação"
  // e a escolha à mão, nada marcado (decisão do dono, 17/11/2026: a chance de erro é grande e evita fraude)
  if (mov.tipo === 'entrada' && !mov.classificacao) {
    const deNovo = pagoDeNovo(d, mov, indice);
    if (deNovo) return deNovo;
    if (casa.length) return { classificacao: 'boleto', cobranca_id: null, candidatos: casa.map((x) => x.cobranca_id), semIdentificacao: true, confianca: 'baixa',
      motivo: `Pix sem identificação: vincular manualmente (${casa.length === 1 ? '1 boleto' : `${casa.length} boletos`} com este valor; escolha o boleto e confirme)` };
  }
  if (parIncerto) return parIncerto;
  // 4) palavras da descrição
  if (/TARIFA|\bTAR\b|PACOTE DE SERVICOS|MANUTENCAO DE CONTA/.test(texto) && mov.tipo === 'saida') return { classificacao: 'tarifa', motivo: 'descrição de tarifa', confianca: 'alta' };
  const imv = imovelNoTexto(d, texto);
  let porPalavra = null;
  for (const [re, classificacao, tipo] of PALAVRAS) {
    if (!re.test(texto) || mov.tipo !== 'saida') continue;
    if (classificacao === 'iptu') {
      const p = imv ? d.iptus.filter((x) => x.imovel_id === imv.imovel.id).sort((a, b) => b.ano - a.ano)[0] : null;
      const pcs = p ? parcelasIptu(d, p).filter((pc) => pc.proprietario) : [];
      // a parcela nunca vem escolhida (decisão do dono, 17/11/2026): nem pelo valor nem pela citada no texto ("PARCELA 3/10" não é
      // identificador); a citada só aparece no aviso, como lembrete, e o usuário escolhe e confirma na janela
      const nCitado = parcelaCitada(texto);
      const citada = nCitado !== null ? pcs.find((pc) => pc.n === nCitado && !pc.paga) || null : null;
      porPalavra = { classificacao: 'iptu', imovel_id: imv ? imv.imovel.id : null, iptu: p ? { id: p.id, n: null } : null, semIdentificacao: true, confianca: 'baixa',
        motivo: `IPTU sem identificação: vincular manualmente (${citada ? `o extrato cita a ${citada.rotulo} parcela; ` : ''}escolha a parcela e confirme)` };
    } else if (classificacao === 'imposto') porPalavra = { classificacao: 'imposto', motivo: 'descrição de imposto', confianca: 'media' };
    else if (classificacao === 'tarifa') porPalavra = { classificacao: 'tarifa', motivo: 'descrição de tarifa', confianca: 'media' };
    else porPalavra = { classificacao: 'conta_imovel', imovel_id: imv ? imv.imovel.id : null, tipo_despesa: imv && imv.tipo && imv.tipo !== 'IPTU' ? imv.tipo : tipo, motivo: imv ? `${tipo} · imóvel pela ${imv.campo === 'nome' ? 'descrição' : 'matrícula/UC cadastrada'}` : `descrição de ${tipo}`, confianca: imv ? 'media' : 'baixa' };
    break;
  }
  if (porPalavra && (porPalavra.imovel_id || porPalavra.classificacao !== 'conta_imovel')) return comContaLancada(d, mov, porPalavra, indice);
  if (imv) return comContaLancada(d, mov, { classificacao: imv.tipo === 'IPTU' ? 'iptu' : 'conta_imovel', imovel_id: imv.imovel.id, tipo_despesa: imv.tipo && imv.tipo !== 'IPTU' ? imv.tipo : 'Outra', motivo: 'imóvel citado na descrição', confianca: 'media' }, indice);
  // 5) memória: última movimentação já classificada com a mesma descrição (sem números) ou a mesma contrapartida (vale mais que a palavra sem imóvel)
  const chave = semDigitos(mov.descricao);
  const doc = mov.contrapartida && mov.contrapartida.documento ? String(mov.contrapartida.documento).replace(/\D/g, '') : '';
  // a memória vem do índice (montado uma vez por desenho da tela: indiceDaTela); sem ele, monta-se aqui
  const ind = indice || indiceDeSugestoes(d);
  const antiga = [...(chave ? ind.porDescricao.get(`${mov.tipo}|${chave}`) || [] : []), ...(doc ? ind.porDocumento.get(`${mov.tipo}|${doc}`) || [] : [])]
    .filter((m) => m.id !== mov.id).sort(C.maisRecentePrimeiro)[0];
  if (antiga) {
    const de = antiga.despesa_id ? buscar(d, 'despesas', antiga.despesa_id) : null;
    return comContaLancada(d, mov, { classificacao: antiga.classificacao, imovel_id: antiga.imovel_id, tipo_despesa: de ? de.tipo : null, iptu: antiga.iptu_id ? { id: antiga.iptu_id, n: null } : null,
      motivo: `igual à movimentação de ${C.dataBr(antiga.data)}`, confianca: 'media' }, indice);
  }
  return porPalavra;
}

/** Sugestão "boleto" de uma entrada casada com um boleto só (pelo identificador, ou pelo valor e pela data). */
function sugestaoDeBoleto(d, x) {
  const cb = buscar(d, 'cobrancas', x.cobranca_id);
  const c = buscar(d, 'contratos', cb.contrato_id);
  const quem = `${c ? c.inquilino_nome : ''} (${C.compBr(cb.competencia)})`;
  if (x.jaPago) {
    return { classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, ligar: true, confianca: 'alta', peloId: !!x.peloId,
      motivo:`o boleto de ${quem} já está pago desde ${C.dataBr(cb.data_pagamento)} com este valor${x.peloId ? ' (o código do banco é o mesmo)' : ''}: só ligar esta entrada a ele` };
  }
  return { classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, pagouEmDia: x.pagouEmDia, confianca: 'alta', peloId: !!x.peloId,
    motivo:x.peloId ? `o código do banco (Pix ou nosso número) é o do boleto de ${quem}` : `valor igual ao boleto de ${quem}` };
}

/**
 * Período em que se procuram as contas já lançadas à mão para uma saída do extrato: do 1º dia do mês anterior ao último dia do mês
 * da saída (decisão do dono, 17/11/2026). Ex.: saída em 17/11/2026 → de 01/10/2026 a 30/11/2026.
 */
export function periodoContasLancadas(data) {
  const mes = String(data).slice(0, 7);
  return { de: `${C.somarMeses(mes, -1)}-01`, ate: C.limitesCompetencia(mes)[1], meses: [C.somarMeses(mes, -1), mes] };
}

/**
 * Contas do imóvel já lançadas à mão (Contas pagas por nós) que podem ser esta saída do extrato: sem linha do extrato nem pagamento
 * pelo banco ligados, pagas no mês anterior ou no mês da saída (sem data de pagamento: de um desses meses de competência). ``tipo`` e
 * ``valor`` (opcionais) filtram. A de mesmo valor e data mais perto primeiro. Só para a escolha do usuário: nada é ligado sozinho.
 * Ex.: saída de luz em 17/11 → a luz de R$ 123,45 paga em 10/10 entra; a de 28/09, não.
 */
export function contasLancadasPossiveis(d, imovelId, mov, { tipo = null, valor = null, indice = null } = {}) {
  const ligadas = indice && indice.despesasLigadas ? indice.despesasLigadas() : despesasLigadasAoExtrato(d);
  const { de, ate, meses } = periodoContasLancadas(mov.data);
  const noPeriodo = (x) => (x.data_pagamento ? x.data_pagamento >= de && x.data_pagamento <= ate : meses.includes(x.competencia));
  const distancia = (x) => (x.data_pagamento ? Math.abs(C.diasEntre(x.data_pagamento, mov.data)) : 99);
  return (d.despesas || []).filter((x) => x.imovel_id === Number(imovelId) && (!tipo || x.tipo === tipo) && (valor === null || x.valor === valor) && x.valor > 0
    && !x.movimentacao_id && !x.pagamento_banco_id && !ligadas.has(x.id) && noPeriodo(x))
    .sort((a, b) => (a.valor === mov.valor ? 0 : 1) - (b.valor === mov.valor ? 0 : 1) || distancia(a) - distancia(b) || b.id - a.id);
}

/**
 * Sugestão de "conta do imóvel" quando há conta já lançada à mão que pode ser esta saída: só o aviso, para o usuário escolher qual
 * conta e de qual mês é e confirmar (``candidatosConta``); nada é ligado nem marcado sozinho (decisão do dono, 17/11/2026).
 */
function comContaLancada(d, mov, s, indice = null) {
  if (!s || s.classificacao !== 'conta_imovel' || !s.imovel_id || !s.tipo_despesa || mov.tipo !== 'saida') return s;
  const lista = contasLancadasPossiveis(d, s.imovel_id, mov, { tipo: s.tipo_despesa, valor: mov.valor, indice });
  if (!lista.length) return s;
  const de = lista[0];
  return { ...s, despesa_id: null, candidatosConta: lista.map((x) => x.id), semIdentificacao: true,
    motivo: `${s.motivo} · há ${lista.length === 1 ? 'uma conta já lançada' : `${lista.length} contas já lançadas`} em Contas pagas por nós com este valor (ex.: ${de.tipo} de ${C.compBr(de.competencia)}): vincule e confirme qual é` };
}

const classificacaoDaOrigem = (origem) => ({ despesa: 'conta_imovel', avulso: 'conta_imovel', iptu: 'iptu', guia_imposto: 'imposto' }[(origem || {}).tipo] || 'outro');

/** Devolução de Pix (recebida ou enviada) ou estorno, pela categoria do extrato ou pela descrição. */
export const ehDevolucao = (m) => /DEVOLUTION|REVERSAL|REFUND|ESTORNO|DEVOLUCAO|DEVOLVID/.test(maiusculaSemAcento(`${m.categoria_banco || ''} ${m.descricao || ''} ${m.titulo || ''}`));
/** Devolução enviada por nós (saída): pelo tipo do C6 (DEBIT_PIX_DEVOLUTION_SENT) ou, em arquivo de outro banco, pela descrição. */
export const ehDevolucaoEnviada = (m) => !!m && m.tipo === 'saida' && (m.categoria_banco === M.EXTRATO_TIPOS.devolucao_enviada || ehDevolucao(m));

/** Ids de Pix da linha (end to end: "E…"; o da devolução: "D…"): o do campo e os citados na descrição. Nunca nome, CPF ou valor. */
const idsDePix = (m) => [...new Set([m && m.end_to_end_id, ...(`${(m && m.descricao) || ''} ${(m && m.titulo) || ''}`.match(/\b[ED][0-9A-Za-z]{20,}\b/g) || [])].map(idNormal).filter(idUtil))];

/**
 * De onde veio o Pix que esta devolução devolve, SÓ pelo identificador (``end_to_end_id``): a entrada do extrato com o mesmo id (já
 * ligada a um boleto, como pagamento ou como pagamento a mais, ou ainda sem destino) ou o boleto emitido no banco com esse id de
 * pagamento. { cobranca, origem } ou { semDestino: entrada } ou null. Ex.: devolução de R$ 2.000,00 com o id E3360…02 → a entrada de
 * 20/10 com o mesmo id, ligada ao boleto de 10/2026.
 */
export function boletoDaDevolucao(d, mov) {
  const ids = new Set(idsDePix(mov));
  if (!ids.size) return null;
  const origem = (d.movimentacoes_banco || []).find((x) => x.id !== mov.id && x.tipo === 'entrada' && idsDePix(x).some((i) => ids.has(i)));
  if (origem && origem.classificacao === 'boleto' && origem.cobranca_id) {
    const cb = buscar(d, 'cobrancas', origem.cobranca_id);
    return cb && cb.data_pagamento ? { cobranca: cb, origem } : null;
  }
  const cb = d.cobrancas.find((x) => x.banco && x.data_pagamento && (x.banco.ids_pagamento || []).map(idNormal).some((i) => ids.has(i)));
  if (cb) return { cobranca: cb, origem: null };
  return origem && !origem.classificacao ? { semDestino: origem } : null;
}

/** Até quantos dias antes da devolução se procura o boleto pago a mais (só para a lista de escolha; nada é ligado sozinho). */
export const DIAS_BUSCA_DEVOLUCAO = 120;
/** Boletos pagos nos DIAS_BUSCA_DEVOLUCAO dias antes da devolução que receberam a mais pelo menos o valor dela (candidatos para o usuário escolher). */
export function boletosPagosAMais(d, mov) {
  const de = C.somarDias(mov.data, -DIAS_BUSCA_DEVOLUCAO);
  return d.cobrancas.filter((cb) => cb.data_pagamento && cb.data_pagamento <= mov.data && cb.data_pagamento >= de && pagoAMaisDo(cb) >= mov.valor)
    .sort((a, b) => (pagoAMaisDo(a) === mov.valor ? -1 : 0) - (pagoAMaisDo(b) === mov.valor ? -1 : 0) || String(b.data_pagamento).localeCompare(String(a.data_pagamento)));
}

const quemDoBoleto = (d, cb) => { const c = buscar(d, 'contratos', cb.contrato_id); return `${c ? c.inquilino_nome : ''} (${C.compBr(cb.competencia)})`; };

/**
 * Sugestão para uma devolução enviada (decisão do dono, 17/11/2026): com o ``end_to_end_id`` do Pix devolvido, o boleto de onde ele
 * veio (proposta pronta; o usuário confirma). Sem o identificador, nada é escolhido: "Devolução ao inquilino" sem boleto, com os
 * boletos pagos a mais como candidatos, e a lembrança da reserva (ficha reprovada ou desistência), que não passa por boleto.
 */
function sugestaoDeDevolucao(d, mov) {
  const achado = boletoDaDevolucao(d, mov);
  if (achado && achado.cobranca) {
    const cb = achado.cobranca;
    const c = buscar(d, 'contratos', cb.contrato_id);
    return { classificacao: 'devolucao_inquilino', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, confianca: 'alta', peloId: true,
      motivo: `o Pix devolvido (mesmo código) é o que entrou no boleto de ${quemDoBoleto(d, cb)}: recebido ${C.reais(cb.valor_pago || 0)}, devido ${C.reais(devidoDoPago(cb))}` };
  }
  if (achado && achado.semDestino) {
    return { classificacao: 'devolucao_inquilino', cobranca_id: null, confianca: 'baixa', semIdentificacao: true,
      motivo: `o Pix devolvido é a entrada de ${C.dataBr(achado.semDestino.data)} (${C.reais(achado.semDestino.valor)}), que ainda não tem destino: ligue antes essa entrada ao boleto ("pagou de novo (a mais)") e depois esta devolução` };
  }
  const reserva = (d.fichas || []).find((f) => devolucaoPendente(f) && f.reserva_valor === mov.valor);
  const pagos = boletosPagosAMais(d, mov);
  const aviso = 'devolução sem o código do Pix devolvido: escolha à mão o boleto que foi pago a mais';
  return { classificacao: 'devolucao_inquilino', cobranca_id: null, candidatos: pagos.map((cb) => cb.id), confianca: 'baixa', semIdentificacao: true,
    motivo: reserva ? `${aviso}; se for a devolução da reserva de ${reserva.inquilino_nome} (${C.reais(reserva.reserva_valor)}), escolha "Devolução de Pix ou estorno" e registre a devolução na ficha (a reserva não passa por boleto)` : aviso };
}

/**
 * Entrada que é um segundo pagamento de um boleto já pago por outra entrada, SÓ pelo identificador (referência do Pix do boleto, nosso
 * número, id do pagamento no banco). Pelo valor, nome ou data nada é proposto (decisão do dono, 17/11/2026).
 */
function pagoDeNovo(d, mov, indice = null) {
  const ids = identificadoresDaMov(mov);
  if (!ids.length) return null;
  const ib = indice && indice.boletos ? indice.boletos() : null;
  const porId = ib ? ib.porIdentificador : boletosPorIdentificador(d.cobrancas);
  // código fraco citado no texto (curto): no Pix não vale; fora dele, só com o mesmo valor pago (A2)
  const fracos = idsFracosDaMov(mov);
  const pix = ehPix(mov);
  const cb = ids.map((i) => { const x = porId.get(i); return x && (!fracos.includes(i) || (!pix && x.valor_pago === mov.valor)) ? x : null; }).find(Boolean);
  if (!cb || !cb.data_pagamento || !cb.movimentacao_id || cb.movimentacao_id === mov.id) return null;
  const c = buscar(d, 'contratos', cb.contrato_id);
  return { classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, pago_a_mais: true, confianca: 'alta', peloId: true,
    motivo: `o código do banco é o do boleto de ${quemDoBoleto(d, cb)}, que já está pago por outra entrada: pagou de novo (a mais); a NF não muda e a diferença é devolvida depois` };
}

/** O texto cita a empresa dona da conta ``contaId`` (CNPJ, nome ou apelido da conta). */
function citaEmpresaDaConta(d, texto, contaId) {
  const c = contaBancaria(d, contaId);
  if (!c) return false;
  const e = empresaDaConta(d, c.id);
  const cnpj = e ? String(e.cnpj || '').replace(/\D/g, '') : '';
  const nome = e ? maiusculaSemAcento(e.nome) : '';
  return !!((cnpj && texto.replace(/\D/g, '').includes(cnpj)) || (nome && texto.includes(nome))
    || (c.apelido && new RegExp(`\\b${maiusculaSemAcento(c.apelido).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(texto)));
}

/** O extrato cita a referência do pagamento pelo banco ("erp-12", mandada na descrição do pedido) ou o id do item no banco. */
const pagamentoCitado = (p, texto) => new RegExp(`\\bERP-?${p.id}\\b`).test(texto) || (!!p.id_externo && idUtil(idNormal(p.id_externo)) && texto.replace(/[^A-Z0-9]/g, '').includes(idNormal(p.id_externo)));

/** A outra ponta de uma transferência pelo identificador: na outra conta, sentido contrário, mesmo valor e o mesmo id do Pix (end to end). */
export function parPeloPix(d, mov) {
  const ids = new Set(idsDePix(mov));
  if (!ids.size) return null;
  return (d.movimentacoes_banco || []).find((m) => m.id !== mov.id && m.conta_id !== mov.conta_id && m.tipo !== mov.tipo && m.valor === mov.valor && podeSerPonta(m)
    && idsDePix(m).some((i) => ids.has(i))) || null;
}

/** Possíveis outras pontas de uma transferência, para o usuário escolher: outra conta, sentido contrário, mesmo valor, até 3 dias de diferença. */
export function pontasPossiveis(d, mov) {
  return (d.movimentacoes_banco || []).filter((m) => m.id !== mov.id && m.conta_id !== mov.conta_id && m.tipo !== mov.tipo && m.valor === mov.valor
    && Math.abs(C.diasEntre(m.data, mov.data)) <= 3 && podeSerPonta(m)).sort((a, b) => Math.abs(C.diasEntre(a.data, mov.data)) - Math.abs(C.diasEntre(b.data, mov.data)));
}

/** A outra ponta de uma transferência entre as nossas contas: mesmo valor, tipo oposto, outra conta, até 1 dia de diferença, ainda sem par. */
export function parDaTransferencia(d, mov, indice = null) {
  const candidatas = indice && indice.pontas ? indice.pontas().get(mov.valor) || [] : (d.movimentacoes_banco || []).filter((m) => m.valor === mov.valor);
  return candidatas.find((m) => m.id !== mov.id && m.conta_id !== mov.conta_id && m.valor === mov.valor && m.tipo !== mov.tipo
    && Math.abs(C.diasEntre(m.data, mov.data)) <= 1 && podeSerPonta(m)) || null;
}

// --------------------------------------------------------------------------
// Vínculos (destino da movimentação)
// --------------------------------------------------------------------------
function exigirMov(d, movId) {
  const mov = buscar(d, 'movimentacoes_banco', movId);
  if (!mov) throw new Error('Movimentação não encontrada.');
  return mov;
}
const carimbo = (usuario) => ({ classificada_em: new Date().toISOString(), classificada_por: usuario });

/**
 * Dá destino a uma movimentação. ``destino``: { classificacao, imovel_id, tipo_despesa, competencia, despesa_id, cobranca_id, iptu_id, iptu_parcela,
 * guia_imposto_id, par_movimentacao_id, observacoes, nome_arquivo }. Lança erro em português se inválido; já classificada lança.
 * - conta_imovel: liga a conta já lançada (despesa_id) ou cria uma via lancarDespesas (qualquer imóvel);
 * - airbnb: divide a entrada entre imóveis vagos (divisao: [{ imovel_id, valor }], soma = valor do extrato) em ganhos_airbnb; reforma: cria a reforma do imóvel;
 * - boleto: confirma o pagamento (confirmarPagamentoPeloBanco; pode devolver { divergente }); boleto já pago (à mão) só fica ligado ({ ligada });
 * - iptu: marca a parcela paga pelo proprietário na data da movimentação; imposto: grava paga_em na guia;
 * - transferencia: liga a outra ponta (par) e marca as duas; tarifa/outro/ignorar: só marca.
 */
export function vincularMovimentacao(d, movId, destino, usuario) {
  const mov = exigirMov(d, movId);
  if (mov.classificacao) throw new Error('Esta movimentação já tem destino. Desfaça antes.');
  const cl = destino.classificacao;
  if (!CLASSIFICACOES[cl]) throw new Error('Escolha o destino da movimentação.');
  const obs = String(destino.observacoes || '').trim();
  const base = { observacoes: obs, nome_arquivo: destino.nome_arquivo || null, ...carimbo(usuario) };
  if (cl === 'boleto') {
    if (!destino.cobranca_id) throw new C.ErroUsuario('Escolha o boleto que esta entrada pagou.');
    const cb = buscar(d, 'cobrancas', destino.cobranca_id);
    if (cb && cb.data_pagamento) {
      // o inquilino pagou de novo: a entrada soma no recebido do boleto (a NF não muda) e a diferença é devolvida depois
      if (destino.pago_a_mais) return registrarPagoAMais(d, mov, cb, base, usuario);
      // já pago à mão: a entrada só fica ligada a ele (nunca paga outro boleto nem o mesmo de novo)
      if (cb.valor_pago !== mov.valor) throw new C.ErroUsuario(`O boleto de ${C.compBr(cb.competencia)} já está pago (${C.dataBr(cb.data_pagamento)}, ${C.reais(cb.valor_pago)}); esta entrada é de ${C.reais(mov.valor)}. Escolha outro boleto ou, se o inquilino pagou de novo, a opção "pagou de novo (a mais)".`);
      ligarMovimentacaoAoBoleto(d, mov.id, cb.id, usuario);
      if (obs || destino.nome_arquivo) atualizar(d, 'movimentacoes_banco', mov.id, { observacoes: obs, nome_arquivo: destino.nome_arquivo || null }, usuario, 'Observações da movimentação');
      return { divergente: false, ligada: true, cobranca: cb };
    }
    const r = confirmarPagamentoPeloBanco(d, destino.cobranca_id, mov.id, usuario, destino);
    if (!r.divergente && (obs || destino.nome_arquivo)) atualizar(d, 'movimentacoes_banco', mov.id, { observacoes: obs, nome_arquivo: destino.nome_arquivo || null }, usuario, 'Observações da movimentação');
    return r;
  }
  if (cl === 'conta_imovel') {
    if (mov.tipo !== 'saida') throw new C.ErroUsuario('Uma entrada no extrato não pode ser conta do imóvel.');
    let de = destino.despesa_id ? buscar(d, 'despesas', destino.despesa_id) : null;
    let criada = false;
    if (destino.despesa_id && !de) throw new Error('Conta do imóvel não encontrada.');
    if (de && de.movimentacao_id && de.movimentacao_id !== mov.id) throw new Error('Esta conta já está ligada a outra movimentação do extrato.');
    if (de && de.valor !== mov.valor) throw new C.ErroUsuario(`A conta escolhida (${de.tipo} de ${C.compBr(de.competencia)}) é de ${C.reais(de.valor)} e esta saída é de ${C.reais(mov.valor)}. Escolha a conta do mesmo valor, ou corrija o valor da conta em Contas pagas por nós antes de ligar.`);
    if (!de) {
      if (!destino.imovel_id) throw new C.ErroUsuario('Escolha o imóvel.');
      if (!tiposDespesa(d).includes(destino.tipo_despesa)) throw new Error('Escolha a conta (água, luz, gás, condomínio, internet ou outra).');
      const comp = destino.competencia || String(mov.data).slice(0, 7);
      [de] = lancarDespesas(d, Number(destino.imovel_id), comp, [{ tipo: destino.tipo_despesa, valor: mov.valor, data_pagamento: mov.data, observacoes: obs }], usuario);
      criada = true;
    }
    atualizar(d, 'despesas', de.id, { movimentacao_id: mov.id, data_pagamento: mov.data, comprovante: mov.comprovante || de.comprovante || null }, usuario, 'Conta ligada à movimentação do extrato');
    const i = buscar(d, 'imoveis', de.imovel_id);
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, imovel_id: de.imovel_id, despesa_id: de.id, despesa_criada: criada }, usuario,
      `Destino: ${i ? i.nome : ''} · ${de.tipo} ${C.compBr(de.competencia)}`);
    return mov;
  }
  if (cl === 'airbnb') {
    if (mov.tipo !== 'entrada') throw new C.ErroUsuario('Uma saída no extrato não pode ser ganho do Airbnb.');
    const partes = (destino.divisao || []).filter((x) => x && x.valor > 0);
    if (!partes.length) throw new C.ErroUsuario('Informe quanto do Airbnb é de cada imóvel.');
    const soma = partes.reduce((t, x) => t + x.valor, 0);
    if (soma !== mov.valor) throw new C.ErroUsuario(`A divisão soma ${C.reais(soma)}, mas entrou ${C.reais(mov.valor)}: acerte os valores.`);
    const comp = destino.competencia_air || destino.competencia || String(mov.data).slice(0, 7);
    const ganhos = partes.map((x) => lancarGanhoAirbnb(d, Number(x.imovel_id), { data_recebimento: mov.data, competencia: comp, valor: x.valor, observacoes: obs, movimentacao_id: mov.id }, usuario));
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, imovel_id: ganhos.length === 1 ? ganhos[0].imovel_id : null }, usuario,
      `Destino: Airbnb de ${C.compBr(comp)} (${ganhos.length} imóvel(is))`);
    return mov;
  }
  if (cl === 'reforma') {
    if (mov.tipo !== 'saida') throw new C.ErroUsuario('Uma entrada no extrato não pode ser reforma.');
    const i = destino.imovel_id ? buscar(d, 'imoveis', destino.imovel_id) : null;
    if (!i) throw new C.ErroUsuario('Escolha o imóvel da reforma.');
    const descricao = String(destino.descricao_reforma || obs || '').trim();
    if (!descricao) throw new C.ErroUsuario('Diga o que foi feito na reforma (ex.: piso da cozinha).');
    const r = inserir(d, 'reformas', { imovel_id: i.id, data: mov.data, descricao, valor: mov.valor, fornecedor: '', documento: '', observacoes: obs, movimentacao_id: mov.id }, usuario,
      `Reforma: ${descricao} ${C.reais(mov.valor)} (extrato)`);
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, imovel_id: i.id, reforma_id: r.id }, usuario, `Destino: ${i.nome} · reforma (${descricao})`);
    return mov;
  }
  if ((cl === 'iptu' || cl === 'imposto') && mov.tipo !== 'saida') throw new C.ErroUsuario(`Uma entrada no extrato não pode ser ${cl === 'iptu' ? 'IPTU pago' : 'imposto pago'}.`);
  if (cl === 'iptu') {
    const p = destino.iptu_id ? buscar(d, 'iptus', destino.iptu_id) : null;
    if (!p) throw new Error('Escolha o IPTU (imóvel e ano).');
    const n = Number(destino.iptu_parcela ?? -1);
    const pc = parcelasIptu(d, p).find((x) => x.n === n);
    if (!pc) throw new C.ErroUsuario('Escolha a parcela do IPTU.');
    if (!pc.proprietario) throw new Error(`A ${pc.rotulo} parcela do IPTU ${p.ano} é toda do inquilino (vai no boleto).`);
    if (pc.paga) throw new Error(`A ${pc.rotulo} parcela do IPTU ${p.ano} já está marcada como paga em ${C.dataBr(pc.paga)}.`);
    marcarIptuPago(d, p.id, n, mov.data, usuario);
    const i = buscar(d, 'imoveis', p.imovel_id);
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, imovel_id: p.imovel_id, iptu_id: p.id, iptu_parcela: n }, usuario, `Destino: ${i ? i.nome : ''} · IPTU ${p.ano} ${pc.rotulo}${n ? ' parcela' : ''}`);
    return mov;
  }
  if (cl === 'imposto') {
    const g = destino.guia_imposto_id ? buscar(d, 'guias_impostos', destino.guia_imposto_id) : null;
    if (destino.guia_imposto_id && !g) throw new Error('Guia de imposto não encontrada.');
    if (g) atualizar(d, 'guias_impostos', g.id, { paga_em: mov.data, movimentacao_id: mov.id }, usuario, `Guia ${g.imposto} ${g.periodo} paga em ${C.dataBr(mov.data)} (extrato)`);
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, guia_imposto_id: g ? g.id : null }, usuario, `Destino: imposto${g ? ` ${g.imposto} ${g.periodo}` : ''}`);
    return mov;
  }
  if (cl === 'transferencia') {
    // a outra ponta: a escolhida pelo usuário ou, sem escolha, só a do mesmo id do Pix (pelo valor e pela data nunca liga sozinho)
    const par = destino.par_movimentacao_id ? buscar(d, 'movimentacoes_banco', destino.par_movimentacao_id) : parPeloPix(d, mov);
    if (destino.par_movimentacao_id && !par) throw new Error('A outra movimentação da transferência não foi encontrada.');
    if (par && par.classificacao && par.classificacao !== 'transferencia') throw new Error('A outra ponta da transferência já tem outro destino.');
    if (par && par.par_movimentacao_id && par.par_movimentacao_id !== mov.id) throw new C.ErroUsuario('A outra ponta já está ligada a outra transferência. Desfaça aquele destino antes.');
    if (par && (par.id === mov.id || par.conta_id === mov.conta_id || par.tipo === mov.tipo || par.valor !== mov.valor)) throw new C.ErroUsuario('A outra ponta da transferência precisa ser da outra conta, no sentido contrário e com o mesmo valor.');
    atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, par_movimentacao_id: par ? par.id : null }, usuario, `Destino: transferência entre as contas${par ? ` (${apelidoDaConta(d, mov.conta_id)} ↔ ${apelidoDaConta(d, par.conta_id)})` : ''}`);
    if (par) atualizar(d, 'movimentacoes_banco', par.id, { classificacao: cl, par_movimentacao_id: mov.id, ...carimbo(usuario) }, usuario, 'Destino: transferência entre as contas (outra ponta)');
    return mov;
  }
  if (cl === 'devolucao_inquilino') return registrarDevolucaoAoInquilino(d, mov, destino, base, usuario);
  // tarifa, outro, ignorar
  atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: cl, imovel_id: destino.imovel_id ? Number(destino.imovel_id) : null }, usuario, `Destino: ${CLASSIFICACOES[cl]}`);
  return mov;
}

/**
 * Segundo pagamento de um boleto já pago (Pix e código de barras, ou o mesmo Pix duas vezes): a entrada fica ligada ao boleto como
 * "pagou de novo (a mais)" e soma no recebido; a NF não muda. Ex.: boleto de 10/2026 de R$ 2.000,00 pago e, depois, mais R$ 2.000,00
 * → recebido R$ 4.000,00, NF de R$ 2.000,00; a diferença sai pela "Devolução ao inquilino".
 */
function registrarPagoAMais(d, mov, cb, base, usuario) {
  if (mov.tipo !== 'entrada') throw new C.ErroUsuario('Só uma entrada no extrato pode ser um pagamento a mais de um boleto.');
  const antes = cb.valor_pago || 0;
  const novo = antes + mov.valor;
  const devido = devidoDoPago(cb);
  const c = buscar(d, 'contratos', cb.contrato_id);
  atualizar(d, 'cobrancas', cb.id, { valor_pago: novo, valor_a_mais: (cb.valor_a_mais || 0) + mov.valor }, usuario,
    `Pagou de novo: entraram mais ${C.reais(mov.valor)} em ${C.dataBr(mov.data)} (extrato); recebido ${C.reais(antes)} → ${C.reais(novo)}, devido ${C.reais(devido)}. A NF não muda; a diferença é devolvida ao inquilino (destino "Devolução ao inquilino")`);
  atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: 'boleto', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null, pago_a_mais: true }, usuario,
    `Destino: pagamento a mais do boleto de ${quemDoBoleto(d, cb)}`);
  return { divergente: false, aMais: true, cobranca: cb, antes, novo, devido };
}

/**
 * Devolução ao inquilino do que ele pagou a mais (decisão do dono, 17/11/2026): a saída fica ligada ao boleto e o recebido dele
 * diminui o valor devolvido, de volta ao devido; a NF não muda. Ficar abaixo do devido só com ``destino.abaixoDoDevido`` (sem ele,
 * devolve { abaixoDoDevido, devido, antes, novo } sem gravar, e a tela pergunta). Ex.: recebido R$ 4.000,00 (NF R$ 2.000,00),
 * devolução de R$ 2.000,00 → recebido R$ 2.000,00, NF igual.
 */
function registrarDevolucaoAoInquilino(d, mov, destino, base, usuario) {
  if (mov.tipo !== 'saida') throw new C.ErroUsuario('Uma entrada no extrato não pode ser devolução ao inquilino (dinheiro que voltou para nós é "Devolução de Pix ou estorno").');
  const cb = destino.cobranca_id ? buscar(d, 'cobrancas', destino.cobranca_id) : null;
  if (!cb) throw new C.ErroUsuario('Escolha o boleto que o inquilino pagou a mais.');
  if (!cb.data_pagamento) throw new C.ErroUsuario(`O boleto de ${C.compBr(cb.competencia)} ainda não está pago: só se devolve o que foi recebido. Confirme antes o pagamento dele.`);
  const antes = cb.valor_pago || 0;
  const novo = antes - mov.valor;
  const devido = devidoDoPago(cb);
  if (novo < 0) throw new C.ErroUsuario(`A devolução (${C.reais(mov.valor)}) é maior que o recebido no boleto de ${C.compBr(cb.competencia)} (${C.reais(antes)}). Escolha outro boleto. Nada foi alterado.`);
  if (novo < devido && !destino.abaixoDoDevido) return { abaixoDoDevido: true, cobranca: cb, devido, antes, novo, valor: mov.valor };
  const c = buscar(d, 'contratos', cb.contrato_id);
  atualizar(d, 'cobrancas', cb.id, { valor_pago: novo, valor_devolvido: (cb.valor_devolvido || 0) + mov.valor }, usuario,
    `Devolução ao inquilino de ${C.reais(mov.valor)} em ${C.dataBr(mov.data)} (extrato): recebido ${C.reais(antes)} → ${C.reais(novo)}, devido ${C.reais(devido)}${novo < devido ? ' (fica ABAIXO do devido: confirmado pelo usuário)' : ''}. A NF não muda`);
  atualizar(d, 'movimentacoes_banco', mov.id, { ...base, classificacao: 'devolucao_inquilino', cobranca_id: cb.id, imovel_id: c ? c.imovel_id : null }, usuario,
    `Destino: devolução ao inquilino ${quemDoBoleto(d, cb)}`);
  return { devolvido: true, cobranca: cb, antes, novo, devido };
}

/** Arquivos (comprovantes) desta movimentação ou pagamento, com escopo e id de pasta: [{ escopo, id, nome }]. */
export function arquivosDaMovimentacao(d, x) {
  const out = [];
  const p = pastaDoComprovante(d, x);
  const c = pastaContador(d, x);
  if (p && x.comprovante) out.push({ ...p, nome: x.comprovante });
  if (c && x.comprovante_contador) out.push({ ...c, nome: x.comprovante_contador });
  return out;
}

/**
 * Desfaz o destino: a conta criada por ela é excluída (a só ligada perde o vínculo), a parcela do IPTU volta a em aberto, a guia perde a
 * data, a transferência solta o par. Boleto: Error (desfaça o pagamento na tela Boletos: estornarPagamento limpa os dois lados).
 * Devolve { arquivos: [{ escopo, id, nome }] } dos comprovantes que ficaram sem uso (a tela apaga via alterarApagandoAnexos).
 */
export function desvincularMovimentacao(d, movId, usuario) {
  const mov = exigirMov(d, movId);
  if (!mov.classificacao) return { arquivos: [] };
  if (mov.classificacao === 'boleto' && !mov.pago_a_mais) throw new Error("Desfaça o pagamento do boleto na tela Boletos (botão 'Desfazer pagamento').");
  const arquivos = arquivosDaMovimentacao(d, mov);
  const cb = mov.cobranca_id ? buscar(d, 'cobrancas', mov.cobranca_id) : null;
  if (cb && cb.data_pagamento && mov.classificacao === 'boleto') {
    // pagamento a mais desfeito: sai do recebido; com devolução ligada ao boleto, desfaça antes a devolução
    if ((d.movimentacoes_banco || []).some((x) => x.classificacao === 'devolucao_inquilino' && x.cobranca_id === cb.id)) throw new C.ErroUsuario(`O boleto de ${C.compBr(cb.competencia)} tem devolução ao inquilino ligada: desfaça antes o destino da devolução.`);
    const novo = (cb.valor_pago || 0) - mov.valor;
    atualizar(d, 'cobrancas', cb.id, { valor_pago: novo, valor_a_mais: Math.max(0, (cb.valor_a_mais || 0) - mov.valor) || null }, usuario,
      `Pagamento a mais desfeito: recebido ${C.reais(cb.valor_pago || 0)} → ${C.reais(novo)}`);
  }
  if (cb && cb.data_pagamento && mov.classificacao === 'devolucao_inquilino') {
    const novo = (cb.valor_pago || 0) + mov.valor;
    atualizar(d, 'cobrancas', cb.id, { valor_pago: novo, valor_devolvido: Math.max(0, (cb.valor_devolvido || 0) - mov.valor) || null }, usuario,
      `Devolução ao inquilino desfeita: recebido ${C.reais(cb.valor_pago || 0)} → ${C.reais(novo)}`);
  }
  if (mov.despesa_id) {
    const de = buscar(d, 'despesas', mov.despesa_id);
    if (de && de.pagamento_banco_id) throw new Error('Esta conta foi paga pelo banco; o destino não pode ser desfeito.');
    if (de && mov.despesa_criada) excluir(d, 'despesas', de.id, usuario, 'Conta excluída (destino da movimentação desfeito)');
    else if (de) atualizar(d, 'despesas', de.id, { movimentacao_id: null, comprovante: null }, usuario, 'Conta solta da movimentação do extrato');
  }
  if (mov.classificacao === 'airbnb') {
    const ganhos = (d.ganhos_airbnb || []).filter((x) => x.movimentacao_id === mov.id);
    for (const g of ganhos) {
      const nf = d.avulsas.find((a) => a.airbnb_competencia === g.competencia);
      if (nf && d.faturas.some((f) => f.origem_tipo === 'avulsa' && f.origem_id === nf.id && f.situacao === 'Emitida')) throw new Error(`A NF do Airbnb de ${C.compBr(g.competencia)} já foi numerada: o destino não pode ser desfeito.`);
    }
    for (const g of ganhos) excluir(d, 'ganhos_airbnb', g.id, usuario, 'Ganho do Airbnb excluído (destino da movimentação desfeito)');
  }
  if (mov.reforma_id && buscar(d, 'reformas', mov.reforma_id)) excluir(d, 'reformas', mov.reforma_id, usuario, 'Reforma excluída (destino da movimentação desfeito)');
  if (mov.iptu_id && mov.iptu_parcela !== null && buscar(d, 'iptus', mov.iptu_id)) marcarIptuPago(d, mov.iptu_id, mov.iptu_parcela, '', usuario, { peloBanco: true });
  if (mov.guia_imposto_id && buscar(d, 'guias_impostos', mov.guia_imposto_id)) atualizar(d, 'guias_impostos', mov.guia_imposto_id, { paga_em: null, movimentacao_id: null }, usuario, 'Guia solta da movimentação do extrato');
  if (mov.par_movimentacao_id) {
    const par = buscar(d, 'movimentacoes_banco', mov.par_movimentacao_id);
    if (par) atualizar(d, 'movimentacoes_banco', par.id, { classificacao: null, par_movimentacao_id: null, classificada_em: null, classificada_por: null, comprovante: null, comprovante_contador: null, comprovante_origem: null }, usuario, 'Transferência desfeita (outra ponta)');
  }
  atualizar(d, 'movimentacoes_banco', mov.id, { ...CAMPOS_DESTINO, observacoes: mov.observacoes || '' }, usuario, 'Destino da movimentação desfeito');
  return { arquivos };
}

// --------------------------------------------------------------------------
// Comprovantes
// --------------------------------------------------------------------------
/**
 * O registro irmão, que é o mesmo dinheiro e divide o mesmo comprovante: do pagamento pelo banco, a movimentação do extrato que o
 * confirmou (e vice-versa); de uma ponta da transferência entre as nossas contas, a outra ponta. null se não há.
 */
export function irmaoDoComprovante(d, x, tabela = 'movimentacoes_banco') {
  if (tabela === 'pagamentos_banco') return x.movimentacao_id && buscar(d, 'movimentacoes_banco', x.movimentacao_id) ? { tabela: 'movimentacoes_banco', x: buscar(d, 'movimentacoes_banco', x.movimentacao_id) } : null;
  if (x.pagamento_banco_id && buscar(d, 'pagamentos_banco', x.pagamento_banco_id)) return { tabela: 'pagamentos_banco', x: buscar(d, 'pagamentos_banco', x.pagamento_banco_id) };
  if (x.classificacao === 'transferencia' && x.par_movimentacao_id && buscar(d, 'movimentacoes_banco', x.par_movimentacao_id)) return { tabela: 'movimentacoes_banco', x: buscar(d, 'movimentacoes_banco', x.par_movimentacao_id) };
  return null;
}

/**
 * Registra o(s) PDF(s) guardado(s): na pasta do imóvel (comprovante) e/ou na do contador (comprovante_contador). origem: banco | ponte | manual.
 * Um comprovante só para o mesmo dinheiro: o nome vai também para a conta lançada (despesas.comprovante) e para o irmão
 * (pagamento pelo banco ↔ movimentação do extrato que o confirmou; as duas pontas da transferência), que estão na mesma pasta.
 */
export function registrarComprovante(d, movId, { nome_arquivo = null, comprovante = null, comprovante_contador = null, origem = 'banco' } = {}, usuario, tabela = 'movimentacoes_banco') {
  const x = buscar(d, tabela, movId);
  if (!x) throw new Error('Movimentação não encontrada.');
  if (!comprovante && !comprovante_contador) throw new Error('Informe o nome do arquivo do comprovante.');
  const dados = { comprovante: comprovante || x.comprovante || null, comprovante_contador: comprovante_contador || x.comprovante_contador || null, comprovante_origem: origem, nome_arquivo: nome_arquivo || x.nome_arquivo || null };
  atualizar(d, tabela, x.id, dados, usuario, `Comprovante guardado: ${comprovante || comprovante_contador}`);
  if (x.despesa_id && buscar(d, 'despesas', x.despesa_id)) atualizar(d, 'despesas', x.despesa_id, { comprovante: dados.comprovante || dados.comprovante_contador }, usuario, tabela === 'pagamentos_banco' ? 'Comprovante da conta (pagamento pelo banco)' : 'Comprovante da conta (extrato)');
  const irmao = irmaoDoComprovante(d, x, tabela);
  if (irmao && (irmao.x.comprovante !== dados.comprovante || irmao.x.comprovante_contador !== dados.comprovante_contador)) {
    atualizar(d, irmao.tabela, irmao.x.id, dados, usuario, `Comprovante guardado: ${comprovante || comprovante_contador} (o mesmo do ${tabela === 'pagamentos_banco' ? 'pagamento pelo banco' : irmao.tabela === 'pagamentos_banco' ? 'extrato' : 'outra ponta da transferência'})`);
    if (irmao.x.despesa_id && irmao.x.despesa_id !== x.despesa_id && buscar(d, 'despesas', irmao.x.despesa_id)) atualizar(d, 'despesas', irmao.x.despesa_id, { comprovante: dados.comprovante || dados.comprovante_contador }, usuario, 'Comprovante da conta');
  }
  return x;
}

/** Tira o registro dos comprovantes (a tela apaga os arquivos via alterarApagandoAnexos). Devolve os arquivos que ficaram sem uso. */
export function removerComprovante(d, movId, usuario, tabela = 'movimentacoes_banco') {
  const x = buscar(d, tabela, movId);
  if (!x) throw new Error('Movimentação não encontrada.');
  const arquivos = arquivosDaMovimentacao(d, x);
  atualizar(d, tabela, x.id, { comprovante: null, comprovante_contador: null, comprovante_origem: null }, usuario, 'Comprovante removido');
  if (x.despesa_id && buscar(d, 'despesas', x.despesa_id)) atualizar(d, 'despesas', x.despesa_id, { comprovante: null }, usuario, 'Comprovante da conta removido');
  return { arquivos };
}

// --------------------------------------------------------------------------
// Pagamentos pelo banco (nunca automáticos: estas funções só preparam e registram; quem envia é a tela, quem aprova é o app do C6)
// --------------------------------------------------------------------------
/** Só dígitos; aceita 44 (código de barras), 47 (linha digitável de boleto) ou 48 (arrecadação/concessionária). */
export function validarCodigoBarras(texto) {
  const dig = String(texto || '').replace(/\D/g, '');
  if (!dig) throw new C.ErroUsuario('Informe o código de barras ou a linha digitável.');
  if (![44, 47, 48].includes(dig.length)) throw new C.ErroUsuario(`Código de barras com ${dig.length} dígitos: esperava 44, 47 ou 48 (44 é o código de barras, 47 a linha digitável do boleto e 48 a de conta de consumo).`);
  return dig;
}

/** Código de barras de 44 dígitos a partir da linha digitável (47 boleto / 48 arrecadação); 44 volta como está (c6-comum, igual à ponte). */
export const codigoDeBarras = (texto) => K.codigoDeBarrasDaLinha(validarCodigoBarras(texto));

/** Código do pagamento para comparar: código de barras só com os dígitos; chave Pix e copia e cola sem espaços nas pontas e em minúsculas. */
const conteudoComparavel = (t) => { const s = String(t || '').trim(); return /^[\d .\-]+$/.test(s) ? s.replace(/\D/g, '') : s.toLowerCase(); };
const mesmoConteudo = (a, b) => conteudoComparavel(a) === conteudoComparavel(b);

const pagamentosAtivos = (d) => (d.pagamentos_banco || []).filter((p) => !['cancelado', 'erro'].includes(p.situacao));

/** O que vai no ``content`` do C6: código de barras (44), Pix copia e cola ou chave Pix. */
export function conteudoDoPagamento(p) {
  if (p.forma === 'boleto') return codigoDeBarras(p.codigo_barras);
  const t = String(p.pix_copia_cola || p.chave_pix || '').trim();
  if (!t) throw new Error('Informe o Pix copia e cola ou a chave Pix.');
  return t;
}

/** Item no formato de ``POST /v1/schedule_payments/decode`` ({ content, amount, description, transaction_date }). */
export function itemC6(d, p) {
  const i = p.imovel_id ? buscar(d, 'imoveis', p.imovel_id) : null;
  const descricao = (p.descricao || `${i ? `${i.nome} ` : ''}${p.tipo_conta || ''} ${p.competencia ? C.compBr(p.competencia) : ''} ${p.referencia || ''}`).replace(/\s+/g, ' ').trim();
  return { content: conteudoDoPagamento(p), amount: reaisParaC6(p.valor), description: nomeSemAcento(descricao).slice(0, 100), transaction_date: p.data_pagamento || hoje() };
}

function validarPagamento(d, dados) {
  const conf = cfg(d);
  if (!conf.permitir_pagamentos) throw new Error('Os pagamentos pelo banco estão desligados em Sistema → Banco → Banco: conciliação e pagamentos.');
  exigirConta(d, dados.conta_id);
  if (!contasConfiguradas(d).some((c) => c.id === dados.conta_id)) throw new C.ErroUsuario('Esta conta é de outro banco (só extrato por arquivo): o pagamento pelo banco sai só por uma conta do C6.');
  if (!(Number(dados.valor) > 0)) throw new Error('Informe o valor a pagar.');
  if (conf.limite_pagamento > 0 && dados.valor > conf.limite_pagamento) throw new C.ErroUsuario(`O valor (${C.reais(dados.valor)}) passa do limite por pagamento (${C.reais(conf.limite_pagamento)}) definido em Sistema → Banco → Banco: conciliação e pagamentos.`);
  if (dados.imovel_id && !buscar(d, 'imoveis', dados.imovel_id)) throw new Error('Imóvel não encontrado.');
  if (!['boleto', 'pix'].includes(dados.forma)) throw new Error('Escolha a forma: boleto (código de barras) ou Pix.');
  const content = conteudoDoPagamento(dados);
  // repetido: mesma conta, código e valor ainda por pagar (rascunho incluído) ou já pago no MESMO mês; o pago de outro mês é o
  // recorrente (ex.: R$ 200 todo mês para a mesma chave Pix), que vale
  const comp = dados.competencia || String(dados.data_pagamento || hoje()).slice(0, 7);
  const igual = pagamentosAtivos(d).find((p) => p.conta_id === dados.conta_id && p.valor === dados.valor && mesmoConteudo(p.content, content)
    && (p.situacao !== 'pago' || p.competencia === comp));
  if (igual) throw new C.ErroUsuario(`Já existe um pagamento igual (mesma conta, mesmo código e mesmo valor) ${igual.situacao === 'pago' ? `pago em ${C.dataBr(igual.pago_em)}` : igual.situacao === 'rascunho' ? 'preparado' : 'enviado'} (${C.compBr(igual.competencia)}). Se for outro pagamento, mude o mês de referência.`);
  if (dados.origem && dados.origem.tipo === 'despesa') { const de = buscar(d, 'despesas', dados.origem.id); if (!de) throw new Error('Conta do imóvel não encontrada.'); if (de.pagamento_banco_id && pagamentosAtivos(d).some((p) => p.id === de.pagamento_banco_id)) throw new Error('Esta conta já tem um pagamento pelo banco.'); }
  if (dados.origem && dados.origem.tipo === 'iptu') {
    const p = buscar(d, 'iptus', dados.origem.id);
    const pc = p && parcelasIptu(d, p).find((x) => x.n === Number(dados.origem.n));
    if (!pc) throw new Error('Parcela do IPTU não encontrada.');
    if (pc.paga) throw new Error(`A ${pc.rotulo} parcela do IPTU ${p.ano} já está paga.`);
  }
  if (dados.origem && dados.origem.tipo === 'avulso' && dados.imovel_id && tiposDespesa(d).includes(dados.tipo_conta)) {
    const { tipos } = contasPermitidas(d, Number(dados.imovel_id), dados.competencia || hoje().slice(0, 7));
    if (!tipos.includes(dados.tipo_conta)) throw new Error(`Em ${C.compBr(dados.competencia || hoje().slice(0, 7))} o inquilino paga ${dados.tipo_conta}, conforme o contrato. Só entram contas que são nossas.`);
  }
  return content;
}

/**
 * Prepara pagamentos (situação 'rascunho'; nada é enviado). ``itens``: [{ conta_id, imovel_id, origem: { tipo: 'despesa'|'iptu'|'guia_imposto'|'avulso', id, n },
 * tipo_conta, competencia, forma: 'boleto'|'pix', codigo_barras | pix_copia_cola | chave_pix, beneficiario: { nome, documento }, valor (centavos),
 * vencimento, data_pagamento, descricao }]. Cada registro já traz ``content``, ``amount`` (reais), ``description`` (≤100) e ``transaction_date`` do C6.
 * Tudo ou nada: um item inválido lança antes de gravar qualquer um.
 */
export function prepararPagamentos(d, itens, usuario) {
  const prontos = (itens || []).map((x) => {
    const dados = { ...x, conta_id: x.conta_id || (x.imovel_id ? contaSugeridaDoImovel(d, x.imovel_id) : cfg(d).conta_padrao_id), valor: Number(x.valor), forma: x.forma || (x.codigo_barras ? 'boleto' : 'pix') };
    const content = validarPagamento(d, dados);
    return { dados, content };
  });
  // o mesmo pagamento duas vezes no mesmo pedido também é repetido
  prontos.forEach((a, i) => { if (prontos.some((b, j) => j < i && b.dados.conta_id === a.dados.conta_id && b.dados.valor === a.dados.valor && mesmoConteudo(b.content, a.content))) throw new C.ErroUsuario(`O pagamento de ${C.reais(a.dados.valor)} aparece duas vezes (mesmo código e valor). Tire um deles.`); });
  if (!prontos.length) throw new Error('Nenhum pagamento para preparar.');
  return prontos.map(({ dados, content }) => {
    const i = dados.imovel_id ? buscar(d, 'imoveis', dados.imovel_id) : null;
    const origem = dados.origem || { tipo: 'avulso', id: null, n: null };
    const de = origem.tipo === 'despesa' ? buscar(d, 'despesas', origem.id) : null;
    const comp = dados.competencia || (de && de.competencia) || hoje().slice(0, 7);
    const p = inserir(d, 'pagamentos_banco', {
      conta_id: dados.conta_id, imovel_id: dados.imovel_id ? Number(dados.imovel_id) : (de ? de.imovel_id : null), origem: { tipo: origem.tipo, id: origem.id ?? null, n: origem.n ?? null },
      tipo_conta: dados.tipo_conta || (de && de.tipo) || (origem.tipo === 'iptu' ? 'IPTU' : origem.tipo === 'guia_imposto' ? 'Imposto' : 'Outra'), competencia: comp,
      forma: dados.forma, codigo_barras: dados.forma === 'boleto' ? validarCodigoBarras(dados.codigo_barras) : null, chave_pix: dados.chave_pix || null, pix_copia_cola: dados.pix_copia_cola || null,
      beneficiario: { nome: (dados.beneficiario && dados.beneficiario.nome) || '', documento: (dados.beneficiario && dados.beneficiario.documento) || '' },
      valor: dados.valor, vencimento: dados.vencimento || null, data_pagamento: dados.data_pagamento || hoje(), descricao: dados.descricao || '',
      content, amount: reaisParaC6(dados.valor), transaction_date: dados.data_pagamento || hoje(),
      situacao: 'rascunho', criado_por: usuario, criado_em: new Date().toISOString(), aprovado_por: null, aprovado_em: null, enviado_em: null, grupo_id: null, id_externo: null,
      referencia: null, pago_em: null, erro: null, movimentacao_id: null, despesa_id: de ? de.id : null, comprovante: null, comprovante_contador: null,
    }, usuario, `Pagamento preparado: ${i ? `${i.nome} · ` : ''}${dados.tipo_conta || ''} ${C.compBr(comp)} de ${C.reais(dados.valor)} pela conta ${apelidoDaConta(d, dados.conta_id)}`);
    atualizar(d, 'pagamentos_banco', p.id, { referencia: `erp-${p.id}`, description: itemC6(d, { ...p, referencia: `erp-${p.id}` }).description }, usuario, 'Referência do pagamento');
    return p;
  });
}

function exigirPagamento(d, pagId) {
  const p = buscar(d, 'pagamentos_banco', pagId);
  if (!p) throw new Error('Pagamento não encontrado.');
  return p;
}

/**
 * Muda a situação de um pagamento (respeitando as transições). Ao virar 'pago': a conta do imóvel é marcada paga (data_pagamento = pago_em,
 * pagamento_banco_id), criada se a origem é avulsa; parcela do IPTU marcada; guia ganha paga_em.
 */
export function atualizarPagamento(d, pagId, { situacao, pago_em = null, erro = null, id_externo = undefined, grupo_id = undefined, beneficiario = undefined, vencimento = undefined }, usuario) {
  const p = exigirPagamento(d, pagId);
  if (!SITUACOES_PAGAMENTO[situacao]) throw new Error(`Situação desconhecida: ${situacao}`);
  const dados = {};
  if (id_externo !== undefined) dados.id_externo = id_externo;
  if (grupo_id !== undefined) dados.grupo_id = grupo_id;
  if (beneficiario !== undefined && beneficiario) dados.beneficiario = { ...(p.beneficiario || {}), ...beneficiario };
  if (vencimento !== undefined && vencimento) dados.vencimento = dataDe(vencimento);
  if (situacao !== p.situacao) {
    if (!TRANSICOES[p.situacao].includes(situacao)) throw new Error(`Um pagamento "${SITUACOES_PAGAMENTO[p.situacao]}" não pode passar a "${SITUACOES_PAGAMENTO[situacao]}".`);
    dados.situacao = situacao;
    dados.erro = situacao === 'erro' ? (erro || 'Erro no banco') : null;
    if (situacao === 'agendado' && !p.enviado_em) dados.enviado_em = new Date().toISOString();
    if (situacao === 'pago') dados.pago_em = dataDe(pago_em) || hoje();
  } else if (erro && situacao === 'erro') dados.erro = erro;
  const i = p.imovel_id ? buscar(d, 'imoveis', p.imovel_id) : null;
  const rotulo = `${i ? `${i.nome} · ` : ''}${p.tipo_conta} ${C.compBr(p.competencia)} de ${C.reais(p.valor)}`;
  atualizar(d, 'pagamentos_banco', p.id, dados, usuario, `Pagamento ${rotulo}: ${SITUACOES_PAGAMENTO[situacao].toLowerCase()}${dados.erro ? ` (${dados.erro})` : ''}`);
  if (dados.situacao === 'pago') efeitosDoPagamento(d, p, dados.pago_em, usuario);
  return p;
}

function efeitosDoPagamento(d, p, pagoEm, usuario) {
  const o = p.origem || {};
  if (o.tipo === 'despesa' && buscar(d, 'despesas', o.id)) {
    atualizar(d, 'despesas', o.id, { data_pagamento: pagoEm, pagamento_banco_id: p.id, comprovante: p.comprovante || buscar(d, 'despesas', o.id).comprovante || null }, usuario, `Conta paga pelo banco em ${C.dataBr(pagoEm)}`);
    atualizar(d, 'pagamentos_banco', p.id, { despesa_id: o.id }, usuario, 'Conta do imóvel ligada');
  } else if (o.tipo === 'avulso' && p.imovel_id && tiposDespesa(d).includes(p.tipo_conta)) {
    const [de] = lancarDespesas(d, p.imovel_id, p.competencia, [{ tipo: p.tipo_conta, valor: p.valor, data_pagamento: pagoEm, observacoes: `Paga pelo banco (${apelidoDaConta(d, p.conta_id)})` }], usuario);
    atualizar(d, 'despesas', de.id, { pagamento_banco_id: p.id, comprovante: p.comprovante || null }, usuario, 'Conta paga pelo banco');
    atualizar(d, 'pagamentos_banco', p.id, { despesa_id: de.id }, usuario, 'Conta do imóvel criada');
  } else if (o.tipo === 'iptu' && buscar(d, 'iptus', o.id)) {
    const pc = parcelasIptu(d, buscar(d, 'iptus', o.id)).find((x) => x.n === Number(o.n));
    if (pc && !pc.paga) marcarIptuPago(d, o.id, Number(o.n), pagoEm, usuario);
  } else if (o.tipo === 'guia_imposto' && buscar(d, 'guias_impostos', o.id)) {
    atualizar(d, 'guias_impostos', o.id, { paga_em: pagoEm, pagamento_banco_id: p.id }, usuario, `Guia paga pelo banco em ${C.dataBr(pagoEm)}`);
  }
}

/**
 * Administrador conferiu e aprovou no sistema, no mesmo passo em que envia o lote ("Aprovar e enviar" na tela; a outra confirmação
 * é no app do C6). Só de 'rascunho'. Fica 'aguardando_aprovacao' só se o envio ao banco falhar logo depois. Devolve o pagamento.
 */
export function aprovarPagamento(d, pagId, aprovador) {
  const p = exigirPagamento(d, pagId);
  if (!cfg(d).permitir_pagamentos) throw new Error('Os pagamentos pelo banco estão desligados em Sistema → Banco → Banco: conciliação e pagamentos.');
  if (p.situacao !== 'rascunho') throw new Error(`Este pagamento está "${SITUACOES_PAGAMENTO[p.situacao]}" e não pode ser aprovado de novo.`);
  atualizar(d, 'pagamentos_banco', p.id, { situacao: 'aguardando_aprovacao', aprovado_por: aprovador, aprovado_em: new Date().toISOString() }, aprovador,
    `Pagamento de ${C.reais(p.valor)} a ${(p.beneficiario && p.beneficiario.nome) || p.tipo_conta} aprovado por ${aprovador}`);
  return p;
}

/**
 * Casa os itens que o banco devolveu (``items[]`` do grupo) com os pagamentos, na ordem de ``pags``: [item | null]. Primeiro pelo id
 * do item já guardado (``id_externo``), depois pelo código + valor e, por fim, pela ordem (se nenhum pagamento tem aquele código).
 * Usado ao ler os códigos (tela) e ao registrar o lote enviado.
 */
export function casarItensDoGrupo(pags, itensC6) {
  const itens = [...(itensC6 || [])];
  const usados = new Set();
  const valorDe = (it) => { try { return centavosDoC6(it.amount); } catch { return null; } };
  return pags.map((p, k) => {
    let idx = p.id_externo ? itens.findIndex((it, j) => !usados.has(j) && String(it.id) === String(p.id_externo)) : -1;
    // o banco pode devolver o código em outro formato (chave Pix em maiúsculas, linha digitável com pontos): compara normalizado
    if (idx < 0) idx = itens.findIndex((it, j) => !usados.has(j) && mesmoConteudo(it.content, p.content) && (it.amount === undefined || valorDe(it) === p.valor));
    // pela ordem só se nenhum pagamento tem aquele código e o valor bate (nunca troca o item de R$ 200 com o de R$ 100)
    if (idx < 0 && itens[k] && !usados.has(k) && !pags.some((q) => mesmoConteudo(q.content, itens[k].content)) && (itens[k].amount === undefined || valorDe(itens[k]) === p.valor)) idx = k;
    if (idx < 0) return null;
    usados.add(idx);
    return itens[idx];
  });
}

/**
 * Registra o lote enviado ao C6 (``POST /decode`` + ``GET /{group_id}/items``). ``ids``: pagamentos do lote, na ordem enviada; ``itensC6``:
 * ``items[]`` ({ id, status, error_message, beneficiary_name, due_date, content, amount… }). Casa cada item pelo content+amount (ou pela ordem).
 * READ_DATA/SCHEDULED/PROCESSING → agendado · PROCESSED → pago · DECODE_ERROR/ERROR → erro · SCHEDULING_CANCELLED → cancelado.
 */
export function registrarGrupoEnviado(d, ids, grupoId, itensC6, usuario) {
  const pags = (ids || []).map((id) => exigirPagamento(d, id));
  const casados = casarItensDoGrupo(pags, itensC6);
  const out = [];
  pags.forEach((p, k) => {
    const item = casados[k];
    const situacao = item ? SITUACAO_C6[item.status] || 'agendado' : 'agendado';
    atualizarPagamento(d, p.id, { situacao, erro: erroDoItemC6(item), id_externo: item ? item.id : p.id_externo, grupo_id: grupoId,
      beneficiario: item && item.beneficiary_name ? { nome: item.beneficiary_name } : undefined, vencimento: item ? item.due_date : undefined, pago_em: situacao === 'pago' ? (item.transaction_date || hoje()) : null }, usuario);
    out.push(p);
  });
  return out;
}

/** Situações do item no C6 depois do envio para aprovação (o banco já tem o pagamento na fila do app). */
const ENVIADO_C6 = ['SCHEDULED', 'PROCESSING', 'PROCESSED', 'SCHEDULING_CANCELLED'];

/**
 * Antes de "Aprovar e enviar" (de novo): o que o banco tem de cada pagamento do lote. ``prontos``: lidos (READ_DATA), vão no envio;
 * ``jaNoBanco``: já enviados (a resposta do envio anterior se perdeu), só se registram (registrarGrupoEnviado); ``comErro``: itens do
 * grupo com erro de leitura, que saem do lote.
 */
export function separarParaEnvio(pags, itensC6) {
  const casados = casarItensDoGrupo(pags, itensC6);
  return {
    prontos: pags.filter((p, k) => casados[k] && casados[k].status === 'READ_DATA'),
    jaNoBanco: pags.filter((p, k) => casados[k] && ENVIADO_C6.includes(casados[k].status)),
    comErro: (itensC6 || []).filter((it) => it.status !== 'READ_DATA' && !ENVIADO_C6.includes(it.status)),
  };
}

/**
 * Atualiza as situações pelos ``items[]`` do grupo (casa por id_externo = item.id). Devolve os pagamentos que mudaram. Item só lido
 * (READ_DATA) não muda nada: aprovado aqui com o envio pendente continua esperando o "Aprovar e enviar".
 */
export function atualizarSituacaoPagamentos(d, itensC6, usuario) {
  const mudados = [];
  for (const it of itensC6 || []) {
    const p = (d.pagamentos_banco || []).find((x) => x.id_externo && String(x.id_externo) === String(it.id));
    if (!p || it.status === 'READ_DATA') continue;
    const situacao = SITUACAO_C6[it.status];
    if (!situacao || situacao === p.situacao || !TRANSICOES[p.situacao].includes(situacao)) continue;
    atualizarPagamento(d, p.id, { situacao, erro: erroDoItemC6(it), pago_em: situacao === 'pago' ? (it.transaction_date || hoje()) : null, beneficiario: it.beneficiary_name ? { nome: it.beneficiary_name } : undefined }, usuario);
    mudados.push(p);
  }
  return mudados;
}

/**
 * A saída do extrato confirma o pagamento: pagamento vira 'pago' em mov.data (com os efeitos na conta do imóvel/IPTU/guia) e a movimentação fica
 * classificada pela origem do pagamento, ligada a ele e à conta criada.
 */
export function marcarPagoPeloExtrato(d, pagamentoId, movId, usuario) {
  const p = exigirPagamento(d, pagamentoId);
  const mov = exigirMov(d, movId);
  if (mov.tipo !== 'saida') throw new Error('Só uma saída do extrato confirma um pagamento.');
  if (mov.classificacao) throw new Error('Esta movimentação já tem destino. Desfaça antes.');
  if (p.movimentacao_id && p.movimentacao_id !== mov.id) throw new Error('Este pagamento já foi confirmado por outra movimentação do extrato.');
  if (['cancelado'].includes(p.situacao)) throw new Error('Este pagamento está cancelado.');
  if (p.valor !== mov.valor) throw new Error(`O valor da movimentação (${C.reais(mov.valor)}) é diferente do pagamento (${C.reais(p.valor)}).`);
  if (p.situacao !== 'pago') atualizarPagamento(d, p.id, { situacao: 'pago', pago_em: mov.data }, usuario);
  const atual = buscar(d, 'pagamentos_banco', p.id);
  atualizar(d, 'pagamentos_banco', p.id, { movimentacao_id: mov.id }, usuario, 'Pagamento confirmado pelo extrato');
  const o = atual.origem || {};
  atualizar(d, 'movimentacoes_banco', mov.id, { classificacao: classificacaoDaOrigem(o), imovel_id: atual.imovel_id || null, pagamento_banco_id: atual.id,
    despesa_id: atual.despesa_id || null, iptu_id: o.tipo === 'iptu' ? o.id : null, iptu_parcela: o.tipo === 'iptu' ? Number(o.n) : null, guia_imposto_id: o.tipo === 'guia_imposto' ? o.id : null,
    comprovante: mov.comprovante || atual.comprovante || null, comprovante_contador: mov.comprovante_contador || atual.comprovante_contador || null, ...carimbo(usuario) },
  usuario, `Destino: pagamento pelo banco nº ${atual.id} (${atual.tipo_conta} ${C.compBr(atual.competencia)})`);
  if (atual.despesa_id && buscar(d, 'despesas', atual.despesa_id)) atualizar(d, 'despesas', atual.despesa_id, { movimentacao_id: mov.id }, usuario, 'Conta ligada à movimentação do extrato');
  return atual;
}

/** Cancela um pagamento: só rascunho, aguardando aprovação ou erro. Agendado: só com ``{ noBanco: true }`` (depois de excluído do lote no C6). */
export function cancelarPagamento(d, pagId, usuario, { noBanco = false, motivo = '' } = {}) {
  const p = exigirPagamento(d, pagId);
  if (p.situacao === 'pago') throw new Error('Este pagamento já foi pago; não dá para cancelar.');
  if (p.situacao === 'cancelado') return p;
  if (p.situacao === 'agendado' && !noBanco) throw new Error('Este pagamento já foi enviado ao banco: cancele o item no lote do C6 (ou no app) antes de cancelar aqui.');
  atualizar(d, 'pagamentos_banco', p.id, { situacao: 'cancelado', erro: motivo || null }, usuario, `Pagamento de ${C.reais(p.valor)} cancelado${motivo ? `: ${motivo}` : ''}`);
  return p;
}

// --------------------------------------------------------------------------
// Configuração (fase 2)
// --------------------------------------------------------------------------
/** Grava os campos da fase 2 em config_banco (nunca a senha da ponte) e registra no histórico. */
export function salvarConfigBanco2(d, campos, usuario) {
  const permitidos = Object.keys(CONFIG_BANCO_FASE2).filter((k) => k !== 'ultima_importacao');
  const novos = {};
  for (const k of permitidos) if (campos[k] !== undefined) novos[k] = campos[k];
  if (novos.limite_pagamento !== undefined) novos.limite_pagamento = Math.max(0, Number(novos.limite_pagamento) || 0);
  if (novos.pasta_contador !== undefined) novos.pasta_contador = nomeSemAcento(novos.pasta_contador) || '_Contador';
  if (novos.modelo_nome_comprovante !== undefined && !String(novos.modelo_nome_comprovante).includes('{')) throw new Error('O modelo do nome precisa de pelo menos um campo entre chaves, ex.: {data} {empresa} {imovel} {tipo} {valor}.');
  d.config_banco = { ...(d.config_banco || {}), ...novos };
  registrar(d, usuario, 'Alteração', 'banco', null, 'Configuração do banco (extrato, comprovantes e pagamentos) alterada', novos);
  return d.config_banco;
}

// --------------------------------------------------------------------------
// Texto do destino de uma movimentação (planilha do contador, D10)
// --------------------------------------------------------------------------
/** Nome curto de cada destino, para planilhas e textos (a tela usa o seu). */
export const DESTINO_CURTO = { boleto: 'Aluguel recebido', airbnb: 'Airbnb', reforma: 'Reforma', conta_imovel: 'Conta do imóvel', iptu: 'IPTU', imposto: 'Imposto da empresa', tarifa: 'Tarifa do banco', transferencia: 'Transferência entre contas', devolucao: 'Devolução / estorno', devolucao_inquilino: 'Devolução ao inquilino', outro: 'Outro', ignorar: 'Não é nosso' };

/**
 * Descreve o destino dado a uma movimentação em texto puro. Ex.: "Conta do imóvel · Loja 1 · Água de 09/2026",
 * "Aluguel recebido · boleto 09/2026 · Maria Exemplo", "" (sem destino).
 */
export function descreverDestino(d, m) {
  if (!m.classificacao) return '';
  const partes = [DESTINO_CURTO[m.classificacao] || m.classificacao];
  const i = m.imovel_id ? buscar(d, 'imoveis', m.imovel_id) : null;
  if (i) partes.push(i.nome);
  const desp = m.despesa_id ? buscar(d, 'despesas', m.despesa_id) : null;
  if (desp) partes.push(`${desp.tipo} de ${C.compBr(desp.competencia)}`);
  const cb = m.cobranca_id ? buscar(d, 'cobrancas', m.cobranca_id) : null;
  if (cb) { const c = buscar(d, 'contratos', cb.contrato_id); partes.push(`boleto ${C.compBr(cb.competencia)}${c ? ` · ${c.inquilino_nome}` : ''}${m.pago_a_mais ? ' · pagou de novo (a mais)' : ''}`); }
  const p = m.iptu_id ? buscar(d, 'iptus', m.iptu_id) : null;
  if (p) partes.push(`IPTU ${p.ano}${m.iptu_parcela ? ` parcela ${m.iptu_parcela}` : ''}`);
  const g = m.guia_imposto_id ? buscar(d, 'guias_impostos', m.guia_imposto_id) : null;
  if (g) partes.push(`${g.imposto} ${g.periodo}`);
  const ref = m.reforma_id ? buscar(d, 'reformas', m.reforma_id) : null;
  if (ref) partes.push(ref.descricao || 'reforma');
  if (m.observacoes) partes.push(m.observacoes);
  return partes.join(' · ');
}
