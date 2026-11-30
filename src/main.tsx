import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "@fontsource-variable/dm-sans";
import "./styles/index.css";
import App from "./App";
import { AppProvider } from "./store";
import { PreferencesProvider } from "./preferences";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <AppProvider>
        <PreferencesProvider>
          <App />
        </PreferencesProvider>
      </AppProvider>
    </HashRouter>
  </React.StrictMode>,
);
