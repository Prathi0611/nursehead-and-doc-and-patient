const TONE_CLASSES = {
  Paid: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Active: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Normal: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Available: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  Completed: 'bg-teal-100 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300',
  Online: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300',
  'Checked-In': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300',
  OPD: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  Scheduled: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
  'In Consultation': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  IPD: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300',
  Offline: 'bg-slate-200 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200',
  Occupied: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  Warning: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
  'Pending Verification': 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
  Maintenance: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300',
  Unpaid: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  Critical: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  Inactive: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  Cancelled: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
};

function StatusBadge({ label, className = '' }) {
  const tone =
    TONE_CLASSES[label] ||
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${tone} ${className}`}
    >
      {label}
    </span>
  );
}

export default StatusBadge;
