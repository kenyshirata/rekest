# Rekest

Ferramenta desktop de **teste de API e interceptação HTTP com prioridade local**, construída com Electron, React e TypeScript. Funciona como cliente de API (estilo Postman/Requestly) e como proxy MITM com regras de Mock — sem conta em nuvem e sem extensão de navegador. Todos os dados ficam como arquivos de texto na pasta que você escolher.

## Funcionalidades

**Cliente de API**
- Métodos GET, POST, PUT, DELETE, PATCH, HEAD e OPTIONS
- Corpo raw (JSON/XML/texto), `form-data` e `x-www-form-urlencoded`
- Headers e parâmetros de query em pares chave-valor (codificação automática de URL)
- Auth rápida: Bearer Token e Basic Auth
- Resposta com status, tempo e tamanho; JSON formatado, realce de XML/HTML, headers em tabela e visão bruta
- Histórico de requisições (em memória, com persistência opcional no workspace)
- Abas múltiplas, painéis redimensionáveis, tema escuro/claro
- Atalhos: `Ctrl/Cmd + Enter` envia, `Ctrl/Cmd + S` salva

**Coleções e variáveis**
- Coleções com pastas aninhadas e arrastar-e-soltar
- Importação e exportação no formato Postman v2.1
- Variáveis `{{nome}}` na URL, headers, corpo e auth, com prioridade **ambiente › coleção › global** e resolução em cadeia
- Múltiplos ambientes (dev, staging, prod…) com troca imediata
- Variáveis secretas criptografadas em disco (AES-256-GCM) com senha mestra

**Compartilhamento criptografado**
- Exporte uma coleção para um arquivo `.rekest` protegido por senha (scrypt + AES-256-GCM) e importe-a em outro computador
- Valores de variáveis secretas nunca saem do workspace

**Proxy e Mock**
- Proxy MITM local (porta configurável, padrão 8281) rodando em processo separado para não travar a UI
- Registro de todo o tráfego HTTP(S) interceptado, com detalhes de headers
- Regras por URL (curinga `*` ou regex) e método, com ativação individual
- Ações: responder com status/corpo/headers customizados, atraso, redirecionamento e mapeamento para arquivo local
- Indicação visual de regras acionadas

**Workspace e Git**
- Commit e push do workspace diretamente no app

**Interface**
- Barra de título própria com menus (Arquivo, Editar, Exibir, Requisição, Proxy, Ajuda) e barra de atividades à esquerda
- Seletor de método com cores por método e métodos customizados (ex.: `PURGE`)
- 8 temas (Escuro, Claro, Meia-noite, Dracula, Nord, Monokai, Solarized claro, Alto contraste) ou seguir o sistema

**Atualizações**
- Atualização automática via GitHub Releases (Configurações › Atualizações): verificar, baixar, instalar ao fechar
- Novidades de cada versão exibidas no app

## Instalação e uso

Baixe o instalador na página de [Releases](https://github.com/kenyshirata/rekest/releases) (Windows `.exe`, macOS `.dmg` — `arm64` para Apple Silicon, `x64` para Intel —, Linux `.AppImage`).

Para rodar a partir do código — requisitos: Node.js 20+ (testado com 22) e npm.

```bash
npm install
npm run dev                  # modo desenvolvimento
npm run build && npm start   # build de produção + execução
npm run dist                 # gera o instalador local em release/ (sem publicar)
npm run icons                # regenera build/icon.png a partir de resources/icon.svg
npm test                     # testes unitários
npm run typecheck            # checagem de tipos
```

Na primeira execução o app pede a pasta do workspace.

Se o Electron não abrir após um `npm install` limpo ("Electron uninstall"), rode `node node_modules/electron/install.js`.

## Atalhos

| Ação | Atalho |
|---|---|
| Enviar requisição | `Ctrl/⌘ + Enter` |
| Salvar | `Ctrl/⌘ + S` |
| Nova requisição / nova coleção | `Ctrl/⌘ + N` / `Ctrl/⌘ + Shift + N` |
| Duplicar / fechar aba | `Ctrl/⌘ + D` / `Ctrl/⌘ + W` |
| Cliente de API / Proxy & Mock | `Ctrl/⌘ + 1` / `Ctrl/⌘ + 2` |
| Barra lateral | `Ctrl/⌘ + B` |
| Variáveis e ambientes | `Ctrl/⌘ + Shift + E` |
| Iniciar/parar proxy | `Ctrl/⌘ + Shift + P` |
| Configurações | `Ctrl/⌘ + ,` |

## Estrutura do workspace

```
<workspace>/
├─ collections/<Coleção>/[pastas]/<nome>.request.json
│  └─ _collection.json        # variáveis da coleção
├─ environments/<env>.json    # um arquivo por ambiente
│  └─ _globals.json           # variáveis globais
├─ rules/<id>.json            # regras de Mock
├─ .rekest/master.json        # verificador da senha mestra (sem a senha)
└─ history.json               # opcional; ignorado pelo Git
```

Tudo é JSON em texto claro, pronto para controle de versão. Variáveis marcadas como secretas aparecem como `enc:v1:…`.

## Usando o proxy

1. Em **Proxy & Mock**, clique em **Iniciar proxy**.
2. Aponte o proxy HTTP/HTTPS do sistema ou do navegador para `127.0.0.1:<porta>`.
3. Para interceptar **HTTPS**, instale como raiz confiável o certificado gerado em `%APPDATA%/rekest/proxy-ca/certs/ca.pem` (Windows; caminho equivalente em `userData` nos outros sistemas). O botão "Abrir pasta do certificado" leva até ele.
4. Crie regras de Mock e acompanhe o tráfego.

O proxy escuta somente em `127.0.0.1`, e a chave privada do certificado fica fora do workspace. Não compartilhe esse certificado.

## Segurança

- `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`; o renderer só acessa o main por uma lista fixa de canais IPC no preload
- Acesso a arquivos do workspace restrito à pasta do workspace (proteção contra path traversal)
- Content Security Policy no renderer; navegação externa bloqueada

## Arquitetura

```
src/
├─ main/       # processo principal: IPC, storage, criptografia, HTTP, Git, atualizações
│  ├─ proxy/   # gerenciador + worker (utility process) do proxy MITM
│  └─ storage/ # workspace em disco, senha mestra, compartilhamento .rekest
├─ preload/    # ponte IPC com whitelist
├─ renderer/   # React: componentes, stores (Zustand), páginas, temas, comandos/menus
└─ shared/     # tipos e lógica pura (variáveis, regras, payload, Postman)
resources/icon.svg # ícone do app (fonte)
build/icon.png    # ícone do instalador (gerado por npm run icons)
tests/            # testes unitários e de integração (e2e)
```

## Testes

`npm test` cobre resolução de variáveis, montagem de requisições, correspondência de regras, conversão Postman e criptografia de compartilhamento.

Os testes de integração exigem `npm run build` antes:

```bash
npx electron tests/e2e/proxy-e2e.cjs   # proxy + Mock reais
node tests/e2e/ui-e2e.cjs              # app real dirigido via CDP
```

## Publicando uma versão

1. Atualize `version` no `package.json` e adicione a seção `## [x.y.z]` no `CHANGELOG.md`.
2. Faça commit e envie uma tag: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. O workflow `.github/workflows/release.yml` cria o release com as notas do CHANGELOG, gera os instaladores de Windows, macOS e Linux e publica. Os apps instalados recebem a atualização na próxima verificação. O build de macOS roda à parte (`.github/workflows/mac.yml`) e não segura a publicação; se falhar, rode **Actions › Build macOS** informando a tag.

## Limitações conhecidas

- Os instaladores não são assinados: o Windows SmartScreen e o macOS Gatekeeper mostram aviso na instalação, e a atualização automática no macOS exige app assinado

- A interceptação HTTPS ainda não tem teste automatizado
- `form-data` envia apenas campos de texto (sem upload de arquivos)
- Mock não altera o corpo de respostas reais (apenas responde no lugar do servidor)

## Licença

[MIT](LICENSE)
