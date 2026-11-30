import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "@fontsource-variable/dm-sans";
import "./styles.css";
import App from "./FriendlyApp";
import "./friendly-base.css";
import "./friendly.css";
import "./minimal.css";
import "./entry.css";
import "./music-view.css";
import "./playlist-home.css";
import "./ux.css";
import { AppProvider } from "./store";
import { PreferencesProvider } from "./preferences";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <AppProvider>
        <PreferencesProvider><App /></PreferencesProvider>
      </AppProvider>
    </HashRouter>
  </React.StrictMode>,
);
