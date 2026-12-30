import { useMemo, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import { APPOINTMENT_SLOTS, todayISO } from '../../utils/booking';
import { cardClass, inputClass, ghostButton, primaryButton, textareaClass } from '../../components/clinical/shared';

const OPEN_STATUSES = ['Requested', 'Awaiting Patient', 'Patient Declined'];
const CONFIRMED = ['Scheduled', 'Checked-In', 'In Consultation', 'Completed'];
const BUSY_STATUSES = ['Requested', 'Awaiting Patient', 'Scheduled', 'Checked-In', 'In Consultation', 'Completed'];
const URGENCY_ORDER = { Emergency: 0, Urgent: 1, Routine: 2 };
const PRE_TESTS = ['Fasting blood sugar', 'Blood pressure log (3 days)', 'Chest X-ray', 'ECG', 'Complete blood count (CBC)'];
// Common reasons the PA can pick in one click. The patient sees the reason in their appointment.
const QUICK_REJECT_REASONS = [
  'Doctor is not available at this time',
  'Slot is already booked',
  'Timing is not available',
  'Wrong department for this reason',
];
const REDIRECTS = ['None', 'Tele-consult', 'Cardiology', 'General Medicine', 'Neurology', 'Dermatology', 'Oncology', 'Gynaecology'];

const dayAhead = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
const DAYS = Array.from({ length: 14 }, (_, i) => dayAhead(i));

/** "10:30 AM" -> minutes after midnight, so times can be compared. */
const toMinutes = (t) => {
  const m = /(\d{1,2}):(\d{2})\s*(AM|PM)/i.exec(t || '');
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') h += 12;
  return h * 60 + Number(m[2]);
};

/** Whether a doctor's block (OT, ward round or leave) covers a slot. */
const blockCovers = (block, slot) => {
  const s = toMinutes(slot);
  return s !== null && s >= toMinutes(block.from) && s < toMinutes(block.to);
};

/** Free, booked or blocked, for one doctor, date and slot. */
function slotState(state, doctorId, date, slot) {
  const block = (state.doctorBlocks || []).find((b) => b.doctorId === doctorId && b.date === date && blockCovers(b, slot));
  if (block) return { kind: 'blocked', label: block.type };
  const apt = state.appointments.find((a) => a.doctorId === doctorId && a.date === date && a.time === slot && BUSY_STATUSES.includes(a.status));
  if (apt) return { kind: 'booked', label: `${apt.patientName} · ${apt.status}` };
  return { kind: 'free', label: 'Free' };
}

/** New patient or follow-up: follow-up if the patient already has an active visit before this date. */
function visitKind(state, apt) {
  const prior = state.appointments.some(
    (a) => a.id !== apt.id && a.patientId === apt.patientId && a.date < apt.date && !['Rejected', 'Cancelled'].includes(a.status)
  );
  return prior ? 'Follow-up' : 'New';
}

function RequestCard({ apt }) {
  const { state, currentUser, paApprove, paOfferSlots, paReject } = useHMS();
  const paName = currentUser.name;
  const kind = visitKind(state, apt);
  const prevVisit = state.appointments
    .filter((a) => a.patientId === apt.patientId && a.id !== apt.id && a.date < apt.date && !['Rejected', 'Cancelled'].includes(a.status))
    .sort((x, y) => y.date.localeCompare(x.date))[0];
  const blocked = (state.doctorBlocks || []).find((b) => b.doctorId === apt.doctorId && b.date === apt.date && blockCovers(b, apt.time));
  const holder = state.appointments.find(
    (a) => a.id !== apt.id && a.doctorId === apt.doctorId && a.date === apt.date && a.time === apt.time && CONFIRMED.includes(a.status)
  );
  const sameDeptDoctors = state.users.filter((u) => u.role === 'doctor' && u.department === apt.department && u.id !== apt.doctorId);

  const [panel, setPanel] = useState(null);
  const [urgency, setUrgency] = useState(apt.urgency || 'Routine');
  const [note, setNote] = useState(apt.triageNote || '');
  const [error, setError] = useState('');
  const [offer, setOffer] = useState({ doctorId: apt.doctorId, date: DAYS[0], slots: [], message: '' });
  const [edited, setEdited] = useState(false);
  const [reject, setReject] = useState({ reason: '', redirect: 'None' });

  const offerDoctor = state.users.find((u) => u.id === offer.doctorId);
  const freeSlots = APPOINTMENT_SLOTS.filter((t) => slotState(state, offer.doctorId, offer.date, t).kind === 'free');
  const toggleSlot = (t) =>
    setOffer((o) => ({
      ...o,
      slots: o.slots.includes(t) ? o.slots.filter((x) => x !== t) : o.slots.length < 3 ? [...o.slots, t] : o.slots,
    }));

  const approve = () => {
    const problem = paApprove(apt.id, paName, { urgency, triageNote: note });
    setError(problem || '');
  };

  /** Automatic message for the patient. The PA can edit it before sending. */
  const autoMessage = (doctorId, mode) => {
    const who = `Dear ${apt.patientName},`;
    const sign = `Regards, ${paName}, Physician Assistant.`;
    const newDoctor = state.users.find((u) => u.id === doctorId)?.name || apt.doctorName;
    if (mode === 'doctor') {
      return `${who} ${apt.doctorName} is not available at ${apt.time} on ${apt.date}. We suggest ${newDoctor} (${apt.department}) instead. Please choose one of the free times below. ${sign}`;
    }
    if (holder) {
      return `${who} The ${apt.time} slot with ${apt.doctorName} on ${apt.date} has just been booked by another patient. Please choose one of the free times below. ${sign}`;
    }
    if (blocked) {
      return `${who} ${apt.doctorName} is not available at ${apt.time} on ${apt.date} (${blocked.type}). Please choose one of the free times below. ${sign}`;
    }
    return `${who} Your requested time is not available. Please choose one of the free times below. ${sign}`;
  };

  const openOffer = (mode) => {
    setPanel(mode);
    setError('');
    setEdited(false);
    const doctorId = mode === 'doctor' ? (sameDeptDoctors[0]?.id || apt.doctorId) : apt.doctorId;
    setOffer({ doctorId, date: DAYS[0], slots: [], message: autoMessage(doctorId, mode) });
  };

  /** Changing the doctor or the date clears the chosen slots and refreshes the automatic message. */
  const changeOffer = (patch) => {
    setOffer((o) => {
      const next = { ...o, ...patch, slots: [] };
      if (!edited) next.message = autoMessage(next.doctorId, panel);
      return next;
    });
  };

  const reasonText = () => {
    if (holder) return `The slot you asked for on ${apt.date} at ${apt.time} has just been booked.`;
    if (blocked) return `${apt.doctorName} is not available at ${apt.time} on ${apt.date} (${blocked.type}).`;
    return `The time you asked for is not available.`;
  };

  const submitOffer = (e) => {
    e.preventDefault();
    if (!offer.slots.length) return setError('Choose at least one free slot (up to three).');
    if (!offer.message.trim()) return setError('Write a message explaining the change for the patient.');
    const doctor = state.users.find((u) => u.id === offer.doctorId);
    paOfferSlots(apt.id, paName, {
      reason: '',
      message: offer.message.trim(),
      proposals: offer.slots.map((t) => ({ doctorId: offer.doctorId, doctorName: doctor?.name || '', date: offer.date, time: t })),
    });
    setPanel(null);
    setError('');
  };

  const submitReject = (e) => {
    e.preventDefault();
    if (!reject.reason.trim()) return setError('Write the reason for rejecting this request.');
    paReject(apt.id, paName, reject.reason.trim(), reject.redirect);
    setPanel(null);
    setError('');
  };

  return (
    <article className={`${cardClass} space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">{apt.patientName}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Age {state.users.find((u) => u.id === apt.patientId)?.age ?? '—'} · {apt.id}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200">{kind}</span>
          <StatusBadge label={apt.status} />
        </div>
      </div>

      {kind === 'Follow-up' && prevVisit && (
        <p className="rounded-xl bg-cyan-50 dark:bg-cyan-500/10 px-3 py-2 text-xs text-cyan-900 dark:text-cyan-200">
          Follow-up. The patient last saw {prevVisit.doctorName} on {prevVisit.date}. Offer the same doctor first.
        </p>
      )}
      {blocked && (
        <p className="rounded-xl bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {apt.doctorName} is not available at this time: {blocked.type}.
        </p>
      )}
      {holder && (
        <p className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
          This slot is already booked for {holder.patientName}.
        </p>
      )}

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        <div><dt className="text-xs text-slate-500">Doctor (department)</dt><dd className="font-medium">{apt.doctorName} · {apt.department}</dd></div>
        <div><dt className="text-xs text-slate-500">Requested date and time</dt><dd className="font-medium">{apt.date} · {apt.time}</dd></div>
        <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Reason for visit</dt><dd className="font-medium">{apt.reason}</dd></div>
      </dl>

      {apt.status === 'Awaiting Patient' && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 p-3 text-sm space-y-2">
          <p className="font-semibold text-amber-800 dark:text-amber-300">Waiting for the patient to choose one of these slots</p>
          <ul className="list-disc pl-5 text-amber-900 dark:text-amber-200">
            {(apt.proposals || []).map((p) => <li key={p.id}>{p.doctorName}, {p.date} at {p.time}</li>)}
          </ul>
          <p className="text-amber-900 dark:text-amber-200">Your message: {apt.offerMessage}</p>
        </div>
      )}

      {apt.status === 'Patient Declined' && (
        <p className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm text-rose-800 dark:text-rose-200">
          The patient declined the offered slots. Offer other slots, or reject the request.
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Urgency</span>
          <select className={inputClass} value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            <option>Routine</option>
            <option>Urgent</option>
            <option>Emergency</option>
          </select>
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Triage note for the doctor</span>
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Post-op day 7, stitch removal" />
        </label>
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{error}</p>}

      {(apt.status === 'Requested' || apt.status === 'Patient Declined') && panel === null && (
        <div className="flex flex-wrap gap-2 pt-1">
          {apt.status === 'Requested' && <button type="button" onClick={approve} className={primaryButton}>Approve</button>}
          <button type="button" onClick={() => openOffer('slots')} className={ghostButton}>Offer other slots (same doctor)</button>
          <button type="button" onClick={() => openOffer('doctor')} className={ghostButton}>Offer another doctor</button>
          <button type="button" onClick={() => { setPanel('reject'); setError(''); }} className={ghostButton}>Reject</button>
        </div>
      )}

      {apt.status === 'Awaiting Patient' && panel === null && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" onClick={() => { setPanel('reject'); setError(''); }} className={ghostButton}>Withdraw and reject</button>
        </div>
      )}

      {(panel === 'slots' || panel === 'doctor') && (
        <form onSubmit={submitOffer} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {panel === 'doctor' ? 'Offer another doctor in the same department' : `Offer other slots with ${apt.doctorName}`}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {panel === 'doctor' && (
              <label className="block">
                <span className="block text-xs text-slate-500 mb-1">Doctor</span>
                <select className={inputClass} value={offer.doctorId} onChange={(e) => changeOffer({ doctorId: e.target.value })}>
                  {sameDeptDoctors.length === 0 && <option value={apt.doctorId}>No other doctor in this department</option>}
                  {sameDeptDoctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
            )}
            <label className="block">
              <span className="block text-xs text-slate-500 mb-1">Date</span>
              <select className={inputClass} value={offer.date} onChange={(e) => changeOffer({ date: e.target.value })}>
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-1.5">Free slots for {offerDoctor?.name || apt.doctorName} (choose up to three)</p>
            <div className="flex flex-wrap gap-2">
              {freeSlots.map((t) => (
                <button key={t} type="button" onClick={() => toggleSlot(t)} className={`rounded-xl border px-3 py-1.5 text-xs cursor-pointer ${offer.slots.includes(t) ? 'border-cyan-600 bg-cyan-600 text-white' : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'}`}>
                  {t}
                </button>
              ))}
              {freeSlots.length === 0 && <p className="text-xs text-slate-500">No free slots on this day.</p>}
            </div>
          </div>
          <div className="block">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-slate-500">Message to the patient (automatic, you can edit it)</span>
              {edited && (
                <button type="button" onClick={() => { setEdited(false); setOffer((o) => ({ ...o, message: autoMessage(o.doctorId, panel) })); }} className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer">
                  Reset to automatic message
                </button>
              )}
            </div>
            <textarea className={textareaClass} rows={4} value={offer.message} onChange={(e) => { setEdited(true); setOffer({ ...offer, message: e.target.value }); }} />
          </div>
          <div className="flex gap-2">
            <button type="submit" className={primaryButton}>Send offer to patient</button>
            <button type="button" onClick={() => setPanel(null)} className={ghostButton}>Cancel</button>
          </div>
        </form>
      )}

      {panel === 'reject' && (
        <form onSubmit={submitReject} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Reject this request</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_REJECT_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReject({ ...reject, reason: r })}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${reject.reason === r ? 'border-cyan-600 bg-cyan-50 text-cyan-800 dark:bg-cyan-500/10 dark:text-cyan-200' : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                {r}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="block text-xs text-slate-500 mb-1">Reason (required)</span>
            <input className={inputClass} value={reject.reason} onChange={(e) => setReject({ ...reject, reason: e.target.value })} placeholder="e.g. Wrong department" />
          </label>
          <label className="block">
            <span className="block text-xs text-slate-500 mb-1">Redirect the patient to</span>
            <select className={inputClass} value={reject.redirect} onChange={(e) => setReject({ ...reject, redirect: e.target.value })}>
              {REDIRECTS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className={primaryButton}>Confirm rejection</button>
            <button type="button" onClick={() => setPanel(null)} className={ghostButton}>Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
}

function TriageInbox() {
  const { state } = useHMS();
  const [filter, setFilter] = useState('All');
  const requests = useMemo(
    () =>
      state.appointments
        .filter((a) => OPEN_STATUSES.includes(a.status))
        .sort(
          (a, b) =>
            (URGENCY_ORDER[a.urgency || 'Routine'] ?? 2) - (URGENCY_ORDER[b.urgency || 'Routine'] ?? 2) ||
            a.date.localeCompare(b.date) ||
            (toMinutes(a.time) ?? 0) - (toMinutes(b.time) ?? 0)
        ),
    [state.appointments]
  );
  const shown = filter === 'All' ? requests : requests.filter((a) => a.status === filter);

  return (
    <section className="space-y-4" aria-label="Triage inbox">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">{requests.length} request{requests.length === 1 ? '' : 's'} waiting. Urgent cases are shown first.</p>
        <div className="flex gap-2">
          {['All', 'Requested', 'Awaiting Patient', 'Patient Declined'].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${filter === f ? 'bg-cyan-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <div className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>No requests waiting.</div>}
      {shown.map((apt) => <RequestCard key={`${apt.id}-${apt.status}`} apt={apt} />)}
    </section>
  );
}

function DoctorSchedule() {
  const { state } = useHMS();
  const doctors = state.users.filter((u) => u.role === 'doctor');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || '');
  const [date, setDate] = useState(todayISO());
  const blocks = (state.doctorBlocks || []).filter((b) => b.doctorId === doctorId && b.date === date);
  const colour = { free: 'border-emerald-500 bg-white dark:bg-slate-900', booked: 'border-slate-300 bg-slate-100 dark:bg-slate-800', blocked: 'border-amber-500 bg-amber-50 dark:bg-amber-500/10' };

  return (
    <section className="space-y-4" aria-label="Doctor schedule">
      <div className={`${cardClass} grid grid-cols-1 sm:grid-cols-2 gap-3`}>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Doctor</span>
          <select className={inputClass} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.department}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Date</span>
          <input className={inputClass} type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      {blocks.length > 0 && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          {blocks.map((b) => <p key={b.id}>{b.type}: {b.from} to {b.to}</p>)}
        </div>
      )}

      <div className={`${cardClass} space-y-3`}>
        <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded border-2 border-emerald-500" />Free</span>
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded bg-slate-300" />Booked</span>
          <span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded border-2 border-amber-500 bg-amber-100" />OT, ward round or leave</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {APPOINTMENT_SLOTS.map((slot) => {
            const s = slotState(state, doctorId, date, slot);
            return (
              <div key={slot} className={`rounded-xl border-2 p-2.5 text-xs ${colour[s.kind]}`}>
                <p className="font-semibold text-slate-900 dark:text-white">{slot}</p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-300 truncate">{s.label}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function AuditPanel() {
  const { state } = useHMS();
  const log = state.paAudit || [];
  const messages = state.notifications || [];
  return (
    <section className="grid gap-6 lg:grid-cols-2 items-start" aria-label="Audit log and messages">
      <div className={`${cardClass} !p-0 overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Audit log</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Every decision, with the PA who made it.</p>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
          {log.map((e) => (
            <li key={e.id} className="px-5 py-3 text-sm">
              <p className="font-semibold text-slate-900 dark:text-white">{e.action}</p>
              <p className="text-slate-700 dark:text-slate-200">{e.detail}</p>
              <p className="text-xs text-slate-500">Recorded by {e.actor} · {e.at}</p>
            </li>
          ))}
          {log.length === 0 && <li className="px-5 py-8 text-sm text-slate-500">No decisions recorded yet.</li>}
        </ul>
      </div>

      <div className={`${cardClass} !p-0 overflow-hidden`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Messages sent to patients</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Confirmations, reschedule requests and rejections.</p>
        </div>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[520px] overflow-y-auto">
          {messages.map((m) => {
            const patient = state.users.find((u) => u.id === m.patientId);
            return (
              <li key={m.id} className="px-5 py-3 text-sm">
                <p className="font-semibold text-slate-900 dark:text-white">To {patient?.name || m.patientId}</p>
                <p className="text-slate-700 dark:text-slate-200">{m.text}</p>
                <p className="text-xs text-slate-500">{m.at}</p>
              </li>
            );
          })}
          {messages.length === 0 && <li className="px-5 py-8 text-sm text-slate-500">No messages sent yet.</li>}
        </ul>
      </div>
    </section>
  );
}

export default function PADashboard() {
  const { state } = useHMS();
  const [tab, setTab] = useState('inbox');
  const openCount = state.appointments.filter((a) => OPEN_STATUSES.includes(a.status)).length;
  const navItems = [
    { id: 'inbox', label: 'Triage Inbox', badge: openCount },
    { id: 'schedule', label: 'Doctor Schedule' },
    { id: 'audit', label: 'Audit & Messages' },
  ];

  return (
    <DashboardLayout navItems={navItems} activeTab={tab} onTabChange={setTab}>
      {tab === 'inbox' && <TriageInbox />}
      {tab === 'schedule' && <DoctorSchedule />}
      {tab === 'audit' && <AuditPanel />}
    </DashboardLayout>
  );
}
