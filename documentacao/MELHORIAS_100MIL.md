# Melhorias do Pacote 100mil (07/12/2026): para o dono escolher

101 melhorias levantadas na busca de 06/12 (detalhes e provas em `PACOTE_100MIL.md`, parte B de cada frente). 18 já entraram nas PRs #456–#462 junto com os erros; ficam **83** abaixo. ★ = as 15 que o Claude recomenda primeiro. Esforço: P pequeno, M médio, G grande.

Já feitas nas PRs: trava única do boleto, reserva da saída pelo mesmo caminho da troca, baixa em lote com "Pago em dia", "falta conferir o mês antes" em Ressarcimentos, "Selecionar todos" no celular, pausa entre e-mails, matriz de papéis do crachá, XML só para baixar, leitura com limite nos links de contatos e termo, data do contrato original, artigo da garantia nos e-mails, concordância "fica/ficam", índice de boletos (Painel rápido), identificador do extrato, LGPD completa, conferência do ZIP, multa e juros em branco = 2% e 1%, aviso dos contratos em 0%.

## Boletos e pagamentos
1. ★ Janela "Confirmar pagamento" recalcula o valor pela data digitada (hoje mostra o valor de hoje). P
2. Valor recebido vira "2.049,90" também na janela da lista. P
3. Uma pergunta só na confirmação: "Quando pagou? até o vencimento / atrasado, em [data]". M
4. ★ "Confirmar e ir para o próximo" na janela de pagamento. P
5. Gerar boletos do mês com o resumo do que mudou (ex.: Ana R$ 1.808,50 → R$ 1.866,00, reajuste). M
6. Aviso quando um boleto fica em R$ 0,00 por ressarcimento ou ajuste. P
7. Lembrete e 2ª via com a conta da multa ("2% sobre R$ 1.800,00 = R$ 36,00", sem a tarifa). P
8. Boleto descontado da garantia mostra em qual cálculo final entrou e por quanto. P

## Inquilino, saída e garantia
9. ★ "Dinheiro do inquilino parado" num lugar só (reserva, créditos, pago a mais, garantia a devolver). M
10. ★ Simulação da saída antes de informar a data ("se sair em 15/01: devolve R$ 2.700,00"). M
11. Termo de quitação com o detalhe de cada boleto descontado (aluguel, IPTU, multa…). P
12. **Pergunta:** multa da saída antecipada depois de renovação: sobre o prazo todo (ex.: R$ 1.333,00) ou só o renovado (R$ 3.000,00)? Virar regra configurável. P
13. **Pergunta:** honorários do acordo sobre a dívida (R$ 400,00) ou sobre o valor combinado (R$ 350,00)? P
14. Feriados bancários especiais configuráveis (31/12, Quarta-feira de Cinzas). P

## Telas
15. Ressarcimentos: "Conferido: sem taxa" para o prédio inteiro de uma vez. P
16. ★ Pendências com os botões dos alertas (Adiar 7 dias, Já estou cuidando, Desligar). P
17. Empresas da NF no imóvel: percentual começa com o que falta para 100%. P
18. Contas do imóvel: botão "usar o valor do mês passado (R$ 187,40)". P
19. Inquilinos inativos e histórico recolhidos quando passam de 10. P
20. Busca do topo com um resultado só abre direto. P
21. Modelo de mensagem salvo aparece na lista na hora. P

## Contratos e documentos
22. Lista "o que falta" antes de gerar documento (hoje sai com "____"). P
23. Multa e juros obrigatórios no cadastro do contrato (já vêm com 2% e 1%). P
24. "O cônjuge do fiador também assina" só quando o fiador é casado. P
25. Anexo obrigatório conferido pelo tipo (o e-mail do contrato só aceita o PDF do contrato). M
26. Notificação cita a cláusula do contrato assinado, não a do modelo de hoje. M
27. Documentos com os valores de hoje (aluguel reajustado, desde quando). P
28. Selo "gerado e não assinado há 12 dias" nos termos, com aviso no Painel. P
29. Aviso fora do horário em todo botão de WhatsApp, por uma peça única. P

## Celular
30. Aviso "versão nova pronta" com o aplicativo aberto. P
31. ★ Mandar o PDF do boleto, recibo ou demonstrativo direto pelo WhatsApp. M
32. Receber pelo "Compartilhar" o comprovante vindo do WhatsApp ou do banco (Android). M/G
33. ★ Tela "Hoje": quem vence hoje, quem atrasou, vistorias marcadas. M
34. ★ "Ligar" e "Abrir no mapa" nas páginas do inquilino, fiador e imóvel. P
35. Atalhos ao segurar o ícone (Boletos em aberto, Buscar, Painel). P
36. Número de pendências no ícone do aplicativo. P
37. Barra de botões no pé da tela, para usar com uma mão. M
38. Visualizador de PDF com aumentar e diminuir nítido. P/M
39. Anexos abertos nos últimos 7 dias abrem sem internet no celular (apagados ao Sair). M
40. Rascunho guardado em outros formulários longos (solicitação, fiador, notificação, saída). M

## Nota fiscal nacional (antes de ligar)
41. ★ Aviso "PC sem o certificado da JCK" ou "PC desligado desde 06/01 18h12" na tela da nota. P
42. ★ Filas da nuvem sem ler todos os pedidos a cada minuto (passaria do plano grátis em ~4 meses). M
43. ★ Não emitir nota de pagamento anterior a 01/01/2027. P
44. "Emitir as notas do mês" em lote, com a lista conferida antes. M
45. ★ Alertas no Painel: NF paga sem nota há 2 dias, nota recusada, nota a confirmar. P
46. Hora da emissão posta pelo PC (relógio do celular adiantado faz o governo recusar). P
47. Conferir a nota contra o modelo oficial do governo no teste automático. M
48. Versão do modelo da nota fácil de trocar, com aviso quando o governo mudar. P
49. Rua e número em campos separados no imóvel (hoje "Av. Sete de Setembro, 1.500 - fundos" vira "S/N"). P/M
50. Conferir o dígito do CIB (quando o governo publicar o cálculo). P
51. Contador da nota pelo CNPJ da empresa (empresa cadastrada de novo não volta a 1). P
52. ★ Mandar a nota ao inquilino por e-mail, com o PDF e o link do governo. P
53. Fechamento do mês para o contador: .zip com as notas e planilha do imposto. P/M
54. Roteiro de 5 notas de teste no governo, para o dia em que o certificado estiver no PC. P
55. Número da nota dado pela nuvem na hora de pôr na fila. M

## Nuvem e e-mails
56. Agendar e-mail sem mandar dois quando a pessoa clica duas vezes com sinal fraco. P
57. ★ "Voltar para este dia" mostra o que se perde ("14 NFs feitas depois de 01/12 somem"). P
58. Backup diário leva também a lista dos e-mails agendados. P
59. Atualização do programa do PC conferida por assinatura própria. M
60. E-mail que falhou não gasta o limite de 150 por dia. P
61. Faixa "3 mudanças esperando desde ontem 18h" no aparelho que ficou sem internet. P
62. Conflitos de outra aba aparecem sem recarregar. P
63. Mudança de outro aparelho sem baixar tudo, também em registro antigo. M
64. Cópia aberta no Windows: "Contrato.pdf" e "contrato.pdf" não se confundem. P

## Segurança
65. Só o computador que tem o certificado grava nas filas. M
66. Conferir a assinatura de verdade antes de mandar ao inquilino. M/G
67. Todo arquivo que a nuvem devolve sai "só para baixar". P
68. ★ Aviso ao e-mail antigo quando o link de contatos troca o e-mail ou celular (golpe do boleto). P
69. Uma leitura com limite para todos os links públicos. P
70. Fila da assinatura só aceita documentos do sistema (o resto pede o administrador). P/M
71. Limite de pedidos por endereço de internet nas páginas públicas. P
72. Situação do certificado guardada por computador (dois PCs não se sobrescrevem). P

## Rapidez e dados
73. Calendário do Painel sem refazer o fechamento do mês. P
74. Teste automático de rapidez com banco grande. P
75. Gerar boletos e numerar NFs mais rápido em banco grande. P
76. Tamanho dos dados (Sistema) só no botão "Medir": 0,6 s a menos ao abrir. P
77. Prévia do Desfazer sem copiar o banco inteiro: 0,9 s a menos. P
78. Histórico com mais de 2 anos guardado à parte (hoje 63% do banco). G
79. Excluir contrato com a mesma barreira da tela (não deixa o novo titular solto). P
80. Fila de NF mais rápida com muitos pagamentos. P
81. Excluir boleto sem guardar a imagem do Pix no histórico. P

## Testes internos (não aparecem na tela)
82. Conferência "nada se perde" no kit de teste (o dinheiro de cada contrato fecha em zero). M
83. Teste das regras configuráveis nas duas opções. M
