import { useState } from 'react';
import { AdminThemeContext } from './useAdminTheme';
import { useTheme } from '../../context/ThemeContext';

export function AdminThemeProvider({ children }) {
  const { isDark, toggleTheme } = useTheme();
  const [useDemoData, setUseDemoData] = useState(false);

  return (
    <AdminThemeContext.Provider
      value={{
        dark: isDark,
        toggleTheme,
        useDemoData,
        setUseDemoData,
      }}
    >
      <div
        className={`admin-theme-root min-h-screen transition-colors duration-300 ${
          isDark ? 'admin-dark admin-aurora-dark text-slate-100' : 'admin-aurora-light text-slate-800'
        }`}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}
