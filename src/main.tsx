import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { Snowfall, useChristmasMode } from "./seasonal/Christmas";
import "./style.css";
import "./seasonal/christmas.css";

function PresentationEntry() {
  const { enabled } = useChristmasMode();
  return <><Snowfall enabled={enabled} /><App /></>;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <PresentationEntry />
  </React.StrictMode>,
);
