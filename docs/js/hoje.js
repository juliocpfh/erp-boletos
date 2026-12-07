// Tela "Hoje" (melhoria 33, 07/12/2026), a parte sem tela: o que importa no dia para quem está na rua com o celular.
// Boletos que vencem hoje e os atrasados (só os "a cobrar": sem os pagos, em carência, em acordo ou cobertos pela reserva),
// a vistoria de saída marcada para hoje (com a hora) e a saída do inquilino (entrega das chaves) marcada para hoje.
// O valor de cada boleto é o de hoje (com multa e juros, se atrasado), como na página do boleto.
import * as C from './calculos.js';
import * as R from './regras.js';

/** Telefone para o link de ligar: só os dígitos, com +55 quando tem DDD (10 ou 11 dígitos). Ex.: '(41) 98888-0000' → '+5541988880000'. */
export function telefoneParaLigar(t) {
  const n = String(t || '').replace(/\D/g, '');
  if (n.length < 8) return '';
  return n.length === 10 || n.length === 11 ? `+55${n}` : n.length >= 12 ? `+${n}` : n;
}

/** Link do mapa (Google Maps) para um endereço por extenso; '' sem endereço. */
export function linkDoMapa(endereco) {
  const e = String(endereco || '').trim();
  return e ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e)}` : '';
}

/**
 * O dia: { venceHoje, atrasados, vistorias, saidas, total_hoje, total_atrasado }. Cada boleto: { cb, c, imovel, valor, dias }
 * (dias de atraso); vistoria: { c, imovel, hora }; saída: { c, imovel }. Atrasados do mais recente para o mais antigo.
 * Ex.: 3 boletos de R$ 1.450,00 vencendo em 07/12/2026 → venceHoje com 3 e total_hoje 435000.
 */
export function agendaDoDia(d, hoje) {
  const contrato = (id) => R.buscar(d, 'contratos', id);
  const imovelDe = (c) => (c && R.buscar(d, 'imoveis', c.imovel_id)) || null;
  const venceHoje = []; const atrasados = [];
  for (const cb of d.cobrancas || []) {
    if (!R.aCobrar(cb) || !cb.vencimento) continue;
    const c = contrato(cb.contrato_id);
    if (!c) continue;
    const vencido = C.vencido(cb.vencimento, hoje);
    if (cb.vencimento !== hoje && !vencido) continue;
    const sim = C.liquidar(cb, hoje);
    const x = { cb, c, imovel: imovelDe(c), valor: sim.valor_devido, dias: vencido ? sim.dias_atraso || 0 : 0 };
    (vencido ? atrasados : venceHoje).push(x);
  }
  const nome = (x) => String(x.c.inquilino_nome || '');
  venceHoje.sort((a, b) => nome(a).localeCompare(nome(b), 'pt-BR'));
  atrasados.sort((a, b) => b.cb.vencimento.localeCompare(a.cb.vencimento) || nome(a).localeCompare(nome(b), 'pt-BR'));
  const vistorias = (d.contratos || []).filter((c) => c.vistoria_saida_data === hoje)
    .map((c) => ({ c, imovel: imovelDe(c), hora: c.vistoria_saida_hora || '' }))
    .sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99'));
  const saidas = (d.contratos || []).filter((c) => c.data_saida === hoje && !c.termo_chaves_saida).map((c) => ({ c, imovel: imovelDe(c) }));
  const soma = (l) => l.reduce((s, x) => s + (x.valor || 0), 0);
  return { venceHoje, atrasados, vistorias, saidas, total_hoje: soma(venceHoje), total_atrasado: soma(atrasados) };
}
