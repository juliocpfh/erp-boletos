// Dados na nuvem, lado do sistema: cópia local, fila de envio (funciona sem internet) e o que mudou em cada gravação.
// O sistema continua com o banco inteiro na memória (telas e regras iguais); a cada `alterar` compara antes e depois
// e manda só as diferenças ao cofre (nuvem/cofre.mjs). Estudo e decisões: documentacao/ESTUDO_DADOS_NUVEM.md, DECISOES.md 2026-11-06.

/** Igual a RAIZ_DO_SERVIDOR de nuvem/cofre.mjs (tests/sincronia.test.mjs confere): campos que o aparelho não envia. */
export const RAIZ_DO_SERVIDOR = ['formato', 'revisao', 'atualizado_em', 'atualizado_por', 'seq', 'revisao_so_sessao', 'historico', '_nuvem'];
/**
 * Contadores que só andam com internet (número da NF; número da DPS da NFS-e, por empresa, ambiente e série): gravação que os
 * muda vai na hora e espera a resposta (igual a CONTADORES de nuvem/cofre.mjs; outro aparelho usou o número → refaz com o seguinte).
 */
export const CONTADORES = ['proxima_fatura', 'nfse_numeros'];
/** Sessões lembradas por usuário (vários navegadores/computadores); igual a MAX_SESSOES de nuvem/cofre.mjs, que junta as listas dos aparelhos. */
export const MAX_SESSOES = 10;
const FAIXA = 1000; // códigos reservados por tabela para este aparelho
const RESERVA_MINIMA = 200; // abaixo disso, pede uma faixa nova quando tiver internet
/** Maior faixa que a nuvem entrega de uma vez (MAX_FAIXA de nuvem/cofre.mjs; tests/sincronia.test.mjs confere). */
export const MAX_FAIXA = 20000;

/** Mudança esperando há menos que isso não ganha o "desde" na faixa do topo (é só a sincronia normal, de segundos). */
export const ESPERA_PARA_AVISAR = 10 * 60 * 1000;
const FMT_ESPERA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const partesBrasilia = (t) => Object.fromEntries(FMT_ESPERA.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
/**
 * Desde quando a mudança mais velha da fila espera, para a faixa do topo (melhoria 61), em horário de Brasília: "desde hoje 14h05",
 * "desde ontem 18h00", "desde 03/12 18h00". '' se espera há menos de ESPERA_PARA_AVISAR (ou sem data).
 */
export function esperaDesde(em, agora = Date.now()) {
  const t = Date.parse(em || '');
  if (!Number.isFinite(t) || agora - t < ESPERA_PARA_AVISAR) return '';
  const p = partesBrasilia(t); const h = partesBrasilia(agora);
  const dia = (x) => `${x.year}-${x.month}-${x.day}`;
  const ontem = partesBrasilia(Date.parse(`${dia(h)}T12:00:00-03:00`) - 86400000);
  const hora = `${p.hour}h${p.minute}`;
  if (dia(p) === dia(h)) return `desde hoje ${hora}`;
  if (dia(p) === dia(ontem)) return `desde ontem ${hora}`;
  return `desde ${p.day}/${p.month}${p.year !== h.year ? `/${p.year}` : ''} ${hora}`;
}

/** Erro que o usuário entende (aparece na tela, não vai ao console), como C.ErroUsuario. */
export class ErroNuvem extends Error {
  constructor(mensagem, status = 0, extra = {}) { super(mensagem); this.esperado = true; this.status = status; this.extra = extra; }
}

/** JSON com as chaves em ordem (igual a canon de cofre.mjs). */
export function canon(v) {
  if (v === undefined) return 'null';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`;
  return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`;
}
/**
 * Iguais? Primeiro o JSON.stringify (nativo, rápido; `depois` é um clone de `antes`, então as chaves vêm na mesma ordem);
 * só se der diferente é que a comparação com as chaves em ordem (`canon`) decide. Uma gravação compara o banco inteiro.
 */
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b) || canon(a) === canon(b);
const ehTabela = (v) => Array.isArray(v) && v.every((r) => r && typeof r === 'object' && Number.isSafeInteger(r.id));
/** Quantas recusas guardadas são olhadas para achar a causa de uma recusa "não existe" (item 44). */
const RECUSAS_PARA_CAUSA = 20;
/** Intervalo (ms) em que várias gravações seguidas (duplo clique, arrumações do Painel) vão numa sincronia só. */
export const AGRUPAR_ENVIO = 300;
/**
 * Lote grande vai à nuvem em partes de até PARTE_MAXIMA mudanças e PARTE_BYTES (o cofre aceita até 2000 mudanças e 8 MB por
 * pedido, MAX_OPS de nuvem/cofre.mjs): um extrato de 1.100 lançamentos dá 2.200 mudanças numa gravação só.
 */
export const PARTE_MAXIMA = 1000;
export const PARTE_BYTES = 4 * 1024 * 1024;
const NOMES_PROIBIDOS = ['__proto__', 'constructor', 'prototype'];
const seqDe = (d) => Number(d?._nuvem?.seq || 0);

/**
 * Cópia do banco para uma gravação mexer: tudo copiado, menos as entradas do histórico, que são as mesmas (a lista é nova).
 * O histórico só cresce e uma gravação só mexe na entrada que ela mesma criou (desfazer marca `desfaz` na última, regras.js);
 * copiar as milhares de entradas a cada clique era 2/3 do custo da cópia. A ordem dos campos fica a mesma.
 */
export function copiar(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.historico)) return structuredClone(d);
  const { historico, ...resto } = d;
  const copia = structuredClone(resto);
  const c = {};
  for (const k of Object.keys(d)) c[k] = k === 'historico' ? historico.slice() : copia[k];
  return c;
}

const SOB_DEMANDA = Symbol('copia-sob-demanda');
const valorFixo = (c, k, v) => Object.defineProperty(c, k, { value: v, writable: true, configurable: true, enumerable: true });

/**
 * Cópia para uma gravação que copia cada tabela só quando a gravação a usa (desempenho, item 11 do mutirão 3000): editar um
 * imóvel não copia mais as 17 mil NFs e os 8 mil boletos (no banco grande, ~120 ms por gravação). Cada campo de cima é uma
 * "porta": ao ler ou trocar, vira a cópia (ou o valor novo). O histórico é copiado como em `copiar` (a lista, não as entradas).
 * Depois da gravação, `fecharCopia` deixa os campos que ela não usou apontando para os de `d` (os mesmos objetos: ninguém
 * os mexe no lugar, a próxima gravação copia de novo o que usar) e `diferencas` nem olha para eles (`va === vb`).
 */
export function copiarSobDemanda(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return structuredClone(d);
  const c = {}; const fechados = new Set();
  for (const k of Object.keys(d)) {
    const v = d[k];
    if (k === 'historico' && Array.isArray(v)) { c[k] = v.slice(); continue; }
    if (v === null || typeof v !== 'object') { c[k] = v; continue; }
    fechados.add(k);
    Object.defineProperty(c, k, {
      configurable: true, enumerable: true,
      get() { fechados.delete(k); const x = structuredClone(v); valorFixo(c, k, x); return x; },
      set(x) { fechados.delete(k); valorFixo(c, k, x); },
    });
  }
  Object.defineProperty(c, SOB_DEMANDA, { value: { d, fechados }, configurable: true });
  return c;
}

/** Fim da gravação sobre `copiarSobDemanda`: o que ela não usou passa a ser o mesmo objeto de antes. Devolve a cópia. */
export function fecharCopia(c) {
  const info = c && c[SOB_DEMANDA];
  if (!info) return c;
  for (const k of info.fechados) if (Object.getOwnPropertyDescriptor(c, k)?.get) valorFixo(c, k, info.d[k]);
  delete c[SOB_DEMANDA];
  return c;
}

/**
 * O que mudou de `antes` para `depois`, no formato do lote do cofre.
 * Tabelas: inserir / alterar (campo a campo, com antes e depois) / excluir (com o registro como estava).
 * Fora das tabelas: raiz. Histórico: só as entradas novas (o histórico só cresce).
 * Dois registros com o mesmo código numa tabela mudada: lança (o 2º viraria "alterar" do 1º e o apagaria na nuvem).
 */
export function diferencas(antes, depois) {
  const ops = [];
  const chaves = new Set([...Object.keys(antes || {}), ...Object.keys(depois || {})]);
  for (const k of chaves) {
    if (k === 'historico') {
      const a = antes?.historico || []; const b = depois?.historico || [];
      for (const h of b.slice(a.length)) ops.push({ op: 'historico', entrada: h });
      continue;
    }
    if (RAIZ_DO_SERVIDOR.includes(k)) continue;
    const va = antes?.[k]; const vb = depois?.[k];
    // tabela (ou campo) que não mudou: uma comparação só (JSON nativo), sem olhar registro a registro
    if (va === vb || JSON.stringify(va) === JSON.stringify(vb)) continue;
    if (ehTabela(va ?? []) && ehTabela(vb ?? []) && (Array.isArray(va) || Array.isArray(vb))) {
      // tabela mexida: direto ao registro a registro. (Antes, a tabela inteira ainda passava pelo `canon` das duas cópias, que só
      // serve para dizer "igual a não ser pela ordem das chaves": com 2.300 boletos eram ~70 ms a mais em cada gravação.)
      const daTabela = [];
      let repetido = null;
      const porId = new Map((va || []).map((r) => [r.id, r]));
      const novos = new Set();
      for (const r of vb || []) {
        if (novos.has(r.id)) { repetido ??= r.id; continue; }
        novos.add(r.id);
        const velho = porId.get(r.id);
        if (!velho) { daTabela.push({ op: 'inserir', tabela: k, id: r.id, dados: r }); continue; }
        if (igual(velho, r)) continue;
        const campos = {};
        for (const c of new Set([...Object.keys(velho), ...Object.keys(r)])) {
          if (igual(velho[c], r[c])) continue;
          campos[c] = c in r && r[c] !== undefined ? { antes: velho[c], depois: r[c] } : { antes: velho[c] }; // sem "depois" = campo apagado
        }
        daTabela.push({ op: 'alterar', tabela: k, id: r.id, campos });
      }
      for (const r of va || []) if (!novos.has(r.id)) daTabela.push({ op: 'excluir', tabela: k, id: r.id, base: r });
      // só a ordem das chaves mudou (nenhuma mudança de verdade): nada a mandar, como antes
      if (repetido !== null && (daTabela.length || canon(va) !== canon(vb))) throw new ErroNuvem(`Dois registros com o mesmo código (${repetido}) em ${k}: nada foi gravado. Recarregue a página e faça de novo.`);
      ops.push(...daTabela);
      continue;
    }
    if (canon(va) === canon(vb)) continue; // fora das tabelas: igual a não ser pela ordem das chaves
    ops.push({ op: 'raiz', campo: k, antes: va, depois: vb });
  }
  return ops;
}

/** Aplica um lote num banco em memória (a mesma coisa que o cofre faz, sem conferir conflitos). */
export function aplicarOps(d, ops) {
  for (const o of ops) {
    if (o.op === 'historico') (d.historico ||= []).push(o.entrada);
    else if (o.op === 'raiz') { if (o.depois === undefined) delete d[o.campo]; else d[o.campo] = structuredClone(o.depois); }
    else if (o.op === 'inserir') { const t = (d[o.tabela] ||= []); if (!t.some((r) => r.id === o.id)) t.push(structuredClone(o.dados)); }
    else if (o.op === 'excluir') d[o.tabela] = (d[o.tabela] || []).filter((r) => r.id !== o.id);
    else if (o.op === 'alterar') {
      const r = (d[o.tabela] || []).find((x) => x.id === o.id);
      if (!r) continue;
      for (const [c, v] of Object.entries(o.campos)) { if ('depois' in v) r[c] = structuredClone(v.depois); else delete r[c]; }
    }
  }
  return d;
}

/**
 * Campo da raiz que na verdade é uma tabela (lista de registros com código), um campo do servidor ou um nome proibido:
 * mudança "raiz" com esse nome não vale (trocaria a tabela inteira, passando por cima das regras de quem pode mudar cada uma).
 * `tabelas`: nomes das tabelas que o sistema conhece (mesmo as ainda vazias ou que esta cópia ainda não tem).
 */
const raizProibida = (d, campo, valor, tabelas) => typeof campo !== 'string' || RAIZ_DO_SERVIDOR.includes(campo) || NOMES_PROIBIDOS.includes(campo)
  || !!tabelas?.has?.(campo) || (Array.isArray(d[campo]) && ehTabela(d[campo])) || (Array.isArray(valor) && valor.length > 0 && ehTabela(valor));

/** Aplica no banco local uma mudança que veio da fila da nuvem (GET dados/mudancas). */
export function aplicarMudanca(d, m, tabelas = null) {
  if (m.tipo === 'registro') {
    const t = (d[m.tabela] ||= []);
    const i = t.findIndex((r) => r.id === m.id);
    if (i >= 0) t[i] = m.dados; else t.push(m.dados);
  } else if (m.tipo === 'campos') {
    // só os campos que mudaram (item 33): o registro é trocado por um novo com eles (o de antes não é mexido no lugar)
    const t = d[m.tabela] || [];
    const i = t.findIndex((r) => r.id === m.id);
    if (i < 0) return d; // (quem chama confere antes: sem o registro, baixa tudo de novo)
    const novo = { ...t[i], ...(m.dados?.campos || {}) };
    for (const k of m.dados?.apagados || []) delete novo[k];
    t[i] = novo;
  } else if (m.tipo === 'exclusao') d[m.tabela] = (d[m.tabela] || []).filter((r) => r.id !== m.id);
  else if (m.tipo === 'raiz') {
    const campo = m.dados?.campo;
    if (raizProibida(d, campo, m.dados?.valor, tabelas)) return d; // o cofre recusa; um cofre antigo aceitava: aqui não vale
    if (!('valor' in m.dados)) delete d[campo]; else d[campo] = m.dados.valor;
  } else if (m.tipo === 'historico') (d.historico ||= []).push(m.dados);
  return d;
}

/**
 * Alguma alteração (`campos`) da página é de um registro que a cópia `d` não tem? Conta o que a própria página cria ou exclui
 * antes dela, na ordem: registro criado e logo alterado (cadastrar e já anexar ou corrigir) vem na mesma página e não é falta
 * (antes, isso baixava o banco inteiro na conferência de 30 s).
 */
export function faltaRegistro(d, mudancas) {
  return registrosQueFaltam(d, mudancas).length > 0;
}

/**
 * Os registros ("tabela:código") que a página altera (`campos`) e a cópia `d` não tem, na mesma conta de `faltaRegistro`.
 * Com a lista, o aparelho pede só eles à nuvem (rota `registros`, melhoria 63) em vez de baixar o banco inteiro.
 */
export function registrosQueFaltam(d, mudancas) {
  const naPagina = new Map(); // "tabela:id" → existe depois das mudanças já vistas desta página
  const faltam = new Set();
  for (const m of mudancas) {
    const k = `${m.tabela}:${m.id}`;
    if (m.tipo === 'registro') naPagina.set(k, true);
    else if (m.tipo === 'exclusao') naPagina.set(k, false);
    else if (m.tipo === 'campos') {
      const existe = naPagina.has(k) ? naPagina.get(k) : (d[m.tabela] || []).some((x) => x.id === m.id);
      if (!existe) faltam.add(k);
    }
  }
  return [...faltam];
}

/** Máximo de registros pedidos de uma vez (MAX_REGISTROS_AVULSOS de nuvem/cofre.mjs); mais que isso, baixa tudo. */
export const MAX_REGISTROS_AVULSOS = 200;

const ehContador = (o) => o.op === 'raiz' && CONTADORES.includes(o.campo);

/**
 * Partes de um lote para mandar à nuvem (lote pequeno: ele mesmo). Por que qualquer corte serve: no cofre cada mudança vale
 * por si (um registro inserido, um campo alterado, um registro excluído, uma entrada do histórico, um campo da raiz) e
 * `diferencas` dá uma só por registro, então uma parte nunca depende de outra para ser aceita; a ordem das mudanças é a mesma
 * do lote (o histórico continua na ordem), e as partes vão uma depois da outra. O corte depende só do lote, então reenviar dá
 * as mesmas partes com os mesmos códigos (`<lote>-p1`, `-p2`…) e a nuvem reconhece as que já recebeu. O número da NF
 * (contador) vai sempre na 1ª parte: se ele for recusado (outro aparelho usou o número), nada do resto foi aplicado.
 * Histórico (item 30 do mutirão 3000): cada linha vai na mesma parte do registro de que ela fala (se a parte for recusada,
 * a linha não entra sem o registro, nem o registro sem a linha); a linha que não é de um registro (ex.: "Importados 1100
 * lançamentos") vai na última, e cada parte sem nenhuma linha leva uma curta ("… (parte 1 de 3: 1000 mudanças)", sem
 * detalhes, que o Desfazer não usa): se a última for recusada, o que entrou continua explicado no Histórico.
 */
export function dividirLote(l, { maximo = PARTE_MAXIMA, bytes = PARTE_BYTES } = {}) {
  const pesos = l.ops.map((o) => JSON.stringify(o).length);
  if (l.ops.length <= maximo && pesos.reduce((s, p) => s + p, 0) <= bytes) return [l];
  // grupos: cada mudança de registro com as linhas do histórico dele; as linhas soltas, num grupo no fim
  const grupos = []; const doRegistro = new Map(); const soltas = [];
  for (const [i, o] of l.ops.entries()) {
    if (o.op === 'historico') continue;
    const g = { ops: [i], contador: ehContador(o), ordem: i };
    grupos.push(g);
    if (o.op !== 'raiz') doRegistro.set(`${o.tabela}:${o.id}`, g);
  }
  for (const [i, o] of l.ops.entries()) {
    if (o.op !== 'historico') continue;
    const g = doRegistro.get(`${o.entrada?.tabela}:${o.entrada?.registro_id}`);
    if (g) g.ops.push(i); else soltas.push(i);
  }
  grupos.sort((a, b) => Number(b.contador) - Number(a.contador) || a.ordem - b.ordem);
  for (const i of soltas) grupos.push({ ops: [i] }); // cada linha solta cabe em qualquer parte (no fim, na ordem)
  const partes = []; let atual = []; let peso = 0;
  for (const g of grupos) {
    const pg = g.ops.reduce((s, i) => s + pesos[i], 0);
    if (atual.length && (atual.length + g.ops.length > maximo || peso + pg > bytes)) { partes.push(atual); atual = []; peso = 0; }
    atual.push(...g.ops); peso += pg;
  }
  if (atual.length) partes.push(atual);
  const n = partes.length;
  const ultima = l.ops.filter((o) => o.op === 'historico').at(-1)?.entrada;
  return partes.map((idx, k) => {
    const ops = idx.map((i) => l.ops[i]);
    // parte sem nenhuma linha do histórico (ex.: importação gravada sem linha por registro): uma linha curta
    if (ultima && n > 1 && !ops.some((o) => o.op === 'historico')) {
      ops.push({ op: 'historico', entrada: { quando: ultima.quando, usuario: ultima.usuario, acao: 'Gravação em partes', descricao: `${ultima.descricao || ultima.acao || 'Gravação'} (parte ${k + 1} de ${n}: ${ops.length} mudança(s))` } });
    }
    return { id: `${l.id}-p${k + 1}`, ops, em: l.em, ...(l.base !== undefined ? { base: l.base } : {}) };
  });
}


/** Faixas de códigos de duas cópias (memória e aparelho): por tabela vale a mais nova (fim maior) e, na mesma, a mais adiantada. */
export function juntarFaixas(a = {}, b = {}) {
  const r = { ...a };
  for (const [t, f] of Object.entries(b || {})) {
    if (!f || !Number.isSafeInteger(f.proximo) || !Number.isSafeInteger(f.fim)) continue;
    const x = r[t];
    if (!x || f.fim > x.fim) r[t] = { ...f };
    else if (f.fim === x.fim && f.proximo > x.proximo) r[t] = { ...x, proximo: f.proximo };
  }
  return r;
}

/** Os códigos dos lotes de uma fila, para ver se ela mudou (cada lote tem código único e não muda depois de criado). */
const idsDaFila = (fila) => fila.map((l) => l.id).join(' ');

/**
 * Falha passageira (sem internet ou tempo esgotado, login do Access vencido, pedido demorado (408), muitos pedidos (429),
 * nuvem fora do ar): o lote ou o anexo fica na fila e vai depois. A mesma regra vale para os anexos (pasta-nuvem.js).
 */
export const passageiro = (e) => !e.status || e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500;
/** Tempo máximo de cada pedido à nuvem (ms): pedido pendurado travaria a fila e a numeração da NF. Anexo (PUT) tem mais. */
export const TEMPO_LIMITE = 30000;
export const TEMPO_LIMITE_ANEXO = 120000;
/** O banco inteiro (baixar tudo, carga inicial/voltar a um backup) é grande: 4 vezes o limite comum (120 s)… */
const FATOR_BANCO_INTEIRO = 4;
/** …e, na carga, mais 1 s a cada 25 KB enviados (internet de ~200 kbit/s), até 10 minutos. */
const BYTES_POR_SEGUNDO_LENTO = 25000;
export const TEMPO_LIMITE_MAXIMO = 600000;
/** Limite (ms) de um pedido a /api/dados/: `GET tudo` e `POST importar` têm mais tempo que os outros (`limite`). */
export function limiteDoPedido(metodo, rota, bytes = 0, limite = TEMPO_LIMITE) {
  const r = String(rota).split('?')[0];
  if (metodo === 'GET' && r === 'tudo') return limite * FATOR_BANCO_INTEIRO;
  if (metodo === 'POST' && r === 'importar') {
    return Math.max(limite, Math.min(TEMPO_LIMITE_MAXIMO, limite * FATOR_BANCO_INTEIRO + Math.ceil(bytes / BYTES_POR_SEGUNDO_LENTO) * 1000));
  }
  return limite;
}
/** Falha em que a nuvem pode ter gravado sem a resposta chegar: sem internet no meio, tempo esgotado, 408 ou erro 5xx. */
const respostaPerdida = (e) => !e.status || e.status === 408 || e.status >= 500;
/** Quantas vezes a gravação que numera a NF é reenviada (o mesmo lote) quando a resposta se perde, e a espera entre elas (ms). */
export const REENVIOS_CONTADOR = 2;
export const ESPERA_REENVIO = 1500;
/** Sinal que cancela o pedido depois de `ms` (navegador sem suporte: sem limite). */
export const limiteDeTempo = (ms) => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
/** Erro de rede ou tempo esgotado → ErroNuvem com status 0 (passageiro). */
export const erroDeRede = (e) => new ErroNuvem(e?.name === 'TimeoutError' ? 'A nuvem demorou demais para responder. Tente de novo.' : 'Sem internet.', 0);

/** Registros e campos que os lotes deste aparelho mexem (para separar o que volta da nuvem do que é de outro). */
function chavesDosLotes(lotes) {
  const chaves = new Set(); let historico = 0;
  // como vão à nuvem (lote grande em partes ganha uma linha do histórico por parte)
  for (const l of lotes.flatMap((x) => dividirLote(x))) for (const o of l.ops) {
    if (o.op === 'historico') historico += 1;
    else if (o.op === 'raiz') chaves.add(`raiz:${o.campo}`);
    else chaves.add(`${o.tabela}:${o.id}`);
  }
  return { chaves, historico };
}

const aleatorio = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Sincronia de um aparelho com o cofre.
 * - `base`: o banco como está na nuvem até `base._nuvem.seq`; `pendentes`: lotes deste aparelho ainda não confirmados.
 * - O que a tela vê (`atual()`) = base + pendentes, com `seq` apontando para a faixa de códigos deste aparelho.
 * - Abas do mesmo navegador dividem a cópia local (fila, faixas, base): `trava` deixa uma de cada vez mexer nela, por pouco
 *   tempo (ler e gravar no aparelho). Os pedidos à nuvem ficam fora da trava: internet ruim não segura as gravações.
 * @param {object} o
 * @param {(metodo: string, rota: string, corpo?: any) => Promise<any>} o.api  chama /api/dados/<rota>; erro HTTP = ErroNuvem com `status`; sem internet = ErroNuvem com status 0
 * @param {{ler: (k: string) => Promise<any>, gravar: (k: string, v: any) => Promise<void>, apagar?: (k: string) => Promise<void>}} o.guardar  cópia local (IndexedDB)
 * @param {string[]} [o.tabelas]  tabelas que o sistema conhece (bancoVazio de regras.js): ganham faixa de códigos mesmo vazias
 */
export class Sincronia {
  /** `trava(fn)`: uma aba de cada vez mexe na fila (navigator.locks no navegador); sem ela, roda direto. */
  constructor({ api, guardar, aoMudar = () => {}, trava = (fn) => fn(), normalizar = (d) => d, agrupar = AGRUPAR_ENVIO, tabelas = [] }) {
    this.api = api; this.guardar = guardar; this.aoMudar = aoMudar; this.trava = trava; this.normalizar = normalizar;
    this.agrupar = agrupar; this.tabelas = new Set(tabelas);
    this.base = null; this.pendentes = []; this.faixas = {}; this.recusas = []; this.conflitos = [];
    this.aparelho = null; this.n = 0; this.online = true; this.acessoVencido = false; this.enviando = null; this.vista = null; this.externo = false;
    this.envioMarcado = null; this.semFaixas = false; this.ultimoLote = null;
    // fila no aparelho (item 41): as mudanças de cada lote ficam em 'lote:<código>', gravadas uma vez; 'fila' só tem a lista
    this.opsDe = new Map(); this.noAparelho = new Set(); this.legado = false;
    this.geracao = 0; // anda toda vez que a vista deixa de valer (base, fila ou faixas mudaram)
    this.normalizarMexeuNoHistorico = false;
    this.puxando = Promise.resolve(); // um puxar de cada vez (dois aplicariam as mesmas mudanças duas vezes)
    this.aba = aleatorio().slice(0, 6);
    this.esperaReenvio = ESPERA_REENVIO;
  }

  async iniciar() {
    this.aparelho = (await this.guardar.ler('aparelho')) || `ap${aleatorio()}`;
    await this.guardar.gravar('aparelho', this.aparelho);
    this.n = Number(await this.guardar.ler('n')) || 0;
    const guardada = await this.guardar.ler('base');
    // a base já baixada nesta página com a cópia trancada (tela de login depois de Sair) vale: é gravada agora que abriu,
    // em vez de baixar o banco inteiro de novo
    const baixada = this.base;
    if (guardada && !(baixada && seqDe(baixada) > seqDe(guardada))) this.base = guardada;
    this.pendentes = (await this.lerPendentes()).lotes;
    this.faixas = juntarFaixas({}, (await this.guardar.ler('faixas')) || {});
    this.recusas = (await this.guardar.ler('recusas')) || [];
    this.conflitos = this.base?._nuvem?.conflitos || [];
    this.invalidar();
    if (this.base && this.base !== guardada) await this.gravarBase({ forcar: true });
    if (!this.base) {
      try { await this.baixarTudo(); } catch (e) {
        if (e.status === 404) return null; // nuvem vazia: primeiro acesso (carga inicial)
        throw e.status === 0 ? new ErroNuvem('Sem internet: este aparelho ainda não tem cópia dos dados. Conecte para abrir pela primeira vez.') : e;
      }
    }
    this.sincronizar().catch(() => {});
    return this.atual();
  }

  /** A vista deixou de valer: a próxima `atual()` monta de novo. */
  invalidar() { this.vista = null; this.geracao += 1; }

  /** O banco que a tela usa (base + o que ainda não foi enviado), já com `normalizar` (campos e tabelas novos). */
  atual() {
    if (!this.base) return null;
    if (!this.vista) {
      const d = this.montar();
      const entradas = d.historico?.length;
      this.vista = this.normalizar(d);
      this.normalizarMexeuNoHistorico = this.vista?.historico?.length !== entradas; // migração que registra no histórico
    }
    return this.vista;
  }

  /** Base + fila deste aparelho, como está na nuvem (sem `normalizar`). */
  montar() {
    const d = copiar(this.base);
    for (const l of this.pendentes) aplicarOps(d, l.ops);
    d.seq = this.seqDaVista();
    return d;
  }

  /** `seq` da tela: o da nuvem, com o próximo código de cada faixa deste aparelho. */
  seqDaVista() {
    const seq = { ...(this.base?.seq || {}) };
    // faixa acabada: o próximo código fica depois dela (nunca volta para dentro dela nem para a de outro aparelho); a gravação
    // que usar esse código pede uma faixa nova antes (faltaDeFaixa)
    for (const [t, f] of Object.entries(this.faixas)) seq[t] = f.proximo <= f.fim ? f.proximo - 1 : Math.max(Number(seq[t]) || 0, f.fim);
    return seq;
  }

  /**
   * Tabelas em que a gravação criou registros com código além da faixa deste aparelho (ex.: importar 1.100 lançamentos com
   * 1.000 códigos reservados): { tabela: quantos registros novos a gravação tem nela }. null = tudo dentro das faixas.
   * Sem esta conferência, os códigos a mais seriam os da faixa de outro aparelho e a nuvem recusaria a parte com eles.
   */
  faltaDeFaixa(ops) {
    const novos = {}; const fora = new Set();
    for (const o of ops) {
      if (o.op !== 'inserir') continue;
      novos[o.tabela] = (novos[o.tabela] || 0) + 1;
      const f = this.faixas[o.tabela];
      if (f && o.id > f.fim) fora.add(o.tabela);
    }
    return fora.size ? Object.fromEntries([...fora].map((t) => [t, novos[t]])) : null;
  }

  /**
   * Pede à nuvem, antes de gravar, uma faixa do tamanho da gravação grande (`falta` de faltaDeFaixa). Sem internet não dá:
   * a gravação é recusada com o aviso (nada foi gravado), em vez de usar os códigos de outro aparelho.
   */
  async reservarFaixas(falta) {
    const novas = {};
    for (const [t, n] of Object.entries(falta)) {
      const quantidade = Math.max(FAIXA, n + RESERVA_MINIMA);
      if (quantidade > MAX_FAIXA) throw new ErroNuvem(`Esta gravação cria ${n} registros de uma vez, mais do que a nuvem reserva (${MAX_FAIXA - RESERVA_MINIMA}). Divida em partes menores. Nada foi gravado.`);
      let r;
      try { r = await this.api('POST', 'faixa', { tabela: t, quantidade }); } catch (e) {
        if (passageiro(e)) throw new ErroNuvem(`Esta gravação cria ${n} registros novos e os códigos reservados para este aparelho não bastam. Conecte à internet e faça de novo (o sistema reserva mais códigos sozinho). Nada foi gravado.`, 0);
        throw e;
      }
      novas[t] = { proximo: r.inicio, fim: r.fim };
    }
    await this.trava(async () => {
      await this.releFila();
      this.faixas = juntarFaixas(this.faixas, novas);
      await this.guardar.gravar('faixas', this.faixas);
    });
    this.invalidar();
  }

  /**
   * Depois de pôr o lote na fila, o `depois` da gravação já é o que `montar` + `normalizar` dariam: vira a vista, sem copiar e
   * remontar o banco inteiro de novo. Não vale se algo mudou no meio (chegou mudança da nuvem, outra aba mexeu na fila) ou se
   * `normalizar` registra no histórico (a ordem das entradas sairia outra): aí monta de novo.
   */
  trocarVista(depois, geracao) {
    if (geracao !== this.geracao || this.normalizarMexeuNoHistorico) { this.invalidar(); return; }
    for (const k of RAIZ_DO_SERVIDOR) { // campos do servidor ficam como na nuvem (montar copia da base)
      if (k === 'historico' || k === 'seq') continue;
      if (k in this.base) depois[k] = structuredClone(this.base[k]); else delete depois[k];
    }
    depois.seq = this.seqDaVista();
    this.vista = this.normalizar(depois);
  }

  /**
   * Tabelas: as que o sistema conhece, as da nuvem e as da tela (normalizar cria as novas). `comTela` = false: sem montar a
   * tela só para isso (no puxar ela costuma estar pronta).
   */
  tabelasConhecidas({ comTela = true } = {}) {
    const t = new Set(this.tabelas);
    const pareceTabela = (v) => Array.isArray(v) && (!v.length || (v[0] && typeof v[0] === 'object' && Number.isSafeInteger(v[0].id)));
    for (const d of [this.base, comTela ? this.atual() : this.vista]) {
      for (const [k, v] of Object.entries(d || {})) if (!RAIZ_DO_SERVIDOR.includes(k) && pareceTabela(v)) t.add(k);
    }
    return t;
  }

  /**
   * As correções que `normalizar` fez (campo novo, tabela nova, migração) vão à nuvem como uma gravação deste aparelho,
   * senão só existiriam na tela. Chamar depois de entrar, por quem pode gravar (usuário de consulta teria a mudança recusada).
   * Dois aparelhos mandando a mesma correção não dão conflito (a nuvem ignora o que "já está assim"). Devolve quantas mudanças foram.
   */
  async enviarAjustes() {
    if (!this.base) return 0;
    // fila vazia: o "como está na nuvem" é a própria base (diferencas só lê), sem copiar o banco inteiro (desempenho, item 13)
    const naNuvem = this.pendentes.length ? this.montar() : { ...this.base, seq: this.seqDaVista() };
    const ops = diferencas(naNuvem, this.atual()).filter((o) => !ehContador(o));
    if (!ops.length) return 0;
    await this.enfileirar(ops);
    this.enviarDepois();
    return ops.length;
  }

  pendentesQtd() { return this.pendentes.reduce((s, l) => s + l.ops.length, 0); }

  /** Baixa o banco inteiro (um puxar de cada vez). */
  baixarTudo() {
    const r = this.puxando.then(() => this.baixarTudoAgora());
    this.puxando = r.catch(() => {});
    return r;
  }

  async baixarTudoAgora() {
    const d = await this.api('GET', 'tudo');
    this.base = d;
    this.conflitos = d._nuvem?.conflitos || [];
    this.invalidar();
    await this.gravarBase({ forcar: true }); // o banco inteiro agora é o mais novo que há
  }

  /**
   * Grava a base no aparelho. Sem `forcar`, não troca uma mais nova que outra aba já gravou (`base-seq`): os pedidos à nuvem
   * ficam fora da trava, então uma aba pode terminar de puxar depois de outra que puxou mais.
   */
  async gravarBase({ forcar = false } = {}) {
    const base = this.base; const seq = seqDe(base);
    await this.trava(async () => {
      if (!forcar && (Number(await this.guardar.ler('base-seq')) || 0) > seq) return;
      await this.guardar.gravar('base', base);
      await this.guardar.gravar('base-seq', seq);
    });
  }

  /** Grava uma mudança feita na tela: `fn(copia)` como em alterar (app.js). Sem internet, entra na fila. */
  async alterar(fn) {
    if (!this.base) throw new ErroNuvem('Os dados ainda não foram carregados.');
    for (let tentativa = 0; ; tentativa += 1) {
      const { resultado, comContador, falta } = await this.alterarUmaVez(fn);
      if (falta) {
        // gravação maior que a faixa: pede uma faixa do tamanho dela e refaz (`fn` roda de novo sobre a cópia, como na NF)
        if (tentativa) throw new ErroNuvem('Não deu para reservar códigos para esta gravação. Tente de novo. Nada foi gravado.');
        await this.reservarFaixas(falta);
        continue;
      }
      if (comContador) return this.alterarComContador(fn);
      this.enviarDepois();
      return resultado;
    }
  }

  async alterarUmaVez(fn) {
    let comContador = false; let falta = null;
    // a trava vale do "ler a fila" ao "gravar a fila": outra aba no meio daria o mesmo código a registros novos
    const resultado = await this.trava(async () => {
      await this.releFila();
      const geracao = this.geracao;
      const antes = this.atual();
      const depois = copiarSobDemanda(antes); // só as tabelas que a gravação usa (item 11)
      let r;
      try { r = fn(depois); } finally { fecharCopia(depois); }
      const ops = diferencas(antes, depois);
      if (ops.some(ehContador)) { comContador = true; return undefined; }
      falta = this.faltaDeFaixa(ops);
      if (falta) return undefined;
      const faixas = canon(this.faixas);
      this.avancarFaixas(depois.seq || {});
      if (!ops.length) {
        if (canon(this.faixas) !== faixas) { await this.guardar.gravar('faixas', this.faixas); if (this.vista) this.vista.seq = this.seqDaVista(); }
        return r;
      }
      const lote = this.novoLote(ops);
      this.pendentes.push(lote);
      await this.gravarFila();
      this.ultimoLote = lote.id;
      this.trocarVista(depois, geracao);
      return r;
    });
    return { resultado, comContador, falta };
  }

  /**
   * Gravação que dá número de NF: só com internet. Envia a fila, pega o que mudou, refaz `fn` sobre o mais novo e espera a
   * resposta; se outro aparelho usou o número no meio do caminho (409), refaz com o seguinte (até 3 vezes).
   * Resposta perdida (tempo esgotado, queda no meio, 408, 5xx): a nuvem pode ter gravado. Reenvia o MESMO lote (mesmo código: o
   * cofre responde "repetido" sem aplicar de novo) até REENVIOS_CONTADOR vezes; se ainda assim não souber, busca o que mudou e
   * confere se um registro novo deste lote está lá (código da faixa deste aparelho: só este lote o cria). Está: a NF saiu, segue
   * normal. Não dá para saber: erro pedindo para conferir antes de repetir (repetir sem conferir poderia emitir duas NFs).
   * Gravada mas sem conseguir buscar a base nova: o lote fica na fila (a tela mostra a NF; reenviar é "repetido") e sai no próximo puxar.
   */
  async alterarComContador(fn) {
    tentativas: for (let tentativa = 1; ; tentativa += 1) {
      try { await this.sincronizar({ exigirInternet: true }); } catch (e) {
        throw passageiro(e) ? new ErroNuvem('A NF só é numerada com internet. Conecte e tente de novo.') : e;
      }
      const { resultado, lote, falta } = await this.trava(async () => {
        await this.releFila();
        if (this.pendentes.length) throw new ErroNuvem('Ainda há mudanças esperando para ir à nuvem. Tente de novo em instantes.');
        const antes = this.atual();
        const depois = copiarSobDemanda(antes);
        let r;
        try { r = fn(depois); } finally { fecharCopia(depois); }
        const ops = diferencas(antes, depois);
        const falta = this.faltaDeFaixa(ops);
        if (falta) return { falta };
        this.avancarFaixas(depois.seq || {});
        const l = this.novoLote(ops);
        await this.guardar.gravar('n', this.n);
        await this.guardar.gravar('faixas', this.faixas); // os códigos usados aqui não voltam para outra gravação
        return { resultado: r, lote: l };
      });
      if (falta) {
        if (tentativa >= 3) throw new ErroNuvem('Não deu para reservar códigos para esta gravação. Tente de novo. Nada foi gravado.');
        await this.reservarFaixas(falta);
        continue tentativas;
      }
      const [primeira, ...resto] = dividirLote(lote); // o número da NF vai na 1ª parte
      const meus = chavesDosLotes([lote]);
      let gravou = false; let puxou = false; let duvida = null;
      for (let envio = 0; !gravou && envio <= REENVIOS_CONTADOR; envio += 1) {
        if (envio) await new Promise((ok) => { setTimeout(ok, this.esperaReenvio); });
        try {
          await this.api('POST', 'lote', primeira);
          gravou = true;
        } catch (e) {
          // outro aparelho usou o número (o lote não foi aplicado, nem neste envio nem no anterior): refaz com o seguinte
          if (e.status === 409 && e.extra?.contador && tentativa < 3) continue tentativas;
          if (!respostaPerdida(e)) throw e; // recusa de verdade (sem permissão, login vencido…): nada foi gravado
          duvida = e;
        }
      }
      if (!gravou) {
        // nem reenviando veio resposta: o que está na nuvem decide
        try { await this.puxar(meus); puxou = true; } catch { /* sem internet: não dá para saber */ }
        gravou = puxou && primeira.ops.some((o) => o.op === 'inserir' && (this.base[o.tabela] || []).some((r) => r.id === o.id));
        if (!gravou) {
          this.aoMudar(false);
          throw new ErroNuvem(`A internet falhou no meio da gravação e a nuvem não confirmou se a NF foi numerada (${duvida?.message || 'sem resposta'}) Antes de repetir, confira na lista de NFs se ela já saiu: se saiu, não emita de novo.`, 0, { incerto: true });
        }
      }
      if (!puxou) {
        try { await this.puxar(meus); puxou = true; } catch (e) { if (!passageiro(e)) throw e; }
      }
      // base nova já tem a 1ª parte: só o resto (gravação muito grande) vai pela fila, como uma gravação comum. Sem a base nova
      // (a internet caiu depois da resposta), o lote inteiro fica na fila para a tela mostrar a NF: a nuvem o reconhece como repetido
      const paraFila = puxou ? resto : [lote];
      if (paraFila.length) {
        await this.trava(async () => {
          await this.releFila();
          this.pendentes.push(...paraFila);
          await this.gravarFila();
        });
        this.invalidar();
        this.enviarDepois();
      }
      this.aoMudar(false);
      return resultado;
    }
  }

  novoLote(ops) {
    this.n += 1;
    // a aba entra no código do lote: duas abas do mesmo aparelho nunca geram o mesmo (a nuvem trataria o 2º como repetido)
    // `base`: até onde este aparelho tinha visto a nuvem; lote feito antes de uma volta a backup é recusado (item 9 do mutirão 3000)
    return { id: `${this.aparelho}-${this.aba}-${String(this.n).padStart(6, '0')}`, ops, em: new Date().toISOString(), base: seqDe(this.base) };
  }

  /**
   * Outra aba deste aparelho pode ter mexido na fila ou nas faixas: relê (sempre dentro da trava). A vista só é refeita se a
   * fila mudou (a conferência de 30 em 30 s quase nunca acha novidade); faixa nova só acerta o `seq`. Lote que sumiu da fila
   * foi confirmado por outra aba, que gravou antes uma base com ele: se essa base é mais nova que a desta aba, vale ela.
   */
  async releFila() {
    const { lotes: p, existe } = await this.lerPendentes();
    const f = await this.guardar.ler('faixas');
    this.n = Math.max(this.n, Number(await this.guardar.ler('n')) || 0);
    let mudou = false;
    if (existe && idsDaFila(p) !== idsDaFila(this.pendentes)) {
      const sumiu = this.pendentes.some((l) => !p.some((x) => x.id === l.id));
      this.pendentes = p; mudou = true;
      if (sumiu) await this.releBase();
    }
    if (f && typeof f === 'object') {
      const juntas = juntarFaixas(this.faixas, f);
      if (canon(juntas) !== canon(this.faixas)) {
        this.faixas = juntas;
        if (!mudou && this.vista) this.vista.seq = this.seqDaVista();
      }
    }
    if (mudou) this.invalidar();
  }

  /** Base gravada no aparelho por outra aba, se for mais nova que a desta. */
  async releBase() {
    if ((Number(await this.guardar.ler('base-seq')) || 0) <= seqDe(this.base)) return;
    const b = await this.guardar.ler('base');
    if (b && seqDe(b) > seqDe(this.base)) { this.base = b; this.conflitos = b._nuvem?.conflitos || []; }
  }

  /**
   * A fila guardada no aparelho (item 41 do mutirão 3000): 'fila' é só a lista (código, data, quantas mudanças) e as mudanças de
   * cada lote ficam em 'lote:<código>', gravadas uma vez; antes a fila inteira (com uma importação grande, ~100 KB) era cifrada e
   * regravada a cada clique. A fila do formato antigo ('pendentes': aparelho que acabou de atualizar, ou uma aba ainda na versão
   * anterior) entra junto e sai na próxima gravação. `existe`: há fila guardada (num formato ou no outro).
   */
  async lerPendentes() {
    const fila = await this.guardar.ler('fila');
    const antiga = await this.guardar.ler('pendentes');
    const lotes = []; const vistos = new Set();
    for (const { mudancas, ...m } of Array.isArray(fila) ? fila : []) {
      let ops = this.opsDe.get(m.id);
      if (!ops) {
        ops = await this.guardar.ler(`lote:${m.id}`);
        if (!Array.isArray(ops)) continue; // (não acontece: o lote é gravado junto com a lista)
        this.opsDe.set(m.id, ops);
      }
      this.noAparelho.add(m.id);
      lotes.push({ ...m, ops }); vistos.add(m.id);
    }
    if (Array.isArray(antiga)) {
      for (const l of antiga) if (l && !vistos.has(l.id)) { lotes.push(l); this.opsDe.set(l.id, l.ops); }
      this.legado = true;
    }
    return { lotes, existe: Array.isArray(fila) || Array.isArray(antiga) };
  }

  /** O que gravar no aparelho para a fila: a lista curta e as mudanças dos lotes que ainda não estão lá. */
  objetoDaFila() {
    const obj = {};
    for (const l of this.pendentes) if (!this.noAparelho.has(l.id)) { obj[`lote:${l.id}`] = l.ops; this.opsDe.set(l.id, l.ops); }
    obj.fila = this.pendentes.map(({ ops, ...m }) => ({ ...m, mudancas: ops.length }));
    return obj;
  }

  /** Depois de gravar a fila: marca os lotes guardados e apaga do aparelho os que saíram dela (e a fila do formato antigo). */
  async arrumarFilaGravada(gravados) {
    for (const k of Object.keys(gravados)) if (k.startsWith('lote:')) this.noAparelho.add(k.slice(5));
    const naFila = new Set(this.pendentes.map((l) => l.id));
    for (const id of [...this.noAparelho]) {
      if (naFila.has(id)) continue;
      this.noAparelho.delete(id); this.opsDe.delete(id);
      await this.guardar.apagar?.(`lote:${id}`);
    }
    if (this.legado) { this.legado = false; await this.guardar.apagar?.('pendentes'); }
  }

  /** Grava só a fila (lista e lotes novos), dentro da trava. `mais`: outras chaves na mesma gravação (contador, faixas). */
  async gravarListaFila(mais = {}) {
    const obj = { ...this.objetoDaFila(), ...mais };
    if (this.guardar.gravarVarios) await this.guardar.gravarVarios(obj);
    else for (const [k, v] of Object.entries(obj)) await this.guardar.gravar(k, v); // lotes antes da lista
    await this.arrumarFilaGravada(obj);
  }

  /** Grava a fila, o contador de lotes e as faixas (sempre dentro da trava). */
  async gravarFila() {
    // numa gravação só quando o aparelho deixa (IndexedDB): se a de faixas falhasse depois da fila, a próxima inclusão
    // repetiria um código da fila e o aparelho não conseguiria mais incluir naquela tabela (item 40)
    await this.gravarListaFila({ n: this.n, faixas: this.faixas });
  }

  async enfileirar(ops) {
    await this.trava(async () => {
      await this.releFila();
      this.pendentes.push(this.novoLote(ops));
      await this.gravarFila();
    });
    this.invalidar();
  }

  /** Depois de `inserir`, a posição de cada faixa anda junto com o `seq` local. */
  avancarFaixas(seq) {
    for (const [t, n] of Object.entries(seq)) {
      const f = this.faixas[t];
      if (f && Number(n) >= f.proximo) this.faixas[t] = { ...f, proximo: Number(n) + 1 };
    }
  }

  /**
   * Marca uma sincronia para daqui a pouco: gravações seguidas (duplo clique, arrumações do Painel ao abrir) vão numa passada
   * só, em vez de uma ida à nuvem por gravação. Cada gravação continua sendo um lote (um recusado não leva os outros).
   */
  enviarDepois() {
    if (this.envioMarcado) return;
    this.envioMarcado = setTimeout(() => { this.envioMarcado = null; this.sincronizar().catch(() => {}); }, this.agrupar);
    this.envioMarcado.unref?.(); // no Node (testes) não segura o processo; no navegador não existe
  }

  /**
   * Envia a fila (em ordem) e traz o que os outros mudaram. Sem internet: para e tenta de novo depois (nada se perde).
   * Lote (ou parte) recusado pela nuvem (sem permissão, código repetido…) sai da fila e vira aviso em `recusas`, com as mudanças.
   */
  async sincronizar({ exigirInternet = false } = {}) {
    if (this.envioMarcado) { clearTimeout(this.envioMarcado); this.envioMarcado = null; } // esta passada já leva a fila
    // uma passada de cada vez nesta aba; quem chega no meio espera e faz a sua (para pegar o que mudou depois que a outra começou)
    while (this.enviando) await this.enviando.catch(() => {});
    this.enviando = this.passada();
    try {
      await this.enviando;
    } catch (e) {
      if (passageiro(e) && !exigirInternet) return;
      throw e.status === 0 ? new ErroNuvem('Sem internet no momento.') : e;
    } finally {
      this.enviando = null;
      const externo = this.externo; this.externo = false;
      this.aoMudar(externo); // a faixa do topo se atualiza; `externo` = chegou mudança de outro aparelho
    }
  }

  async passada() {
    try {
      const lotes = await this.trava(async () => { await this.releFila(); return [...this.pendentes]; });
      const meus = chavesDosLotes(lotes); // o que volta no puxar e é deste aparelho não é "mudança de outro"
      // envia em ordem, fora da trava (reenviar é seguro: a nuvem reconhece o lote repetido); o lote só sai da fila depois que a
      // base nova (com ele) chegar no puxar: se a internet cair entre um e outro, ele vai de novo
      const enviados = new Set(); const recusadas = []; let falha = null;
      for (const l of lotes) {
        try {
          for (const parte of dividirLote(l)) {
            try { await this.api('POST', 'lote', parte); } catch (e) {
              if (passageiro(e)) throw e;
              recusadas.push({ lote: l, parte, erro: e.message }); // as outras partes (e os outros lotes) continuam
            }
          }
          enviados.add(l.id);
        } catch (e) { falha = e; break; }
      }
      // recusa: sai da fila na hora (lote inteiro recusado não volta na base) e fica guardada para ver em Conflitos
      if (recusadas.length) await this.guardarRecusas(recusadas, enviados);
      if (falha) throw falha;
      this.externo = (await this.puxar(meus)) || this.externo;
      if (enviados.size) await this.tirarDaFila(enviados);
      await this.garantirFaixas();
      this.online = true; this.acessoVencido = false;
    } catch (e) {
      if (passageiro(e)) this.online = false;
      // 401: o login da internet (Access) venceu; a internet funciona, mas nada sobe até entrar de novo (a faixa avisa)
      this.acessoVencido = e.status === 401;
      throw e;
    }
  }

  /** Tira lotes da fila (dentro da trava, relendo antes: outra aba pode ter posto lotes novos). */
  async tirarDaFila(ids) {
    await this.trava(async () => {
      await this.releFila();
      const antes = this.pendentes.length;
      this.pendentes = this.pendentes.filter((x) => !ids.has(x.id));
      if (this.pendentes.length === antes) return;
      await this.gravarListaFila();
      this.invalidar();
    });
  }

  /**
   * Guarda as partes recusadas (as mudanças em `recusa:<código>`, a lista em `recusas`), uma vez só mesmo se outra aba recusou a
   * mesma. Lote todo recusado sai da fila na hora (`enviados`, se não teve parte aceita, deixa de esperar o puxar).
   */
  async guardarRecusas(recusadas, enviados) {
    await this.trava(async () => {
      const lista = (await this.guardar.ler('recusas')) || this.recusas;
      const ja = new Set(lista.map((r) => r.id || r.lote));
      // registros criados por partes recusadas (agora ou nas últimas recusas guardadas): a mudança seguinte num deles é recusada
      // com "não existe" por causa daquela, e a tela mostra as duas juntas (item 44 do mutirão 3000)
      const criadosPor = new Map();
      const anotar = (id, ops) => { for (const o of ops || []) if (o.op === 'inserir') criadosPor.set(`${o.tabela}:${o.id}`, id); };
      for (const r of lista.slice(-RECUSAS_PARA_CAUSA)) anotar(r.id || r.lote, await this.guardar.ler(`recusa:${r.id || r.lote}`));
      for (const { lote, parte, erro } of recusadas) {
        const naoExiste = String(erro).match(/^Registro (\S+) (\d+) não existe/);
        const causa = naoExiste ? criadosPor.get(`${naoExiste[1]}:${naoExiste[2]}`) : undefined;
        anotar(parte.id, parte.ops);
        if (ja.has(parte.id)) continue;
        ja.add(parte.id);
        await this.guardar.gravar(`recusa:${parte.id}`, parte.ops);
        lista.push({ id: parte.id, lote: lote.id, em: lote.em, erro, mudancas: parte.ops.length, ...(causa && causa !== parte.id ? { causa } : {}) });
      }
      this.recusas = lista;
      await this.guardar.gravar('recusas', lista);
      await this.releFila();
      const inteiros = new Set(recusadas.filter(({ lote }) => recusadas.filter((x) => x.lote === lote).length === dividirLote(lote).length).map(({ lote }) => lote.id));
      for (const id of inteiros) enviados.delete(id);
      const antes = this.pendentes.length;
      this.pendentes = this.pendentes.filter((x) => !inteiros.has(x.id));
      if (this.pendentes.length !== antes) { await this.gravarListaFila(); this.invalidar(); }
    });
  }

  /**
   * Algo para fazer só depois que a nuvem confirmar um lote (ex.: apagar do R2 os anexos que ficaram sem uso: se o lote for
   * recusado ou virar conflito, o registro continua e o arquivo não pode ter sumido). `dados` vai guardado no aparelho.
   */
  async guardarAposConfirmar(lote, dados) {
    await this.trava(async () => {
      const lista = (await this.guardar.ler('apos-confirmar')) || [];
      lista.push({ lote, dados });
      await this.guardar.gravar('apos-confirmar', lista);
    });
  }

  /** O que foi guardado para depois da confirmação e já pode sair: { confirmados, recusados } (os dados de cada um). */
  async prontosAposConfirmar() {
    const vazio = { confirmados: [], recusados: [] };
    if (!((await this.guardar.ler('apos-confirmar')) || []).length) return vazio;
    return this.trava(async () => {
      await this.releFila();
      const lista = (await this.guardar.ler('apos-confirmar')) || [];
      const naFila = new Set(this.pendentes.map((l) => l.id));
      const recusados = new Set(((await this.guardar.ler('recusas')) || this.recusas).map((r) => r.lote));
      const ficam = []; const r = { confirmados: [], recusados: [] };
      for (const x of lista) {
        if (naFila.has(x.lote)) ficam.push(x);
        else (recusados.has(x.lote) ? r.recusados : r.confirmados).push(x.dados);
      }
      if (ficam.length !== lista.length) await this.guardar.gravar('apos-confirmar', ficam);
      return r;
    });
  }

  /**
   * Relê a lista de recusas guardada no aparelho (melhoria 62): a recusa recebida por outra aba do mesmo navegador aparece em
   * Conflitos e na faixa do topo sem recarregar. Devolve true se a lista mudou.
   */
  async releRecusas() {
    let lista = null;
    try { lista = await this.guardar.ler('recusas'); } catch { return false; }
    if (!Array.isArray(lista) || canon(lista) === canon(this.recusas)) return false;
    this.recusas = lista;
    return true;
  }

  /** As mudanças de uma recusa (null se não estão mais no aparelho, ou se foi recusada antes de esta versão guardá-las). */
  async lerRecusa(id) {
    if (!this.recusas.some((r) => (r.id || r.lote) === id)) return null;
    return (await this.guardar.ler(`recusa:${id}`)) || null;
  }

  async esquecerRecusa(id) {
    await this.trava(async () => {
      const lista = ((await this.guardar.ler('recusas')) || this.recusas).filter((r) => (r.id || r.lote) !== id);
      await this.guardar.apagar?.(`recusa:${id}`);
      this.recusas = lista;
      await this.guardar.gravar('recusas', lista);
    });
  }

  async esquecerRecusas() {
    await this.trava(async () => {
      const lista = (await this.guardar.ler('recusas')) || this.recusas;
      for (const r of lista) await this.guardar.apagar?.(`recusa:${r.id || r.lote}`);
      this.recusas = [];
      await this.guardar.gravar('recusas', []);
    });
  }

  /**
   * Traz da nuvem o que mudou desde a última vez (ou tudo de novo, se o aparelho ficou parado demais).
   * Devolve true se chegou algo de outro aparelho (fora das chaves `meus`, que são deste).
   * A cópia local (cifrada, o banco inteiro) só é regravada se chegou alguma coisa: a conferência de 30 em 30 s quase sempre volta vazia.
   */
  puxar(meus = { chaves: new Set(), historico: 0 }) {
    const r = this.puxando.then(() => this.puxarAgora(meus));
    this.puxando = r.catch(() => {});
    return r;
  }

  async puxarAgora(meus) {
    let externo = false; let historicoMeu = meus.historico; let mudou = false;
    const tabelas = this.tabelasConhecidas({ comTela: false });
    for (let volta = 0; volta < 1000; volta += 1) {
      const desde = seqDe(this.base);
      // formato 2: alteração vem só com os campos que mudaram (item 33); a nuvem manda o registro inteiro a quem não pede
      const r = await this.api('GET', `mudancas?desde=${desde}&formato=2`);
      // no meio do pedido, a base desta aba foi trocada pela mais nova que outra aba gravou (releBase): o que veio já está nela
      // (aplicar de novo repetiria o histórico); pede outra vez a partir dela
      if (seqDe(this.base) !== desde) continue;
      if (r.refazer) { await this.baixarTudoAgora(); externo = true; mudou = false; break; } // baixarTudo já gravou a cópia
      // alteração de um registro que esta cópia não tem (cópia antiga sem ele): pede à nuvem só esses (melhoria 63); nuvem de
      // antes desta versão, muitos registros ou erro: baixa tudo de novo, como antes
      const faltam = registrosQueFaltam(this.base, r.mudancas);
      let avulsos = null;
      if (faltam.length && faltam.length <= MAX_REGISTROS_AVULSOS) {
        try { avulsos = (await this.api('GET', `registros?ids=${encodeURIComponent(faltam.join(','))}`))?.registros; } catch { avulsos = null; }
        if (seqDe(this.base) !== desde) continue; // outra aba trocou a base no meio: pede de novo a partir da nova
      }
      if (faltam.length && !Array.isArray(avulsos)) { await this.baixarTudoAgora(); externo = true; mudou = false; break; }
      // a base muda aqui: a vista deixa de valer já (uma gravação no meio deste puxar não pode virar a vista)
      if (r.mudancas.length || Number(r.seq) !== desde) { mudou = true; this.invalidar(); }
      // o registro como está agora na nuvem; as alterações desta página e das seguintes chegam a ele (o que mudou depois vem na fila)
      for (const x of avulsos || []) {
        const t = (this.base[x.tabela] ||= []);
        if (x?.dados && !t.some((y) => y.id === x.id)) t.push(x.dados);
      }
      for (const m of r.mudancas) {
        aplicarMudanca(this.base, m, tabelas);
        if (m.tipo === 'historico') { if (historicoMeu > 0) historicoMeu -= 1; else externo = true; }
        else if (m.tipo === 'registro' || m.tipo === 'campos' || m.tipo === 'exclusao') { if (!meus.chaves.has(`${m.tabela}:${m.id}`)) externo = true; }
        else if (m.tipo === 'raiz') { if (!meus.chaves.has(`raiz:${m.dados?.campo}`)) externo = true; }
        else externo = true; // conflito, escolha, nova carga
      }
      for (const k of ['revisao', 'atualizado_em', 'atualizado_por']) if (r[k] !== undefined) this.base[k] = r[k];
      this.base._nuvem = { ...(this.base._nuvem || {}), seq: r.seq, conflitos: r.conflitos };
      this.conflitos = r.conflitos || [];
      if (!r.mais) break;
    }
    if (!mudou) return externo;
    await this.gravarBase();
    return externo;
  }

  /**
   * Reserva códigos para cada tabela (para criar registros sem internet sem repetir com outro aparelho), inclusive as que ainda
   * não têm nenhum registro (tabela nova: dois aparelhos sem internet criariam o código 1). Usuário de consulta não cria
   * registros: a nuvem recusa (403) e não se pede mais nesta sessão. As que faltam vão num pedido só (no primeiro acesso são
   * todas, ~60: antes, um pedido por tabela); nuvem de antes desta versão (400 no pedido de várias) → uma por vez, como antes.
   * Chamada de novo enquanto o pedido anda (a abertura e a sincronia juntas): espera o mesmo, sem reservar duas vezes.
   */
  garantirFaixas() {
    if (!this.pedindoFaixas) this.pedindoFaixas = this.pedirFaixas().finally(() => { this.pedindoFaixas = null; });
    return this.pedindoFaixas;
  }

  async pedirFaixas() {
    if (this.semFaixas) return;
    const novas = {};
    const faltam = [...this.tabelasConhecidas()].filter((t) => { const f = this.faixas[t]; return !f || f.fim - f.proximo + 1 < RESERVA_MINIMA; });
    if (!faltam.length) return;
    try {
      let juntas = null;
      try {
        const r = await this.api('POST', 'faixa', { tabelas: Object.fromEntries(faltam.map((t) => [t, FAIXA])) });
        juntas = Array.isArray(r && r.faixas) ? r.faixas : null;
      } catch (e) {
        if (e.status === 403) { this.semFaixas = true; return; }
        if (e.status !== 400) throw e;
      }
      if (juntas) {
        for (const x of juntas) novas[x.tabela] = { proximo: x.inicio, fim: x.fim };
        return;
      }
      for (const t of faltam) {
        let r;
        try { r = await this.api('POST', 'faixa', { tabela: t, quantidade: FAIXA }); } catch (e) {
          if (e.status === 403) { this.semFaixas = true; break; }
          throw e;
        }
        novas[t] = { proximo: r.inicio, fim: r.fim };
      }
    } finally {
      // o que já veio fica, mesmo se a internet cair no meio
      if (Object.keys(novas).length) {
        await this.trava(async () => {
          await this.releFila();
          this.faixas = juntarFaixas(this.faixas, novas);
          await this.guardar.gravar('faixas', this.faixas);
        });
        if (this.vista) this.vista.seq = this.seqDaVista();
      }
    }
  }

  async resolver(conflito, escolha) {
    await this.api('POST', 'resolver', { conflito, escolha });
    await this.puxar();
    this.aoMudar(false);
  }

  /** Primeira carga (nuvem vazia): o banco inteiro vai de uma vez. */
  async importar(d, { substituir = false, manterUsuarios = false } = {}) {
    await this.api('POST', 'importar', { dados: d, substituir, ...(manterUsuarios ? { manterUsuarios: true } : {}) });
    await this.trava(async () => { await this.lerPendentes(); this.pendentes = []; await this.gravarListaFila(); });
    await this.baixarTudo();
    await this.garantirFaixas();
    return this.atual();
  }
}

// ---------------------------------------------------------------------------
// No navegador: chamada à API (mesmo endereço do site) e cópia local no IndexedDB
// ---------------------------------------------------------------------------
export function apiDoSite(base = 'api/dados/', { limite = TEMPO_LIMITE, buscar = (...a) => fetch(...a) } = {}) {
  return async (metodo, rota, corpo) => {
    let r;
    try {
      const body = corpo === undefined ? undefined : JSON.stringify(corpo);
      r = await buscar(`${base}${rota}`, {
        method: metodo, cache: 'no-store', credentials: 'same-origin', signal: limiteDeTempo(limiteDoPedido(metodo, rota, body?.length || 0, limite)),
        headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Sistema': 'imoveis' },
        body,
      });
    } catch (e) {
      throw erroDeRede(e);
    }
    // o login do Access venceu: o Cloudflare devolve a página de login (outro endereço) em vez do JSON
    if (r.redirected || r.type === 'opaqueredirect' || !(r.headers.get('content-type') || '').includes('json')) {
      throw new ErroNuvem('Seu acesso pela internet venceu. Recarregue a página para entrar de novo (código no e-mail).', 401);
    }
    const dados = await r.json();
    if (!r.ok) throw new ErroNuvem(dados.erro || `Erro ${r.status} na nuvem.`, r.status, dados);
    return dados;
  };
}

// A resposta de /api/saude pedida por nuvemDisponivel na abertura: a abertura da nuvem (saudeDaNuvem) a usa uma vez, em vez
// de pedir de novo logo em seguida (eram duas idas iguais ao site, ~200 ms cada)
let saudeDaAbertura = null; // { base, quando, resposta }
const REAPROVEITAR_SAUDE = 60000; // ms

/** A nuvem está ligada neste endereço? (no GitHub Pages, sem o Worker, /api/ não existe). */
export async function nuvemDisponivel(base = 'api/') {
  const resposta = await buscarSaude(base);
  saudeDaAbertura = resposta ? { base, quando: Date.now(), resposta } : null;
  return resposta !== null;
}

/** { email } de quem passou pelo login da internet (Access), ou null sem internet / sem a nuvem. */
export async function saudeDaNuvem(base = 'api/') {
  const guardada = saudeDaAbertura;
  saudeDaAbertura = null;
  if (guardada && guardada.base === base && Date.now() - guardada.quando < REAPROVEITAR_SAUDE) return guardada.resposta;
  return buscarSaude(base);
}

async function buscarSaude(base) {
  try {
    const r = await fetch(`${base}saude`, { cache: 'no-store', credentials: 'same-origin', signal: limiteDeTempo(10000) });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null;
    return await r.json();
  } catch { return null; }
}

/** Trava entre abas do mesmo aparelho (Web Locks); navegador sem suporte: roda direto. */
export const travaDoNavegador = (fn) => (globalThis.navigator?.locks ? navigator.locks.request('imoveis-nuvem-fila', fn) : fn());

/** Cópia local no IndexedDB. A conexão fica aberta (abrir e fechar a cada leitura custava a cada gravação e a cada 30 s). */
export function guardarNoNavegador(nome = 'imoveis-nuvem', { indexedDB: idb = globalThis.indexedDB } = {}) {
  let aberto = null; // Promise com a conexão; some se o navegador a fechar (outra aba atualizando, memória) e abre de novo
  const abrir = () => {
    if (aberto) return aberto;
    aberto = new Promise((ok, erro) => {
      const req = idb.open(nome, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('dados');
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); aberto = null; };
        db.onclose = () => { aberto = null; };
        ok(db);
      };
      req.onerror = () => { aberto = null; erro(req.error); };
    });
    return aberto;
  };
  const transacao = (db, modo, fn) => new Promise((ok, erro) => {
    const tx = db.transaction('dados', modo);
    const req = fn(tx.objectStore('dados'));
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = () => erro(tx.error);
    tx.onabort = () => erro(tx.error);
  });
  const op = async (modo, fn) => {
    try {
      return await transacao(await abrir(), modo, fn);
    } catch (e) {
      // conexão que o navegador fechou por trás (InvalidStateError): abre outra e tenta uma vez
      if (e?.name !== 'InvalidStateError') throw e;
      aberto = null;
      return transacao(await abrir(), modo, fn);
    }
  };
  return {
    ler: (k) => op('readonly', (s) => s.get(k)),
    gravar: (k, v) => op('readwrite', (s) => s.put(v, k)),
    /** Várias chaves numa transação só: grava todas ou nenhuma. */
    gravarVarios: (obj) => op('readwrite', (s) => { let r; for (const [k, v] of Object.entries(obj)) r = s.put(v, k); return r; }),
    apagar: (k) => op('readwrite', (s) => s.delete(k)),
  };
}
