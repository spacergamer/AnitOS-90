# AnitOS '90

**AnitOS '90** é um sistema operacional da **Anitope Science**, sendo uma distribuição AnitOS para computadores com arquitetura 32bits. Desenvolvido inicialmente pelo americano Charles Coleman, esse sistema operacional se apresenta de maneira diferente de outros, além de ser composto predominantemente por software livre e de código aberto, o seu desenvolvimento é focado na elegância e simplicidade.

// Criado por Spacer para organizar campanhas e jogar RPG online. O site reúne gerenciamento de personagens, ferramentas para Mestres e Jogadores e salas de jogo com comunicação em tempo real.

 
## Sobre a Anitope Network

O AnitOS '90 também funciona como uma plataforma social, reunindo diferentes ferramentas e ambientes em um único lugar. Seu desenvolvimento busca integrar comunicação, organização e entretenimento, mantendo a identidade visual e a proposta da Anitope Science.

## Recursos

- **AnitOS '90:** ambiente principal da plataforma, com páginas de início, perfis, amigos, comunidades e correio.
- **ANITOPE LIVE MESSENGER:** mensageiro integrado às páginas do AnitOS, com conversas privadas, grupos e comunicação em tempo real.
- **EDWARD EE2E:** sistema de proteção das conversas do mensageiro, com recursos de criptografia e gerenciamento de sessões.
- **EDWARD Account Vault:** gerenciamento de dispositivos e sessões vinculados à conta, com proteção por senha.
- **Campanhas:** ambiente dedicado à criação e organização de campanhas de RPG.
- **ANITOPE BOARD:** painel para organizar campanhas, personagens, atos e capítulos. Integrado ao AnitOS '90 e desenvolvido a partir do projeto original do AnitOS '89.
- **Salas de RPG (RGN):** criação de salas por código, comunicação entre jogadores e rolagem de dados de D4, D6, D8, D10, D12, D20 e D100.
- **Contas AnitOS:** cadastro por nome de usuário exclusivo e senha, sem exigir email para novas contas. Inclui recuperação de conta e identificação de usuários.
- **Comunidades:** espaços para reunir usuários e compartilhar publicações e interações.
- **AnitOS '90 Pro:** acesso adicional ativado por chave de membro.

## Acessar o site

- **Início:** [AnitOS '90](https://anitos-rgn-system-91.onrender.com/)
- **Conta:** [Entrar ou criar conta](/login.html)
- **Perfis:** [/profiles](/profiles)
- **Amigos:** [/friends](/friends)
- **Comunidades:** [/community](/community)
- **Correio:** [/mailbox](/mailbox)
- **Campanhas:** [/campaigns](/campaigns)
- **ANITOPE BOARD:** [/anitopeboard/](/anitopeboard/)
- **Salas RGN:** [/room.html](/room.html)
- **Sobre a Anitope Network:** [/about.html](/about.html)

## Tecnologias

Node.js, Express, Socket.IO e PostgreSQL, utilizando o pacote `pg` para comunicação com o banco de dados. O banco de dados pode ser hospedado no Supabase.

O projeto também utiliza mecanismos de segurança para proteger as contas, as requisições e a comunicação entre os usuários.

## Executar localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm start
```

Configure `DATABASE_URL` com uma conexão PostgreSQL para persistir contas e dados. Sem essa configuração, alguns recursos podem funcionar apenas em memória e os dados não serão mantidos após o encerramento do servidor.

Contas novas não usam email; contas antigas podem usar o email somente uma vez para migrar para o novo identificador. Não armazene credenciais ou chaves privadas no código-fonte.

Para executar os testes automatizados do projeto:

```bash
npm test
```

---

**Anitope Science - AnitOS '90**

*A Ciência Salvando Vidas desde 1972.*
