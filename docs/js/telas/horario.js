// Horário comercial nos envios ao inquilino e ao fiador (pedido do dono de 25/11/2026): fora dele, cada envio pergunta
// "Agendar para <próximo horário comercial>" (já marcado) ou "Enviar agora mesmo". O agendado sai sozinho pela nuvem
// (gmail.js agendarEmail → nuvem/agendados.mjs). Sem a nuvem, a opção de agendar aparece desligada, com a explicação.
// O WhatsApp e o "Abrir no Gmail" só mostram o aviso (avisoForaDoHorario): não dá para agendar o que sai por fora.
import { aviso, janela } from '../app.js';
import * as C from '../calculos.js';
import { esc } from '../formularios.js';
import { podeAgendar } from '../gmail.js';

/** Texto do aviso de fora do horário, ou '' no horário comercial. */
export function textoForaDoHorario(agora = new Date()) {
  const h = C.horarioComercialAgora(agora);
  if (h.dentro) return '';
  return `Agora é fora do horário comercial (${C.textoHorarioComercial()}). O comum é falar com o inquilino só no horário: o próximo é ${h.rotulo}.`;
}

/** Aviso (HTML) para a janela do WhatsApp ou do Gmail, ou '' no horário comercial. */
export function avisoForaDoHorario(agora = new Date()) {
  const t = textoForaDoHorario(agora);
  return t ? `<p class="alerta aviso" data-fora-do-horario>${esc(t)}</p>` : '';
}

/**
 * Peça única do WhatsApp ao inquilino ou fiador (pacote 100mil, melhoria 29): todo link para o WhatsApp sai daqui
 * (`tests/pacote-melhorias-documentos.test.mjs`, teste 29, barra "wa.me" em outro arquivo). Fora do horário comercial, o clique mostra o aviso
 * (avisa, não proíbe), salvo quando a janela em volta já mostra (avisoForaDoHorario). Ex.: "5541999998888" → wa.me/5541999998888.
 */
export const enderecoWhatsapp = (tel, texto = '') => `https://wa.me/${tel}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;

/** Link (HTML) do WhatsApp: ``rotulo``, ``classe`` e ``dado`` (atributo para a tela achar o botão, ex.: 'data-zap'). */
export function linkWhatsapp(tel, { rotulo = 'Copiar e abrir o WhatsApp', classe = 'botao pequeno', dado = '', texto = '' } = {}) {
  return `<a class="${esc(classe)}" target="_blank" rel="noopener noreferrer" href="${esc(enderecoWhatsapp(tel, texto))}" data-whatsapp${dado ? ` ${dado}` : ''}>${esc(rotulo)}</a>`;
}

// o aviso no clique de qualquer link do WhatsApp (os da peça acima, o de acoes.js, que troca o texto no endereço, e o da
// etiqueta do telefone na página do inquilino, que passa à peça depois da junção com a branch do celular, que mexe na mesma linha)
if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[data-whatsapp], a[href^="https://wa.me/"]') : null;
    if (!a || a.closest('dialog')?.querySelector('[data-fora-do-horario]')) return;
    const t = textoForaDoHorario();
    if (t) aviso(t, 'aviso');
  }, true);
}

/**
 * Pergunta antes de mandar e-mail ao inquilino ou fiador. No horário comercial não pergunta: { modo: 'agora', perguntou: false }
 * (quem chama faz a confirmação de sempre). Fora dele: { modo: 'agora', perguntou: true } (já confirmado), { modo: 'agendar',
 * quando: ISO, rotulo } ou null (Cancelar). `resumo`: o que vai (ex.: 'O e-mail vai para ana@exemplo.com.br, com 1 anexo.');
 * `alertas`: textos de atenção que já iam na confirmação (ficam em cima).
 */
export async function perguntarQuando({ resumo = '', alertas = [], agora = new Date() } = {}) {
  const h = C.horarioComercialAgora(agora);
  if (h.dentro) return { modo: 'agora', perguntou: false };
  const pode = await podeAgendar();
  const r = await janela({
    titulo: 'Fora do horário comercial', sim: 'Confirmar', nao: 'Cancelar', forte: alertas.length > 0,
    html: `${alertas.map((a) => `<p class="alerta aviso">${esc(a)}</p>`).join('')}
      <p>Agora é fora do horário comercial (${esc(C.textoHorarioComercial())}).${resumo ? ` ${esc(resumo)}` : ''}</p>
      <p><label><input type="radio" name="modo" value="agendar"${pode ? ' checked' : ' disabled'}> <b>Agendar para ${esc(h.rotulo)}</b> <span class="suave">(sai sozinho pela nuvem, mesmo com o computador desligado)</span></label></p>
      ${pode ? '' : '<p class="suave" data-sem-agendar>Agendar só funciona no sistema na nuvem (erp.ankjck.com.br), com o Gmail da empresa ligado. Aqui, envie agora ou cancele.</p>'}
      <p><label><input type="radio" name="modo" value="agora"${pode ? '' : ' checked'}> Enviar agora mesmo</label></p>
      <p class="suave">Mesmo enviado mais tarde, o registro fica com a data do dia em que o e-mail sair.</p>`,
  });
  if (!r) return null;
  if ((r.modo || [])[0] === 'agendar' && pode) return { modo: 'agendar', perguntou: true, quando: h.quando.toISOString(), rotulo: h.rotulo };
  return { modo: 'agora', perguntou: true };
}
