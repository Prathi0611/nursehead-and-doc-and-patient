import { useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { departmentFor } from '../../data/hospitalStructure';
import { cardClass, inputClass, primaryButton, ghostButton, textareaClass } from './shared';

/**
 * Doctor tasks for this department. The head assigns each task to one nurse, the nurse's
 * report comes back to the head, and the head sends it to the doctor.
 */
export default function NurseHeadTasksPanel({ department, headName }) {
  const { state, completeHeadTask, assignHeadTask } = useHMS();
  const nurses = departmentFor(department).nurses;
  const tasks = (state.headTasks || []).filter((t) => t.department === department);
  const open = tasks.filter((t) => t.status === 'Open');
  const done = tasks.filter((t) => t.status === 'Reported');

  const [reports, setReports] = useState({});
  const [picks, setPicks] = useState({});
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState('');

  const assign = (task) => {
    const nurseName = picks[task.id] || nurses[0];
    assignHeadTask(task.id, { nurseName, headName });
    setErrors((e) => ({ ...e, [task.id]: '' }));
  };

  const send = (task) => {
    const text = (reports[task.id] || '').trim();
    if (!text) return setErrors((e) => ({ ...e, [task.id]: 'Write the report before sending.' }));
    completeHeadTask(task.id, { report: text, headName });
    setReports((r) => ({ ...r, [task.id]: '' }));
    setErrors((e) => ({ ...e, [task.id]: '' }));
    setSent(`Report sent to Dr. ${task.doctorName} for ${task.patientName}.`);
  };

  return (
    <section className="space-y-4" aria-label="Doctor tasks">
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Doctor tasks for {department}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Assign each task to a nurse. When the nurse reports back, write it up here and send it to the doctor.
        </p>
      </div>
      {sent && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{sent}</p>}

      {open.length === 0 && <p className={`${cardClass} text-sm text-slate-500 dark:text-slate-400`}>No doctor tasks waiting.</p>}
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {open.map((task) => (
          <div key={task.id} className={`${cardClass} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{task.task}</p>
              <span className="text-xs text-slate-500 dark:text-slate-400">{task.createdAt}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold">Patient:</span> {task.patientName} · <span className="font-semibold">From:</span> Dr. {task.doctorName}
            </p>
            {task.instructions && <p className="text-xs text-slate-500 dark:text-slate-400 whitespace-pre-line">{task.instructions}</p>}

            {!task.assignedNurse ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-[10rem]">
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Assign to nurse</span>
                  <select className={inputClass} value={picks[task.id] || nurses[0]} onChange={(e) => setPicks((p) => ({ ...p, [task.id]: e.target.value }))}>
                    {nurses.map((n) => <option key={n}>{n}</option>)}
                  </select>
                </label>
                <button type="button" onClick={() => assign(task)} className={primaryButton}>Assign task</button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cyan-50 dark:bg-cyan-500/10 px-3 py-2">
                <p className="text-xs text-cyan-800 dark:text-cyan-300">
                  Assigned to <span className="font-semibold">{task.assignedNurse}</span> · {task.assignedAt}
                </p>
                <div className="flex items-center gap-2">
                  <select aria-label="Reassign nurse" className={`${inputClass} !py-1 !text-xs`} value={picks[task.id] || task.assignedNurse} onChange={(e) => setPicks((p) => ({ ...p, [task.id]: e.target.value }))}>
                    {nurses.map((n) => <option key={n}>{n}</option>)}
                  </select>
                  <button type="button" onClick={() => assign(task)} className={ghostButton}>Reassign</button>
                </div>
              </div>
            )}

            <textarea
              className={textareaClass}
              rows={3}
              aria-label={`Report for ${task.patientName}`}
              value={reports[task.id] || ''}
              onChange={(e) => setReports((r) => ({ ...r, [task.id]: e.target.value }))}
              placeholder={task.assignedNurse ? `Nurse ${task.assignedNurse}'s report: what was done, observations, and anything the doctor should know.` : 'Assign a nurse first, then write the report that comes back.'}
            />
            {errors[task.id] && <p role="alert" className="text-xs text-rose-600">{errors[task.id]}</p>}
            <button type="button" onClick={() => send(task)} className={primaryButton}>Send report to Dr. {task.doctorName}</button>
          </div>
        ))}
      </div>

      {done.length > 0 && (
        <details className={`${cardClass} !p-0 overflow-hidden`}>
          <summary className="px-5 py-3 cursor-pointer text-sm font-semibold text-slate-900 dark:text-white">Reports already sent ({done.length})</summary>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
            {done.map((t) => (
              <div key={t.id} className="px-5 py-3 space-y-1">
                <p className="text-sm font-semibold">{t.task} · {t.patientName}</p>
                {t.assignedNurse && <p className="text-xs text-slate-500 dark:text-slate-400">Done by nurse {t.assignedNurse}</p>}
                <p className="text-sm whitespace-pre-line">{t.report}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Sent {t.reportedAt} to Dr. {t.doctorName}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
