# Plano Semanal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App de desktop Windows que mostra a semana inteira numa tela, com prazos, checklists, metas, avisos escalonados de atraso e visual minimalista com efeitos 3D/líquido, iniciando junto com o Windows.

**Architecture:** Electron (main + preload + renderer). Toda a regra de negócio é TypeScript puro em `src/core` (funções que recebem `now: Date`, testáveis sem UI). O processo main só cuida de arquivo de dados, bandeja, autostart e notificações. O renderer React consome o core e roda os avisos (timers, som), com `backgroundThrottling: false` para continuar vivo escondido na bandeja.

**Tech Stack:** Electron, electron-vite, React, TypeScript, Vitest, @testing-library/react, jsdom, three (cabeçalho 3D), WebGL cru (fundo líquido), electron-builder (instalador NSIS).

**Spec:** `M:\ClaudeCode\Projetos\PlanoSemanal\docs\2026-10-28-plano-semanal-design.md`

## Global Constraints

- Plataforma: Windows 10 ou superior, app de desktop.
- Dados locais em arquivo no computador, com cópia de segurança automática. Sem servidor, conta ou login.
- Interface em português do Brasil.
- Semana começa na segunda e termina no domingo; a grade tem sete colunas.
- Iniciar junto com o Windows, ligado por padrão, abrindo na tela da semana.
- Fechar a janela manda o app para a bandeja; sair de verdade é ação explícita.
- Efeitos pesados (3D, líquido) ficam fora da área dos cartões. Cartões ficam limpos e rápidos.
- Deve existir modo de efeitos reduzidos que desliga os efeitos pesados.
- Som discreto e com opção de desligar.
- Visual final precisa de aprovação da pessoa antes de valer como definitivo.

## Review Focus

1. Arquivo de dados ausente, vazio ou corrompido: o app abre com dados vazios (ou restaura a cópia) e nunca fecha com erro. Teste na Task 4.
2. Tarefa sem passos no checklist: progresso 0 sem divisão por zero, e ela ainda pode ser concluída pelo próprio botão. Teste na Task 3.
3. App aberto atravessando a meia-noite (roda o dia todo desde o login): "hoje" muda e tarefas não feitas viram atrasadas sem reiniciar. Teste na Task 5.
4. Muitas tarefas num só dia: a coluna rola por dentro, sem estourar o layout. Teste na Task 5.
5. Abrir o app uma segunda vez (autostart + clique manual): foca a janela existente, não cria segunda instância. Teste na Task 8.

---

### Task 1: Esqueleto do projeto e datas

**Files:**
- Create: projeto via `npm create @quick-start/electron@latest PlanoSemanal -- --template react-ts` (já dentro de `M:\ClaudeCode\Projetos\PlanoSemanal`, mantendo a pasta `docs\`), `vitest.config.ts`
- Create: `src/core/types.ts`, `src/core/dates.ts`
- Test: `src/core/dates.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  - `type TaskState = 'pending' | 'doing' | 'done'`
  - `interface Step { id: string; text: string; done: boolean }`
  - `interface Task { id: string; title: string; day: string; due: string; steps: Step[]; goalId?: string; state: TaskState; doneAt?: string }` (`day` = `YYYY-MM-DD` local; `due` = ISO local com hora)
  - `interface Goal { id: string; title: string; target: number; weekStart: string }`
  - `interface Settings { launchAtLogin: boolean; sound: boolean; reducedEffects: boolean }`
  - `interface AppData { version: 1; tasks: Task[]; goals: Goal[]; settings: Settings }`
  - `const emptyData: AppData` (settings padrão: `launchAtLogin: true, sound: true, reducedEffects: false`)
- Produces (`dates.ts`): `dayKey(d: Date): string`, `addDays(key: string, n: number): string`, `weekStart(d: Date): string` (segunda), `weekDays(start: string): string[]` (7 chaves), `endOfDay(key: string): string` (ISO local `T23:59:59`).

- [ ] **Step 1: Criar o projeto com o template acima, instalar `vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`, `git init` na pasta `PlanoSemanal`.** Script `"test": "vitest run"`.
- [ ] **Step 2: Escrever `dates.test.ts` (falhando):** `weekStart(new Date(2026,9,28))` (quarta) é `'2026-10-26'`; `weekStart(new Date(2026,10,1))` (domingo) é `'2026-10-26'`; `weekDays('2026-10-26')` tem 7 itens, primeiro `'2026-10-26'`, último `'2026-11-01'`; `addDays('2026-10-31', 1)` é `'2026-11-01'`; `endOfDay('2026-10-28')` é `'2026-10-28T23:59:59'`.
- [ ] **Step 3: Rodar `npm test` e ver falhar** (módulo não existe).
- [ ] **Step 4: Implementar `types.ts` e `dates.ts` com as assinaturas acima.** Usar sempre hora local, sem `toISOString`.
- [ ] **Step 5: Rodar `npm test` e ver passar.**
- [ ] **Step 6: Commit** `feat: scaffold electron app and date helpers`.

---

### Task 2: Prazo e avisos escalonados (core)

**Files:**
- Create: `src/core/deadline.ts`, `src/core/alerts.ts`
- Test: `src/core/deadline.test.ts`, `src/core/alerts.test.ts`

**Interfaces:**
- Consumes: `Task` (Task 1).
- Produces:
  - `type DeadlineLevel = 'none' | 'soon' | 'today' | 'overdue'`
  - `deadlineStatus(task: Task, now: Date): { level: DeadlineLevel; label: string; daysLate: number }`
  - `type AlertLevel = 0 | 1 | 2 | 3`
  - `alertLevel(tasks: Task[], now: Date): AlertLevel` (3 se há atrasada, 2 se vence hoje, 1 se alguma é `soon`, senão 0)
  - `alertSummary(tasks: Task[], now: Date): { overdue: number; today: number; text: string }`
  - `interface SoundState { lastAt: number | null; countToday: number }`
  - `shouldPlaySound(state: SoundState, nowMs: number, level: AlertLevel): boolean`

- [ ] **Step 1: Escrever testes de `deadlineStatus` (falhando), com `now = new Date(2026,9,28,10,0)`:** tarefa feita → `level 'none'`; `due` hoje 23:59 → `'today'`, label `'vence hoje'`; `due` amanhã → `'soon'`, label `'em 1 dia'`; `due` em 2 dias → `'soon'`, label `'em 2 dias'`; `due` em 5 dias → `'none'`, label `'em 5 dias'`; `due` ontem → `'overdue'`, `daysLate 1`, label `'atrasada há 1 dia'`; `due` há 3 dias → label `'atrasada há 3 dias'`; `due` hoje 09:00 (já passou) → `'overdue'`, `daysLate 0`, label `'atrasada'`.
- [ ] **Step 2: Escrever testes de alertas:** `alertLevel` com uma atrasada e uma que vence hoje → 3; só vence hoje → 2; só `soon` → 1; lista vazia → 0; tarefas feitas ignoradas. `alertSummary` com 2 atrasadas e 1 hoje → `text` `'2 tarefas atrasadas'` (quando há atrasadas), com 1 atrasada `'1 tarefa atrasada'`, sem atrasadas e 3 hoje `'3 tarefas vencem hoje'`, nada → `''`. `shouldPlaySound`: nível menor que 3 → false; nível 3 e `lastAt null` → true; nível 3 e último som há menos de 15 min → false; há 15 min ou mais → true; `countToday >= 8` → false.
- [ ] **Step 3: Rodar e ver falhar.**
- [ ] **Step 4: Implementar.** Intervalo de som 15 min e limite de 8 por dia são escolhas do plano (constantes nomeadas no topo de `alerts.ts`). Ver Task 3 para o dia de `countToday` (o chamador zera ao mudar o dia).
- [ ] **Step 5: Rodar e ver passar.**
- [ ] **Step 6: Commit** `feat: deadline status and escalating alert logic`.

---

### Task 3: Tarefas, metas, estatísticas e virada de semana (core)

**Files:**
- Create: `src/core/tasks.ts`
- Test: `src/core/tasks.test.ts`

**Interfaces:**
- Consumes: `Task`, `Goal` (Task 1), `deadlineStatus` (Task 2).
- Produces:
  - `stepProgress(task: Task): number` (0 a 1)
  - `completeTask(task: Task, now: Date): Task`
  - `toggleStep(task: Task, stepId: string): Task`
  - `rolloverTasks(tasks: Task[], today: string): Task[]`
  - `goalProgress(goal: Goal, tasks: Task[]): { done: number; target: number }`
  - `weekStats(tasks: Task[], start: string, now: Date): { done: number; overdue: number; pending: number }`
  - `newTask(title: string, day: string): Task` (id único, `due = endOfDay(day)`, sem passos, `state 'pending'`)

- [ ] **Step 1: Testes (falhando):** `stepProgress` de 2 passos feitos em 5 → 0.4; **tarefa sem passos → 0 (sem NaN)**; tarefa sem passos pode ser concluída por `completeTask` (state `'done'`, `doneAt` preenchido com ISO de `now`). `toggleStep` inverte só o passo pedido. `rolloverTasks(tasks, '2026-10-28')`: tarefa não feita com `day '2026-10-26'` vai para `day '2026-10-28'` e mantém o `due` antigo (continua atrasada); tarefa feita não muda; tarefa de dia futuro não muda. `goalProgress`: conta tarefas `done` com `goalId` igual; `target` vem da meta. `weekStats` conta só tarefas com `day` dentro da semana de `start`: feitas, atrasadas (via `deadlineStatus`) e pendentes (não feitas, não atrasadas).
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar as funções acima, puras e sem mutar a entrada.** Progresso de meta = número de tarefas concluídas ligadas à meta (horas não são modeladas; escolha do plano).
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** `feat: task, goal and week-rollover logic`.

---

### Task 4: Armazenamento em arquivo e ponte IPC

**Files:**
- Create: `src/main/store.ts`, `src/preload/index.ts` (editar o gerado), `src/renderer/src/api.d.ts`
- Modify: `src/main/index.ts` (registrar IPC)
- Test: `src/main/store.test.ts` (ambiente node)

**Interfaces:**
- Consumes: `AppData`, `emptyData` (Task 1).
- Produces:
  - `createStore(dir: string): { load(): AppData; save(data: AppData): void }`
  - Arquivo `plano-semanal.json` e cópia `plano-semanal.json.bak` em `dir`.
  - `window.api: { load(): Promise<AppData>; save(data: AppData): Promise<void>; setLaunchAtLogin(v: boolean): Promise<void>; notify(title: string, body: string): Promise<void> }` (os dois últimos são implementados nas Tasks 7 e 8; aqui só `load` e `save`, os outros entram como stubs que lançam `not implemented`).

- [ ] **Step 1: Testes com pasta temporária (falhando):** `load()` sem arquivo → `emptyData`; `save` e `load` voltam os mesmos dados; segundo `save` deixa o primeiro conteúdo em `.bak`; arquivo principal com JSON inválido e `.bak` válido → `load()` devolve o conteúdo do `.bak`; os dois inválidos → `emptyData`, sem lançar erro; arquivo vazio (0 bytes) → `emptyData`; JSON válido sem o campo `version` → `emptyData`.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar `createStore`.** Escrita atômica: gravar em `plano-semanal.json.tmp`, copiar o arquivo atual para `.bak`, renomear o tmp para o principal. Validar `version === 1` e arrays `tasks`/`goals`.
- [ ] **Step 4: Ligar no `main/index.ts`:** `createStore(app.getPath('userData'))`, `ipcMain.handle('data:load')` e `'data:save'`; expor no preload com `contextBridge` (`contextIsolation` ligado, `nodeIntegration` desligado).
- [ ] **Step 5: Rodar `npm test` e ver passar; rodar `npm run dev` e confirmar que a janela abre sem erro no console.**
- [ ] **Step 6: Commit** `feat: local json store with backup and ipc bridge`.

---

### Task 5: Tela da semana (grade, cartões, checklist, arrastar)

**Files:**
- Create: `src/renderer/src/state/useAppData.ts`, `src/renderer/src/state/useNow.ts`, `src/renderer/src/components/Board.tsx`, `Column.tsx`, `TaskCard.tsx`, `StatsBar.tsx`, `QuickAdd.tsx`
- Modify: `src/renderer/src/App.tsx`
- Test: `src/renderer/src/components/Board.test.tsx`, `src/renderer/src/state/useAppData.test.tsx`

**Interfaces:**
- Consumes: `window.api` (Task 4); `weekStart`, `weekDays`, `dayKey` (Task 1); `deadlineStatus` (Task 2); `newTask`, `toggleStep`, `completeTask`, `rolloverTasks`, `weekStats`, `stepProgress` (Task 3).
- Produces:
  - `useNow(intervalMs?: number): Date` (padrão 60000)
  - `useAppData(): { data: AppData; update(fn: (d: AppData) => AppData): void; loaded: boolean }` (carrega via `api.load`, grava com debounce de 400 ms via `api.save`, e roda `rolloverTasks` quando o dia de `useNow` muda)
  - `<Board data now onChange />` com sete `<Column>`; `<TaskCard task now />`; `<StatsBar stats />`; `<QuickAdd onAdd(title, day) />` (atalho `Ctrl+N` foca o campo; Enter cria na coluna de hoje)
  - Setas de navegação trocam a semana exibida (`offsetWeeks: number`).

- [ ] **Step 1: Testes (falhando) com `window.api` simulado:** `Board` renderiza 7 colunas com os nomes "Seg" a "Dom" e destaca a de hoje; cartão mostra título e o rótulo de `deadlineStatus`; marcar um passo atualiza a barra de progresso; `StatsBar` mostra os três contadores; `QuickAdd` com Enter cria tarefa na coluna de hoje; arrastar (evento `drop`) um cartão para outra coluna muda `day`; **coluna com 40 tarefas tem `overflow-y: auto` e altura limitada (classe `column-scroll`)**. Em `useAppData.test.tsx` com timers falsos: com `now` em `2026-10-28 23:59`, uma tarefa pendente com `day '2026-10-28'`; avançar para `2026-10-29 00:00` e o hook move a tarefa para `day '2026-10-29'` e o cartão passa a `'overdue'` sem recarregar.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar os componentes e hooks com as assinaturas acima.** Estilo funcional simples (CSS puro, sem efeitos): a camada visual vem na Task 9. Drag and drop com a API HTML5 nativa.
- [ ] **Step 4: Rodar e ver passar; `npm run dev` e conferir a grade na janela.**
- [ ] **Step 5: Commit** `feat: week board with cards, checklist, drag and quick add`.

---

### Task 6: Metas da semana e tela "Hoje"

**Files:**
- Create: `src/renderer/src/components/GoalsBar.tsx`, `TodayView.tsx`, `ViewSwitch.tsx`
- Modify: `src/renderer/src/App.tsx`, `TaskCard.tsx` (campo para ligar a uma meta)
- Test: `src/renderer/src/components/GoalsBar.test.tsx`, `TodayView.test.tsx`

**Interfaces:**
- Consumes: `Goal`, `goalProgress` (Task 3), `useAppData` (Task 5).
- Produces: `<GoalsBar goals tasks onAdd(title, target) onRemove(id) />` (limite de 5 metas; sexta meta é recusada), `<TodayView data now onChange />` (só tarefas com `day` = hoje, checklists abertos), `<ViewSwitch view onChange />` com `'week' | 'today'` (atalho `Ctrl+H` alterna).

- [ ] **Step 1: Testes (falhando):** `GoalsBar` mostra "Treinar 3x (1/3)" para meta com target 3 e 1 tarefa feita ligada; adicionar sexta meta não cria nada; meta sem tarefas mostra `0/target`. `TodayView` lista só as tarefas de hoje, com passos visíveis sem passar o mouse; sem tarefas mostra mensagem "Nada para hoje".
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Metas filtradas por `weekStart` da semana exibida; na virada de semana (Task 5) as metas antigas ficam no histórico e a semana nova começa sem metas.
- [ ] **Step 4: Rodar e ver passar.**
- [ ] **Step 5: Commit** `feat: weekly goals and today view`.

---

### Task 7: Avisos (faixa, cartão chamativo, som, notificação)

**Files:**
- Create: `src/renderer/src/components/AlertBanner.tsx`, `src/renderer/src/state/useAlerts.ts`, `src/renderer/src/assets/alert.wav` (som curto e discreto, gerado ou livre de direitos)
- Modify: `TaskCard.tsx` (classes por nível), `src/main/index.ts` (handler `notify`), `src/preload/index.ts`, `StatsBar` ou cabeçalho (botão de silenciar)
- Test: `src/renderer/src/state/useAlerts.test.tsx`, `AlertBanner.test.tsx`

**Interfaces:**
- Consumes: `alertLevel`, `alertSummary`, `shouldPlaySound` (Task 2), `window.api.notify`, `Settings.sound` (Task 1).
- Produces: `useAlerts(tasks, now, settings): { level: AlertLevel; summary: ReturnType<typeof alertSummary> }` (efeito colateral: toca o som e chama `api.notify` quando `shouldPlaySound` manda; zera `countToday` quando o dia muda); `<AlertBanner summary />` (some quando `text` é vazio); classes CSS no cartão: `card--soon`, `card--today` (pulsa), `card--overdue` (vermelho).
- Main: `ipcMain.handle('notify')` usa `new Notification({ title, body }).show()`.

- [ ] **Step 1: Testes (falhando), com `Audio` e `api.notify` simulados e timers falsos:** com uma tarefa atrasada o hook toca o som uma vez e chama `notify`; avançar 5 min não toca de novo; avançar 15 min toca; `settings.sound false` não toca mas ainda mostra a faixa; **notificação do sistema negada (`notify` rejeita) não derruba o hook**; `AlertBanner` mostra "2 tarefas atrasadas" e não renderiza nada com texto vazio.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** No `BrowserWindow`: `webPreferences.backgroundThrottling = false` para os timers continuarem com a janela escondida.
- [ ] **Step 4: Rodar e ver passar; verificar manualmente no `npm run dev` criando uma tarefa com `due` no passado.**
- [ ] **Step 5: Commit** `feat: escalating alerts with banner, sound and notifications`.

---

### Task 8: Bandeja, iniciar com o Windows, instância única

**Files:**
- Create: `src/main/tray.ts`, `src/main/lifecycle.ts`
- Modify: `src/main/index.ts`, `src/preload/index.ts`
- Test: `src/main/lifecycle.test.ts`

**Interfaces:**
- Consumes: `Settings.launchAtLogin` (Task 1), `window.api.setLaunchAtLogin` (stub da Task 4).
- Produces:
  - `applyLaunchAtLogin(app: Pick<Electron.App, 'setLoginItemSettings'>, enabled: boolean): void` (usa `openAtLogin: enabled`, `args: ['--hidden']`)
  - `shouldStartHidden(argv: string[]): boolean`
  - `ensureSingleInstance(app: Pick<Electron.App, 'requestSingleInstanceLock' | 'quit' | 'on'>, focus: () => void): boolean` (devolve `false` e chama `quit` quando já existe outra instância; o evento `second-instance` chama `focus`)
  - `createTray(win: BrowserWindow, onQuit: () => void): Tray` (menu: Abrir, Sair; clique no ícone abre a janela)

- [ ] **Step 1: Testes (falhando) com `app` simulado:** `applyLaunchAtLogin(app, true)` chama `setLoginItemSettings({ openAtLogin: true, args: ['--hidden'] })`; com `false` desliga; `shouldStartHidden(['app.exe','--hidden'])` é true e sem a flag é false; **`ensureSingleInstance` quando o lock é negado chama `quit` e devolve false; quando o lock é obtido registra `second-instance` e o callback chama `focus`**.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.** Evento `close` da janela: `preventDefault()` e `hide()` a menos que a saída tenha sido pedida pelo menu da bandeja (`isQuitting`). Primeira execução liga o autostart por padrão (lê `Settings.launchAtLogin`); abertura automática no login usa `--hidden`, mostrando a janela da semana ao clicar na bandeja. Se a pessoa preferir ver a janela ao iniciar, a flag fica fora (decidir com ela na Task 10).
- [ ] **Step 4: Rodar e ver passar; verificação manual no `npm run dev`: fechar a janela mantém o ícone na bandeja; "Sair" encerra; abrir o app duas vezes foca a primeira janela.**
- [ ] **Step 5: Commit** `feat: tray, launch at login and single instance`.

---

### Task 9: Camada visual (minimalista + efeitos)

**Files:**
- Create: `src/renderer/src/styles/tokens.css`, `src/renderer/src/styles/app.css`, `src/renderer/src/effects/LiquidBackground.tsx`, `HeaderScene.tsx`, `useReveal.ts`, `useSpotlight.ts`, `Celebration.tsx`, `src/renderer/src/components/SettingsMenu.tsx`
- Modify: `TaskCard.tsx`, `Column.tsx`, `App.tsx`
- Test: `src/renderer/src/effects/effects.test.tsx`

**Interfaces:**
- Consumes: `Settings.reducedEffects` (Task 1), `useAppData` (Task 5), `weekStats`/`goalProgress` (Task 3).
- Produces:
  - Tokens de design em `tokens.css` (cores, espaçamento, raios, tipografia; uma cor de destaque).
  - `<LiquidBackground enabled />` (fragment shader em WebGL cru, fundo suave atrás do board, baixa opacidade) e `<HeaderScene enabled />` (three.js: um objeto 3D minimalista, por exemplo icosaedro em material vítreo, girando lento e reagindo ao mouse). Ambos renderizam `null` quando `enabled` é false **ou quando `canvas.getContext('webgl')` devolve null**.
  - `useReveal(ref)`: aplica a classe `is-visible` via `IntersectionObserver` para a animação ao rolar.
  - `useSpotlight(ref)`: atualiza `--mx`/`--my` no cartão com o cursor para o brilho que segue o mouse e a revelação dos passos do checklist no hover.
  - `<Celebration trigger />`: explosão visual curta quando uma tarefa/meta é concluída; não renderiza em modo reduzido.
  - `<SettingsMenu />` com alternadores: efeitos reduzidos, som, iniciar com o Windows (chama `api.setLaunchAtLogin`).

- [ ] **Step 1: Mostrar a direção visual à pessoa antes de ligar tudo.** Montar 2 ou 3 mockups estáticos da tela (paleta clara/escura, cabeçalho 3D, fundo líquido) na ferramenta de mockups do brainstorming e **esperar a escolha dela**. Registrar a paleta e a tipografia escolhidas em `tokens.css`. Não seguir sem essa aprovação.
- [ ] **Step 2: Testes (falhando):** com `enabled={false}`, `LiquidBackground` e `HeaderScene` renderizam vazio; com `getContext` simulado devolvendo `null` (jsdom), também renderizam vazio sem lançar; com `reducedEffects true` o `App` não monta `Celebration` nem os canvases; `useReveal` adiciona `is-visible` quando o observer simulado dispara `isIntersecting: true`.
- [ ] **Step 3: Rodar e ver falhar.**
- [ ] **Step 4: Implementar** `tokens.css`, `app.css`, os componentes de efeito e os hooks, conforme a direção aprovada. Cartões: bordas suaves, sem sombra pesada. Respeitar `prefers-reduced-motion` desligando as animações de rolagem.
- [ ] **Step 5: Rodar e ver passar; verificação manual no `npm run dev`:** rolagem anima os cartões, o brilho segue o mouse, o cabeçalho 3D e o fundo líquido rodam suaves (sem queda visível de quadros), ligar "efeitos reduzidos" remove 3D, líquido e celebração.
- [ ] **Step 6: Mostrar à pessoa a tela final e registrar a aprovação do visual.** Ajustar o que ela pedir.
- [ ] **Step 7: Commit** `feat: minimalist visual layer with 3D, liquid and reveal effects`.

---

### Task 10: Instalador e verificação final

**Files:**
- Modify: `package.json` / `electron-builder.yml` (alvo `nsis`, ícone, `productName: "Plano Semanal"`)
- Create: `docs/2026-10-28-verificacao.md` (lista de verificação manual preenchida)

**Interfaces:**
- Consumes: todo o app das Tasks 1 a 9.
- Produces: instalador `.exe` em `dist\` via `npm run build:win`.

- [ ] **Step 1: Rodar `npm test` completo e `npx tsc --noEmit`; tudo deve passar sem erro.**
- [ ] **Step 2: Configurar o `electron-builder` para NSIS (instalação por usuário, sem pedir administrador) e gerar com `npm run build:win`.** Esperado: arquivo `.exe` em `dist\`.
- [ ] **Step 3: Instalar o `.exe` e verificar à mão, anotando cada resultado em `docs/2026-10-28-verificacao.md`:** app abre na tela da semana; reiniciar a sessão do Windows abre o app (na bandeja ou janela, conforme decidido); fechar a janela mantém o ícone na bandeja; tarefa atrasada gera faixa, cartão vermelho, som e notificação do Windows com a janela escondida; dados persistem após fechar e reabrir; apagar `plano-semanal.json` e reabrir não quebra o app; modo de efeitos reduzidos funciona.
- [ ] **Step 4: Perguntar à pessoa se prefere abrir a janela ou só a bandeja ao iniciar com o Windows e ajustar `--hidden` conforme a resposta.**
- [ ] **Step 5: Commit** `chore: windows installer and verification notes`.

---

## Self-review (feita ao escrever)

- **Cobertura do spec:** grade semanal (T5), prazo visível (T2/T5), checklist e progresso (T3/T5), metas (T3/T6), feito/atrasadas/pendentes (T3/T5), avisos escalonados com card, faixa e som (T2/T7), iniciar com o Windows e bandeja (T8), tela "Hoje" (T6), criação rápida pelo teclado (T5), navegação de semanas (T5), virada de semana (T3/T5), armazenamento com cópia (T4), visual e efeitos com modo reduzido e aprovação (T9), instalador (T10). Atalho global opcional do spec foi deixado de fora desta versão (o `Ctrl+N` vale só com a janela em foco); recorrentes seguem fora do escopo.
- **Consistência de tipos:** `Task`, `Goal`, `Settings`, `AppData`, `DeadlineLevel`, `AlertLevel` e as assinaturas de `useAppData`, `useNow` e `window.api` batem entre as tasks.
- **Escolhas do plano (não ditas pela pessoa):** intervalo de som de 15 min e limite de 8 por dia; progresso de meta = tarefas concluídas ligadas; limite de 5 metas; `--hidden` no login (decisão final na Task 10).
