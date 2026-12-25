import { Component, type ReactNode } from "react";

export class AppErrorBoundary extends Component<{children:ReactNode}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <StartupError />;
  }
}

export function StartupError() {
  return <main className="wind-error-screen" role="alert">
    <h1>Не удалось открыть приложение</h1>
    <p>Проверь подключение и попробуй ещё раз. Сохранённые данные останутся в аккаунте или на устройстве.</p>
    <button className="primary-button" type="button" onClick={()=>window.location.reload()}>Попробовать снова</button>
  </main>;
}
