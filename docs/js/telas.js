// Telas do sistema: a tabela de rotas TELAS (endereço #/... → função que desenha a tela) e as telas de abertura e do painel.
// Cada assunto fica em docs/js/telas/ (mapa em documentacao/ARQUITETURA.md; ache funções com `node tools/mapa.mjs <trecho>`):
//   comum (componentes, pastas e anexos) · campos (preenchimento automático dos formulários) · imovel · contrato · cadastros (CADASTROS)
//   avisos (conferência antes de salvar) · fechamento · cobrancas · faturas · consultas · reajustes · financeiro · documentos · admin
//   envios (FORMULARIOS: envio de cada formulário) · acoes (ACOES: botões data-acao)
import { aviso, E, loginDaTroca, mostrar, podeUsuario } from './app.js';
import * as S from './armazenamento.js';
import * as AS from './assinatura.js';
import { emailDeAcesso, PAPEIS, SENHA_MINIMA } from './auth.js';
import * as C from './calculos.js';
import { compBr, dataBr, reais } from './calculos.js';
import * as F from './formularios.js';
import { esc } from './formularios.js';
import * as R from './regras.js';
import { enderecoMudado, telaLgpd, telaSistemaBanco, telaSistemaEmail, telaSistemaFechamento, telaSistemaModelos, ligarEtapasConfig } from './telas/sistema.js';
import { avisoBackupSeguro, telaBackupSeguro, telaDados, telaEmpresas, telaHistorico, telaRestaurarBackup } from './telas/admin.js';
import { lerAvisosAoAbrir, telaBanco } from './telas/banco.js';
import { telaFormulario } from './telas/cadastros.js';
import { crescer, ligarCamposAutomaticos, ligarIndiceBancoCentral } from './telas/campos.js';
import { ligarPagamento, telaCobranca, telaCobrancas } from './telas/cobrancas.js';
import { ACEITA_DOCUMENTOS, acertarNomesUmaVez, apagarDocumentosVencidosDasFichas, alertaAdiado, alertaArquivosFaltando, alertaDesligado, botao, botaoDesligarAlerta, conferirArquivosUmaVez, buscar, caixaHistorico, classeAlerta, classeEstilo, competenciaPadrao, d, etiqueta, gruposDeAlertas, limparSemImovel, link, naoEncontrado, organizarPastasUmaVez, nomeAlerta, placaDoAlerta, listaArquivos, opera, ordenar, PASTA_SEM_IMOVEL, pastasComArquivos, quitarPelaReservaNoVencimento, tabelaHistorico, trazerHerancasPendentes, ultimos } from './telas/comum.js';
import { telaAceiteContatos, telaComunicacoes } from './telas/comunicacoes.js';
import { ligarMensagem } from './telas/mensagens.js';
import { preencherAvisoAgendados, telaEnviosAgendados } from './telas/agendados.js';
import { ligarRascunhoForm } from './rascunhos.js';
import { telaHoje } from './telas/hoje.js';
import { telaComprovanteRecebido } from './telas/compartilhado.js';
import { calendarioDoPainel, SITUACOES_SOLICITACAO, telaBusca, telaInquilinos, telaIptu, telaSolicitacoes } from './telas/consultas.js';
import { telaContrato, valorBonificado } from './telas/contrato.js';
import { telaNotificacao, telaNotificacoes, telaNovaNotificacao } from './telas/notificacoes.js';
import { guardarCartasAntigas, telaAditivo, telaGerarContrato, telaGerarDocumento, telaImprimir, telaModelo, telaModelos, telaModeloVistoria, telaVistoria } from './telas/documentos.js';
import { telaFaturas } from './telas/faturas.js';
import { alertaFichas, ligarFichaOnline, telaFicha } from './telas/fichas.js';
import { alertaInformeIr, telaModeloEmail, telaModelosEmail } from './telas/emails.js';
import { cadastrosIncompletos, telaFechamento, telaPendencias } from './telas/fechamento.js';
import { ligarGarantiasCorrigidas, telaContas, telaFinanceiro, telaGarantias, telaImpostos, telaInadimplencia, telaLiquido, telaResultados, telaAirbnbMes, ligarLinhasAirbnb } from './telas/financeiro.js';
import { conferirSoltosUmaVez, ligarPastaImpressao, telaArquivoImpresso, telaPastaFisica, telaPastaImpressao } from './telas/arquivo-impresso.js';
import { telaImovel } from './telas/imovel.js';
import { telaReajustes } from './telas/reajustes.js';
import { telaRessarcimentos } from './telas/ressarcimentos.js';
import { telaDinheiroInquilinos, telaSimularSaida } from './telas/dinheiro-saida.js';
import { alertasDaTela, carregarParte, parteAdiada } from './telas/comum.js';
import { etapasAtrasadasDaTela, etapasDaTela, pendentesDaTela } from './telas/comum.js';
import * as G from './regua-email.js';
import { avisoPrimeiraLogo, ligarEditorIcone } from './telas/icone.js';
import { alertasAbertos, MOSTRAR_ALERTAS } from './telas/comum.js';
import * as AJ from './ajuda.js';

// --------------------------------------------------------------------------
// Telas de abertura
// --------------------------------------------------------------------------
const admin = () => podeUsuario('admin');

/** Painel: quantos e-mails da régua esperam a autorização (só para quem opera; o botão leva à lista). */
function alertaRegua() {
  if (!podeUsuario('operador')) return '';
  const fila = G.filaRegua(d());
  if (!fila.length) return '';
  return `<div class="alerta info"><b>Régua de cobrança:</b> ${C.plural(fila.length, 'e-mail', 'e-mails')} ${admin() ? 'aguardando a sua autorização' : 'aguardando a autorização do administrador'} (nada é enviado sozinho).
    ${link('#/regua', admin() ? 'Ver e autorizar' : 'Ver a lista', 'botao pequeno')}</div>`;
}

/** Conta os marcados no texto do botão "Enviar os selecionados (N)". */
function ligarRegua(raiz) {
  const caixa = raiz.querySelector('.regua');
  const btn = raiz.querySelector('[data-acao=enviarReguaSelecionados]');
  if (!caixa || !btn) return;
  const contar = () => { btn.textContent = `Enviar os selecionados (${caixa.querySelectorAll('input[data-regua]:checked').length})`; };
  // "Marcar todos" é tratado no documento (app.js), depois deste: conta no passo seguinte
  caixa.addEventListener('change', () => setTimeout(contar, 0));
}

const LINK_RESTAURAR = '<p class="suave" style="margin-top:10px">Administrador: <a href="#/restaurar-backup">restaurar um backup seguro</a></p>';

/** Primeiros passos do Painel (ajuda.js): só em sistema começando, para quem lança, até o "Já sei usar". */
const primeirosPassos = () => AJ.caixaPrimeirosPassos(d(), { quem: E.usuario?.login || '', pode: opera(), admin: podeUsuario('admin'), backupLigado: !!(E.seguro && E.seguro.chave) });

/**
 * Aviso da fila da assinatura digital no alto do Painel (pedido do dono de 2026-11-21): documentos esperando com o PC do
 * certificado desligado, ou com erro. A fila vem da nuvem: o aviso entra depois do desenho, sem segurar a tela.
 */
function preencherAvisoAssinaturas() {
  // a fila (ligada) e o aviso de renovação do certificado (para o administrador, mesmo com a assinatura desligada)
  if (!E.nuvem || !(R.regra('assinatura_digital') || podeUsuario('admin'))) return;
  AS.fila({ fresca: true }).then((f) => {
    const el = document.getElementById('aviso-assinaturas');
    const s = AS.situacaoDoCertificado(f.pc);
    const l = [...(R.regra('assinatura_digital') ? AS.avisoDaFila(f) : []), ...(s.aviso && podeUsuario('admin') ? [s.aviso] : [])];
    if (el && l.length) el.innerHTML = l.map((t) => `<div class="alerta aviso">✍ ${esc(t)}</div>`).join('');
  }).catch(() => { /* sem internet: o aviso volta na próxima abertura */ });
}

/** Endereço de antes das páginas de Sistema: troca pelo novo sem deixar o antigo no "Voltar" do navegador. */
function levarAoEnderecoNovo(tela, q) {
  const novo = enderecoMudado(tela, q);
  if (!novo) return '';
  globalThis.location?.replace?.(novo);
  return '<p class="suave">Abrindo…</p>';
}

export const TELAS = {
  _previaAlerta: (el, cor, enfase) => { el.className = classeEstilo('aviso', { cor, enfase }); },
  _listaArquivos: listaArquivos,
  _naoEncontrado: naoEncontrado,
  restaurarBackup: () => telaRestaurarBackup(),
  'backup-seguro': () => telaBackupSeguro(),
  // telas raras: carregadas só quando abertas (PARTES_ADIADAS em telas/comum.js; ADIADOS do sw.js)
  'backups-nuvem': async () => (await parteAdiada('nuvem')).telaBackupsNuvem(),
  acessos: async (rota) => (await parteAdiada('nuvem')).telaAcessos(rota.q),
  pessoa: async () => (await parteAdiada('pessoa')).telaPessoa(),
  'pessoas-antigas': async () => (await parteAdiada('pessoa')).telaPessoasAntigas(),

  _ligarDesconto(raiz) {
    ligarRascunhoForm(raiz); // primeiro: o recuperado já está nos campos quando o resto da tela se liga (campos que aparecem etc.)
    AJ.ligarAjuda(raiz);
    ligarCamposAutomaticos(raiz);
    ligarEditorIcone(raiz);
    ligarGarantiasCorrigidas(raiz);
    ligarFichaOnline(raiz);
    ligarRegua(raiz);
    ligarMensagem(raiz);
    ligarIndiceBancoCentral(raiz);
    ligarLinhasAirbnb(raiz); // Airbnb do mês: preencher o valor abre a próxima linha
    ligarEtapasConfig(raiz); // Sistema → Etapas do fechamento: setas da ordem
    ligarPagamento(raiz); // confirmação do pagamento: valor das datas digitadas e "Pago em dia" (pacote 100mil, melhorias 1 e 3)
    // NFS-e mandada ao governo: a resposta passa para a NF ao abrir a tela de NFs (sem segurar o desenho)
    if (raiz.querySelector('[data-nfse-pendente]')) parteAdiada('nfse').then((m) => m.conferirRespostas({ silencioso: true })).then((n) => n && mostrar()).catch(() => {});
    // NFS-e: aviso do programa do PC desligado ou sem o certificado da empresa (a fila vem da nuvem, depois do desenho)
    if (raiz.querySelector('[data-nfse-pc]')) parteAdiada('nfse').then((m) => m.preencherSituacaoDoPc(raiz)).catch(() => {});
    if (raiz.querySelector('[data-busca-regras]')) parteAdiada('regras').then((m) => m.ligarBuscaRegras(raiz)).catch(() => {}); // só na tela das regras (já carregada)
    ligarPastaImpressao(raiz).catch((e) => aviso(`Pasta física: ${e.message}`, 'erro'));
    // campos que aparecem conforme outro campo (garantia, tipo de inquilino, prazo, IPTU à vista)
    const regras = [...raiz.querySelectorAll('[data-mostrar-se]')];
    const valorDe = (form, nome) => {
      const el = form && form.querySelector(`[name="${nome}"]`);
      if (!el) return null;
      return el.type === 'checkbox' ? (el.checked ? '1' : '') : el.value;
    };
    const aplicar = () => regras.forEach((el) => {
      const [campoNome, ...valores] = el.dataset.mostrarSe.split('|');
      const v = valorDe(el.closest('form'), campoNome);
      if (v !== null) el.hidden = !(valores.includes(v) || (valores.includes('*') && v.trim() !== ''));
    });
    const nomes = new Set(regras.map((el) => el.dataset.mostrarSe.split('|')[0]));
    for (const n of nomes) raiz.querySelectorAll(`[name="${n}"]`).forEach((el) => el.addEventListener('change', aplicar));
    aplicar();
    // partes recolhidas (fiador a mais, solidário, carência): o botão expande e recolhe
    for (const b of raiz.querySelectorAll('[data-expandir]')) {
      b.addEventListener('click', () => {
        const abrir = b.dataset.aberto !== '1';
        b.closest('form').querySelectorAll(`[data-grupo="${b.dataset.expandir}"]`).forEach((el) => el.classList.toggle('recolhido', !abrir));
        b.dataset.aberto = abrir ? '1' : '';
        b.textContent = abrir ? 'Recolher' : b.dataset.texto;
        if (abrir) b.closest('form').querySelectorAll(`[data-grupo="${b.dataset.expandir}"] textarea.cresce`).forEach(crescer);
      });
    }
    // rótulos que mudam com outro campo (CPF ou CNPJ, RG ou inscrição estadual, conforme o tipo de inquilino)
    for (const lb of raiz.querySelectorAll('label[data-rotulo-se]')) {
      const [campoNome, valor, alt, normal] = lb.dataset.rotuloSe.split('|');
      const sel = lb.closest('form').querySelector(`[name="${campoNome}"]`);
      if (!sel) continue;
      const trocar = () => { lb.firstChild.textContent = (sel.value === valor ? alt : normal) + (lb.textContent.endsWith(' *') ? ' *' : ''); };
      sel.addEventListener('change', trocar);
    }
    // caixa de texto de uma linha que cresce com o texto digitado
    for (const t of raiz.querySelectorAll('textarea.cresce')) { t.addEventListener('input', () => crescer(t)); crescer(t); }
    const bonif = raiz.querySelector('input[name=bonificacao]');
    if (bonif) {
      const mostrarBonif = () => raiz.querySelectorAll('[data-vinculo="desconto"]').forEach((el) => { el.closest('div').hidden = !bonif.checked; });
      bonif.addEventListener('change', mostrarBonif);
      mostrarBonif();
    }
    // aluguel, aluguel bonificado e bonificação (%): preenchidos dois, o terceiro é calculado (pedido do dono, 2026-11-10).
    // Calcula-se o que foi mexido há mais tempo; sem mexer em nada, o calculado é o bonificado. Ex.: aluguel R$ 2.000,00 e
    // 10% → bonificado R$ 1.800,00; bonificado R$ 1.800,00 e 10% → aluguel R$ 2.000,00; aluguel e bonificado → 10%.
    const pctEl = raiz.querySelector('[data-vinculo="desconto"][data-tipo="pct"]');
    const valEl = raiz.querySelector('[data-vinculo="desconto"][data-tipo="dinheiro"]');
    if (!pctEl || !valEl) return;
    const form = pctEl.closest('form');
    // aluguel cheio: o do contrato ou, em outro formulário (renovação), o campo marcado com data-vinculo-base
    const aluguel = raiz.querySelector('[name=aluguel_inicial]') || raiz.querySelector('[data-vinculo-base]');
    const num = (t) => { try { return t.trim() === '' ? NaN : C.numero(t); } catch { return NaN; } };
    const cent = (t) => { try { return t.trim() === '' ? NaN : C.centavos(t); } catch { return NaN; } };
    // aluguel sobre o qual vale o %: o atual, quando já houve correção (fixo: o aluguel nunca é o calculado); senão, o cheio digitado
    const fixo = () => !!form.dataset.base || !aluguel || aluguel.readOnly;
    const base = () => (form.dataset.base ? Number(form.dataset.base) : aluguel ? cent(aluguel.value) : NaN);
    const avisar = (texto) => {
      valEl.classList.toggle('doc-invalido', !!texto);
      const caixa = valEl.closest('div').querySelector('.erro-bonif') || valEl.closest('div').appendChild(Object.assign(document.createElement('div'), { className: 'erro-campo erro-bonif' }));
      caixa.textContent = texto;
    };
    // nada aqui pode "travar" o formulário: qualquer valor estranho só deixa de calcular e avisa
    const calcularBonificado = () => {
      const b = base(); const p = num(pctEl.value);
      avisar(Number.isFinite(p) && (p < 0 || p > 100) ? 'O % precisa ficar entre 0 e 100' : '');
      if (Number.isFinite(b) && b > 0 && Number.isFinite(p) && p >= 0 && p <= 100) valEl.value = F.dinheiroTexto(b - C.descontoPorPercentual(b, p));
    };
    const calcularPct = () => {
      const b = base(); const v = cent(valEl.value);
      if (!Number.isFinite(b) || !(b > 0) || !Number.isFinite(v)) { avisar(''); return; }
      if (v < 0 || v > b) { avisar(`O aluguel com bonificação precisa ficar entre R$ 0,00 e ${reais(b)} (aluguel cheio)`); return; }
      pctEl.value = F.pctTexto(Math.round(C.percentualPorBonificado(b, v) * 10000) / 10000);
      avisar('');
    };
    const calcularAluguel = () => {
      const v = cent(valEl.value); const p = num(pctEl.value);
      avisar(Number.isFinite(p) && (p < 0 || p >= 100) ? 'O % precisa ficar entre 0 e 100 (menos de 100 para calcular o aluguel)' : '');
      if (Number.isFinite(v) && v > 0 && Number.isFinite(p) && p >= 0 && p < 100) aluguel.value = F.dinheiroTexto(C.cheioPorBonificado(v, p));
    };
    const CALCULO = { valor: calcularBonificado, pct: calcularPct, aluguel: calcularAluguel };
    const EL = { valor: valEl, pct: pctEl, aluguel };
    let ordem = ['aluguel', 'pct', 'valor']; // do mexido por último ao mais antigo
    // digitados pela pessoa (os que vieram preenchidos contam, menos o bonificado, que é calculado)
    const digitados = new Set(['aluguel', 'pct'].filter((k) => EL[k] && EL[k].value.trim() !== ''));
    const mexeu = (campo) => {
      ordem = [campo, ...ordem.filter((x) => x !== campo)];
      if (EL[campo].value.trim() === '') digitados.delete(campo); else digitados.add(campo);
      const outros = ordem.filter((x) => x !== campo);
      const livres = outros.filter((x) => !digitados.has(x));
      // calcula o que a pessoa não digitou; com os três digitados, o aluguel fica e muda o mais antigo entre o % e o bonificado
      const alvo = fixo() ? { pct: 'valor', valor: 'pct', aluguel: 'valor' }[campo]
        : livres.length === 1 ? livres[0] : livres.length === 2 ? { pct: 'valor', valor: 'pct', aluguel: 'valor' }[campo]
          : outros.filter((x) => x !== 'aluguel').pop();
      try { CALCULO[alvo](); } catch { /* digitando */ }
      digitados.delete(alvo);
    };
    pctEl.addEventListener('input', () => mexeu('pct'));
    valEl.addEventListener('input', () => mexeu('valor'));
    if (aluguel && !form.dataset.base) aluguel.addEventListener('input', () => mexeu('aluguel'));
    if (form.dataset.base) {
      const nota = valEl.closest('div').querySelector('.ajuda');
      if (nota) nota.textContent = `O % vale sobre o aluguel atual de ${reais(Number(form.dataset.base))} (já corrigido). Digite o valor que o inquilino paga em dia: o % é calculado.`;
    }
    if (pctEl.value !== '' && valEl.value === '') { try { calcularBonificado(); } catch { /* nada */ } }
  },

  arquivoSumiu: (copias) => `<main><div id="mensagens"></div><div class="cartao login" style="max-width:600px"><h1>Administração de Imóveis</h1>
    <div class="alerta perigo"><b>O arquivo ${esc(S.ARQUIVO_BANCO)} não está na pasta "${esc(E.pasta.name)}"</b>, mas há cópia(s) com outro nome: <b>${copias.map(esc).join('</b>, <b>')}</b>.
      Isso costuma acontecer quando o OneDrive encontra duas versões ao mesmo tempo. Nada foi perdido.</div>
    <p>Abra a pasta no computador, renomeie a cópia mais recente para <b>${esc(S.ARQUIVO_BANCO)}</b> e clique em Tentar de novo. Se houver mais de uma cópia, guarde as outras em outra pasta.</p>
    <p class="acoes">${botao('reabrir', 'Tentar de novo')} ${botao('escolherPasta', 'Escolher outra pasta', {}, 'secundario')}</p>${LINK_RESTAURAR}</div></main>`,

  semSuporte: () => `<main><div class="cartao login"><h1>Administração de Imóveis</h1>
    <div class="alerta aviso">Este navegador não consegue salvar numa pasta do computador. Abra este endereço no <b>Google Chrome</b> ou no <b>Microsoft Edge</b> (no computador, não no celular).</div></div></main>`,

  async inicio() {
    const lembrada = await S.pastaLembrada();
    return `<main><div id="mensagens"></div><div class="cartao login" style="max-width:560px">
      <h1>Administração de Imóveis</h1>
      <p>Esta é a versão do sistema que guarda os dados numa pasta deste computador (para usar sem internet). No dia a dia, use o endereço do sistema na internet: os dados ficam na nuvem.</p>
      ${lembrada ? `<p><button data-acao="reabrir">Abrir a pasta "${esc(lembrada.name)}"</button></p><p class="suave">ou</p>` : ''}
      <p><button class="${lembrada ? 'secundario' : ''}" data-acao="escolherPasta">Escolher a pasta dos dados</button></p>
      <p class="suave">Primeira vez? Crie uma pasta, por exemplo <b>Documentos\\Imoveis</b>, e escolha ela.</p>
      ${LINK_RESTAURAR}
    </div></main>`;
  },

  primeiroAcesso: () => `<main><div id="mensagens"></div><div class="cartao login">
    <h1>Primeiro acesso</h1>
    <p class="suave">${E.nuvem ? '<b>Dados na nuvem</b>. A nuvem ainda não tem dados:' : `Pasta: <b>${esc(E.pasta.name)}</b>. Esta pasta ainda não tem dados:`} crie o usuário administrador. O nome, o login e a senha são você que escolhe agora (senha com pelo menos ${SENHA_MINIMA} caracteres: uma frase curta serve). Depois o administrador libera os demais em Usuários.${E.nuvem && E.emailNuvem ? ` Na nuvem, o seu usuário fica ligado ao e-mail com que você entrou pela internet (<b>${esc(E.emailNuvem)}</b>): é por ele que a nuvem sabe que é você.` : ""}</p>
    ${E.nuvem ? `<div class="alerta info"><b>Já usa o sistema?</b> Leve os dados e os anexos da pasta de sempre (OneDrive) para a nuvem. A pasta não é alterada; no fim, tudo é conferido.
      Depois cada um entra com o login e a senha de sempre.
      <p class="acoes" style="margin-top:8px">${botao('levarParaNuvem', 'Levar os dados da pasta para a nuvem', {}, '')}</p><div id="progresso-nuvem"></div></div>
      <p class="suave">Ou, para começar do zero:</p>` : ''}
    ${E.nuvem ? '' : `<div class="alerta info"><b>Já usa o sistema?</b> Usuários e senhas ficam guardados na pasta dos dados, não no programa.
      Se você já tem dados, clique em <b>Escolher outra pasta</b> e escolha a mesma pasta de sempre: aparece o login e você entra com a senha de sempre.
      Para levar tudo para esta pasta nova: crie aqui o administrador e depois use <b>Sistema → Importar ZIP</b> com o ZIP baixado no site (os usuários antigos voltam junto).</div>`}
    <form data-form="primeiroAcesso">
      <p><label for="ent_nome">Seu nome</label><input id="ent_nome" name="nome" autofocus></p>
      <p><label for="ent_login">Login</label><input id="ent_login" name="login" autocomplete="username"></p>
      <p><label for="ent_senha">Senha (mínimo ${SENHA_MINIMA} caracteres)</label><input id="ent_senha" type="password" name="senha" autocomplete="new-password"></p>
      <p><label for="ent_senha2">Repita a senha</label><input id="ent_senha2" type="password" name="senha2" autocomplete="new-password"></p>
      <button>Criar e entrar</button> ${E.nuvem ? '' : botao('escolherPasta', 'Escolher outra pasta')}
    </form>${LINK_RESTAURAR}</div></main>`,

  login: () => `<main><div id="mensagens"></div><div class="cartao login">
    <h1>Administração de Imóveis</h1><p class="suave">${E.nuvem ? 'Dados na nuvem' : `Pasta: <b>${esc(E.pasta.name)}</b>`}</p>
    <form data-form="login">
      ${loginDaTroca() ? `<p class="alerta info" data-troca-login>Acesso pela internet trocado. Ponha a sua senha para entrar como <b>${esc(loginDaTroca())}</b>.</p>` : ''}
      <p><label for="ent_login">Login</label><input id="ent_login" name="login"${loginDaTroca() ? ` value="${esc(loginDaTroca())}"` : ' autofocus'} autocomplete="username"></p>
      <p><label for="ent_senha">Senha</label><input id="ent_senha" type="password" name="senha"${loginDaTroca() ? ' autofocus' : ''} autocomplete="current-password"></p>
      <button>Entrar</button> ${E.nuvem ? '' : botao('escolherPasta', 'Trocar de pasta')}
    </form><p class="suave" style="margin-top:14px">${E.nuvem ? 'Primeiro acesso? Peça ao administrador para cadastrar você em Usuários → Novo usuário, com o seu e-mail de acesso.' : 'Primeiro acesso? <a href="#/pedir-acesso">Pedir acesso ao administrador</a>'}</p>${LINK_RESTAURAR}</div></main>`,

  // na nuvem só o administrador cria usuários (o cofre recusa o pedido): lá a tela só explica o caminho
  pedirAcesso: () => (E.nuvem ? `<main><div id="mensagens"></div><div class="cartao login"><h1>Pedir acesso</h1>
    <p>Primeiro acesso? Peça ao administrador para cadastrar você em Usuários → Novo usuário, com o seu e-mail de acesso.</p><p><a class="botao secundario" href="#/">Voltar</a></p></div></main>` : `<main><div id="mensagens"></div><div class="cartao login">
    <h1>Pedir acesso</h1><p class="suave">${E.nuvem ? 'Dados na nuvem' : `Pasta: <b>${esc(E.pasta.name)}</b>`}. O administrador recebe o pedido em Usuários e libera o acesso.</p>
    <form data-form="pedirAcesso">
      <p><label for="ent_nome">Seu nome</label><input id="ent_nome" name="nome" autofocus></p>
      <p><label for="ent_login">Login (sem espaços)</label><input id="ent_login" name="login" autocomplete="username"></p>
      <p><label for="ent_senha">Senha (mínimo ${SENHA_MINIMA} caracteres)</label><input id="ent_senha" type="password" name="senha" autocomplete="new-password"></p>
      <p><label for="ent_senha2">Repita a senha</label><input id="ent_senha2" type="password" name="senha2" autocomplete="new-password"></p>
      <button>Enviar pedido</button> <a class="botao secundario" href="#/">Voltar</a>
    </form></div></main>`),

  // ------------------------------------------------------------------------
  painel(rota) {
    // primeiro as pastas vão para "Imóvel/Inquilinos" com o nome certo; depois a limpeza de "Sem imóvel"
    organizarPastasUmaVez().catch((e) => aviso(`Organização das pastas: ${e.message}`, 'aviso'))
      .then(() => limparSemImovel()).catch((e) => aviso(`Limpeza da pasta "${PASTA_SEM_IMOVEL}": ${e.message}`, 'aviso'))
      // cartas de reajuste marcadas como enviadas antes de o sistema guardar o PDF: vão para a pasta do inquilino
      .then(() => guardarCartasAntigas()).catch((e) => aviso(`Cartas de reajuste na pasta do inquilino: ${e.message}`, 'aviso'))
      // arquivos dos lançamentos: os que estão em outra pasta voltam; os que sumiram viram alerta
      .then(() => conferirArquivosUmaVez()).catch((e) => aviso(`Conferência dos arquivos: ${e.message}`, 'aviso'))
      // Arquivo impresso: com a lista já trazida, os arquivos soltos novos nas pastas dos inquilinos (notificação etc.)
      .then(() => conferirSoltosUmaVez()).catch((e) => aviso(`Pasta física: ${e.message}`, 'aviso'))
      // fichas reprovadas há 3 meses: os documentos pessoais saem da pasta
      .then(() => apagarDocumentosVencidosDasFichas()).catch((e) => aviso(`Documentos das fichas reprovadas: ${e.message}`, 'aviso'));
    // avisos do banco (pagamentos avisados pelo C6): uma leitura por abertura, por trás; só propõe o registro
    lerAvisosAoAbrir().catch(() => { /* a ponte pode estar desligada: tenta na próxima abertura ou na tela Banco */ });
    // depois das heranças (que trazem comprovantes do contrato anterior), os nomes dos comprovantes
    trazerHerancasPendentes().catch((e) => aviso(`Contratos herdados: ${e.message}`, 'aviso'))
      .then(() => acertarNomesUmaVez()).catch((e) => aviso(`Nomes dos comprovantes: ${e.message}`, 'aviso'));
    // boletos quitados pela reserva que venceram: a quitação é registrada sozinha, com a data do vencimento (25/11/2026)
    quitarPelaReservaNoVencimento().catch((e) => aviso(`Quitação pela reserva: ${e.message}`, 'aviso'));
    preencherAvisoAssinaturas();
    preencherAvisoAgendados();
    const hoje = C.hojeIso();
    // alertas adiados ("adiar 7 dias" / "já estou cuidando") ficam recolhidos no fim da caixa, com quem marcou
    const todosOsAlertas = alertasDaTela(hoje);
    const alertas = todosOsAlertas.filter((a) => !a.adiamento && !a.desligado);
    const adiados = todosOsAlertas.filter((a) => a.adiamento && !a.desligado);
    // alertas desligados para um inquilino ou imóvel (não aparecem até religar): lista recolhida no fim, de onde se religa
    const desligados = R.alertasDesligados(d(), hoje, null, todosOsAlertas);
    const adiar = (a) => (opera() ? `<span class="adiar-alerta nw">${botao('adiarAlerta', `Adiar ${R.DIAS_ADIAR_ALERTA} dias`, { chave: a.chave, modo: 'adiado', tipo: a.tipo }, 'secundario mini')} ${botao('adiarAlerta', 'Já estou cuidando', { chave: a.chave, modo: 'cuidando', tipo: a.tipo }, 'secundario mini')} ${botaoDesligarAlerta(a)}</span>` : '');
    const pend = pendentesDaTela(hoje);
    const n = (v, t, h) => `<a class="cartao" href="${h}"><div class="grande">${v}</div>${t}</a>`;
    const mesAtual = C.competenciaDe(hoje);
    // tudo o que ficou para trás nos meses anteriores (ex.: NFs de 10/2026 numeradas depois da virada, contas de 09/2026), mais as etapas do mês já liberadas e não feitas
    // os pagamentos sem NF (pend) servem a todos os meses; as etapas do mês atual são calculadas uma vez
    const etapasDoMes = etapasDaTela(mesAtual, hoje);
    const faltamEtapas = [...etapasAtrasadasDaTela(mesAtual, hoje),
      ...etapasDoMes.filter((e) => !e.feito && !e.prevista).map((e) => ({ ...e, mes: mesAtual }))];
    const previstas = etapasDoMes.filter((e) => e.prevista && e.chave !== 'cartas');
    const incompletos = cadastrosIncompletos();
    // o tipo de alerta com mais avisos ativos (ex.: 4 de "Reajuste do aluguel")
    const porTipo = {};
    for (const a of alertas) porTipo[a.tipo] = (porTipo[a.tipo] || 0) + 1;
    const [tipoMais, qtdMais] = Object.entries(porTipo).sort((a, b) => b[1] - a[1])[0] || ['', 0];
    return `${avisoPrimeiraLogo()}<div id="aviso-assinaturas"></div><div id="aviso-agendados"></div><div class="cabecalho"><h1>Painel</h1><div class="acoes">${opera() ? `${link('#/cobrancas?filtro=abertos', 'Confirmar pagamento', 'botao')} ${link('#/cobrancas', 'Acompanhar boletos', 'botao secundario')} ` : ''}${link('#/hoje', 'Hoje', 'botao secundario')}</div></div>
      ${primeirosPassos()}
      <div class="numeros">
        ${n(d().imoveis.length, 'imóveis', '#/imoveis')}
        ${n(d().contratos.filter((c) => R.contratoAtivo(c, hoje)).length, 'contratos ativos', '#/inquilinos')}
        ${n(pend.length, 'pagamentos aguardando NF', '#/faturas')}
        <a class="cartao" href="#/?ir=alertas" title="Ver os alertas">${qtdMais ? `<div class="grande">${alertas.length}</div>${alertas.length === 1 ? 'alerta ativo' : 'alertas ativos'}<br><span class="suave">${Object.keys(porTipo).length > 1 ? `o maior grupo: ${esc(tipoMais)} (${qtdMais})` : esc(tipoMais)}${adiados.length ? `, ${adiados.length} adiado(s)` : ''}${desligados.length ? `, ${desligados.length} desligado(s)` : ''}</span>` : `<div class="grande">0</div>alertas ativos${adiados.length || desligados.length ? `<br><span class="suave">${[adiados.length && `${adiados.length} adiado(s)`, desligados.length && `${desligados.length} desligado(s)`].filter(Boolean).join(', ')}</span>` : ''}`}</a>
        ${(() => { const r = R.resumoSolicitacoes(d()); return `<a class="cartao resumo-painel" href="#/solicitacoes" title="Ver as solicitações dos inquilinos">
          <div class="simbolos">${SITUACOES_SOLICITACAO.map((s) => `<span title="${s.texto}">${s.simbolo} ${r[s.nome]}</span>`).join('')}</div>Solicitações dos inquilinos
          <div class="suave legenda-simbolos">${SITUACOES_SOLICITACAO.map((s) => `${s.simbolo} ${s.texto}`).join(' · ')}</div></a>`; })()}
      </div>
      ${incompletos.length ? `<div class="alerta aviso"><b>${C.plural(incompletos.length, 'cadastro incompleto', 'cadastros incompletos')}.</b> ${link('#/pendencias?ir=cadastros', 'Ver os cadastros incompletos', 'botao pequeno')}</div>` : ''}
      ${d().contratos.filter((c) => R.dataApagarSemImovel(c)).map((c) => `<div class="alerta aviso"><b>Contrato sem imóvel:</b> <a href="#/contrato/${c.id}">${esc(c.inquilino_nome)}</a> será apagado em <b>${dataBr(R.dataApagarSemImovel(c))}</b> se não for vinculado a um imóvel (use "Editar" no contrato).</div>`).join('')}
      ${alertaArquivosFaltando()}
      ${pastasComArquivos.length ? `<div class="alerta aviso"><b>Pasta "${PASTA_SEM_IMOVEL}"</b> tem pasta(s) com arquivos e sem contrato: ${esc(pastasComArquivos.join(', '))}. Confira e apague à mão se não precisar mais.</div>` : ''}
      ${!d().contratos.length ? '' : (() => {
        // o fechamento que se faz agora é o do mês que acabou (07/12/2026: "Fechamento de dezembro (referente a novembro)"); o que
        // já vale do mês corrente (boletos que vencem nele, condomínio) vem à parte, com o próprio link
        const emFech = C.mesEmFechamento(hoje);
        const antigas = faltamEtapas.filter((e) => e.mes < mesAtual);
        const correntes = faltamEtapas.filter((e) => e.mes === mesAtual);
        const nome = (e) => e.titulo.split(/ \(|, a partir/)[0];
        return `<div class="alerta ${faltamEtapas.length ? 'aviso' : 'ok'}"><b>${esc(C.tituloFechamento(emFech))}:</b> ${antigas.length ? `${antigas.length === 1 ? 'falta' : 'faltam'} ${C.plural(antigas.length, 'etapa')}: ${esc(antigas.map((e) => `${nome(e)}${e.mes !== emFech ? ` (de ${compBr(e.mes)})` : ''}`).join('; '))}.` : 'as etapas liberadas estão feitas.'}
        ${link(`#/fechamento?mes=${antigas.length ? antigas[0].mes : emFech}`, 'Abrir o fechamento', 'botao pequeno')}
        ${correntes.length ? `<br><b>Já neste mês (${compBr(mesAtual)}):</b> ${esc(correntes.map(nome).join('; '))}. ${link(`#/fechamento?mes=${mesAtual}`, `Ver as etapas de ${compBr(mesAtual)}`, 'link-botao')}` : ''}
        ${previstas.length ? `<br><span class="suave">Próximas: ${esc(previstas.map((e) => `${nome(e)} a partir de ${dataBr(e.aPartirDe)}`).join('; '))}.</span>` : ''}</div>`;
      })()}
      ${podeUsuario('admin') && E.seguro && E.seguro.desconectado ? `<div class="alerta aviso"><b>Backup seguro</b> desconectado neste computador: o navegador pede para liberar a pasta de novo. ${botao('reconectarSeguro', 'Reconectar o backup seguro', {}, 'secundario pequeno')}</div>` : ''}
      ${podeUsuario('admin') && E.seguroErro ? `<div class="alerta erro"><b>Backup seguro:</b> a última cópia falhou (${esc(E.seguroErro)}). ${link('#/backup-seguro', 'Ver o backup seguro')}</div>` : ''}
      ${alertaFichas()}
      ${alertaInformeIr()}
      ${alertaRegua()}
      ${E.nuvem && E.nuvem.conflitos.length ? `<div class="alerta perigo"><b>${E.nuvem.conflitos.length} conflito(s) na nuvem:</b> o mesmo campo foi mudado em dois aparelhos sem internet. Até o administrador escolher, fica o valor que chegou primeiro.
        ${link('#/conflitos', podeUsuario('admin') ? 'Escolher agora' : 'Ver (o administrador escolhe)', 'botao pequeno')}</div>` : ''}
      ${avisoBackupSeguro()}
      ${calendarioDoPainel(C.competenciaValida(rota.q.mes, C.competenciaDe(hoje)), hoje)}
      <div class="cartao" id="alertas"><div class="cabecalho"><h2>Alertas</h2>${podeUsuario('admin') ? link('#/alertas-config', 'Editar', 'botao secundario pequeno') : ''}</div>
        ${gruposDeAlertas(alertas).map(([tipo, lista]) => { const todos = alertasAbertos.has(tipo); return `<div class="grupo-alerta"><h3>${esc(tipo)} <span class="suave">(${lista.length})</span></h3>
          ${(todos ? lista : lista.slice(0, MOSTRAR_ALERTAS)).map((a) => `<div class="${classeAlerta(a)} com-adiar">${placaDoAlerta(a)}${nomeAlerta(a)} ${adiar(a)}</div>`).join('')}
          ${lista.length > MOSTRAR_ALERTAS ? `<p class="mais-alertas">${botao('verTodosAlertas', todos ? `Mostrar só os ${MOSTRAR_ALERTAS} primeiros` : `Ver todos os ${lista.length} alertas de "${esc(tipo)}" (mais ${lista.length - MOSTRAR_ALERTAS})`, { tipo }, 'secundario mini')}</p>` : ''}</div>`; }).join('') || '<p class="suave">Nenhum alerta no momento.</p>'}
        ${adiados.length ? `<details id="alertas-adiados"><summary class="suave">${C.plural(adiados.length, 'alerta adiado', 'alertas adiados')} ou em cuidado (clique para ver)</summary>
          ${adiados.map((a) => alertaAdiado(a, hoje)).join('')}</details>` : ''}
        ${desligados.length ? `<details id="alertas-desligados"><summary class="suave">${C.plural(desligados.length, 'alerta desligado', 'alertas desligados')} (clique para ver ou religar)</summary>
          ${desligados.map((x) => alertaDesligado(x)).join('')}</details>` : ''}
        <p class="suave" style="margin:10px 0 0">${link('#/pendencias', 'Ver tudo o que está pendente (alertas, fechamento e cadastros) numa lista só', '')}</p>
      </div>
      ${caixaHistorico('Últimas alterações', `${tabelaHistorico(ultimos(() => true, 12))}
        <p class="suave">Sistema em uso desde ${C.dataHoraBr(d().criado_em)}. <a href="#/historico">Ver histórico completo</a></p>`)}`;
  },

  // ------------------------------------------------------------------------
  imoveis() {
    // contas embaixo do endereço, cada uma numa coluna sem título (alinhadas de cima a baixo; a coluna cresce com o número maior)
    // o endereço ocupa as colunas das contas e mais uma de sobra, sem quebrar; sem número, "vazio"
    const CONTAS = [['💧', 'sanepar_matricula'], ['⚡', 'copel_uc'], ['🔥', 'gas_relogio'], ['📶', 'internet'], ['🏢', 'administradora_nome']];
    const NOMES_CONTAS = { sanepar_matricula: 'Água', copel_uc: 'Luz', gas_relogio: 'Gás', internet: 'Internet', administradora_nome: 'Condomínio' };
    const celulasContas = (i) => CONTAS.map(([t, k]) => `<td class="conta" title="${NOMES_CONTAS[k]}">${t}<span class="so-celular"> ${NOMES_CONTAS[k]}</span> ${i[k] ? `<b>${esc(i[k])}</b>` : '<span class="vazio">vazio</span>'}</td>`).join('');
    // matrícula ao lado do nome (número ou vazio); embaixo do nome, os clipes dela (📎1, 📎2…, apagar em "✎ Editar") e o botão "Anexar"
    const numeroMatricula = (i) => `<span class="contas">📄 Matrícula ${i.matricula ? `nº <b>${esc(i.matricula)}</b>` : '<span class="vazio">vazio</span>'}</span>`;
    const anexosMatricula = (i) => `<span class="contas matricula"><span data-arquivos="matricula:${i.id}"></span>
      ${opera() ? `<label class="botao secundario mini enviar" title="Anexar o arquivo da matrícula (pode ser mais de um)">📎 Anexar<input type="file" multiple data-acao-arquivo="enviarArquivos" data-upload="matricula:${i.id}" accept="${ACEITA_DOCUMENTOS}"></label>` : ''}</span>`;
    const hoje = C.hojeIso();
    const linhas = R.imoveisPorEndereco(d().imoveis).map((i) => {
      const atuais = d().contratos.filter((c) => c.imovel_id === i.id && R.contratoAtivo(c, hoje) && !R.herancaAgendada(d(), c, hoje)).sort((a, b) => b.data_entrada.localeCompare(a.data_entrada));
      const aluguel = atuais.length ? atuais.map((c) => `${R.geraNf(c) ? '' : `${etiqueta('boleto de controle', 'controle')}<br>`}<span class="nw">${reais(R.aluguelAtual(d(), c))}</span>${c.bonificacao === false ? '' : ` <span class="suave nw">(${reais(valorBonificado(c))})</span>`}`).join('<br>') : etiqueta('Vago', 'aviso');
      return `<tr class="imovel-l1"><td class="nome"><a href="#/imovel/${i.id}"><b>${esc(i.nome)}</b></a> ${numeroMatricula(i)}</td>
        <td colspan="${CONTAS.length + 1}" class="end-imovel">${esc(R.enderecoCompleto(i))}${i.sublote ? ` <span class="sublote">${esc(/^sublote/i.test(i.sublote) ? i.sublote : `Sublote ${i.sublote}`)}</span>` : ''}</td><td class="n aluguel-imovel">${aluguel}</td></tr>
        <tr class="imovel-l2"><td class="anexos">${anexosMatricula(i)}</td>${celulasContas(i)}<td class="sobra"></td><td class="n nw valor-imovel${i.valor_imovel ? '' : ' sem-valor'}" title="Valor do imóvel">${i.valor_imovel ? reais(i.valor_imovel) : '-'}</td></tr>`;
    }).join('');
    return `<div class="cabecalho"><h1>Imóveis</h1><div class="acoes">${link('#/iptu', "IPTU's", 'botao secundario')}${link('#/airbnb', 'Airbnb do mês', 'botao secundario')}${opera() ? link('#/novo/imoveis', 'Novo imóvel', 'botao') : ''}</div></div>
      <div class="cartao"><div class="rolagem"><table class="lista-imoveis"><tr><th>Imóvel</th><th colspan="6">Endereço</th><th class="n">Aluguel (bonif.)<br><span class="suave">Valor do imóvel</span></th></tr>
      ${linhas || `<tr><td colspan="8">${AJ.proximoPasso('Nenhum imóvel cadastrado ainda.', 'Comece pelo primeiro: digite o CEP e o endereço vem sozinho. Depois é só cadastrar o inquilino.', [opera() && ['#/novo/imoveis', 'Cadastrar o primeiro imóvel']])}</td></tr>`}
      ${linhas ? (() => {
    const t = R.totaisImoveis(d(), hoje);
    return `<tr class="total"><td colspan="7">Total esperado por mês <span class="suave">(inquilinos atuais que emitem NF)</span></td><td class="n"><span class="nw">${reais(t.cheio)}</span> <span class="suave nw">(${reais(t.esperado)})</span></td></tr>
      <tr class="total"><td colspan="7">Total com 100% locado <span class="suave">(alugados + ${t.qtdVagos} vago(s) pelo último aluguel${t.vagosSemValor ? `; ${t.vagosSemValor} vago(s) sem aluguel anterior não entram` : ''})</span></td>
        <td class="n"><span class="nw">${reais(t.cemPorCento)}</span> <span class="suave nw">(+ ${reais(t.vagos)})</span></td></tr>
      <tr class="total"><td colspan="7">Valor total dos imóveis</td><td class="n nw">${reais(d().imoveis.reduce((s, i) => s + (i.valor_imovel || 0), 0))}</td></tr>`;
  })() : ''}</table></div>
      <p class="suave">Valores bonificados (o que o inquilino paga em dia); no total esperado, o valor cheio vem antes e o bonificado entre parênteses. O total com 100% locado soma os aluguéis atuais bonificados e o último aluguel bonificado de cada imóvel vago; entre parênteses, quanto falta para chegar nele. Boletos de controle não entram.</p></div>`;
  },

  imovel(rota) {
    const i = buscar('imoveis', rota.partes[1]);
    if (!i) return naoEncontrado('Imóvel não encontrado', '#/imoveis', 'Ver os imóveis');
    return telaImovel(i);
  },

  contrato(rota) {
    const c = buscar('contratos', rota.partes[1]);
    if (!c) return naoEncontrado('Contrato não encontrado', '#/inquilinos', 'Ver os inquilinos');
    return telaContrato(c);
  },

  novo: (rota, estado) => telaFormulario(rota.partes[1], null, rota.q, estado),
  editar(rota, estado) {
    // endereço cortado ou com tabela que não existe: "não encontrado" em vez de erro de programa
    if (!rota.partes[1] || !Object.hasOwn(d(), rota.partes[1]) || !Array.isArray(d()[rota.partes[1]])) return naoEncontrado('Página não encontrada');
    const r = buscar(rota.partes[1], rota.partes[2]);
    if (!r) return naoEncontrado('Registro não encontrado');
    return telaFormulario(rota.partes[1], r, rota.q, estado);
  },

  // mês e ordem vêm do endereço: só valem no formato esperado (a validação final da ordem é em telaCobrancas)
  cobrancas: (rota) => telaCobrancas(C.competenciaValida(rota.q.comp, competenciaPadrao()), rota.q.ordem, rota.q.filtro, rota.q.busca),
  cobranca(rota) {
    const cb = buscar('cobrancas', rota.partes[1]);
    return cb ? telaCobranca(cb) : naoEncontrado('Boleto não encontrado', '#/cobrancas', 'Ver os boletos');
  },
  faturas: (rota) => telaFaturas(C.competenciaValida(rota.q.mes, C.competenciaDe(C.hojeIso()))),
  financeiro: (rota) => telaFinanceiro(rota.q),
  resultados: (rota) => telaResultados(rota.q),
  airbnb: (rota) => telaAirbnbMes(rota.q),
  liquido: (rota) => telaLiquido(rota.q),
  impostos: (rota) => telaImpostos(C.competenciaValida(rota.q.mes, C.competenciaDe(C.hojeIso()))),
  contas: (rota) => telaContas(rota),
  banco: (rota) => telaBanco(rota),
  inadimplencia: () => telaInadimplencia(),
  regua: async () => (await parteAdiada('regua')).telaRegua(),
  nfse: async (rota) => (await parteAdiada('nfse')).telaNfse(rota.q),
  // TEMPORÁRIA (20/11/2026): teste de todos os PDFs pelo dono; apagar depois do teste (ver o topo de telas/teste-pdfs.js)
  'teste-pdfs': async () => (await parteAdiada('testePdfs')).telaTestePdfs(),
  garantias: () => telaGarantias(),
  // painel de Gestão (números do mês para o dono): carregado só quando aberto (ADIADOS do sw.js)
  gestao: async (rota) => (await carregarParte(() => import('./telas/gestao.js'))).telaGestao(rota.q),
  reajustes: (rota) => telaReajustes(rota.q),
  imprimir: (rota) => telaImprimir(rota),
  'contrato-gerar': (rota) => telaGerarContrato(rota),
  aditivo: (rota) => telaAditivo(rota),
  'modelos-contrato': () => telaModelos(),
  'modelos-email': () => telaModelosEmail(),
  'modelo-email': (rota) => telaModeloEmail(String(rota.partes[1] || '')),
  vistoria: (rota) => telaVistoria(rota),
  'modelo-vistoria': (rota) => telaModeloVistoria(rota),
  // sem mês: o fechamento que se faz agora, o do mês que acabou (07/12/2026: abria o mês corrente, "referente a dezembro")
  fechamento: (rota) => telaFechamento(C.competenciaValida(rota.q.mes, C.mesEmFechamento(C.hojeIso()))),
  'alertas-config'() {
    if (!podeUsuario('admin')) return '<div class="alerta erro">Só administradores mudam a aparência dos alertas.</div>';
    const opcoes = (lista, v) => lista.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const antecedencia = (t, n) => {
      const a = R.antecedenciaAlerta(t);
      if (!a) return '<span class="suave" title="Este alerta não tem prazo: aparece quando a situação acontece.">quando acontece</span>';
      return `<input type="number" name="antecedencia_${n}" min="${a.min}" max="${a.max}" value="${a.valor}" style="width:70px" title="Padrão do sistema: ${a.padrao} ${a.unidade}"> ${a.unidade} antes`;
    };
    const linhas = R.TIPOS_ALERTA.map((t) => [t, R.estiloAlerta(d(), t)]).sort((a, b) => a[1].prioridade - b[1].prioridade).map(([t, e], n) => `<tr>
      <td><b>${esc(t)}</b><input type="hidden" name="tipo_${n}" value="${esc(t)}"></td>
      <td><select name="cor_${n}" data-previa="${n}" style="min-width:110px">${opcoes(R.CORES_ALERTA, e.cor)}</select></td>
      <td><select name="enfase_${n}" data-previa="${n}" style="min-width:100px">${opcoes(R.ENFASES_ALERTA, e.enfase)}</select></td>
      <td><input type="number" name="prioridade_${n}" min="1" max="99" value="${e.prioridade}" style="width:70px"></td>
      <td style="white-space:nowrap">${antecedencia(t, n)}</td>
      <td style="min-width:260px"><div class="${classeEstilo('aviso', e)}" id="previa_${n}" style="margin:0"><b>${esc(t)}</b> exemplo de aviso</div></td></tr>`).join('');
    return `<p class="suave"><a href="#/">← Painel</a></p><h1>Aparência e prazos dos alertas</h1>
      <p class="suave">Escolha a cor, a ênfase e a prioridade de cada tipo de aviso. Prioridade 1 aparece primeiro; com a mesma prioridade, vem antes o mais grave.
        "Aparece" diz quanto tempo antes do prazo o alerta surge no Painel (ex.: IPTU com 15 dias: a guia de 10/03 aparece em 23/02); o atrasado continua aparecendo.
        Esses prazos também ficam em Sistema → Regras do sistema.
        Cor "Padrão": vermelho quando urgente, laranja quando aviso, azul quando informação.</p>
      <form data-form="estilosAlertas" class="cartao"><div class="rolagem"><table><tr><th>Tipo de aviso</th><th>Cor</th><th>Ênfase</th><th>Prioridade</th><th>Aparece</th><th>Como fica</th></tr>${linhas}</table></div>
        <div class="acoes" style="margin-top:10px"><button>Salvar</button> ${botao('estilosAlertasPadrao', 'Voltar ao padrão do sistema', {}, 'secundario', 'Voltar todos os alertas para a aparência e os prazos padrão?')} <a class="botao secundario" href="#/">Cancelar</a></div></form>`;
  },

  pendencias: () => telaPendencias(),
  hoje: () => telaHoje(),
  'comprovante-recebido': (rota) => telaComprovanteRecebido(rota.q),
  'modelo-contrato': (rota) => telaModelo(rota),
  'documento-gerar': (rota) => telaGerarDocumento(rota),
  empresas: (rota) => levarAoEnderecoNovo('empresas', rota.q) || telaEmpresas(),
  'sistema-banco': () => telaSistemaBanco(),
  'sistema-fechamento': () => telaSistemaFechamento(),
  'sistema-email': (rota) => telaSistemaEmail(rota.q),
  'sistema-modelos': () => telaSistemaModelos(),
  lgpd: () => telaLgpd(),
  regras: async (rota) => (await parteAdiada('regras')).telaRegras(rota.q),
  inquilinos: (rota) => telaInquilinos(rota.q),
  comunicacoes: (rota) => telaComunicacoes(rota.q),
  ressarcimentos: (rota) => telaRessarcimentos(rota.q),
  'dinheiro-inquilinos': () => telaDinheiroInquilinos(),
  'simular-saida': (rota) => telaSimularSaida(rota.q),
  'envios-agendados': () => telaEnviosAgendados(),
  'aceite-contatos': (rota) => telaAceiteContatos(rota.q),
  ficha: (rota) => telaFicha(Number(rota.partes[1])),
  buscar: (rota) => telaBusca(rota.q),
  solicitacoes: (rota) => telaSolicitacoes(rota.q),
  notificacoes: (rota) => telaNotificacoes(rota.q),
  notificacao: (rota) => telaNotificacao(Number(rota.partes[1])),
  'notificacao-nova': (rota) => telaNovaNotificacao(rota.q),
  iptu: (rota) => telaIptu(Number(rota.q.ano) || new Date().getFullYear()),
  historico: (rota) => telaHistorico(rota.q),
  dados: (rota) => levarAoEnderecoNovo('dados', rota.q) || telaDados(),
  'arquivo-impresso': (rota) => telaArquivoImpresso(rota.q),
  'pasta-fisica': (rota) => telaPastaFisica(Number(rota.partes[1])),
  'pasta-impressao': (rota) => telaPastaImpressao(Number(rota.partes[1])),
  conflitos: async () => (await parteAdiada('nuvem')).telaConflitos(),
  async usuarios() {
    if (!podeUsuario('admin')) return '<h1>Acesso só para administradores</h1>';
    const aparelhos = E.nuvem ? await (await parteAdiada('nuvem')).aparelhosLigadosHtml() : ''; // programa do PC (só na nuvem)
    const pendentes = d().usuarios.filter((u) => u.pendente);
    const papeis = Object.entries(PAPEIS).map(([k, v]) => `<option value="${k}" ${k === 'operador' ? 'selected' : ''}>${v}</option>`).join('');
    return `<div class="cabecalho"><h1>Usuários</h1>${link('#/novo/usuarios', 'Novo usuário', 'botao')}</div>
      ${pendentes.length ? `<div class="cartao destaque"><h2>Pedidos de acesso (${pendentes.length})</h2><table><tr><th>Nome</th><th>Login</th><th>Pedido em</th><th>Liberar como</th><th></th></tr>
        ${pendentes.map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.login)}</td><td>${u.criado_em ? C.dataHoraBr(u.criado_em) : '-'}</td>
          <td><select data-papel-de="${u.id}" style="width:auto">${papeis}</select></td>
          <td class="n nw">${botao('aprovarUsuario', 'Aprovar', { id: u.id }, 'pequeno')} ${botao('recusarUsuario', 'Recusar', { id: u.id }, 'perigo pequeno', `Recusar o pedido de ${u.nome}?`)}</td></tr>`).join('')}</table></div>` : ''}
      <div class="cartao"><table><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Situação</th><th></th></tr>
      ${ordenar(d().usuarios.filter((u) => !u.pendente), 'nome').map((u) => `<tr><td>${esc(u.nome)}</td><td>${esc(u.login)}</td><td>${PAPEIS[u.papel]}</td><td>${u.ativo ? etiqueta('Ativo', 'ok') : etiqueta('Bloqueado', 'perigo')}${E.nuvem && u.ativo && !emailDeAcesso(u) ? ` ${etiqueta('sem e-mail: não entra pela internet', 'aviso')}` : ''}</td>
        <td class="n nw">${u.id === E.usuario.id ? '<span class="suave">você</span>' : botao('bloquearUsuario', u.ativo ? 'Bloquear' : 'Desbloquear', { id: u.id }, u.ativo ? 'perigo pequeno' : 'pequeno', u.ativo ? `Bloquear o acesso de ${u.nome}?` : '')} ${link(`#/editar/usuarios/${u.id}`, 'Editar')}</td></tr>`).join('')}</table>
      <p class="suave">${E.nuvem ? 'Para dar acesso a alguém, cadastre a pessoa em "Novo usuário" com o e-mail de acesso dela (na nuvem não há pedido de acesso pela tela de login).' : 'Quem não tem usuário clica em "Pedir acesso" na tela de login, e o pedido aparece aqui para aprovar.'} Administrador: tudo, inclusive usuários e importação. Operador: cadastra, altera, confirma pagamentos e numera NFs. Consulta: só vê.</p></div>${aparelhos}`;
  },
  // quem não é administrador vê aqui os computadores que ligou com o próprio login (programa do PC) e pode desligá-los
  'minha-senha': async () => `${minhaSenhaHtml()}${E.nuvem && !podeUsuario('admin') ? await (await parteAdiada('nuvem')).aparelhosLigadosHtml({ proprios: true }) : ''}`,
};

const minhaSenhaHtml = () => `<div class="cartao login"><h1>Trocar minha senha</h1><form data-form="minhaSenha">
    <p><label for="ent_atual">Senha atual</label><input id="ent_atual" type="password" name="atual" autocomplete="current-password"></p>
    <p><label for="ent_nova">Nova senha</label><input id="ent_nova" type="password" name="nova" autocomplete="new-password"></p>
    <p><label for="ent_nova2">Repita a nova senha</label><input id="ent_nova2" type="password" name="nova2" autocomplete="new-password"></p><div class="acoes"><button>Salvar</button> <a href="#/">Cancelar</a></div></form></div>`;

export { FORMULARIOS } from './telas/envios.js';
export { ACOES } from './telas/acoes.js';
