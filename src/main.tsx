import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Animation3DProvider } from "@/hooks/useAnimation3D";
import { App } from "./App";
import "./styles.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Root element #root tidak ditemukan.");
}

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <Animation3DProvider>
        <App />
      </Animation3DProvider>
    </BrowserRouter>
  </StrictMode>,
);
