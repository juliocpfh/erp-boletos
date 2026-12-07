// Melhoria 82 (pacote de 06/12/2026; frente 1, item 5): conferência "nada se perde" no banco do kit de teste. O dinheiro de cada
// contrato fecha (boletos com destino, reserva, ressarcimentos, acordos e cálculo final); e a conferência acusa quando não fecha.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOJE, montarBanco } from './kit/banco.mjs';
import { conferirNadaSePerde } from './kit/nada-se-perde.mjs';
import * as R from '../docs/js/regras.js';

const kit = await montarBanco();
const copia = () => structuredClone(kit.banco);

test('banco do kit: o dinheiro de todos os contratos fecha', () => {
  assert.deepEqual(conferirNadaSePerde(kit.banco, HOJE), []);
});

test('a conferência acusa: boleto descontado num cálculo final apagado, reserva usada duas vezes, ressarcimento sumido, acordo a menos', () => {
  const d = copia();
  const { ids } = kit;
  // boleto aponta para um cálculo final que não existe
  const helena = d.cobrancas.find((cb) => cb.id === ids.helenaBoleto);
  Object.assign(helena, { quitado_saida: 999, situacao: 'Descontado da garantia' });
  // reserva de R$ 2.000,00 de Júlia usada também num boleto de outro mês (R$ 1.800,00 + R$ 1.800,00)
  const julia = d.cobrancas.find((cb) => cb.id === ids.juliaBoleto);
  d.cobrancas.push({ ...julia, id: 9001, competencia: '2026-12', vencimento: '2027-01-10' });
  // o fundo de obras de R$ 150,00 de Nina some do boleto de 11/2026 sem passar ao seguinte
  const nina = R.inserir(d, 'cobrancas', R.montarCobranca(d, R.buscar(d, 'contratos', ids.nina), '2026-11'), 'kit');
  R.reaplicarRessarcimentos(d, ids.nina, 'kit');
  assert.equal(R.buscar(d, 'cobrancas', nina.id).ressarcimento, 15000);
  assert.deepEqual(conferirNadaSePerde(d, HOJE).filter((e) => /Nina/.test(e)), [], 'com o fundo de obras no boleto, fecha');
  Object.assign(R.buscar(d, 'cobrancas', nina.id), { ressarcimento: 0, ressarcimento_sobra: 0 });
  // uma parcela do acordo de Carla some
  d.cobrancas = d.cobrancas.filter((cb) => cb.id !== ids.acordoParcela);
  const erros = conferirNadaSePerde(d, HOJE);
  assert.ok(erros.some((e) => /Helena.*cálculo final que não existe/.test(e)), erros.join('\n'));
  assert.ok(erros.some((e) => /Júlia.*mais do que existe/.test(e)), erros.join('\n'));
  assert.ok(erros.some((e) => /Nina.*ressarcimento de R\$ 150,00/.test(e)), erros.join('\n'));
  assert.ok(erros.some((e) => /Acordo nº \d+: parcelas somam/.test(e)), erros.join('\n'));
});

test('saída com reserva que sobrou: o crédito tem de entrar no cálculo final (A2)', () => {
  // Olga saiu com R$ 1.040,00 de reserva sobrando: hoje aparece como crédito do cálculo final
  const d = copia();
  assert.deepEqual(conferirNadaSePerde(d, HOJE).filter((e) => /Olga/.test(e)), []);
  // cálculo final gravado sem o crédito da reserva (como antes da correção A2): a reserva se perderia
  R.encerrarContrato(d, kit.ids.olga, { data_saida: HOJE, garantia_valor: 0, indice_percentual: 0, debitos: 0, debitos_descricao: '', fci_credito: 0, fci_danos: 0,
    creditos: 0, vistoria_saida: 'Não feita', leitura_agua: '1', leitura_energia: '2' }, 'kit', HOJE);
  assert.ok(conferirNadaSePerde(d, HOJE).some((e) => /Olga.*cálculo final feito sem os R\$ 1\.040,00 de reserva/.test(e)));
});
