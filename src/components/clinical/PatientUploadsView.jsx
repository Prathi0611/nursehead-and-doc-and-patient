import { useEffect, useMemo, useState } from 'react';
import { cardClass, inputClass } from './shared';

/** Doctor's view of old records patients have uploaded, searched by patient ID. Loaded from the hospital server, so it works from any computer. */
function PatientUploadsView() {
  const [records, setRecords] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/records');
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRecords(data.records);
      setError('');
    } catch {
      setError('Could not load patient uploads. Make sure the BlueChip Healthcare server is running.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const trimmedId = patientId.trim();

  // Only the uploads that belong to the patient ID typed in the search box.
  const shown = useMemo(
    () => (trimmedId ? records.filter((r) => String(r.patientId) === trimmedId) : []),
    [records, trimmedId]
  );

  // Known patient IDs and names, offered as suggestions in the search box.
  const knownPatients = useMemo(() => {
    const seen = new Map();
    records.forEach((r) => {
      if (!seen.has(String(r.patientId))) seen.set(String(r.patientId), r.patientName);
    });
    return [...seen.entries()];
  }, [records]);

  const matchedName = shown[0]?.patientName;

  return (
    <section aria-label="Patient uploaded records">
      <details className={`${cardClass} group`}>
        <summary className="cursor-pointer list-none flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Patient uploads</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Open this and enter a patient ID to see that patient's uploaded reports and scans.
            </p>
          </div>
          <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            {records.length} total
          </span>
        </summary>

        <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="search"
              aria-label="Search by patient ID"
              list="patient-id-suggestions"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              placeholder="Enter patient ID, for example 7"
              className={`${inputClass} sm:w-72`}
            />
            <datalist id="patient-id-suggestions">
              {knownPatients.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </datalist>
            <div className="flex gap-2">
              {patientId && (
                <button
                  type="button"
                  onClick={() => setPatientId('')}
                  className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={load}
                className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Refresh
              </button>
            </div>
          </div>

          {error && <p role="alert" className="rounded-xl bg-amber-50 dark:bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">{error}</p>}
          {loading && !error && <p className="text-sm text-slate-500">Loading uploads…</p>}

          {!loading && !error && !trimmedId && (
            <p className="text-sm text-slate-500 dark:text-slate-400">Type a patient ID above to see their uploads.</p>
          )}

          {!loading && !error && trimmedId && shown.length === 0 && (
            <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>
              No uploads found for patient ID {trimmedId}.
            </div>
          )}

          {trimmedId && shown.length > 0 && (
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {matchedName} • {shown.length} {shown.length === 1 ? 'upload' : 'uploads'}
            </p>
          )}

          {shown.map((u) => (
            <article key={u.id} className={`${cardClass} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{u.patientName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {u.patientId} · uploaded {new Date(u.uploadedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200">{u.note}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {u.images.map((src, i) => (
                  <a key={src} href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <img src={src} alt={`${u.patientName} record page ${i + 1}`} className="h-32 w-full object-cover" />
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </details>
    </section>
  );
}

export default PatientUploadsView;