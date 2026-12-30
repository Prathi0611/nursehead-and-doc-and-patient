import { useEffect, useMemo, useState } from 'react';
import { listDoctorRecords } from '../../api/client';
import { cardClass, inputClass } from './shared';

/** Parses a database stamp such as "2026-12-21 12:14:00". */
function toDate(stamp) {
  if (!stamp) return null;
  const parsed = new Date(String(stamp).replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sortTime(record) {
  return toDate(record.recorded_at || record.date)?.getTime() ?? 0;
}

function formatWhen(stamp) {
  const parsed = toDate(stamp);
  if (!parsed) return { date: String(stamp || '—'), time: '' };
  return {
    date: parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
    time: parsed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
  };
}

/** The doctor searches by hospital patient ID and sees that patient's consultations, newest first. */
function DoctorMedicalRecords() {
  const [records, setRecords] = useState([]);
  const [patientId, setPatientId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    listDoctorRecords()
      .then((data) => {
        setRecords(Array.isArray(data) ? data : []);
        setError('');
      })
      .catch((err) => setError(err.message || 'Could not load medical records.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const trimmedId = patientId.trim();

  const knownPatients = useMemo(() => {
    const seen = new Map();
    records.forEach((r) => {
      const key = String(r.patient_id);
      if (!seen.has(key)) seen.set(key, r.patient_name);
    });
    return [...seen.entries()];
  }, [records]);

  const shown = useMemo(
    () =>
      trimmedId
        ? records
            .filter((r) => String(r.patient_id) === trimmedId)
            .sort((a, b) => sortTime(b) - sortTime(a))
        : [],
    [records, trimmedId]
  );

  return (
    <section className="space-y-4" aria-label="Medical records">
      <div className={`${cardClass} flex flex-col gap-3 md:flex-row md:items-center md:justify-between`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Medical records</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Enter a patient ID to see every consultation for that patient, newest first.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="search"
            aria-label="Search by patient ID"
            list="record-patient-ids"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            placeholder="Enter patient ID, for example 4"
            className={`${inputClass} md:w-64`}
          />
          <datalist id="record-patient-ids">
            {knownPatients.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </datalist>
          {trimmedId && (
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
      {loading && <p className="text-sm text-slate-500">Loading records…</p>}

      {!loading && !error && !trimmedId && (
        <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>
          Type a patient ID above to see their consultations.
        </div>
      )}

      {!loading && !error && trimmedId && shown.length === 0 && (
        <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>
          No consultations found for patient ID {trimmedId}.
        </div>
      )}

      {trimmedId && shown.length > 0 && (
        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {shown[0].patient_name} • {shown.length} {shown.length === 1 ? 'consultation' : 'consultations'}
        </p>
      )}

      {shown.map((r) => {
        const when = formatWhen(r.recorded_at || r.date);
        return (
          <article key={r.id} className={`${cardClass} space-y-3`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{r.diagnosis}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {r.doctor_name ? `Dr. ${r.doctor_name}` : 'Doctor'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{when.date}</p>
                {when.time && <p className="text-xs font-mono-tech text-slate-500 dark:text-slate-400">{when.time}</p>}
              </div>
            </div>
            {r.notes && <p className="text-sm text-slate-700 dark:text-slate-200">{r.notes}</p>}
            {r.prescriptions?.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {r.prescriptions.map((rx, idx) => (
                  <span key={idx} className="text-xs rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-slate-700 dark:text-slate-200">
                    <strong>{rx.medicine}</strong> ({rx.dosage}, {rx.frequency}, {rx.duration})
                  </span>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}

export default DoctorMedicalRecords;