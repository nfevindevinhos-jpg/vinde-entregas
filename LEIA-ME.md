# Vinde Entregas: como colocar no ar

App de celular para rotas de entrega e cadastro das casas de Trancoso, Arraial e região, com pin pelo GPS.
Custo: R$ 0 (Supabase grátis + GitHub Pages grátis). Tempo: uns 15 minutos.

---

## Parte 1: banco de dados (Supabase)

1. Entre em **supabase.com**, crie uma conta (pode ser com o GitHub) e clique em **New project**.
   - Nome: `vinde-entregas`
   - Senha do banco: crie uma e guarde
   - Região: **South America (São Paulo)**
2. Quando o projeto terminar de criar, vá em **SQL Editor > New query**, cole o conteúdo inteiro do arquivo `schema-supabase.sql` e clique em **Run**. Tem que aparecer "Success".
3. Vá em **Authentication > Sign In / Providers > Email**:
   - **Desligue** "Confirm email"
   - Deixe **ligado** "Allow new users to sign up" (quem se cadastrar sozinho entra desativado e não vê nada; só você ativa)
   - Salve
4. Crie o seu usuário em **Authentication > Users > Add user > Create new user**:
   - E-mail: `gustavo@entregas.vinde.app` (esse e-mail não precisa existir, é só o login)
   - Senha: a sua
   - Marque **Auto Confirm User**

   O primeiro usuário criado vira **admin** automaticamente.
5. Vá em **Project Settings > API** (ou **Data API**) e copie:
   - **Project URL**
   - a chave **anon public**

## Parte 2: configurar o app

Abra o arquivo `config.js` e cole os dois valores:

```js
SUPABASE_URL: "https://xxxxxxxx.supabase.co",
SUPABASE_KEY: "eyJhbGciOi...",
```

A chave anon é pública mesmo. Quem protege os dados são as regras do banco: sem login ativo, ninguém lê nada.

## Parte 3: colocar no ar (GitHub Pages)

1. No GitHub (conta estoqueee02), crie um repositório **público** chamado `vinde-entregas`.
2. **Add file > Upload files** e arraste todos os arquivos desta pasta . Clique em **Commit changes**.
3. Vá em **Settings > Pages**, em "Branch" escolha **main** e **/(root)**, e salve.
4. Em 1 a 2 minutos o app fica no ar em:
   **https://estoqueee02.github.io/vinde-entregas/**

O código fica público, mas os endereços e dados dos clientes ficam no Supabase, protegidos por login.

## Parte 4: primeiro uso

1. Abra o link no celular e entre com o usuário `gustavo` e a sua senha.
2. No Chrome: menu ⋮ > **Adicionar à tela inicial**. No iPhone (Safari): Compartilhar > **Adicionar à Tela de Início**. Assim abre como app.
3. Aba **Equipe** > cadastre cada motorista (nome, usuário, senha) e passe o usuário e a senha para ele.
4. Aba **Montar rotas** > escolha o dia (o app já sugere as próximas terças e sextas) > **Nova rota** > escolha o motorista > vá adicionando as paradas:
   - Casa já cadastrada: digite e toque nela.
   - Casa que ainda não está no sistema: digite "Casa do Fulano, Condomínio X" e toque em **Casa nova**. O motorista cadastra o pin quando chegar lá.
   - Em "O que vai nesta entrega" coloque os itens, a nota e o valor a receber.

---

## Como o motorista usa

1. Abre o app > aba **Entregas** > vê a rota do dia em ordem.
2. **Abrir rota completa no Maps** abre o Google Maps com todas as paradas que já têm pin.
3. Em cada parada:
   - Casa com pin: **Google Maps** ou **Waze** leva direto.
   - **Casa sem cadastro**: ao chegar no portão, toca em **Cadastrar casa aqui**. O GPS marca o ponto, e ele preenche referência, caseiro, telefone e tira a foto do portão.
   - Casa sem pin: **Salvar pin aqui** quando estiver na porta.
   - Ao entregar: **Entregue** (com foto e quem recebeu, se quiser) ou **Problema** (ninguém em casa etc.).
4. **Sem sinal?** Pode continuar usando. O que ele salvar fica guardado no celular e é enviado sozinho quando o sinal voltar (aparece uma faixa amarela avisando).

## Quando um motorista sai

Aba **Equipe** > **Desativar**. Ele perde o acesso na hora, e todas as casas e pins que cadastrou ficam no sistema para o próximo.

## O que você acompanha

- Aba **Entregas**: todas as rotas do dia, com o progresso de cada motorista ao vivo ("3 de 7"), hora e quem confirmou cada entrega.
- Aba **Mapa**: todas as casas com pin no mapa de satélite, com filtro por região.
- Aba **Casas**: busca por casa, cliente, caseiro ou condomínio, o filtro "Só sem pin", o histórico de entregas de cada casa e quem cadastrou ou corrigiu.

## Cuidados

- **GPS**: o motorista precisa permitir a localização para o site quando o celular perguntar. Se negou sem querer: Chrome > cadeado na barra de endereço > Permissões > Localização > Permitir.
- **Supabase grátis pausa o projeto depois de 7 dias sem nenhum uso.** Com entregas toda terça e sexta isso não acontece. Se pausar (férias, por exemplo), é só entrar no supabase.com e clicar em **Restore**.
- **Senha esquecida** (o e-mail de login não existe, então não dá para recuperar por e-mail): no Supabase, em **SQL Editor**, rode trocando o usuário e a senha:
  ```sql
  update auth.users set encrypted_password = crypt('NOVA-SENHA', gen_salt('bf'))
  where email = 'douglas@entregas.vinde.app';
  ```
- **Atualizei o app e o celular mostra a versão antiga**: feche e abra o app de novo.
