// Limite de pedidos por endereço de internet nas rotas públicas (pacote 100mil, melhoria 71, 07/12/2026). A chave dos links
// (ficha, contatos, termo da reserva) é forte, mas cada pedido custa leituras no R2 e pode mandar e-mail à equipe: quem
// passar de LIMITE_PUBLICO.max pedidos num minuto, do mesmo endereço, recebe 429 sem chegar ao R2.
// Fica na memória de cada instância do Worker (o Cloudflare pode ter várias): é um freio, não uma conta exata. A regra de
// limite do próprio Cloudflare (Segurança → WAF → Regras de limite de taxa) conta em todas as instâncias juntas; se o dono
// quiser, ela soma com esta (configurada só no painel do Cloudflare, fora do código). Sem o cabeçalho CF-Connecting-IP (testes, `node nuvem/local.mjs`) não limita:
// no Cloudflare ele sempre vem e quem chama não consegue tirá-lo.

export const LIMITE_PUBLICO = { max: 60, janela: 60000 };
const contas = new Map(); // "tipo|ip" → { n, desde }
export const esquecerLimites = () => contas.clear();

/**
 * Conta o pedido e diz se passou do limite (true = recusar). `limite`: { max, janela } (ms).
 * Ex.: 61º pedido do mesmo endereço no mesmo minuto → true.
 */
export function passouDoLimite(request, tipo, limite = LIMITE_PUBLICO) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return false;
  const chave = `${tipo}|${ip}`; const agora = Date.now();
  if (contas.size > 5000) contas.clear(); // trava de memória (muitos endereços diferentes): recomeça a contar
  const c = contas.get(chave);
  if (!c || agora - c.desde > limite.janela) { contas.set(chave, { n: 1, desde: agora }); return false; }
  c.n += 1;
  return c.n > limite.max;
}
