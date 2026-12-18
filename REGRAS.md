# Regras de negócio do app Multialcance

Regras por tela e funcionalidade. **[servidor]** marca as calculadas ou validadas no backend (heron-list-nest).

## 1. Login e acesso

- Login e senha são obrigatórios. O login segue o formato nome.sobrenome: só letras, mínimo de 3 de cada lado. A tela não limita o tamanho da senha.
- Credencial errada mostra “Login ou senha incorretos.”; sem resposta, “Sem conexão com o servidor.”. A tela não muda: o erro limpa só a senha e some ao digitar.
- “Lembrar meu login” guarda só o login, na sessão do navegador. Desmarcar apaga.
- Esqueceu a senha: a tela orienta a pedir à recepção.
- **[servidor]** Só entra usuário ativo e com permissão para o dispositivo. O perfil Developer é exceção à permissão e recebe todas as permissões.
- A sessão vale na aba e termina sozinha na expiração.
- Sair pede confirmação e limpa os dados locais.

## 2. Troca obrigatória de senha

- Quando exigida, bloqueia o app inteiro em uma janela que não fecha.
- Nova senha e confirmação devem ser iguais. Depois da troca não é preciso novo login.
- **[servidor]** A senha temporária é aleatória, com 10 caracteres não ambíguos.
- **[servidor]** Enquanto a troca está pendente, as rotas protegidas por permissão recusam o acesso, inclusive para Developer.

## 3. Permissões e navegação

- Há um código por tela, botão e campo. Sem ele, a tela ou o botão some e o campo fica bloqueado.
- Rota sem permissão leva à primeira aba permitida. Sem nenhuma, aparece o aviso “Sem acesso às telas do app”.
- Abas: Início, Protocolo, Agenda, PEI e Resumos. Aparecem só nas telas raiz; as internas têm “voltar”.
- No computador (tela a partir de 1024 px), um menu lateral substitui a barra do topo e as abas: só ícones, abre ao passar o mouse. Tem as mesmas telas permitidas e o Sair, com confirmação.
- As janelas que sobem da base no celular (seletores, filtros, confirmações, metas) abrem no meio da tela no computador.
- O último paciente escolhido vale para Protocolo, PEI, Primeira Resposta e Resumos, até sair.
- **[servidor]** A lista de pacientes dessas telas segue o escopo do grupo de permissão (seção 16).

## 4. Início

- Saudação: bom dia antes das 12h, boa tarde antes das 18h, depois boa noite.

### Pendências

- **[servidor]** Sessões atendidas na semana (segunda a domingo) com resumo vazio ou sem registro. Só aparecem se houver e ficam no topo.

### Próxima sessão

- A primeira de hoje após o horário atual; se não houver, a primeira de outro dia até o fim da próxima semana. Horários livres não contam.
- “Iniciar sessão” só se for hoje. “Abrir PEI” só se houver paciente.

### Números da semana

- **[servidor]** Sessões, presença (atendidas ÷ total) e horas somadas de todas as sessões agendadas. Só aparecem com ao menos uma sessão.

### Aviso de notificações

- Só aparece se o aparelho suporta, a permissão não foi decidida e o aviso não foi dispensado. A permissão só é pedida ao tocar em “Ativar”.

## 5. Agenda

- Mostra só a agenda da terapeuta logada, por Hoje, Semana, Mês ou Período.
- **[servidor]** A semana vai de segunda a domingo; a faixa de dias na tela vai até sábado.
- Período exige as duas datas, início menor ou igual ao fim, e só busca em “Aplicar”.
- Horários livres aparecem, mas não são clicáveis.
- No computador, abre na Semana, em grade de horários, e a sessão escolhida mostra os detalhes ao lado. Para quem vê todos os terapeutas, abre no dia, com uma coluna por terapeuta. As setas mudam de dia, semana ou mês.
- Status do card, por prioridade: Atendida > Falta/Atestado > Não atendida (dia passado sem atendimento) > status do evento.
- **[servidor]** Abrir sessão: exige permissão, não ser horário livre, e o status permitir atendimento ou já estar atendida (abre só leitura). O cadastro do status define se permite.
- Botão “Metas”: aparece para quem tem a permissão, em sessão de hoje ou futura. Some se a sessão já foi atendida ou é de dia passado, e com status de falta, atestado, cancelamento, férias do terapeuta ou feriado.
- Evento de avaliação mostra o progresso em semanas. A cor segue a especialidade.

## 6. Metas da sessão

- Escolhe o que será trabalhado em Manual, Portage, VB-MAPP e Manutenção.
- **[servidor]** Não oferece itens “Sim” no Portage e no VB-MAPP nem itens já em manutenção.
- Galho parcialmente marcado não entra na contagem.
- **[servidor]** Há um planejamento por agendamento; salvar de novo atualiza. Um planejamento novo herda a manutenção vigente do paciente.
- Alterar metas dentro da sessão mantém as tentativas já marcadas.

## 7. Sessão

### Abertura

- **[servidor]** Sem registro na ocorrência, abre nova; com registro, abre só leitura. Série recorrente é distinguida pela data.

### Tentativas

- 10 por item: C, DT, DP, DG ou DV.
- Quatro C seguidos mostram “4 seguidas” (orienta interromper), sem bloquear.
- O seletor de protocolo só aparece com mais de um com tarefas ou manutenção.

### Manutenção

- Resposta S ou N por meta ou por subitem, agrupada por programa.
- **[servidor]** Um item vai para manutenção com 100% nas 3 últimas sessões do paciente. É preciso estar presente e a 100% nas três.
- **[servidor]** Com todos os itens concluídos, a meta inteira sai das ativas; se parcial, saem só os concluídos. Itens novos somam aos que já estavam.

### Resumo e assinatura

- **[servidor]** Resumo obrigatório, mínimo de 200 caracteres de texto.
- Assinatura obrigatória: ao menos 2 pontos e traço de pelo menos 5% da área. Reabrir a janela limpa.
- O carimbo (nome, especialidade, registro) é fotografado ao assinar. Sem registro, mostra “Registro não cadastrado”.
- Sessões antigas mostram “Sessão registrada antes da assinatura digital”.

### Gravação

- **[servidor]** Sem planejamento nem sessão salva, recusa. Item desconhecido ou ambíguo recusa tudo.
- **[servidor]** Ao salvar, atualiza a manutenção e marca o evento como atendido; em série, só aquele dia. Falha ao marcar o status não desfaz a sessão.

## 8. Protocolo de Avaliação

- Escolhe paciente e protocolo (Portage, VB-MAPP, Manual), cada um com sua permissão.
- Respostas: Sim = 1, Às vezes = 0,5, Não = 0. Tocar de novo desmarca. Subitens contam no progresso.
- “Só não avaliados” mostra item ou subitem sem resposta.
- Sair com alterações pede salvar, descartar ou cancelar.
- Cada protocolo mostra também os programas do PEI dele, como no relatório: procedimento, SD, Resposta, SR+ e metas escritas. Editar e excluir funcionam como no PEI e, ao salvar, a tela volta para o mesmo protocolo. No Manual, o cadastro de programa novo fica abaixo da lista.
- O botão “Importar relatório em PDF” fica aqui, para todos os protocolos (ver 10, Importar relatório em PDF).

### Ciclo de avaliação

- A reavaliação é a cada 6 meses. Cada ciclo é do paciente e vale para Portage, VB-MAPP, Manual e PEI.
- O filtro de ciclo fica junto do paciente no Protocolo e no PEI (aba Programas). Cada tela abre sempre no ciclo aberto.
- Só o ciclo aberto é editável. Ciclo concluído mostra as respostas da época, com aviso e atalho para o aberto, sem salvar, subitens, cadastrar, editar, excluir ou "Avaliar".
- No aberto, o filtro mostra o prazo: "Reavaliação em N dias" a partir de 30 dias antes, ou "vencida".
- “Abrir novo ciclo” pede confirmação e avisa que o atual deixa de ser editável. O novo começa com as respostas do anterior.
- “Ajustar data da avaliação” corrige a data do ciclo aberto, para avaliação ou PEI feito antes de ser cadastrado. A reavaliação passa a contar 6 meses dela. Aparece para quem pode abrir novo ciclo.
- **[servidor]** A data ajustada não pode ser futura nem anterior ao fim do ciclo anterior. Ciclo concluído não muda de data. As respostas salvas continuam no ciclo.
- No Protocolo, com resposta não salva, trocar de ciclo pede salvar ou descartar; abrir novo ciclo pede para salvar ou descartar antes.
- **[servidor]** Paciente sem ciclo ganha o ciclo 1, aberto, desde o registro de avaliação mais antigo dele.
- **[servidor]** Abrir novo ciclo guarda a foto do Portage, VB-MAPP e Manual no ciclo que fecha. Se outra pessoa já abriu, recusa.
- **[servidor]** Gravar com o id de um ciclo concluído é recusado. Sessão, planejamento e manutenção usam sempre o aberto.

### Portage

- Áreas Socialização e Cognição, faixas de 0–1 a 5–6 anos.
- **[servidor]** No ciclo aberto, a primeira gravação cria a avaliação do ciclo e as seguintes a atualizam.
- Subitens ficam em rascunho até salvar. Relatório só com avaliação salva.
- “Subitens” leva só os que não estão “Sim” e não aparece em meta “Sim”. Os “Sim” continuam gravados ao salvar.

### VB-MAPP

- Níveis 1 a 3. Subitens são salvos na hora. Relatório só com respostas.
- “Editar atividades do programa” leva só metas e subitens que não estão “Sim”, com o número do protocolo. Meta “Sim” não vai, nem os subitens dela. O botão some quando não sobra meta que aceite itens.
- Os subitens “Sim” fora da edição continuam gravados ao salvar.
- **[servidor]** Cada gravação cria um registro e vale o mais recente.

## 9. Cadastro e edição de programa

- Obrigatórios: Procedimento de Ensino, Programa, SD, Resposta, SR+ e descrição da meta. Observação é opcional.
- É preciso escolher o programa antes das metas. Itens vazios são descartados.
- Adicionar, duplicar, excluir meta e editar descrição: só no Manual.
- Meta ou item novo (inclusive de meta duplicada) já nasce marcado como “Não”.
- Excluir meta ou item pode ser desfeito por 5 segundos.
- Editar mantém o status da meta. Duplicar copia textos, não status.
- **[servidor]** No Manual, salvar unifica os registros do mesmo programa.
- Manual volta ao PEI; Portage volta à avaliação para ser salvo lá; VB-MAPP grava na hora.

## 10. PEI

- Escolher paciente ou protocolo já busca. O padrão é Manual.
- Portage e VB-MAPP listam só metas e subitens avaliados que não são “Sim”, com observação, procedimento, SD, Resposta e SR+. A resposta da avaliação (“Não”, “Às vezes”) não aparece e o que não foi avaliado fica de fora.
- Nos três protocolos, as metas vêm numeradas dentro do programa (Meta 1, Meta 2...), na tela e no relatório.
- A tela do PEI não mostra gráfico do Portage nem do VB-MAPP. Os gráficos ficam só nos relatórios em PDF.
- **[servidor]** Manual: um card por programa; metas de mesmo texto são unidas.
- Metas escritas à mão num programa do Portage ou do VB-MAPP (Mando, Tato, Socialização...) aparecem na aba desse protocolo, abaixo do que está em aquisição, e não no Manual. Lá podem ser editadas e excluídas como no Manual. No relatório em PDF, entram na seção do protocolo.
- **[servidor]** O protocolo do programa vem dos itens oficiais dele: com item do VB-MAPP é do VB-MAPP, com item do Portage é do Portage, sem nenhum é do Manual. Nas sessões, essas metas continuam como antes.
- Programa sem procedimento, SD, Resposta ou SR+ mostra “Falta preencher” com o que falta.
- “Novo programa” só no Manual; “Avaliar” só em Portage e VB-MAPP com itens.
- Excluir programa apaga todas as metas e registros do ciclo aberto, com confirmação e sem volta. Ciclos concluídos não mudam.

### Importar relatório em PDF

- Botão no Protocolo de Avaliação, só no ciclo aberto e só para quem tem `APP_PEI_BOTAO_IMPORTAR_RELATORIO` (a coordenação). O PEI não tem mais o botão.
- O relatório vai direto para o PEI e para a avaliação. O app não mostra o relatório para conferir: pergunta só o que falta, um formulário de cada vez, e quando não há mais o que perguntar importa sozinho o que está completo e abre o PEI. Corrigir o que foi lido é no Protocolo de Avaliação ou no PEI, depois de importado.
- O PDF é lido no aparelho e não é enviado nem guardado. Precisa ter texto: foto ou papel escaneado não é lido.
- Pode escolher vários relatórios do mesmo paciente de uma vez, e eles viram uma importação só. O mais recente com programas é o PEI (programas, metas e data). A tabela do Portage e as folhas do VB-MAPP juntam os meses e as aplicações de todos; o que aparece em mais de um vale o do mais recente. PDF de outro paciente não deixa importar nenhum; PDF que não dá para ler fica de fora com aviso.
- Entram programas, metas, itens, status, procedimento, SD, Resposta, SR+, a data, a tabela de porcentagens do Portage e as folhas do VB-MAPP. Os textos finais não entram.
- A importação passa para o sistema o que antes era feito à mão. Nada é inventado: procedimento, SD, Resposta, SR+ e status que o PDF não traz ficam em branco, o programa entra assim e o PEI marca “Falta preencher”.
- Só pergunta o que impede saber onde gravar: a data, o programa do app, qual item oficial é a meta, porcentagem ilegível do Portage e quadrado do VB-MAPP sem certeza. Um formulário de cada vez, com “Deixar para depois”.
- Nome ou nascimento diferente do cadastro pede confirmação antes de continuar.
- Cada programa é identificado como Portage ou VB-MAPP pelo nome. O que não é de nenhum dos dois é do Manual, e o app pergunta se cadastra como programa novo.
- Em programa do Portage ou do VB-MAPP, meta com a mesma redação de um item oficial entra como esse item. Se for só parecida, a pessoa confirma qual é. A que não existe no protocolo foi escrita à mão e fica no programa dela, na aba do protocolo.
- Meta oficial “Atingida” vira “Sim” na avaliação, e a redação do relatório fica na observação. “Em aquisição” não diz se é “Às vezes” ou “Não”: entra como meta escrita no programa, e a avaliação é feita no Protocolo de Avaliação.
- **[servidor]** Item oficial já respondido e programa que o paciente já tem no Manual não mudam: importar de novo não duplica.
- A data do relatório vira a data da avaliação do ciclo aberto e das respostas. Se o PDF não traz a data, ou ela não serve para o ciclo, o app pergunta.
- Histórico do Portage: cada coluna da tabela é uma avaliação (mês/ano) e todas ficam guardadas, só com as porcentagens. Porcentagem ou mês ilegível é perguntado. Idade em branco não foi avaliada, a não ser que haja idade maior preenchida na mesma coluna: aí também pergunta.
- **[servidor]** Histórico do Portage: porcentagem de 0 a 100 ou “Não se aplica”. Mês que já está guardado não muda.
- Folhas do VB-MAPP: o app lê a cor dos quadrados. Cada marco são duas linhas, com o marco 1 embaixo: as duas pintadas é “Sim”, uma só é “Às vezes”, nenhuma é “Não”. Cor sem certeza, ou nível que não está na folha, é perguntado.
- Cada folha é uma avaliação e precisa do dia, porque costuma trazer só o ano. Para a mais recente, o app sugere a data do relatório.
- **[servidor]** A folha mais recente preenche os marcos da avaliação que ainda não têm resposta. As outras, e a de antes do ciclo aberto, ficam só no histórico. Folha de data já guardada não muda.
- **[servidor]** Se uma meta do relatório é o mesmo marco, vale a resposta da meta, mesmo importada depois da folha.
- O que ficou para depois fica guardado por paciente até completar ou descartar. Ao abrir de novo a importação, aparece só quantas partes faltam. Programa sem programa do app escolhido, avaliação ou folha incompleta não entra e continua guardada.

### Meta “Atingida”

- **[servidor]** Todos os itens a 100% nas 3 últimas sessões com resposta. Sessão sem resposta não conta e subitem já “Sim” não é exigido.
- Só exibição: não muda a avaliação. O status de manutenção prevalece.

### Resultados

- **[servidor]** Percentual do Portage: (Sim + metade de Às vezes) ÷ respondidos. Sem resposta, “Não se aplica”. Alto a partir de 80%, Médio a partir de 50%, abaixo Baixo.
- **[servidor]** Comparativo do Portage: com ciclo concluído, o ciclo 1 contra o ciclo escolhido. Só com o ciclo 1, as 4 avaliações mais recentes: a mais antiga delas (chamada “Primeira”) e a atual.
- **[servidor]** Com histórico do Portage importado, ele e as avaliações do app formam uma série só, por data. No mesmo mês vale a do app. Item que só veio das metas do relatório não conta como avaliação.
- **[servidor]** Cada folha do VB-MAPP importada é mais uma data no gráfico. No mesmo dia vale a resposta do app.
- VB-MAPP: grade de 5 marcos por programa em cada nível, cada um dividido em duas metades. O marco 1 fica embaixo e os níveis descem 3, 2, 1, como na folha do protocolo. Meta parcial pinta só a metade de baixo. Os gráficos do VB-MAPP e do Portage aparecem só nos relatórios em PDF, não na tela do PEI.
- **[servidor]** Programas do VB-MAPP na ordem da folha (Mando, Tato, Ouvinte, MTS, Brincar, Social...), no PEI e no gráfico.
- **[servidor]** VB-MAPP: marco cheio a partir de 90%, metade a partir de 40%, senão vazio.

## 11. Relatório de Evolução

- Aberto só na aba Manual do PEI (não aparece em Portage nem VB-MAPP): é um relatório só por paciente, preenchido uma vez.
- Depende só do paciente. Ordem fixa: resultado do Portage, gráfico do VB-MAPP, metas (Portage, VB-MAPP, Manual), Conduta sugerida (opcional).
- **[servidor]** As metas são as mesmas do PEI. No primeiro ciclo saem sem status.
- **[servidor]** Com ciclo concluído (reavaliação), entram as metas pendentes do ciclo anterior e as de agora, como “Atingida” (virou “Sim”) ou “Em aquisição”. No Manual vale o status gravado ou as 3 sessões a 100%.
- Conduta preenchida é salva; vazia não apaga a anterior.
- Sem dados e sem conduta, mostra “Sem dados”.
- Tabela do Portage como no relatório da clínica: idades nas linhas, uma coluna por avaliação (mês/ano) e Socialização acima de Cognição.
- **[servidor]** A tabela traz as 3 últimas avaliações, uma por ciclo, junto com o histórico importado. Só com o ciclo 1 e sem histórico, a primeira e a atual.
- O gráfico do Portage exige 2 ou mais avaliações.
- **[servidor]** O número do relatório é o total de sessões do paciente.

## 12. Primeira Resposta

- **[servidor]** Considera as 3 últimas sessões do paciente.
- Verde: acerto na primeira tentativa; vermelho: não. O número é o percentual de C entre as respondidas; “—” sem sessão.
- “Atingido”: 100% nas 3 sessões.
- Faixa do programa pela média: Alto (80% ou mais), Médio (50% ou mais), Baixo ou “Sem dados”.

## 13. Resumos

- Por mês, até o atual. Sem paciente, mostra todos, em ordem alfabética e uma folha por paciente.
- **[servidor]** Só sessões assinadas e carimbadas.
- **[servidor]** Cada pessoa vê as sessões que atendeu, mais o que o grupo libera: as dos meus pacientes, as da especialidade ou todas (seção 16). O filtro por terapeuta vale só dentro disso.
- A lista de pacientes segue o mesmo escopo.
- Exporta um paciente ou todos (quando há mais de um).

## 14. PDFs gerados

- Todas as páginas têm cabeçalho da clínica e rodapé com endereço e número da página.
- Portage, VB-MAPP e Evolução levam nota de confidencialidade.
- Nome do arquivo: Paciente - TIPO - data. Abrem em nova aba.

## 15. Notificações

- **[servidor]** Avisa a terapeuta sobre cancelamento e paciente aguardando na recepção. Falta e atestado não avisam.
- **[servidor]** Não avisa se foi a própria terapeuta que alterou nem repete na mesma categoria. Vale 1 hora, e o aviso novo substitui o anterior.
- Tocar no aviso abre a Agenda. O convite para ativar aparece no Início.

## 16. Permissões

Cada usuário pertence a um grupo de permissão. O grupo é montado na Agenda, em Cadastros › Grupos de permissão, e vale para a Agenda, o Financeiro e o app.

### Como funcionam

- Cada código libera uma tela, um botão, um campo ou uma opção. Sem o código, a tela ou o botão some e o campo fica bloqueado.
- Na tela do grupo, as colunas Permissões e Selecionados têm filtro por sistema: ABA (códigos `APP_`), Agenda e Financeiro (códigos `FINANCEIRO_`). Mover todas leva só as que estão no filtro.
- Telas e botões do app mudam no próximo login. Pacientes e resumos mudam na hora.
- **[servidor]** As gravações do app conferem o código do botão também no servidor.
- **[servidor]** O perfil Developer tem todas as permissões. No app, quais pacientes e resumos aparecem vem do grupo, não do perfil.

### Tipos de código

- `APP_<TELA>`: abre a tela do app. Ex.: `APP_PROTOCOLO`, `APP_PEI`, `APP_RESUMOS`.
- `APP_<TELA>_…`: botão, campo ou opção dentro da tela. Ex.: `APP_PROTOCOLO_FILTRO_SELECT_PORTAGE` libera só o Portage no Protocolo; `APP_SESSAO_CAMPO_MANUTENCAO`, o S/N da manutenção.
- Sem `APP_`: telas e ações da Agenda (`AGENDA_`, `CADASTRO_`, `DASHBOARD_`…) e do Financeiro (`FINANCEIRO_`).

### Pacientes e resumos

- “Meus pacientes” são os que têm atendimento na agenda do usuário.
- Lista de pacientes do app (Protocolo, PEI, Primeira Resposta, Resumos): os meus pacientes. `APP_PACIENTES_ESPECIALIDADE` soma os atendidos pelos terapeutas da especialidade; `APP_PACIENTES_TODOS` libera todos.
- Resumos: sempre as sessões que o usuário atendeu. `APP_RESUMOS_ESCOPO_MEUS_PACIENTES` soma as de qualquer terapeuta com os meus pacientes; `APP_RESUMOS_ESCOPO_ESPECIALIDADE`, as dos terapeutas da especialidade; `APP_RESUMOS_ESCOPO_TODOS`, todas. A lista de pacientes dos Resumos acompanha.
- Especialidade: cada uma tem o código `APP_ESPECIALIDADE_<código>`. O grupo marca quantas quiser, por exemplo Fono e Psicopedagogia. Sem nenhuma marcada, vale a especialidade do cadastro de terapeuta da pessoa: um único grupo serve para as coordenadoras de todas as especialidades.
- **[servidor]** O recorte é feito no servidor. Especialidade nova ganha o código no cadastro, e renomear atualiza a descrição.
- **[servidor]** Na implantação, os grupos que já existiam mantiveram o que viam: todos ganharam `APP_PACIENTES_TODOS`, e os sem usuário de perfil Terapeuta ganharam `APP_RESUMOS_ESCOPO_TODOS`. Grupo novo começa só com os meus pacientes e as próprias sessões.

### Grupos da clínica

- **[servidor]** Os grupos já vêm criados com estas permissões. Dá para ajustar cada um na tela de grupos. Se já existia um grupo com o mesmo nome, ele não foi alterado.

| Grupo | Telas | Pacientes | Resumos |
|---|---|---|---|
| TERAPEUTA (TO, Fono, Psicopedagogia, Musicoterapia, Psicomotricidade, Fisioterapia) | Agenda e Resumos | Meus pacientes | Só as que atendeu |
| TERAPEUTA AT | Agenda e Resumos | Meus pacientes | Só as que atendeu |
| TERAPEUTA COORDENADOR (TO, Fono, Psicopedagogia) | Agenda e Resumos | Meus pacientes | + da especialidade |
| TERAPEUTA PSICÓLOGO APLICADOR | Início, Agenda, Sessão (com manutenção), Metas, PEI sem o Relatório de Evolução, Primeira Resposta, Resumos. Sem Protocolo e sem abrir novo ciclo de avaliação | Meus pacientes | + dos meus pacientes |
| TERAPEUTA PSICÓLOGO LÍDER | O do Aplicador + Protocolo só com o Portage, sem relatório | Meus pacientes | + dos meus pacientes |
| TERAPEUTA PSICÓLOGO SUPERVISOR | App inteiro, todos os protocolos e relatórios | Meus pacientes | + dos meus pacientes |
| TERAPEUTA PSICÓLOGO COORDENADOR | App inteiro, todos os protocolos e relatórios | + da especialidade | + da especialidade |
| Terapeuta Administradora | Todas as permissões | Todos | Todas |
