// Peças usadas por todas as telas: componentes de HTML (botão, link, etiqueta), acesso ao banco em memória, histórico,
// pastas e arquivos anexados (nomes, herança na troca de titular, limpeza), estilo dos alertas e caixa de arquivos.
import { alterar, aviso, E, janela, login, mostrar, podeUsuario } from '../app.js';
import * as S from '../armazenamento.js';
import * as C from '../calculos.js';
import { compBr, dataBr, pct, reais } from '../calculos.js';
import { ACEITA_DOCUMENTOS, esc } from '../formularios.js';
import { rotuloCampo, valorTexto } from '../exportar.js';
import * as P from '../poupanca.js';
import * as R from '../regras.js';
import * as AI from '../arquivo-impresso.js';
import * as FO from '../ficha-online.js';
import * as AS from '../assinatura.js';

/**
 * Tela de "não encontrado" com caminho de volta (ex.: endereço antigo ou registro excluído). `explica`: a frase de baixo
 * (vazia nas telas que só orientam, como "Escolha os documentos na pasta do inquilino").
 */
export const ENDERECO_ANTIGO = 'O endereço pode ser antigo ou o registro foi excluído.';
export const naoEncontrado = (titulo, href = '#/', texto = 'Voltar ao painel', explica = ENDERECO_ANTIGO) => `<h1>${esc(titulo)}</h1>
  ${explica ? `<p class="suave">${esc(explica)}</p>` : ''}<p class="acoes">${link(href, texto, 'botao')}${href !== '#/' ? ` ${link('#/', 'Voltar ao painel', 'botao secundario')}` : ''}</p>`;

/** Estado de tela que passa de um assunto a outro: troca de titular escolhida no contrato novo; pagamento com valor diferente aguardando a NF. */
export const memoria = { continuacao: null, pagamentoDivergente: null, formularioAberto: null };

// --------------------------------------------------------------------------
// Pequenos componentes
// --------------------------------------------------------------------------
export const botao = (acao, texto, dados = {}, cls = 'secundario pequeno', confirmar = '') => `<button type="button" class="${cls}"${cls === 'x-excluir' ? ' title="Excluir" aria-label="Excluir"' : ''} data-acao="${acao}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')} ${confirmar ? `data-confirmar="${esc(confirmar)}"` : ''}>${texto}</button>`;

export const link = (hash, texto, cls = 'botao secundario pequeno') => `<a class="${cls}" href="${hash}">${texto}</a>`;

export const etiqueta = (texto, tipo) => `<span class="etiqueta ${tipo}">${esc(texto)}</span>`;

export const situacao = (s) => etiqueta(s, { 'Paga em dia': 'ok', 'Paga com atraso': 'aviso', 'Em aberto': 'neutra', Carência: 'info', 'Em acordo': 'info', 'Descontado da garantia': 'info', 'Quitado pela reserva': 'ok', 'Paga em parte': 'aviso' }[s] || 'neutra');

export const item = (rotulo, valor) => `<div><div class="rotulo">${esc(rotulo)}</div><div class="valor">${valor}</div></div>`;

export const opera = () => podeUsuario('operador');

/**
 * Poupança da garantia (poupanca.js): as taxas já guardadas no banco e o que grava as que vierem do Banco Central (só quem
 * lança grava; quem só consulta usa as trazidas só nesta sessão). Ex.: ``P.poupancaDaGarantia(movimentos, ate, fetch, taxasDaPoupanca())``.
 */
export const taxasDaPoupanca = () => ({ guardadas: P.taxasGuardadas(E.d), guardar: opera() ? (novas) => alterar((db) => R.guardarTaxasPoupanca(db, novas, login())) : null });

/**
 * Parte do programa que só carrega quando é usada (planilha/PDF de tudo, regras em texto, passagem para a nuvem):
 * ``importar`` = () => import('../arquivo.js'). Se não carregar (sem internet e ainda não guardada no aparelho, ou o site
 * fora do ar), aparece uma mensagem simples; o motivo de verdade fica no console.
 */
export async function carregarParte(importar) {
  try {
    return await importar();
  } catch (e) {
    console.error(e);
    throw new C.ErroUsuario('Não deu para abrir esta parte do programa agora (sem internet ou o site fora do ar). Tente de novo daqui a pouco.');
  }
}

/**
 * Telas raras carregadas só quando usadas (mutirão de 16/11, 2ª rodada): as ações e os formulários delas (botões data-acao e
 * data-form) entram em ACOES/FORMULARIOS pelo nome; cada um carrega a parte na 1ª vez e chama o de verdade.
 * O arquivo precisa estar em ADIADOS do sw.js (sem internet); tests/telas.test.mjs confere a lista de nomes contra a parte.
 */
export const PARTES_ADIADAS = {
  pessoa: { importar: () => import('./pessoa.js'), acoes: ['ACOES_PESSOA', ['escolherPessoa', 'baixarDadosPessoa', 'apagarPessoa']], formularios: ['FORMULARIOS_PESSOA', ['buscarPessoa']] },
  regras: { importar: () => import('./regras-sistema.js'), acoes: ['ACOES_REGRAS', ['restaurarVersaoRegras', 'excluirVersaoRegras', 'voltarRegrasPadrao', 'baixarArquivoRegras', 'carregarArquivoRegras', 'excluirPerfilRegras']],
    formularios: ['FORMULARIOS_REGRAS', ['regrasSistema', 'salvarVersaoRegras', 'perfilRegras']] },
  regua: { importar: () => import('./regua.js'), acoes: ['ACOES_REGUA', ['recusarRegua', 'copiarRegua', 'abrirReguaGmail', 'enviarReguaSelecionados']] },
  nuvem: { importar: () => import('./nuvem.js'), acoes: ['ACOES_NUVEM', ['desligarAparelho', 'levarParaNuvem', 'resolverConflito', 'acertarPastaConflito', 'esquecerRecusas', 'baixarRecusa', 'esquecerRecusa',
    'baixarNaoEnviado', 'baixarBackupNuvem', 'restaurarBackupNuvem', 'esquecerNaoEnviado']] },
  nfse: { importar: () => import('./nfse.js'), acoes: ['ACOES_NFSE', ['pedirNfse', 'conferirNfse', 'tirarNfseDaFila', 'baixarNfse', 'completarIbge', 'emitirNfseDoMes', 'baixarFechamentoNfse']], formularios: ['FORMULARIOS_NFSE', ['cancelarNfse']] },
  certificado: { importar: () => import('./certificado.js'), acoes: ['ACOES_CERTIFICADO', ['anexarCertificado', 'removerCertificado', 'assinaturaDigital', 'autorizarComputador', 'aprovarAssinaturaFila', 'confirmarCertificadoAssinatura']] },
  // TEMPORÁRIA (20/11/2026): teste de todos os PDFs pelo dono; apagar depois do teste
  testePdfs: { importar: () => import('./teste-pdfs.js'), acoes: ['ACOES_TESTE_PDFS', ['testePdfRecibo', 'testePdfCarta']] },
};

/** A parte adiada (carregada na 1ª vez). */
export const parteAdiada = (qual) => carregarParte(PARTES_ADIADAS[qual].importar);

/** { nome: função } das ações (tipo 'acoes') ou formulários ('formularios') das partes adiadas, para juntar em ACOES/FORMULARIOS. */
export function adiados(tipo) {
  const out = {};
  for (const [qual, p] of Object.entries(PARTES_ADIADAS)) {
    if (!p[tipo]) continue;
    const [objeto, nomes] = p[tipo];
    for (const nome of nomes) out[nome] = async (...args) => (await parteAdiada(qual))[objeto][nome](...args);
  }
  return out;
}

/** Desfazer a numeração apaga as NFs do ciclo: só o administrador (a nuvem recusa o apagar NF do operador). */
export const SO_ADMIN_NUMERACAO = 'Só o administrador desfaz a numeração das NFs (as NFs desfeitas são apagadas da lista).';

export const d = () => E.d;

// a conferência da assinatura digital (assinatura.js, melhoria 66) usa as empresas do cadastro e os certificados confirmados
// pelo administrador em Empresas (raiz `certificados_assinatura`, só ele grava: SO_ADMIN do cofre)
AS.ligarConferencia(() => ({ cnpjs: ((E.d && E.d.emitentes) || []).map((e) => e.cnpj), certificados: (E.d && E.d.certificados_assinatura) || [] }));

// Registro pelo código nas telas: um Map por tabela, montado na 1ª busca e usado enquanto a lista for a mesma (o banco da tela
// não muda por dentro: cada gravação monta outro). Antes cada busca percorria a tabela inteira (Boletos: 23 ms; NF: 13 ms).
// Com código repetido fica o primeiro, como no `find`.
const indicesPorId = new WeakMap(); // lista → { n, porId }
export const buscar = (t, id) => {
  const lista = E.d && E.d[t];
  if (!Array.isArray(lista)) return R.buscar(E.d, t, id);
  let ix = indicesPorId.get(lista);
  if (!ix || ix.n !== lista.length) {
    const porId = new Map();
    for (const r of lista) if (r && !porId.has(r.id)) porId.set(r.id, r);
    ix = { n: lista.length, porId };
    indicesPorId.set(lista, ix);
  }
  return ix.porId.get(Number(id));
};

export const ordenar = (lista, campo) => [...lista].sort((a, b) => String(a[campo] || '').localeCompare(String(b[campo] || ''), 'pt-BR'));

export const competenciaPadrao = () => C.somarMeses(C.competenciaDe(C.hojeIso()), -1);

/** Endereço do imóvel por extenso (rua e número, bairro, cidade/UF, CEP): na tela com " · ", no cadastro do inquilino com vírgulas. */
export const endereco = (i, sep = ' · ') => [R.enderecoCompleto(i), i.bairro, i.cidade ? `${i.cidade}${i.uf ? `/${i.uf}` : ''}` : '', i.cep ? `CEP ${i.cep}` : ''].filter(Boolean).join(sep);

export function multaJurosTexto(cb) {
  if (!cb.data_pagamento) return '';
  if (!cb.dias_atraso || !(cb.multa || cb.juros)) return '<span class="suave">sem multa e juros</span>';
  return `Multa ${pct(cb.multa_percentual)} = <b>${reais(cb.multa)}</b><br>Juros ${pct(cb.juros_mensal_percentual)} a.m. × ${C.plural(cb.dias_atraso, 'dia')} = <b>${reais(cb.juros)}</b>`;
}

/** Valor do Histórico como na janela do Desfazer: dinheiro em reais, datas em dia/mês/ano, sim/não ("(vazio)" sem valor). */
const textoValor = (k, v) => {
  if (v === null || v === undefined || v === '') return '(vazio)';
  if (Array.isArray(v)) return v.length ? `${v.length} ${v.length === 1 ? 'item' : 'itens'}` : '(nenhum)';
  if (typeof v === 'object') return Object.entries(v).filter(([, x]) => x !== null && x !== undefined && x !== '').map(([kk, x]) => `${rotuloCampo(kk)}: ${textoValor(kk, x)}`).join('; ') || '(vazio)';
  return valorTexto(k, v);
};

/** Uma linha por campo que mudou: "Aluguel inicial: R$ 1.800,00 → R$ 1.900,00"; objeto (config) vira os subcampos que mudaram. */
function linhasDaMudanca(k, m, tabela) {
  const rot = rotuloCampo(k, tabela);
  const de = m.de; const para = m.para;
  const objeto = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (objeto(de) || objeto(para)) {
    const a = objeto(de) ? de : {}; const b = objeto(para) ? para : {};
    const chaves = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((kk) => JSON.stringify(a[kk] ?? null) !== JSON.stringify(b[kk] ?? null));
    if (chaves.length) return chaves.map((kk) => `<div>${esc(rot)} › ${esc(rotuloCampo(kk))}: ${esc(textoValor(kk, a[kk]))} → ${esc(textoValor(kk, b[kk]))}</div>`).join('');
  }
  return `<div>${esc(rot)}: ${esc(textoValor(k, de))} → ${esc(textoValor(k, para))}</div>`;
}

/**
 * Tabela do histórico. ``desfazer`` (só na página Histórico, para o administrador): { pode: Set "índice:campo", indice: Map registro → índice }
 * mostra a caixinha e o botão ↶ nos campos que podem voltar agora (sempre o mais recente de cada campo).
 */
export function tabelaHistorico(lista, desfazer = null) {
  const linhas = lista.map((h) => {
    let det = '';
    if (h.acao === 'Alteração' && h.detalhes) {
      const i = desfazer ? desfazer.indice.get(h) : -1;
      // a gravação inteira volta junta (item 39): um botão por linha; a janela mostra antes o que volta e os boletos recalculados
      const itens = desfazer ? R.gravacaoDesfazivel(d(), i, desfazer.pode) : null;
      det = Object.entries(h.detalhes).map(([k, m]) => (m && typeof m === 'object' && ('de' in m || 'para' in m)
        ? linhasDaMudanca(k, m, h.tabela)
        : `<div>${esc(rotuloCampo(k, h.tabela))}: ${esc(textoValor(k, m))}</div>`)).join('')
        + (itens ? `<div class="acoes"><label class="check-mini" title="Marcar para desfazer junto com outras"><input type="checkbox" data-desfazer value="${esc(itens.join(','))}"></label>
          ${botao('desfazerAlteracao', '↶ Desfazer esta alteração', { itens: itens.join(',') }, 'secundario pequeno')}</div>` : '');
    } else if (h.detalhes) {
      det = `<details><summary>ver</summary>${Object.entries(h.detalhes).map(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) && ('de' in v || 'para' in v)
        ? linhasDaMudanca(k, v, h.tabela) : `<div>${esc(rotuloCampo(k, h.tabela))}: ${esc(textoValor(k, v))}</div>`)).join('')}</details>`;
    }
    return `<tr><td class="nw">${C.dataHoraBr(h.quando)}</td><td>${esc(h.usuario)}</td>
      <td>${esc(h.acao)}${h.tabela ? ` · ${esc(R.TABELAS[h.tabela] || h.tabela)}` : ''}${h.descricao ? `<br><span class="suave">${esc(h.descricao)}</span>` : ''}</td>
      <td class="detalhes">${det}</td></tr>`;
  }).join('');
  return `<div class="rolagem"><table><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Detalhes</th></tr>${linhas || '<tr><td colspan="4" class="suave">Nada registrado ainda.</td></tr>'}</table></div>`;
}

/** As `n` entradas mais recentes do histórico que passam no filtro, da mais nova para a mais velha (anda de trás para a frente e para em `n`). */
export const ultimos = (filtro, n = 40) => {
  const h = d().historico; const out = [];
  for (let i = h.length - 1; i >= 0 && out.length < n; i -= 1) if (filtro(h[i], i, h)) out.push(h[i]);
  return out;
};

// --------------------------------------------------------------------------
// Pastas de arquivos
// --------------------------------------------------------------------------
export const SUB_DOCS = 'Matrículas';

/** Nome antigo da pasta das matrículas (renomeada em organizarPastas). */
const SUB_DOCS_ANTIGA = 'Documentos do imóvel';

/** Pasta dos inquilinos dentro da pasta do imóvel: "Imóvel/Inquilinos/Fulano (01-03-2025 a 31-08-2026)". */
export const SUB_INQUILINOS = 'Inquilinos';

export const SUB_ANUNCIO = 'Anúncio';

/** Subpastas do imóvel para cada caixa de arquivos. */
/** Arquivo da matrícula: fica nos documentos do imóvel, com o nome começando por "Matricula". */
export const ehMatricula = (nome) => /^matr[ií]cula/i.test(nome);

const SUBPASTAS = { imovel: SUB_DOCS, matricula: SUB_DOCS, anuncio: SUB_ANUNCIO, iptu: 'IPTU (guias)', reformas: 'Reformas', contas: 'Contas pagas' };

/** Cópia para o contador: "_Contador/<Empresa>/<AAAA-MM>" (escopo `contador`); o id junta a empresa e o mês (empresa 1, 2026-11 → 1202611). */
export const PASTA_CONTADOR = '_Contador';
export const decodificarIdContador = R.decodificarIdContador; // uma conta só (regras.js)
const pastaContador = () => (d().config_banco && d().config_banco.pasta_contador) || PASTA_CONTADOR;

/** Apólices do seguro obrigatório: subpasta dentro da pasta do inquilino (antes ficava na pasta do imóvel). */
const SUB_SEGURO = 'Seguro (apólices)';

export const PASTA_SEM_IMOVEL = 'Sem imóvel';

/** Fichas em análise: uma pasta por ficha (sem acento, como os nomes gravados pelo sistema). */
export const PASTA_FICHAS = 'Fichas em analise';
/** Nome da pasta da ficha, escolhido ao criar e que não muda depois. Ex.: "Maria Souza (ficha 12-11-2026)". */
export const nomePastaFicha = (f) => S.limparNome(`${f.inquilino_nome} (ficha ${dataBr(f.data_recebida || C.hojeIso()).replace(/\//g, '-')})`);
/**
 * Pasta de uma ficha nova que nenhuma outra ficha usa (busca de 24/11, FIC-06): duas fichas com o mesmo nome no mesmo dia
 * dividiam a pasta (levar ao contrato ou excluir uma levava os arquivos da outra). Ex.: "Maria Souza (ficha 12-11-2026 2)".
 */
export function pastaFichaLivre(f, fichas = d().fichas || []) {
  const usadas = new Set(fichas.filter(Boolean).map((x) => String(x.pasta || nomePastaFicha(x)).toLowerCase()));
  const base = nomePastaFicha(f);
  if (!usadas.has(base.toLowerCase())) return base;
  const data = dataBr(f.data_recebida || C.hojeIso()).replace(/\//g, '-');
  for (let n = 2; ; n += 1) {
    const nome = S.limparNome(`${f.inquilino_nome} (ficha ${data} ${n})`);
    if (!usadas.has(nome.toLowerCase())) return nome;
  }
}

/** Pasta-mãe dos arquivos do inquilino (partes do caminho): "Imóvel/Inquilinos", ou "Sem imóvel". */
export function pastaPaiContrato(c) {
  const i = c.imovel_id ? buscar('imoveis', c.imovel_id) : null;
  return i ? [i.pasta || i.nome, SUB_INQUILINOS] : [PASTA_SEM_IMOVEL];
}

export function nomePastaContrato(c) {
  const fmt = (x) => (x ? dataBr(x).replace(/\//g, '-') : '-');
  return S.limparNome(`${c.inquilino_nome} (${fmt(c.data_entrada)} a ${fmt(c.data_saida)})`);
}

/** Guias do IPTU por ano: o id junta imóvel e ano (imóvel 5, 2026 → 52026), numa subpasta do ano. */
export const idGuiasDoAno = (imovelId, ano) => imovelId * 10000 + ano;

function imovelDoEscopo(escopo, id) { return ['iptuano', 'contasano'].includes(escopo) ? Math.floor(id / 10000) : id; }

/** Documentos de entrada assinados: subpasta dentro da pasta do inquilino. */
const SUB_ASSINADOS = 'Documentos assinados';

/** Termos aditivos, cartas de reajuste e outras comunicações ao inquilino (antes: "Termos aditivos", renomeada em organizarPastas). */
const SUB_ADITIVOS = 'Aditivos, correções e comunicação';
const SUB_ADITIVOS_ANTIGA = 'Termos aditivos';

const escopoDoContrato = (escopo) => ['contrato', 'assinados', 'aditivos', 'seguro'].includes(escopo);

const SUB_DO_ESCOPO = { assinados: SUB_ASSINADOS, aditivos: SUB_ADITIVOS, seguro: SUB_SEGURO };

export const vinculoDoEscopo = (escopo, id) => (escopo === 'ficha' ? {} : escopoDoContrato(escopo) ? { contrato_id: Number(id), imovel_id: buscar('contratos', id).imovel_id }
  : escopo === 'contador' ? {} : { imovel_id: imovelDoEscopo(escopo, Number(id)) });

/** Identifica a pasta de verdade (dois contratos podem usar a mesma pasta): "Imóvel/Inquilino (datas)/Aditivos, correções e comunicação". */
export function chavePasta(escopo, id) {
  if (escopo === 'ficha') { const f = buscar('fichas', id); return f ? [PASTA_FICHAS, f.pasta].join('/') : null; }
  if (escopoDoContrato(escopo)) {
    const c = buscar('contratos', id);
    return c ? [...pastaPaiContrato(c), c.pasta || nomePastaContrato(c), SUB_DO_ESCOPO[escopo] || ''].join('/') : null;
  }
  if (escopo === 'contador') {
    const { emitenteId, comp } = decodificarIdContador(Number(id));
    const e = buscar('emitentes', emitenteId);
    return e ? [pastaContador(), e.nome, comp].join('/') : null;
  }
  const i = buscar('imoveis', imovelDoEscopo(escopo, id));
  return i ? [i.pasta || i.nome, escopo, ...(escopo === 'contasano' ? [String(Number(id) % 10000)] : [])].join('/') : null;
}

/** Depois de apagar o arquivo de um campo do formulário: troca só o quadro "Já guardado" (sem redesenhar a página). */
export function arquivoApagadoNoFormulario(el, nome) {
  const caixa = el.closest('.arquivo-guardado');
  if (caixa) caixa.outerHTML = `<div class="ajuda"><span class="etiqueta aviso">Arquivo apagado</span> ${esc(nome)}. Para anexar outro, escolha o arquivo acima.</div>`;
  aviso(`Arquivo apagado: ${nome}.`);
}

/**
 * Troca de titular: traz do contrato anterior as correções, a caução (com os comprovantes, que mudam de pasta) e os boletos
 * a partir da data da troca (R.transferirHeranca). Avisa o que foi feito.
 */
export async function trazerHeranca(id) {
  let r = null;
  await alterar((db) => {
    // o nome da pasta do anterior muda com a data de saída: guarda o atual antes do fim do vínculo (os arquivos estão nele)
    const a = R.contratoHerdado(db, R.buscar(db, 'contratos', Number(id)));
    if (a && !a.pasta) R.atualizar(db, 'contratos', a.id, { pasta: nomePastaContrato(a) }, login(), 'Pasta de arquivos');
    r = R.transferirHeranca(db, Number(id), login());
  });
  if (!r) return null;
  // termo certo anexado depois de um "não valeu": pagamento do novo titular que já tinha sido devolvido (voltarPagamentosDoNovo)
  if (r.pagamentosDevolvidos && r.pagamentosDevolvidos.length) {
    const nome = buscar('contratos', id).inquilino_nome;
    aviso(`Atenção: ${r.pagamentosDevolvidos.map((x) => `o pagamento de ${compBr(x.cobranca.competencia)} (${reais(x.valor)})`).join(', ')} de ${nome} já tinha sido devolvido: cobre de novo (desfaça o pagamento do boleto e registre quando pagar).`, 'aviso');
  }
  if (r.agendada) {
    await arquivosParaHerdeiro(r.anterior.id, id, r.arquivosReserva, false);
    const n = buscar('contratos', id);
    if (r.aguardaAditivo) {
      aviso(`${n.inquilino_nome} assume o contrato de ${r.anterior.inquilino_nome} quando o termo aditivo for assinado. Até lá, os boletos, as correções, a garantia, o seguro e a reserva continuam com ${r.anterior.inquilino_nome}.`, 'info');
      return r;
    }
    aviso(`${n.inquilino_nome} assume o contrato de ${r.anterior.inquilino_nome} em ${dataBr(r.data)}. Até ${dataBr(C.somarDias(r.data, -1))}, os boletos, a garantia, o seguro e a reserva continuam com ${r.anterior.inquilino_nome} (o último boleto sai proporcional aos dias). A partir de ${dataBr(r.data)}, os boletos saem para ${n.inquilino_nome}${r.boletosMovidos ? ` (${r.boletosMovidos === 1 ? 'o boleto já gerado de depois da troca passou' : `os ${r.boletosMovidos} boletos já gerados de depois da troca passaram`} para ${n.inquilino_nome})` : ''}${r.noBanco ? `; ${r.noBanco} boleto(s) de ${r.anterior.inquilino_nome} emitido(s) no banco ficaram com ele: cancele no banco` : ''}: o resto passa ao abrir o Painel nesse dia ou depois.`, 'info');
    return r;
  }
  if (r.arquivos.length) {
    try {
      const de = await pastaDoEscopo('contrato', r.anterior.id, false);
      const para = await pastaDoEscopo('contrato', Number(id));
      for (const nome of [...new Set(r.arquivos)]) {
        try {
          await S.escreverTexto(para, nome, await S.abrirArquivo(de, nome));
          await de.removeEntry(nome);
        } catch { /* arquivo já não estava na pasta do anterior */ }
      }
    } catch { /* pasta do anterior não existe */ }
  }
  for (const nome of r.arquivosReserva || []) {
    try { await S.escreverTexto(await pastaDoEscopo('contrato', Number(id)), nome, await S.abrirArquivo(await pastaDoEscopo('contrato', r.anterior.id, false), nome)); } catch { /* sem o arquivo */ }
  }
  await arquivosParaHerdeiro(r.anterior.id, id, r.arquivosSeguro, true, 'seguro');
  await organizarPastas([r.anterior.id]);
  const c = buscar('contratos', id);
  const partes = [r.correcoes && `${r.correcoes} correção(ões) do aluguel`, r.garantia && `a garantia (${c.garantia_tipo})`, r.arquivosSeguro && r.arquivosSeguro.length && 'o seguro (apólice e documentos)',
    r.boletosMovidos && `${r.boletosMovidos} boleto(s) (a NF sai no nome do novo titular)`].filter(Boolean);
  aviso(`${c.inquilino_nome}: contrato continuado de ${r.anterior.inquilino_nome} desde ${dataBr(r.data)}. Fim do vínculo do anterior em ${dataBr(C.somarDias(r.data, -1))}; reajuste no aniversário do contrato original${partes.length ? `; vieram ${partes.join(', ')}` : ''}.${r.comNf ? ` ${r.comNf} boleto(s) depois da troca já com NF emitida ficaram com ${r.anterior.inquilino_nome}: confira.` : ''}${r.noBanco ? ` ${r.noBanco} boleto(s) de ${r.anterior.inquilino_nome} já emitido(s) no banco ficaram com ele (o novo titular já tem o do mesmo mês): cancele no banco e exclua.` : ''}`, r.noBanco ? 'aviso' : 'info');
  return r;
}

/** Muda (ou copia) arquivos da pasta do contrato anterior para a do novo titular (escopo 'seguro': as apólices). */
async function arquivosParaHerdeiro(anteriorId, novoId, nomes, mover = true, escopo = 'contrato') {
  if (!nomes || !nomes.length) return;
  let de;
  try { de = await pastaDoEscopo(escopo, anteriorId, false); } catch { return; } // pasta do anterior não existe
  const para = await pastaDoEscopo(escopo, Number(novoId));
  for (const nome of [...new Set(nomes)]) {
    try {
      await S.escreverTexto(para, nome, await S.abrirArquivo(de, nome));
      if (mover) await de.removeEntry(nome);
    } catch { /* arquivo já não estava na pasta do anterior */ }
  }
}

/** Herança já feita com a garantia ou a reserva ainda no contrato anterior: completa (R.completarHeranca) e avisa. */
async function completarHeranca(id) {
  let r = null;
  await alterar((db) => {
    const a = R.contratoHerdado(db, R.buscar(db, 'contratos', Number(id)));
    if (a && !a.pasta) R.atualizar(db, 'contratos', a.id, { pasta: nomePastaContrato(a) }, login(), 'Pasta de arquivos');
    r = R.completarHeranca(db, Number(id), login());
  });
  if (!r) return null;
  await arquivosParaHerdeiro(r.anterior.id, id, r.arquivos, true);
  await arquivosParaHerdeiro(r.anterior.id, id, r.arquivosReserva, false);
  await arquivosParaHerdeiro(r.anterior.id, id, r.arquivosSeguro, true, 'seguro');
  await organizarPastas([r.anterior.id]);
  const c = buscar('contratos', id);
  const trazidos = [r.garantia && 'garantia (correções, complementos e aplicações)', r.aplicacoes && `${r.aplicacoes} aplicação(ões) da garantia, com o comprovante`,
    r.correcoes && `${r.correcoes} correção(ões) da caução`, r.boletos && `${r.boletos} boleto(s) de depois da troca (pagamentos passam a constar do titular)`, r.reserva && `reserva de ${reais(c.reserva_valor)}`, r.seguro && 'seguro (apólice e documentos)'].filter(Boolean);
  const pagamento = (r.comprovanteAnterior || []).length ? ` O comprovante e a data do pagamento da garantia voltaram a aparecer no contrato de ${r.anterior.inquilino_nome} (quem pagou) e continuam aqui como herdados.` : '';
  aviso(`${c.inquilino_nome}: ${trazidos.length ? `${trazidos.join(', ')} trazido(s) do contrato de ${r.anterior.inquilino_nome}.` : 'troca de titular conferida.'}${pagamento}`, 'info');
  return r;
}

/** Há formulário aberto na página (o usuário pode estar digitando)? A mesma conferência da mudança vinda de outro aparelho (app.js). */
/** O filtro e a busca (``data-form="ir"``, só mudam o endereço) não contam: não há o que perder neles. */
export const SELETOR_FORMULARIO = 'main form[data-form]:not([data-form="ir"])';
export const formularioAberto = () => !!document.querySelector(SELETOR_FORMULARIO);

/**
 * ``fetch`` com tempo-limite (8 segundos): consulta a outro site (CEP, Receita, Banco Central) ou à nuvem que não responde
 * deixava a tela esperando sem fim. Passado o tempo, lança um erro com ``semResposta`` e a mensagem "sem resposta, tente de novo".
 */
export const TEMPO_DE_RESPOSTA = 8000;
export async function buscarComLimite(url, opcoes = {}, ms = TEMPO_DE_RESPOSTA) {
  const controle = typeof AbortController !== 'undefined' ? new AbortController() : null;
  // o relógio continua valendo enquanto o corpo da resposta é lido (resposta que começa e para no meio)
  const relogio = controle ? setTimeout(() => controle.abort(), ms) : null;
  try {
    return await fetch(url, controle ? { ...opcoes, signal: controle.signal } : opcoes);
  } catch (e) {
    clearTimeout(relogio);
    if (controle && controle.signal.aborted) {
      const erro = new C.ErroUsuario('Sem resposta, tente de novo.');
      erro.semResposta = true;
      throw erro;
    }
    throw e;
  }
}

/**
 * Tarefa em segundo plano (Painel: heranças, nomes dos comprovantes, limpeza, conferência dos arquivos) terminou e mudou algo:
 * desenha a tela de novo só se o usuário continua na página em que ela começou (``endereco``) e sem formulário aberto.
 * Senão o que ele digitou sumiria; o que mudou aparece na próxima vez que a tela for desenhada.
 */
export function redesenharSeLivre(endereco) {
  if (location.hash !== endereco || formularioAberto()) return null;
  return mostrar();
}

/**
 * Quitação pela reserva no vencimento (decisão do dono de 25/11/2026, "sozinha, no vencimento"): ao abrir ou atualizar o Painel,
 * os boletos cobertos inteiros pela reserva que já venceram são registrados sozinhos, com a data do vencimento, e a NF entra
 * na fila da tela NF. Na nuvem, só com internet (o número da NF só anda com internet): sem ela, um aviso e fica para a próxima
 * abertura. A regra roda dentro de ``alterar`` (relê o banco): duas abas ou dois aparelhos não registram duas vezes.
 */
let avisoQuitacaoSemInternet = '';
export async function quitarPelaReservaNoVencimento() {
  if (!opera() || !E.d) return 0;
  const hoje = C.hojeIso();
  const devidos = R.quitacoesPelaReservaAte(d(), hoje);
  if (!devidos.length) return 0;
  if (E.nuvem && !E.nuvem.online) {
    if (avisoQuitacaoSemInternet !== hoje) {
      avisoQuitacaoSemInternet = hoje;
      aviso(`Sem internet: ${devidos.length === 1 ? 'o boleto quitado pela reserva que venceu fica' : `os ${devidos.length} boletos quitados pela reserva que venceram ficam`} para registrar (e ir para a NF) na próxima abertura com internet.`, 'aviso');
    }
    return 0;
  }
  const endereco = location.hash;
  const feitos = await alterar((db) => R.registrarQuitacoesPelaReserva(db, hoje, login()).map((cb) => cb.id));
  if (feitos && feitos.length) {
    aviso(`${feitos.length === 1 ? 'Quitação pela reserva registrada' : `${feitos.length} quitações pela reserva registradas`} no vencimento: a NF está na fila da tela NF.`, 'ok');
    await redesenharSeLivre(endereco);
  }
  return feitos ? feitos.length : 0;
}

/** Contratos herdados antes desta regra: trazem os dados do anterior uma vez (ao abrir o Painel). */
let herancasFeitas = false;

/**
 * Ciência ao anexar o termo assinado da troca de titular (pedido do dono, 2026-11-13): a janela mostra tudo o que passa ao
 * novo titular e só segue com a caixa "estou ciente" marcada. Devolve { ciencia_por, ciencia_em } para gravar no termo, ou
 * null se cancelou (aí nada é gravado).
 */
export async function cienciaDaTroca(contratoId) {
  const c = buscar('contratos', contratoId);
  const a = c && R.contratoHerdado(d(), c);
  if (!a) return {};
  // a garantia: às vezes é a mesma (segue do anterior), às vezes é nova; quem anexa confirma qual é (antes de a troca acontecer)
  const g = !c.heranca_transferida && R.textoGarantiaNaTroca(d(), c, a);
  const linhas = R.resumoDaHeranca(d(), c).filter((t) => !g || ![g.continua, g.nova].includes(t));
  const opcao = (valor, texto) => `<label class="check" style="padding-top:0;font-weight:normal"><input type="radio" name="garantia" value="${valor}" ${(valor === 'nova') === R.garantiaNova(c) ? 'checked' : ''} required> ${esc(texto)}</label>`;
  const r = await janela({
    titulo: 'Termo da troca de titular: todo o vínculo será herdado', sim: 'Estou ciente: anexar', forte: true,
    html: `<p>Com o termo assinado, <b>todo o vínculo</b> de ${esc(a.inquilino_nome)} passa para <b>${esc(c.inquilino_nome)}</b>:</p>
      <ul>${linhas.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      ${!g ? '' : g.dinheiro && R.garantiaNova(c) ? `<p><b>Garantia:</b> ${esc(g.nova.replace(/^Garantia: /, ''))}. Garantia em dinheiro não passa de um inquilino a outro.</p><input type="hidden" name="garantia" value="nova">`
    : `<p><b>Garantia: confirme o que diz o termo</b></p>${opcao('continua', g.continua)}${opcao('nova', g.nova)}`}
      <p><label class="check" style="padding-top:0;font-weight:normal"><input type="checkbox" name="ciente" value="1" required>
        Eu, <b>${esc((E.usuario && E.usuario.nome) || login())}</b>, conferi o termo assinado por todos e estou ciente de que todo o vínculo passa para ${esc(c.inquilino_nome)}.</label></p>
      <p class="suave">A ciência fica registrada no termo (quem e quando).</p>`,
  });
  if (!r) return null;
  return { ciencia_por: login(), ciencia_em: new Date().toISOString(), ...(g && r.garantia ? { ciencia_garantia: String(r.garantia[0]) } : {}) };
}

/** Grava no termo a ciência dada na janela (dentro de alterar). Sem ciência (não é termo da troca): nada. */
export function registrarCiencia(db, aditivo, ciencia) {
  if (!aditivo || !ciencia || !ciencia.ciencia_por) return;
  const c = R.buscar(db, 'contratos', aditivo.contrato_id);
  // garantia escolhida na janela (a mesma do anterior ou nova): vale antes de a troca acontecer
  if (ciencia.ciencia_garantia) R.mudarGarantiaNaTroca(db, aditivo.contrato_id, ciencia.ciencia_garantia, login());
  R.atualizar(db, 'aditivos', aditivo.id, ciencia, login(), `${c ? c.inquilino_nome : 'Contrato'}: ciência de ${ciencia.ciencia_por} de que todo o vínculo passa ao novo titular${ciencia.ciencia_garantia ? ` (garantia ${ciencia.ciencia_garantia === 'nova' ? 'nova' : 'a mesma do anterior'})` : ''}`);
}

/** Termo aditivo assinado: a troca de titular anda (fim do vínculo do anterior ou, passada a data, o contrato passa ao novo). */
export async function trazerHerancaAssinada(id) {
  const c = buscar('contratos', id);
  if (c && c.contrato_anterior_id && !c.heranca_transferida) await trazerHeranca(c.id);
}

export async function trazerHerancasPendentes() {
  if (herancasFeitas || !opera() || !E.pasta) return;
  herancasFeitas = true;
  const endereco = location.hash;
  // troca agendada (data futura): passa só no dia
  const pendentes = d().contratos.filter((c) => c.contrato_anterior_id && !c.heranca_transferida && R.contratoHerdado(d(), c) && !R.herancaAgendada(d(), c));
  for (const c of pendentes) await trazerHeranca(c.id);
  // heranças já feitas em que ficou faltando a garantia (comprovantes, depósitos, aplicações), a reserva ou o seguro do anterior
  const completadas = await conferirHerancas();
  if (pendentes.length || completadas) await redesenharSeLivre(endereco);
}

/**
 * Confere as trocas de titular já feitas: o que ainda está no contrato anterior e é do novo (garantia, aplicações e correções
 * da caução lançadas lá depois, reserva, seguro) passa ao novo, com os arquivos (R.herancaIncompleta / R.completarHeranca).
 * Roda ao abrir o Painel e no botão "Conferir arquivos agora". Devolve quantos contratos foram completados.
 */
export async function conferirHerancas() {
  if (!opera() || !E.pasta) return 0;
  const incompletas = d().contratos.filter((c) => R.herancaIncompleta(d(), c));
  for (const c of incompletas) await completarHeranca(c.id);
  return incompletas.length;
}

/**
 * O nome do comprovante acompanha o lançamento (tipo e data, ex.: comprovante-caucao-2026-03-01.pdf): renomeia na pasta
 * os que não batem (data editada, arquivos antigos) e troca o nome nos lançamentos. ``contratoId`` vazio: todos. Devolve quantos.
 */
export async function acertarNomesDosComprovantes(contratoId = null) {
  if (!opera() || !E.pasta) return 0;
  const errados = R.comprovantesComNome(d()).filter((x) => (!contratoId || x.contratoId === contratoId) && !R.nomeBate(x.nome, x.esperado));
  let n = 0;
  for (const x of errados) {
    try {
      const dir = await pastaDoEscopo('contrato', x.contratoId, false);
      const arq = await S.abrirArquivo(dir, x.nome);
      const novo = await S.salvarArquivo(dir, new File([arq], `${x.esperado}${extensao(x.nome)}`), { compactar: false }); // só o nome muda
      await dir.removeEntry(x.nome);
      await alterar((db) => R.renomearReferencias(db, x.contratoId, x.nome, novo, login()));
      n += 1;
    } catch { /* arquivo não está na pasta: fica como está (o link mostra) */ }
  }
  return n;
}

let nomesAcertados = false;

export async function acertarNomesUmaVez() {
  if (nomesAcertados || !opera() || !E.pasta) return;
  nomesAcertados = true;
  const endereco = location.hash;
  if (await acertarNomesDosComprovantes()) await redesenharSeLivre(endereco);
}

/** Arquivos que algum lançamento usa, por pasta: Set de "pasta|nome". */
export const anexosEmUso = () => new Set(R.arquivosReferenciados(d()).map((a) => `${chavePasta(a.escopo, a.id)}|${a.nome}`));

/**
 * Apaga os arquivos da pasta e registra no histórico. ``lista``: [{ escopo, id, nome, contrato? }] (``contrato``: o registro do
 * contrato que acabou de ser excluído, para achar a pasta dele). Devolve quantos apagou.
 */
export async function apagarAnexos(lista, motivo) {
  const apagados = [];
  const falharam = [];
  for (const a of lista) {
    try {
      await (await pastaDoEscopo(a.escopo, Number(a.id), false, a.contrato || null)).removeEntry(a.nome);
      apagados.push(a);
    } catch (e) {
      // "não existe" é normal (já tinha sido apagado fora do sistema); outro erro (arquivo aberto, OneDrive travado) é avisado
      if (e && e.name !== 'NotFoundError') falharam.push(a.nome);
    }
  }
  if (apagados.length) await alterar((db) => apagados.forEach((a) => R.registrar(db, login(), 'Exclusão', 'arquivos', null, `${motivo}: ${a.nome}`, null,
    a.contrato ? { contrato_id: a.contrato.id, imovel_id: a.contrato.imovel_id || null } : vinculoDoEscopo(a.escopo, a.id))));
  if (falharam.length) aviso(`Não deu para apagar da pasta: ${falharam.join(', ')}. O arquivo pode estar aberto ou sendo sincronizado; o administrador apaga depois em Sistema ("Procurar arquivos sem lançamento").`, 'aviso');
  return apagados.length;
}

/**
 * Faz uma alteração que exclui ou desfaz lançamentos e apaga da pasta os anexos que eram deles e ficaram sem uso.
 * Ex.: excluir um termo aditivo apaga o PDF assinado dele.
 */
export async function alterarApagandoAnexos(fn) {
  const antes = R.arquivosReferenciados(d()).map((a) => ({ ...a, pasta: chavePasta(a.escopo, a.id) }));
  // contrato excluído junto (ex.: excluir o contrato): a pasta dele é achada pelo registro de antes
  const contratos = new Map(d().contratos.map((c) => [c.id, c]));
  const loteAntes = E.nuvem?.ultimoLote;
  const r = await alterar(fn);
  const emUso = anexosEmUso();
  const soltos = antes.filter((a) => a.pasta && !emUso.has(`${a.pasta}|${a.nome}`))
    .filter((a, n, l) => l.findIndex((b) => b.pasta === a.pasta && b.nome === a.nome) === n)
    .map((a) => (escopoDoContrato(a.escopo) && !buscar('contratos', a.id) ? { ...a, contrato: contratos.get(Number(a.id)) || null } : a));
  // nuvem: o arquivo só sai do R2 depois que a nuvem confirmar a exclusão (lote recusado ou em conflito: o registro continua)
  const lote = E.nuvem?.ultimoLote;
  if (soltos.length && lote && lote !== loteAntes && E.nuvem.pendentes.some((l) => l.id === lote)) {
    await E.nuvem.guardarAposConfirmar(lote, { soltos });
    return r;
  }
  await apagarAnexos(soltos, 'Arquivo apagado junto com o lançamento');
  return r;
}

/** Nuvem: apaga os anexos guardados por `alterarApagandoAnexos` quando o lote foi confirmado e eles continuam sem uso. */
/**
 * Anexo feito sem internet que subiu com outro nome (já havia um com o mesmo nome na nuvem, de outro aparelho): o lançamento
 * deste aparelho que apontava para o nome antigo naquela pasta passa a apontar para o novo (item 22). Devolve true se acertou.
 */
export async function corrigirAnexoRenomeado(pasta, antigo, novo, em = null) {
  if (!E.d || !E.usuario || !opera()) return false;
  const alvo = pasta.join('/');
  // só os lançamentos feitos por este usuário depois que o arquivo foi guardado no aparelho (o do outro aparelho fica no dele)
  const desde = em ? new Date(new Date(em).getTime() - 60000).toISOString() : '';
  const meus = new Set();
  for (let i = E.d.historico.length - 1; i >= 0; i -= 1) {
    const h = E.d.historico[i];
    if (desde && String(h.quando) < desde) break;
    if (h.usuario === login() && h.tabela) meus.add(`${h.tabela}:${h.registro_id}`);
  }
  for (const ref of R.arquivosReferenciados(E.d).filter((x) => x.nome === antigo)) {
    const p = await pastaDoEscopo(ref.escopo, ref.id, false).catch(() => null);
    if (!p || !Array.isArray(p.partes) || p.partes.join('/') !== alvo) continue;
    const n = await alterar((db) => R.renomearArquivoNoBanco(db, ref.escopo, ref.id, antigo, novo, login(), (t, id) => meus.has(`${t}:${id}`)));
    if (n) return true;
  }
  return false;
}

export async function apagarAnexosConfirmados() {
  if (!E.nuvem) return 0;
  const { confirmados } = await E.nuvem.prontosAposConfirmar();
  if (!confirmados.length) return 0;
  const emUso = anexosEmUso();
  const lista = confirmados.flatMap((x) => x.soltos || []).filter((a) => !emUso.has(`${a.pasta}|${a.nome}`));
  return lista.length ? apagarAnexos(lista, 'Arquivo apagado junto com o lançamento') : 0;
}

/**
 * Pasta de uma caixa de arquivos. ``criar`` = false: só olha (não cria pasta vazia só por abrir a página).
 * ``contrato``: o registro do contrato, quando ele já foi excluído do banco (apagar os arquivos que eram dele).
 */
export async function pastaDoEscopo(escopo, id, criar = true, contrato = null) {
  const raiz = await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true });
  if (escopo === 'ficha') {
    const f = buscar('fichas', id);
    if (!f) throw new C.ErroUsuario('Esta ficha não existe mais (pode ter sido excluída por outra pessoa). Atualize a página.');
    return S.subpasta(raiz, [PASTA_FICHAS, f.pasta || nomePastaFicha(f)], criar);
  }
  if (escopoDoContrato(escopo)) {
    const c = contrato || buscar('contratos', id);
    if (!c) throw new C.ErroUsuario('Este inquilino não existe mais (pode ter sido excluído por outra pessoa). Atualize a página.');
    return S.subpasta(raiz, [...pastaPaiContrato(c), c.pasta || nomePastaContrato(c), ...(SUB_DO_ESCOPO[escopo] ? [SUB_DO_ESCOPO[escopo]] : [])], criar);
  }
  if (escopo === 'contador') {
    const { emitenteId, comp } = decodificarIdContador(Number(id));
    const e = buscar('emitentes', emitenteId);
    if (!e) throw new C.ErroUsuario('A empresa desta conta bancária não existe mais. Confira em Empresas.');
    return S.subpasta(raiz, [pastaContador(), e.nome, comp], criar);
  }
  const i = buscar('imoveis', imovelDoEscopo(escopo, id));
  if (escopo === 'iptuano') return S.subpasta(raiz, [i.pasta || i.nome, SUBPASTAS.iptu, String(id % 10000)], criar);
  if (escopo === 'contasano') return S.subpasta(raiz, [i.pasta || i.nome, SUBPASTAS.contas, String(id % 10000)], criar);
  return S.subpasta(raiz, [i.pasta || i.nome, SUBPASTAS[escopo] || SUB_DOCS], criar);
}

/**
 * Limpeza da pasta "Sem imóvel" (uma vez por sessão, ao abrir o Painel):
 * - contrato que ficou 7 dias sem imóvel (e sem boleto) é apagado, com a pasta dele se estiver vazia (só quando o
 *   administrador abre: excluir contrato é só dele, e a nuvem recusa o do operador);
 * - pasta vazia que não é de nenhum contrato sem imóvel (ex.: contrato excluído) é apagada.
 * Pasta com arquivos nunca é apagada sozinha: aparece no aviso do Painel.
 */
let limpezaFeita = false;

export async function limparSemImovel() {
  if (limpezaFeita || !opera() || !E.pasta) return;
  limpezaFeita = true;
  const endereco = location.hash;
  const vencidos = podeUsuario('admin') ? R.contratosSemImovelVencidos(d()) : [];
  if (vencidos.length) {
    await alterar((db) => vencidos.forEach((c) => R.excluirContrato(db, c.id, login(), `${c.inquilino_nome}: apagado por ficar ${R.regra('dias_sem_imovel')} dias sem imóvel`)));
    aviso(`Apagado(s) por ficar ${R.regra('dias_sem_imovel')} dias sem imóvel: ${vencidos.map((c) => c.inquilino_nome).join(', ')}.`, 'info');
  }
  let sem;
  try { sem = await S.subpasta(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }), [PASTA_SEM_IMOVEL], false); } catch { return; }
  const usadas = new Set(d().contratos.filter((c) => !c.imovel_id).map((c) => S.limparNome(c.pasta || nomePastaContrato(c))));
  pastasComArquivos = [];
  for (const nome of await S.subpastas(sem)) {
    if (usadas.has(nome)) continue;
    if (!(await S.apagarPastaVazia(sem, nome))) pastasComArquivos.push(nome);
  }
  if (!(await S.subpastas(sem)).length) await S.apagarPastaVazia(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS), PASTA_SEM_IMOVEL);
  if (vencidos.length || pastasComArquivos.length) await redesenharSeLivre(endereco);
}

export let pastasComArquivos = [];

// --------------------------------------------------------------------------
// Arquivos das fichas em análise (pasta "Fichas em analise/<nome> (ficha <data>)")
// --------------------------------------------------------------------------
/** Pasta da ficha, ou null se ainda não existe (nada anexado). */
async function pastaDaFicha(pastaNome) {
  try { return await S.subpasta(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }), [PASTA_FICHAS, pastaNome], false); } catch { return null; }
}

/** Apaga a pasta da ficha se ficou vazia (e a "Fichas em analise", se não sobrou nenhuma). */
async function apagarPastaDaFichaSeVazia(pastaNome) {
  try {
    const mae = await S.subpasta(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS), [PASTA_FICHAS], false);
    await S.apagarPastaVazia(mae, pastaNome);
    if (!(await S.subpastas(mae)).length) await S.apagarPastaVazia(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS), PASTA_FICHAS);
  } catch { /* pasta nem existia */ }
}

/**
 * Contrato feito a partir da ficha: os documentos (ficha cadastral, documentos pessoais, comprovante da reserva…) vão
 * para a pasta do inquilino e saem da pasta da ficha. Só no primeiro contrato da ficha ("todos juntos": os outros
 * contratos apontam para a pasta do primeiro na página da ficha). Devolve quantos arquivos foram.
 */
export async function levarDocumentosDaFicha(fichaId, contratoId) {
  const f = buscar('fichas', fichaId);
  if (!f || f.documentos_no_contrato) return 0;
  const de = await pastaDaFicha(f.pasta || nomePastaFicha(f));
  const nomes = [];
  if (de) {
    const para = await pastaDoEscopo('contrato', Number(contratoId));
    for (const a of await S.listar(de)) {
      try {
        await S.escreverTexto(para, a.nome, await S.abrirArquivo(de, a.nome));
        await de.removeEntry(a.nome);
        nomes.push(a.nome);
      } catch { /* fica na pasta da ficha: dá para levar à mão */ }
    }
  }
  await alterar((db) => R.atualizar(db, 'fichas', f.id, { documentos_no_contrato: Number(contratoId), comprovante_reserva: null, analise_serasa: null }, login(),
    `Documentos da ficha levados para a pasta do inquilino${nomes.length ? `: ${nomes.join(', ')}` : ''}`));
  await apagarPastaDaFichaSeVazia(f.pasta || nomePastaFicha(f));
  return nomes.length;
}

/**
 * Links da ficha pela internet encerrados na nuvem (mutirão 19/11, entrada-022): na reprovação, na desistência, na exclusão e
 * depois que os documentos foram para o contrato. Só na nuvem e para quem opera; ficha que ainda existe fica anotada.
 * ``pessoas``: só essas (padrão: todas). Devolve quantos links foram encerrados.
 */
export async function encerrarLinksDaFicha(fichaId, pessoas) {
  if (!E.nuvem || !opera()) return 0;
  const feitas = await FO.encerrarLinksDaFicha(fichaId, pessoas);
  if (feitas.length && buscar('fichas', fichaId)) await alterar((db) => FO.anotarLinksEncerrados(db, Number(fichaId), feitas, login()));
  return feitas.length;
}

/**
 * Desistência antes de assinar: copia os arquivos da pasta de cada contrato a cancelar (e das subpastas de assinados e
 * aditivos) para a pasta da ficha, sem apagar nada ainda. Nome repetido ganha o nome do imóvel na frente.
 * Devolve { nomes, apagarOriginais } — ``apagarOriginais()`` só depois de gravada a desistência (se a gravação falhar,
 * os arquivos continuam onde estavam).
 */
export async function copiarDocumentosParaFicha(contratos, pastaNome) {
  const para = await S.subpasta(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }), [PASTA_FICHAS, pastaNome]);
  const usados = new Set((await S.listar(para)).map((a) => a.nome));
  const nomes = [];
  const copiados = [];
  for (const c of contratos) {
    for (const escopo of ['contrato', 'assinados', 'aditivos']) {
      let de;
      try { de = await pastaDoEscopo(escopo, c.id, false); } catch { continue; }
      for (const a of await S.listar(de)) {
        let nome = a.nome;
        if (usados.has(nome)) nome = S.limparNome(`${(buscar('imoveis', c.imovel_id) || {}).nome || c.id} - ${a.nome}`);
        await S.escreverTexto(para, nome, await S.lerConteudo(await de.getFileHandle(a.nome)));
        usados.add(nome);
        nomes.push(nome);
        copiados.push({ de, nome: a.nome });
      }
    }
  }
  const registros = contratos.map((c) => ({ ...c }));
  async function apagarOriginais() {
    for (const x of copiados) await x.de.removeEntry(x.nome).catch(() => {});
    for (const c of registros) {
      try { await S.apagarPastaVazia(await S.subpasta(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS), pastaPaiContrato(c), false), c.pasta || nomePastaContrato(c)); } catch { /* pasta nem existia */ }
    }
  }
  return { nomes, apagarOriginais };
}

/** Exclusão da ficha: apaga todos os arquivos da pasta dela (documentos pessoais não ficam soltos). */
export async function apagarPastaDaFicha(pastaNome) {
  const dir = await pastaDaFicha(pastaNome);
  if (dir) for (const a of await S.listar(dir)) await dir.removeEntry(a.nome).catch(() => {});
  await apagarPastaDaFichaSeVazia(pastaNome);
}

let documentosDeFichasConferidos = false;

/**
 * Ficha reprovada: 3 meses depois da decisão, os documentos pessoais são apagados (pedido do dono); com reserva a devolver, só
 * 3 meses depois da devolução (R.inicioPrazoApagarFicha, decisão de 2026-11-24). Ficam o registro da
 * ficha e os comprovantes da reserva e da devolução (são de dinheiro). Uma vez por sessão, ao abrir o Painel.
 */
export async function apagarDocumentosVencidosDasFichas() {
  if (documentosDeFichasConferidos || !opera() || !E.pasta) return;
  documentosDeFichasConferidos = true;
  const vencidas = R.fichasComDocumentosVencidos(d());
  for (const f of vencidas) {
    const dir = await pastaDaFicha(f.pasta || nomePastaFicha(f));
    const ficam = new Set(R.COMPROVANTES_DINHEIRO_FICHA.map((k) => f[k]).filter(Boolean));
    const apagados = []; const falharam = [];
    if (dir) for (const a of await S.listar(dir)) if (!ficam.has(a.nome)) { try { await dir.removeEntry(a.nome); apagados.push(a.nome); } catch { falharam.push(a.nome); } }
    // sobrou arquivo (sem internet, arquivo aberto em outro programa…): a ficha não é marcada e tenta de novo na próxima abertura
    if (falharam.length) { console.warn('documentos da ficha reprovada que não saíram', f.id, falharam.length); continue; }
    // no mesmo prazo, os dados pessoais da ficha também saem (CPF, RG, renda, endereço, contatos, fiadores; também no histórico)
    await alterar((db) => {
      R.atualizar(db, 'fichas', f.id, { documentos_apagados_em: C.hojeIso(), analise_serasa: null }, login(),
        `Documentos da ficha reprovada apagados (${R.regra('meses_documentos_ficha')} meses depois da ${R.inicioPrazoApagarFicha(f) === f.decisao_data ? 'decisão' : 'devolução da reserva'})${apagados.length ? `: ${apagados.join(', ')}` : ''}`);
      R.apagarDadosPessoaisDaFicha(db, f.id, login());
    });
  }
  // fichas cujos documentos saíram antes desta regra (17/11/2026): os dados pessoais saem agora
  const soDados = R.fichasComDadosVencidos(d());
  if (soDados.length) await alterar((db) => { for (const f of soDados) R.apagarDadosPessoaisDaFicha(db, f.id, login()); });
  const feitas = vencidas.filter((f) => R.buscar(d(), 'fichas', f.id)?.documentos_apagados_em);
  if (feitas.length < vencidas.length) aviso(`Não deu para apagar todos os documentos de ${vencidas.length - feitas.length} ficha(s) reprovada(s): o sistema tenta de novo na próxima vez que abrir.`, 'aviso');
  vencidas.splice(0, vencidas.length, ...feitas);
  if (vencidas.length) aviso(`Documentos apagados de ${vencidas.length} ficha(s) reprovada(s) há ${R.regra('meses_documentos_ficha')} meses: ${vencidas.map((f) => f.inquilino_nome).join(', ')}.`, 'info');
}

/** Arquivos ligados a lançamentos que não estão na pasta (conferirArquivos): { contrato_id, nome, rotulo, ancora }. */
export let arquivosFaltando = [];

/** O arquivo deste lançamento sumiu da pasta (última conferência): no lugar do 📎 aparece o "anexar de novo". */
export const arquivoSumiu = (escopo, id, nome) => arquivosFaltando.some((a) => a.escopo === escopo && a.contrato_id === Number(id) && a.nome === nome);

/** Parte da página do inquilino onde se anexa de novo o arquivo que sumiu. */
function ancoraDoArquivo(escopo, rotulo) {
  if (escopo === 'seguro') return 'seguros';
  if (escopo === 'aditivos') return 'aditivos';
  if (escopo === 'assinados') return 'documentos';
  if (/reserva/i.test(rotulo)) return 'reserva';
  if (/vistoria/i.test(rotulo)) return 'vistoria';
  return 'garantia';
}

/**
 * Confere se cada arquivo ligado a um lançamento (comprovantes, assinados, aditivos, cartas, apólices, fotos da vistoria)
 * está na pasta. O que sumiu é procurado pelo nome nas outras pastas (ex.: mudança de pasta que deu errado) e, se
 * achado, volta copiado para o lugar certo; o que não for achado fica em ``arquivosFaltando`` (alerta no Painel e
 * na página do inquilino, para anexar de novo). Ao abrir o Painel (uma vez) e pelo botão em Sistema.
 */
export async function conferirArquivos() {
  if (!E.pasta) return { conferidos: 0, devolvidos: [], faltando: [] };
  const endereco = location.hash;
  // nuvem: as listas de todas as pastas vêm numa ida só (senão seria um pedido por pasta de inquilino)
  if (E.nuvem && E.anexos?.carregarTudo) await E.anexos.carregarTudo([S.PASTA_ARQUIVOS]);
  const rotulos = R.rotulosDosArquivos(d());
  const vistos = new Set();
  const sumidos = [];
  let conferidos = 0;
  for (const a of R.arquivosReferenciados(d())) {
    const chave = `${chavePasta(a.escopo, a.id)}|${a.nome}`;
    if (vistos.has(chave) || a.escopo === 'ficha' || !buscar('contratos', a.id)) continue; // ficha: comprovantes só da análise
    vistos.add(chave);
    conferidos += 1;
    try { await (await pastaDoEscopo(a.escopo, Number(a.id), false)).getFileHandle(a.nome); } catch { sumidos.push(a); }
  }
  // procura os sumidos pelo nome em todas as pastas (só percorre o disco se faltar algum)
  const achados = new Map();
  if (sumidos.length) {
    const nomes = new Set(sumidos.map((a) => a.nome));
    const andar = async (dir) => {
      for await (const [nome, h] of dir.entries()) {
        if (h.kind === 'directory') await andar(h);
        else if (nomes.has(nome) && !achados.has(nome)) achados.set(nome, h);
      }
    };
    await andar(await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true }));
  }
  const devolvidos = [];
  const faltando = [];
  for (const a of sumidos) {
    const rotulo = rotulos.get(`${a.escopo}:${a.id}|${a.nome}`) || 'arquivo';
    const h = achados.get(a.nome);
    if (h) {
      try {
        await S.escreverTexto(await pastaDoEscopo(a.escopo, Number(a.id)), a.nome, await S.lerConteudo(h));
        devolvidos.push({ ...a, rotulo });
        continue;
      } catch { /* não deu para copiar: fica como faltando */ }
    }
    faltando.push({ escopo: a.escopo, contrato_id: Number(a.id), nome: a.nome, rotulo, ancora: ancoraDoArquivo(a.escopo, rotulo) });
  }
  if (devolvidos.length) {
    await alterar((db) => devolvidos.forEach((a) => R.registrar(db, login(), 'Alteração', 'arquivos', null, `Arquivo encontrado em outra pasta e devolvido ao lugar: ${a.nome} (${a.rotulo})`, null, vinculoDoEscopo(a.escopo, a.id))));
  }
  const mudou = JSON.stringify(faltando) !== JSON.stringify(arquivosFaltando);
  arquivosFaltando = faltando;
  if (mudou || devolvidos.length) await redesenharSeLivre(endereco);
  return { conferidos, devolvidos, faltando };
}

let arquivosConferidos = false;

export async function conferirArquivosUmaVez() {
  if (arquivosConferidos || !opera() || !E.pasta) return;
  arquivosConferidos = true;
  const r = await conferirArquivos();
  if (r.devolvidos.length) aviso(`${r.devolvidos.length} arquivo(s) estavam em outra pasta e voltaram ao lugar: ${r.devolvidos.map((a) => a.nome).join(', ')}.`, 'info');
}

/** Tira do alerta os arquivos que voltaram à pasta (anexados de novo) ou que deixaram de ser do lançamento (× no lançamento). */
async function reconferirFaltando() {
  const emUso = anexosEmUso();
  const ficam = [];
  for (const a of arquivosFaltando) {
    if (!buscar('contratos', a.contrato_id) || !emUso.has(`${chavePasta(a.escopo, a.contrato_id)}|${a.nome}`)) continue;
    try { await (await pastaDoEscopo(a.escopo, a.contrato_id, false)).getFileHandle(a.nome); } catch { ficam.push(a); }
  }
  if (ficam.length !== arquivosFaltando.length) {
    arquivosFaltando = ficam;
    await mostrar();
  }
}

/** Alerta dos arquivos que sumiram da pasta (de um inquilino, ou de todos no Painel), com o atalho para anexar de novo. */
export function alertaArquivosFaltando(contratoId = null) {
  const lista = arquivosFaltando.filter((a) => !contratoId || a.contrato_id === Number(contratoId));
  if (!lista.length) return '';
  reconferirFaltando().catch(() => { /* confere de novo na próxima vez */ });
  const item = (a) => { const c = buscar('contratos', a.contrato_id); return `<li>${contratoId ? '' : `<b>${esc(c ? c.inquilino_nome : '?')}</b>: `}${esc(a.rotulo)} <span class="suave">(${esc(a.nome)})</span> ${link(`#/contrato/${a.contrato_id}?ir=${a.ancora}`, 'Anexar de novo', 'botao pequeno')}</li>`; };
  return `<div class="alerta perigo"><b>${lista.length} arquivo(s) não encontrado(s) na pasta.</b> O lançamento continua, mas o arquivo sumiu (apagado ou movido fora do sistema).
    Para anexar de novo: clique no × ao lado do arquivo no lançamento e anexe o arquivo outra vez.<ul>${lista.map(item).join('')}</ul></div>`;
}

/**
 * Organiza as pastas no disco (uma vez por sessão, ao abrir o Painel; e depois de uma troca de titular):
 * - "Documentos do imóvel" passa a se chamar "Matrículas";
 * - as apólices saem de "Imóvel/Seguro (apólices)" e vão para a pasta do inquilino dono de cada uma;
 * - a pasta de cada inquilino vai para "Imóvel/Inquilinos" com o nome certo (datas de entrada e saída).
 * Pasta usada por mais de um contrato não é renomeada (só vai para "Inquilinos"), para os arquivos não se separarem.
 * ``ids``: só esses contratos (sem: todos, e também as matrículas). Devolve os avisos do que não deu para juntar.
 */
export async function organizarPastas(ids = null) {
  if (!opera() || !E.pasta) return [];
  const raiz = await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true });
  const abrir = async (partes) => { try { return await S.subpasta(raiz, partes, false); } catch { return null; } };
  const avisos = [];
  if (!ids) {
    for (const i of d().imoveis) {
      let sobrou = 0;
      try {
        const base = await abrir([i.pasta || i.nome]);
        sobrou = base ? await S.juntarPasta(base, SUB_DOCS_ANTIGA, base, SUB_DOCS) : 0;
      } catch (e) { avisos.push(`${i.nome}, pasta "${SUB_DOCS_ANTIGA}": ${motivoDisco(e)}`); }
      if (sobrou) avisos.push(`${i.nome}: ${sobrou} arquivo(s) ficaram em "${SUB_DOCS_ANTIGA}" (já existe um com o mesmo nome em "${SUB_DOCS}")`);
      try { avisos.push(...await levarApolicesParaInquilinos(i, await abrir([i.pasta || i.nome]))); } catch (e) { avisos.push(`${i.nome}, pasta "${SUB_SEGURO}": ${motivoDisco(e)}`); }
    }
  }
  const chave = (c) => `${c.imovel_id || 0}|${S.limparNome(c.pasta || nomePastaContrato(c))}`;
  const usos = new Map();
  for (const c of d().contratos) usos.set(chave(c), (usos.get(chave(c)) || 0) + 1);
  const novosNomes = [];
  for (const c of d().contratos.filter((x) => !ids || ids.includes(x.id))) {
    const i = c.imovel_id ? buscar('imoveis', c.imovel_id) : null;
    const atual = S.limparNome(c.pasta || nomePastaContrato(c));
    const certo = usos.get(chave(c)) > 1 ? atual : S.limparNome(nomePastaContrato(c));
    // onde a pasta pode estar: solta na pasta do imóvel (como era antes) ou já em "Inquilinos" com o nome antigo
    let falhou = false;
    const origens = (i ? [[[i.pasta || i.nome], atual], [[i.pasta || i.nome], certo], [pastaPaiContrato(c), atual]] : [[[PASTA_SEM_IMOVEL], atual]])
      .filter(([pai, nome], n, l) => l.findIndex(([p2, n2]) => p2.join('/') === pai.join('/') && n2 === nome) === n); // quem não saiu: nome antigo = novo
    for (const [pai, nome] of origens) {
      const dirPai = await abrir(pai);
      if (!dirPai) continue;
      try { await dirPai.getDirectoryHandle(nome); } catch { continue; }
      let sobrou = 0;
      try { sobrou = await S.juntarPasta(dirPai, nome, await S.subpasta(raiz, pastaPaiContrato(c)), certo); } catch (e) {
        avisos.push(`${c.inquilino_nome}: ${motivoDisco(e)}`);
        falhou = true;
        continue;
      }
      if (sobrou) avisos.push(`${c.inquilino_nome}: ${sobrou} arquivo(s) ficaram em "${[...pai, nome].join('/')}" (já existe um com o mesmo nome na pasta nova)`);
    }
    if (!falhou && c.pasta && c.pasta !== certo) novosNomes.push([c.id, certo]);
    // pasta antiga "Termos aditivos" passa a "Aditivos, correções e comunicação" (o que já existir com o mesmo nome fica na antiga)
    if (!falhou) {
      try {
        const dir = await abrir([...pastaPaiContrato(c), certo]);
        const sobrou = dir ? await S.juntarPasta(dir, SUB_ADITIVOS_ANTIGA, dir, SUB_ADITIVOS) : 0;
        if (sobrou) avisos.push(`${c.inquilino_nome}: ${sobrou} arquivo(s) ficaram em "${SUB_ADITIVOS_ANTIGA}" (já existe um com o mesmo nome em "${SUB_ADITIVOS}")`);
      } catch (e) { avisos.push(`${c.inquilino_nome}, pasta "${SUB_ADITIVOS_ANTIGA}": ${motivoDisco(e)}`); }
    }
  }
  if (novosNomes.length) await alterar((db) => novosNomes.forEach(([id, pasta]) => R.atualizar(db, 'contratos', id, { pasta }, login(), 'Pasta de arquivos (entrada e saída)')));
  return avisos;
}

/**
 * O seguro passou a ser do inquilino: cada arquivo da pasta antiga "Imóvel/Seguro (apólices)" vai para a pasta do
 * inquilino dono da apólice; os anexados à mão (sem apólice) vão para o dono da apólice mais recente do imóvel.
 * A pasta antiga é apagada quando fica vazia. Devolve os avisos do que ficou para trás.
 */
async function levarApolicesParaInquilinos(i, base) {
  if (!base) return [];
  let velha;
  try { velha = await base.getDirectoryHandle(SUB_SEGURO); } catch { return []; }
  const seguros = d().seguros.filter((s) => s.imovel_id === i.id && s.contrato_id).sort((a, b) => String(b.vigencia_inicio).localeCompare(String(a.vigencia_inicio)));
  const dono = new Map();
  for (const s of seguros) for (const nome of [s.arquivo_apolice, ...(s.outros_arquivos || [])]) if (nome && !dono.has(nome)) dono.set(nome, s.contrato_id);
  const ficou = [];
  for (const a of await S.listar(velha)) {
    const contratoId = dono.get(a.nome) || (seguros[0] && seguros[0].contrato_id);
    if (!contratoId) { ficou.push(a.nome); continue; }
    const h = await velha.getFileHandle(a.nome);
    const arq = await S.lerConteudo(h);
    const destino = await pastaDoEscopo('seguro', contratoId);
    let la = null;
    try { la = await (await destino.getFileHandle(a.nome)).getFile(); } catch { /* não existe no destino */ }
    if (la && la.size && la.size !== arq.size) { ficou.push(a.nome); continue; } // outro arquivo com o mesmo nome: não mexe
    if (!la || !la.size) await S.escreverTexto(destino, a.nome, arq);
    await velha.removeEntry(a.nome);
  }
  await S.apagarPastaVazia(base, SUB_SEGURO);
  return ficou.length ? [`${i.nome}: ${ficou.length} arquivo(s) ficaram em "${SUB_SEGURO}" do imóvel (${ficou.join(', ')})`] : [];
}

/** Erro do disco em palavras simples (o mais comum: OneDrive mexendo no arquivo enquanto ele é copiado). */
const motivoDisco = (e) => (['InvalidStateError', 'NotReadableError', 'NoModificationAllowedError'].includes(e && e.name)
  ? 'um arquivo estava sendo usado ou sincronizado (OneDrive); nada foi perdido, e a organização continua na próxima vez que abrir o Painel'
  : e.message);

let pastasOrganizadas = false;

export async function organizarPastasUmaVez() {
  // nuvem: as pastas já foram levadas organizadas (levarParaNuvem); percorrer todas custaria um pedido por pasta
  if (pastasOrganizadas || !opera() || !E.pasta || E.nuvem) return;
  pastasOrganizadas = true;
  const avisos = await organizarPastas();
  if (avisos.length) aviso(`Organização das pastas, confira: ${avisos.join('; ')}.`, 'aviso');
}

/**
 * Primeiro IPTU lançado depois da separação por ano: as guias que estavam soltas na pasta do IPTU são do ano
 * anterior, e vão para a pasta dele (se ele estiver lançado). Isso acontece uma vez só por imóvel; o que não
 * tiver ano fica em "Guias anteriores", no histórico.
 */
export async function guardarGuiasSoltas(imovelId, anoNovo) {
  const imovel = buscar('imoveis', imovelId);
  if (imovel.guias_iptu_por_ano) return 0;
  await alterar((db) => R.atualizar(db, 'imoveis', imovelId, { guias_iptu_por_ano: true }, login(), 'Guias do IPTU separadas por ano'));
  const anterior = d().iptus.filter((p) => p.imovel_id === imovelId && p.ano < anoNovo).sort((a, b) => b.ano - a.ano)[0];
  if (!anterior) return 0;
  const solta = await pastaDoEscopo('iptu', imovelId);
  const arquivos = await S.listar(solta);
  if (!arquivos.length) return 0;
  const destino = await pastaDoEscopo('iptuano', idGuiasDoAno(imovelId, anterior.ano));
  for (const a of arquivos) {
    await S.salvarArquivo(destino, new File([await S.abrirArquivo(solta, a.nome)], a.nome), { compactar: false }); // só muda de pasta
    await solta.removeEntry(a.nome);
  }
  return arquivos.length;
}

/** Extensão do arquivo em minúsculas (".pdf") e nome sem acento para gravar na pasta (ex.: "Apólice Nº 1.PDF" → "apolice-n-1.pdf"). */
export const extensao = (nome) => { const p = nome.lastIndexOf('.'); return p > 0 ? nome.slice(p).toLowerCase() : ''; };

export const semAcentoArquivo = (nome) => {
  const ext = extensao(nome);
  const base = C.paraNomeDeArquivo(ext ? nome.slice(0, nome.lastIndexOf('.')) : nome);
  return `${base || 'arquivo'}${ext}`;
};

/** Guarda o arquivo assinado na pasta do inquilino com nome padrão, sem acento (ex.: contrato-de-locacao-assinado-2026-10-15.pdf). */
export async function salvarAssinado(escopo, contratoId, arquivo, texto) {
  const ponto = arquivo.name.lastIndexOf('.');
  const ext = ponto > 0 ? arquivo.name.slice(ponto).toLowerCase() : '';
  const base = C.paraNomeDeArquivo(texto);
  return S.salvarArquivo(await pastaDoEscopo(escopo, contratoId), new File([arquivo], `${base}${ext}`));
}

/** Cor e ênfase de cada tipo de alerta (escolhidas em "Editar" nos alertas do Painel). */
const SEM_ACENTO = (t) => C.semAcento(t).toLowerCase();

export const classeEstilo = (nivel, e) => `alerta ${nivel} ${e.cor === 'Padrão' ? '' : `cor-${SEM_ACENTO(e.cor)}`} enfase-${SEM_ACENTO(e.enfase)}`;

export const classeAlerta = (a) => classeEstilo(a.nivel, R.estiloAlerta(d(), a.tipo));

/** Para onde leva o clique no alerta: o que traz ``link`` (ex.: Banco → #/banco) vai para lá; o reajuste abre a tela Reajustes; os demais, o contrato ou o imóvel. */
export const linkAlerta = (a) => (a.link ? a.link : a.tipo === 'Reajuste do aluguel' ? `#/reajustes?contrato=${a.contrato_id}`
  : `${a.contrato_id ? `#/contrato/${a.contrato_id}` : `#/imovel/${a.imovel_id}`}${a.ancora ? `?ir=${a.ancora}` : ''}`);

/** Alerta com o link: "Loja 1 · João: texto" (o nome leva ao contrato ou ao imóvel) ou, sem imóvel nem inquilino, só o texto com o link (Painel e Pendências). */
// nome e texto num <span> só: no celular (caixa flex) o ": texto" ia sozinho para a linha de baixo (": Documentos: falta…")
export const nomeAlerta = (a) => (a.imovel || a.inquilino ? `<span class="texto-alerta"><a href="${linkAlerta(a)}">${esc(a.imovel)}${a.inquilino ? `${a.imovel ? ' · ' : ''}${esc(a.inquilino)}` : ''}</a>: ${esc(a.texto)}</span>` : `<a href="${linkAlerta(a)}">${esc(a.texto)}</a>`);

/** Placa azul com o número da casa (visual de 24/12/2026), do endereço do imóvel; endereço sem número não tem placa. O nome do imóvel já vem ao lado: o leitor de tela pula a placa. */
export function placaDoImovel(i) {
  const n = i ? String(i.nfse_numero || C.ruaENumero(i.endereco).numero || '') : '';
  return /^\d[\da-z./-]{0,7}$/i.test(n) ? `<span class="placa" aria-hidden="true">${esc(n)}</span>` : '';
}
export const placaDoAlerta = (a) => placaDoImovel(buscar('imoveis', a.imovel_id || (buscar('contratos', a.contrato_id) || {}).imovel_id));

/** Alerta adiado ou "já estou cuidando": em cinza, com quem marcou, até quando e o botão para voltar a mostrar (Painel e Pendências). */
export const alertaAdiado = (a, hoje) => `<div class="alerta cor-cinza com-adiar">${nomeAlerta(a)} <span class="suave nw">· ${a.adiamento.modo === 'cuidando' ? `${esc(a.adiamento.quem)} está cuidando` : `adiado por ${esc(a.adiamento.quem)}`} ${a.adiamento.ate === hoje ? 'hoje (volta amanhã)' : `até ${dataBr(a.adiamento.ate)}`}</span> ${opera() ? botao('voltarAlerta', 'Voltar a mostrar', { chave: a.chave }, 'secundario mini') : ''}</div>`;

/** Botão "Desligar" do alerta (só o que é de um inquilino ou de um imóvel): deixa de aparecer para ele até alguém religar. */
export const botaoDesligarAlerta = (a) => (R.alvoDoAlerta(a) ? botao('desligarAlerta', 'Desligar', { tipo: a.tipo, contrato: a.contrato_id || '', imovel: a.contrato_id ? '' : a.imovel_id }, 'secundario mini',
  `Desligar o alerta "${a.tipo}" de ${[a.imovel, a.inquilino].filter(Boolean).join(' · ')}? O sistema deixa de avisar sobre isso ${a.contrato_id ? 'para este inquilino' : 'neste imóvel'} até alguém religar (em "Alertas desligados", no fim dos alertas do Painel${a.contrato_id ? ', ou na página do inquilino' : ''}).`) : '');

/** Botões do alerta em vigor (Painel e Pendências, 07/12/2026): "Adiar 7 dias", "Já estou cuidando" (volta amanhã) e "Desligar". */
export const botoesAdiarAlerta = (a) => (opera() ? `<span class="adiar-alerta nw">${botao('adiarAlerta', `Adiar ${R.DIAS_ADIAR_ALERTA} dias`, { chave: a.chave, modo: 'adiado', tipo: a.tipo }, 'secundario mini')} ${botao('adiarAlerta', 'Já estou cuidando', { chave: a.chave, modo: 'cuidando', tipo: a.tipo }, 'secundario mini')} ${botaoDesligarAlerta(a)}</span>` : '');

/** Alerta desligado (R.alertasDesligados): de quem é, quem desligou, quando, se teria aviso hoje, e o botão para religar. */
export const alertaDesligado = (x, comNome = true) => `<div class="alerta cor-cinza com-adiar"><span>${comNome ? `<a href="${x.link}">${esc(x.nome)}</a>: ` : ''}<b>${esc(x.tipo)}</b> <span class="suave">· desligado por ${esc(x.quem)} em ${dataBr(x.em)}</span>${x.pendentes ? ` ${etiqueta('teria aviso hoje', 'aviso')}` : ''}</span> ${opera() ? botao('religarAlerta', 'Religar', { id: x.id }, 'secundario mini') : ''}</div>`;

// Alertas (R.alertasComAdiamento) do banco da tela: calculados uma vez enquanto o banco em memória, o dia e as pastas lidas
// (arquivos soltos, alerta "Pasta física") forem os mesmos. Painel e Pendências recalculavam a cada desenho (122 ms no
// banco grande). O banco da tela não muda por dentro: cada gravação monta outro objeto. Não mexa na lista devolvida.
let alertasGuardados = null; // { d, hoje, soltos, lista }
export function alertasDaTela(hoje = C.hojeIso()) {
  const g = alertasGuardados;
  if (g && g.d === E.d && g.hoje === hoje && g.soltos === AI.versaoSoltos) return g.lista;
  const lista = R.alertasComAdiamento(E.d, hoje);
  alertasGuardados = { d: E.d, hoje, soltos: AI.versaoSoltos, lista };
  return lista;
}

// Fechamento do mês e calendário do banco da tela (melhoria 73, como os alertas acima): o Painel calculava as etapas do mesmo
// mês 3 vezes (Painel, calendário duas) e de novo a cada desenho; 88 ms cada no banco grande. Guardados enquanto o banco em
// memória e o dia forem os mesmos. Não mexa nas listas devolvidas.
let fechamentoGuardado = null; // { d, hoje, pendentes, etapas: Map(mês → etapas), eventos: Map(mês → eventos) }
function fechamentoDaTela(hoje) {
  if (!fechamentoGuardado || fechamentoGuardado.d !== E.d || fechamentoGuardado.hoje !== hoje) {
    fechamentoGuardado = { d: E.d, hoje, pendentes: null, etapas: new Map(), eventos: new Map() };
  }
  return fechamentoGuardado;
}
/** Pagamentos à espera de NF (R.pendentesDeFatura) do banco da tela, uma vez por banco. */
export function pendentesDaTela(hoje = C.hojeIso()) {
  const g = fechamentoDaTela(hoje);
  if (!g.pendentes) g.pendentes = R.pendentesDeFatura(E.d);
  return g.pendentes;
}
/** Etapas do fechamento do mês (R.etapasFechamento) do banco da tela, uma vez por banco e mês. */
export function etapasDaTela(mes, hoje = C.hojeIso()) {
  const g = fechamentoDaTela(hoje);
  if (!g.etapas.has(mes)) g.etapas.set(mes, R.etapasFechamento(E.d, mes, hoje, { pendentes: pendentesDaTela(hoje) }));
  return g.etapas.get(mes);
}
/** Etapas atrasadas dos meses anteriores (R.etapasAtrasadas) com as etapas guardadas de cada mês. */
export const etapasAtrasadasDaTela = (mesAtual, hoje = C.hojeIso()) => R.etapasAtrasadas(E.d, mesAtual, hoje, { etapasDe: (m) => etapasDaTela(m, hoje) });
/** Eventos do calendário do mês (R.eventosDoMes) do banco da tela, com as etapas guardadas. */
export function eventosDaTela(mes, hoje = C.hojeIso()) {
  const g = fechamentoDaTela(hoje);
  if (!g.eventos.has(mes)) g.eventos.set(mes, R.eventosDoMes(E.d, mes, hoje, { etapasDe: (m) => etapasDaTela(m, hoje) }));
  return g.eventos.get(mes);
}

/** Alertas do mesmo tipo juntos, um embaixo do outro; os grupos seguem a ordem do primeiro alerta de cada tipo (prioridade e gravidade). */
export const gruposDeAlertas = (alertas) => {
  const grupos = new Map();
  for (const a of alertas) grupos.set(a.tipo, [...(grupos.get(a.tipo) || []), a]);
  return [...grupos];
};

/**
 * Painel: cada tipo de alerta mostra só os primeiros MOSTRAR_ALERTAS ("Ver todos" abre o resto). Com 150 contratos eram 472
 * alertas, cada um com 3 botões: 500 KB de tela e 236 ms de desenho. Os tipos abertos ficam em `alertasAbertos` até recarregar.
 */
export const MOSTRAR_ALERTAS = 5;
export const alertasAbertos = new Set();

/** Caixa de últimas alterações: começa recolhida e só abre quando o usuário clica nela. */
export const caixaHistorico = (titulo, conteudo) => `<details class="cartao caixa-historico"><summary><b>${titulo}</b> <span class="suave">· clique para expandir</span></summary>${conteudo}</details>`;

/** Tipos aceitos ao anexar: documentos (PDF e fotos) e, nas pastas gerais, também planilha, Word e ZIP. Página e script nunca (ver S.nomeAnexavel). */
export { ACEITA_DOCUMENTOS };
export const ACEITA_ANEXOS = `${ACEITA_DOCUMENTOS},.xlsx,.docx,.zip`;

export function caixaArquivos(escopo, id, titulo, ancora, ajuda = '', dentro = false, enviar = true) {
  return `<div class="${dentro ? 'arquivos-dentro' : 'cartao'}" id="${ancora}">${dentro ? `<h3>${esc(titulo)}</h3>` : `<h2>${esc(titulo)}</h2>`}${ajuda ? `<p class="suave">${esc(ajuda)}</p>` : ''}
    <div data-arquivos="${escopo}:${id}"><p class="suave">Carregando…</p></div>
    ${opera() && enviar ? `<label class="botao secundario pequeno enviar">Anexar arquivos<input type="file" multiple data-acao-arquivo="enviarArquivos" data-upload="${escopo}:${id}" accept="${escopo === 'anuncio' ? 'image/*' : ACEITA_ANEXOS}"></label>` : ''}
    ${opera() && enviar && ['contrato', 'seguro'].includes(escopo) ? `<p class="suave" style="margin-top:4px">${escopo === 'contrato' ? 'Comprovantes de depósito, reserva e caução: anexe no próprio lançamento ("⚠ anexar"), para ficarem ligados a ele. Aqui, só os documentos soltos.' : 'Ao anexar aqui, o sistema pergunta se é a apólice ou outro documento e de qual vigência.'}</p>` : ''}</div>`;
}

/**
 * Apagar na lista de documentos do seguro: a apólice vigente só pelo × ao lado dela (caixa do seguro); a apólice de uma
 * vigência anterior, com a conferência do arquivo antes; os outros documentos e os soltos, com a pergunta de sempre.
 */
function acaoArquivoSeguro(contratoId, nome) {
  const dono = R.donoArquivoSeguro(d(), Number(contratoId), nome);
  if (!dono) return botao('excluirArquivo', '×', { escopo: 'seguro', id: contratoId, nome }, 'x-excluir', 'Excluir este arquivo?');
  if (dono.tipo === 'apolice' && dono.vigente) return '<span class="suave" title="A apólice vigente se apaga pelo × ao lado dela, na tabela do seguro">apague na apólice</span>';
  const dados = { contrato: contratoId, seguro: dono.seguro.id, nome };
  return dono.tipo === 'apolice' ? botao('excluirArquivoSeguro', '×', { ...dados, conferir: '1' }, 'x-excluir')
    : botao('excluirArquivoSeguro', '×', dados, 'x-excluir', `Apagar o documento "${nome}" do seguro?`);
}

export const urls = [];

export async function listaArquivos(escopo, id, modo = '') {
  urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
  let dir;
  try { dir = await pastaDoEscopo(escopo, id, false); } catch { dir = null; } // pasta ainda não existe: nada anexado
  const todos = dir ? await S.listar(dir) : [];
  // matrícula na lista de imóveis (embaixo do nome) e guias do IPTU na página IPTU (ao lado do nome do imóvel): clipes
  // 📎1, 📎2… (nome no "title") que quebram linha, sem "×" ao lado (o dedo errava). Para apagar, "✎ Editar": os clipes viram
  // 🗑1, 🗑2… vermelhos e o toque apaga (com a pergunta); "Pronto" volta. A troca é só no navegador (caixinha + CSS :has).
  if (escopo === 'matricula' || modo === 'clipe') {
    const tipo = escopo === 'matricula' ? 'da matrícula' : 'da guia';
    const lista = todos.filter((a) => escopo !== 'matricula' || ehMatricula(a.nome));
    if (!lista.length) return '';
    const clipes = lista.map((a, n) => `<a href="#" class="clipe-abrir" data-acao="abrirArquivo" data-escopo="${escopo}" data-id="${id}" data-nome="${esc(a.nome)}" title="Abrir ${esc(a.nome)}">📎${n + 1}</a>${opera()
      ? botao('excluirArquivo', `🗑${n + 1}`, { escopo, id, nome: a.nome }, 'clipe-apagar', `Excluir o arquivo ${tipo} "${a.nome}"?`) : ''}`).join('');
    const editar = opera() ? '<label class="clipe-editar" title="Apagar algum arquivo"><input type="checkbox"><span class="ed-nao">✎ Editar</span><span class="ed-sim">✓ Pronto</span></label>' : '';
    return `<span class="clipes">${clipes}${editar}</span>`;
  }
  const itens = todos;
  if (!itens.length && escopo !== 'contrato') return `<p class="suave">${escopo === 'anuncio' ? 'Nenhuma foto ainda.' : 'Nenhum arquivo ainda.'}</p>`;
  if (escopo === 'anuncio') {
    const figs = await Promise.all(itens.map(async (a) => {
      // tipo forçado pela extensão conhecida: um arquivo estranho na pasta não abre como página
      const u = URL.createObjectURL(new Blob([await S.abrirArquivo(dir, a.nome)], { type: S.tipoParaAbrir(a.nome) || 'application/octet-stream' }));
      urls.push(u);
      // abre como os outros anexos (no celular, no visualizador do sistema com "Baixar" e "Fechar"), não numa aba solta
      return `<figure><a href="#" data-acao="abrirArquivo" data-escopo="anuncio" data-id="${id}" data-nome="${esc(a.nome)}" title="Abrir ${esc(a.nome)}"><img src="${u}" alt="${esc(a.nome)}"></a><figcaption><span>${esc(a.nome)}</span>${opera() ? botao('excluirArquivo', '×', { escopo, id, nome: a.nome }, 'x-excluir', 'Excluir esta foto?') : ''}</figcaption></figure>`;
    }));
    return `<div class="fotos">${figs.join('')}</div>`;
  }
  // arquivo de um lançamento (comprovante, foto da vistoria, apólice, assinado, aditivo): etiqueta com o dono e sem "Excluir"
  // (apaga-se pelo "×" do próprio lançamento, que volta o aviso para anexar); os soltos (fichas, RG, Serasa) têm "Excluir"
  const rotulos = R.rotulosDosArquivos(d());
  const linhas = (esc2, lista) => `<table class="lista-arquivos">${lista.map((a) => { const dono = rotulos.get(`${esc2}:${id}|${a.nome}`);
    // arquivo de lançamento: o aviso de onde apagar fica embaixo do nome (curto), para a coluna dos botões não roubar a largura do nome
    return `<tr><td class="nome-arquivo"><a href="#" data-acao="abrirArquivo" data-escopo="${esc2}" data-id="${id}" data-nome="${esc(a.nome)}">${esc(a.nome)}</a>${dono ? ` ${etiqueta(`🔗 ${dono}`, 'info')}` : ''}${opera() && escopo !== 'imovel' && esc2 !== 'seguro' && dono ? '<br><span class="suave mini" title="Para apagar, use o × ao lado do lançamento: o aviso para anexar volta">para apagar, use o × do lançamento</span>' : ''}</td>
    <td class="n suave nw">${Math.max(1, Math.round(a.tamanho / 1024))} KB</td>
    <td class="n nw">${!opera() || escopo === 'imovel' ? '' : esc2 === 'seguro' ? acaoArquivoSeguro(id, a.nome)
    : dono ? '' : botao('excluirArquivo', '×', { escopo: esc2, id, nome: a.nome }, 'x-excluir', 'Excluir este arquivo?')}</td></tr>`; }).join('')}</table>`;
  let html = itens.length ? linhas(escopo, itens) : '<p class="suave">Nenhum arquivo ainda.</p>';
  // pasta do inquilino: também os documentos assinados e os aditivos, correções e comunicação (subpastas)
  if (escopo === 'contrato') {
    for (const [sub, titulo] of [['assinados', SUB_ASSINADOS], ['aditivos', SUB_ADITIVOS]]) {
      let pasta;
      try { pasta = await pastaDoEscopo(sub, id, false); } catch { continue; }
      const lista = await S.listar(pasta);
      if (lista.length) html += `<h4 style="margin:10px 0 4px">📁 ${esc(titulo)}</h4>${linhas(sub, lista)}`;
    }
  }
  return html;
}

/** Renomeia a pasta no disco quando o nome do imóvel ou do inquilino (datas) muda. */
export async function renomearNoDisco(paiPartes, antigo, novo) {
  if (!antigo || antigo === novo || !E.pasta) return; // nuvem: anexos ainda na etapa 3b
  try {
    const raiz = await E.pasta.getDirectoryHandle(S.PASTA_ARQUIVOS, { create: true });
    await S.renomearPasta(await S.subpasta(raiz, paiPartes), antigo, novo);
  } catch (e) {
    aviso(`Não consegui renomear a pasta "${antigo}" para "${novo}": ${e.message}`, 'aviso');
  }
}
