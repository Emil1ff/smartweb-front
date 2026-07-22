import { createSlice } from "@reduxjs/toolkit";

const initialTheme = localStorage.getItem("smartweb.theme") ?? "light";
const initialLanguage = localStorage.getItem("smartweb.language") ?? "az";

const uiSlice = createSlice({
  name: "ui",
  initialState: {
    theme: initialTheme,
    language: initialLanguage,
  },
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === "dark" ? "light" : "dark";
    },
    setLanguage(state, action) {
      state.language = action.payload;
    },
  },
});

export const { toggleTheme, setLanguage } = uiSlice.actions;
export default uiSlice.reducer;
