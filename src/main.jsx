import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import App from "@/App";
import { ReduxInitializer } from "@/components/ui/ReduxInitializer";
import { store } from "@/store";
import "@/i18n/i18n";
import "@/styles/tailwind.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <Provider store={store}>
        <ReduxInitializer>
          <App />
        </ReduxInitializer>
      </Provider>
    </BrowserRouter>
  </StrictMode>,
);
