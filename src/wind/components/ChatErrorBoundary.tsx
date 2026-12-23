import { Component, type ErrorInfo, type ReactNode } from "react";
import { DialogSheet } from "./DialogSheet";

export class ChatErrorBoundary extends Component<{children:ReactNode;onClose:()=>void}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  componentDidCatch(_error:Error, _info:ErrorInfo) {
    // Do not log conversations, account identifiers or financial information.
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <DialogSheet title="Чат с WIND" onClose={this.props.onClose} className="dialog-sheet--wind-chat">
      <p role="alert">Не удалось открыть чат. Проверь подключение и попробуй ещё раз.</p>
      <button className="primary-button" type="button" onClick={()=>this.setState({failed:false})}>Попробовать снова</button>
      <button className="outline-button" type="button" onClick={this.props.onClose}>Вернуться в приложение</button>
    </DialogSheet>;
  }
}
