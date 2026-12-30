export const BED_STATUSES = ['Available', 'Occupied', 'Cleaning', 'Maintenance'];
export const BED_TYPES = ['General', 'ICU', 'Private'];

/** Today's date in local time as YYYY-MM-DD (for date inputs). */
export function todayISO() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

export function formatRate(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export const inputClass =
  'h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white';

export const textareaClass =
  'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white';

export const primaryButton =
  'h-10 px-4 rounded-xl bg-cyan-600 text-white text-sm font-semibold hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export const ghostButton =
  'h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer';

export const cardClass =
  'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6';
