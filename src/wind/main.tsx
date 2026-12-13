import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import App from "./App";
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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
