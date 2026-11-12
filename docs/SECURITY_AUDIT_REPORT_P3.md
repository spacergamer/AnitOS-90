# Relatório de Auditoria de Segurança — ANITOPE-90
## Etapa 4 — P3 | Auditoria automatizada concluída; reteste externo pendente

**Data:** 12 de novembro de 2026  
**Repositório:** https://github.com/spacergamer/AnitOS-90  
**Branch de trabalho:** security/p3-audit-validation-2026-11  
**Base:** main, após merge da PR #101  
**Escopo histórico:** o pentest original avaliou o servidor antigo anitos-rgn-system-91.onrender.com. Este relatório acompanha a revisão do código atual do repositório; não presume que o ambiente hospedado seja idêntico sem confirmação operacional.

## 1. Objetivo

Registrar eventos suspeitos, acompanhar tentativas de login e recuperação, repetir os controles automatizados associados aos achados do pentest e verificar regressões funcionais. A suíte automatizada passou no GitHub Actions para o commit 3288a94769909f7e1840a5ab1b4891a6c643c204. A repetição dos casos no ambiente hospedado pelo pentester continua pendente.

## 2. Monitoramento implementado nesta etapa

- Persistência de eventos em anitos_security_events.
- Eventos de login, recuperação de conta e renovação do código de recuperação: sucesso e falha.
- Eventos de bloqueio por rate limit, rejeição CSRF/origem e origem inválida no handshake Socket.IO.
- Endereço IP e identificador de conta armazenados apenas como HMAC-SHA-256; senhas, códigos, cookies, tokens, respostas de segurança e corpos de requisição não são registrados.
- Retenção de 90 dias, com limpeza periódica.
- Consulta dos últimos 30 dias em GET /api/security/events, restrita a contas com privilégio de desenvolvedor. Limite de 1 a 200 eventos por resposta.

## 3. Matriz de reteste dos achados originais

| Achado / comportamento | Controle atual a verificar | Evidência automatizada | Situação preliminar |
|---|---|---|---|
| Recuperação de conta sem proteção suficiente | Código de uso único, hash, expiração e invalidação de sessões | test-account-recovery.js | Mitigação presente no código; reteste externo pendente |
| Tentativas ilimitadas de login/recuperação | Rate limit persistente por IP/identidade e por rota | test-security-rate-limits.js, test-account-recovery.js | Mitigação presente; reteste externo pendente |
| Código de recuperação exposto na resposta HTTP | Respostas não devem conter o código ou hash | test-account-recovery.js, test-password-policy.js | Teste automatizado existente; reteste externo pendente |
| Saturação por excesso de requisições | Limites globais por IP/rota e limites Socket.IO | test-security-rate-limits.js, test-http-security.js | Mitigação parcial por origem; proteção volumétrica do provedor continua necessária |
| Publicações em sequência sem bloqueio | Limite por usuário e IP na criação de posts | test-security-rate-limits.js (middleware de autenticação e publicações) | Controle presente no código; reteste de carga controlada pendente |
| Limites e validação de JSON insuficientes | Content-type, tamanho por rota, profundidade e estrutura | test-api-json-limits.js, test-data-integrity.js | Cobertura automatizada existente; CI pendente |
| Enumeração de usuários | Respostas genéricas em login e recuperação | test-account-recovery.js e reteste dedicado | Parcial: cadastro ainda pode distinguir nome de usuário duplicado por resposta 409 |
| IDOR em fichas/campanhas | Autorização por proprietário/membro em cada rota | test-community-private-access.js, test-player-character-privacy.js e demais regressões | Cobertura automatizada existente; CI pendente |
| XSS/sanitização HTML | Sanitização de conteúdo e atributos perigosos | test-data-integrity.js, test-board-sync*.js | Controles presentes; XSS armazenado não foi confirmado no pentest original |
| Cabeçalhos HTTP ausentes | CSP, HSTS, nosniff, frame denial, Referrer e Permissions Policy | test-http-security.js | Implementado na Etapa 3; reteste externo pendente |

## 4. Riscos residuais identificados na revisão

1. **Renovação do código por respostas de segurança:** POST /api/auth/reveal-recovery-code ainda permite definir um novo código com nome de usuário e respostas a perguntas pessoais. O rate limit reduz tentativas, mas respostas como comida/animal favoritos não são um fator forte de autenticação. Recomenda-se exigir sessão autenticada ou reautenticação por senha para renovar o código.
2. **Exclusão de conta sem reautenticação:** POST /api/auth/delete-account exige sessão válida, mas o código atual não exige a senha atual antes da exclusão. A interface confirmar a ação não equivale a reautenticação no servidor.
3. **Enumeração no cadastro:** a resposta HTTP 409 para nome de usuário já utilizado permite distinguir nomes existentes durante o cadastro.
4. **Saturação distribuída:** os limites de aplicação são principalmente por IP/identidade. Eles não substituem proteção anti-DDoS, limites de conexão e controles de borda do provedor.

Esses itens não devem ser classificados como corrigidos apenas porque os testes de regressão passaram.

## 5. Funcionalidades a validar manualmente

- Login, logout, renovação e expiração de sessão.
- Cadastro e conclusão de perfil.
- Recuperação de conta e renovação do código.
- Feed, criação/edição/exclusão de publicações e respostas.
- Amigos, bloqueios e comunidades públicas/privadas.
- Campanhas, fichas, permissões e sincronização do ANITOPEBOARD.
- Salas RGN, Socket.IO, reconexão e rolagens.
- Carregamento de páginas sob CSP e funcionamento de mídias/iframes permitidos.

## 6. Evidência de CI

A execução automatizada passou no SHA 3288a94769909f7e1840a5ab1b4891a6c643c204:

- [AnitOS checks — run 43325531592](https://github.com/spacergamer/AnitOS-90/actions/runs/43325343352)
- [Validate AnitOS '90 — run 43325531434](https://github.com/spacergamer/AnitOS-90/actions/runs/43325343561)
- [Security P0 validation — run 43325531787](https://github.com/spacergamer/AnitOS-90/actions/runs/43325343478)

## 7. Limitações e próximos critérios de aceite

- Repetir a execução automatizada no SHA final após a atualização deste relatório.
- O pentester deve repetir os casos originais contra o ambiente atual, com escopo e janela de teste acordados, sem teste de carga destrutivo em produção.
- Os resultados do ambiente hospedado devem ser anexados como evidência separada dos testes locais.
- A auditoria só pode ser encerrada após classificar cada achado como corrigido, mitigado, aceito ou ainda aberto, com evidência correspondente.

**Status:** auditoria automatizada aprovada; reteste externo do pentester e validação funcional no ambiente hospedado ainda pendentes. Este documento não representa certificação externa nem afirma que um novo pentest já foi executado.
