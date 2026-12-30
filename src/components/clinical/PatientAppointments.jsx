import { useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import StatusBadge from '../ui/StatusBadge';
import { DEPARTMENT_NAMES } from '../../data/hospitalStructure';
import { APPOINTMENT_SLOTS, freeDoctorFor, slotsForDepartment, todayISO } from '../../utils/booking';
import { recommendDepartment } from '../../utils/departments';
import { cardClass, ghostButton, inputClass, primaryButton, textareaClass } from './shared';

const blankForm = () => ({ department: '', date: todayISO(), time: '', reason: '' });

const SUGGESTION_NOTE = {
  ai: 'Suggested by the AI from your reason for visit. You can change it.',
  keywords: 'Suggested from your reason for visit. You can change it.',
  unsure: 'We could not tell from your reason. Choose the department that fits best.',
};

/**
 * Patient booking: date, time, reason and department. The AI suggests a department from the
 * reason, and the patient can change it. A free doctor in that department is assigned.
 * Below the form, each request shows the hospital's latest message and the next step.
 */
export default function PatientAppointments({ onOpenUpdates }) {
  const { state, currentUser, bookPatientAppointment, cancelPatientAppointment } = useHMS();
  const doctors = state.doctors || [];

  const [form, setForm] = useState(blankForm);
  const [suggestion, setSuggestion] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [manualDepartment, setManualDepartment] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [feedback, setFeedback] = useState('');

  // Updates the form and keeps the chosen time valid for the department and date.
  const patch = (next) =>
    setForm((prev) => {
      const merged = { ...prev, ...next };
      const free = slotsForDepartment(state.appointments, doctors, merged.department, merged.date);
      if (!free.includes(merged.time)) merged.time = free[0] || '';
      return merged;
    });

  const freeSlots = form.department && form.date
    ? slotsForDepartment(state.appointments, doctors, form.department, form.date)
    : [];

  const suggestFromReason = async () => {
    if (!form.reason.trim()) return;
    setSuggesting(true);
    const result = await recommendDepartment(form.reason, DEPARTMENT_NAMES);
    setSuggesting(false);
    if (!result) return;
    const unsure = result.source === 'keywords' && !result.matched;
    setSuggestion({ ...result, note: unsure ? 'unsure' : result.source });
    if (!manualDepartment) patch({ department: result.department });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setDone('');
    if (!form.reason.trim()) return setError('Write the reason for your visit.');
    if (!form.department) return setError('Choose a department.');
    if (!form.date) return setError('Choose a date.');
    if (!form.time) return setError(`No ${form.department} doctor is free on this date. Choose another date or department.`);
    const doctor = freeDoctorFor(state.appointments, doctors, form.department, form.date, form.time);
    if (!doctor) return setError('That time was just taken. Please choose another time.');
    try {
      await bookPatientAppointment({ doctorId: doctor.id, date: form.date, time: form.time, reason: form.reason.trim() });
      setDone(`Request sent to the ${form.department} department for ${form.date} at ${form.time}. The Physician Assistant will confirm it.`);
      setSuggestion(null);
      setManualDepartment(false);
      patch({ reason: '', time: '' });
    } catch (err) {
      setError(err.message || 'This appointment could not be booked. Please choose another slot.');
    }
  };

  const bookAgain = (apt) => {
    setManualDepartment(true);
    setSuggestion(null);
    setError('');
    setDone('');
    patch({ department: apt.department, date: todayISO(), reason: apt.reason || '' });
    document.getElementById('book-appointment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const cancel = async (aptId) => {
    try {
      await cancelPatientAppointment(aptId);
      setFeedback('Appointment cancelled.');
    } catch (err) {
      setFeedback(err.message || 'Could not cancel this appointment.');
    }
    setTimeout(() => setFeedback(''), 3500);
  };

  const mine = state.appointments.filter((a) => a.patientId === currentUser.id);
  const latestMessage = (aptId) => (state.notifications || []).find((n) => n.appointmentId === aptId)?.text || '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form id="book-appointment" onSubmit={submit} className={`${cardClass} space-y-4 lg:col-span-1`}>
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Book an appointment</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Tell us the reason for your visit, the date and the time. A doctor in the right department will be assigned.</p>
        </div>

        {done && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">{done}</p>}
        {feedback && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{feedback}</p>}

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Reason for visit</span>
          <textarea
            aria-label="Reason for visit"
            rows={3}
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            onBlur={suggestFromReason}
            placeholder="For example: chest pain for two days, or fever and cough"
            className={textareaClass}
          />
        </label>
        <button type="button" onClick={suggestFromReason} disabled={suggesting || !form.reason.trim()} className={`${ghostButton} disabled:opacity-50`}>
          {suggesting ? 'Suggesting…' : 'Suggest a department'}
        </button>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Department</span>
          <select
            aria-label="Department"
            className={inputClass}
            value={form.department}
            onChange={(e) => {
              setManualDepartment(true);
              patch({ department: e.target.value });
            }}
          >
            <option value="">Choose a department</option>
            {DEPARTMENT_NAMES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          {suggestion && (
            <span className={`block text-xs mt-1.5 ${suggestion.note === 'unsure' ? 'text-amber-700 dark:text-amber-300' : 'text-cyan-700 dark:text-cyan-300'}`}>
              {SUGGESTION_NOTE[suggestion.note] || SUGGESTION_NOTE.keywords}
              {' '}Suggested: <span className="font-semibold">{suggestion.department}</span>.
            </span>
          )}
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Date</span>
            <input
              aria-label="Appointment date"
              type="date"
              min={todayISO()}
              value={form.date}
              onChange={(e) => patch({ date: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Time</span>
            <select aria-label="Appointment time" className={inputClass} value={form.time} onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))} disabled={!form.department}>
              {!form.department && <option value="">Choose a department first</option>}
              {form.department && freeSlots.length === 0 && <option value="">No free time</option>}
              {APPOINTMENT_SLOTS.filter((slot) => freeSlots.includes(slot)).map((slot) => (
                <option key={slot} value={slot}>{slot}</option>
              ))}
            </select>
          </label>
        </div>

        {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <button type="submit" className={`${primaryButton} w-full`}>Send request</button>
      </form>

      <div className={`${cardClass} !p-0 overflow-hidden lg:col-span-2`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">My appointments</h2>
        </div>
        {mine.length === 0 && <p className="px-5 py-10 text-sm text-center text-slate-500 dark:text-slate-400">No appointments yet.</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {mine.map((apt) => {
            const message = latestMessage(apt.id);
            const awaiting = apt.status === 'Awaiting Patient';
            const notBooked = apt.status === 'Rejected' || apt.status === 'Patient Declined';
            return (
              <li key={apt.id} className="px-5 py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{apt.department || 'Department not set'}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {apt.date} at {apt.time}{apt.doctorName && <> · Dr. {apt.doctorName.replace(/^Dr\.\s*/, '')}</>}
                    </p>
                    {apt.reason && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">Reason: {apt.reason}</p>}
                  </div>
                  <StatusBadge label={apt.status} />
                </div>

                {apt.status === 'Requested' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">Waiting for the Physician Assistant to confirm this request.</p>
                )}

                {awaiting && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 space-y-2">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">This time is not available. Please choose another slot.</p>
                    {message && <p className="text-xs text-amber-900 dark:text-amber-100 whitespace-pre-line">{message}</p>}
                    <button type="button" onClick={onOpenUpdates} className={primaryButton}>Choose a new slot</button>
                  </div>
                )}

                {notBooked && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 space-y-2">
                    <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
                      {apt.status === 'Rejected' ? 'This request could not be booked.' : 'You declined the offered times.'}
                    </p>
                    {message && <p className="text-xs text-rose-900 dark:text-rose-100 whitespace-pre-line">{message}</p>}
                    <button type="button" onClick={() => bookAgain(apt)} className={ghostButton}>Book another slot</button>
                  </div>
                )}

                {apt.status === 'Scheduled' && latestMessage(apt.id) && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">{message}</p>
                )}

                {apt.status === 'Scheduled' && (
                  <button type="button" onClick={() => cancel(apt.id)} className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer">
                    Cancel appointment
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
