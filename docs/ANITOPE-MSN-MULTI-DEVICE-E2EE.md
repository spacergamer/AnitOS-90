# ANITOPE MSN — protocolo multi-dispositivo E2EE

Status: **fundação de persistência / protocolo em implementação**.

## Objetivo e invariantes

- Uma conta pode autorizar várias identidades criptográficas independentes.
- Cada dispositivo gera e mantém suas próprias chaves ECDH P-256 e ECDSA P-256 no IndexedDB. Chaves privadas nunca são enviadas ao servidor.
- O servidor armazena chaves públicas, provas de autorização, envelopes cifrados e metadados; nunca armazena texto claro nem chaves privadas.
- As chaves e os envelopes legados permanecem válidos. Mensagens privadas v1 e grupos v2 não são reescritos.
- Revogar um dispositivo impede novos acessos e novos envelopes para ele; não apaga retroativamente cópias que o dispositivo já recebeu.

## Pareamento proposto

1. O novo navegador cria sua identidade local e solicita um desafio de curta duração.
2. O servidor registra o desafio, nonce aleatório, chaves públicas candidatas e expiração.
3. O navegador já autorizado exibe os dados do novo dispositivo e exige confirmação explícita.
4. O dispositivo autorizado assina, com sua chave ECDSA privada, um documento canônico que vincula nonce, conta, ID do desafio, chaves públicas, fingerprint, rótulo e hash do pacote de transferência.
5. O servidor valida assinatura, expiração, estado pendente e dispositivo aprovador ativo; só então registra o novo dispositivo.
6. O novo navegador recebe o pacote cifrado e o abre com sua chave privada local.

Um código de pareamento isolado nunca é prova de autorização. Desafios expiram, são de uso único e não podem ser aprovados por dispositivo revogado.

## Histórico

O dispositivo original pagina o histórico que já consegue abrir, verifica as assinaturas legadas e cria envelopes novos destinados exclusivamente à chave pública do dispositivo autorizado. Para cada mensagem, o envelope auxiliar é vinculado ao ID da mensagem; o envelope original permanece inalterado. O mesmo procedimento se aplica a mensagens de grupo, respeitando a participação atual e o histórico que o dispositivo original consegue descriptografar.

As tabelas `anitos_chat_message_device_envelopes` e `anitos_chat_group_message_device_envelopes` são sidecars cifrados, não substitutos dos payloads originais.

## Mensagens futuras

- Privadas: novo formato versionado com um envelope de chave de conteúdo para cada dispositivo ativo do remetente e do destinatário.
- Grupos: novo formato versionado com envelope para cada dispositivo ativo de cada participante atual.
- A assinatura ECDSA cobre o ciphertext, contexto da conversa/grupo, remetente e lista ordenada de destinatários/dispositivos.
- O servidor valida que a lista de destinatários corresponde ao conjunto de dispositivos ativos no momento do envio.
- Clientes antigos continuam lendo v1/v2; novos clientes leem os formatos legados e o novo formato.

## Revogação e segurança operacional

- Revogação autenticada e assinada por um dispositivo ainda ativo.
- Limite de dispositivos por conta, rate limits, nonce de uso único, expiração curta, proteção contra replay e auditoria.
- Operações de re-envelope idempotentes e paginadas, com retomada após falha de rede.
- Não remover nem substituir a identidade original automaticamente. Não limpar IndexedDB como tentativa de recuperação.

## Estado desta entrega

A primeira etapa adiciona o esquema de dispositivos, desafios e sidecars; também foram adicionados endpoints autenticados para listar dispositivos, iniciar/consultar pareamentos, aprovar um novo dispositivo com assinatura ECDSA de um dispositivo ativo e revogar outro dispositivo com assinatura. O limite atual é de oito dispositivos ativos por conta, com desafio de cinco minutos, nonce aleatório e limites de frequência para iniciar, aprovar e revogar.

O endpoint autenticado `GET /api/chat/devices` também retorna os pareamentos pendentes da própria conta, incluindo as chaves públicas e o nonce necessários para que o dispositivo já autorizado apresente e aprove a solicitação. `GET /api/chat/devices/pairings/:id` retorna as chaves públicas do pedido específico para consulta pelo navegador solicitante. Esses dados nunca incluem chaves privadas.

O cliente agora cria uma identidade independente por navegador, inicia o pedido de pareamento, aguarda a aprovação e valida o pacote de confirmação cifrado. No navegador já autorizado, o botão **Dispositivos** lista solicitações pendentes e permite aprová-las com assinatura ECDSA do dispositivo atual. A identidade legada é reconhecida como `legacy-primary`; identidades pareadas guardam seu próprio `deviceId` no IndexedDB e são verificadas contra o registro de dispositivos ativos. A chave privada original não é exportada nem substituída.

O navegador original agora re-envelopeia o histórico privado (até 150 mensagens recentes por contato) e de grupos (até 200 mensagens recentes por grupo) para a chave pública do dispositivo recém-aprovado. Os envelopes auxiliares são assinados pelo dispositivo de origem, enviados em lotes de até 50 e limitados a menos de 20 requisições por minuto por categoria. O novo navegador valida a assinatura do envelope auxiliar e a assinatura original da mensagem antes de abrir o conteúdo. A operação é idempotente e pode ser repetida pelo navegador original no menu **Dispositivos**, inclusive para retomar uma sincronização interrompida.

Ainda faltam os novos formatos de mensagens privadas/de grupo para todos os dispositivos ativos e testes ponta a ponta com navegadores reais. Por segurança, o envio de mensagens a partir de dispositivos pareados permanece bloqueado até a implementação dos envelopes futuros multi-dispositivo. Portanto, esta etapa **não ativa ainda a sincronização multi-dispositivo completa**. Não anunciar a funcionalidade como concluída.


## EDWARD v3 — enforcement and complete history traversal

- The server now requires the explicit `X-Anitope-Protocol: 3` header on protected ANITOPE MSN routes. Unsupported clients receive HTTP 426 and cannot send or read protected private/group traffic. The Global Room, presence, and contact-list endpoints remain outside this gate; Global Room is still explicitly non-E2EE.
- Private and group history endpoints accept a stable cursor composed of `created_at` + `id`, with bounded page sizes and a `hasMore/nextCursor` response. This avoids timestamp collisions and removes the previous 150/200-message ceiling from device-history preparation.
- The original authorized device now traverses every cursor page when preparing private and group history envelopes for a paired device. Existing message payloads and local private keys are not rewritten.
- This stage does **not** yet enable new devices to send messages, nor does it replace the original-device-assisted history rewrapping model with an account archive key. Those require the next EDWARD protocol step (per-device message-key envelopes and server validation of the complete active-device recipient set).


## EDWARD v3 — mensagens endereçadas a dispositivos

A implementação EDWARD v3 adiciona envelopes individuais para cada dispositivo ativo:

- Antes de enviar uma DM, o cliente consulta o registro dos dispositivos ativos dos dois amigos. Para grupos, consulta o registro de todos os participantes.
- Uma única chave de conteúdo AES-GCM cifra o corpo da mensagem. O cliente cria uma chave de envelope ECDH/HKDF distinta para cada par `userId + deviceId` e envolve a chave de conteúdo em cada dispositivo.
- A assinatura ECDSA do remetente cobre o conteúdo cifrado, o identificador do dispositivo remetente e a lista ordenada completa de destinatários. O servidor verifica essa assinatura com a chave pública registrada para o dispositivo.
- O servidor compara a lista recebida com todos os dispositivos ativos no momento do envio. DMs exigem ao menos um dispositivo ativo por participante; grupos exigem ao menos um dispositivo ativo por membro. Omissões, duplicatas, dispositivos revogados e dispositivos não registrados são rejeitados.
- Ao ler uma mensagem v3, o cliente procura somente o envelope correspondente ao próprio `userId + deviceId`, verifica a assinatura do dispositivo remetente e abre a chave de conteúdo localmente.
- Mensagens privadas legadas v1 e mensagens de grupo legadas v2 continuam legíveis, incluindo o histórico já preparado por sidecars. Novos envios, inclusive o conteúdo cifrado de convites de grupo, usam v3.
- Revogar um dispositivo o remove das listas de destinatários dos próximos envios. A revogação não apaga cópias ou conteúdo que o dispositivo já conseguiu descriptografar.

### Limites que permanecem

- O histórico anterior ao pareamento ainda depende de um dispositivo autorizado que consiga re-criptografar as chaves antigas. A chave de arquivo por conta e a importação confirmada Sim/Não ainda não foram implementadas.
- A sincronização multi-dispositivo das novas mensagens passa a ser direta: cada mensagem v3 já inclui envelopes para todos os dispositivos ativos conhecidos no instante do envio.
- O corpo em texto claro existe transitoriamente na memória/DOM do dispositivo enquanto o usuário escreve ou lê. O servidor recebe e persiste somente o payload cifrado.


## EDWARD — explicit history import choice

When a browser creates a new device-pairing request, it now asks **“Importar conversas da conta?”** with explicit **Sim** and **Não** choices. The preference is stored with the pairing request and included in the existing signed approval document and encrypted pairing proof, preventing the approving device from silently changing the choice.

- **Sim:** after approval, the authorized original device prepares the encrypted history envelopes for that new device, including private conversations and groups.
- **Não:** the device is authorized without importing previous history. It still receives new messages addressed to all active devices after pairing.
- Closing or dismissing the prompt is treated as **Não**.

This step uses the existing source-device-assisted history rewrapping. It does not yet provide a standalone account archive key or recovery when every authorized device is lost; those remain separate EDWARD work items.


## EDWARD Account Vault — foundation design

The Account Vault is an account-scoped archive-key layer, separate from device message-encryption keys.

### Key hierarchy and storage

- Each account has a random 256-bit Archive Key for each key epoch. The Archive Key is generated on an authorized client and is never uploaded in plaintext.
- Every active device receives its own ECDH P-256 / HKDF-SHA-256 / AES-256-GCM envelope for the current Archive Key. The server stores only the ephemeral public key, nonce, and ciphertext.
- The user-held recovery code derives a wrapping key with PBKDF2-HMAC-SHA-256 (600,000 iterations and a random 128-bit salt). That wrapping key encrypts the Archive Key with AES-256-GCM. The recovery code is shown once and must be stored outside the account/browser.
- Recovery metadata and device envelopes are versioned. Key epochs are immutable; rotating the current epoch protects future archive entries while older epochs remain necessary to open previously archived history.

### Message archive envelopes

Private and group message content keys receive separate account-specific archive envelopes. A DM may therefore have one archive envelope for each participant's own vault; a group message can have one for each member account. These sidecars are independent from the existing EDWARD v3 per-device recipient envelopes and do not rewrite message payloads.

### Revocation and recovery semantics

- Before revocation is finalized for an account with a vault, an active device must create a new Archive Key epoch, a new recovery wrap, and envelopes for every remaining active device. The revoked device must not receive the new epoch.
- Previously archived content remains readable with the old epoch by a device that already obtained that key. Revocation cannot erase data or keys already copied by a device.
- Losing every device is recoverable only if the user still has the recovery code. If both all devices and the recovery code are lost, the archive is cryptographically unrecoverable.
- The server cannot reset, reconstruct, or email the recovery code.

### Implementation status

The Account Vault integration now includes:

- Client-generated 256-bit archive keys with device-specific ECDH envelopes.
- A one-time recovery code wrapping every key epoch with PBKDF2-SHA-256 (600,000 iterations) and AES-256-GCM.
- Device pairing that transfers all archive-key epochs only inside the authenticated encrypted transfer.
- Recovery enrollment after total device loss. The recovery flow creates a new key epoch, enrolls a new device, and revokes previously registered devices.
- Account-specific private and group archive envelopes for decrypted message content keys.
- Full accessible private and group history backfill after Vault initialization, plus archive-envelope backfill during device history transfer and automatic archival as messages are decrypted.
- Per-device history-import consent is enforced by signed archive reads and history rewrapping; choosing “Não” exposes only messages created after that device was authorized. A later explicit resync can enable historical access.
- Signed rotation before device revocation. Previous epochs remain available to preserve old history.

The server stores only encrypted wraps, public keys, signatures, and opaque message-key envelopes. It never receives archive keys or recovery codes in plaintext.

### Remaining validation

Real two-browser interoperability tests, PostgreSQL migration/transaction testing, interrupted bulk-history recovery, and broader security review are still required before production release. The implementation PR remains a draft until those checks pass.


## EDWARD Account Vault — recuperação vinculada à conta

Novos Account Vaults protegem a Archive Key com uma chave derivada localmente da senha atual da conta usando PBKDF2-HMAC-SHA-256 (600.000 iterações) e salt aleatório por época. A senha é enviada somente ao endpoint autenticado de verificação de credenciais, que a valida sem armazená-la nem usá-la como chave do Vault. A chave derivada nunca é enviada; a API do Vault recebe apenas o envelope AES-GCM cifrado e seus metadados.

- Não há mais código aleatório de recuperação para novos Vaults.
- A recuperação em um novo navegador solicita a senha atual da conta e registra o novo dispositivo com assinatura local.
- A rotação de época cria novos envelopes protegidos pela senha informada.
- Vaults antigos permanecem compatíveis com o formato de código anterior; a recuperação de épocas antigas pode exigir o código legado até a migração.
- Alterar a senha da conta exige re-proteger as épocas do Vault em um dispositivo autorizado. Perder todos os dispositivos e também a senha que protege o Vault torna o arquivo irrecuperável.
