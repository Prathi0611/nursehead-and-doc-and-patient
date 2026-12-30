import { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';

const when = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '-');

const fahrenheit = (celsius) =>
  celsius === null || celsius === undefined || celsius === ''
    ? '-'
    : `${((Number(celsius) * 9) / 5 + 32).toFixed(1)} F`;

function Section({ title, children }) {
  return (
    <section className="mt-4 border-t border-slate-100 dark:border-slate-800 pt-3">
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">{title}</h4>
      {children}
    </section>
  );
}

function Muted({ children }) {
  return <p className="text-xs text-slate-500 dark:text-slate-400">{children}</p>;
}

function Pair({ label, value }) {
  return (
    <p className="text-xs text-slate-700 dark:text-slate-200">
      <span className="text-slate-500 dark:text-slate-400">{label}: </span>
      {value}
    </p>
  );
}

/** Patient summary for one occupied bed: patient, vitals, consultations, prescriptions and completed care tasks. */
function BedSummaryPanel({ bedId, token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/beds/${bedId}/summary`, { token })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load this bed.');
      });
    return () => {
      cancelled = true;
    };
  }, [bedId, token]);

  if (error) {
    return <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>;
  }
  if (!data) {
    return <Muted>Loading patient summary...</Muted>;
  }
  if (!data.occupied) {
    return <Muted>No patient in this bed.</Muted>;
  }

  const { patient, consulting_doctor: doctor, vitals = [], consultations = [], care_tasks: tasks = [] } = data;
  const latest = vitals[0];

  return (
    <div className="space-y-1">
      <p className="text-base font-semibold text-slate-900 dark:text-white">{patient.name}</p>
      <Pair label="Gender" value={patient.gender || '-'} />
      <Pair label="Date of birth" value={patient.date_of_birth || '-'} />
      <Pair label="Allergies" value={patient.allergies || 'None recorded'} />
      <Pair label="Admitted" value={when(patient.admitted_at)} />
      <Pair label="Consulting doctor" value={doctor || 'Not yet consulted'} />

      <Section title="Latest vitals">
        {latest ? (
          <>
            <Pair label="Recorded" value={when(latest.recorded_at)} />
            <Pair label="Blood pressure" value={latest.blood_pressure || '-'} />
            <Pair label="Pulse" value={latest.pulse ?? '-'} />
            <Pair label="SpO2" value={latest.spo2 ?? '-'} />
            <Pair label="Temperature" value={fahrenheit(latest.temperature)} />
            <Pair label="Weight / height" value={`${latest.weight ?? '-'} kg / ${latest.height_cm ?? '-'} cm`} />
          </>
        ) : (
          <Muted>No vitals recorded.</Muted>
        )}
      </Section>

      <Section title="Consultations and prescriptions">
        {consultations.length === 0 && <Muted>No consultations yet.</Muted>}
        <ul className="space-y-3">
          {consultations.map((c) => (
            <li key={c.consultation_id} className="border-l-2 border-cyan-600 pl-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {when(c.created_at)} - {c.doctor_name || 'Doctor'}
              </p>
              <Pair label="Diagnosis" value={c.diagnosis || '-'} />
              {c.notes && <Pair label="Notes" value={c.notes} />}
              {c.prescriptions.length > 0 && (
                <ul className="mt-1 space-y-0.5">
                  {c.prescriptions.map((p, i) => (
                    <li key={i} className="text-xs text-slate-700 dark:text-slate-200">
                      {p.medicine} {p.dosage ? `- ${p.dosage}` : ''} {p.frequency ? `- ${p.frequency}` : ''} {p.duration ? `- ${p.duration}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Completed care tasks">
        {tasks.length === 0 && <Muted>No completed care tasks.</Muted>}
        <ul className="space-y-3">
          {tasks.map((t, i) => (
            <li key={`${t.task_name}-${i}`} className="border-l-2 border-emerald-500 pl-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                {t.task_name} - {t.nurse_name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{when(t.completed_at)}</p>
              {t.nurse_report && <p className="text-xs text-slate-700 dark:text-slate-200">{t.nurse_report}</p>}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export default BedSummaryPanel;