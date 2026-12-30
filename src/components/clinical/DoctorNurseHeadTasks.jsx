import { useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { cardClass, inputClass, primaryButton, textareaClass } from './shared';

export const HEAD_TASK_TYPES = [
  'Monitor vitals',
  'Bed readiness check',
  'Prepare for procedure',
  'Medication round check',
  'Discharge preparation',
  'Other',
];

const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">{label}</span>
    {children}
  </label>
);

const stamp = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '');

/**
 * Single doctor option for the nurse head: pick a patient, give the head nurse a task,
 * and read the head nurse's report on that patient. The bed request sits below in a
 * collapsed section, so the option stays one tab.
 */
export default function DoctorNurseHeadTasks() {
  const { state, currentUser, addHeadTask, requestBedFromHead } = useHMS();
  const patients = (state.users || []).filter((u) => u.role === 'patient');
  const department = currentUser.department || 'Cardiology';

  const [patientId, setPatientId] = useState(patients[0]?.id ?? '');
  const [taskType, setTaskType] = useState(HEAD_TASK_TYPES[0]);
  const [instructions, setInstructions] = useState('');
  const [taskError, setTaskError] = useState('');
  const [taskDone, setTaskDone] = useState('');

  const [bedPatientId, setBedPatientId] = useState(patients[0]?.id ?? '');
  const [bedReason, setBedReason] = useState('');
  const [bedError, setBedError] = useState('');
  const [bedDone, setBedDone] = useState('');

  const patient = patients.find((p) => String(p.id) === String(patientId));
  const sameDoctor = (r) => r.doctorName === currentUser.name;

  const tasksForPatient = (state.headTasks || []).filter(
    (t) => String(t.patientId) === String(patientId) && sameDoctor(t)
  );
  const reportsForPatient = (state.headReports || []).filter(
    (r) => String(r.patientId) === String(patientId) && sameDoctor(r)
  );
  const myBedRequests = (state.headBedRequests || []).filter(
    (r) => r.doctorName === currentUser.name
  );
  const myReports = (state.headReports || []).filter(sameDoctor);

  const giveTask = (e) => {
    e.preventDefault();
    setTaskError('');
    setTaskDone('');
    if (!patient) return setTaskError('Choose a patient.');
    addHeadTask({
      patient,
      department,
      doctorId: currentUser.id,
      doctorName: currentUser.name,
      task: taskType,
      instructions: instructions.trim(),
    });
    setTaskDone(`Task "${taskType}" sent to the ${department} nurse head for ${patient.name}.`);
    setInstructions('');
  };

  const requestBed = (e) => {
    e.preventDefault();
    setBedError('');
    setBedDone('');
    const bedPatient = patients.find((p) => String(p.id) === String(bedPatientId));
    if (!bedPatient) return setBedError('Choose a patient.');
    if (!bedReason.trim()) return setBedError('Write why the patient needs a bed.');
    requestBedFromHead({ patient: bedPatient, department, doctorName: currentUser.name, reason: bedReason.trim() });
    setBedReason('');
    setBedDone(`Bed request sent to the ${department} nurse head.`);
  };

  return (
    <section className="space-y-6" aria-label="Nurse head tasks and reports">
      <div className={`${cardClass} flex flex-wrap items-end justify-between gap-4`}>
        <div className="min-w-[220px] flex-1">
          <Field label="Patient">
            <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {department} nurse head · tasks and reports for the selected patient
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        <form onSubmit={giveTask} className={`${cardClass} space-y-4`}>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Give a task to the nurse head</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">The head nurse sees this under Tasks &amp; Reports and sends a report back.</p>
          </div>
          {taskDone && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{taskDone}</p>}
          <Field label="Task">
            <select className={inputClass} value={taskType} onChange={(e) => setTaskType(e.target.value)}>
              {HEAD_TASK_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Instructions">
            <textarea className={textareaClass} rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="What the head nurse should check or arrange." />
          </Field>
          {taskError && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{taskError}</p>}
          <button type="submit" className={primaryButton}>Send task</button>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tasks for {patient?.name || 'this patient'}</h3>
            {tasksForPatient.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No tasks given yet.</p>}
            {tasksForPatient.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{t.task}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${t.status === 'Reported' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'}`}>
                    {t.status === 'Reported' ? 'Reported' : 'Waiting for head nurse'}
                  </span>
                </div>
                {t.instructions && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.instructions}</p>}
                <p className="text-xs text-slate-400 mt-1">Given {t.createdAt}</p>
              </div>
            ))}
          </div>
        </form>

        <div className={`${cardClass} space-y-3`}>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Head nurse report</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Reports from the nurse head on {patient?.name || 'this patient'}.</p>
          </div>
          {reportsForPatient.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No report from the nurse head yet.</p>}
          {reportsForPatient.map((r) => (
            <div key={r.id} className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/5 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">{r.task || 'Report'}</p>
                <span className="text-xs text-slate-500 dark:text-slate-400">{r.sentAt}</span>
              </div>
              <p className="text-sm whitespace-pre-line">{r.summary}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">From {r.headName}</p>
            </div>
          ))}
        </div>
      </div>

      <details className={`${cardClass} !p-0 overflow-hidden`}>
        <summary className="px-5 py-4 cursor-pointer text-sm font-semibold text-slate-900 dark:text-white">
          Request a bed from the nurse head
        </summary>
        <div className="grid gap-6 lg:grid-cols-2 items-start p-5 border-t border-slate-200 dark:border-slate-700">
          <form onSubmit={requestBed} className="space-y-4">
            {bedDone && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{bedDone}</p>}
            <Field label="Patient">
              <select className={inputClass} value={bedPatientId} onChange={(e) => setBedPatientId(e.target.value)}>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Reason for admission">
              <textarea className={textareaClass} rows={3} value={bedReason} onChange={(e) => setBedReason(e.target.value)} />
            </Field>
            {bedError && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{bedError}</p>}
            <button type="submit" className={primaryButton}>Request bed</button>
          </form>
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">My bed requests</h3>
            {myBedRequests.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No bed requests yet.</p>}
            {myBedRequests.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <p className="text-sm font-semibold">{r.patientName}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {r.status === 'Allocated' ? `${r.bed} · Nurse ${r.nurseName}` : 'Waiting for the nurse head'}
                </p>
              </div>
            ))}
            {myReports.length > 0 && <p className="text-xs text-slate-400 pt-2">Latest report received {stamp(myReports[0].sentAt)}.</p>}
          </div>
        </div>
      </details>
    </section>
  );
}
