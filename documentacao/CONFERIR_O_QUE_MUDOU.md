# Conferir o que mudou (18/11 a 27/11/2026)

Lista de 24/11/2026 (pedido C3): tudo o que mudou no sistema desde 18/11 (PRs #318 em diante) e que você ainda não conferiu, **tela por tela**. Para cada item: onde clicar, o que fazer e o que deve aparecer. Marque `[x]` no que conferir e mande ao Claude o que não bater (com a tela e o valor que apareceu).

**Antes de começar:**
- Use um **contrato e um inquilino de teste** (CPF de teste 529.982.247-25), com o seu próprio e-mail e celular. Nunca mande nada "a todos" sem antes testar com o de teste.
- Confira no **computador** e no **celular**. Se a tela parecer antiga, feche e abra o aplicativo de novo (ele baixa a versão nova).
- Se um passo pedir algo que não dá para desfazer (enviar e-mail, gerar boleto no banco), pare e pergunte ao Claude.

**Atualizada em 06/12/2026:** entrou a **Parte 3** (PRs #365 a #449, 24/11 a 27/11), no fim.

**Por onde começar (o mais importante):** 1) Boletos (parte 2: vários ajustes no mesmo boleto e seguro no boleto alterado à mão); 2) as páginas novas de Sistema; 3) certificado e assinatura; 4) o resto, na ordem que quiser.

O que mudou e por quê está em `HISTORICO_DO_SISTEMA.md`.

## Parte 1: mudanças de 18/11 a 21/11/2026 (PRs #318 a #340)

Ficaram de fora: as PRs só de documentação (#327, #328, #333, #334, #335) e a #325 (data de conclusão da solicitação), que você já conferiu em 19/11. Dos mutirões de 19–20/11 (#329 a #332), entram só as mudanças que aparecem na tela.

⚠ Fontes discordam: a lista de pendências (item 4c) diz que o aviso do backup seguro da empresa (#319) aparece em "Dados e backup". No sistema de hoje, o aviso "Backup seguro parado" aparece no **Painel**. A página Sistema → Backup seguro mostra só a data da última cópia.

### Painel (como chegar: Menu → Painel)
- [ ] **Aviso do backup seguro vale para a empresa toda, não para cada computador** (PR #319, 18/11/2026)
  - Onde clicar: abra o sistema num computador ou celular que não faz o backup e olhe o Painel. Depois vá em Menu → Sistema → caixa "Backup seguro (só administrador)" → Backup seguro.
  - O que fazer: deixe o computador do backup ligado e abra o sistema no celular.
  - O que deve aparecer: no celular, o Painel **não** pede para ligar o backup. Se nenhum computador fizer cópia por mais de 3 dias, aparece "Backup seguro parado: a última cópia foi em 14/11/2026, 15:02 (nome do computador)…", com os botões "Ligar neste computador" e "Não avisar desta vez". Na página Backup seguro aparece "Backup seguro da empresa: última cópia em …".
- [ ] **"Adiar" um alerta que já foi adiado antes não dá mais erro** (PR #330, 20/11/2026, mutirão)
  - Onde clicar: num alerta do Painel, no botão de adiar.
  - O que fazer: adie um alerta. Quando ele voltar, adie de novo.
  - O que deve aparecer: o aviso "Alerta adiado: volta em …" e o alerta indo para a lista dos adiados. Antes aparecia um erro estranho ("iso.slice is not a function").
- [ ] **Botão "Desligar" do alerta "Incluir caução e anexar comprovante" funciona** (PR #330, 20/11/2026, mutirão)
  - Onde clicar: no Painel, no alerta da caução de um contrato de teste, botão "Desligar".
  - O que deve aparecer: o alerta some. Antes aparecia "Tipo de alerta desconhecido."

### Inquilinos → Comunicações (como chegar: Menu → Inquilinos → aba "Comunicações")
- [ ] **Aba nova "Comunicações" com o comunicado de contatos** (PR #320, 18/11/2026)
  - Onde clicar: "Novo comunicado a todos" → escolha o modelo "Atualização de contatos e novo e-mail da empresa" → Criar.
  - O que fazer: antes de mandar a todos, use um **inquilino de teste com o seu e-mail e o seu celular**. Clique em "Ver como o inquilino vê". Depois, só na linha do inquilino de teste, clique em "E-mail" e abra o link no celular. Peça o código, confirme, marque "Li e concordo" e assine com o dedo. Volte e clique em "Atualizar situação".
  - O que deve aparecer: o e-mail chega com a logo. A página mostra as duas empresas, o CNPJ e o aviso "a conta e o Pix não mudam". Depois de "Atualizar situação", o e-mail e o celular novos aparecem no cadastro do inquilino de teste. Os botões "✉ Enviar e-mail a todos", "WhatsApp a todos" e "Lembrar quem falta" só devem ser usados depois desse teste.
- [ ] **Comunicado vai também ao inquilino solidário e ao representante da empresa** (PR #339, 21/11/2026)
  - Onde clicar: "Novo comunicado a todos" (antes de criar).
  - O que fazer: leia a linha "Vai para … pessoa(s)".
  - O que deve aparecer: a contagem separa inquilinos, solidários, representantes e fiadores. Ex.: "Vai para 12 pessoa(s): 8 inquilino(s), 1 solidário(s)…". Na lista aparecem "(inquilino solidário)" e "(representante da empresa)". Quando o solidário confirma, muda o contato **dele**, e não o do inquilino.
- [ ] **Gerar novo link e excluir um comunicado com erro** (PR #329, 20/11/2026, mutirão)
  - Onde clicar: no comunicado, na linha de uma pessoa, use "Gerar novo link" ou "Desligar o link". No comunicado ainda não enviado, use "Excluir comunicado".
  - O que fazer: com o inquilino de teste, gere um link novo.
  - O que deve aparecer: o link antigo para de valer e o novo funciona, mesmo que o antigo tivesse travado em "códigos demais". Um comunicado criado com erro e ainda não enviado pode ser excluído.
- [ ] **Solicitações e Notificações saíram da lista de Inquilinos e ficaram só aqui** (PR #323, 19/11/2026)
  - Onde clicar: Menu → Inquilinos (aba "Lista") e depois a aba "Comunicações".
  - O que deve aparecer: na Lista, esses dois botões não aparecem mais. Em Comunicações aparecem os botões "Solicitações (2)", "Notificações (3 · 1 com prazo vencido)" e "Modelos". Os números são de exemplo.

### Solicitações dos inquilinos (como chegar: Menu → Inquilinos → Comunicações → Solicitações)
- [ ] **O filtro pela situação voltou a funcionar** (PR #326, 19/11/2026)
  - Onde clicar: nos botões de situação acima da lista (abertas, em andamento, concluídas).
  - O que fazer: tenha uma solicitação aberta e uma concluída e clique em "abertas".
  - O que deve aparecer: só as abertas. Antes, o botão mostrava todas.
- [ ] **O botão tem nome novo: "Nova solicitação do inquilino"** (PR #338, 21/11/2026)
  - Onde clicar: no alto da página.
  - O que deve aparecer: "Nova solicitação do inquilino", para não confundir com o pedido de reserva.
- [ ] **Uma solicitação concluída pode ser reaberta** (PR #329, 20/11/2026, mutirão)
  - O que fazer: abra uma solicitação "Concluída" de teste, troque para "Aberta" e salve.
  - O que deve aparecer: ela continua "Aberta". Antes, voltava sozinha para "Concluída" por causa da data de conclusão.

### Fichas: pedido de reserva (como chegar: Menu → Inquilinos → caixa das fichas em análise)
- [ ] **O inquilino novo começa pelo "Novo pedido de reserva", com um formulário curto** (PRs #324, 19/11/2026, e #338, 21/11/2026)
  - Onde clicar: "Novo pedido de reserva".
  - O que fazer: preencha o imóvel, o contato "Inquilino Teste" com o seu e-mail, aluguel de R$ 1.800,00 e vencimento no dia 10. Salve.
  - O que deve aparecer: o título "Novo pedido de reserva", a parte "Pedido de reserva" e o campo "Pedido recebido em". O formulário exige e-mail ou telefone. Depois de salvar, abre a página da ficha, de onde sai o link para a pessoa preencher o resto.
- [ ] **Uma ficha com reserva recebida não pode ser excluída** (PR #330, 20/11/2026, mutirão)
  - O que fazer: numa ficha de teste com reserva de R$ 500,00 registrada e ainda não devolvida, tente excluir a ficha.
  - O que deve aparecer: "Esta ficha tem reserva de R$ 500,00 recebida e não devolvida: registre a devolução da reserva antes de excluir."
- [ ] **A ficha pela internet recusa CPF inválido** (PR #329, 20/11/2026, mutirão)
  - O que fazer: no link da ficha de teste, digite o CPF 111.111.111-11. Depois digite 529.982.247-25.
  - O que deve aparecer: o primeiro é recusado. O segundo é aceito e fica formatado.

### Regras do sistema e regras especiais (como chegar: Menu → Sistema → botão "Regras do sistema")
- [ ] **Regras especiais para alguns contratos** (PR #322, 19/11/2026)
  - Onde clicar: no quadro "Regras especiais (para alguns contratos)", crie uma "Regra especial A" com o proporcional pelos dias reais do mês. Depois, num contrato de teste, vá em Editar → campo "Regras deste contrato" → "Regra especial A".
  - O que fazer: use um contrato de teste com aluguel de R$ 1.800,00 e entrada em 15/02/2027. Gere o boleto de 02/2027.
  - O que deve aparecer: na página do contrato, o selo "Regras: Regra especial A". O boleto sai com R$ 900,00 (14/28). Com "Regras do sistema", sairia R$ 960,00 (16/30).

### E-mails de cada etapa (como chegar: Menu → Sistema → Comunicação E-mail → Modelos de e-mail)
- [ ] **E-mails mais curtos** (PR #321, 18/11/2026)
  - O que fazer: abra um modelo (ex.: o do contrato assinado) e mande um e-mail de teste para você mesmo.
  - O que deve aparecer: um texto mais curto, mas ainda com os prazos, a multa e os juros, os 5 dias úteis e as ressalvas. Um modelo que você editou antes continua com o seu texto até você clicar em "Voltar ao padrão".
- [ ] **O e-mail do contrato assinado só fala da caução recebida se ela foi registrada** (PR #329, 20/11/2026, mutirão)
  - O que fazer: num contrato de teste com caução de R$ 4.860,00 ainda sem depósito, abra o e-mail do contrato assinado.
  - O que deve aparecer: o e-mail não diz "Recebemos também a caução de R$ 4.860,00". Essa frase só aparece depois que o depósito é registrado.

### Página do inquilino (como chegar: Menu → Inquilinos → clicar no nome)
- [ ] **A coluna NF mostra as duas NFs do boleto, uma de cada empresa** (PR #340, 21/11/2026)
  - Onde clicar: na tabela de boletos, coluna NF.
  - O que fazer: abra um inquilino cujo aluguel sai em NF da ANK e da JCK.
  - O que deve aparecer: "Nº 0077 ANK R$ 609,25" e "Nº 0077 JCK R$ 609,25", e cada um abre a sua NF. Com uma empresa só, aparece só "Nº 0077".
- [ ] **O seguro contra incêndio não tem mais a opção "Não tem"** (PR #331, 20/11/2026)
  - Onde clicar: Editar o contrato → campo do seguro contra incêndio.
  - O que deve aparecer: só "Por conta do inquilino" e "Incluso no aluguel". Um contrato antigo que estava "Não tem" ganha o alerta "O seguro contra incêndio é obrigatório e este contrato está como 'Não tem'…".
- [ ] **O modelo "Não residencial (comercial)" gera o contrato comercial** (PR #330, 20/11/2026, mutirão)
  - Onde clicar: "Gerar contrato" → modelo "Não residencial".
  - O que fazer: use um contrato de teste de empresa (CNPJ 11.222.333/0001-81).
  - O que deve aparecer: o título "CONTRATO DE LOCAÇÃO NÃO RESIDENCIAL". Antes saía o residencial. No contrato sem fiador, a frase sai "O LOCATÁRIO aceita como válidas…", e não mais "aceitam" (essa correção veio na PR #329).
- [ ] **Boleto do saldo do cálculo final** (PRs #331 e #332, 20/11/2026)
  - Onde clicar: no cálculo final da saída de um inquilino de teste que ficou devendo, clique em "Gerar boleto do saldo (R$ 300,00)".
  - O que fazer: gere o boleto com vencimento em 30/11/2026 e registre o pagamento em 20/12/2026.
  - O que deve aparecer: o boleto sai sem NF. Pago com atraso, ele tem a multa e os juros do contrato (ex.: R$ 300,00 + R$ 30,00 de multa + juros). Ao confirmar o pagamento, a etapa "saldo cobrado" fica marcada sozinha. Ao desfazer o cálculo, o boleto em aberto é apagado. Se ele já foi pago, o sistema não deixa desfazer.
- [ ] **"Desfazer a saída" deixa a próxima saída começar do zero** (PR #330, 20/11/2026, mutirão)
  - Onde clicar: no quadro da saída, "Desfazer a saída".
  - O que fazer: num inquilino de teste com a vistoria de saída marcada, desfaça a saída e informe uma saída nova.
  - O que deve aparecer: o roteiro da saída nova não traz a vistoria marcada nem o termo das chaves da saída anterior.
- [ ] **Um contrato com boleto no banco ou ligado ao extrato não pode ser excluído** (PR #330, 20/11/2026, mutirão)
  - O que fazer: tente excluir um contrato de teste com um boleto ligado ao extrato.
  - O que deve aparecer: "Este contrato tem boletos ligados ao extrato: desfaça o destino das movimentações na tela Banco antes." Com um boleto emitido no C6 e em aberto, aparece "Cancele no banco antes de excluir". Se o contrato passou para um novo titular, aparece "exclua antes o contrato do novo titular".

### Troca de titular (como chegar: página do inquilino → termo aditivo de troca de inquilino)
- [ ] **A troca no meio do mês fecha sempre 30/30** (PR #337, 21/11/2026)
  - O que fazer: num contrato de teste com aluguel de R$ 1.800,00, faça a troca em 28/02/2027.
  - O que deve aparecer: o titular anterior paga 27/30 (R$ 1.620,00) e o novo paga 3/30 (R$ 180,00). Antes, o novo pagava 1/30. Com a troca em 31/03, o novo não tem boleto de março e o Fechamento não reclama da falta.
- [ ] **Na declaração do IR, cada titular declara só o que pagou** (PR #336, 21/11/2026)
  - O que fazer: abra a declaração anual de aluguéis do novo titular de uma troca de teste (o anterior pagou de janeiro a junho e o novo, de julho a dezembro).
  - O que deve aparecer: a declaração do novo titular tem só de julho a dezembro. Na renovação da mesma pessoa (mesmo CPF), continua somando o contrato anterior.

### Boletos (como chegar: Menu → Boletos)
- [ ] **Não existe mais pagamento em parte: valor menor é recusado** (PR #330, 20/11/2026, mutirão)
  - Onde clicar: abra um boleto de teste de R$ 2.700,00 → registrar o pagamento.
  - O que fazer: digite R$ 2.000,00. Depois digite R$ 2.700,00.
  - O que deve aparecer: com R$ 2.000,00, aparece "O valor recebido (R$ 2.000,00) é menor que o devido (R$ 2.700,00). Não existe pagamento em parte: o boleto continua em aberto…" e nada é salvo. Com R$ 2.700,00, o pagamento é aceito. Valor zero ou negativo também é recusado.
- [ ] **O complemento da caução só aceita o valor exato** (PR #330, 20/11/2026, mutirão)
  - O que fazer: num complemento de caução de teste de R$ 81,00, registre R$ 10,00.
  - O que deve aparecer: "O complemento da caução só é pago pelo valor exato do boleto (R$ 81,00); entrou R$ 10,00. Nada foi salvo."
- [ ] **A busca não dá mais o aviso falso de "contratos sem boleto"** (PR #330, 20/11/2026, mutirão)
  - O que fazer: num mês com todos os boletos gerados, digite o nome de um inquilino na busca.
  - O que deve aparecer: só o boleto dele, sem o aviso amarelo "7 contratos ainda sem boleto neste mês".
- [ ] **A troca de titular que espera o termo tem um aviso próprio** (PR #330, 20/11/2026, mutirão)
  - O que deve aparecer: "Pedro Teste: falta anexar o termo da troca de titular assinado…", com o link para o contrato. O botão "Gerar boletos", que gerava 0 boletos, não aparece para esse caso.
- [ ] **O boleto pago com NF de R$ 0,00 aparece como "sem NF"** (PR #330, 20/11/2026, mutirão)
  - O que fazer: veja um boleto de mês de carência que só cobrou IPTU e seguro e já foi pago.
  - O que deve aparecer: "sem NF", e não "aguardando nº". Ele também não entra mais na conta do botão "Pagos ainda sem NF".
- [ ] **"Excluir boletos selecionados" diz os meses certos** (PR #330, 20/11/2026, mutirão)
  - O que fazer: em "Em aberto", marque boletos de meses diferentes e clique no botão.
  - O que deve aparecer: a pergunta cita os meses dos boletos marcados, e não só "de 10/2026".
- [ ] **"Alterar valores" pergunta antes de salvar um valor estranho** (PR #329, 20/11/2026, mutirão)
  - O que fazer: num boleto de teste de R$ 1.800,00, ponha um desconto de R$ 2.000,00. Depois tente uma multa de 50%.
  - O que deve aparecer: o desconto maior que o aluguel é recusado. A multa alta abre a janela "Confira antes de salvar", com os botões "Salvar assim mesmo" e "Voltar e corrigir".

### Imóvel → IPTU (como chegar: Menu → Imóveis → clicar no imóvel → parte do IPTU)
- [ ] **O IPTU com parcela arredondada mostra a guia real e a sobra** (PR #331, 20/11/2026)
  - O que fazer: num imóvel de teste, lance um IPTU de R$ 2.125,37 em 10 parcelas, com "Valor fixo cobrado por parcela" de R$ 213,00.
  - O que deve aparecer: a guia com o valor real (R$ 2.125,37, e não R$ 2.130,00). Na sua parte aparece "sobra … (arredondamento da parcela)". Em Financeiro → Resultados, a sobra de R$ 4,63 diminui o seu custo de IPTU.

### Contas pagas por nós (como chegar: Menu → Financeiro → Contas do imóvel → escolher o imóvel)
- [ ] **O administrador corrige uma conta paga pelo banco que foi lançada errada** (PR #331, 20/11/2026)
  - Onde clicar: numa conta com a marca "pelo banco", botão "Corrigir".
  - O que fazer: troque o valor, o mês ou o imóvel e clique em "Salvar a correção".
  - O que deve aparecer: muda só o lançamento, que é o que entra nos Resultados. A janela avisa que o pagamento feito no banco continua como foi.

### Sistema (como chegar: Menu → Sistema)
- [ ] **O Histórico mostra os valores em reais e os nomes dos campos** (PR #329, 20/11/2026, mutirão)
  - Onde clicar: Histórico.
  - O que fazer: mude o aluguel de um contrato de teste de R$ 1.800,00 para R$ 1.900,00 e abra o Histórico.
  - O que deve aparecer: o aluguel passando de R$ 1.800,00 para R$ 1.900,00, com o nome do campo como no formulário e as datas em dia/mês/ano. Antes aparecia "aluguel_inicial: 180000 → 190000". Os Conflitos da nuvem também aparecem assim.
- [ ] **A planilha de todos os dados mostra os valores em reais** (PR #329, 20/11/2026, mutirão)
  - Onde clicar: caixa "Exportar tudo em ZIP" → "Baixar todos os dados em planilha e PDF".
  - O que deve aparecer: a dívida do acordo e os valores do FCI em reais (ex.: R$ 12.567,36). Antes saía 1256736.
- [ ] **Página pública de privacidade** (PR #318, 18/11/2026)
  - O que fazer: abra no navegador o endereço ficha.ankjck.com.br/privacidade.
  - O que deve aparecer: a política de privacidade. Ela diz que o sistema só envia e-mails, não lê a caixa de entrada e não repassa dados.

### No celular (como chegar: abra o aplicativo no celular)
- [ ] **O PDF baixado pelo celular sai igual ao do computador** (PR #330, 20/11/2026, mutirão)
  - O que fazer: no celular, baixe em PDF a carta de reajuste e o contrato de um inquilino de teste.
  - O que deve aparecer: a carta com letra normal e com o valor novo do aluguel. O contrato com cerca de 7 folhas, e não 24 a 36.
- [ ] **O aviso "Salvo." aparece onde você está olhando** (PR #329, 20/11/2026, mutirão)
  - O que fazer: role até o fim de um formulário comprido e salve.
  - O que deve aparecer: o aviso verde preso no alto da tela, visível sem precisar subir a página.

### Vistoria de entrada (como chegar: página do inquilino → Vistoria de entrada → imprimir)
- [ ] **O prazo para reclamar da vistoria é de 5 dias úteis** (PR #329, 20/11/2026, mutirão)
  - O que deve aparecer: no texto da vistoria, "5 (cinco) dias úteis", o mesmo prazo do contrato e do e-mail. Antes dizia "3 (três) dias".

---

## Parte 2: mudanças de 20/11 a 24/11/2026 (PRs #334 e #341 a #364)

Datas no horário de Brasília (algumas PRs entraram à noite e aparecem no GitHub com o dia seguinte).
Ficaram de fora as PRs só de documentação (#348, #350, #356, #362, #363) e a conferência no validar.iti.gov.br, que você já fez (anotado em 24/11: "Funcionou").

⚠ Fontes discordam: o "COMECE POR AQUI" de `PENDENCIAS_DO_DONO.md` (22/11) ainda manda "Ligar a assinatura" e "conferir em validar.iti.gov.br" (item 2), mas os pedidos de 24/11 (item C1) dizem que isso já funcionou e foi conferido. Aqui só ficam os outros pontos da assinatura.

### Sistema, página principal (como chegar: Menu → Sistema)
- [ ] **"Dados e backup" passou a se chamar "Sistema", com botões das páginas no alto** (PR #358, 22/11/2026)
  - Onde clicar: Menu → Sistema.
  - O que fazer: olhe a fileira de botões no alto. Abra um favorito antigo (se tiver) da antiga "Dados e backup".
  - O que deve aparecer: título "Sistema" e os botões Empresas, Banco, Comunicação E-mail, Modelos de documentos, LGPD (estes cinco só para o administrador; Banco e LGPD somem para os outros), Regras do sistema, Histórico de alterações e "Teste dos PDFs (temporário)". O backup seguro, os dados e o arquivo impresso continuam nesta página. O menu "Banco" (extrato) continua igual.
- [ ] **Página temporária "Teste dos PDFs"** (PR #334, 20/11/2026; recibo da devolução da garantia entrou nela pela PR #351)
  - Onde clicar: Menu → Sistema → **Teste dos PDFs (temporário)**.
  - O que fazer: no computador e no celular Android, use "Abrir" em cada linha (abre a página do documento, com Imprimir e Baixar PDF) e o botão ao lado (baixa o PDF igual ao que vai no e-mail). Anote os textos que quer mudar.
  - O que deve aparecer: título "Teste dos PDFs (página temporária)", os PDFs separados por assunto, cada um com o registro usado (ex.: o inquilino de teste). Todos devem baixar sem erro e com o texto inteiro. Depois que você conferir, o Claude apaga essa página.

### Sistema → Empresas: certificado digital (como chegar: Menu → Sistema → Empresas → caixa "Certificado digital da empresa")
- [ ] **A caixa mostra o certificado anexado e quantos dias faltam para vencer** (PR #360, 22/11/2026)
  - Onde clicar: Sistema → Empresas, role até "Certificado digital da empresa". Confira no computador e no celular.
  - O que fazer: só ler a faixa colorida da caixa.
  - O que deve aparecer: algo como "Anexado: ANK …, válido até 02/01/2027 (faltam N dias), no computador …, desde 22/11/2026". Se ainda disser que o programa do PC está desatualizado, veja o item seguinte.
- [ ] **Aviso de programa do PC desatualizado** (PR #361, 22/11/2026)
  - Onde clicar: a mesma caixa.
  - O que fazer: se o programa do PC ainda for o antigo, deixe o computador ligado por 1 hora (ou reinicie).
  - O que deve aparecer: antes de trocar, "O programa do PC … está desatualizado e ainda não sabe mostrar o certificado aqui. Ele se atualiza sozinho em até 1 hora (ou ao reiniciar o computador)". Depois de trocar, o texto do item anterior.
- [ ] **Ligar e desligar a assinatura ficam aqui, não mais em Regras do sistema** (PR #359, 22/11/2026)
  - Onde clicar: na mesma caixa, parte "Assinatura digital dos recibos e termos".
  - O que fazer: veja a etiqueta "ligada". Depois abra Sistema → Regras do sistema, clique em salvar sem mudar nada e volte a Empresas.
  - O que deve aparecer: o botão "Desligar a assinatura digital" (porque está ligada), com a explicação, a consequência e a lei. Em Regras do sistema a assinatura não aparece mais, e salvar as regras **não** desliga a assinatura (continua "ligada").
- [ ] **Botões "Anexar ou trocar o certificado" e "Remover o certificado"** (PRs #357 e #360, 22/11/2026)
  - Onde clicar: na caixa, só no computador com Windows que assina (no celular aparece só o aviso para abrir no computador).
  - O que fazer: só confira que os dois botões aparecem. **Não remova o certificado de verdade**: remover apaga o certificado do computador e desliga a assinatura junto. Se quiser testar, faça só quando for trocar o certificado (ex.: na renovação).
  - O que deve aparecer: no celular, "Para anexar, trocar ou remover, abra esta tela no computador com Windows que assina".
- [ ] **Aviso de renovação do certificado** (PR #360, 22/11/2026)
  - Onde clicar: a caixa do certificado e o Painel (como administrador).
  - O que fazer: a partir de 03/12/2026 (30 dias antes de 02/01/2027), abrir as duas telas.
  - O que deve aparecer: "vence em 02/01/2027 (faltam 30 dias): renove…", na caixa e no Painel; depois de vencido, em vermelho.

### Sistema → Banco (como chegar: Menu → Sistema → Banco) — só administrador
- [ ] **Página nova com a configuração do banco** (PR #358, 22/11/2026)
  - Onde clicar: Sistema → Banco.
  - O que fazer: role a página inteira. Depois entre com um usuário operador de teste e tente abrir a mesma página.
  - O que deve aparecer: título "Banco (configuração)", botão "Ver extrato e movimentações", e as caixas "Banco (C6) — boleto com Pix", "Emissão de boletos no banco (C6)" (saiu de Empresas) e "Banco: conciliação e pagamentos". Para o operador: "Só o administrador vê esta página."

### Sistema → Comunicação E-mail (como chegar: Menu → Sistema → Comunicação E-mail)
- [ ] **Gmail e modelos de e-mail numa página só** (PR #358, 22/11/2026)
  - Onde clicar: Sistema → Comunicação E-mail.
  - O que fazer: confira que o Gmail continua ligado (a conta da empresa) e abra um modelo de e-mail.
  - O que deve aparecer: caixa "E-mail pelo Gmail" com a conta ligada e o botão Desconectar; caixa "Modelos de e-mail". Não clique em Desconectar.

### Sistema → Modelos de documentos (como chegar: Menu → Sistema → Modelos de documentos)
- [ ] **Modelos de contrato, termos aditivos e Excel da NF juntos** (PR #358, 22/11/2026)
  - Onde clicar: Sistema → Modelos de documentos.
  - O que fazer: clique em "Ver e editar os modelos de contrato" e volte; depois "Ver e editar os termos aditivos".
  - O que deve aparecer: as três caixas "Modelos de contrato", "Termos aditivos" e "Modelo Excel da NF" (com "Usando o modelo padrão do sistema" ou "Modelo próprio").

### Sistema → LGPD (como chegar: Menu → Sistema → LGPD) — só administrador
- [ ] **Dados de uma pessoa e pessoas com mais de 10 anos** (PR #358, 22/11/2026)
  - Onde clicar: Sistema → LGPD → "Dados de uma pessoa".
  - O que fazer: busque pelo CPF de teste 529.982.247-25 (ou de um inquilino de teste). Não use "apagar tudo".
  - O que deve aparecer: onde a pessoa aparece no sistema e o arquivo com os dados dela. O outro botão é "Pessoas com mais de 10 anos do fim do contrato".

### Página de um recibo ou termo: assinatura digital (como chegar: Menu → Inquilinos → inquilino de teste → link "🧾 Recibo …", ex. "Recibo da caução")
- [ ] **Caixa "Assinatura digital da empresa" em cada recibo, termo e notificação** (PRs #354 e #355, 21/11/2026)
  - Onde clicar: na página do recibo, caixa "Assinatura digital da empresa" → **Enviar para assinar**; depois de 1 a 2 minutos, **Atualizar**.
  - O que fazer: use um inquilino de teste. Confira também o botão **Tirar da fila** enquanto espera (e mande de novo).
  - O que deve aparecer: primeiro "Aguardando a assinatura do PC (enviado em …)"; com o PC desligado há mais de 10 minutos, o aviso para ligar o computador; depois "Assinado digitalmente em …", com **Baixar PDF assinado** e **✉ Enviar ao inquilino**. O "Baixar PDF" de cima continua saindo sem assinatura (é só para conferir). A ficha cadastral não tem essa caixa (quem assina é a pessoa).
- [ ] **PDF assinado guardado na pasta do inquilino** (PR #354, 21/11/2026)
  - Onde clicar: **Baixar PDF assinado**.
  - O que fazer: depois de baixar, abra os arquivos do inquilino de teste.
  - O que deve aparecer: o PDF baixado tem a página final "Assinatura digital", e uma cópia aparece na pasta do inquilino.
- [ ] **O e-mail da etapa só leva o recibo assinado** (PR #354, 21/11/2026)
  - Onde clicar: **✉ Enviar ao inquilino** (ou o botão de e-mail da etapa na página do inquilino).
  - O que fazer: mande para o seu próprio e-mail, num inquilino de teste. Teste também um recibo que ainda não foi enviado para assinar.
  - O que deve aparecer: no assinado, o anexo é o PDF com a página "Assinatura digital". No não assinado, o envio para e diz: abra o recibo e use "Enviar para assinar", ou desmarque esse anexo. Nada foi enviado.

### Painel (como chegar: Menu → Painel)
- [ ] **Aviso de documentos parados na fila da assinatura** (PR #354, 21/11/2026)
  - Onde clicar: Painel.
  - O que fazer: mande um recibo de teste para assinar com o PC desligado e abra o Painel depois de uns 10 minutos. Depois tire o recibo da fila.
  - O que deve aparecer: "1 documento está na fila para assinatura digital: ligue o PC com o certificado" (ou "X documentos estão…"). Se o PC der erro, o erro aparece também.

### Programa do PC (como chegar: Menu → Usuários → Aparelhos ligados)
- [ ] **O programa do PC se atualiza de hora em hora** (PR #361, 22/11/2026)
  - Onde clicar: Menu → Usuários → Aparelhos ligados, coluna "Programa".
  - O que fazer: compare a versão do computador com a data da última mudança (ex.: 24/11/2026). Se for antiga, espere 1 hora com o computador ligado.
  - O que deve aparecer: a versão mais nova em até 1 hora depois de cada mudança no sistema (antes só às 20h ou ao entrar no Windows).
  - (Não vale mais em 25/11: o texto já foi acertado.) ~~⚠ Fontes discordam: em Sistema → "Programa deste computador" o texto ainda diz que ele se atualiza "todo dia às 20h e ao entrar no Windows", mas desde a PR #361 é também de hora em hora. Só o texto está velho.~~

### Boletos: página de um boleto (como chegar: Menu → Boletos → clicar no boleto)
- [ ] **Vários ajustes no mesmo boleto** (PR #364, 24/11/2026)
  - Onde clicar: caixa "Ajuste deste mês" → escolha "Cobrança adicional (+)" ou "Ressarcimento (−)", valor e motivo → **Salvar ajuste**; os seguintes por **Acrescentar outro ajuste**; para tirar, **Tirar**.
  - O que fazer: num boleto de teste de R$ 1.800,00, lance + R$ 80,00 (chave extra), − R$ 150,00 (reforma) e − R$ 30,00 (acerto). Depois tire o de − R$ 150,00.
  - O que deve aparecer: uma linha para cada ajuste na caixa, no demonstrativo e na descrição do boleto. Com os três: R$ 1.700,00; depois de tirar o do meio: R$ 1.850,00.
- [ ] **Seguro entra no boleto mesmo depois de "Alterar valores"** (PR #364, 24/11/2026)
  - Onde clicar: no boleto, **Alterar valores**, mude só o IPTU e salve. Depois, na página do inquilino, caixa "Seguro obrigatório", lance a apólice com parcela neste mês (ex.: R$ 30,00).
  - O que fazer: volte ao boleto.
  - O que deve aparecer: "Valores digitados à mão (IPTU): ficam como estão; o resto continua sendo calculado pelo cadastro", e o seguro de R$ 30,00 já dentro do boleto. Nos boletos alterados à mão **antes** de 24/11, aparece "Não bate com o cadastro: seguro R$ … no cadastro e R$ … no boleto" quando não batem.
  - ⚠ Fontes discordam: `PENDENCIAS_DO_DONO.md` (24/11) ainda tem abertos os itens A1 (condomínio/ressarcimento que não entrava), A2 e A3; a PR #364 diz que corrigiu A2 e A3 e que, no teste, o ressarcimento do condomínio de R$ 45,00 entrou. Confira também um boleto com a caixa "Condomínio: taxas do proprietário (ressarcimento)" do inquilino.
- [ ] **Escolher se o ajuste do mês entra na NF** (PR #345, 21/11/2026)
  - Onde clicar: no boleto, **Alterar valores** → campo "O ajuste entra na NF".
  - O que fazer: boleto de teste de R$ 2.000,00 com ajuste de + R$ 300,00 e motivo "TV vendida junto"; marque o campo e registre o pagamento em dia. Repita outro boleto sem marcar (ex.: vidro quebrado).
  - O que deve aparecer: marcado, NF de R$ 2.300,00 com a observação "Inclui TV vendida junto: R$ 300,00". Desmarcado (padrão), NF de R$ 2.000,00 e "nem o ajuste do mês" no cálculo da NF. A marcação vale para o total dos ajustes do mês.
- [ ] **Pago a mais fica "a devolver" e botão "Devolvi"** (PR #346, 21/11/2026)
  - Onde clicar: no boleto, **Confirmar pagamento**, com valor maior; depois o botão **Devolvi R$ …** com a data.
  - O que fazer: boleto de teste de R$ 2.000,00, recebido R$ 2.100,00, deixando a NF no valor calculado.
  - O que deve aparecer: a janela "Valor diferente do previsto" com justificativa opcional; NF de R$ 2.000,00 e a faixa "Pago a mais: falta devolver R$ 100,00 ao inquilino". Depois de "Devolvi R$ 100,00": "Pago a mais e devolvido".

### Inquilinos: página do inquilino (como chegar: Menu → Inquilinos → clicar no inquilino)
- [ ] **Ao apagar um termo aditivo anexado, o sistema pergunta se ele valeu** (PR #347, 21/11/2026)
  - Onde clicar: caixa "Contrato, Vistoria, Termos e Aditivos" → "Termos aditivos" → o **×** do termo (ou o × só do arquivo).
  - O que fazer: **só num inquilino de teste.** Ex.: termo de troca do vencimento do dia 10 para o dia 15, anexado. Apague escolhendo "Não".
  - O que deve aparecer: a pergunta "Este termo valeu?" com "Não: é o arquivo errado ou falta a assinatura de alguém. A mudança é desfeita." e "Sim: foi assinado por todos. A mudança continua valendo". Com "Não", o vencimento e os boletos em aberto voltam ao dia 10 (os emitidos no banco e os alterados à mão ficam, com nota no Histórico). Com "Sim", pede mais uma confirmação e o vencimento fica no dia 15.
- [ ] **"Adiar ou mudar a data" da saída** (PR #349, 21/11/2026)
  - Onde clicar: caixa "Saída em …" → **Adiar ou mudar a data**.
  - O que fazer: **só num inquilino de teste**, aluguel de R$ 3.000,00, saída em 10/12/2026 e vistoria em 11/12/2026 às 10:00; mude a saída para 15/12/2026.
  - O que deve aparecer: janela "Adiar ou mudar a saída", e o aviso: boleto de 12/2026 recalculado R$ 1.000,00 → R$ 1.500,00 (15/30 dias); vistoria de saída em 16/12/2026, com o pedido de mandar o convite de novo. Se o cálculo final já estiver feito, pede para desfazê-lo antes.
- [ ] **Recibo da devolução da garantia para a pessoa assinar** (PR #351, 21/11/2026)
  - Onde clicar: caixa da garantia, depois de registrar a devolução (na troca de garantia: **Trocar garantia ou fiador**) → **🧾 Recibo da devolução para assinar (a pessoa assina que recebeu)**; ao lado, "Recibo assinado: anexar".
  - O que fazer: inquilino de teste com caução de R$ 3.150,00 trocada por fiador em 01/12/2026, devolvida em 05/12/2026 com a correção da poupança.
  - O que deve aparecer: "Recibo de devolução da caução", "Recebi de … em 05/12/2026 a importância de R$ 3.354,75 … em razão da troca da garantia (Caução por fiador)", tabela (depositado, correção, débitos, devolvido) e as duas assinaturas. Sem saldo para devolver, não há recibo. O assinado anexado aparece nos arquivos do contrato.

### Fichas em análise (como chegar: Menu → Inquilinos → Fichas em análise → abrir a ficha)
- [ ] **"Lembrar" mantém o link antigo e a mesma validade** (PR #343, 21/11/2026)
  - Onde clicar: na parte do link da pessoa, **Lembrar**.
  - O que fazer: numa ficha de teste com link gerado em 10/12/2026 (vale até 17/12/2026), use "Lembrar" em 12/12/2026. Abra o link antigo e o novo.
  - O que deve aparecer: os dois abrem e os dois vencem em 17/12/2026. Já **Gerar novo link** corta o antigo e começa outros 7 dias. Encerrar a ficha para todos os links.

### Contas pagas por nós (como chegar: Painel → Fechamento do mês → "Lançar: <imóvel>", ou Banco → link "contas pagas por nós" → escolher o imóvel)
- [ ] **O mês só troca no botão "Ir"** (PR #341, 21/11/2026)
  - Onde clicar: campo "Mês de referência" → **Ir**.
  - O que fazer: no iPhone, com 10/2026 aberto, gire o mês para 08/2026 sem tocar em "Ir"; depois toque em "Ir" e lance uma conta de teste.
  - O que deve aparecer: girar não troca a tela nem pergunta "Sair sem salvar?"; "Ir" abre 08/2026; o lançamento fica em 08/2026. Sem tocar em "Ir", "Lançar" grava no mês que está na tela.

### Anexos em PDF no celular (como chegar: qualquer tela com um PDF anexado, ex. o contrato assinado do inquilino)
- [ ] **PDF comprido abre sem travar no iPhone** (PR #342, 21/11/2026)
  - Onde clicar: tocar no anexo (ex.: contrato de 30 páginas).
  - O que fazer: role até o fim e volte; feche e abra de novo umas 3 vezes.
  - O que deve aparecer: a página não "pula" ao rolar, as páginas aparecem conforme chegam na tela e o celular não fica lento nem fecha o navegador.

### Qualquer tela: endereço digitado errado (como chegar: barra de endereço do navegador)
- [ ] **Aviso no alto quando o endereço tem um dado errado** (PR #344, 21/11/2026)
  - Onde clicar: digite no fim do endereço do site `#/cobrancas?comp=2026-13` (mês 13 não existe) e depois `#/novo/solicitacoes?contrato=999`.
  - O que fazer: pressione Enter em cada um.
  - O que deve aparecer: a tela abre normal, com a faixa "Endereço com dado errado: mês em formato errado. A tela abriu sem ele." e, no segundo, "inquilino nº 999 não existe". Os botões do próprio sistema nunca mostram esse aviso.


## Parte 3: mudanças de 24/11 a 27/11/2026 (PRs #365 a #449)

Datas no horário de Brasília (as PRs aceitas à noite aparecem no GitHub com o dia seguinte).
Ficaram de fora: as PRs só de documentação ou relatório (#366, #371, #375, #377, #383, #397, #402, #405, #410, #416, #423, #425, #427, #432, #434, #441), a #378 (fechada sem entrar; as decisões dela entraram pela #379), as do kit de teste (#426 e #431) e as limpezas internas sem nada na tela (#435, #436 e #437; da #437 fica só o teste do número da NF, em "NF").

**Por onde começar (o mais importante):** 1) **Boletos**: o PDF do boleto feito à mão no banco e o envio por e-mail, a descrição sem o "RS", a tarifa fora da multa e dos juros e o "Quitado pela reserva"; 2) **Troca de titular e saída**: o termo que "não valeu", a reserva de quem sai, a multa pela falta do aviso e a janela "Confira o que vai acontecer" do cálculo final; 3) **Fichas e reserva**: o termo de aceite da reserva e a ficha pela internet com "Já temos"; 4) **Comunicações**: as mensagens aos inquilinos e os e-mails agendados fora do horário comercial. Depois, o resto, na ordem que quiser.

⚠ Vários passos abaixo **mandam e-mail ou WhatsApp de verdade** (estão marcados com "envia de verdade"). Use sempre o inquilino de teste, com o seu próprio e-mail e celular.

### Boletos: página de um boleto (como chegar: Menu → Boletos → clicar no boleto)
- [ ] **Anexar o PDF do boleto feito à mão no banco e enviar por e-mail** (PRs #367 e #384, 24/11/2026)
  - Onde clicar: caixa "Boleto emitido no banco (PDF)" → anexar o PDF; depois, **Enviar boleto por e-mail**.
  - O que fazer: num boleto de teste de R$ 2.000,00, anexe um PDF qualquer e mande o e-mail para você mesmo (**envia de verdade**). Depois mude o valor do boleto (ex.: a bonificação ou um ajuste) e volte à página.
  - O que deve aparecer: o e-mail com o descritivo do boleto (com "R$"), o mês, o vencimento, o valor até o vencimento e o valor depois (com multa e juros), e o PDF anexado. Sem PDF, o botão só avisa. Depois da mudança no boleto, o aviso de "PDF desatualizado" (vale também para mudança de bonificação, multa ou juros) e o envio pergunta antes. O botão "Excluir" pergunta: "Este boleto foi emitido à mão no banco (PDF anexado) e continua valendo lá: cancele no banco antes."
- [ ] **Descrição do boleto sem o "RS" e cabendo nas 100 letras do C6** (PRs #368 e #382, 24/11/2026)
  - Onde clicar: caixa "Dados para emitir o boleto".
  - O que fazer: abra um boleto de teste com aluguel, bonificação, IPTU, seguro, tarifa e ressarcimento do condomínio.
  - O que deve aparecer: "ALUGUEL 2.000,00" em vez de "ALUGUEL RS2.000,00" (cerca de 98 letras). Se ainda passar de 100, o ressarcimento encurta ("RESSARC. COND.") e aparece o aviso "A descrição tem 110 letras e o C6 aceita 100: o banco corta as últimas 10". No e-mail do boleto continua "R$ 2.000,00".
- [ ] **Cada taxa do condomínio numa linha do demonstrativo** (PR #373, 24/11/2026)
  - O que fazer: abra um boleto com ressarcimento de duas taxas do condomínio de 10/2026.
  - O que deve aparecer: "Condomínio 10/2026" e, embaixo, uma linha por taxa (ex.: "Extraordinárias − R$ 353,18" e "Fundo de reserva − R$ 100,92").
- [ ] **A multa e os juros não incidem sobre a tarifa do boleto** (PR #411, 24/11/2026)
  - O que fazer: boleto de teste de R$ 1.900,00 + tarifa de R$ 8,50 (R$ 1.908,50), vencido em 10/12/2026, multa de 2% e juros de 1% ao mês; registre o pagamento em 20/12/2026.
  - O que deve aparecer: no demonstrativo, "sobre R$ 1.900,00: a tarifa do boleto não tem multa nem juros". Multa de R$ 38,00 (não R$ 38,17), juros de R$ 6,30, total R$ 1.952,80 e NF de R$ 1.944,30. Boletos já pagos e já emitidos no banco não mudam.
- [ ] **Seguro proporcional no mês da entrada e no da saída** (PR #379, 24/11/2026)
  - O que fazer: contrato de teste com parcela do seguro de R$ 30,00 e saída em 15/11; outro com entrada em 15/02/2027.
  - O que deve aparecer: R$ 15,00 de seguro no boleto da saída e R$ 16,00 (16/30) no da entrada. Na troca de titular, a parcela do mês continua inteira com quem tem a apólice.
- [ ] **Boleto quitado inteiro pela reserva** (PR #428, 25/11/2026)
  - O que fazer: contrato de teste com reserva de R$ 2.000,00 e boleto de R$ 1.800,00.
  - O que deve aparecer: o boleto fica "Quitado pela reserva" (não mais "Em aberto" com R$ 0,00) e os R$ 200,00 que sobram abatem o mês seguinte (R$ 1.600,00). A caixa diz em que dia a quitação será registrada sozinha (no vencimento, na primeira abertura do Painel, e a NF de R$ 1.800,00 vai para a fila). O botão "Registrar a quitação pela reserva" antecipa. Se a reserva cair para R$ 500,00, o boleto volta a "Em aberto" com R$ 1.300,00.
- [ ] **Os botões da 2ª via voltaram a funcionar** (PR #428, 25/11/2026)
  - Onde clicar: no boleto vencido, a 2ª via (e o lembrete).
  - O que fazer: clique em "Abrir e-mail", "WhatsApp" e "Copiar texto" (não precisa mandar).
  - O que deve aparecer: o e-mail e o WhatsApp abrem com o texto (o editado também), e "Copiar texto" copia. Antes os dois primeiros apontavam para "#" e o terceiro não fazia nada.
- [ ] **A página do boleto mostra "Pago" logo depois de confirmar um valor diferente** (PR #384, 24/11/2026)
  - O que fazer: boleto de teste de R$ 3.000,00, confirme o pagamento de R$ 3.100,00.
  - O que deve aparecer: a página já mostra "Pago" (antes continuava em aberto até recarregar).
- [ ] **Papel do boleto do saldo da saída fala da multa e dos juros** (PR #392, 24/11/2026)
  - O que fazer: abra um boleto do saldo do cálculo final de teste (R$ 300,00).
  - O que deve aparecer: "Após o vencimento: + multa de 10% + juros de 1% ao mês, pro rata dia" (antes dizia "sem multa e juros"). Pago em 20/12 com vencimento em 10/12: R$ 331,00.

### Boletos: lista do mês (como chegar: Menu → Boletos)
- [ ] **Selos do PDF do banco e do e-mail enviado** (PR #367, 24/11/2026)
  - O que deve aparecer: na linha do boleto de teste do item acima, "📎 PDF do banco" (amarelo se desatualizado) e "✉ enviado em dd/mm/aaaa".
- [ ] **"Conferir pagamentos no banco" abre no mês certo** (PR #386, 24/11/2026)
  - O que fazer: em Boletos de 01/2027 (aluguel de janeiro, vence em 10/02/2027), clique no botão.
  - O que deve aparecer: o Banco abre em 02/2027, o mês em que esses boletos vencem. Com vencimentos em meses diferentes, abre no mais comum e avisa os outros.
- [ ] **Texto do botão "Recalcular boletos em aberto"** (PR #384, 24/11/2026)
  - O que deve aparecer: "Nos boletos alterados à mão, os valores digitados ficam; o resto é recalculado."

### E-mails da régua (como chegar: Menu → Boletos → botão "E-mails da régua")
- [ ] **Lembretes da régua levam o PDF do boleto do banco** (PR #392, 24/11/2026)
  - O que fazer: boleto de teste com o PDF anexado e vencimento em 3 dias; abra a prévia do lembrete. Se quiser, mande para você mesmo (**envia de verdade**).
  - O que deve aparecer: "Anexos: boleto emitido no banco (arquivo.pdf)" em vez de "Sem anexo". Se o boleto mudou depois do PDF, o aviso aparece antes de abrir no Gmail ("Abrir o e-mail mesmo assim").
- [ ] **A cobrança de atraso começa pela tolerância das Regras do sistema** (PRs #391 e #398, 24/11/2026)
  - O que fazer: com a tolerância em 6 dias úteis, veja um boleto que vence na quinta 10/12/2026.
  - O que deve aparecer: o e-mail de atraso só fica pronto na segunda 21/12 (com 3, em 16/12). Se o contrato tiver regra especial com outro número, vale o dela.
- [ ] **Aba do Gmail bloqueada não tira o e-mail da lista** (PR #387, 24/11/2026)
  - O que deve aparecer: se o navegador bloquear a aba, "O navegador bloqueou a aba do Gmail…" e o e-mail continua na lista (antes saía como "Aberto no Gmail").

### NF (como chegar: Menu → NF)
- [ ] **NF do aluguel proporcional pago com atraso: uma linha e a conta nas observações** (PRs #394 e #403, 24/11/2026)
  - O que fazer: entrada de teste em 15/11/2026, aluguel de R$ 2.000,00 (R$ 1.800,00 em dia); pague o boleto de 16/30 com atraso.
  - O que deve aparecer: uma linha "1 × R$ 1.182,44" e nas observações "Aluguel proporcional 16/30 × R$ 2.000,00 = R$ 1.066,67 + multa e juros por atraso R$ 115,77 = R$ 1.182,44". Pago em dia continua "16/30 × R$ 1.800,00" = R$ 960,00. NF já numerada não muda.
- [ ] **A multa da notificação nunca entra na NF** (PR #384, 24/11/2026)
  - O que fazer: boleto de teste de R$ 1.800,00 com ajuste de + R$ 100,00 marcado "O ajuste entra na NF" e uma multa de notificação de R$ 1.500,00.
  - O que deve aparecer: NF de R$ 1.900,00 (antes saía R$ 3.400,00).
- [ ] **O número da NF continua andando** (PR #437, 25/11/2026)
  - O que fazer: emita uma NF de verdade (normal do mês).
  - O que deve aparecer: o número seguinte ao da última NF, como sempre.

### Banco (como chegar: Menu → Banco)
- [ ] **Tolerância em dias úteis e o mesmo número no botão e na sugestão** (PRs #391 e #398, 24/11/2026)
  - O que fazer: com a tolerância em 6, um boleto de R$ 1.215,00 que vence em 10/08/2026 e entra no extrato em 17/08 pelo valor em dia.
  - O que deve aparecer: "Usar sugestão" e "É o pagamento do boleto" dão o mesmo resultado (pago em dia) e a janela mostra "(em dia: crédito dentro do prazo do banco)". Com regra especial "Comercial" de 6 dias e empresa com 3: o comercial conta em dia, o residencial não.
- [ ] **Pix pago depois do limite com o valor do desconto não "bate certinho"** (PR #384, 24/11/2026)
  - O que deve aparecer: Pix do valor com desconto, vencimento 10/08 e pagamento 15/08: o sistema não sugere como pago.
- [ ] **"Desfazer pagamento" tira também o comprovante da entrada do extrato** (PR #384, 24/11/2026)
  - O que deve aparecer: a entrada fica sem destino e sem comprovante (o PDF não fica perdido na pasta do imóvel).
- [ ] **Linhas só do arquivo CSV ficam fora de "Gerar comprovantes do mês"** (PR #386, 24/11/2026)
  - O que deve aparecer: o aviso para buscar o extrato pela ponte ou anexar o PDF do app; na janela "Nomear e guardar", "Gerar o PDF pelo banco" fica apagada nessas linhas, com o motivo.
- [ ] **Data dos movimentos pelo horário de Brasília** (PR #428, 25/11/2026)
  - O que deve aparecer: um Pix de 24/11 às 22h30 entra como 24/11 (antes podia ir para 25/11).
- [ ] **Financeiro → Visão geral mostra o mesmo que o Banco** (PR #384, 24/11/2026)
  - O que deve aparecer: na entrada de outro banco ou Pix sem identificação, não aparece mais "Usar sugestão" (que dava erro), só "Dar destino".

### Página do inquilino: dados, contrato e taxas (como chegar: Menu → Inquilinos → clicar no inquilino)
- [ ] **O nome aparece no cartão "Identificação e contato"** (PR #442, 26/11/2026)
  - O que deve aparecer: primeiro campo "Nome" (ou "Nome da empresa" para empresa), antes do telefone.
- [ ] **Ressarcimento do condomínio e seguro perguntam o mês do vencimento do boleto** (PRs #365 e #373, 24/11/2026)
  - Onde clicar: lançar um ressarcimento do condomínio; lançar a apólice do seguro.
  - O que fazer: contrato de teste que vence no mês seguinte, dia 10; digite 12/2026.
  - O que deve aparecer: ao lado, "Boleto de referência 11/2026, vence 10/12/2026", e o valor entra no boleto que vence em 10/12 (antes ia para o de janeiro). Na lista, "11/2026 (vence 10/12/2026)".
- [ ] **Reserva, carência e novo valor também perguntam o mês do vencimento** (PRs #381 e #414, 24/11/2026)
  - Onde clicar: Editar contrato → "Usar a reserva no boleto que vence em", "Carência a partir do boleto que vence em"; e na renovação, "O novo valor vale a partir do boleto que vence em".
  - O que fazer: contrato de teste com vencimento dia 05 no mês seguinte e reserva gravada para 12/2026; abra e salve sem mexer; depois digite 02/2027.
  - O que deve aparecer: o campo mostra 01/2027 com "Boleto de referência 12/2026, vence 05/01/2027"; salvar sem mexer não muda nada; 02/2027 vira "referência 01/2027, vence 05/02/2027". A página do contrato mostra a carência e a reserva com referência e vencimento juntos.
- [ ] **Ressarcimento pode ser lançado antes do inquilino pagar o condomínio** (PR #400, 24/11/2026)
  - O que fazer: lance um ressarcimento de teste sem a "Data em que o inquilino pagou o condomínio".
  - O que deve aparecer: o ressarcimento fica "falta o comprovante", com aviso, e não entra no boleto até a data ser posta (com o boleto ainda em aberto, entra na hora). Também aparece "Se o boleto do condomínio de 11/2026 já chegou: lance a taxa do proprietário ou Conferido: sem taxa…".
- [ ] **Ressarcimento em mês sem boleto** (PRs #365 e #379, 24/11/2026)
  - O que fazer: lance um ressarcimento de R$ 50,00 para um mês depois da saída de um inquilino de teste.
  - O que deve aparecer: o formulário avisa que vai como crédito no cálculo final. Na lista, a situação do crédito (entra, já entrou, ficou de fora). Um ressarcimento que já entrou como crédito não pode ser excluído nem mudar de valor. Num mês em acordo, o formulário recusa e manda escolher o próximo boleto em aberto.
- [ ] **Tarifa do boleto cobrada por padrão e "Não cobrar tarifa do boleto"** (PRs #376 e #399, 24/11/2026)
  - Onde clicar: Sistema → Regras do sistema → Aluguel e cobrança → "Tarifa do boleto cobrada do inquilino (R$)"; e Editar contrato → "Não cobrar tarifa do boleto".
  - O que fazer: só com contratos de teste: regra em R$ 8,50; um contrato sem valor próprio, um com R$ 3,50 e um marcado "Não cobrar".
  - O que deve aparecer: na página de cada contrato, "R$ 8,50 (padrão de Regras do sistema)", "R$ 3,50" e "não cobra". Os boletos em aberto de quem segue a regra passam a R$ 8,50; pagos, emitidos no banco, com PDF, em acordo e alterados à mão na tarifa não mudam. **Atenção:** mudar a regra muda os boletos em aberto de todos os contratos que a seguem.
- [ ] **Excluir o contrato feito de uma ficha, antes de assinar, é barrado** (PR #387, 24/11/2026)
  - O que deve aparecer: a explicação para usar "Desistiu antes de assinar" (que cancela o contrato e devolve a reserva e os documentos à ficha). Excluir um imóvel com ficha aberta também é barrado, com o nome da ficha.

### Página do inquilino: garantia (como chegar: Menu → Inquilinos → clicar no inquilino → caixa Garantia)
- [ ] **Aviso "Correção da caução" some quando o boleto do complemento é gerado** (PR #447, 27/11/2026)
  - O que fazer: inquilino de teste com aluguel de R$ 2.000,00 reajustado para R$ 2.100,00 e caução que precisa de mais R$ 270,00; gere o boleto do complemento.
  - O que deve aparecer: o aviso aparece até gerar o boleto; depois de gerado, some.
- [ ] **Fiadores anteriores e trocas de garantia no fim da caixa; observação de por que falta aplicar** (PR #447, 27/11/2026)
  - Onde clicar: abaixo da tabela da aplicação, "Por que ainda não foi aplicado" → **Anotar observação**.
  - O que fazer: escreva "Aguardando o inquilino mandar o comprovante".
  - O que deve aparecer: "Fiadores anteriores" e "Trocas de garantia" depois de "Onde o valor foi aplicado". A observação com a data e quem anotou (× tira) e, no Painel, no alerta "Aplicação da garantia": "27/11/2026 · Aguardando o inquilino mandar o comprovante".
- [ ] **Caução não pede complemento com a regra desligada** (PR #386, 24/11/2026)
  - O que deve aparecer: com "A caução acompanha o reajuste" = Não, a página não diz mais "falta R$ 90,00": fica o valor do início.

### Página do inquilino: outros documentos da locação (como chegar: Menu → Inquilinos → clicar no inquilino → "Termos aditivos" → **Outros documentos**)
- [ ] **Gerar distrato, aviso e notificação de desocupação, autorização de obra, declaração e aviso ao fiador** (PRs #370, #385 e #401, 24/11/2026)
  - O que fazer: num inquilino de teste, gere um distrato e uma declaração de pagamentos em dia. Anexe a via assinada de um deles.
  - O que deve aparecer: a tela com os campos do documento (campo em branco sai como linha para preencher à mão) e os avisos antes de gerar (prazo correndo, boleto vencido, contrato sem fiador). Cada documento gerado fica na caixa nova "Outros documentos da locação", com Ver / PDF, Anexar assinado e ×. No contrato por prazo indeterminado, o aviso diz "basta o aviso de 30 (trinta) dias, sem multa" (antes saía com um buraco no lugar da data).
- [ ] **Troca de garantia vira termo aditivo numerado; a prorrogação não se gera mais** (PRs #401 e #407, 24/11/2026)
  - O que deve aparecer: a troca de garantia entra em "Termos aditivos" com número e "Aguardando assinatura". A prorrogação do prazo saiu da lista (o contrato vencido segue por prazo indeterminado); prorrogações já geradas continuam valendo (assinada muda o término; tirando o arquivo, volta).
- [ ] **Aviso de desocupação com a caixa "transferido pelo empregador"** (PR #407, 24/11/2026)
  - O que fazer: inquilino de teste pessoa física, contrato até 14/05/2027, aviso para sair em 31/12/2026; marque a caixa.
  - O que deve aparecer: o item 3 diz que ele fica dispensado da multa (Lei 8.245/91, art. 4º), com o comprovante. Para empresa, a caixa não aparece.
- [ ] **Notificação para desocupação: carta com AR e motivo do art. 47** (PR #407, 24/11/2026)
  - O que fazer: contrato residencial de teste com menos de 30 meses; tente gerar sem o "Motivo da retomada". Depois anexe o AR com data de recebimento 10/12/2026 (data limite 31/12/2026).
  - O que deve aparecer: sem o motivo (mínimo 30 letras), não gera e explica. O texto fala em carta com AR e cópia ao fiador. Com o AR: desocupar até 09/01/2027 e ação até 08/02/2027.

### Contrato, termo aditivo e carta de reajuste: assinatura digital da empresa (como chegar: página do inquilino → Gerar contrato / termo aditivo / carta de reajuste)
- [ ] **Selo na linha da empresa e página final nova** (PR #369, 24/11/2026)
  - O que fazer: depois que o programa do PC se atualizar, mande um recibo de teste para assinar e baixe o assinado. Abra no celular e no Adobe Reader e, se quiser, confira em validar.iti.gov.br.
  - O que deve aparecer: na linha da ANK, o quadro "Assinado digitalmente por …", com CNPJ, data e hora; no fim, a página "Documento assinado digitalmente" com a logo, o quadro do certificado e os passos para conferir. O ITI continua aprovando.
- [ ] **Caixa "Assinatura digital da empresa" no contrato, nos termos aditivos e na carta de reajuste** (PR #412, 24/11/2026)
  - Onde clicar: na página do documento, **Enviar para assinar** → depois **Baixar PDF assinado**.
  - O que fazer: contrato de teste. Depois mude um valor (ex.: aluguel de R$ 1.400,00 para R$ 1.410,00) e volte.
  - O que deve aparecer: o selo na linha da LOCADORA (o inquilino e os fiadores assinam como antes). Depois da mudança: "O documento mudou depois da assinatura de …: a versão assinada é a de antes". Na carta de reajuste, o selo vai na página final (o inquilino não assina). **Falta conferir uma vez** no validar.iti.gov.br um contrato assinado pela empresa e depois pelo inquilino no gov.br.
- [ ] **E-mail "Contrato para assinar" só sai com o contrato certo anexado** (PRs #412, #417 e #418, 25/11/2026)
  - O que fazer: inquilino de teste; abra o e-mail sem anexo e clique em Enviar agora. Depois mande o contrato para assinar, mude o contrato e abra o e-mail de novo.
  - O que deve aparecer: sem anexo, "Falta anexar: Contrato (PDF)… Nada foi enviado". Com o assinado em dia, ele vai anexado. Com o contrato mudado depois: "o contrato mudou depois que foi mandado para assinar…: o assinado antigo não vai".
- [ ] **Carta de reajuste com "Enviar agora pelo Gmail da empresa"** (PRs #412 e #418, 25/11/2026)
  - O que fazer: carta de teste para você mesmo (**envia de verdade**).
  - O que deve aparecer: a opção "Enviar agora pelo Gmail da empresa, com a carta anexada" (já marcada), com a carta assinada quando houver (sem ela, "Carta sem a assinatura digital da empresa"). Depois de enviar, a carta fica como enviada.

### Reajustes (como chegar: Menu → Reajustes)
- [ ] **Carta do reajuste de dezembro pedida até vencer o boleto com o reajuste** (PR #394, 24/11/2026)
  - O que deve aparecer: reajuste de 12/2026 no boleto que vence em 10/01/2027: os botões "Gerar carta" e "Enviar por e-mail" ficam até 10/01/2027; em 12/01/2027 sai da lista.
- [ ] **Termo do novo valor que "não valeu" devolve a data de término** (PRs #385 e #394, 24/11/2026)
  - O que fazer: só em contrato de teste: contrato até 10/07/2027, renovação até 10/01/2030 com aluguel de R$ 2.000,00; apague o termo escolhendo "Não".
  - O que deve aparecer: "A data de término do contrato volta a 10/07/2027". Em renovações registradas antes de 24/11, a data fica e a tela pede para conferir em "Editar contrato".
- [ ] **Termo de troca do vencimento que "não valeu" volta todos os boletos ao dia antigo** (PR #394, 24/11/2026)
  - O que fazer: só em contrato de teste, troca do dia 10 para o dia 20 e depois "Não valeu".
  - O que deve aparecer: todos os boletos voltam ao dia 10, também os alterados à mão (com os valores digitados). Se um já foi emitido no banco, alerta vermelho no Painel e na página do inquilino: "Cancele no banco e emita de novo com vencimento 10/12/2026".

### Fichas em análise e reserva (como chegar: Menu → Inquilinos → Fichas em análise → abrir a ficha)
- [ ] **Termo de aceite da reserva pelo link, antes do depósito** (PRs #372 e #413, 24 e 25/11/2026)
  - Onde clicar: caixa "Termo de aceite da reserva" → gerar o link e o e-mail "Condições e termo da reserva".
  - O que fazer: ficha de teste com o seu e-mail (**envia de verdade**); abra o link no celular, peça o código, marque "Li e concordo".
  - O que deve aparecer: o aviso em destaque "ATENÇÃO, LEIA ANTES DE ACEITAR E DE PAGAR…" (no termo, no PDF, no e-mail e na página), documentos em **7 dias corridos**, reserva valendo 7 dias, devolução em 2 dias úteis, e a frase das pequenas divergências. Depois do aceite, a ficha mostra o "Termo aceito" (PDF). Ex.: depósito em 02/12/2026 → aviso à equipe em 07/12 e último dia 09/12. Antes de mandar a clientes, **ler o termo inteiro** (ajustes do advogado).
- [ ] **Botão "Desligar o link" do termo** (PR #440, 26/11/2026)
  - O que fazer: no link de teste ainda não aceito, clique e confirme; depois abra o link antigo no celular.
  - O que deve aparecer: "Link do termo desligado. Para mandar de novo, gere outro."; o link antigo não abre mais. Termo já aceito não tem o botão.
- [ ] **Lembrete dos documentos da ficha** (PR #413, 25/11/2026)
  - O que deve aparecer: no 4º dia e no último, aviso no Painel e na ficha, com o e-mail pronto "Lembrete dos documentos da ficha" ("Continuamos aguardando… O prazo vai até 09/12/2026"). Passado o prazo, o Painel diz que conta como desistência (nada é feito sozinho).
- [ ] **Reprovação com o motivo no e-mail e "Reabrir a análise"** (PRs #387, #394 e #413, 24 e 25/11/2026)
  - O que fazer: reprove uma ficha de teste com um motivo e abra o e-mail "Ficha reprovada" (pode mandar para você mesmo, **envia de verdade**). Depois clique em **Reabrir a análise (documentos novos)**.
  - O que deve aparecer: o motivo no e-mail e o convite para mandar documentos novos. A data da decisão é a de hoje (não a da aprovação antiga). Com reserva ainda por devolver, a ficha diz "só serão apagados depois da devolução da reserva" (os 3 meses contam da devolução). Reaberta, volta para "Em análise".
- [ ] **A empresa desiste da reserva** (PR #413, 25/11/2026)
  - Onde clicar: ficha de teste com reserva de R$ 500,00 depositada → **A empresa desiste desta reserva**.
  - O que fazer: tente sem justificativa; depois com justificativa.
  - O que deve aparecer: com justificativa, "devolver R$ 500,00 até 10/12/2026" (desistência em 08/12). Sem justificativa, a janela avisa a lei (art. 418) e propõe o dobro: R$ 1.000,00. O botão **Devolvi** grava o valor, e o termo de devolução fala em dobro só quando for o dobro exato.
- [ ] **Ficha pela internet com "Já temos" e "Em análise"** (PRs #372 e #429, 24 e 25/11/2026)
  - O que fazer: com alguém que já tem cadastro (ou um inquilino de teste com CPF 529.982.247-25 e o seu e-mail), gere o link e abra no celular. Mude a profissão e mande.
  - O que deve aparecer: os campos já preenchidos, com "Já temos: Professora — corrija se mudou", e os documentos já recebidos listados. Depois de mandar: "Em análise pela nossa equipe", sem deixar mudar. Na ficha: "Mudou do que já tínhamos: Profissão (tínhamos Professora)" e o botão **Deixar a pessoa corrigir**; reaberto, tudo preenchido. A equipe recebe e-mail e aviso no celular.
- [ ] **Validade do link pelo fim do expediente** (PR #421, 25/11/2026)
  - O que deve aparecer: link de 7 dias criado às 10h de 24/11 vale até 01/12; criado às 21h45, até 02/12. A mesma data no link, no e-mail, no WhatsApp e na página. Termo aceito às 21h47 sai datado do mesmo dia.
- [ ] **Pequenos acertos da ficha** (PR #387, 24/11/2026)
  - O que deve aparecer: na página pública, "2500.50" vira R$ 2.500,50 (antes R$ 250.050,00). Duas fichas de "Maria Souza" no mesmo dia ficam em pastas diferentes ("(ficha 24-11-2026 2)"). O texto da caixa explica que "Mandar de novo" mantém o link anterior e "Gerar novo link" o corta.

### Troca de titular (como chegar: página do inquilino → termo aditivo de troca de inquilino)
- [ ] **O novo titular recebe gás, condomínio e contas do anterior, mas não a reserva** (PR #422, 25/11/2026)
  - O que fazer: só em teste: Maria (gás e condomínio por conta dela, reserva de R$ 500,00, caução de R$ 5.400,00) passa a Pedro em 01/03/2028.
  - O que deve aparecer: Pedro com gás e condomínio "Por conta do inquilino" e reserva R$ 0,00. Sem o valor da garantia nova, o termo sai com "R$ ____" e o aviso "A garantia nova de Pedro ainda não foi lançada…" (não mais "caução de R$ 0,00").
- [ ] **A reserva que quem sai não usou abate o que ele deve e o resto volta** (PR #422, 25/11/2026)
  - O que deve aparecer: no exemplo acima, com débitos de R$ 300,00: devolve R$ 5.600,00 (R$ 5.400,00 − R$ 300,00 + R$ 500,00). Sem garantia em dinheiro (fiador), a caixa "Reserva a devolver a Maria: R$ 500,00" com **Devolvi** e Desfazer.
- [ ] **Ressarcimento do condomínio fica com quem pagou** (PR #379, 24/11/2026)
  - O que deve aparecer: Maria pagou R$ 50,00 de fundo de obras e o boleto de 12/2026 passou para Pedro: Pedro paga o boleto cheio e Maria recebe R$ 3.050,00 (garantia de R$ 3.000,00 + R$ 50,00).
- [ ] **Termo da troca assinado antes da data já passa os boletos** (PR #396, 24/11/2026)
  - O que deve aparecer: troca marcada para 01/12, termo anexado em 24/11: os boletos de dezembro em diante passam a Pedro na hora, e "Gerar boletos" não cobra o mês dos dois (antes R$ 3.600,00).
- [ ] **Termo da troca que "não valeu" devolve o mês ao anterior** (PRs #385, #389 e #393, 24/11/2026)
  - O que fazer: só em teste: troca em 01/12, gere dezembro e apague o termo escolhendo "Não". Repita com o boleto de Pedro já pago.
  - O que deve aparecer: dezembro fica só com Maria, R$ 1.800,00 (troca em 15/12: também só Maria, mês cheio). Se Pedro já pagou: o boleto dele fica "Termo da troca não valeu: falta devolver" com o botão **Devolvi R$ 1.800,00**, e Maria ganha o boleto em aberto. Se foi emitido no banco: aviso para cancelar no banco. A tela de Boletos não sugere "Gerar boletos" para esse mês.
- [ ] **Excluir o contrato do novo titular** (PR #385, 24/11/2026)
  - O que deve aparecer: antes de a troca se completar, a exclusão de Pedro tira junto a saída de Maria (ela volta a ser cobrada). Depois de completada, é barrada: "A troca de titular já foi completada em … Corrija o cadastro em Editar contrato em vez de excluir".
- [ ] **Reajuste não é cobrado em dobro na troca no mês do reajuste** (PR #385, 24/11/2026)
  - O que deve aparecer: Maria com R$ 2.000,00 reajustado para R$ 2.100,00 em 03/2027 e Pedro assumindo em 15/03/2027: o reajuste de 03/2027 não aparece em aberto para Pedro (o de 03/2028 sim).
- [ ] **Contra-vistoria pendente: dar baixa na página do novo titular** (PR #446, 27/11/2026)
  - Onde clicar: na rotina de entrada do novo titular, linha "Contra-vistoria do inquilino" → **Anexar** ou **Não houve**.
  - O que deve aparecer: "Fica registrado no contrato de Elisa…"; depois "não houve (marcado em Elisa…)" com **Desfazer**, ou "feita, herdada de Elisa…".

### Saída e cálculo final (como chegar: página do inquilino → caixa "Saída em …" → cálculo final)
- [ ] **Data do aviso de saída e multa sugerida pela falta do aviso de 30 dias** (PRs #408 e #433, 24 e 25/11/2026)
  - Onde clicar: janela "Data de saída" (ou "Adiar ou mudar a data") → "Data em que o inquilino avisou, por escrito" ou "Saiu sem avisar por escrito"; no cálculo final, a caixa amarela "Multa sugerida pela saída" → **Usar**.
  - O que fazer: só em teste: aluguel de R$ 1.800,00, aviso em 10/11 e saída em 25/11. Clique em Usar; depois troque "Débitos" para R$ 600,00.
  - O que deve aparecer: sugestão de R$ 900,00 (15/30); sem aviso, R$ 1.800,00; nada entra sozinho. Com a multa da saída antecipada também cabendo, só a maior tem o botão. Depois de mudar para R$ 600,00, a linha vira "Multa pela falta do aviso de 30 dias (valor ajustado à mão: R$ 600,00; sugerido R$ 900,00)".
- [ ] **Multa da saída antecipada conta do contrato original na troca de titular** (PR #394, 24/11/2026)
  - O que deve aparecer: contrato de 01/01/2026 a 01/07/2028, aluguel de R$ 2.000,00, troca em 01/01/2027 e saída em 01/01/2028 → R$ 1.197,37 (antes R$ 1.996,34), com "contados desde o início do contrato original".
- [ ] **Campo "Créditos do inquilino a devolver"** (PR #379, 24/11/2026)
  - O que deve aparecer: ressarcimento de R$ 50,00 pago depois da saída: com R$ 300,00 de débitos, fica devendo R$ 250,00; sem débitos, devolve R$ 50,00. O crédito aparece também no termo de quitação, no e-mail do acerto e no recibo da devolução.
- [ ] **Janela "Confira o que vai acontecer" ao descontar um boleto da caução** (PR #424, 25/11/2026)
  - O que fazer: só em teste: caução de R$ 5.400,00 e boleto de 10/2026 de R$ 1.800,00 em aberto, com PDF do banco anexado e notificação de atraso aberta.
  - O que deve aparecer: antes de gravar, a janela com o boleto ("Será marcado como pago com a caução…"), a notificação que será fechada, o saldo de R$ 3.600,00 a devolver e "CANCELE este boleto no banco (C6) antes de confirmar"; "Confirmar tudo" só liga com "Já cancelei no banco" marcado. "Voltar" não grava nada. Desfeito o cálculo, o boleto volta a "Em aberto" e a notificação reabre.
- [ ] **Pintura: campo na vistoria de entrada e sugestão do valor (vida de 48 meses)** (PRs #395 e #404, 24/11/2026)
  - Onde clicar: vistoria de entrada → pergunta da pintura nova; na saída, "Valores dos reparos".
  - O que deve aparecer: orçamento de R$ 2.400,00 e 24 meses sem pintura nova → R$ 1.200,00 (24/48); com 48 meses, nada; pintura nova na entrada, o orçamento inteiro; vistoria antiga sem a resposta, sem sugestão e com aviso. A frase "Outro orçamento do inquilino só vale se ele o apresentou antes da devolução das chaves" na janela, no roteiro, nos e-mails da saída e no termo das chaves.
- [ ] **Roteiro da saída mais certo** (PR #385, 24/11/2026)
  - O que deve aparecer: "titularidade de volta ✓" só com o protocolo registrado (senão "falta o protocolo da volta da titularidade"). Caução combinada e nunca depositada: "sem caução ou depósito a devolver". Acordo descontado da garantia: o botão "Desfazer o acordo" some (desfaça antes o cálculo final).
- [ ] **E-mail do encerramento diz o saldo de verdade** (PR #419, 25/11/2026)
  - O que fazer: abra o e-mail do encerramento de um inquilino de teste com débitos de R$ 3.070,60 e caução de R$ 1.800,00 (só mande para você mesmo, **envia de verdade**).
  - O que deve aparecer: "Fica pendente o saldo a pagar de R$ 1.270,60" (antes "Não há valores pendentes"). Se você editou esse modelo antes, confira em Sistema → Comunicação E-mail → Modelos.

### Cobrança: registros, provas e honorários (como chegar: Boletos → boleto vencido, ou página do inquilino, caixa "Cobrança: registros e provas")
- [ ] **Registrar cada passo e gasto da cobrança e baixar o ZIP para o advogado** (PRs #380 e #415, 24 e 25/11/2026)
  - O que fazer: num boleto vencido de teste, registre uma carta com AR de R$ 28,50 com comprovante e um registro "Advogado" (campo "Advogado que atuou (nome e OAB)"). Clique em **Baixar tudo (ZIP para o advogado)**.
  - O que deve aparecer: a lista com data, tipo, valor e comprovantes; o ZIP com a lista em PDF e a pasta Comprovantes. Nada disso entra no boleto do mês nem na NF.
- [ ] **Honorários e despesas só no acordo e no cálculo final, por escolha** (PR #415, 25/11/2026)
  - Onde clicar: "Fazer acordo" (ou o cálculo final) → caixa "Honorários e despesas de cobrança" → **Usar** / **Não cobrar**.
  - O que fazer: boletos de teste de 08, 09 e 10/2026 de R$ 1.950,00, acordo em 24/11/2026, com aviso e advogado registrados.
  - O que deve aparecer: só os boletos com mais de 30 dias contam: honorários de R$ 405,60; com a carta, acordo de R$ 6.488,20 em 3 parcelas; NF de cada parcela igual à de sem honorários (R$ 2.018,04). Faltando aviso ou advogado, a caixa diz o motivo; despesa sem comprovante aparece como "não pode ser cobrado". O termo do acordo traz as linhas dos honorários e despesas. No acordo refeito, eles não são cobrados de novo e o termo novo os cita.

### Notificações (como chegar: Menu → Inquilinos → Comunicações → Notificações)
- [ ] **Notificação "Aluguel em atraso", sem multa contratual** (PRs #420 e #424, 25/11/2026)
  - Onde clicar: Nova notificação → assunto "Aluguel em atraso".
  - O que fazer: inquilino de teste com boleto de 10/2026 de R$ 1.800,00 vencido em 14/11/2026; notificação em 24/11/2026. Depois registre o pagamento do boleto.
  - O que deve aparecer: multa R$ 36,00, juros R$ 6,00, total R$ 1.842,00, prazo até 08/12/2026, e a frase de que a notificação "não acrescenta multa". Caixa "Boletos desta notificação" com a situação de cada um. Pago o boleto, a notificação dá baixa sozinha; desfeito o pagamento, volta a "Aguardando resposta". A reiteração em 09/12 mostra juros de R$ 15,00 e total R$ 1.851,00.
- [ ] **Notificação assinada pelo programa do PC fica como assinada** (PR #387, 24/11/2026)
  - O que deve aparecer: depois de "Baixar PDF assinado", a etapa 2 fica feita e o e-mail deixa de avisar "SEM a assinatura".

### Inquilinos → Comunicações (como chegar: Menu → Inquilinos → aba "Comunicações")
- [ ] **Mensagens aos inquilinos: e-mail e WhatsApp para um, alguns ou todos** (PR #443, 27/11/2026)
  - Onde clicar: **Nova mensagem** → modelo (ex.: "Lembrete do vencimento") → campos como `{nome}` e `{dia_vencimento}` → escolher quem recebe → **Ver como fica**.
  - O que fazer: escolha **só você mesmo** (inquilino de teste) e mande o e-mail e o WhatsApp (**envia de verdade**).
  - O que deve aparecer: na prévia, "Olá, Ana. O aluguel do Apto 101 vence no dia 10: R$ 1.800,00 até o vencimento." com os dados da pessoa, e a lista de quem não tem e-mail ou celular. Texto com `[data]` a completar não sai. Na página da mensagem, cada pessoa mostra o que já saiu. "Salvar como modelo" guarda para a próxima.
- [ ] **E-mail fora do horário comercial pergunta se agenda** (PRs #421 e #430, 25/11/2026)
  - O que fazer: numa noite, abra o e-mail de uma etapa do inquilino de teste com o seu e-mail e escolha **Agendar para…** (**envia de verdade**, na manhã seguinte).
  - O que deve aparecer: "Agendar para amanhã (sábado), 28/11, às 8h" (se for sexta 21h30) ou "Enviar agora mesmo". O e-mail chega às 8h, aparece como "Enviado" em **Envios agendados** e no histórico com a data do dia. WhatsApp e "Abrir no Gmail" só mostram o aviso de fora do horário.
- [ ] **Tela "Envios agendados"** (PR #430, 25/11/2026)
  - Onde clicar: botão **Envios agendados**.
  - O que deve aparecer: quando sai, para quem, o quê e a situação, com **Mudar a hora** (ou **Tentar de novo**) e **Cancelar** (cancelar devolve o e-mail à lista da régua). O Painel diz quantos estão agendados e mostra em vermelho os que não saíram.
- [ ] **Comunicado de contatos com textos mais curtos** (PR #438, 26/11/2026)
  - O que fazer: crie um **comunicado novo** (o já criado guarda o texto antigo) e mande só ao inquilino de teste (**envia de verdade**).
  - O que deve aparecer: "Confirme seus contatos até 05/12/2026 (leva 2 minutos):"; a ciência "Li o aviso acima e concordo: o e-mail e o celular acima são os meus contatos…". Leia antes de mandar a todos.
- [ ] **"Enviar e-mail a todos" e "WhatsApp a todos" deixam de fora quem já saiu** (PR #387, 24/11/2026)
  - O que deve aparecer: a pergunta diz quantas pessoas ficaram de fora (contrato encerrado ou fiador trocado). Não clique em "a todos": só leia a pergunta e cancele.

### Inquilinos → Ressarcimentos e Fechamento do mês (como chegar: Menu → Inquilinos → aba "Ressarcimentos"; ou Painel → Fechamento do mês)
- [ ] **Tela nova de ressarcimentos do condomínio, por prédio e por inquilino** (PR #449, 27/11/2026)
  - O que fazer: abra a aba, use as setas ← → do mês e troque entre "Por condomínio" e "Por inquilino". Num inquilino de teste, **Lançar taxa** (ex.: Fundo de obras R$ 150,00, pago em 05/11) e **Conferido: sem taxa** em outro.
  - O que deve aparecer: um quadro por prédio (imóveis com o mesmo endereço juntos; endereço escrito diferente vira outro quadro), com a administradora e "N a conferir". Depois de lançar, a tela volta sozinha para cá com a taxa e o boleto em que ela entra.
- [ ] **Etapa do condomínio no Fechamento do mês** (PRs #400 e #449, 24 e 27/11/2026)
  - O que fazer: abra o Fechamento de 12/2026.
  - O que deve aparecer: a etapa "Conferir as taxas do condomínio" conta o condomínio de 11/2026 desde o dia 1º (mês por vir fica "previsto"), diz em que mês vence o boleto do condomínio e o **Abrir** leva à tela Ressarcimentos no mês certo.

### Pendências (como chegar: Painel → Pendências → Cadastros incompletos)
- [ ] **Justificar uma pendência com o motivo e o responsável** (PR #448, 27/11/2026)
  - Onde clicar: **Justificar**, ao lado de "Completar".
  - O que fazer: num inquilino de teste, marque uma pendência (ex.: "fiador José: cônjuge…"), escreva por que foi feito assim e quem é o responsável. Depois **Desfazer**.
  - O que deve aparecer: a pendência sai da lista e vai para "Pendências justificadas" (fim da página), com motivo, responsável, data e quem registrou. Desfeita, volta. Se a pendência mudar ou for resolvida, a justificativa deixa de aparecer.

### Painel (como chegar: Menu → Painel)
- [ ] **Boleto com PDF do banco ou alterado à mão não é apagado pela saída** (PR #384, 24/11/2026)
  - O que fazer: só em teste: boleto de 12/2026 com o PDF do banco e saída informada em 20/11/2026.
  - O que deve aparecer: o boleto fica, e o Painel mostra em vermelho "foi emitido à mão no banco (PDF anexado) … cancele no banco e depois exclua o boleto". O alterado à mão volta a ter o aviso "confira e exclua".
- [ ] **Calendário leva ao mês certo de Boletos** (PR #386, 24/11/2026)
  - O que deve aparecer: no contrato que cobra o próprio mês, "aluguel de 03/2027 · boleto ainda não gerado" abre Boletos de 03/2027 (antes 02/2027).
- [ ] **Avisos da reserva** (PRs #372 e #413, 24 e 25/11/2026)
  - O que deve aparecer: prazo dos documentos, reserva vencida e devolução atrasada; com a reserva retida inteira, "nada a devolver".

### Sistema → Regras do sistema (como chegar: Menu → Sistema → Regras do sistema)
- [ ] **Regras novas e textos acertados** (PRs #386, #391, #398, #404, #408, #413, #415, #421 e #430, 24 e 25/11/2026)
  - O que fazer: só leia (não mude nada sem pensar: as regras valem para todos).
  - O que deve aparecer: "tolerância do boleto" em dias úteis, com o exemplo do sábado 10/10/2026 e a opção em regra especial; pintura com vida de 48 meses; "Saída sem o aviso de 30 dias" (proporcional, mês inteiro ou não sugerir); honorários (10%) e dias de atraso (30); horário comercial (8h, 18h e sábado até 12h); reserva (documentos em 7 dias corridos, 4º dia do aviso, 7 dias de validade, 2 dias úteis para devolver, 3 dias para reapresentar). Inadimplência, Reajustes e Régua mostram também o número da regra especial (ex.: "na regra especial 'Regra especial A': 10 dias"). O alto da tela não conta mais a assinatura digital como "1 regra diferente do padrão". Com o FCI em "IPCA" e o % em branco, o Novo contrato já vem com IPCA.
- [ ] **Voltar a uma versão salva das regras não liga nem desliga a assinatura digital** (PR #386, 24/11/2026)
  - O que deve aparecer: a assinatura só muda pelo botão da caixa do certificado (Sistema → Empresas).

### Sistema → Modelos de documentos (como chegar: Menu → Sistema → Modelos de documentos)
- [ ] **Contratos com o resumo em perguntas e respostas, a tarifa e as cláusulas do advogado** (PRs #374, #376, #406 e #411, 24/11/2026)
  - O que fazer: baixe o PDF de um contrato residencial de teste e leia.
  - O que deve aparecer: na última folha, o "Resumo do contrato em perguntas e respostas" (16 perguntas, com exemplos em reais). A cláusula da tarifa ("hoje de R$ 3,50… A multa e os juros por atraso não incidem sobre a tarifa"). As cláusulas novas do atraso (multa e juros por dia, IPCA, 10% fora da Justiça só depois de 30 dias com aviso e advogado, despesas pelo comprovante), da visita perdida e da pintura (vida de 48 meses). Saiu a cláusula dos honorários "em qualquer caso". Confira as duas redações marcadas para o advogado ("que pode ser sócio da própria LOCADORA" e a frase da pintura).
- [ ] **"Outros documentos da locação"** (PRs #370 e #407, 24/11/2026)
  - Onde clicar: caixa "Outros documentos da locação" → Editar, Copiar, Voltar ao texto padrão, e o exemplo em PDF.
  - O que deve aparecer: os modelos (sem a prorrogação, que saiu), cada um com exemplo de pessoa fictícia (CPF 529.982.247-25).

### Sistema → outras páginas (como chegar: Menu → Sistema)
- [ ] **Acessos mostra a assinatura digital** (PR #386, 24/11/2026)
  - Onde clicar: Sistema → Acessos.
  - O que deve aparecer: "Assinatura digital: mandou para a fila", "baixou o documento", "devolveu o documento assinado", "tirou da fila".
- [ ] **Backup seguro: o "Conectar" mostra o andamento** (PR #445, 27/11/2026)
  - Onde clicar: Sistema → Backup seguro → senha → **Conectar**.
  - O que deve aparecer: "Conferindo a senha do backup…", "Gravando a cópia de hoje na pasta segura…" (e, no completo, "Baixando os anexos: 35 de 420") e no fim "Pronto: backup seguro ligado neste computador". Com backup completo de menos de uma semana, termina em segundos. Senha errada: "Senha do backup incorreta".
- [ ] **LGPD apaga só a resposta da pessoa certa** (PR #387, 24/11/2026)
  - O que deve aparecer: apagando Fulano (inquilino num apartamento e solidário em outro), sai a resposta dele ao comunicado e fica a de Beltrano. Teste só com pessoas fictícias.

### Entrar e sair do sistema (como chegar: tela de login)
- [ ] **Outro usuário entra no mesmo computador sem precisar do anterior** (PR #444, 27/11/2026)
  - O que fazer: entre com um usuário, feche a tela sem "Sair" e entre com outro usuário (login e senha certos).
  - O que deve aparecer: "Trocar de usuário neste computador", com a explicação e **Entrar como …**; depois o código no e-mail do novo usuário e a tela de login já com o login dele. Senha errada continua só "Login ou senha incorretos".
- [ ] **"Sair" pergunta pela vistoria pela metade** (PR #428, 25/11/2026)
  - O que fazer: comece uma vistoria e clique em "Sair".
  - O que deve aparecer: "Há uma vistoria pela metade neste aparelho. Apagar ou guardar para continuar depois?" (fechar a janela guarda).

### Programa do PC e versão PC (como chegar: Menu → Usuários → Aparelhos ligados; e a pasta do backup seguro no computador)
- [ ] **O programa do PC só entra com o crachá** (PR #439, 26/11/2026)
  - O que fazer: no dia seguinte, abra `ultima-atualizacao.txt` na pasta do backup seguro e veja Aparelhos ligados.
  - O que deve aparecer: `ok` no arquivo e a versão nova do programa. No Cloudflare, se ainda existirem, apagar a chave de serviço `atualizador-pc`, a política "Atualizador" e o segredo `SERVICOS` (não são mais usados).
- [ ] **Rodapé da versão PC com a data certa** (PR #409, 24/11/2026)
  - O que deve aparecer: no arquivo da versão PC, "versão PC de 24/11/2026" (antes "versão sem internet"), com a data de Brasília (uma mudança às 22h não sai com o dia seguinte).

### Nuvem: dois aparelhos ao mesmo tempo (como chegar: Menu → Sistema → Conflitos)
- [ ] **A atualização automática do modelo de contrato não vira conflito** (PR #390, 24/11/2026)
  - O que deve aparecer: com um celular e um computador em versões diferentes do site, os modelos de contrato não abrem conflito sozinhos. Conflito só quando os dois editaram o texto à mão.
- [ ] **O boleto do saldo da saída não é barrado como aluguel repetido** (PR #388, 24/11/2026)
  - O que deve aparecer: saída em 15/12/2026 e saldo de R$ 300,00 vencendo em 12/01/2027: o boleto do saldo grava na nuvem sem a mensagem "O boleto do aluguel deste contrato neste mês já existe".
