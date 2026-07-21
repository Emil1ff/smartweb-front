import { createContext, useContext } from "react";

export const PanelTransitionContext = createContext(null);

export function usePanelTransition() {
  const context = useContext(PanelTransitionContext);
  if (!context)
    throw new Error(
      "usePanelTransition must be used inside PanelTransitionProvider",
    );
  return context;
}
