# Changelog

Todas as mudanças relevantes do Rekest. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.2.3] - 2026-12-03

### Adicionado
- Autocompletar de variáveis: ao digitar `{{` na URL, nos valores de parâmetros/headers/form, no corpo e na autenticação, abre a lista de variáveis do ambiente ativo, da coleção e globais (↑/↓ para escolher, Enter/Tab para inserir, Esc para fechar)
- URL e aba Parâmetros sincronizadas nos dois sentidos: digitar ou colar uma query string na URL preenche a tabela, e editar a tabela atualiza a URL (parâmetros desmarcados saem da URL e continuam na tabela)

### Corrigido
- Linhas extras (além das 4 padrão) somem ao serem apagadas por completo ou removidas no ✕

## [0.2.2] - 2026-12-03

### Adicionado
- Workspaces novos já vêm com os ambientes Local, Dev, Staging, Sandbox e Production, cada um com a variável `base_url`
- Novos ambientes também já começam com `base_url`

### Alterado
- Tabelas de chave-valor (parâmetros, headers, form, variáveis e headers de regras) exibem 4 linhas vazias por padrão, com o botão Adicionar abaixo; digitar numa linha marca o checkbox e apagar tudo desmarca
- Linhas vazias não são salvas nos arquivos do workspace
- Janela "Sobre" redesenhada: ícone ao lado, versão, autor, perfil no GitHub, código-fonte, link para feedback e licença
- Configurações agora abrem em um modal, com as seções em abas horizontais (Workspace, Aparência, Atualizações, Histórico, Git)
- Histórico ganhou botão para limpar direto nas configurações

## [0.2.1] - 2026-12-03

### Alterado
- Novo ícone oficial do app (setas de requisição e resposta sobre fundo grafite), usado no instalador, na janela e na barra de título
- O ícone deixou de ser uma opção em Configurações › Aparência

## [0.2.0] - 2026-12-03

### Adicionado
- Barra de título própria com menus (Arquivo, Editar, Exibir, Requisição, Proxy, Ajuda) e atalhos de teclado
- Barra de atividades à esquerda para alternar entre Cliente de API, Proxy & Mock e Configurações
- Seletor de método HTTP com cores por método e suporte a métodos customizados (ex.: `PURGE`)
- 8 temas (Escuro, Claro, Meia-noite, Dracula, Nord, Monokai, Solarized claro, Alto contraste) e opção de seguir o sistema
- 7 opções de ícone do app, aplicadas à janela e à barra de tarefas
- Atualizações automáticas via GitHub Releases: verificar, baixar, instalar e ver as novidades de cada versão
- Compartilhamento de coleções em arquivo `.rekest` criptografado com senha

## [0.1.0] - 2026-10-08

### Adicionado
- Cliente de API com coleções, abas, histórico e importação/exportação Postman v2.1
- Variáveis de ambiente, coleção e globais com resolução em cadeia e segredos criptografados
- Proxy MITM local com registro de tráfego e regras de Mock (status, corpo, headers, atraso, redirecionamento, arquivo local)
- Workspace em arquivos de texto com integração Git (commit e push)
