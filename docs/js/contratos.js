// Contratos de locação gerados a partir de modelos de texto preenchidos pelo cadastro.
// Saída: HTML (imprimir / salvar em PDF) e .docx (Word) com a logo de fundo, a logo na capa e o rodapé das empresas.
import * as C from './calculos.js';
import { regra } from './config-regras.js';
import { MODELOS_PADRAO } from './modelos-contrato.js';
import { TIPOS_DOCUMENTO } from './modelos-documentos.js';

// --------------------------------------------------------------------------
// Números, valores e datas por extenso
// --------------------------------------------------------------------------
const UNIDADES = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze',
  'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];

/** Tarifa do boleto do contrato para o texto do contrato (a mesma conta de ``R.tarifaDoContrato``: próprio, senão a regra `tarifa_padrao`). */
const tarifaDoTexto = (c) => (c.nao_cobrar_tarifa ? 0 : c.taxa_boleto > 0 ? c.taxa_boleto : Math.max(0, regra('tarifa_padrao', c) || 0));

function ate999(n) {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const partes = [];
  if (c) partes.push(CENTENAS[c]);
  if (r) partes.push(r < 20 ? UNIDADES[r] : DEZENAS[Math.floor(r / 10)] + (r % 10 ? ` e ${UNIDADES[r % 10]}` : ''));
  return partes.join(' e ');
}

/** Número inteiro por extenso (1350 → "mil trezentos e cinquenta"). */
export function numeroPorExtenso(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'zero';
  const grupos = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) grupos.push(x % 1000);
  const nomes = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']];
  const partes = [];
  grupos.forEach((g, i) => {
    if (!g) return;
    let t = i === 1 && g === 1 ? '' : ate999(g);
    if (i > 0) t = `${t} ${nomes[i][g === 1 ? 0 : 1]}`.trim();
    partes.unshift({ t, g, i });
  });
  // "e" antes do último grupo quando ele é menor que 100 ou é centena redonda (mil e quinhentos; mil trezentos e cinquenta;
  // um milhão e mil; um milhão e cem mil; um milhão duzentos e trinta e quatro mil)
  return partes.map((p, k) => (k === 0 ? p.t : `${k === partes.length - 1 && (p.g < 100 || p.g % 100 === 0) ? 'e ' : ''}${p.t}`)).join(' ');
}

/** Valor em centavos por extenso: 388889 → "três mil, oitocentos e oitenta e oito reais e oitenta e nove centavos". */
export function reaisPorExtenso(centavos) {
  const r = Math.floor(Math.abs(centavos) / 100);
  const c = Math.abs(centavos) % 100;
  const partes = [];
  if (r) partes.push(`${numeroPorExtenso(r)}${r >= 1000000 && r % 1000000 === 0 ? ' de' : ''} ${r === 1 ? 'real' : 'reais'}`);
  if (c) partes.push(`${numeroPorExtenso(c)} ${c === 1 ? 'centavo' : 'centavos'}`);
  return partes.join(' e ') || 'zero reais';
}

/** "R$ 3.500,00 (três mil e quinhentos reais)" */
export const valorComExtenso = (centavos) => `R$ ${C.reais(centavos, false)} (${reaisPorExtenso(centavos)})`;
/** "30 (trinta)" */
export const numeroComExtenso = (n) => `${n} (${numeroPorExtenso(n)})`;
/**
 * Número escrito como no documento ("9,0909") por extenso: as casas depois da vírgula são lidas como estão escritas, com os
 * zeros da frente ("9,0909" → "nove vírgula zero novecentos e nove"; "1,05" → "um vírgula zero cinco"; "4,5" → "quatro vírgula cinco").
 */
function decimalPorExtenso(escrito) {
  const [inteiro, dec = ''] = String(escrito).split(',');
  const texto = numeroPorExtenso(Number(inteiro.replace(/\D/g, '')) || 0);
  if (!/[1-9]/.test(dec)) return texto;
  return [texto, 'vírgula', ...Array(dec.match(/^0*/)[0].length).fill('zero'), numeroPorExtenso(Number(dec))].join(' ');
}

/** "2% (dois por cento)"; o extenso sai do número como aparece no documento: "9,0909% (nove vírgula zero novecentos e nove por cento)" */
export function percentualComExtenso(p) {
  const escrito = C.pct(Number(p) || 0);
  return `${escrito} (${decimalPorExtenso(escrito.replace('%', ''))} por cento)`;
}

/** Os meses por extenso (lista única do sistema: contratos, termos, cartas e declarações). */
export const MESES_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** Mês por extenso: '2026-09' → "setembro de 2026". */
export const mesPorExtenso = (comp) => (comp ? `${MESES_EXTENSO[Number(comp.slice(5, 7)) - 1]} de ${comp.slice(0, 4)}` : '');
/**
 * Data por extenso: "05 de setembro de 2026" (contrato, vistoria, termos e recibo). ``zero: false``: "5 de setembro de 2026"
 * (carta de reajuste e declaração de aluguéis), como cada documento sempre saiu.
 */
export const dataPorExtenso = (iso, { zero = true } = {}) => (iso ? `${zero ? iso.slice(8, 10) : Number(iso.slice(8, 10))} de ${mesPorExtenso(iso.slice(0, 7))}` : '');

const ORD_UNID = ['', 'primeira', 'segunda', 'terceira', 'quarta', 'quinta', 'sexta', 'sétima', 'oitava', 'nona'];
const ORD_DEZ = ['', 'décima', 'vigésima', 'trigésima', 'quadragésima', 'quinquagésima', 'sexagésima', 'septuagésima', 'octogésima', 'nonagésima'];
/** Ordinal feminino: 19 → "décima nona". */
export const ordinalPorExtenso = (n) => [ORD_DEZ[Math.floor(n / 10)], ORD_UNID[n % 10]].filter(Boolean).join(' ');

// --------------------------------------------------------------------------
// Qualificação das partes
// --------------------------------------------------------------------------
// Sexo "Neutro" ou em branco: o texto usa a forma neutra (brasileiro(a), portador(a)...).
const fem = (p) => p.genero === 'Feminino';
const neutro = (p) => !['Masculino', 'Feminino'].includes(p.genero);
const gen = (p, m, f) => (neutro(p) ? `${m}(${f.slice(-1)})` : fem(p) ? f : m);
const flexao = (p) => (neutro(p) ? 'o(a)' : fem(p) ? 'a' : 'o');
/** "solteiro" / "solteira" a partir de "Solteiro(a)". */
const estadoCivil = (p) => {
  const e = String(p.estado_civil || '').toLowerCase();
  if (!e) return '';
  if (e === 'união estável') return 'em união estável';
  return e.replace(/o\(a\)$/, flexao(p));
};
/** "brasileiro" / "brasileira" (qualquer nacionalidade terminada em o/a segue o gênero). */
const nacionalidade = (p) => {
  const n = String(p.nacionalidade || '').trim().toLowerCase();
  if (!n) return '';
  if (/(o|a)$/.test(n) && !/\(/.test(n)) return n.replace(/(o|a)$/, flexao(p));
  return n.replace(/o\(a\)$/, flexao(p));
};

/**
 * Qualificação de uma pessoa física: "NOME, brasileiro, solteiro, gerente de marketing, portador do RG nº X e CPF nº Y,
 * nascido em 25 de outubro de 1978, residente e domiciliado à Rua Z".
 */
export function qualificarPessoa(p) {
  const partes = [String(p.nome || '').toLocaleUpperCase('pt-BR'), nacionalidade(p), estadoCivil(p), p.profissao];
  const docs = [p.rg && `RG nº ${p.rg}`, p.cpf && `CPF nº ${p.cpf}`].filter(Boolean).join(' e ');
  if (docs) partes.push(`${gen(p, 'portador', 'portadora')} do ${docs}`);
  if (p.nascimento) partes.push(`${gen(p, 'nascido', 'nascida')} em ${dataPorExtenso(p.nascimento)}`);
  if (p.endereco) partes.push(`${gen(p, 'residente e domiciliado', 'residente e domiciliada')} à ${p.endereco}`);
  return partes.filter(Boolean).join(', ');
}

/** Fiador casado ou em união estável: o cônjuge ou companheiro(a) assina em anuência à fiança (Código Civil, art. 1.647, III). */
export const conjugeDoFiador = (f) => (f && f.nome_conjuge ? { nome: f.nome_conjuge, cpf: f.cpf_conjuge, rg: f.rg_conjuge, uniao: f.estado_civil === 'União estável' } : null);
/** Falta o cônjuge na fiança: casado (salvo separação total por pacto antenupcial) ou em união estável (recomendado). */
export const conjugeFaltando = (f) => !f.nome_conjuge && ((f.estado_civil === 'Casado(a)' && !/pacto/i.test(f.regime_bens || '')) || f.estado_civil === 'União estável');
/** Qualificação do fiador com o cônjuge que assina junto. Ex.: "JOSÉ, ..., sob o regime de comunhão parcial, e seu cônjuge MARIA, portador(a) do CPF nº 1, que assina este contrato em anuência à fiança". */
function qualificarFiador(f) {
  const cj = conjugeDoFiador(f);
  if (!cj) return qualificarPessoa(f);
  const docs = [cj.rg && `RG nº ${cj.rg}`, cj.cpf && `CPF nº ${cj.cpf}`].filter(Boolean).join(' e ');
  const regime = f.regime_bens && !cj.uniao ? `, sob o regime de ${f.regime_bens.replace(/\s*\(.*\)/, '').toLocaleLowerCase('pt-BR')}` : '';
  return `${qualificarPessoa(f)}${regime}, e ${cj.uniao ? 'seu(sua) companheiro(a)' : 'seu cônjuge'} ${String(cj.nome).toLocaleUpperCase('pt-BR')}${docs ? `, portador(a) do ${docs}` : ''}, que assina este contrato em anuência à fiança`;
}

/** Pessoa a partir dos campos com prefixo (inquilino_, solidario_, representante_). */
const pessoaDe = (r, prefixo) => ({ nome: r[`${prefixo}nome`], genero: r[`${prefixo}genero`], nacionalidade: r[`${prefixo}nacionalidade`],
  estado_civil: r[`${prefixo}estado_civil`], profissao: r[`${prefixo}profissao`], rg: r[`${prefixo}rg`], cpf: r[`${prefixo}cpf`],
  nascimento: r[`${prefixo}nascimento`], endereco: r[`${prefixo}endereco`] });

/** "CPF" ou "CNPJ" pelo número de dígitos do documento (14 = CNPJ). */
export const rotuloDocumento = (doc) => (String(doc || '').replace(/\D/g, '').length === 14 ? 'CNPJ' : 'CPF');
/** Qualificação de uma empresa locadora ou locatária, com o representante. */
function qualificarEmpresa(nome, cnpj, sede, rep, cargo) {
  const partes = [`${String(nome || '').toLocaleUpperCase('pt-BR')}, pessoa jurídica de direito privado`];
  if (cnpj) partes.push(`inscrita no CNPJ sob nº ${cnpj}`);
  if (sede) partes.push(`com sede na ${sede}`);
  let t = partes.join(', ');
  if (rep && rep.nome) t += `, neste ato representada por ${cargo ? `${gen(rep, 'seu', 'sua').replace('seu(a)', 'seu(sua)')} ${cargo}` : 'seu representante legal'}: ${qualificarPessoa(rep)}`;
  return t;
}

// --------------------------------------------------------------------------
// Dados do contrato para o modelo
// --------------------------------------------------------------------------
const ENCARGOS = [['conta_agua', 'água e esgoto'], ['conta_energia', 'energia elétrica'], ['conta_gas', 'gás'], ['conta_internet', 'internet'],
  ['conta_condominio', 'taxas de condomínio'], ['conta_iptu', 'IPTU'], ['conta_seguro', 'seguro incêndio']];
const lista = (itens) => (itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);

/** Texto do índice do contrato, com o nome e a fonte certos (IPCA é do IBGE; IGP-M, da FGV). */
export function textoIndice(nome) {
  const DESC = {
    IPCA: 'IPCA (Índice Nacional de Preços ao Consumidor Amplo), do IBGE',
    'IGP-M': 'IGP-M (Índice Geral de Preços do Mercado), da Fundação Getulio Vargas',
    INPC: 'INPC (Índice Nacional de Preços ao Consumidor), do IBGE',
    'IGP-DI': 'IGP-DI (Índice Geral de Preços – Disponibilidade Interna), da Fundação Getulio Vargas',
    IVAR: 'IVAR (Índice de Variação de Aluguéis Residenciais), da Fundação Getulio Vargas',
    Poupança: 'índice de rendimento mensal da caderneta de poupança, divulgado pelo Banco Central do Brasil',
    SELIC: 'taxa SELIC acumulada no mês, divulgada pelo Banco Central do Brasil',
  };
  const n = String(nome || '');
  const partes = n.replace(/\(.*\)/, '').split('/').map((x) => x.trim()).filter(Boolean);
  if (partes.length > 1) {
    const qual = /menor/i.test(n) ? 'o menor' : 'o maior';
    return `${qual} entre o ${partes.map((p) => DESC[p] || p).join(' e o ')}, apurados no período`;
  }
  return `o ${DESC[n] || n || 'índice previsto neste contrato'}`;
}

/**
 * Dados da empresa que até 2026-11-16 ficavam fixos no código (eram os da ANK) e passaram ao cadastro (Empresas): quem assina
 * os documentos do inquilino, a cidade dos documentos, as companhias de energia e água do contrato, o e-mail e as assinaturas
 * dos e-mails e lembretes e a conta da caução. Empresa gravada antes recebe uma vez o que valia (normalizar, regras.js; aqui
 * também, para o registro que ainda não passou por lá): a que tinha "ANK" no nome assina os documentos e fica com o e-mail, as
 * assinaturas e a conta; todas ficam com Curitiba, Copel e Sanepar. Empresa nova começa em branco (o formulário grava os campos).
 */
const LOCADORA_ANTIGA = /\bANK\b/i;
const DADOS_ANTIGOS_EMPRESA = { cidade_documentos: 'Curitiba', uf_sede: 'PR', energia_concessionaria: 'Companhia Paranaense de Energia (COPEL)', agua_concessionaria: 'Companhia de Saneamento do Paraná (SANEPAR)' };
const DADOS_ANTIGOS_LOCADORA = { email_contato: 'administracao@ankjck.com.br', assinatura_email: 'Administradora', assinatura_mensagens: 'ANK Administradora',
  conta_deposito: `ANK ADMINISTRADORA DE BENS LTDA · Banco 336 (C6) · Ag. 0001 · C/C 36152656-3
Pix (CNPJ): 58.492.818/0001-59` };
/** Campos novos para uma empresa gravada antes deles ({} quando ela já os tem). */
export function camposAntigosDaEmpresa(e) {
  if (!e) return {};
  // "Estado da sede" veio depois (2026-11-17; antes, "PR" fixo nos endereços): a empresa já gravada fica com PR
  if (e.assina_documentos !== undefined) return e.uf_sede === undefined ? { uf_sede: 'PR' } : {};
  const assina = LOCADORA_ANTIGA.test(`${e.nome || ''} ${e.razao_social || ''}`);
  const out = { assina_documentos: assina };
  for (const [k, v] of Object.entries({ ...DADOS_ANTIGOS_EMPRESA, ...(assina ? DADOS_ANTIGOS_LOCADORA : {}) })) if (e[k] === undefined) out[k] = v;
  return out;
}
const comCamposNovos = (e) => (e.assina_documentos === undefined || e.uf_sede === undefined ? { ...e, ...camposAntigosDaEmpresa(e) } : e);

/**
 * Empresa locadora dos documentos do inquilino (contrato, vistoria, recibos, carta, e-mails): a marcada em Empresas
 * ("Assina os documentos do inquilino"), mesmo quando o imóvel é dividido com outra (pedido do usuário, 2026-10-20: só a ANK).
 * Mais de uma marcada: a primeira. Nenhuma marcada: as empresas do imóvel (ou as ativas).
 */
export function locadorasDoContrato(d, c) {
  const marcada = d.emitentes.filter((e) => e.ativo !== false && comCamposNovos(e).assina_documentos);
  if (marcada.length) return marcada.slice(0, 1);
  const partes = d.participacoes.filter((p) => p.imovel_id === c.imovel_id).map((p) => d.emitentes.find((e) => e.id === p.emitente_id)).filter(Boolean);
  return partes.length ? partes : d.emitentes.filter((e) => e.ativo);
}

/**
 * Um dado do cadastro da empresa para os documentos e e-mails do contrato (ou da ficha, com ``{ imovel_id }``): o da locadora
 * e, se ela não tiver, o da primeira empresa ativa que tiver. Ex.: dadoDaEmpresa(d, c, 'email_contato') → "contato@exemplo.com.br" ('' sem nenhum).
 */
export function dadoDaEmpresa(d, c, campo) {
  for (const e of [...locadorasDoContrato(d, c || {}), ...d.emitentes.filter((x) => x.ativo !== false)]) {
    const v = comCamposNovos(e)[campo];
    if (v) return v;
  }
  return '';
}

/**
 * "Cidade/UF" do imóvel nos documentos e e-mails. Imóvel sem Estado: o do CEP dele e, sem CEP, o da sede da empresa
 * (até 2026-11-17 era "PR" fixo para qualquer imóvel). Sem Estado nenhum, só a cidade. Ex.: "Curitiba/PR"; sem cidade, ''.
 */
export function cidadeUfDoImovel(d, imovel, c = null) {
  if (!imovel || !imovel.cidade) return '';
  const uf = imovel.uf || C.ufDoCep(imovel.cep) || String(dadoDaEmpresa(d, c || { imovel_id: imovel.id }, 'uf_sede') || '').toUpperCase();
  return uf ? `${imovel.cidade}/${uf}` : imovel.cidade;
}

/** Companhia com artigo, como entra no contrato: "Companhia X (CX)" → "a Companhia X (CX)"; "o Departamento…" fica como está. */
const comArtigo = (nome) => (/^(a|o|as|os)\s/i.test(nome) ? nome : `a ${nome}`);
/** Nome curto da companhia: a sigla entre parênteses no fim, sem as maiúsculas. Ex.: "Companhia de Saneamento do Paraná (SANEPAR)" → "Sanepar". */
export function nomeCurtoCompanhia(nome) {
  const m = /\(([^)]+)\)\s*$/.exec(String(nome || ''));
  const s = (m ? m[1] : String(nome || '')).trim();
  return m && s && s === s.toUpperCase() ? s[0] + s.slice(1).toLowerCase() : s;
}
/** Companhia de energia ou de água do imóvel (``qual``: 'energia' | 'agua'): a do cadastro do imóvel ou, em branco, a da empresa. */
export const companhiaDoImovel = (d, c, imovel, qual) => (imovel && imovel[`${qual}_concessionaria`]) || dadoDaEmpresa(d, c, `${qual}_concessionaria`);

/**
 * Companhias e prestadores perante os quais a locadora representa o inquilino (cláusula de representação): água e energia
 * (salvo "incluso no aluguel" ou "não tem"), gás, internet e condomínio quando "por conta do inquilino", com os números do
 * cadastro do imóvel (unidade consumidora, medidor, matrícula, hidrômetro, relógio do gás). Sem número: só o nome (às vezes
 * o imóvel ainda vai pedir o relógio novo). Ex.: "a Companhia Paranaense de Energia (COPEL), unidade consumidora nº 123".
 */
export function representacaoDoContrato(d, c, imovel = {}) {
  const fora = (k) => ['Incluso no aluguel', 'Não tem'].includes(c[k]);
  const doInquilino = (k) => c[k] === 'Por conta do inquilino';
  const nums = (...pares) => pares.filter(([, v]) => v).map(([r, v]) => `, ${r} nº ${v}`).join('');
  const gas = (d.titularidades || []).filter((x) => x.imovel_id === c.imovel_id && /g[áa]s|ultragaz|liquig|supergas/i.test(x.concessionaria || '')).map((x) => x.concessionaria)[0]
    || (((d.listas || {}).concessionarias) || ['Supergasbras']).find((x) => /g[áa]s|ultragaz|liquig|supergas/i.test(x)) || '';
  const out = [];
  const energia = companhiaDoImovel(d, c, imovel, 'energia');
  const agua = companhiaDoImovel(d, c, imovel, 'agua');
  if (!fora('conta_energia')) out.push(`${energia ? comArtigo(energia) : 'a companhia de energia elétrica'}${nums(['unidade consumidora', imovel.copel_uc], ['medidor', imovel.copel_medidor])}`);
  if (!fora('conta_agua')) out.push(`${agua ? comArtigo(agua) : 'a companhia de água e esgoto'}${nums(['matrícula', imovel.sanepar_matricula], ['hidrômetro', imovel.sanepar_hidrometro])}`);
  if (doInquilino('conta_gas')) out.push(`a fornecedora de gás${gas ? ` ${gas}` : ''}${nums(['relógio', imovel.gas_relogio])}`);
  if (doInquilino('conta_internet')) out.push(`o provedor de internet e TV${imovel.internet ? ` (contrato ou telefone ${imovel.internet})` : ''}`);
  if (doInquilino('conta_condominio')) out.push(`a administradora do condomínio${imovel.administradora_nome ? ` ${imovel.administradora_nome}` : ''}`);
  return out;
}

/**
 * Exemplo de atraso do resumo: aluguel pago 10 dias depois, com a multa e os juros por dia (mês de 30 dias), pela mesma conta
 * do boleto (`C.jurosAoDia`: os juros de um dia, sem os décimos de centavo, vezes os dias).
 * Ex.: R$ 1.900,00, multa 2%, juros 1% ao mês → multa R$ 38,00, juros 10 × R$ 0,63 = R$ 6,30, total R$ 1.944,30.
 * ``soAluguel``: a regra `base_multa` do contrato é "Só sobre o aluguel cheio": o fim do exemplo diz que IPTU e seguro não
 * entram (pacote de 06/12/2026: dizia sempre que o resto do boleto entra na mesma conta).
 */
function exemploAtraso(aluguel, multaPct, jurosPct, soAluguel = false) {
  if (!(aluguel > 0)) return '';
  const multa = Math.round((aluguel * multaPct) / 100);
  const juros = C.jurosAoDia(aluguel, jurosPct) * 10;
  const fim = soAluguel ? 'multa e juros só sobre o aluguel; IPTU e seguro não entram nessa conta' : 'o exemplo usa só o aluguel; o que mais estiver no boleto entra na mesma conta';
  return `Exemplo: o aluguel de ${C.reais(aluguel)} pago 10 (dez) dias depois do vencimento fica em ${C.reais(aluguel)} + ${C.reais(multa)} de multa + ${C.reais(juros)} de juros = ${C.reais(aluguel + multa + juros)} (${fim}).`;
}

/**
 * Exemplo da multa da saída antes do fim (3 aluguéis, proporcional ao tempo que falta), saindo na metade do prazo.
 * Ex.: R$ 1.900,00, contrato de 30 meses, faltando 15 → 3 × R$ 1.900,00 × 15/30 = R$ 2.850,00.
 */
function exemploSaida(aluguel, meses) {
  if (!(aluguel > 0) || !(meses > 1)) return '';
  const faltam = Math.floor(meses / 2);
  return `Exemplo: saindo quando ainda faltam ${faltam} dos ${meses} meses, a multa é de 3 × ${C.reais(aluguel)} × ${faltam}/${meses} = ${C.reais(Math.round((3 * aluguel * faltam) / meses))} (a conta exata é feita pelos dias que faltam).`;
}

/** Fiadores do contrato que ainda valem na data (sem fim do vínculo antes dela e sem substituto). */
const fiadoresNaData = (d, contratoId, data) => d.fiadores.filter((f) => f.contrato_id === contratoId && !f.substituido_por_id && (!f.data_saida || f.data_saida >= (data || C.hojeIso())));

/**
 * Monta tudo que o modelo usa: campos de texto ({campo}), condições ([se x]) e quantidades (singular/plural).
 * ``extra``: data da assinatura e testemunhas informadas na hora de gerar; ``fiadores``: os fiadores que entram no
 * documento, quando não são os do próprio contrato (termo da troca de titular, `fiadoresDaTroca`).
 */
export function dadosDoContrato(d, c, extra = {}) {
  const R = { buscar: (t, id) => d[t].find((x) => x.id === Number(id)) };
  const imovel = R.buscar('imoveis', c.imovel_id) || {};
  const locadoras = locadorasDoContrato(d, c);
  const pj = c.inquilino_tipo === 'Pessoa jurídica (empresa)';
  const locatarios = [];
  if (pj) locatarios.push(qualificarEmpresa(c.inquilino_nome, c.inquilino_cpf, c.inquilino_endereco, pessoaDe(c, 'representante_'), c.representante_cargo));
  else locatarios.push(qualificarPessoa(pessoaDe(c, 'inquilino_')));
  const fiadores = extra.fiadores || fiadoresNaData(d, c.id, extra.data);
  const temFiador = ['Fiador', 'Fiador + depósito'].includes(c.garantia_tipo) && fiadores.length > 0;
  const aluguel = c.aluguel_inicial || 0;
  const pctBonif = c.bonificacao === false ? 0 : (c.desconto_pontualidade_percentual || 0);
  const bonificado = aluguel - C.descontoPorPercentual(aluguel, pctBonif);
  const inquilinoPaga = ENCARGOS.filter(([k]) => (c[k] || (k === 'conta_iptu' ? (c.cobrar_iptu ? 'Por conta do inquilino' : '') : '')) === 'Por conta do inquilino').map(([, t]) => t);
  const inclusos = ENCARGOS.filter(([k]) => c[k] === 'Incluso no aluguel').map(([, t]) => t);
  const endereco = [imovel.endereco, imovel.complemento].filter(Boolean).join(', ');
  const situado = [endereco, imovel.bairro, cidadeUfDoImovel(d, imovel, c)].filter(Boolean).join(', ');
  // caução pelas condições do contrato: sem valor gravado, aluguéis × aluguel com bonificação (não depende do depósito)
  const caucaoValor = c.caucao_valor > 0 ? c.caucao_valor : (c.caucao_meses > 0 ? c.caucao_meses * bonificado : 0);
  const caucaoMeses = c.caucao_meses || (caucaoValor && bonificado ? Math.round(caucaoValor / bonificado) : 0);
  const campos = {
    locadoras: locadoras.map((e) => qualificarEmpresa(e.razao_social || e.nome, e.cnpj, e.endereco_sede || e.endereco, pessoaDe(e, 'representante_'), e.representante_cargo)).join('; e '),
    locatarios: locatarios.join('; e '),
    // solidário empresa (CNPJ no campo "CPF / CNPJ do solidário"): qualificação de pessoa jurídica
    solidario: !c.solidario_nome ? '' : rotuloDocumento(c.solidario_cpf) === 'CNPJ'
      ? qualificarEmpresa(c.solidario_nome, c.solidario_cpf, c.solidario_endereco) : qualificarPessoa(pessoaDe(c, 'solidario_')),
    fiadores: fiadores.map((f) => qualificarFiador(f)).join('; e '),
    fiadores_imoveis: fiadores.filter((f) => f.imovel_garantia).map((f) => (fiadores.length > 1 ? `${f.nome.toLocaleUpperCase('pt-BR')}: ${f.imovel_garantia}` : f.imovel_garantia)).join('; '),
    inquilino_nome: String(c.inquilino_nome || '').toLocaleUpperCase('pt-BR'),
    objeto: `${c.descricao_objeto || 'o imóvel'}, no endereço ${situado}`,
    imovel_nome: imovel.nome || '',
    endereco_imovel: situado,
    finalidade: c.finalidade === 'Não residencial' ? `não residencial${c.atividade ? `, para a atividade de ${c.atividade}` : ''}` : 'residencial',
    atividade: c.atividade || '',
    prazo_meses: numeroComExtenso(c.prazo_meses || C.mesesDoPrazo(c.data_entrada || c.vigencia_inicio, c.vigencia_fim) || 0),
    // o prazo conta da data de vigência inicial (a data do contrato fica para o local e data das assinaturas)
    data_inicio: dataPorExtenso(c.data_entrada || c.vigencia_inicio),
    data_fim: dataPorExtenso(c.vigencia_fim),
    aluguel_bonificado: valorComExtenso(bonificado),
    aluguel_cheio: valorComExtenso(aluguel),
    bonificacao_percentual: percentualComExtenso(pctBonif),
    dia_vencimento: numeroComExtenso(c.dia_vencimento || 10),
    indice: textoIndice(c.indice_correcao),
    multa: percentualComExtenso(C.multaDoContrato(c)),
    juros: percentualComExtenso(C.jurosDoContrato(c)),
    // tarifa do boleto (cláusula de volta em 24/11/2026; tirada em 2026-10-20): o valor de hoje, do cadastro do contrato
    tarifa_boleto: tarifaDoTexto(c) > 0 ? valorComExtenso(tarifaDoTexto(c)) : '',
    fci_percentual: percentualComExtenso(c.fci_percentual || 0),
    fci_indice: textoIndice(c.fci_indice),
    encargos_inquilino: lista([...inquilinoPaga, 'telefone', 'dedetização', 'limpeza de calhas']),
    encargos_inclusos: lista(inclusos),
    // resumo do contrato: os inclusos sem o seguro, que tem frase própria (pacote de 06/12/2026: saía o seguro duas vezes)
    outros_inclusos: lista(inclusos.filter((x) => x !== 'seguro incêndio')),
    representacao: lista(representacaoDoContrato(d, c, imovel)),
    caucao_valor: valorComExtenso(caucaoValor),
    caucao_meses: numeroComExtenso(caucaoMeses || 0),
    caucao_meses_aluguel: `${numeroComExtenso(caucaoMeses || 0)} ${caucaoMeses === 1 ? 'mês' : 'meses'}`,
    deposito_valor: valorComExtenso(c.deposito_valor || 0),
    deposito_uso: c.deposito_uso || '',
    cidade: imovel.cidade || dadoDaEmpresa(d, c, 'cidade_documentos'),
    data_assinatura: dataPorExtenso(extra.data || C.hojeIso()),
    // resumo em perguntas e respostas (RESUMO_CONTRATO): exemplos com os valores do contrato
    exemplo_atraso: exemploAtraso(aluguel, c.multa_percentual ?? 2, c.juros_mensal_percentual ?? 1, regra('base_multa', c) === 'aluguel'),
    exemplo_saida: exemploSaida(aluguel, Number(c.prazo_meses) || C.mesesDoPrazo(c.data_entrada || c.vigencia_inicio, c.vigencia_fim) || 0),
    // pintura na entrega do imóvel (cláusula de 24/11/2026, PINTURA_SAIDA): vida útil da regra do contrato, ex.: "48 (quarenta e oito) meses"
    pintura_vida: `${numeroComExtenso(Number(regra('pintura_vida_meses', c)))} meses`,
  };
  const condicoes = {
    fiador: temFiador, caucao: c.garantia_tipo === 'Caução', deposito: ['Depósito garantia', 'Fiador + depósito'].includes(c.garantia_tipo),
    seguro_fianca: c.garantia_tipo === 'Seguro fiança', sem_garantia: !c.garantia_tipo || c.garantia_tipo === 'Sem garantia',
    solidario: !!c.solidario_nome, pj, residencial: c.finalidade !== 'Não residencial', nao_residencial: c.finalidade === 'Não residencial',
    bonificacao: pctBonif > 0, iptu_inquilino: inquilinoPaga.includes('IPTU'), seguro_inquilino: inquilinoPaga.includes('seguro incêndio'),
    seguro_incluso: inclusos.includes('seguro incêndio'),
    tem_incluso: inclusos.length > 0, tarifa_boleto: tarifaDoTexto(c) > 0, fci: c.fci_percentual > 0, area_comum: !!imovel.area_comum, imovel_fiador: !!campos.fiadores_imoveis,
    varios_fiadores: fiadores.length > 1, varias_locadoras: locadoras.length > 1,
    indeterminado: c.prazo_tipo === 'Indeterminado',
    // residencial com menos de 30 meses: depois do prazo, a retomada só nos casos do art. 47 (sem "a qualquer tempo")
    retomada_livre: c.finalidade === 'Não residencial' || !(Number(c.prazo_meses) > 0 && Number(c.prazo_meses) < 30),
    condominio: !!c.conta_condominio && c.conta_condominio !== 'Não tem',
    representacao: representacaoDoContrato(d, c, imovel).length > 0, testemunhas: !!(extra.testemunhas && extra.testemunhas.some((t) => t.nome)),
  };
  const assinaturas = [
    ...locadoras.map((e) => ({ nome: (e.razao_social || e.nome).toLocaleUpperCase('pt-BR'), doc: e.cnpj ? `CNPJ ${e.cnpj}` : '', papel: 'LOCADORA',
      extra: e.representante_nome ? `${e.representante_nome.toLocaleUpperCase('pt-BR')} – ${(e.representante_cargo || 'representante').toLocaleUpperCase('pt-BR')}` : '' })),
    { nome: campos.inquilino_nome, doc: c.inquilino_cpf ? `${pj ? 'CNPJ' : 'CPF'} ${c.inquilino_cpf}` : '', papel: 'LOCATÁRIO',
      extra: pj && c.representante_nome ? `${c.representante_nome.toLocaleUpperCase('pt-BR')} – ${(c.representante_cargo || 'representante').toLocaleUpperCase('pt-BR')}` : '' },
    ...(c.solidario_nome ? [{ nome: c.solidario_nome.toLocaleUpperCase('pt-BR'), doc: c.solidario_cpf ? `${rotuloDocumento(c.solidario_cpf)} ${c.solidario_cpf}` : '', papel: 'LOCATÁRIO SOLIDÁRIO' }] : []),
    ...(temFiador ? fiadores.flatMap((f, i) => {
      const papel = fiadores.length > 1 ? `FIADOR ${i + 1}` : 'FIADOR';
      const cj = conjugeDoFiador(f);
      return [{ nome: f.nome.toLocaleUpperCase('pt-BR'), doc: f.cpf ? `CPF ${f.cpf}` : '', papel },
        ...(cj ? [{ nome: String(cj.nome).toLocaleUpperCase('pt-BR'), doc: cj.cpf ? `CPF ${cj.cpf}` : '', papel: `${cj.uniao ? 'COMPANHEIRO(A)' : 'CÔNJUGE'} DO ${papel} (ANUÊNCIA)` }] : [])];
    }) : []),
    ...((extra.testemunhas || []).filter((t) => t.nome).map((t, i) => ({ nome: t.nome.toLocaleUpperCase('pt-BR'), doc: t.cpf ? `CPF ${t.cpf}` : '', papel: `TESTEMUNHA ${i + 1}` }))),
  ];
  // o solidário assina como "LOCATÁRIO SOLIDÁRIO"; no texto o locatário continua no singular
  return { campos, condicoes, quantidades: { locatarios: 1, locadoras: locadoras.length, fiadores: fiadores.length, inclusos: inclusos.length },
    assinaturas, locadoras, rodape: locadoras.map((e) => `${(e.razao_social || e.nome).toLocaleUpperCase('pt-BR')} – CNPJ ${e.cnpj || ''}`) };
}

/** Campos que ficaram em branco no cadastro e o contrato usa (para avisar antes de imprimir). */
export function pendenciasDoContrato(d, c) {
  const falta = [];
  const pessoa = (pref, rotulo, cond = true) => {
    if (!cond) return;
    for (const [k, t] of [['estado_civil', 'estado civil'], ['profissao', 'profissão'], ['cpf', 'CPF'], ['endereco', 'endereço']]) if (!c[`${pref}${k}`]) falta.push(`${rotulo}: ${t}`);
  };
  if (c.inquilino_tipo === 'Pessoa jurídica (empresa)') {
    if (!c.inquilino_cpf) falta.push('empresa: CNPJ');
    if (!c.inquilino_endereco) falta.push('empresa: endereço da sede');
    pessoa('representante_', 'representante');
  } else pessoa('inquilino_', 'inquilino');
  pessoa('solidario_', 'solidário', !!c.solidario_nome);
  if (!c.descricao_objeto) falta.push('descrição do imóvel no contrato');
  if (c.garantia_tipo === 'Caução' && !(c.caucao_valor > 0) && !(c.caucao_meses > 0)) falta.push('caução: valor ou quantos aluguéis');
  if (!c.vigencia_inicio || (c.prazo_tipo !== 'Indeterminado' && !c.vigencia_fim)) falta.push('datas do contrato');
  if (!c.indice_correcao) falta.push('índice de correção');
  // o seguro contra incêndio sempre existe (2026-11-20): contrato antigo "Não tem" sai com o texto do seguro por conta do inquilino
  if (c.conta_seguro === 'Não tem') falta.push('seguro contra incêndio: escolha quem paga (o contrato está como "Não tem"; sai como "por conta do inquilino")');
  // troca de titular com a garantia que continua: o fiador ainda está no contrato de quem sai (vai ao termo, `fiadoresDaTroca`)
  if (['Fiador', 'Fiador + depósito'].includes(c.garantia_tipo) && !d.fiadores.some((f) => f.contrato_id === c.id && !f.substituido_por_id)
    && !(c.contrato_anterior_id && fiadoresDaTroca(d, c).length)) falta.push('fiador');
  if (['Fiador', 'Fiador + depósito'].includes(c.garantia_tipo)) {
    for (const f of fiadoresNaData(d, c.id)) if (conjugeFaltando(f)) falta.push(`fiador ${f.nome}: ${f.estado_civil === 'União estável' ? 'companheiro(a) (recomendado assinar a fiança)' : 'cônjuge (casado: precisa assinar a fiança, Código Civil, art. 1.647)'}`);
  }
  if (c.garantia_tipo === 'Fiador + depósito') falta.push('garantia dupla (fiador + depósito): a Lei 8.245/91, art. 37, permite só uma');
  for (const e of locadorasDoContrato(d, c)) {
    if (!e.representante_nome) falta.push(`${e.nome}: representante que assina (em Empresas)`);
    // o texto usa a sede ou, sem ela, o endereço da empresa: só avisa quando não há nenhum dos dois
    if (!e.endereco_sede && !e.endereco) falta.push(`${e.nome}: endereço da sede (em Empresas)`);
  }
  return falta;
}

// --------------------------------------------------------------------------
// Modelo de texto → blocos (título, seção, parágrafo, assinaturas)
// --------------------------------------------------------------------------
/**
 * Linguagem dos modelos:
 * - {campo}: texto do cadastro (ex.: {aluguel_bonificado}). {s:singular|plural} escolhe pela quantidade de locatários;
 *   {l:...|...} pela de locadoras; {f:...|...} pela de fiadores; {a:...|...} pela de locatários que saem (aditivo de troca);
 *   {i:...|...} pela de encargos incluídos no aluguel ({encargos_inclusos}: "que {i:fica|ficam} a cargo").
 *   {cl:nome} cita o número de uma cláusula marcada.
 * - [se condição] ... [senão] ... [fim]: trecho que só entra quando a condição vale ("[se não fiador]" também).
 * - Linha "# Título", "## SEÇÃO", "> texto alinhado à direita". "CLÁUSULA #" numera sozinha ("CLÁUSULA #multa" guarda o nome);
 *   "#i." numera os itens do início. **negrito**. Linha [assinaturas]: quadro de assinaturas.
 */
export function montarContrato(texto, dados) {
  let t = String(texto).replace(/\r\n/g, '\n');
  // condições (das mais internas para fora)
  const cond = (expr) => {
    const e = expr.trim();
    const neg = /^não\s+/i.test(e);
    const nome = e.replace(/^não\s+/i, '').trim();
    const v = nome in dados.condicoes ? dados.condicoes[nome] : !!dados.campos[nome];
    return neg ? !v : v;
  };
  const re = /\[se ([^\]]+)\]((?:(?!\[se )[\s\S])*?)\[fim\]/;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    const [sim, nao = ''] = m[2].split('[senão]');
    t = t.slice(0, m.index) + (cond(m[1]) ? sim : nao) + t.slice(m.index + m[0].length);
  }
  // "**Parágrafo** –" sem número: numera sozinho dentro de cada cláusula (um só = "único"; vários = primeiro, segundo...)
  t = t.split(/(?=CL[ÁA]USULA #)/).map((seg) => {
    const total = (seg.match(/\*\*Parágrafo\*\* –/g) || []).length;
    let k = 0;
    return total ? seg.replace(/\*\*Parágrafo\*\* –/g, () => { k += 1; return `**Parágrafo ${total === 1 ? 'único' : ordinalPorExtenso(k).replace(/a\b/g, 'o')}** –`; }) : seg;
  }).join('');
  // numeração de cláusulas e itens
  let n = 0;
  let item = 0;
  const rotulos = {};
  t = t.replace(/CL[ÁA]USULA #([a-z_]*)/gi, (x, nome) => { n += 1; if (nome) rotulos[nome] = n; return `CLÁUSULA ${n}ª`; });
  t = t.replace(/(^|\n)(\s*\**)#i\./g, (x, a, b) => { item += 1; return `${a}${b}${item}.`; });
  // campos
  const q = dados.quantidades;
  const qtd = { s: q.locatarios, l: q.locadoras, f: q.fiadores, a: q.saintes || 1, i: q.inclusos ?? 2 };
  t = t.replace(/\{([slfai]):([^|}]*)\|([^}]*)\}/g, (x, k, um, varios) => (qtd[k] > 1 ? varios : um));
  t = t.replace(/\{cl:([a-z_]+)\}/gi, (x, nome) => (rotulos[nome] ? `${rotulos[nome]}ª (${ordinalPorExtenso(rotulos[nome])})` : `[cláusula ${nome}?]`));
  // {campo} como nos e-mails: {Campo} sai com a 1ª letra maiúscula e {CAMPO} todo em maiúsculas
  t = t.replace(/\{([A-Za-z_]+)\}/g, (x, nome) => {
    const chave = nome.toLowerCase();
    if (!(chave in dados.campos)) return `[${chave}?]`;
    const s = String(dados.campos[chave] ?? '');
    if (nome === chave || !s) return s;
    if (nome === nome.toUpperCase()) return s.toLocaleUpperCase('pt-BR');
    return s[0].toLocaleUpperCase('pt-BR') + s.slice(1);
  });
  // blocos
  const blocos = [];
  for (const parte of t.split(/\n\s*\n/)) {
    const linha = parte.replace(/\s*\n\s*/g, ' ').trim();
    if (!linha) continue;
    if (linha === '[assinaturas]') blocos.push({ tipo: 'assinaturas', pessoas: dados.assinaturas });
    else if (linha === '[nova página]') blocos.push({ tipo: 'nova_pagina' });
    else if (linha.startsWith('## ')) blocos.push({ tipo: 'secao', runs: negritos(linha.slice(3)) });
    else if (linha.startsWith('# ')) blocos.push({ tipo: 'titulo', runs: negritos(linha.slice(2)) });
    else if (linha.startsWith('> ')) blocos.push({ tipo: 'direita', runs: negritos(linha.slice(2)) });
    else blocos.push({ tipo: 'paragrafo', runs: negritos(linha) });
  }
  return blocos;
}

/** Campos que os modelos conhecem: os dos modelos padrão e os da ajuda "Como escrever um modelo". */
const CAMPOS_EXTRAS = ['locadoras', 'locatarios', 'solidario', 'fiadores', 'fiadores_imoveis', 'inquilino_nome', 'objeto', 'imovel_nome', 'endereco_imovel',
  'finalidade', 'atividade', 'prazo_meses', 'data_inicio', 'data_fim', 'aluguel_cheio', 'aluguel_bonificado', 'bonificacao_percentual', 'dia_vencimento',
  'indice', 'multa', 'juros', 'tarifa_boleto', 'fci_percentual', 'fci_indice', 'encargos_inquilino', 'encargos_inclusos', 'representacao', 'caucao_valor',
  'caucao_meses', 'caucao_meses_aluguel', 'deposito_valor', 'deposito_uso', 'cidade', 'data_assinatura', 'numero_aditivo', 'data_contrato',
  'dia_vencimento_anterior', 'dia_vencimento_novo', 'primeiro_vencimento', 'mes_referencia', 'data_troca', 'data_vespera', 'saintes', 'entrantes',
  'aluguel_atual', 'garantia_anterior', 'garantia_depositada', 'garantia_corrigida', 'exemplo_atraso', 'exemplo_saida', 'pintura_vida'];
let camposConhecidos = null;
/**
 * Avisos ao salvar um modelo: {campo} que não existe (sai "[campo?]" no contrato). Ex.: ["{locatario}"].
 * Maiúscula vale ({Cidade}, {CIDADE}), como nos e-mails.
 */
export function camposDesconhecidosDoModelo(texto) {
  if (!camposConhecidos) {
    camposConhecidos = new Set(CAMPOS_EXTRAS);
    for (const m of MODELOS_PADRAO) for (const [, nome] of String(m.texto || '').matchAll(/\{([a-z_]+)\}/g)) camposConhecidos.add(nome);
  }
  const fora = new Set();
  for (const [x, nome] of String(texto || '').matchAll(/\{([A-Za-z_]+)\}/g)) if (!camposConhecidos.has(nome.toLowerCase())) fora.add(x);
  return [...fora];
}

/** "texto **negrito** texto" → [{t, b}] */
function negritos(s) {
  return s.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((p) => (p.startsWith('**') ? { t: p.slice(2, -2), b: true } : { t: p, b: false }));
}

// --------------------------------------------------------------------------
// HTML (tela, imprimir e salvar em PDF)
// --------------------------------------------------------------------------
/**
 * Escapa o texto do contrato para o HTML (tela, PDF) e para o XML do Word (.docx). É o esc() de formularios.js sem trocar o
 * apóstrofo: os atributos aqui usam sempre aspas duplas, e o "D'Ávila" sai como está (sem &#39;) no HTML e no Word.
 */
const escDoc = (v) => String(v ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const runsHtml = (runs) => runs.map((r) => (r.b ? `<b>${escDoc(r.t)}</b>` : escDoc(r.t))).join('');

/**
 * Marca-d'água (logo bem suave) em todas as páginas. Na tela: um fundo que repete a logo a cada altura de folha A4.
 * Na impressão / PDF: a imagem fica fixa no centro, e o navegador a repete em cada página impressa.
 */
export function marcaDagua(logo) {
  if (!logo) return '';
  // tamanho grande (10 px por mm): o navegador desenha o fundo nessa resolução, sem serrilhar ao ampliar
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="2970" viewBox="0 0 210 297"><image href="${escDoc(logo)}" x="42" y="98" width="126" height="100" preserveAspectRatio="xMidYMid meet"/></svg>`;
  const fundo = `data:image/svg+xml;base64,${btoa(svg)}`;
  return `<div class="ct-marcas" style="background-image:url('${fundo}')"></div><img class="ct-marca" src="${escDoc(logo)}" alt="">`;
}

/**
 * Assinaturas em conjuntos, cada um em suas linhas: locatário com o solidário (no termo de troca, quem sai e depois quem entra),
 * fiadores, locadora e por último as testemunhas.
 * Conjunto de uma pessoa só fica centralizado. Devolve [[pessoas], ...] sem os conjuntos vazios.
 */
export function gruposAssinatura(pessoas) {
  const ordem = [/^LOCAT.*SAINTE/, /^LOCAT/, /^FIADOR/, /^LOCADORA/, /^TESTEMUNHA/];
  const grupos = ordem.map(() => []);
  const outros = [];
  for (const p of pessoas) {
    const i = ordem.findIndex((r) => r.test(p.papel || ''));
    (i >= 0 ? grupos[i] : outros).push(p);
  }
  return [...grupos, outros].filter((g) => g.length);
}

const assinaHtml = (p) => `<div class="ct-assina"><div class="ct-linha"></div><b>${escDoc(p.nome)}</b>${p.doc ? `<br>${escDoc(p.doc)}` : ''}${p.extra ? `<br>${escDoc(p.extra)}` : ''}<br>${escDoc(p.papel)}</div>`;

/**
 * Rodapé da impressão, em todas as folhas (caixas da margem da página): "Página X de Y" no canto direito, acima da linha;
 * a linha atravessa a página a 14pt do topo da margem (borda de cima das caixas da esquerda e do centro; borda de baixo
 * da caixa da direita, encolhida até a linha); as empresas centralizadas embaixo da linha. A margem de baixo é de 2cm.
 */
const textoCss = (t) => `"${String(t).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`;
const FONTE_RODAPE = 'font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #666;';
const estiloRodape = (rodape) => `<style>@media print { @page {
  @bottom-left { content: ""; width: 20%; margin-top: 14pt; border-top: 1px solid #999; }
  @bottom-center { content: ${rodape.map(textoCss).join(' "\\A" ')}; width: 60%; white-space: pre; text-align: center; vertical-align: top;
    margin-top: 14pt; border-top: 1px solid #999; padding-top: 3pt; ${FONTE_RODAPE} }
  @bottom-right { content: "Página " counter(page) " de " counter(pages); width: 20%; text-align: right; vertical-align: bottom;
    margin-bottom: calc(2cm - 15pt); border-bottom: 1px solid #999; padding-bottom: 2pt; ${FONTE_RODAPE} } } }</style>`;

export function contratoHtml(blocos, { logo, rodape }) {
  // o fecho ("E por assim estarem justos...", local e data) segue o texto; as assinaturas podem ir para a folha seguinte
  const corpo = blocos.map(blocoHtml).join('');
  return `<div class="contrato">
    ${estiloRodape(rodape)}
    ${marcaDagua(logo)}
    <div class="ct-rodape">${rodape.map(escDoc).join('<br>')}</div>
    ${logo ? `<p class="ct-capa"><img src="${escDoc(logo)}" alt="Logo"></p>` : ''}
    <table class="ct-pagina"><tbody><tr><td>${corpo}</td></tr></tbody><tfoot><tr><td><div class="ct-espaco-rodape"></div></td></tr></tfoot></table></div>`;
}

function blocoHtml(b) {
  {
    if (b.tipo === 'nova_pagina') return '<div class="ct-nova-pagina"></div>';
    if (b.tipo === 'titulo') return `<h1 class="ct-titulo">${runsHtml(b.runs)}</h1>`;
    if (b.tipo === 'secao') return `<h2 class="ct-secao">${runsHtml(b.runs)}</h2>`;
    if (b.tipo === 'direita') return `<p class="ct-direita">${runsHtml(b.runs)}</p>`;
    if (b.tipo === 'subsecao') return `<h3 class="ct-subsecao">${runsHtml(b.runs)}</h3>`;
    if (b.tipo === 'item') return `<p class="ct-item">${runsHtml(b.runs)}</p>`;
    if (b.tipo === 'link') return `<p class="ct-item ct-link"><a href="${escDoc(b.url)}" target="_blank" rel="noopener noreferrer">${escDoc(b.url)}</a></p>`;
    if (b.tipo === 'tabela') {
      return `<table class="ct-tabela"><tr>${b.cabecalho.map((h) => `<th>${escDoc(h)}</th>`).join('')}</tr>${b.linhas.map((l, i) => `<tr class="${b.destaques && b.destaques[i] ? 'ct-destaque' : ''}">${l.map((x) => `<td>${escDoc(x)}</td>`).join('')}</tr>`).join('')}</table>`;
    }
    if (b.tipo === 'fotos') {
      return `<div class="ct-fotos ${b.grande ? 'ct-fotos-grande' : ''}">${b.fotos.map((f) => `<figure><img src="${escDoc(f.src)}" alt="${escDoc(f.legenda)}"><figcaption>${escDoc(f.legenda)}</figcaption></figure>`).join('')}</div>`;
    }
    if (b.tipo === 'assinaturas') {
      return `<div class="ct-assinaturas">${gruposAssinatura(b.pessoas).map((g) => `<div class="ct-grupo-assina${g.length === 1 ? ' um' : ''}">${g.map(assinaHtml).join('')}</div>`).join('')}</div>`;
    }
    return `<p class="ct-par">${runsHtml(b.runs)}</p>`;
  }
}

// --------------------------------------------------------------------------
// Word (.docx): logo de fundo bem suave, logo na capa, rodapé com as empresas e CNPJs
// --------------------------------------------------------------------------
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
  + 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" '
  + 'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
const EMU_CM = 360000;
/**
 * Logo da 1ª folha, igual em todos os documentos (imprimir, PDF, Word, carta): até 6 × 6 cm, centralizada, a 1 cm da borda de cima,
 * com 0,3 cm até o título. Os mesmos números estão em ``.ct-capa`` (estilo.css) e em ``pdfDoDocumento``.
 */
export const LOGO = { larguraCm: 6, topoCm: 1, espacoCm: 0.3 };

const runX = (r, extra = '') => `<w:r><w:rPr>${r.b ? '<w:b/>' : ''}${extra}</w:rPr><w:t xml:space="preserve">${escDoc(r.t)}</w:t></w:r>`;
const parX = (runs, { alinhar = 'both', antes = 0, depois = 120, recuo = 0, rPr = '' } = {}) => `<w:p><w:pPr><w:spacing w:before="${antes}" w:after="${depois}" w:line="300" w:lineRule="auto"/>${recuo ? `<w:ind w:firstLine="${recuo}"/>` : ''}<w:jc w:val="${alinhar}"/></w:pPr>${runs.map((r) => runX(r, rPr)).join('')}</w:p>`;

function imagemX(id, rId, larguraCm, alturaCm, { ancora = false, topo = null, transparencia = 0 } = {}) {
  const cx = Math.round(larguraCm * EMU_CM);
  const cy = Math.round(alturaCm * EMU_CM);
  const pic = `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="logo${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>`
    + `<pic:blipFill><a:blip r:embed="${rId}">${transparencia ? `<a:alphaModFix amt="${Math.round((1 - transparencia) * 100000)}"/>` : ''}</a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
    + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
  if (!ancora && topo === null) return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Logo ${id}"/>${pic}</wp:inline></w:drawing></w:r>`;
  // ``topo`` (cm): logo da capa presa a essa distância da borda de cima da folha, com o texto abaixo dela; sem ``topo``: marca-d'água no centro, atrás do texto
  const capa = topo !== null;
  return `<w:r><w:drawing><wp:anchor distT="0" distB="${capa ? Math.round(LOGO.espacoCm * EMU_CM) : 0}" distL="0" distR="0" simplePos="0" relativeHeight="${capa ? 1 : 0}" behindDoc="${capa ? 0 : 1}" locked="1" layoutInCell="1" allowOverlap="${capa ? 0 : 1}">`
    + `<wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:align>center</wp:align></wp:positionH><wp:positionV relativeFrom="page">${capa ? `<wp:posOffset>${Math.round(topo * EMU_CM)}</wp:posOffset>` : '<wp:align>center</wp:align>'}</wp:positionV>`
    + `<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>${capa ? '<wp:wrapTopAndBottom/>' : '<wp:wrapNone/>'}<wp:docPr id="${id}" name="${capa ? 'Logo' : 'Marca'} ${id}"/><wp:cNvGraphicFramePr/>${pic}</wp:anchor></w:drawing></w:r>`;
}

/**
 * Gera o .docx. ``logo``: { bytes (PNG), marca (PNG já clareado, para o fundo), largura, altura } ou null.
 * Marca-d'água: logo grande no centro de todas as páginas, atrás do texto (a imagem já vem clareada, então fica suave em qualquer leitor).
 */
export async function contratoDocx(JSZip, blocos, { logo, rodape, titulo }) {
  const prop = logo ? logo.altura / logo.largura : 0;
  const corpo = [];
  const midias = []; // fotos (JPEG) do documento
  const links = []; // hiperlinks (endereços)
  let idDesenho = 10;
  const foto = (f, larguraCm) => {
    midias.push(f.bytes);
    const n = midias.length;
    return imagemX((idDesenho += 1), `rIdFoto${n}`, larguraCm, larguraCm * (f.altura / f.largura));
  };
  const celula = (conteudo, largura, { cab = false, destaque = false, borda = true } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${largura}" w:type="dxa"/>`
    + `${borda ? '' : '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>'}`
    + `${cab ? '<w:shd w:val="clear" w:color="auto" w:fill="E5E7EB"/>' : destaque ? '<w:shd w:val="clear" w:color="auto" w:fill="FEF3C7"/>' : ''}</w:tcPr>${conteudo}</w:tc>`;
  const parCel = (t, { b = false, centro = false, rPr = '' } = {}) => `<w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="260" w:lineRule="auto"/>${centro ? '<w:jc w:val="center"/>' : ''}</w:pPr>${runX({ t, b }, rPr)}</w:p>`;
  if (logo) {
    // logo da capa: no máximo 6 × 6 cm, mantendo a proporção; presa a 1 cm do topo da folha, o texto começa logo abaixo
    const lado = prop > 1 ? LOGO.larguraCm / prop : LOGO.larguraCm;
    corpo.push(`<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>${imagemX(1, 'rIdLogo', lado, lado * prop, { topo: LOGO.topoCm })}</w:p>`);
  }
  for (const b of blocos) {
    if (b.tipo === 'nova_pagina') corpo.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    else if (b.tipo === 'titulo') corpo.push(parX(b.runs.map((r) => ({ ...r, b: true })), { alinhar: 'center', depois: 360, rPr: '<w:u w:val="single"/><w:sz w:val="26"/>' }).replace('<w:pPr>', '<w:pPr><w:keepNext/>'));
    else if (b.tipo === 'secao') corpo.push(parX(b.runs.map((r) => ({ ...r, b: true })), { alinhar: 'center', antes: 240, depois: 160, rPr: '<w:u w:val="single"/>' }).replace('<w:pPr>', '<w:pPr><w:keepNext/>'));
    else if (b.tipo === 'direita') corpo.push(parX(b.runs, { alinhar: 'right', antes: 240, depois: 480 }));
    else if (b.tipo === 'subsecao') corpo.push(parX(b.runs.map((r) => ({ ...r, b: true })), { alinhar: 'left', antes: 200, depois: 60 }).replace('<w:pPr>', '<w:pPr><w:keepNext/>'));
    else if (b.tipo === 'item') corpo.push(parX(b.runs, { alinhar: 'left', depois: 40 }));
    else if (b.tipo === 'link') {
      links.push(b.url);
      corpo.push(`<w:p><w:pPr><w:spacing w:after="120"/></w:pPr><w:hyperlink r:id="rIdLink${links.length}" w:history="1"><w:r><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${escDoc(b.url)}</w:t></w:r></w:hyperlink></w:p>`);
    }
    else if (b.tipo === 'assinaturas') {
      // um conjunto por linha da tabela (dois lado a lado; um só, centralizado), tudo preso na mesma página
      const assina = (p) => {
        const linhas = [{ t: p.nome, b: true }, ...[p.doc, p.extra, p.papel].filter(Boolean).map((t) => ({ t, b: false }))];
        return `<w:p><w:pPr><w:keepNext/><w:spacing w:before="560" w:after="0"/><w:jc w:val="center"/></w:pPr>${runX({ t: '__________________________________', b: false })}</w:p>`
          + `<w:p><w:pPr><w:keepLines/><w:spacing w:after="600"/><w:jc w:val="center"/></w:pPr>${linhas.map((l, i) => (i ? '<w:r><w:br/></w:r>' : '') + runX(l, '<w:sz w:val="20"/>')).join('')}</w:p>`;
      };
      const linhasTab = [];
      for (const g of gruposAssinatura(b.pessoas)) {
        if (g.length === 1) linhasTab.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr><w:tc><w:tcPr><w:tcW w:w="9000" w:type="dxa"/><w:gridSpan w:val="2"/><w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders></w:tcPr>${assina(g[0])}</w:tc></w:tr>`);
        else for (let i = 0; i < g.length; i += 2) linhasTab.push(`<w:tr><w:trPr><w:cantSplit/></w:trPr>${[g[i], g[i + 1]].map((p) => celula(p ? assina(p) : '<w:p/>', 4500, { borda: false })).join('')}</w:tr>`);
      }
      corpo.push('<w:p><w:pPr><w:keepNext/><w:spacing w:after="0"/></w:pPr></w:p>'); // uma linha a mais antes das 1ªs assinaturas (assinatura gov.br)
      corpo.push(`<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>${linhasTab.join('')}</w:tbl>`);
    } else if (b.tipo === 'tabela') {
      const total = 9000;
      const larguras = b.cabecalho.length === 4 ? [2900, 1500, 1500, 3100] : [3200, 1800, 4000];
      const grade = `<w:tblGrid>${larguras.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`;
      const bordas = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((x) => `<w:${x} w:val="single" w:sz="4" w:space="0" w:color="BBBBBB"/>`).join('')}</w:tblBorders>`;
      const linhas = [`<w:tr><w:trPr><w:tblHeader/></w:trPr>${b.cabecalho.map((h, i) => celula(parCel(h, { b: true, rPr: '<w:sz w:val="20"/>' }), larguras[i], { cab: true })).join('')}</w:tr>`,
        ...b.linhas.map((l, n) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${l.map((x, i) => celula(parCel(x, { rPr: '<w:sz w:val="20"/>' }), larguras[i], { destaque: b.destaques && b.destaques[n] })).join('')}</w:tr>`)];
      corpo.push(`<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/>${bordas}<w:tblLayout w:type="fixed"/></w:tblPr>${grade}${linhas.join('')}</w:tbl>`);
      corpo.push('<w:p><w:pPr><w:spacing w:after="60"/></w:pPr></w:p>');
    } else if (b.tipo === 'fotos') {
      if (b.grande) {
        for (const f of b.fotos) {
          corpo.push(`<w:p><w:pPr><w:spacing w:before="120" w:after="40"/><w:jc w:val="center"/></w:pPr>${foto(f, 12)}</w:p>`);
          corpo.push(parX([{ t: f.legenda, b: false }], { alinhar: 'center', depois: 160, rPr: '<w:i/><w:sz w:val="18"/>' }));
        }
      } else {
        const pares = [];
        for (let i = 0; i < b.fotos.length; i += 2) pares.push(b.fotos.slice(i, i + 2));
        const linhas = pares.map((par) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${[0, 1].map((i) => celula(par[i]
          ? `<w:p><w:pPr><w:spacing w:before="80" w:after="20"/><w:jc w:val="center"/></w:pPr>${foto(par[i], 7.2)}</w:p>${parCel(par[i].legenda, { centro: true, rPr: '<w:i/><w:sz w:val="18"/>' })}`
          : '<w:p/>', 4500, { borda: false })).join('')}</w:tr>`);
        corpo.push(`<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>${linhas.join('')}</w:tbl>`);
      }
    } else corpo.push(parX(b.runs, { recuo: 567 }));
  }
  const sect = '<w:sectPr><w:headerReference w:type="default" r:id="rIdCab"/><w:footerReference w:type="default" r:id="rIdRod"/>'
    + '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1701" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
  const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo.join('')}${sect}</w:body></w:document>`;
  const cabecalho = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:p>${logo ? imagemX(2, 'rIdMarca', 14, 14 * prop, { ancora: true }) : ''}</w:p></w:hdr>`;
  const cinza = '<w:rPr><w:color w:val="666666"/><w:sz w:val="16"/></w:rPr>';
  const campoX = (instr) => `<w:r>${cinza}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${cinza}<w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r>${cinza}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${cinza}<w:t>1</w:t></w:r><w:r>${cinza}<w:fldChar w:fldCharType="end"/></w:r>`;
  // "Página X de Y" à direita, acima da linha; as empresas centralizadas embaixo da linha
  const paginas = `<w:p><w:pPr><w:spacing w:after="40"/><w:jc w:val="right"/></w:pPr><w:r>${cinza}<w:t xml:space="preserve">Página </w:t></w:r>${campoX('PAGE')}<w:r>${cinza}<w:t xml:space="preserve"> de </w:t></w:r>${campoX('NUMPAGES')}</w:p>`;
  const rodapeX = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${paginas}${rodape.map((linha, i) => `<w:p><w:pPr>${i === 0 ? '<w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="999999"/></w:pBdr>' : ''}<w:spacing w:after="0"/><w:jc w:val="center"/></w:pPr><w:r>${cinza}<w:t xml:space="preserve">${escDoc(linha)}</w:t></w:r></w:p>`).join('')}</w:ftr>`;
  const estilos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
    + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault>'
    + '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
    + '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
    + '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escDoc(titulo || 'Contrato de locação')}</dc:title></cp:coreProperties>`);
  const img = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image';
  zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rIdEstilos" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
    + '<Relationship Id="rIdCab" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>'
    + '<Relationship Id="rIdRod" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'
    + `${logo ? `<Relationship Id="rIdLogo" Type="${img}" Target="media/logo.png"/>` : ''}`
    + `${midias.map((m, i) => `<Relationship Id="rIdFoto${i + 1}" Type="${img}" Target="media/foto${i + 1}.jpeg"/>`).join('')}`
    + `${links.map((u, i) => `<Relationship Id="rIdLink${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escDoc(u)}" TargetMode="External"/>`).join('')}</Relationships>`);
  zip.file('word/_rels/header1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + `${logo ? `<Relationship Id="rIdMarca" Type="${img}" Target="media/marca.png"/>` : ''}</Relationships>`);
  zip.file('word/document.xml', documento);
  zip.file('word/styles.xml', estilos);
  zip.file('word/header1.xml', cabecalho);
  zip.file('word/footer1.xml', rodapeX);
  midias.forEach((m, i) => zip.file(`word/media/foto${i + 1}.jpeg`, m));
  if (logo) {
    zip.file('word/media/logo.png', logo.bytes);
    zip.file('word/media/marca.png', logo.marca || logo.bytes);
  }
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/** Tipo do modelo: "contrato" (sem tipo gravado) ou "aditivo". */
export const tipoDoModelo = (m) => m.tipo || 'contrato';
/** Modelos do banco de um tipo; enquanto não houver nenhum gravado desse tipo, os padrões (id negativo = posição em MODELOS_PADRAO). */
export function modelosDe(d, tipo = 'contrato') {
  const salvos = (d.modelos_contrato || []).filter((m) => tipoDoModelo(m) === tipo);
  return salvos.length ? salvos : MODELOS_PADRAO.map((m, i) => ({ id: -(i + 1), ...m })).filter((m) => tipoDoModelo(m) === tipo);
}

/**
 * Contrato original da cadeia de trocas de titular (o primeiro, o que foi assinado). Os documentos do novo titular citam a data
 * dele (pacote de 06/12/2026: citavam a entrada do novo titular, e o próprio termo da troca diz a data do original).
 * Ex.: Maria assinou em 01/12/2026 e Lúcia assumiu em 01/03/2027 → os documentos de Lúcia dizem "firmado em 01 de dezembro de 2026".
 */
export function contratoOriginal(d, c) {
  let original = c;
  for (const vistos = new Set(); original.contrato_anterior_id && !vistos.has(original.id);) {
    vistos.add(original.id);
    original = (d.contratos || []).find((x) => x.id === original.contrato_anterior_id) || original;
  }
  return original;
}
const dataDoContratoOriginal = (d, c) => { const o = contratoOriginal(d, c); return dataPorExtenso(o.vigencia_inicio || o.data_entrada); };

/**
 * Troca de garantia registrada (página do inquilino, "Trocar garantia ou fiador") com a data do termo aditivo de troca de
 * garantia, ou null. O termo sai com as cláusulas e as assinaturas da garantia nova dela (pacote de 06/12/2026).
 */
export function trocaDeGarantiaDoTermo(d, c, dataTroca) {
  const dt = C.dataValida(String(dataTroca ?? '').trim());
  if (!dt || !c) return null;
  return (d.trocas_garantia || []).filter((t) => t.contrato_id === c.id && t.data === dt).sort((a, b) => b.id - a.id)[0] || null;
}

/**
 * Termo aditivo de troca do dia do vencimento: os dados do contrato (partes, imóvel, assinaturas na data do aditivo)
 * e os da troca. ``a``: registro da tabela aditivos (dia_anterior, dia_novo, primeiro_vencimento). Só muda o dia: sem valor proporcional.
 * Mês de referência: o mês de uso que vence no 1º vencimento novo (o anterior, quando a cobrança é no mês seguinte).
 */
export function dadosDoAditivo(d, c, a) {
  if (a.tipo === TIPO_ADITIVO_TROCA) return dadosDoAditivoTroca(d, c, a);
  if (a.tipo === TIPO_ADITIVO_VALOR) return dadosDoAditivoValor(d, c, a);
  const dados = dadosDoContrato(d, c, { data: a.data, testemunhas: a.testemunhas || [] });
  const mesSeguinte = c.cobranca_mes_seguinte !== false;
  const ref = mesSeguinte ? C.somarMeses(a.primeiro_vencimento.slice(0, 7), -1) : a.primeiro_vencimento.slice(0, 7);
  Object.assign(dados.campos, {
    numero_aditivo: `${a.numero || 1}º`,
    data_contrato: dataDoContratoOriginal(d, c),
    dia_vencimento_anterior: numeroComExtenso(a.dia_anterior),
    dia_vencimento_novo: numeroComExtenso(a.dia_novo),
    primeiro_vencimento: dataPorExtenso(a.primeiro_vencimento),
    mes_referencia: mesPorExtenso(ref),
  });
  dados.condicoes.mes_seguinte = mesSeguinte;
  return dados;
}

/**
 * O aluguel em vigor na data do documento (pacote 100mil, melhoria 27): com os reajustes e o novo valor negociado, e desde
 * quando vale. Ex.: aluguel de R$ 2.500,00 reajustado para R$ 2.587,50 em 01/12/2027 → {aluguel_atual} "R$ 2.587,50 (dois mil...)",
 * {aluguel_atual_desde} "01 de dezembro de 2027". Sem reajuste: o aluguel do contrato, desde o início.
 */
function aluguelNaData(d, c, data) {
  const feitas = (d.correcoes || []).filter((x) => x.contrato_id === c.id && x.data_vigencia && x.data_vigencia <= data)
    .sort((a, b) => a.data_vigencia.localeCompare(b.data_vigencia));
  const ultima = feitas[feitas.length - 1];
  const valor = ultima ? ultima.valor_novo || 0 : c.aluguel_inicial || 0;
  const pct = c.bonificacao === false ? 0 : (c.desconto_pontualidade_percentual || 0);
  const desde = ultima ? ultima.data_vigencia : c.data_entrada || c.vigencia_inicio;
  return { aluguel_atual: valorComExtenso(valor), aluguel_atual_bonificado: valorComExtenso(valor - C.descontoPorPercentual(valor, pct)), aluguel_atual_desde: desde ? dataPorExtenso(desde) : '' };
}

/** Linha para preencher à mão, no lugar do campo deixado em branco ao gerar o documento. */
export const LINHA_EM_BRANCO = '____________________';

/**
 * Outros documentos da locação (modelos-documentos.js): os dados do contrato e os campos do tipo, digitados ao gerar.
 * ``valores``: { campo: texto digitado } (data 'AAAA-MM-DD', dinheiro: número = centavos, texto digitado = reais, "500" ou "1.963,50", número). Campo em branco sai
 * como LINHA_EM_BRANCO; o dinheiro em branco fica vazio (a condição [se campo] não vale). ``data``: a data do documento.
 * Ex.: distrato com data_saida '2027-02-28' → {data_saida} = "28 de fevereiro de 2027". ``fim``: o fim do contrato calculado
 * pela tela (R.fimDoContrato: renovação e troca de titular; null = prazo indeterminado); sem ele, a data de término gravada.
 */
export function dadosDoDocumento(d, c, tipo, valores = {}, { data, testemunhas = [], fim } = {}) {
  const def = TIPOS_DOCUMENTO[tipo];
  // troca de garantia (pacote de 06/12/2026): as condições ([se caucao], [se fiador]...) e as assinaturas são as da garantia nova,
  // a da troca registrada com a data do termo, e os fiadores os dessa data (antes, os de hoje: "caução nova" num termo de caução
  // por fiador, sem o fiador). Sem a troca registrada (termo antigo, exemplo), fica como era: a garantia do contrato.
  const troca = tipo === 'aditivo_garantia' ? trocaDeGarantiaDoTermo(d, c, valores.data_troca) : null;
  const fiadores = fiadoresNaData(d, c.id, troca ? troca.data : data);
  const dados = dadosDoContrato(d, troca ? { ...c, garantia_tipo: troca.tipo_novo } : c, { data: data || C.hojeIso(), testemunhas, ...(troca ? { fiadores } : {}) });
  const termino = fim === undefined ? c.vigencia_fim : fim;
  Object.assign(dados.campos, {
    // novo titular (troca de titular): a data do contrato original, como no termo da troca
    data_contrato: dataDoContratoOriginal(d, c),
    // sem data de término (prazo indeterminado) fica vazio: o texto usa [se data_fim] (busca de 24/11, DOC-04)
    data_fim: termino ? dataPorExtenso(termino) : '',
    fiadores_nomes: fiadores.map((f) => String(f.nome || '').toLocaleUpperCase('pt-BR')).join(', '),
    ...aluguelNaData(d, c, data || C.hojeIso()),
  });
  for (const [chave, , formato, , quando] of (def ? def.campos : [])) {
    // campo que não vale para este contrato (ex.: transferência do empregador com empresa locatária) fica vazio
    const v = quando && !quando(dados.condicoes) ? '' : String(valores[chave] ?? '').trim();
    if (formato === 'marcar') dados.campos[chave] = v && v !== 'nao' ? 'sim' : '';
    else if (quando && !quando(dados.condicoes)) dados.campos[chave] = '';
    else if (formato === 'dinheiro') {
      // número = centavos (valor calculado pelo sistema); texto digitado = reais ("500" = R$ 500,00, como nos outros campos de valor)
      const centavos = typeof valores[chave] === 'number' ? valores[chave] : (C.centavos(v) || 0);
      dados.campos[chave] = centavos > 0 ? valorComExtenso(centavos) : '';
    } else if (!v) dados.campos[chave] = LINHA_EM_BRANCO;
    else if (formato === 'data') dados.campos[chave] = C.dataValida(v) ? dataPorExtenso(v) : LINHA_EM_BRANCO;
    else if (formato === 'numero') dados.campos[chave] = chave === 'numero_aditivo' ? `${Number(v) || 1}º` : (Number(v) > 0 ? numeroComExtenso(Number(v)) : LINHA_EM_BRANCO);
    else dados.campos[chave] = v;
  }
  // notificação para desocupação (advogado, 24/11/2026): a data limite vale para a carta recebida até 30 dias antes dela
  if (tipo === 'notificacao_desocupacao') {
    const limite = C.dataValida(String(valores.data_limite ?? '').trim());
    dados.campos.recebimento_ate = limite ? dataPorExtenso(C.somarDias(limite, -30)) : LINHA_EM_BRANCO;
  }
  // troca de garantia (dono, 07/12/2026): o fiador que sai também assina, com o cônjuge ou companheiro(a), mesmo quando a
  // garantia nova não tem fiador (ex.: fiador → caução): a cláusula final fala dele. Antes das testemunhas.
  if (troca) {
    const saem = (troca.fiadores_saida || []).map((x) => (d.fiadores || []).find((f) => f.id === x.id)).filter(Boolean);
    const assinam = saem.flatMap((f, i) => {
      const papel = saem.length > 1 ? `FIADOR ${i + 1} QUE SAI` : 'FIADOR QUE SAI';
      const cj = conjugeDoFiador(f);
      return [{ nome: String(f.nome || '').toLocaleUpperCase('pt-BR'), doc: f.cpf ? `CPF ${f.cpf}` : '', papel },
        ...(cj ? [{ nome: String(cj.nome).toLocaleUpperCase('pt-BR'), doc: cj.cpf ? `CPF ${cj.cpf}` : '', papel: `${cj.uniao ? 'COMPANHEIRO(A)' : 'CÔNJUGE'} DO ${papel} (ANUÊNCIA)` }] : [])];
    });
    const pos = dados.assinaturas.findIndex((a) => /^TESTEMUNHA/.test(a.papel));
    dados.assinaturas.splice(pos < 0 ? dados.assinaturas.length : pos, 0, ...assinam);
  }
  if (def && def.assinam) {
    const ordem = (a) => def.assinam.indexOf(a.papel);
    dados.assinaturas = dados.assinaturas.filter((a) => ordem(a) >= 0 || /^TESTEMUNHA/.test(a.papel)).sort((a, b) => (ordem(a) < 0) - (ordem(b) < 0) || ordem(a) - ordem(b));
  }
  return dados;
}

/** Rótulo dos campos do contrato que podem sair em branco num documento (os do tipo vêm de TIPOS_DOCUMENTO). */
const ROTULOS_EM_BRANCO = { caucao_valor: 'valor da caução', caucao_meses: 'quantos aluguéis vale a caução', caucao_meses_aluguel: 'quantos aluguéis vale a caução',
  deposito_valor: 'valor do depósito de garantia', recebimento_ate: 'data limite para desocupar (dela sai a data do recebimento)' };

/**
 * O que vai sair como linha para preencher à mão (pacote 100mil, melhoria 22): os campos com "____" que aparecem de verdade no
 * texto montado (o trecho de um [se] que não vale não conta), com o rótulo da tela, na ordem do texto, sem repetir.
 * Ex.: distrato sem a data da entrega das chaves → ['Data da entrega das chaves'].
 */
export function camposEmBranco(texto, dados, tipo = '') {
  const def = TIPOS_DOCUMENTO[tipo];
  const rotulos = Object.fromEntries(((def && def.campos) || []).map(([k, r]) => [k, r]));
  const marcados = {};
  for (const [k, v] of Object.entries(dados.campos)) if (/_{5,}/.test(String(v ?? ''))) marcados[k] = `⟦${k}⟧`;
  if (!Object.keys(marcados).length) return [];
  const blocos = montarContrato(texto, { ...dados, campos: { ...dados.campos, ...marcados } });
  const achados = [];
  for (const b of blocos) {
    for (const m of (b.runs || []).map((r) => r.t).join('').matchAll(/⟦([a-z_]+)⟧/gi)) {
      const k = m[1].toLowerCase();
      const rotulo = rotulos[k] || ROTULOS_EM_BRANCO[k] || k.replace(/_/g, ' ');
      if (!achados.includes(rotulo)) achados.push(rotulo);
    }
  }
  return achados;
}

/**
 * Banco e contrato fictícios para o PDF de exemplo dos modelos (pessoa fictícia, CPF de teste 529.982.247-25; fiador com o
 * CPF de teste 111.444.777-35). ``emitentes``: as empresas do banco (o exemplo sai com a locadora de verdade); sem elas, uma de exemplo.
 */
export function exemploDeDocumento(emitentes = []) {
  const locadora = emitentes.length ? emitentes : [{ id: 1, nome: 'Empresa Exemplo', razao_social: 'EMPRESA LOCADORA EXEMPLO LTDA', cnpj: '11.222.333/0001-81',
    endereco_sede: 'Rua do Exemplo, 100, Centro, Curitiba/PR', assina_documentos: true, uf_sede: 'PR', ativo: true, cidade_documentos: 'Curitiba' }];
  const imovel = { id: 1, nome: 'Casa Exemplo', endereco: 'Rua das Flores, 120', complemento: 'Casa 3', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR', cep: '80000-000' };
  const c = { id: 1, imovel_id: 1, inquilino_nome: 'Maria de Teste Souza', inquilino_cpf: '529.982.247-25', inquilino_tipo: 'Pessoa física', inquilino_genero: 'Feminino',
    inquilino_nacionalidade: 'brasileira', inquilino_estado_civil: 'Solteiro(a)', inquilino_profissao: 'professora', inquilino_rg: '12.345.678-9',
    inquilino_endereco: 'Rua das Flores, 120, Casa 3, Centro, Curitiba/PR', finalidade: 'Residencial',
    aluguel_inicial: 190000, desconto_pontualidade_percentual: 10, dia_vencimento: 10, data_entrada: '2023-11-15', vigencia_inicio: '2023-11-15',
    vigencia_fim: '2026-05-14', prazo_meses: 30, prazo_tipo: 'Determinado', indice_correcao: 'IPCA', garantia_tipo: 'Fiador',
    conta_agua: 'Por conta do inquilino', conta_energia: 'Por conta do inquilino', conta_iptu: 'Por conta do inquilino', conta_seguro: 'Por conta do inquilino', conta_condominio: 'Não tem' };
  const fiador = { id: 1, contrato_id: 1, nome: 'José de Teste Lima', cpf: '111.444.777-35', genero: 'Masculino', nacionalidade: 'brasileiro', estado_civil: 'Solteiro(a)',
    profissao: 'comerciante', endereco: 'Rua dos Pinheiros, 45, Batel, Curitiba/PR', imovel_garantia: 'casa da Rua dos Pinheiros, 45, matrícula nº 1.234 do 1º Registro de Imóveis de Curitiba' };
  const d = { emitentes: locadora, participacoes: [], fiadores: [fiador], titularidades: [], listas: {}, imoveis: [imovel], contratos: [c] };
  return { d, c };
}

/** Valores de exemplo dos campos de um tipo de documento (os do PDF de exemplo). */
export const valoresDeExemplo = (tipo) => Object.fromEntries(((TIPOS_DOCUMENTO[tipo] || {}).campos || []).map(([k, , , ex]) => [k, ex]));

export const TIPO_ADITIVO_TROCA = 'Troca de titular';
/** Termo aditivo do novo valor negociado (renovação): o aceite do inquilino (e do fiador) é este termo assinado. */
export const TIPO_ADITIVO_VALOR = 'Novo valor';

/**
 * Termo aditivo de novo valor: ``a`` guarda data_vigencia, valor_anterior, valor_novo e percentual (bonificação combinada).
 * Ex.: R$ 2.000,00 → R$ 2.200,00 a partir de 01/12/2026, 10% → bonificado R$ 1.980,00.
 */
function dadosDoAditivoValor(d, c, a) {
  const dados = dadosDoContrato(d, c, { data: a.data, testemunhas: a.testemunhas || [] });
  const pct = a.percentual || 0;
  const bonificado = a.valor_novo - C.descontoPorPercentual(a.valor_novo, pct);
  const mesSeguinte = c.cobranca_mes_seguinte !== false;
  Object.assign(dados.campos, {
    numero_aditivo: `${a.numero || 1}º`,
    data_contrato: dataDoContratoOriginal(d, c),
    data_novo_valor: dataPorExtenso(a.data_vigencia),
    mes_novo_valor: mesPorExtenso(String(a.data_vigencia || '').slice(0, 7)),
    aluguel_anterior: valorComExtenso(a.valor_anterior || 0),
    aluguel_novo: valorComExtenso(a.valor_novo || 0),
    bonificacao_novo: percentualComExtenso(pct),
    aluguel_bonificado_novo: valorComExtenso(bonificado),
  });
  dados.condicoes.bonificacao = pct > 0;
  dados.condicoes.mes_seguinte = mesSeguinte;
  return dados;
}

/**
 * Fiadores do termo da troca de titular: os do contrato de quem entra; com a garantia que continua e quem entra ainda sem
 * fiador, os de agora do contrato de quem sai (eles só passam ao novo com o termo assinado, em `transferirHeranca`, e
 * precisam assinar concordando). Ex.: Pedro tem o fiador José; Lúcia assume com a garantia que continua → José no termo.
 */
export function fiadoresDaTroca(d, c, data) {
  const proprios = fiadoresNaData(d, c.id, data);
  const ant = c.contrato_anterior_id && d.contratos.find((x) => x.id === c.contrato_anterior_id);
  return proprios.length || !ant || c.garantia_na_troca === 'nova' ? proprios : fiadoresNaData(d, ant.id, data);
}

/**
 * Troca de titular com garantia nova em dinheiro que ainda não tem valor no cadastro de quem entra: 'caucao' (sem valor e sem
 * quantos aluguéis), 'deposito' (sem valor) ou null. Ex.: Pedro entra com "Caução" e o valor em branco → 'caucao': o termo sai
 * com o valor em branco e a tela avisa (antes saía "caução de R$ 0,00, correspondente a 0 aluguéis").
 */
export function garantiaNovaSemValor(c) {
  if (!c || c.garantia_na_troca !== 'nova') return null;
  if (c.garantia_tipo === 'Caução' && !(c.caucao_valor > 0) && !(c.caucao_meses > 0)) return 'caucao';
  if (['Depósito garantia', 'Fiador + depósito'].includes(c.garantia_tipo) && !(c.deposito_valor > 0)) return 'deposito';
  return null;
}

/**
 * Termo aditivo de troca de inquilino (herança do contrato). ``c``: o contrato do novo titular (continua o anterior);
 * ``a``: registro da tabela aditivos (data, aluguel na data da troca, testemunhas). Saem o titular anterior e o solidário dele;
 * entram o novo titular e o solidário dele (no texto, todos como locatários: {a:...|...} e {s:...|...}).
 * A troca vale a partir da entrada do novo titular; a data do contrato é a do contrato original (o primeiro da cadeia).
 */
function dadosDoAditivoTroca(d, c, a) {
  const ant = d.contratos.find((x) => x.id === c.contrato_anterior_id) || {};
  // fiadores: com a garantia que continua, os do contrato (ainda no de quem sai até o termo ser assinado)
  const dados = dadosDoContrato(d, c, { data: a.data, testemunhas: a.testemunhas || [], fiadores: fiadoresDaTroca(d, c, a.data) });
  const saiu = ant.id ? dadosDoContrato(d, ant, { data: a.data }) : { campos: { locatarios: '', solidario: '' }, assinaturas: [] };
  const saintes = [saiu.campos.locatarios, saiu.campos.solidario].filter(Boolean);
  const entrantes = [dados.campos.locatarios, dados.campos.solidario].filter(Boolean);
  const troca = c.data_entrada || c.vigencia_inicio || a.data;
  Object.assign(dados.campos, {
    numero_aditivo: `${a.numero || 1}º`,
    data_contrato: dataDoContratoOriginal(d, c),
    data_troca: dataPorExtenso(troca),
    data_vespera: dataPorExtenso(C.somarDias(troca, -1)),
    saintes: saintes.join('; e '),
    entrantes: entrantes.join('; e '),
    aluguel_atual: valorComExtenso(a.aluguel || c.aluguel_inicial || 0),
  });
  dados.condicoes.varios_entrantes = entrantes.length > 1;
  // garantia nova na troca: a de quem sai (valor guardado no termo, ou o do contrato dele) é devolvida ou deixa de valer
  const nova = c.garantia_na_troca === 'nova';
  const tipoAnt = ant.garantia_tipo || '';
  const dinheiroAnt = ['Caução', 'Depósito garantia', 'Fiador + depósito'].includes(tipoAnt);
  const valorAnt = a.garantia_anterior || (tipoAnt === 'Caução' ? ant.caucao_valor : ant.deposito_valor) || 0;
  dados.condicoes.garantia_nova = nova;
  // garantia em dinheiro de quem entra ainda sem valor: o termo sai com o valor em branco (antes, "R$ 0,00, correspondente a 0 aluguéis")
  if (nova && garantiaNovaSemValor(c) === 'caucao') Object.assign(dados.campos, { caucao_valor: `R$ ${LINHA_EM_BRANCO}`, caucao_meses: '______', caucao_meses_aluguel: '______ aluguéis' });
  if (nova && garantiaNovaSemValor(c) === 'deposito') dados.campos.deposito_valor = `R$ ${LINHA_EM_BRANCO}`;
  dados.condicoes.garantia_anterior_dinheiro = nova && dinheiroAnt;
  dados.condicoes.garantia_anterior_fianca = nova && !dinheiroAnt && ['Fiador', 'Seguro fiança'].includes(tipoAnt);
  dados.campos.garantia_anterior = !nova ? '' : dinheiroAnt ? `${tipoAnt === 'Caução' ? 'caução' : 'depósito de garantia'} de ${valorComExtenso(valorAnt)}`
    : tipoAnt === 'Fiador' ? 'fiança' : tipoAnt.toLocaleLowerCase('pt-BR');
  // garantia em dinheiro com os rendimentos da poupança até a troca (guardada no termo): o acerto entre quem sai e quem
  // entra (a garantia continua) ou o valor devolvido a quem sai (garantia nova)
  dados.condicoes.garantia_corrigida = a.garantia_corrigida > 0;
  dados.campos.garantia_corrigida = a.garantia_corrigida > 0 ? valorComExtenso(a.garantia_corrigida) : '';
  dados.campos.garantia_depositada = a.garantia_depositada > 0 ? valorComExtenso(a.garantia_depositada) : '';
  dados.quantidades.locatarios = Math.max(entrantes.length, 1);
  dados.quantidades.saintes = Math.max(saintes.length, 1);
  // assinam: locadora, quem sai, quem entra, fiadores e testemunhas
  const papel = (x, quem) => (['LOCATÁRIO', 'LOCATÁRIO SOLIDÁRIO'].includes(x.papel) ? { ...x, papel: `LOCATÁRIO ${quem}` } : x);
  const sai = saiu.assinaturas.filter((x) => x.papel.startsWith('LOCATÁRIO')).map((x) => papel(x, 'SAINTE'));
  const lista = dados.assinaturas.map((x) => papel(x, 'ENTRANTE'));
  const pos = lista.findIndex((x) => x.papel === 'LOCATÁRIO ENTRANTE');
  lista.splice(pos < 0 ? lista.length : pos, 0, ...sai);
  dados.assinaturas = lista;
  return dados;
}

// --------------------------------------------------------------------------
// Vistoria e recibo de entrega das chaves (mesmo papel timbrado do contrato)
// --------------------------------------------------------------------------
export const VISTORIA_INTRO = 'O presente relatório acusará as condições do imóvel; a ausência de qualquer observação indicará que está funcionando sem avarias.';
/** Textos padrão da vistoria; cada vistoria pode trocar (abertura e, na entrada, o texto final). */
export const VISTORIA_ABERTURA = `${VISTORIA_INTRO} Para mais detalhes, verifique a íntegra das fotos no link compartilhado por e-mail:`;
export const VISTORIA_ABERTURA_SEM_LINK = `${VISTORIA_INTRO} Para mais detalhes, verifique as fotos em anexo.`;
// mesmo prazo do contrato (parágrafo da cláusula da vistoria, decisão de 13/11/2026): dias úteis contados da entrega das chaves
export const vistoriaFinal = (dias = C.PRAZO_VISTORIA_ENTRADA) => `O LOCATÁRIO tem ${numeroComExtenso(dias)} dias úteis, contados da entrega das chaves, para apontar por escrito qualquer ponto não registrado nesta vistoria; depois disso, ela vale como aceita.
O imóvel deve ser devolvido nas mesmas condições descritas neste documento.`;
/** Texto padrão antigo (3 dias corridos): vistoria gravada com ele passa a usar o padrão de hoje. */
export const VISTORIA_FINAL_ANTIGA = `O LOCATÁRIO tem 3 (três) dias, a contar desta data, para apontar por escrito qualquer ponto não registrado nesta vistoria; depois disso, ela vale como aceita.
O imóvel deve ser devolvido nas mesmas condições descritas neste documento.`;
const semEspacosVistoria = (x) => String(x || '').replace(/\s+/g, ' ').trim();
/** Texto final da vistoria de entrada: o gravado, ou o padrão (em branco ou igual a um padrão antigo). */
export const textoFinalVistoria = (v) => {
  const t = String((v && v.texto_final) || '').trim();
  return !t || semEspacosVistoria(t) === semEspacosVistoria(VISTORIA_FINAL_ANTIGA) ? vistoriaFinal() : t;
};
export const VISTORIA_CONDICOES = `Imóvel entregue limpo.
Parte elétrica e hidráulica em perfeito funcionamento, exceto os pontos descritos acima.
Pintura, pisos, portas, janelas, vidros e móveis em bom estado, exceto os pontos descritos acima e/ou registrados nas fotos da vistoria.`;

const p = (t) => ({ tipo: 'paragrafo', runs: negritos(t) });
const it = (t) => ({ tipo: 'item', runs: negritos(t) });
const linhasDe = (texto) => String(texto || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);

/** Cabeçalho comum: imóvel, locadoras e locatário. */
function cabecalhoDoc(d, c, dados) {
  const imovel = d.imoveis.find((i) => i.id === c.imovel_id) || {};
  const pj = c.inquilino_tipo === 'Pessoa jurídica (empresa)';
  const descr = c.descricao_objeto ? `${c.descricao_objeto.charAt(0).toLocaleUpperCase('pt-BR')}${c.descricao_objeto.slice(1)}, no endereço ` : '';
  // cada parte do contrato numa linha
  return [
    it(`**IMÓVEL:** ${descr}${dados.campos.endereco_imovel || imovel.nome || ''}`),
    ...dados.locadoras.map((e) => it(`**LOCADORA:** ${(e.razao_social || e.nome).toLocaleUpperCase('pt-BR')}${e.cnpj ? `, CNPJ ${e.cnpj}` : ''}`)),
    it(`**LOCATÁRIO:** ${dados.campos.inquilino_nome}${c.inquilino_cpf ? `, ${pj ? 'CNPJ' : 'CPF'} ${c.inquilino_cpf}` : ''}`),
    ...(c.solidario_nome ? [it(`**LOCATÁRIO SOLIDÁRIO:** ${c.solidario_nome.toLocaleUpperCase('pt-BR')}${c.solidario_cpf ? `, ${rotuloDocumento(c.solidario_cpf)} ${c.solidario_cpf}` : ''}`)] : []),
  ];
}

/** Texto do descritivo: "## CÔMODO" vira subtítulo, "- item" vira marcador, as demais linhas ficam como estão. */
export function descritivoBlocos(texto) {
  // item do roteiro que ficou sem preencher ("- Piso e rodapé:") não sai no documento
  const linhas = linhasDe(texto).filter((l) => !/^[-•*]\s+[^:]*:$/.test(l));
  // cômodo que ficou sem nenhum item nem texto abaixo dele também não sai (título solto)
  return linhas.filter((l, n) => !l.startsWith('## ') || (linhas[n + 1] !== undefined && !linhas[n + 1].startsWith('## '))).map((l) => {
    if (l.startsWith('## ')) return { tipo: 'subsecao', runs: negritos(l.slice(3).toLocaleUpperCase('pt-BR')) };
    if (/^[-•*]\s+/.test(l)) return it(`• ${l.replace(/^[-•*]\s+/, '')}`);
    return it(l);
  });
}

/**
 * Vistoria de entrada ou de saída. ``v``: registro da tabela vistorias; ``leitura``: leitura dos relógios do dia (ou null).
 * Assinam as locadoras, o locatário, o solidário e os fiadores.
 */
export const SITUACOES_VISTORIA = ['Novo', 'Bom', 'Marcas de uso', 'Avaria', 'Não funciona', 'Não se aplica'];
/** Item marcado "Não se aplica": sai da vistoria e do modelo do imóvel. */
export const NAO_SE_APLICA = 'Não se aplica';
const GRAU = { Novo: 0, 'Ótimo': 1, Bom: 2, 'Marcas de uso': 3, Avaria: 4, 'Não funciona': 5 };
/** Na saída, o item piorou em relação à entrada? */
export const piorou = (entrada, saida) => GRAU[saida] !== undefined && GRAU[entrada] !== undefined && GRAU[saida] > GRAU[entrada];

/**
 * Vistoria de entrada que vale para o contrato (fonte única: comparação da saída, chaves do recibo, rotina e telas).
 * A do próprio contrato (a mais recente, se foi refeita); sem ela, troca de titular: sobe a cadeia e vale a do titular
 * anterior mais próximo que tem uma. Ex.: Pedro entrou em 10/01/2025 com vistoria; Lúcia assumiu em 01/04/2026 sem fazer
 * outra → a saída de Lúcia compara com a de Pedro (é a que integra o contrato, como diz o termo da troca). Se Lúcia fez a
 * dela na troca, vale a dela: é o estado em que ela recebeu o imóvel (o que piorou antes fica com quem saiu). Null se não há.
 */
export function vistoriaDeEntrada(d, c) {
  const vistos = new Set();
  for (let x = c; x && !vistos.has(x.id); x = x.contrato_anterior_id ? d.contratos.find((y) => y.id === x.contrato_anterior_id) : null) {
    vistos.add(x.id);
    const v = (d.vistorias || []).filter((y) => y.contrato_id === x.id && y.tipo === 'Entrada'
      && (x === c || !c.imovel_id || !y.imovel_id || y.imovel_id === c.imovel_id)).sort(C.maisRecentePrimeiro)[0];
    if (v) return v;
  }
  return null;
}

/**
 * Resultado da vistoria de saída registrada (fonte única do "Vistoria de saída" do cálculo final):
 * { texto: 'Não feita' | 'Sem pendências' | 'Com pendências', vistoria, pendencias: ['Sala – Teto (Avaria: infiltração)'] }.
 * Pendência = item pior que na entrada (ou, sem o item na entrada, "Avaria"/"Não funciona"); sem grade, as linhas "DIFERENÇA:" do descritivo.
 */
export function resultadoVistoriaSaida(d, c) {
  const vistoria = (d.vistorias || []).filter((v) => v.contrato_id === c.id && v.tipo === 'Saída').sort(C.maisRecentePrimeiro)[0] || null;
  if (!vistoria) return { texto: 'Não feita', vistoria: null, pendencias: [], reparos: [], totalReparos: 0, semValor: 0 };
  const entrada = vistoriaDeEntrada(d, c);
  const naEntrada = new Map(((entrada && entrada.itens) || []).map((x) => [`${x.comodo}|${x.item}`, x.situacao]));
  let pendencias = (vistoria.itens || []).filter((x) => {
    const ent = naEntrada.get(`${x.comodo}|${x.item}`);
    return ent ? piorou(ent, x.situacao) : ['Avaria', 'Não funciona'].includes(x.situacao);
  }).map((x) => `${x.comodo} – ${x.item} (${x.situacao}${x.obs ? `: ${x.obs}` : ''})`);
  if (!(vistoria.itens || []).length) pendencias = linhasDe(vistoria.descritivo).filter((l) => /DIFERENÇA/i.test(l)).map((l) => l.replace(/^[-•*]\s+/, ''));
  // B5 (revisão jurídica, 15/11): o valor de cada reparo, com o orçamento; entra no cálculo final (sem a escolha de o
  // inquilino consertar: depois de devolver as chaves, ele paga o reparo)
  const guardados = vistoria.reparos || {};
  const reparos = pendencias.map((p) => ({ pendencia: p, valor: guardados[p] ? guardados[p].valor : null, orcamento: guardados[p] ? guardados[p].orcamento || '' : '',
    pintura: guardados[p] && guardados[p].pintura !== undefined ? !!guardados[p].pintura : ehPintura(p),
    orcamento_valor: guardados[p] && Number.isInteger(guardados[p].orcamento_valor) ? guardados[p].orcamento_valor : null }));
  const totalReparos = reparos.reduce((s, x) => s + (x.valor || 0), 0);
  return { texto: pendencias.length ? 'Com pendências' : 'Sem pendências', vistoria, pendencias, reparos, totalReparos, semValor: reparos.filter((x) => x.valor === null).length };
}

/** Pendência que parece ser de pintura (a janela dos reparos já vem marcada; a equipe pode desmarcar ou marcar outra). */
export const ehPintura = (pendencia) => /pintur/i.test(String(pendencia || ''));

/**
 * Sugestão do valor do reparo de pintura no cálculo final (decisão do dono, 24/11/2026; regra `pintura_vida_meses`, padrão 48; era 36 até o advogado, 24/11/2026).
 * Pela vistoria de entrada do contrato (`pintura_nova`): pintura nova → o orçamento inteiro (o inquilino devolve pintado);
 * sem pintura nova → orçamento × (vida − meses de moradia) ÷ vida, mínimo zero; não informado (vistorias antigas) → sem
 * sugestão. Meses de moradia pelo mês comercial, da entrada do contrato da vistoria (na troca de titular sem vistoria nova,
 * a do titular anterior) até a saída. Devolve { caso: 'nova' | 'antiga' | 'sem_info' | 'sem_vistoria', valor, meses, vida, texto }.
 * Ex.: orçamento R$ 2.400,00, sem pintura nova, 24 meses → "R$ 2.400,00 × 24/48 = R$ 1.200,00".
 */
export function sugestaoPintura(d, c, orcamento) {
  const entrada = vistoriaDeEntrada(d, c);
  const vida = Number(regra('pintura_vida_meses', c)) || 48;
  if (!entrada) return { caso: 'sem_vistoria', valor: null, meses: null, vida, texto: 'Sem vistoria de entrada: confira como o imóvel foi entregue antes de cobrar a pintura.' };
  if (entrada.pintura_nova !== true && entrada.pintura_nova !== false) {
    return { caso: 'sem_info', valor: null, meses: null, vida, texto: `A vistoria de entrada (${C.dataBr(entrada.data)}) não diz se a pintura era nova: confira a vistoria de entrada e as fotos antes de dar o valor.` };
  }
  const dono = d.contratos.find((x) => x.id === entrada.contrato_id) || c;
  const inicio = dono.data_entrada || dono.vigencia_inicio || entrada.data;
  const meses = C.mesesDeMoradia(inicio, c.data_saida || C.hojeIso());
  const temOrcamento = Number.isInteger(orcamento) && orcamento >= 0;
  if (entrada.pintura_nova) {
    return { caso: 'nova', valor: temOrcamento ? orcamento : null, meses, vida,
      texto: `Pintura nova na entrada: o inquilino devolve pintado, pelo orçamento inteiro${temOrcamento ? ` = ${C.reais(orcamento)}` : ''}.` };
  }
  const resta = Math.max(0, vida - meses);
  const valor = temOrcamento ? Math.round((orcamento * resta) / vida) : null;
  const conta = temOrcamento ? `${C.reais(orcamento)} × ${resta}/${vida} = ${C.reais(valor)}` : `orçamento × ${resta}/${vida}`;
  return { caso: 'antiga', valor, meses, vida,
    texto: `Sem pintura nova na entrada: morou ${meses} ${meses === 1 ? 'mês' : 'meses'} (de ${C.dataBr(inicio)} a ${C.dataBr(c.data_saida || C.hojeIso())}); paga só o que faltava dos ${vida} meses da pintura: ${conta}.` };
}

/** Linha do reparo para o cálculo final e o e-mail. Ex.: "Sala – Porta (Avaria: riscada): R$ 350,00 (orçamento Pinturas Silva)". */
export const textoReparo = (x) => `${x.pendencia}: ${x.valor === null ? 'valor a definir' : C.reais(x.valor)}${x.orcamento ? ` (${x.orcamento})` : ''}`;

/** Texto do "Vistoria de saída" no cálculo final: vale a vistoria registrada; sem ela, o que foi guardado antes (dados antigos). */
export function textoVistoriaSaida(d, c, encerramento) {
  const r = resultadoVistoriaSaida(d, c);
  const guardado = encerramento && encerramento.vistoria_saida;
  if (!r.vistoria) return guardado || r.texto;
  return guardado === 'Contestada' ? `${r.texto} (contestada pelo inquilino)` : r.texto;
}

/** Vistoria de saída (B3): se o inquilino acompanhou. */
export const PRESENCA_VISTORIA_SAIDA = ['Acompanhou', 'Mandou representante', 'Não veio'];

export const FOTOS_VISTORIA = [['fachada', 'Fachada'], ['agua', 'Relógio de água'], ['energia', 'Relógio de energia'], ['gas', 'Relógio de gás'], ['disjuntores', 'Quadro de disjuntores']];

/** Modelo de vistoria do imóvel (texto): "## Cômodo" e um item por linha. Linha terminada em ":" (ex.: "Móvel:") fica de fora. */
export function lerModeloVistoria(texto) {
  const comodos = [];
  for (const l of linhasDe(texto)) {
    if (l.startsWith('## ')) comodos.push({ comodo: l.slice(3).trim(), itens: [] });
    else if (!/:$/.test(l)) {
      if (!comodos.length) comodos.push({ comodo: 'Geral', itens: [] });
      comodos.at(-1).itens.push(l.replace(/^[-•*]\s+/, ''));
    }
  }
  return comodos.filter((x) => x.itens.length);
}

/** Modelo de vistoria sem os itens indicados ([{ comodo, item }]); cômodos, lembretes e o resto do texto ficam como estão. */
export function tirarDoModelo(texto, tirar) {
  const fora = new Set(tirar.map((x) => `${x.comodo}|${x.item}`));
  let comodo = 'Geral';
  return String(texto || '').replace(/\r\n/g, '\n').split('\n').filter((l) => {
    const s = l.trim();
    if (s.startsWith('## ')) { comodo = s.slice(3).trim(); return true; }
    if (!s || /:$/.test(s)) return true;
    return !fora.has(`${comodo}|${s.replace(/^[-•*]\s+/, '')}`);
  }).join('\n');
}

/** Itens marcados na vistoria agrupados por cômodo, na ordem em que aparecem. */
function itensPorComodo(itens) {
  const grupos = [];
  for (const x of itens || []) {
    if ((!x.situacao && !x.obs) || x.situacao === NAO_SE_APLICA) continue;
    let g = grupos.find((y) => y.comodo === x.comodo);
    if (!g) grupos.push((g = { comodo: x.comodo, itens: [] }));
    g.itens.push(x);
  }
  return grupos;
}

/**
 * Vistoria de entrada ou de saída. ``v``: registro da tabela vistorias; ``leitura``: leitura dos relógios do dia (ou null);
 * ``fotos``: { fachada, agua, energia, gas, disjuntores } com { src, bytes, largura, altura } (as que existirem).
 * ``entradaItens``: na saída, os itens da vistoria de entrada (para comparar).
 */
export function vistoriaBlocos(d, c, v, leitura = null, fotos = {}, entradaItens = null) {
  const dados = dadosDoContrato(d, c, { data: v.data });
  const saida = v.tipo === 'Saída';
  const blocos = [{ tipo: 'titulo', runs: negritos(`VISTORIA DE ${saida ? 'SAÍDA' : 'ENTRADA'}`) }, ...cabecalhoDoc(d, c, dados)];
  blocos.push(it(`**DATA DA VISTORIA:** ${dataPorExtenso(v.data)}`));
  blocos.push(p(String(v.texto_abertura || '').trim() || (v.link_fotos ? VISTORIA_ABERTURA : VISTORIA_ABERTURA_SEM_LINK)));
  if (v.link_fotos) blocos.push({ tipo: 'link', url: /^https?:\/\//i.test(v.link_fotos) ? v.link_fotos : `https://${v.link_fotos}` });
  if (fotos.fachada) blocos.push({ tipo: 'fotos', grande: true, fotos: [{ ...fotos.fachada, legenda: 'Fachada do imóvel' }] });
  if (saida && v.comparar_com) blocos.push(p(`Esta vistoria de saída compara o imóvel com a vistoria de entrada de ${dataPorExtenso(v.comparar_com)}. Os itens marcados como **DIFERENÇA** são de responsabilidade do LOCATÁRIO, conforme o contrato.`));
  const chaves = linhasDe(v.chaves);
  if (chaves.length) blocos.push({ tipo: 'secao', runs: negritos(saida ? 'CHAVES E CONTROLES DEVOLVIDOS' : 'CHAVES E CONTROLES ENTREGUES') }, ...chaves.map((l) => it(`• ${l}`)));
  if (leitura) {
    const rel = [['agua', 'Água'], ['energia', 'Energia'], ['gas', 'Gás']].filter(([k]) => leitura[k]).map(([k, t]) => `${t}: ${leitura[k]}`);
    if (rel.length) blocos.push({ tipo: 'secao', runs: negritos('LEITURA DOS RELÓGIOS') }, it(rel.join('   ·   ')));
  }
  const registros = FOTOS_VISTORIA.filter(([k]) => k !== 'fachada' && fotos[k]).map(([k, t]) => ({ ...fotos[k], legenda: t }));
  if (registros.length) blocos.push({ tipo: 'secao', runs: negritos('REGISTROS: RELÓGIOS E QUADRO DE DISJUNTORES') }, { tipo: 'fotos', fotos: registros });
  blocos.push({ tipo: 'secao', runs: negritos('DESCRITIVO DO IMÓVEL') });
  const grupos = itensPorComodo(v.itens);
  const daEntrada = new Map((entradaItens || []).map((x) => [`${x.comodo}|${x.item}`, x.situacao]));
  for (const g of grupos) {
    blocos.push({ tipo: 'subsecao', runs: negritos(g.comodo.toLocaleUpperCase('pt-BR')) });
    if (saida && entradaItens) {
      const linhas = g.itens.map((x) => [x.item, daEntrada.get(`${x.comodo}|${x.item}`) || '—', x.situacao || '—', x.obs || '']);
      blocos.push({ tipo: 'tabela', cabecalho: ['Item', 'Na entrada', 'Na saída', 'Observação'], linhas,
        destaques: g.itens.map((x) => piorou(daEntrada.get(`${x.comodo}|${x.item}`), x.situacao)) });
    } else blocos.push({ tipo: 'tabela', cabecalho: ['Item', 'Situação', 'Observação'], linhas: g.itens.map((x) => [x.item, x.situacao || '—', x.obs || '']) });
  }
  if (grupos.length && linhasDe(v.descritivo).length) blocos.push({ tipo: 'subsecao', runs: negritos('OUTRAS OBSERVAÇÕES') });
  blocos.push(...descritivoBlocos(v.descritivo));
  if (saida && entradaItens && grupos.some((g) => g.itens.some((x) => piorou(daEntrada.get(`${x.comodo}|${x.item}`), x.situacao)))) {
    blocos.push(it('Os itens destacados pioraram em relação à vistoria de entrada.'));
  }
  blocos.push({ tipo: 'secao', runs: negritos('CONDIÇÕES GERAIS') }, ...linhasDe(v.condicoes).map(it));
  if (!saida) blocos.push(...linhasDe(textoFinalVistoria(v)).map(it));
  // B3: quem acompanhou a vistoria de saída; sem o locatário, o prazo para contestar o relatório enviado por e-mail
  if (saida && v.inquilino_presente) blocos.push(it(v.inquilino_presente === 'Não veio' ? 'O LOCATÁRIO, convidado por escrito, não compareceu. Este relatório lhe é enviado por e-mail, com 5 (cinco) dias úteis para contestar.' : `Vistoria acompanhada pelo LOCATÁRIO${v.inquilino_presente === 'Mandou representante' ? ', por pessoa autorizada por escrito' : ''}.`));
  blocos.push({ tipo: 'direita', runs: negritos(`${dados.campos.cidade}, ${dados.campos.data_assinatura}.`) });
  blocos.push({ tipo: 'assinaturas', pessoas: dados.assinaturas.filter((a) => !a.papel.startsWith('TESTEMUNHA')) });
  return { blocos, rodape: dados.rodape };
}

/** Recibo de entrega das chaves ao locatário (com espaço para data e hora do recebimento). */
export function reciboChavesBlocos(d, c, chaves, data = '') {
  const dados = dadosDoContrato(d, c, { data: data || undefined });
  const blocos = [{ tipo: 'titulo', runs: negritos('RECIBO DE ENTREGA DAS CHAVES') }, ...cabecalhoDoc(d, c, dados)];
  // imóvel sem chave nem controle (ex.: terreno): o termo registra só a entrega da posse
  const semChaves = !linhasDe(chaves).length && !!(d.imoveis.find((i) => i.id === c.imovel_id) || {}).sem_chaves;
  blocos.push(p(`O LOCATÁRIO declara, para os devidos fins, que neste ato recebe ${semChaves ? 'a posse do imóvel acima descrito, que não possui chaves nem controles' : 'as chaves do imóvel acima descrito'}, locado conforme o contrato de locação assinado, e que, a partir deste momento, é responsável pela sua utilização e conservação, assumindo as obrigações civis que forem de sua responsabilidade.`));
  if (!semChaves) blocos.push({ tipo: 'secao', runs: negritos('RELAÇÃO DE CHAVES E CONTROLES ENTREGUES') }, ...(linhasDe(chaves).length ? linhasDe(chaves).map((l) => it(`• ${l}`)) : [it('• ______________________________________________'), it('• ______________________________________________')]));
  blocos.push(it(data ? `Data do recebimento: ${dataPorExtenso(data)}, às ____:____.` : 'Data do recebimento: _____/_____/_________, às ____:____.'));
  // a entrega é feita por quem estiver no dia: a locadora assina pelo representante, sem o nome
  const pessoas = dados.assinaturas.filter((a) => ['LOCATÁRIO', 'LOCATÁRIO SOLIDÁRIO', 'LOCADORA'].includes(a.papel))
    .map((a) => (a.papel === 'LOCADORA' ? { ...a, extra: 'REPRESENTANTE DA ADMINISTRADORA' } : a));
  blocos.push({ tipo: 'assinaturas', pessoas });
  return { blocos, rodape: dados.rodape };
}
