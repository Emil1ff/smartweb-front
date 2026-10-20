export function applyUpdatedApplication(state, application) {
  state.mutationStatus = "succeeded";
  if (state.currentApplicationId === application.id) {
    state.current = application;
  }
  const index = state.items.findIndex((item) => item.id === application.id);
  if (index >= 0) state.items[index] = application;
}
