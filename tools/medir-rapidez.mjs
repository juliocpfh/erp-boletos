// Teste de rapidez com banco grande (pacote de 06/12/2026, melhoria 74): monta um banco fictício pelas próprias regras (imóveis,
// contratos, meses de boletos pagos e NFs numeradas) e mede as contas das telas mais usadas (Painel, Pendências, Fechamento,
// calendário, Sistema, prévia do Desfazer) e as ações em lote (gerar os boletos do mês, baixa em lote, numerar as NFs), cada uma
// com um limite. O "Painel em 0,06 s" de 11/2026 tinha voltado a 0,7 s sem ninguém ver: rode antes de mexer em regra usada pelo
// Painel. Confere também que o dinheiro de cada contrato fecha (tests/kit/nada-se-perde.mjs).
// Uso: node tools/medir-rapidez.mjs [--imoveis 300] [--contratos 600] [--meses 36] [--vezes 3]
//   padrão = o banco grande da busca de 06/12 (300 imóveis, 600 contratos com metade saindo no meio, 36 meses: 10.800 boletos).
//   Sai com erro (código 1) se alguma medida passar do limite. Tempos do computador; no celular, conte de 3 a 5 vezes mais.
// O teste leve tests/rapidez.test.mjs usa as mesmas funções num banco pequeno, com limite folgado (fica no `checar`).
import { pathToFileURL } from 'node:url';
import * as C from '../docs/js/calculos.js';
import * as CR from '../docs/js/config-regras.js';
import * as R from '../docs/js/regras.js';
import { conferirNadaSePerde } from '../tests/kit/nada-se-perde.mjs';

/** Dia fixo das medidas (o banco termina no aluguel de 11/2026, como o da busca de 06/12). */
export const HOJE = '2026-12-07';

/**
 * Banco fictício grande montado pelas regras: ``imoveis`` imóveis da EMPRESA TESTE; ``contratos`` contratos (os além do nº de
 * imóveis entram no meio do período, no imóvel de quem saiu); ``meses`` meses de boletos até 11/2026, pagos em dia (alguns em
 * aberto), com as NFs de cada mês numeradas. Só dados fictícios (CPF 529.982.247-25, CNPJ 11.222.333/0001-81).
 */
export function montarBancoGrande({ imoveis = 300, contratos = 600, meses = 36 } = {}) {
  const u = 'medidor';
  const d = R.bancoVazio(); R.normalizar(d);
  const emp = R.inserir(d, 'emitentes', { nome: 'EMPRESA TESTE', razao_social: 'EMPRESA TESTE LTDA', cnpj: '11.222.333/0001-81', municipio: 'CURITIBA', endereco_sede: 'Rua Exemplo, 1', ativo: true, representante_nome: 'Ana Teste' }, u);
  const lista = [];
  for (let n = 1; n <= imoveis; n += 1) {
    const i = R.inserir(d, 'imoveis', { tipo: 'normal', nome: `Imovel ${n}`, endereco: `Rua Teste, ${n}`, bairro: 'Centro', cidade: 'Curitiba', uf: 'PR', cep: '80000-000', valor_imovel: 30000000 }, u);
    R.inserir(d, 'participacoes', { imovel_id: i.id, emitente_id: emp.id, percentual: 100 }, u);
    lista.push(i);
  }
  const fim = '2026-11';
  const inicio = C.somarMeses(fim, -(meses - 1));
  const meio = Math.floor(meses / 2);
  const cs = [];
  for (let n = 0; n < contratos; n += 1) {
    const i = lista[n % imoveis];
    const ent = n >= imoveis ? C.somarMeses(inicio, meio) : inicio; // o segundo do imóvel entra quando o primeiro sai
    const c = R.inserir(d, 'contratos', { imovel_id: i.id, inquilino_nome: `Inquilino Teste ${n + 1}`, inquilino_cpf: '529.982.247-25', inquilino_tipo: 'Pessoa física',
      inquilino_email: 'x@exemplo.com.br', inquilino_telefone: '(41) 99999-0000', prazo_meses: 30, prazo_tipo: 'Determinado', aluguel_inicial: 150000 + n * 100,
      data_entrada: `${ent}-01`, vigencia_inicio: `${ent}-01`, vigencia_fim: C.fimDoPrazo(`${ent}-01`, 30), dia_vencimento: 10, cobranca_mes_seguinte: true, multa_percentual: 2,
      juros_mensal_percentual: 1, finalidade: 'Residencial', garantia_tipo: 'Fiador', nao_cobrar_tarifa: true, indice_correcao: 'IGP-M' }, u);
    R.inserir(d, 'fiadores', { contrato_id: c.id, nome: `Fiador Teste ${n + 1}`, cpf: '529.982.247-25' }, u);
    cs.push(c);
  }
  for (let k = 0; k < meses; k += 1) {
    const comp = C.somarMeses(inicio, k);
    R.gerarCobrancas(d, comp, u);
    for (const cb of d.cobrancas.filter((x) => x.competencia === comp && !x.data_pagamento)) {
      if (comp === fim && cb.id % 3 === 0) continue; // parte do último mês em aberto
      if (k === meses - 2 && cb.id % 17 === 0) continue; // alguns atrasados
      R.registrarPagamento(d, cb.id, cb.vencimento, R.totais(cb).a_pagar_pontual, u, { pagouEmDia: true });
    }
    if (comp < fim) R.numerarFaturas(d, u, { ate: C.limitesCompetencia(C.somarMeses(comp, 1))[1], forcar: true });
    if (k === meio - 1) for (let n = 0; n < contratos - imoveis; n += 1) R.atualizar(d, 'contratos', cs[n].id, { data_saida: C.limitesCompetencia(comp)[1], ativo: false }, u);
  }
  R.normalizar(d);
  return d;
}

/**
 * Limites (ms) de cada medida no banco grande, neste computador. Painel = alertas + fechamento + calendário, como o Painel desenha
 * (com as etapas guardadas por banco, telas/comum.js). Em 07/12/2026, antes das melhorias 73 a 81: Painel 700, Sistema 600, Desfazer
 * 640 a 900, gerar 880, baixa 540, NFs 600; depois: Painel 110, Sistema 5, Desfazer 160, gerar 50, baixa 12, NFs 30. O limite fica
 * com folga para outro computador, mas abaixo do tempo de antes: se passar, alguma conta voltou a percorrer tudo.
 */
export const LIMITES = { painel: 400, pendencias: 400, fechamento: 150, sistema: 100, desfazer: 400, gerar: 300, baixa: 200, nfs: 200 };

/**
 * Mede as telas e as ações em lote no banco ``d`` (muda ``d``: gera, paga e numera o mês seguinte ao último). Devolve
 * [{ nome, chave, ms, limite }] (``ms``: o menor de ``vezes`` medidas, como na busca de 06/12).
 */
export function medirTelas(d, { vezes = 3, hoje = HOJE } = {}) {
  CR.usarRegras(d);
  const mes = C.competenciaDe(hoje);
  const out = [];
  const medir = (chave, nome, fn, n = vezes) => {
    let menor = Infinity; let r;
    for (let k = 0; k < n; k += 1) { const a = performance.now(); r = fn(); menor = Math.min(menor, performance.now() - a); }
    out.push({ chave, nome, ms: menor, limite: LIMITES[chave] });
    return r;
  };
  // as etapas de cada mês guardadas no desenho, como em telas/comum.js (etapasDaTela)
  const desenho = () => {
    const pend = R.pendentesDeFatura(d);
    const etapas = new Map();
    const etapasDe = (m) => { if (!etapas.has(m)) etapas.set(m, R.etapasFechamento(d, m, hoje, { pendentes: pend })); return etapas.get(m); };
    return { pend, etapasDe };
  };
  medir('painel', 'Painel (alertas, fechamento e calendário)', () => {
    const { etapasDe } = desenho();
    R.alertasComAdiamento(d, hoje);
    etapasDe(mes);
    R.etapasAtrasadas(d, mes, hoje, { etapasDe });
    return R.eventosDoMes(d, mes, hoje, { etapasDe });
  });
  medir('pendencias', 'Pendências (alertas e etapas atrasadas)', () => { const { etapasDe } = desenho(); R.alertasComAdiamento(d, hoje); return R.etapasAtrasadas(d, mes, hoje, { etapasDe }); });
  medir('fechamento', 'Fechamento do mês', () => R.etapasFechamento(d, mes, hoje));
  medir('sistema', 'Sistema (tamanho dos dados, sem medir os bytes)', () => R.tamanhoDoBanco(d, { bytes: false }));
  const linha = d.historico.findLastIndex((h) => h.tabela === 'contratos' && h.acao === 'Alteração');
  const itens = linha >= 0 ? R.gravacaoDesfazivel(d, linha) : null;
  medir('desfazer', 'Prévia do Desfazer (1 alteração de contrato)', () => R.previaDoDesfazer(d, itens || [], (db, l) => {
    for (const { tabela, id } of R.desfazerAlteracoes(db, l, 'medidor')) if (tabela === 'contratos') R.recalcularCobrancas(db, (cb) => cb.contrato_id === id, 'medidor');
  }));
  // ações em lote: uma vez só (mudam o banco)
  const comp = C.somarMeses(d.cobrancas.reduce((m, cb) => (cb.competencia > m ? cb.competencia : m), ''), 1);
  medir('gerar', `Gerar os boletos de ${C.compBr(comp)}`, () => R.gerarCobrancas(d, comp, 'medidor'), 1);
  const abertos = d.cobrancas.filter((cb) => cb.competencia === comp && !cb.data_pagamento);
  medir('baixa', `Baixa em lote (${abertos.length} boletos)`, () => { for (const cb of abertos) R.registrarPagamento(d, cb.id, cb.vencimento, R.totais(cb).a_pagar_pontual, 'medidor', { pagouEmDia: true }); }, 1);
  medir('nfs', 'Numerar as NFs da fila', () => R.numerarFaturas(d, 'medidor', { forcar: true }), 1);
  CR.usarRegras(null);
  return out;
}

async function principal() {
  const arg = (nome, padrao) => { const i = process.argv.indexOf(`--${nome}`); return i > 0 ? Number(process.argv[i + 1]) : padrao; };
  const opcoes = { imoveis: arg('imoveis', 300), contratos: arg('contratos', 600), meses: arg('meses', 36) };
  let a = performance.now();
  const d = montarBancoGrande(opcoes);
  console.log(`Banco: ${d.imoveis.length} imóveis, ${d.contratos.length} contratos, ${d.cobrancas.length} boletos, ${d.faturas.length} NFs, ${d.historico.length} linhas de histórico, ${(JSON.stringify(d).length / 1e6).toFixed(1)} MB (montado em ${((performance.now() - a) / 1000).toFixed(1)} s)`);
  a = performance.now();
  const erros = conferirNadaSePerde(d, HOJE);
  console.log(`Nada se perde: ${erros.length ? `${erros.length} problema(s)` : 'o dinheiro de todos os contratos fecha'} (${(performance.now() - a).toFixed(0)} ms)`);
  for (const e of erros.slice(0, 10)) console.log(`  ${e}`);
  const medidas = medirTelas(d, { vezes: arg('vezes', 3) });
  for (const m of medidas) console.log(`${m.ms > m.limite ? 'PASSOU DO LIMITE' : 'ok'.padEnd(16)} ${m.nome.padEnd(52)} ${m.ms.toFixed(0).padStart(6)} ms (limite ${m.limite})`);
  if (erros.length || medidas.some((m) => m.ms > m.limite)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal();
