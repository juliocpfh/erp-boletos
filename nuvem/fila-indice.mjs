// Filas da nuvem (assinatura digital e NFS-e) sem ler cada pedido a cada consulta (pacote 100mil, 07/12/2026, melhorias 42 e
// frente 5 B1). O programa do PC consulta as duas filas a cada minuto; antes, cada consulta lia no R2 o JSON de TODOS os
// pedidos guardados (90 e 120 dias): 300 pedidos em cada fila davam ~26 milhões de leituras por mês (o grátis é 10 milhões).
// Agora o resumo de cada pedido vai junto do próprio arquivo, nos metadados do R2 (`customMetadata`), e a lista do R2 já o traz:
// uma consulta = uma listagem (até 1.000 pedidos), sem leitura nenhuma. O arquivo do pedido continua sendo a fonte (nada de
// índice separado que possa ficar diferente dele). Pedido gravado antes disto (sem o resumo) é lido do jeito antigo.

/** Nome do metadado com o resumo (JSON). O R2 aceita até 2 KB de metadados por arquivo. */
export const METADADO = 'p';
const MAX_METADADO = 1800;

/** Opções do `put` do pedido: o JSON e o resumo nos metadados (sem os metadados se o resumo passar do limite). */
export function opcoesDoPedido(resumo) {
  const r = JSON.stringify(resumo);
  return { httpMetadata: { contentType: 'application/json' }, ...(r.length <= MAX_METADADO ? { customMetadata: { [METADADO]: r } } : {}) };
}

/**
 * Os resumos de todos os pedidos de ``pasta`` (só os arquivos <id>.json). ``resumoDe(pedido)``: o resumo de um pedido lido
 * do jeito antigo; ``velho(resumo)``: sai na faxina (os arquivos de ``arquivos(id)`` são apagados).
 */
export async function resumosDaFila(env, pasta, { resumoDe, velho, arquivos }) {
  const out = [];
  let cursor;
  do {
    const r = await env.DADOS.list({ prefix: `${pasta}/`, cursor, include: ['customMetadata'] });
    for (const o of r.objects.filter((x) => /\/[a-z0-9]+\.json$/.test(x.key))) {
      let p = null;
      try { p = o.customMetadata && o.customMetadata[METADADO] ? JSON.parse(o.customMetadata[METADADO]) : null; } catch { p = null; }
      if (!p) {
        const lido = await env.DADOS.get(o.key);
        if (!lido) continue;
        p = resumoDe(JSON.parse(await lido.text()));
      }
      if (velho(p)) { await env.DADOS.delete(arquivos(p.id)); continue; }
      out.push(p);
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => String(b.pedido_em).localeCompare(String(a.pedido_em)));
}
