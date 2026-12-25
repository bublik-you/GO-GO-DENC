import "./behavior/browserCompatibility";
import { AppErrorBoundary, StartupError } from "./components/AppErrorBoundary";
import { installAbortCompatibility } from "./behavior/abortCompatibility";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import App from "./App";
import { bootstrap } from "./mvp/client";
import "../seasonal/christmas.css";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/character.css";
import "./styles/home.css";
import "./styles/pages.css";
import "./styles/path.css";
import "../wind-knowledge/knowledge.css";
import "../wind-knowledge/tasks.css";
import "./styles/alive.css";
import "./styles/finance.css";
import "./styles/adaptive.css";

import "./styles/mvp.css";

installAbortCompatibility();

const root = createRoot(document.getElementById("root")!);
root.render(<div className="m-loading" role="status">Загружаю WIND…</div>);
void bootstrap()
  .then(session => root.render(<StrictMode><AppErrorBoundary><App initialSession={session}/></AppErrorBoundary></StrictMode>))
  .catch(error => {
    console.error("WIND startup failed", error);
    root.render(<StartupError />);
  });
