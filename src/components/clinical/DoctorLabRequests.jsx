import { useMemo, useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { LAB_TESTS } from '../../data/labCatalog';
import { subDepartmentsFor } from '../../data/hospitalStructure';
import Modal from '../ui/Modal';
import LabReportSheet from './LabReportSheet';
import { cardClass, inputClass, primaryButton, textareaClass } from './shared';

const STATUS_CLASS = {
  Requested: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  Reported: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
};

/** Doctor asks the lab for tests, with the clinical details, and opens reports when they come back. */
export default function DoctorLabRequests() {
  const { state, currentUser, requestLabTests, markNotificationsRead } = useHMS();
  const patients = useMemo(() => state.users.filter((u) => u.role === 'patient'), [state.users]);
  const department = currentUser.department || 'General Medicine';
  const subDepartments = subDepartmentsFor(department);

  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [subDepartment, setSubDepartment] = useState(subDepartments[0]);
  const [picked, setPicked] = useState([]);
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState('Routine');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [viewing, setViewing] = useState(null);

  const patient = patients.find((p) => String(p.id) === String(patientId));
  const mine = (state.labRequests || []).filter((r) => String(r.doctorId) === String(currentUser.id));
  const toggle = (name) => setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));

  const submit = (e) => {
    e.preventDefault();
    setError('');
    if (!patient) return setError('Choose a patient.');
    if (picked.length === 0) return setError('Choose at least one test.');
    if (!details.trim()) return setError('Write the clinical details the lab needs, such as the reason for the tests.');

    requestLabTests({
      id: `LAB-${Date.now().toString().slice(-7)}`,
      patientId: patient.id,
      patientName: patient.name,
      patientAge: patient.age || '—',
      patientGender: patient.gender || '—',
      doctorId: currentUser.id,
      doctorName: currentUser.name,
      department,
      subDepartment,
      tests: LAB_TESTS.filter((t) => picked.includes(t.name)),
      details: details.trim(),
      priority,
      status: 'Requested',
      requestedAt: new Date().toISOString(),
      results: [],
      reportedAt: null,
      reportedBy: null,
    });
    setPicked([]);
    setDetails('');
    setSent(`Request sent to the lab for ${patient.name}.`);
  };

  const openReport = (report) => {
    markNotificationsRead((n) => n.requestId === report.id && String(n.userId) === String(currentUser.id));
    setViewing(report);
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start" aria-label="Lab requests">
      <form onSubmit={submit} className={`${cardClass} space-y-4`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Request lab tests</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">The lab master is notified as soon as you send the request.</p>
        </div>

        {sent && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{sent}</p>}

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Patient</span>
            <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Sub-department</span>
            <select className={inputClass} value={subDepartment} onChange={(e) => setSubDepartment(e.target.value)}>
              {subDepartments.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <div>
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Tests</span>
          <div className="grid grid-cols-2 gap-2">
            {LAB_TESTS.map((t) => (
              <label key={t.name} className="flex items-center gap-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2">
                <input type="checkbox" checked={picked.includes(t.name)} onChange={() => toggle(t.name)} />
                <span>{t.name}</span>
              </label>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Clinical details for the lab</span>
          <textarea className={textareaClass} rows={3} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Reason for the tests, symptoms, medicines the patient is on, and anything the lab should know." />
        </label>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Priority</span>
          <select className={inputClass} value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option>Routine</option>
            <option>Urgent</option>
          </select>
        </label>

        {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
        <button type="submit" className={primaryButton}>Send request to lab</button>
      </form>

      <div className={`${cardClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">My lab requests</h2>
        {mine.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No lab requests yet.</p>}
        {mine.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{r.patientName}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${STATUS_CLASS[r.status] || ''}`}>{r.status}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{r.subDepartment} · {r.priority} · {r.tests.map((t) => t.name).join(', ')}</p>
            {r.status === 'Reported' && (
              <button type="button" onClick={() => openReport(r)} className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer">
                View report
              </button>
            )}
          </div>
        ))}
      </div>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title="Lab report" maxWidth="max-w-3xl">
        {viewing && <LabReportSheet report={viewing} />}
      </Modal>
    </section>
  );
}
