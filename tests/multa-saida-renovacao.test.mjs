// Multa da saída antecipada depois de renovação (decisão do dono de 07/12/2026, regra `multa_saida_base_renovacao`,
// documentacao/MULTA_SAIDA_RENOVACAO.md): renovado com prazo novo, a proporção conta desde a renovação, sobre o prazo dela;
// renovado por prazo indeterminado, sem multa antecipada. Pessoas fictícias; CPF e CNPJ de teste.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as R from '../docs/js/regras.js';
import * as CR from '../docs/js/config-regras.js';

function base(extra = {}) {
  CR.usarRegras(null);
  const d = R.bancoVazio();
  const ank = R.inserir(d, 'emitentes', { nome: 'ANK', razao_social: 'ANK ADMINISTRADORA DE BENS LTDA', cnpj: '11.222.333/0001-81', ativo: true }, 'j');
  const casa = R.inserir(d, 'imoveis', { nome: 'Casa 3', endereco: 'Rua X, 10', cidade: 'Curitiba' }, 'j');
  R.inserir(d, 'participacoes', { imovel_id: casa.id, emitente_id: ank.id, percentual: 100 }, 'j');
  // aluguel R$ 2.000,00; 30 meses de 01/07/2026 a 01/01/2029
  const c = R.inserir(d, 'contratos', { imovel_id: casa.id, inquilino_nome: 'Maria Teste', inquilino_cpf: '529.982.247-25', inquilino_tipo: 'Pessoa física',
    data_entrada: '2026-07-01', vigencia_inicio: '2026-07-01', vigencia_fim: '2029-01-01', prazo_tipo: 'Determinado', prazo_meses: 30, aluguel_inicial: 200000,
    dia_vencimento: 10, indice_correcao: 'IPCA', garantia_tipo: 'Fiador', finalidade: 'Residencial', ...extra }, 'j');
  return { d, c, casa };
}
const saindo = (d, c, data) => R.multaSaidaAntecipada(d, { ...R.buscar(d, 'contratos', c.id), data_saida: data });

test('sem renovação: continua igual (30 meses, sai 12 antes do fim → R$ 6.000,00 × 12/30 = R$ 2.400,00)', () => {
  const { d, c } = base();
  const m = saindo(d, c, '2028-01-01');
  assert.equal(m.valor, 240000, 'R$ 6.000,00 × 366/915 dias');
  assert.equal(m.inicio, '2026-07-01');
  assert.equal(m.renovacao, null);
});

test('30 meses renovados por mais 24, sai 12 antes do fim: R$ 3.000,00 (prazo da renovação); prazo todo: ~R$ 1.333,33', () => {
  const { d, c } = base();
  // renovado antes de vencer: o prazo novo começa quando o antigo acaba (01/01/2029)
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2028-11-10', nova_vigencia_fim: '2031-01-01' }, 'j');
  const m = saindo(d, c, '2030-01-01');
  assert.equal(m.inicio, '2029-01-01');
  assert.equal(m.fim, '2031-01-01');
  assert.equal(m.total, 730);
  assert.equal(m.restam, 365);
  assert.equal(m.valor, 300000, 'R$ 6.000,00 × 12/24 = R$ 3.000,00 (hoje dava R$ 1.333,33)');
  assert.ok(m.renovacao && m.renovacao.nova_vigencia_fim === '2031-01-01');
  assert.match(R.linhaDaMultaSaida(d, { ...R.buscar(d, 'contratos', c.id), data_saida: '2030-01-01' }, 'antecipada'),
    /R\$ 3\.000,00 .*prazo da renovação, de 01\/01\/2029 a 01\/01\/2031\)$/);
  // o jeito antigo (regra "prazo_todo"): do início do contrato ao fim renovado (54 meses)
  CR.usarRegras({ config_regras: [{ chave: 'multa_saida_base_renovacao', valor: 'prazo_todo' }] });
  const t = saindo(d, c, '2030-01-01');
  assert.equal(t.inicio, '2026-07-01');
  assert.equal(t.total, 1645);
  assert.equal(t.valor, 133131, 'R$ 6.000,00 × 365/1645 dias ≈ 12/54 meses (R$ 1.333,33)');
  CR.usarRegras(null);
});

test('12 meses renovados por mais 12, sai 6 antes do fim: R$ 3.000,00; prazo todo ~R$ 1.500,00', () => {
  const { d, c } = base({ data_entrada: '2026-12-01', vigencia_inicio: '2026-12-01', vigencia_fim: '2027-12-01', prazo_meses: 12 });
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2027-11-20', nova_vigencia_fim: '2028-12-01' }, 'j');
  const m = saindo(d, c, '2028-06-01');
  assert.equal(m.inicio, '2027-12-01');
  assert.equal(m.valor, 300000, 'R$ 6.000,00 × 183/366 dias = R$ 3.000,00');
  CR.usarRegras({ config_regras: [{ chave: 'multa_saida_base_renovacao', valor: 'prazo_todo' }] });
  assert.equal(saindo(d, c, '2028-06-01').valor, 150205, 'R$ 6.000,00 × 183/731 dias ≈ 6/24 meses (R$ 1.500,00)');
  CR.usarRegras(null);
});

test('regra especial do contrato: um contrato no prazo todo, os outros no prazo da renovação', () => {
  const { d, c } = base();
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2028-11-10', nova_vigencia_fim: '2031-01-01' }, 'j');
  const p = R.inserir(d, 'perfis_regras', { nome: 'Prazo todo', valores: { multa_saida_base_renovacao: 'prazo_todo' } }, 'j');
  R.atualizar(d, 'contratos', c.id, { perfil_regras_id: p.id }, 'j');
  CR.usarRegras(d);
  assert.equal(saindo(d, c, '2030-01-01').valor, 133131);
  CR.usarRegras(null);
});

test('renovado por prazo indeterminado: sem multa antecipada (só a da falta do aviso)', () => {
  const { d, c } = base();
  R.registrarRenovacao(d, c.id, { tipo: 'Passou a prazo indeterminado', data: '2029-01-01' }, 'j');
  assert.equal(saindo(d, c, '2030-01-01'), null);
  // e depois renovado com prazo: começa na data da renovação (o indeterminado não tem fim de onde contar)
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2030-03-01', nova_vigencia_fim: '2032-03-01' }, 'j');
  const m = saindo(d, c, '2031-03-01');
  assert.equal(m.inicio, '2030-03-01');
  assert.equal(m.valor, Math.round((600000 * 366) / 731));
});

test('renovado depois de vencer: o prazo novo conta da data da renovação; saiu antes de a renovação começar: do início', () => {
  const { d, c } = base();
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2029-03-01', nova_vigencia_fim: '2031-03-01' }, 'j');
  assert.equal(saindo(d, c, '2030-03-01').inicio, '2029-03-01');
  const e = base();
  R.registrarRenovacao(e.d, e.c.id, { tipo: 'Renovado com nova data de término', data: '2028-06-01', nova_vigencia_fim: '2031-01-01' }, 'j');
  const m = saindo(e.d, e.c, '2028-09-01');
  assert.equal(m.inicio, '2026-07-01', 'renovou cedo e saiu ainda no prazo antigo: do início do contrato até o fim novo');
  assert.equal(m.fim, '2031-01-01');
});

test('duas renovações: vale a última que já começou', () => {
  const { d, c } = base();
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2028-12-01', nova_vigencia_fim: '2030-01-01' }, 'j');
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2029-12-01', nova_vigencia_fim: '2031-01-01' }, 'j');
  assert.equal(saindo(d, c, '2030-07-01').inicio, '2030-01-01');
});

test('troca de titular não é renovação: a renovação do anterior vale para o novo titular', () => {
  const { d, c } = base();
  R.registrarRenovacao(d, c.id, { tipo: 'Renovado com nova data de término', data: '2028-11-10', nova_vigencia_fim: '2031-01-01' }, 'j');
  const n = R.inserir(d, 'contratos', { imovel_id: c.imovel_id, contrato_anterior_id: c.id, inquilino_nome: 'Lia Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2029-06-01', vigencia_inicio: '2029-06-01', prazo_tipo: 'Determinado', prazo_meses: 30, aluguel_inicial: 200000, dia_vencimento: 10, garantia_tipo: 'Fiador', finalidade: 'Residencial' }, 'j');
  R.inserir(d, 'aditivos', { contrato_id: n.id, tipo: 'Troca de titular', data: '2029-06-01', arquivo: 'termo.pdf' }, 'j');
  const m = saindo(d, n, '2030-01-01');
  assert.equal(m.inicio, '2029-01-01', 'início da renovação do contrato assumido, não a data da troca');
  assert.equal(m.valor, 300000);
  // sem renovação, o novo titular continua pelo contrato original (CON-04)
  const e = base();
  const n2 = R.inserir(e.d, 'contratos', { imovel_id: e.c.imovel_id, contrato_anterior_id: e.c.id, inquilino_nome: 'Lia Teste', inquilino_cpf: '529.982.247-25',
    data_entrada: '2027-07-01', vigencia_inicio: '2027-07-01', prazo_tipo: 'Determinado', prazo_meses: 30, aluguel_inicial: 200000, dia_vencimento: 10, garantia_tipo: 'Fiador', finalidade: 'Residencial' }, 'j');
  R.inserir(e.d, 'aditivos', { contrato_id: n2.id, tipo: 'Troca de titular', data: '2027-07-01', arquivo: 'termo.pdf' }, 'j');
  const o = saindo(e.d, n2, '2028-01-01');
  assert.equal(o.inicio, '2026-07-01');
  assert.ok(o.herdado);
});

test('avisos da renovação: fiador precisa assinar (Súmula 214) e temporada que passa de 90 dias', () => {
  const { d, c } = base();
  const av = R.avisosDaRenovacao(d, c, { tipo: 'Renovado com nova data de término', data: '2028-11-10', nova_vigencia_fim: '2031-01-01' });
  assert.equal(av.length, 1);
  assert.match(av[0], /assinatura do fiador.*Súmula 214/);
  assert.deepEqual(R.avisosDaRenovacao(d, { ...c, garantia_tipo: 'Caução' }, { data: '2028-11-10', nova_vigencia_fim: '2031-01-01' }), []);
  // contrato de 3 meses (como o de temporada) renovado para 6 meses
  const t = base({ data_entrada: '2026-12-01', vigencia_inicio: '2026-12-01', vigencia_fim: '2027-03-01', prazo_meses: 3, garantia_tipo: 'Caução' });
  const at = R.avisosDaRenovacao(t.d, t.c, { data: '2027-02-20', nova_vigencia_fim: '2027-06-01' });
  assert.equal(at.length, 1);
  assert.match(at[0], /182 dias.*deixa de ser temporada/);
  assert.deepEqual(R.avisosDaRenovacao(t.d, t.c, { data: '2027-02-20', nova_vigencia_fim: '2027-03-01' }), [], 'até 90 dias: sem aviso');
  assert.equal(R.avisoFiadorDaRenovacao(d, c, { data: '2028-11-10', nova_vigencia_fim: null }), '', 'sem prazo novo: sem aviso');
});

test('regra nova: padrão "prazo_renovado" (decisão do dono), vale por contrato', () => {
  const def = CR.DEFINICOES_REGRAS.find((x) => x.chave === 'multa_saida_base_renovacao');
  assert.equal(def.padrao, 'prazo_renovado');
  assert.deepEqual(def.opcoes.map((o) => o[0]), ['prazo_renovado', 'prazo_todo']);
  assert.ok(CR.podePorContrato('multa_saida_base_renovacao'));
  assert.match(def.lei, /art\. 4º/);
  assert.match(def.lei, /art\. 413/);
});
