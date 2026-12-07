// Kit de teste: a etiqueta "WhatsApp" do telefone na página do inquilino (Ana, com WhatsApp marcado) sai da peça única
// (linkWhatsapp, telas/horario.js): número com o 55 na frente e a marca data-whatsapp, que mostra o aviso fora do horário.
// O link não é aberto (só conferido). Nada é gravado.

export default [
  {
    nome: 'Página de Ana: etiqueta WhatsApp do telefone pela peça única', rota: (k) => `#/contrato/${k.ids.ana}`, lugares: ['computador', 'celular'],
    espera: ['Ana Caução Teste', 'WhatsApp'],
    async acoes(t) {
      const link = t.pagina.locator('#app main a.etiqueta[data-whatsapp]', { hasText: 'WhatsApp' });
      t.conferir(await link.count() === 1, 'uma etiqueta WhatsApp com data-whatsapp', String(await link.count()));
      const href = await link.getAttribute('href');
      t.conferir(href === 'https://wa.me/5541999990000', 'endereço com o 55 na frente', href);
    },
  },
];
