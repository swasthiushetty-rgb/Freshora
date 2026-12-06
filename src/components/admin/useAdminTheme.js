import { createContext, useContext } from 'react';

export const AdminThemeContext = createContext({
  dark: false,
  toggleTheme: () => {},
  useDemoData: false,
  setUseDemoData: () => {},
});

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}
