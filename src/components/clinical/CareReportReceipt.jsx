import { useState } from 'react';
import StatusBadge from '../ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import { apiFetch } from '../../api/client';
import { inputClass, primaryButton } from './shared';

export const BED_DECISIONS = ['Keep in current care', 'Assign a bed', 'Ready for discharge'];

const STATUS_LABELS = { OPEN: 'Assigned', IN_PROGRESS: 'In progress', DONE: 'Reported' };

const Row = ({ label, value }) => (
  <div className="flex justify-between gap-4 py-2 border-b border-slate-200 dark:border-slate-800 last:border-0">
    <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
    <span className="text-sm font-semibold text-slate-900 dark:text-white text-right">{value || '—'}</span>
  </div>
);

const ageFrom = (dob) => {
  if (!dob) return '';
  const years = Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000));
  return Number.isFinite(years) ? years : '';
};

const stamp = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '—');

/**
 * Nurse care report styled like the hospital invoice receipt.
 * The doctor reads the report and records the bed decision here.
 */
function CareReportReceipt({ task, canDecide = false, onSaved }) {
  const { currentUser } = useHMS();
  const token = currentUser?.token || localStorage.getItem('hms_token');
  const [decision, setDecision] = useState(task.bed_decision || BED_DECISIONS[0]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const age = ageFrom(task.date_of_birth);
  const bedText = task.current_bed ? `${task.current_bed} · ${task.current_ward}` : 'No bed';
  const statusText = task.bed_decision ? 'Decided' : STATUS_LABELS[task.status] || task.status;

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/nursing-tasks/${task.task_id}/bed-decision`, {
        method: 'PATCH',
        body: { bed_decision: decision },
        token,
      });
      setSaved(true);
      if (onSaved) onSaved();
    } catch (err) {
      setError(err.message || 'The decision could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="print-area space-y-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <img src="/bluechip-mark.png" alt="" className="h-10 w-10 object-contain" />
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base">BlueChip Healthcare</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Nurse Care Report • Ref {task.task_id}</p>
          </div>
        </div>
        <div className="text-right">
          <StatusBadge label={statusText} />
          <p className="mt-1 text-xs font-mono-tech text-slate-500 dark:text-slate-400">
            {stamp(task.completed_at || task.created_at)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 p-4 text-xs">
        <div className="space-y-1.5">
          <p className="uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Patient Details</p>
          <p className="text-sm font-bold text-slate-900 dark:text-white">{task.patient_name}</p>
          <p className="font-mono-tech text-slate-600 dark:text-slate-300">
            ID: {task.patient_id}{age !== '' ? ` • Age ${age}` : ''}{task.gender ? ` • ${task.gender}` : ''}
          </p>
          <p className="text-slate-600 dark:text-slate-300">Allergies: {task.allergies || 'None recorded'}</p>
          <p className="text-slate-600 dark:text-slate-300">Current bed: {bedText}</p>
        </div>
        <div className="space-y-1.5">
          <p className="uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">Task Details</p>
          <p className="text-sm font-bold text-slate-900 dark:text-white">{task.task_name}</p>
          <p className="text-slate-600 dark:text-slate-300">Nurse: <span className="font-semibold">{task.nurse_name}</span></p>
          <p className="text-slate-600 dark:text-slate-300">Assigned by: <span className="font-semibold">Doctor</span></p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 px-4">
        <Row label="Instructions from doctor" value={task.instructions} />
        <Row label="Task status" value={STATUS_LABELS[task.status] || task.status} />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="uppercase tracking-wider text-xs font-semibold text-slate-500 dark:text-slate-400">Nurse report</p>
          {task.report_edited_at && (
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              Edited by nurse {stamp(task.report_edited_at)}
            </p>
          )}
        </div>
        <p className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line">
          {task.nurse_report || 'No report yet.'}
        </p>
      </div>

      <div className="rounded-xl border border-cyan-600/40 bg-cyan-50/60 dark:bg-cyan-500/10 p-4 space-y-3">
        <p className="uppercase tracking-wider text-xs font-semibold text-cyan-800 dark:text-cyan-300">Bed decision</p>
        {canDecide && task.nurse_report ? (
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              className={inputClass}
              value={decision}
              onChange={(e) => { setDecision(e.target.value); setSaved(false); }}
              aria-label="Bed decision"
            >
              {BED_DECISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button type="button" onClick={save} disabled={saving} className={primaryButton}>
              {saving ? 'Saving…' : 'Save decision'}
            </button>
          </div>
        ) : (
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {task.bed_decision || 'Waiting for the doctor to decide'}
          </p>
        )}
        {task.bed_decision === 'Assign a bed' && (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Nurse {task.nurse_name} has been notified to assign a bed.
          </p>
        )}
        {saved && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">Bed decision saved.</p>}
        {error && <p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{error}</p>}
      </div>
    </article>
  );
}

export default CareReportReceipt;