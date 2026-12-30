import { useTheme } from '../../context/ThemeContext';

/**
 * Light / dark mode switch, rendered as plain text.
 */
function ThemeToggle({ compact = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Light mode' : 'Dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      className="inline-flex items-center h-9 px-3 rounded-md border border-slate-300 dark:border-[var(--hms-border)] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
    >
      {compact ? (isDark ? 'Light' : 'Dark') : label}
    </button>
  );
}

export default ThemeToggle;
