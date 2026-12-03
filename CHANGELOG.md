# Changelog

Todas as mudanças relevantes do Rekest. Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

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
