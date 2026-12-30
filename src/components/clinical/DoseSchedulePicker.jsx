export const DOSE_SLOTS = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'bedtime', label: 'Bedtime' },
];

export const FOOD_TIMING = ['Before food', 'After food', 'With food', 'Any time'];

export const EMPTY_SLOTS = { breakfast: '', lunch: '', dinner: '', bedtime: '' };

/** Turns the chosen times into a readable line, for example "Twice a day: Breakfast (after food), Dinner (after food)". */
export function scheduleToText(slots = {}) {
  const taken = DOSE_SLOTS.filter((s) => slots[s.key]);
  if (taken.length === 0) return '';
  const count = taken.length;
  const times = count === 1 ? 'Once a day' : count === 2 ? 'Twice a day' : `${count} times a day`;
  const parts = taken.map((s) => `${s.label} (${slots[s.key].toLowerCase()})`);
  return `${times}: ${parts.join(', ')}`;
}

export function DoseSchedulePicker({ value = EMPTY_SLOTS, onChange }) {
  const setSlot = (key, timing) => onChange({ ...value, [key]: timing });

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">When to take it</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {DOSE_SLOTS.map((s) => (
          <label key={s.key} className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{s.label}</span>
            <select
              aria-label={`${s.label} timing`}
              value={value[s.key] || ''}
              onChange={(e) => setSlot(s.key, e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
            >
              <option value="">Not taken</option>
              {FOOD_TIMING.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {scheduleToText(value) || 'Choose at least one time.'}
      </p>
    </div>
  );
}