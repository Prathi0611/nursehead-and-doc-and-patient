import { useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import StatusBadge from '../ui/StatusBadge';
import { cardClass, ghostButton, primaryButton } from './shared';

/** Patient replies to the PA: choose one offered slot or decline, and read PA messages. */
export default function PatientAppointmentUpdates() {
  const { state, currentUser, patientRespond } = useHMS();
  const offers = state.appointments.filter((a) => a.patientId === currentUser.id && a.status === 'Awaiting Patient');
  const messages = (state.notifications || []).filter((n) => n.patientId === currentUser.id);
  const [choice, setChoice] = useState({});

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-start" aria-label="Appointment updates">
      <div className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Your appointment requests</h2>
        {offers.length === 0 && <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>No changes need your reply.</div>}
        {offers.map((apt) => (
          <article key={apt.id} className={`${cardClass} space-y-4`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{apt.doctorName} · {apt.department}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Your request for {apt.date} at {apt.time}</p>
              </div>
              <StatusBadge label={apt.status} />
            </div>
            {apt.offerReason && <p className="text-sm text-slate-700 dark:text-slate-200">{apt.offerReason}</p>}
            {apt.offerMessage && (
              <p className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm text-slate-700 dark:text-slate-200">
                Message from the PA: {apt.offerMessage}
              </p>
            )}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Choose one time</p>
              {(apt.proposals || []).map((p) => (
                <label key={p.id} className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-sm cursor-pointer ${choice[apt.id] === p.id ? 'border-cyan-600 bg-cyan-50 dark:bg-cyan-500/10' : 'border-slate-200 dark:border-slate-700'}`}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name={`offer-${apt.id}`} checked={choice[apt.id] === p.id} onChange={() => setChoice({ ...choice, [apt.id]: p.id })} />
                    <span>
                      <span className="block font-medium text-slate-900 dark:text-white">{p.date} at {p.time}</span>
                      <span className="block text-xs text-slate-500">{p.doctorName}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={!choice[apt.id]} onClick={() => patientRespond(apt.id, choice[apt.id], true, currentUser.name)} className={`${primaryButton} disabled:opacity-50`}>
                Accept this time
              </button>
              <button type="button" onClick={() => patientRespond(apt.id, null, false, currentUser.name)} className={ghostButton}>
                None of these work
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className={`${cardClass} !p-0 overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Messages from the hospital</h2>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
          {messages.map((m) => (
            <li key={m.id} className="px-5 py-3 text-sm">
              <p className="text-slate-800 dark:text-slate-100">{m.text}</p>
              <p className="text-xs text-slate-500">{m.at}</p>
            </li>
          ))}
          {messages.length === 0 && <li className="px-5 py-8 text-sm text-slate-500">No messages yet.</li>}
        </ul>
      </div>
    </section>
  );
}
