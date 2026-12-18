import { Dialog } from './Dialog'

const SHORTCUTS: Array<[string, string]> = [
  ['Ctrl + N', 'Nova tarefa'],
  ['Ctrl + 1 … 6', 'Semana, Mês, Agenda, Hoje, Um dia, Histórico'],
  ['Ctrl + H', 'Alternar entre Semana e Hoje'],
  ['Ctrl + ← / →', 'Semana ou mês anterior / próximo'],
  ['Ctrl + 0', 'Voltar para hoje'],
  ['Ctrl + F', 'Buscar no histórico'],
  ['Ctrl + Z', 'Desfazer a última remoção'],
  ['Ctrl + Shift + A', 'Organizar tarefas atrasadas'],
  ['F1', 'Esta lista de atalhos']
]

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Atalhos de teclado" onClose={onClose}>
      <dl className="shortcuts">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={keys}>
            <dt>
              <kbd>{keys}</kbd>
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p className="dialog-lead">
        Na nova tarefa, escreva a data no texto: “dentista amanhã 14h”, “aluguel dia 5”, “academia toda seg, qua e
        sex 7h”.
      </p>
    </Dialog>
  )
}
