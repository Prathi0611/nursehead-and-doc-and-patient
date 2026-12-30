import { useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { DEPARTMENT_NAMES, departmentFor } from '../../data/hospitalStructure';
import { cardClass, inputClass, primaryButton, textareaClass } from './shared';

const patientsOf = (state) => (state.users || []).filter((u) => u.role === 'patient');

function lastVitals(state, patientId) {
  return (state.vitals || [])
    .filter((v) => String(v.patientId) === String(patientId))
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))[0] || null;
}

const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">{label}</span>
    {children}
  </label>
);

/** Department the nurse head works in. */
export function DepartmentPicker({ value, onChange }) {
  return (
    <div className={`${cardClass} flex flex-wrap items-center gap-3`}>
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Department</span>
      <select className={`${inputClass} max-w-xs`} value={value} onChange={(e) => onChange(e.target.value)}>
        {DEPARTMENT_NAMES.map((d) => <option key={d}>{d}</option>)}
      </select>
    </div>
  );
}

function BedRequestRow({ request, nurses, headName }) {
  const { state, allocateBed, allocateHeadBed } = useHMS();
  const freeBeds = (state.beds || []).filter((b) => b.status === 'Available');
  const [bedId, setBedId] = useState(freeBeds[0]?.id ?? '');
  const [nurse, setNurse] = useState(nurses[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const allocate = async () => {
    setError('');
    const bed = freeBeds.find((b) => String(b.id) === String(bedId));
    if (!bed) return setError('Choose an available bed.');
    setBusy(true);
    try {
      await allocateBed({ bedId: bed.id, patientId: request.patientId });
      allocateHeadBed(request.id, { bed: bed.room || bed.id, nurseName: nurse, headName });
    } catch (err) {
      setError(err.message || 'The bed could not be allocated.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">{request.patientName}</p>
        <span className="text-xs px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">Waiting</span>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">Dr. {request.doctorName} · {request.reason}</p>
      <div className="grid grid-cols-2 gap-2 items-end">
        <Field label="Bed">
          <select className={inputClass} value={bedId} onChange={(e) => setBedId(e.target.value)}>
            {freeBeds.length === 0 && <option value="">No free beds</option>}
            {freeBeds.map((b) => <option key={b.id} value={b.id}>{b.room || b.id}</option>)}
          </select>
        </Field>
        <Field label="Assign nurse">
          <select className={inputClass} value={nurse} onChange={(e) => setNurse(e.target.value)}>
            {nurses.map((n) => <option key={n}>{n}</option>)}
          </select>
        </Field>
      </div>
      {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
      <button type="button" onClick={allocate} disabled={busy} className={`${primaryButton} disabled:opacity-60`}>
        {busy ? 'Allocating…' : 'Allocate bed and nurse'}
      </button>
    </div>
  );
}

/** Bed requests the doctor sent to this department's nurse head. The head allocates the bed and assigns a nurse. */
export function HeadBedRequestsPanel({ department, headName }) {
  const { state } = useHMS();
  const dept = departmentFor(department);
  const requests = (state.headBedRequests || []).filter((r) => r.department === department);
  const waiting = requests.filter((r) => r.status === 'Requested');
  const done = requests.filter((r) => r.status !== 'Requested');

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Bed requests from doctors</h2>
        {waiting.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No bed requests waiting.</p>}
        {waiting.map((r) => (
          <BedRequestRow key={r.id} request={r} nurses={dept.nurses} headName={headName} />
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Allocated</h2>
        {done.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">Nothing allocated yet.</p>}
        {done.map((r) => (
          <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
            <p className="text-sm font-semibold">{r.patientName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{r.bed} · Nurse {r.nurseName} · Dr. {r.doctorName} · {r.allocatedAt}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function AssignNurseRow({ patient, current, nurses, onAssign }) {
  const [nurse, setNurse] = useState(current?.nurseName || nurses[0]);
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm font-semibold">{patient.name}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">Current nurse: {current?.nurseName || 'not assigned'}</p>
      </div>
      <div className="flex items-end gap-2">
        <Field label="Nurse">
          <select className={inputClass} value={nurse} onChange={(e) => setNurse(e.target.value)}>
            {nurses.map((n) => <option key={n}>{n}</option>)}
          </select>
        </Field>
        <button type="button" onClick={() => onAssign(nurse)} className={primaryButton}>Assign nurse</button>
      </div>
    </div>
  );
}

/** Nurse head assigns one of the department's two nurses to each patient. */
export function NurseAssignmentPanel({ department, headName }) {
  const { state, assignNurseToPatient } = useHMS();
  const dept = departmentFor(department);
  const patients = patientsOf(state);
  const currentFor = (pid) =>
    (state.nurseAssignments || []).find((a) => String(a.patientId) === String(pid) && a.department === department) || null;

  if (patients.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400">No patients on record.</p>;
  return (
    <div className={`${cardClass} space-y-3`}>
      <div>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Assign a nurse</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Choose one of {dept.name}'s two nurses for each patient.</p>
      </div>
      {patients.map((p) => (
        <AssignNurseRow
          key={`${p.id}-${currentFor(p.id)?.id || 'none'}`}
          patient={p}
          current={currentFor(p.id)}
          nurses={dept.nurses}
          onAssign={(nurseName) => assignNurseToPatient({ patient: p, department, nurseName, headName })}
        />
      ))}
    </div>
  );
}

/** Patient summary for the nurse head: details, bed, nurse, vitals, nurse reports and head nurse reports. */
export function PatientSummaryPanel({ department }) {
  const { state } = useHMS();
  const patients = patientsOf(state);
  const [picked, setPicked] = useState('');
  const patient = patients.find((p) => String(p.id) === String(picked)) || patients[0];
  if (!patient) return <p className="text-sm text-slate-500 dark:text-slate-400">No patients on record.</p>;

  const pid = patient.id;
  const bedRequest = (state.headBedRequests || []).find((r) => String(r.patientId) === String(pid) && r.department === department);
  const nurse = (state.nurseAssignments || []).find((a) => String(a.patientId) === String(pid) && a.department === department);
  const vitals = lastVitals(state, pid);
  const nurseReports = (state.nurseReports || []).filter((r) => String(r.patientId) === String(pid) && r.department === department);
  const headReports = (state.headReports || []).filter((r) => String(r.patientId) === String(pid));

  const Section = ({ title, children }) => (
    <div className={`${cardClass} space-y-2`}>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {children}
    </div>
  );
  const Line = ({ k, v }) => (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-slate-500">{k}</span>
      <span className="font-medium text-right">{v || '—'}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      <Field label="Patient">
        <select className={`${inputClass} max-w-md`} value={pid} onChange={(e) => setPicked(e.target.value)}>
          {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Section title="Patient">
          <Line k="Name" v={patient.name} />
          <Line k="Age / sex" v={`${patient.age ?? '—'} / ${patient.gender ?? '—'}`} />
          <Line k="Phone" v={patient.phone} />
          <Line k="Address" v={patient.address} />
        </Section>
        <Section title="Bed and nurse">
          <Line k="Doctor" v={bedRequest?.doctorName} />
          <Line k="Bed" v={bedRequest?.bed} />
          <Line k="Bed status" v={bedRequest?.status === 'Allocated' ? 'Allocated' : bedRequest ? 'Waiting for allocation' : 'No bed requested'} />
          <Line k="Assigned nurse" v={nurse?.nurseName} />
        </Section>
        <Section title="Latest vitals">
          {vitals ? (
            <>
              <Line k="Blood pressure" v={vitals.bp} />
              <Line k="Pulse" v={vitals.heartRate} />
              <Line k="SpO2" v={vitals.spo2 != null ? `${vitals.spo2}%` : null} />
              <Line k="Temperature" v={vitals.temperature} />
              <Line k="Recorded" v={vitals.timestamp} />
            </>
          ) : <p className="text-sm text-slate-500 dark:text-slate-400">No vitals recorded yet.</p>}
        </Section>
        <Section title="Nurse reports">
          {nurseReports.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No nurse reports yet.</p>}
          {nurseReports.map((r) => (
            <p key={r.id} className="text-sm"><span className="font-semibold">{r.nurseName}</span> ({r.status}): {r.note}</p>
          ))}
        </Section>
        <Section title="Head nurse reports to the doctor">
          {headReports.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">None sent yet.</p>}
          {headReports.map((r) => (
            <p key={r.id} className="text-sm">To Dr. {r.doctorName} · {r.sentAt}: {r.summary}</p>
          ))}
        </Section>
      </div>
    </div>
  );
}

/** Nurse reports: the head records a nurse's report and sends the head's report to the doctor. */
export function NurseReportsPanel({ department, headName }) {
  const { state, addNurseReport, forwardHeadReport } = useHMS();
  const dept = departmentFor(department);
  const patients = patientsOf(state);
  const [patientId, setPatientId] = useState(patients[0]?.id ?? '');
  const [nurse, setNurse] = useState(dept.nurses[0]);
  const [note, setNote] = useState('');
  const [forwardId, setForwardId] = useState('');
  const [picked, setPicked] = useState({});
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const reports = (state.nurseReports || []).filter((r) => r.department === department);
  const submitted = reports.filter((r) => r.status === 'Submitted');
  const forwardPids = [...new Set(submitted.map((r) => String(r.patientId)))];
  const activeForward = forwardPids.includes(String(forwardId)) ? String(forwardId) : forwardPids[0] || '';
  const forwardReports = submitted.filter((r) => String(r.patientId) === activeForward);
  const doctorFor = (pid) =>
    (state.headBedRequests || []).find((r) => String(r.patientId) === String(pid))?.doctorName || '';

  const save = (e) => {
    e.preventDefault();
    setError('');
    setDone('');
    const patient = patients.find((p) => String(p.id) === String(patientId));
    if (!patient) return setError('Choose a patient.');
    if (!note.trim()) return setError('Write the nurse report.');
    addNurseReport({ patient, department, nurseName: nurse, note: note.trim(), headName });
    setNote('');
    setDone(`Report from ${nurse} saved.`);
  };

  const send = () => {
    setError('');
    setDone('');
    const chosen = forwardReports.filter((r) => picked[r.id] !== false);
    if (chosen.length === 0) return setError('Choose at least one nurse report to send.');
    const doctorName = doctorFor(activeForward);
    if (!doctorName) return setError('No doctor is linked to this patient yet. The doctor must request a bed first.');
    const patient = patients.find((p) => String(p.id) === activeForward);
    const text = summary.trim() || chosen.map((r) => `${r.nurseName}: ${r.note}`).join('\n');
    forwardHeadReport({ patient, department, doctorName, summary: text, sourceIds: chosen.map((r) => r.id), headName });
    setDone(`Report sent to Dr. ${doctorName}.`);
    setSummary('');
    setPicked({});
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2 items-start">
      <form onSubmit={save} className={`${cardClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Nurse report</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Record a report from one of the two nurses on a patient.</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Patient">
            <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <Field label="Nurse">
            <select className={inputClass} value={nurse} onChange={(e) => setNurse(e.target.value)}>
              {dept.nurses.map((n) => <option key={n}>{n}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Report">
          <textarea className={textareaClass} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Care given, observations, anything the head nurse should know." />
        </Field>
        {error && !done && <p role="alert" className="text-xs text-rose-600">{error}</p>}
        <button type="submit" className={primaryButton}>Save nurse report</button>
      </form>

      <div className={`${cardClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Send report to the doctor</h2>
        {forwardPids.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No nurse reports waiting to be sent.</p>}
        {forwardPids.length > 0 && (
          <>
            <Field label="Patient">
              <select className={inputClass} value={activeForward} onChange={(e) => setForwardId(e.target.value)}>
                {forwardPids.map((pid) => (
                  <option key={pid} value={pid}>{patients.find((p) => String(p.id) === pid)?.name || pid}</option>
                ))}
              </select>
            </Field>
            {forwardReports.map((r) => (
              <label key={r.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={picked[r.id] !== false} onChange={() => setPicked((p) => ({ ...p, [r.id]: p[r.id] === false }))} />
                <span><span className="font-semibold">{r.nurseName}:</span> {r.note}</span>
              </label>
            ))}
            <Field label="Head nurse summary (optional, otherwise the selected reports are sent)">
              <textarea className={textareaClass} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />
            </Field>
            {error && done === '' && <p role="alert" className="text-xs text-rose-600">{error}</p>}
            <button type="button" onClick={send} className={primaryButton}>Send to doctor</button>
          </>
        )}
        {done && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{done}</p>}
      </div>
    </div>
  );
}

export { DEPARTMENT_NAMES };
