# ANITOPE MSN — Arquitetura de histórico por conta e múltiplos dispositivos

## Objetivo

O histórico é propriedade da conta ANITOPE, não de um navegador. Depois de autenticar e autorizar um dispositivo, a pessoa deve encontrar as mesmas conversas privadas e de grupo, com mensagens novas chegando em tempo real. O PostgreSQL é a fonte persistente; IndexedDB é armazenamento local de identidade/chaves e cache descartável.

## Estado atual confirmado no código

- O servidor já instancia Socket.IO em `server.js`, mas o fluxo do Messenger ainda consulta mensagens por HTTP em intervalos de 2,5 segundos.
- Mensagens privadas já são persistidas em `anitos_chat_messages`; o endpoint de histórico retorna atualmente até 150 mensagens.
- Mensagens de grupo já são persistidas em `anitos_chat_group_messages`; o endpoint retorna atualmente até 200 mensagens.
- Os payloads privados e de grupo são envelopes E2EE. O servidor guarda os envelopes, não o texto claro dessas conversas.
- A identidade E2EE atual é única por conta no servidor, mas a chave privada correspondente fica no IndexedDB do navegador que a criou. `getIdentity()` recusa gerar outra identidade quando já existe uma chave pública registrada para a conta. Portanto, a persistência do histórico já existe, mas um segundo navegador ainda não tem as chaves necessárias para ler esse histórico.
- A Sala Global é um fluxo separado e atualmente armazena conteúdo em texto claro. Ela não deve ser misturada silenciosamente ao escopo E2EE desta arquitetura.

## Princípios invariáveis

1. **PostgreSQL é a fonte da verdade.** Nenhuma mensagem pode depender de localStorage, IndexedDB, memória da página ou cache para existir.
2. **Persistir antes de notificar.** O servidor grava e confirma a mensagem antes de emitir o evento Socket.IO.
3. **Socket.IO transporta notificações, não histórico.** Ao conectar, reconectar ou trocar de conversa, o cliente busca no banco tudo que falta usando cursor.
4. **O servidor nunca recebe texto claro nem chave privada.** Criptografia, descriptografia, derivação de chaves e validação de assinatura acontecem no cliente.
5. **Autorização no servidor.** O usuário autenticado, remetente, destinatários e membros do grupo são determinados/validados no backend; nunca confiar em IDs fornecidos pelo cliente para conceder acesso.
6. **Entrega idempotente.** Eventos podem se repetir ou chegar fora de ordem; o cliente deduplica por ID e ordena pelo cursor persistente.
7. **Compatibilidade.** Mensagens já armazenadas e o protocolo E2EE v1/v2 continuam legíveis durante a migração. Não rotacionar nem sobrescrever chaves existentes automaticamente.

## Arquitetura-alvo

### 1. Persistência e leitura do histórico

Manter as tabelas atuais de mensagens como armazenamento canônico. Evoluir os endpoints de histórico para paginação por cursor estável (timestamp + ID, ou sequência monotônica), com limite por página. A primeira carga traz a página mais recente; rolagem para cima busca páginas anteriores. O cliente não deve depender de um limite fixo de 150/200 para representar o histórico inteiro.

Cada mensagem mantém ID imutável, remetente, destinatário/grupo, payload cifrado e data de criação. Exclusão de conta e exclusão de grupo continuam respeitando as FKs e regras existentes.

### 2. Tempo real com Socket.IO

- Reutilizar a instância Socket.IO já criada em `server.js`.
- Na conexão, validar o cookie de sessão contra `anitos_sessions` e o estado de moderação. A conexão sem sessão válida não pode entrar em salas de chat.
- Após autenticação, associar o socket a uma sala privada derivada do ID do usuário, por exemplo `chat:user:<id>`.
- Depois do INSERT confirmado, emitir somente um evento de nova mensagem aos participantes autorizados. Para grupos, emitir apenas aos membros atuais do grupo.
- Eventos transportam ID, escopo/conversa e cursor; o cliente recupera o payload persistido pelo endpoint autorizado. Não usar o evento como única cópia da mensagem.
- Na reconexão, executar sincronização incremental pelo cursor antes de considerar a conversa atualizada.
- Logout, sessão expirada, suspensão ou banimento devem impedir novas conexões/entregas; sockets existentes precisam ser desconectados ou revalidados.

### 3. Identidade E2EE por conta e dispositivos autorizados

Este é o bloqueio arquitetural principal. A chave privada atual é não exportável e está guardada no IndexedDB do dispositivo original. Não é seguro nem tecnicamente correto copiar o IndexedDB ou enviar essa chave em claro ao servidor.

A evolução deve introduzir **dispositivos E2EE registrados**:

- Cada dispositivo gera seu próprio par ECDH e par de assinatura no navegador.
- O servidor armazena somente chaves públicas, fingerprint, estado do dispositivo e metadados de vínculo.
- Um dispositivo novo é autorizado por um dispositivo já confiável (por exemplo, pareamento presencial via QR com segredo efêmero e confirmação explícita nos dois lados).
- O dispositivo antigo usa suas chaves locais para preparar envelopes de chave de conteúdo destinados ao novo dispositivo. A chave privada nunca sai do dispositivo antigo.
- Os envelopes de acesso ao histórico são vinculados ao ID da mensagem, ao dispositivo destinatário e à versão do protocolo; são autenticados por assinatura. O servidor só armazena esses envelopes cifrados.
- Para mensagens futuras, o remetente cifra o conteúdo uma vez e inclui envelopes da chave de conteúdo para os dispositivos autorizados do remetente e do destinatário. Em grupos, inclui envelopes para os dispositivos autorizados de cada membro.
- Revogar um dispositivo impede que ele receba mensagens futuras. A revogação não apaga o acesso que ele já teve a mensagens antigas; isso é uma propriedade inevitável de sistemas E2EE.

**Migração do histórico existente:** o dispositivo antigo continua sendo a autoridade capaz de abrir os envelopes v1/v2 atuais. Durante o pareamento, ele deve gerar envelopes adicionais para o dispositivo novo, sem alterar o payload original nem fingir que o novo dispositivo já possui a chave antiga. Para mensagens privadas, o envelope adicional pode ser uma tabela/registro lateral assinado pelo dispositivo confiável. Para grupos, o mesmo mecanismo lateral evita alterar a assinatura original do remetente. A migração deve ser retomável e idempotente.

### 4. Modelo de dados proposto

A confirmar por migration revisada antes de aplicar:

- `anitos_chat_devices`: dispositivo, usuário, chaves públicas ECDH/assinatura, fingerprint, nome, criado_em, último_acesso, revogado_em.
- `anitos_chat_device_links` (ou fluxo equivalente): desafios efêmeros de pareamento, expiração, estado e dispositivos envolvidos; segredos efêmeros nunca persistidos em claro.
- `anitos_chat_message_key_envelopes`: message_id, recipient_device_id, encrypted_key_envelope, signer_device_id, signature, protocol_version, created_at.
- `anitos_chat_group_message_key_envelopes`: equivalente para mensagens de grupo, com group_message_id.

Os nomes e constraints finais serão ajustados ao padrão de IDs/FKs real do banco. Índices devem suportar busca por mensagem e dispositivo; unicidade impede envelopes duplicados para o mesmo par mensagem/dispositivo.

### 5. Cliente Messenger

- Remover o polling de mensagens como mecanismo primário; manter apenas fallback de recuperação se a conexão em tempo real cair.
- Abrir conversa: carregar a página mais recente do PostgreSQL, descriptografar localmente e registrar o cursor mais alto.
- Evento recebido: buscar a mensagem/envelope pelo endpoint autorizado, deduplicar por ID, descriptografar e atualizar a interface.
- Reconexão: buscar tudo após o cursor local; não confiar em eventos perdidos.
- Troca de dispositivo: desbloquear/parear as chaves localmente, baixar histórico e descriptografar no navegador.
- IndexedDB guarda chaves privadas locais e cache opcional; limpar cache não remove mensagens do banco.

## Sequência de implementação

### Fase 0 — especificação e proteção
- Registrar invariantes e fluxo de migração.
- Inspecionar todas as rotas, constraints, migrations e testes atuais antes de alterar código.
- Criar testes de autorização para Socket.IO e testes de que payloads nunca são convertidos em texto claro no servidor.

### Fase 1 — histórico de conta confiável
- Adicionar paginação por cursor às conversas privadas e grupos.
- Testar que uma nova sessão/navegador consegue baixar todas as mensagens cifradas, mesmo antes de conseguir descriptografá-las.
- Tornar a recuperação de histórico independente de cache local.

### Fase 2 — tempo real
- Autenticar sockets para chat sem quebrar os sockets legados das salas RGN.
- Emitir eventos privados/grupo após persistência.
- Adicionar sincronização incremental na conexão/reconexão.
- Remover o polling de mensagens após testes de reconexão e entrega duplicada.

### Fase 3 — múltiplos dispositivos E2EE
- Adicionar registro/revogação de dispositivos.
- Implementar pareamento autenticado entre dispositivos.
- Implementar envelopes por dispositivo para mensagens novas.
- Implementar envelopes laterais assinados para acesso ao histórico antigo.
- Validar grupos, rotação/revogação e recuperação de falhas.

### Fase 4 — Sala Global
- Tratar separadamente a Sala Global: decidir e implementar um protocolo compatível com o requisito de privacidade antes de afirmar que ela é E2EE. Não migrar texto claro para E2EE sem plano de compatibilidade e comunicação aos usuários.

## Critérios de aceite

- Entrar na mesma conta em dois navegadores mostra o mesmo histórico persistido.
- Mensagem enviada em um navegador aparece no outro sem polling contínuo.
- Desconectar a rede, receber mensagens e reconectar recupera todas as mensagens faltantes, sem duplicatas.
- Limpar cache/IndexedDB não apaga histórico persistido.
- Um dispositivo não autorizado não consegue descriptografar mensagens nem entrar em salas privadas.
- O banco e o servidor não recebem texto claro nem chaves privadas.
- Revogar dispositivo bloqueia novas entregas e mantém a integridade do histórico.
- Conversas privadas e grupos existentes continuam acessíveis durante a migração.
