# Plano Semanal

Planejador semanal de tarefas, com prazos, avisos, rotinas, metas e histórico.
Desenvolvido por Matheus.

## Usar no navegador

Abra a versão web (GitHub Pages) deste repositório. As tarefas ficam salvas
no navegador de cada pessoa; use **Configurações → Fazer backup** para guardar
uma cópia.

Na versão web não há: ícone perto do relógio, abrir com o Windows, agendas
externas (iCal) e avisos com a aba fechada.

## App para Windows

```bash
npm install
npm run build:unpack   # gera dist/win-unpacked/plano-semanal.exe
```

## Desenvolvimento

```bash
npm run dev        # app Electron
npm run build:web  # versão web em web-dist/
npm test
```
