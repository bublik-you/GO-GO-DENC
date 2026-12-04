import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/onest";
import App from "./App";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/character.css";
import "./styles/home.css";
import "./styles/pages.css";
import "./styles/city.css";
import "../wind-knowledge/knowledge.css";
import "../wind-knowledge/tasks.css";
import "./styles/alive.css";
import "../wind-knowledge/refinement.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
