import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ChatAuthProvider } from "./auth";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ChatAuthProvider>
      <App />
    </ChatAuthProvider>
  </React.StrictMode>
);
