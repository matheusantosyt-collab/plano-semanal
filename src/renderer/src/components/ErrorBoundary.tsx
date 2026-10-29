import { Component, type ReactNode } from 'react'

interface State {
  failed: boolean
}

/** A render error must never leave a blank window: say what happened and offer a reload. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <div className="app-error" role="alert">
        <h1>Algo deu errado</h1>
        <p>Seus dados continuam salvos. Recarregue para tentar de novo.</p>
        <button className="nav-btn" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </div>
    )
  }
}
