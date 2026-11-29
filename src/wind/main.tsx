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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
