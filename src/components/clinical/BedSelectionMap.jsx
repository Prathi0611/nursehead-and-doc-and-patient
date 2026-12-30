/**
 * Visual bed map, styled like a seat-selection chart.
 *  - Available beds: outlined. Selectable when `isInteractive` allows it.
 *  - Occupied beds: solid grey, like sold seats.
 *  - ICU beds: gold outline, like bestseller seats.
 *  - Cleaning and maintenance: amber and rose, so staff see why a bed is unavailable.
 *  - Selected bed: solid green.
 */
const LEGEND = [
  { label: 'Available', tile: 'border-2 border-emerald-500 bg-white dark:bg-slate-900' },
  { label: 'Occupied', tile: 'bg-slate-200 dark:bg-slate-700' },
  { label: 'ICU', tile: 'border-2 border-amber-400 bg-amber-50 dark:bg-amber-500/10' },
  { label: 'Cleaning', tile: 'border-2 border-dashed border-amber-500 bg-amber-100 dark:bg-amber-500/15' },
  { label: 'Maintenance', tile: 'border-2 border-rose-400 bg-rose-50 dark:bg-rose-500/10' },
  { label: 'Selected', tile: 'border-2 border-emerald-700 bg-emerald-600' },
];

function tileClasses(bed, selected) {
  if (selected) return 'border-2 border-emerald-700 bg-emerald-600 text-white';
  switch (bed.status) {
    case 'Occupied':
      return 'border-2 border-transparent bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300';
    case 'Cleaning':
      return 'border-2 border-dashed border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200';
    case 'Maintenance':
      return 'border-2 border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300';
    default:
      return bed.type === 'ICU'
        ? 'border-2 border-amber-400 bg-amber-50 text-slate-900 dark:bg-amber-500/10 dark:text-white'
        : 'border-2 border-emerald-500 bg-white text-slate-900 dark:bg-slate-900 dark:text-white';
  }
}

function BedSelectionMap({
  beds,
  selectedBedId = null,
  onSelect,
  isInteractive = () => true,
  emptyText = 'No beds to show.',
}) {
  const wards = [...new Set(beds.map((b) => b.ward))];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        Nurses' station
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
      </div>

      {wards.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>}

      {wards.map((ward) => {
        const wardBeds = beds.filter((b) => b.ward === ward);
        const free = wardBeds.filter((b) => b.status === 'Available').length;
        return (
          <section key={ward} aria-label={`${ward} beds`}>
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{ward}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {free} of {wardBeds.length} available
              </p>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(88px,1fr))] gap-2.5">
              {wardBeds.map((bed) => {
                const selected = bed.id === selectedBedId;
                const interactive = isInteractive(bed);
                const label = `${bed.room}, ${bed.status}${bed.patientName ? `, ${bed.patientName}` : ''}`;
                return (
                  <button
                    key={bed.id}
                    type="button"
                    aria-label={label}
                    aria-pressed={selectedBedId ? selected : undefined}
                    disabled={!interactive}
                    onClick={() => interactive && onSelect?.(bed)}
                    title={label}
                    className={`h-14 rounded-lg px-1 text-center text-xs font-semibold transition-transform duration-150 ${tileClasses(bed, selected)} ${interactive ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-sm' : 'cursor-default'} ${!interactive && !selected ? 'opacity-90' : ''}`}
                  >
                    <span className="block truncate">{bed.room}</span>
                    <span className="block truncate text-[10px] font-normal opacity-80">
                      {selected ? 'Selected' : bed.status === 'Occupied' ? (bed.patientName || 'Occupied') : bed.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
        {LEGEND.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className={`h-4 w-4 rounded ${item.tile}`} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export default BedSelectionMap;
