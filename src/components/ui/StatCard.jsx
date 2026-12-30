/**
 * Metric card: a quiet label, a large figure, an optional note,
 * and an optional chart area below.
 */
function StatCard({ title, value, subtitle, children }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[var(--hms-surface)] border border-slate-200/80 dark:border-[var(--hms-border)] p-5 sm:p-6">
      <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">{value}</p>
      {subtitle && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export default StatCard;
