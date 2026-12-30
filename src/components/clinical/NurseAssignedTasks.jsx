import { useEffect, useState } from 'react';
import StatusBadge from '../ui/StatusBadge';
import { useHMS } from '../../context/HMSContext';
import { apiFetch, editNursingReport } from '../../api/client';
import { cardClass, primaryButton, textareaClass } from './shared';

const STATUS_LABELS = { OPEN: 'Assigned', IN_PROGRESS: 'In progress', DONE: 'Reported' };

const ageFrom = (dob) => {
  if (!dob) return '';
  const years = Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000));
  return Number.isFinite(years) ? years : '';
};

const stamp = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '—');

function Field({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-sm font-medium text-slate-900 dark:text-white text-right">{value || '—'}</dd>
    </div>
  );
}

/** Nurse's care tasks: patient details, the doctor's instructions, and the report back (which can be edited later). */
function NurseAssignedTasks() {
  const { currentUser } = useHMS();
  const token = currentUser?.token || localStorage.getItem('hms_token');
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [report, setReport] = useState('');
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTasks = () => apiFetch('/my-nursing-tasks', { token }).then((data) => setTasks(data));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch('/my-nursing-tasks', { token })
      .then((data) => {
        if (!cancelled) setTasks(data);
      })
      .catch((err) => {
        if (!cancelled) setFeedback(err.message || 'Could not load your tasks.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token]);

  const task = tasks.find((t) => t.task_id === selectedId) || tasks[0];
  const age = task ? ageFrom(task.date_of_birth) : '';
  const openTasks = tasks.filter((t) => t.status !== 'DONE');
  const reportedTasks = tasks.filter((t) => t.status === 'DONE');

  const startTask = async () => {
    setBusy(true);
    setFeedback('');
    try {
      await apiFetch(`/my-nursing-tasks/${task.task_id}/start`, { method: 'PATCH', token });
      await loadTasks();
    } catch (err) {
      setFeedback(err.message || 'Could not start the task.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!report.trim()) {
      setFeedback('Write a short report for the doctor.');
      return;
    }
    setBusy(true);
    setFeedback('');
    try {
      await apiFetch(`/my-nursing-tasks/${task.task_id}/complete`, {
        method: 'PATCH',
        body: { nurse_report: report },
        token,
      });
      setFeedback('Report sent to the doctor.');
      setReport('');
      await loadTasks();
    } catch (err) {
      setFeedback(err.message || 'The report could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  const startEditing = () => {
    setEditText(task.nurse_report || '');
    setEditing(true);
    setFeedback('');
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    if (!editText.trim()) {
      setFeedback('The report cannot be empty.');
      return;
    }
    setBusy(true);
    setFeedback('');
    try {
      await editNursingReport(task.task_id, editText, token);
      setEditing(false);
      setFeedback('Report updated. The doctor will see that it was edited.');
      await loadTasks();
    } catch (err) {
      setFeedback(err.message || 'The report could not be updated.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className={cardClass}>
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading your tasks…</p>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className={cardClass}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Assigned tasks</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No tasks are assigned to you right now.</p>
        {feedback && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-300">{feedback}</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Open tasks ({openTasks.length})</h2>
        {openTasks.map((t) => (
          <TaskButton key={t.task_id} t={t} task={task} onSelect={() => { setSelectedId(t.task_id); setEditing(false); }} />
        ))}
        {openTasks.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No open tasks.</p>}

        <h2 className="pt-2 text-sm font-semibold text-slate-900 dark:text-white">Reported ({reportedTasks.length})</h2>
        {reportedTasks.map((t) => (
          <TaskButton key={t.task_id} t={t} task={task} onSelect={() => { setSelectedId(t.task_id); setEditing(false); }} />
        ))}

        {feedback && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{feedback}</p>}
      </div>

      {task && (
        <div className="space-y-6">
          <div className={cardClass}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Patient details</h3>
            <dl className="mt-3">
              <Field label="Name" value={task.patient_name} />
              <Field label="Age and gender" value={[age, task.gender].filter((x) => x !== '' && x != null).join(', ')} />
              <Field label="Phone" value={task.phone} />
              <Field label="Allergies" value={task.allergies} />
              <Field label="Current bed" value={task.current_bed ? `${task.current_bed} · ${task.current_ward}` : 'No bed'} />
            </dl>
          </div>

          <div className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Task: {task.task_name}</h3>
              <StatusBadge label={STATUS_LABELS[task.status] || task.status} />
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm text-slate-700 dark:text-slate-200">
              {task.instructions || 'No extra instructions.'}
            </p>
            {task.status === 'OPEN' && (
              <button type="button" onClick={startTask} disabled={busy} className={`${primaryButton} mt-4`}>
                {busy ? 'Starting…' : 'Start task'}
              </button>
            )}
          </div>

          {task.status === 'IN_PROGRESS' && (
            <form onSubmit={submit} className={`${cardClass} space-y-4`}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Report back to the doctor</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">The doctor will decide on a bed after reading your report.</p>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">What you did and what you saw</span>
                <textarea
                  className={textareaClass}
                  rows={4}
                  value={report}
                  onChange={(e) => setReport(e.target.value)}
                  placeholder="For example: medication given at 09:00, patient comfortable, SpO2 97%."
                />
              </label>
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? 'Sending…' : 'Send report to doctor'}
              </button>
            </form>
          )}

          {task.status === 'DONE' && (
            <div className={`${cardClass} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Your report</h3>
                {!editing && (
                  <button type="button" onClick={startEditing} className="text-xs font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer">
                    Edit report
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sent {stamp(task.completed_at)}
                {task.report_edited_at && <> • <span className="font-semibold text-amber-700 dark:text-amber-300">Edited {stamp(task.report_edited_at)}</span></>}
              </p>

              {!editing && (
                <p className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line">
                  {task.nurse_report || 'No report yet.'}
                </p>
              )}

              {editing && (
                <form onSubmit={saveEdit} className="space-y-3">
                  <textarea
                    className={textareaClass}
                    rows={4}
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    aria-label="Edit your report"
                  />
                  <div className="flex gap-2">
                    <button type="submit" disabled={busy} className={primaryButton}>
                      {busy ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 dark:border-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {task.status === 'OPEN' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">Start the task to write your report.</p>
          )}
        </div>
      )}
    </div>
  );
}

function TaskButton({ t, task, onSelect }) {
  const selected = task && t.task_id === task.task_id;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left rounded-2xl border p-4 transition-colors cursor-pointer ${
        selected ? 'border-cyan-600 bg-cyan-50 dark:bg-cyan-500/10' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{t.patient_name} · {t.task_name}</p>
        <StatusBadge label={STATUS_LABELS[t.status] || t.status} />
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        From doctor · {stamp(t.created_at)}
        {t.report_edited_at && <span className="ml-2 font-semibold text-amber-700 dark:text-amber-300">Edited</span>}
      </p>
    </button>
  );
}

export default NurseAssignedTasks;