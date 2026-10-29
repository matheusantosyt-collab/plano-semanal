# Plano Semanal — verificação

Data: 2026-10-28. Instalador: `dist\PlanoSemanal-1.0.0-setup.exe` (NSIS, por usuário, sem pedir administrador).

## Verificado nesta sessão

| Item | Resultado |
| --- | --- |
| Testes automatizados (`npm test`) | 107 passando, 13 arquivos |
| Tipos (`npm run typecheck`) | sem erros |
| Detector de design (impeccable) | sem achados |
| Build do instalador (`npm run build:win`) | gerado, 124 MB |
| App empacotado (`dist\win-unpacked`) abre e fica rodando | sim, após 6 s |
| Segunda abertura do app | encerra sozinha (código 0); a primeira continua viva (instância única) |
| Abertura com `--hidden` (início com o Windows) | trata como segunda instância e encerra com código 0 |
| Arquivo de dados criado e lido da pasta definida em `PLANO_DATA_DIR` | sim |
| Captura de tela real com fonte, 3D, fundo líquido, revelação por hover/foco | feita; DOM e canvas conferidos |
| Dados sem o campo `settings` (arquivo antigo ou editado) | corrigido com teste; o app não quebra mais |

## NÃO verificado (precisa de você)

O instalador não foi executado nesta sessão: o disco C: estava com 0 GB livres e a instalação mexeria no seu sistema.

1. Instalar com o `.exe` e abrir. A janela deve mostrar a semana.
2. Reiniciar a sessão do Windows. O app deve iniciar sozinho. Pelo padrão atual ele inicia **escondido na bandeja** (`--hidden`); clique no ícone da bandeja para abrir.
3. Fechar a janela deve manter o ícone na bandeja. "Sair" no menu da bandeja encerra o app.
4. Criar uma tarefa com prazo no passado: deve aparecer a faixa de atraso, o cartão em vermelho, o som e a notificação do Windows, com a janela escondida.
5. Fechar e reabrir: os dados persistem.
6. Apagar `plano-semanal.json` e reabrir: o app abre vazio, sem erro.
7. Configurações (ícone de ajustes): "Efeitos reduzidos" desliga o 3D, o líquido e a celebração.

## Avisos conhecidos

- **Disco C: cheio.** O app grava os dados em `%APPDATA%\plano-semanal` (C:). Sem espaço livre ele não consegue salvar. A variável de ambiente `PLANO_DATA_DIR` troca a pasta (usada nos testes).
- **Ícone do app é o genérico do template do Electron.** Falta um ícone próprio (`build\icon.ico` e `resources\icon.png`).
- **Instalador sem assinatura digital.** O Windows SmartScreen pode avisar na primeira execução.
- **Decisão pendente:** iniciar com o Windows já escondido na bandeja (atual) ou mostrando a janela? Mudar é remover `--hidden` em `src\main\lifecycle.ts`.
