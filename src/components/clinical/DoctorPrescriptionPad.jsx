import { useMemo, useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import PrescriptionTemplate from './PrescriptionTemplate';
import { DoseSchedulePicker, EMPTY_SLOTS, scheduleToText } from './DoseSchedulePicker';
import { CONSULT_DIAGNOSIS_FIELDS, CONSULT_HISTORY_FIELDS, EMPTY_CONSULT } from '../../data/consultation';
import { cardClass, inputClass, ghostButton, primaryButton, textareaClass } from './shared';

// Form types a doctor can pick for a medicine, with an example dose for each.
export const MEDICINE_FORMS = {
  Tablet: { example: '500 mg, 1 tablet' },
  Capsule: { example: '250 mg, 1 capsule' },
  Syrup: { example: '5 ml' },
  'Syringe (injection)': { example: '1 ml, 2 ml' },
  Drops: { example: '2 drops' },
  Ointment: { example: 'thin layer' },
};

const blankRow = () => ({ medicine: '', form: 'Tablet', dosage: '', duration: '', slots: { ...EMPTY_SLOTS } });

/** Doctor writes a prescription in the clinic template: consult details, medicines, then prints it. */
export default function DoctorPrescriptionPad() {
  const { state, currentUser, savePrescription } = useHMS();
  const patients = useMemo(() => state.users.filter((u) => u.role === 'patient'), [state.users]);
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [consult, setConsult] = useState({ ...EMPTY_CONSULT });
  const [followUp, setFollowUp] = useState('');
  const [items, setItems] = useState([blankRow()]);
  const [savedMsg, setSavedMsg] = useState('');
  const [rxNo] = useState(() => `RX-${Date.now().toString().slice(-6)}`);
  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  const patient = patients.find((p) => p.id === patientId);
  // Vitals are saved newest first, so the first match is the latest reading.
  const vitals = (state.vitals || []).find((v) => String(v.patientId) === String(patientId)) || null;

  const update = (index, field, value) =>
    setItems((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));

  const setConsultField = (key, value) => setConsult((prev) => ({ ...prev, [key]: value }));

  // Every medicine needs a name and a time to take it before the slip can be printed.
  const unfinished = items.filter((r) => r.medicine.trim() && !scheduleToText(r.slots)).length;

  const saveForPharmacy = () => {
    const lines = items.filter((r) => r.medicine.trim());
    if (!patient) return setSavedMsg('Choose a patient.');
    if (lines.length === 0) return setSavedMsg('Add at least one medicine.');
    savePrescription({
      id: `RXS-${Date.now().toString().slice(-7)}`,
      patientId: patient.id,
      patientName: patient.name,
      doctorName: currentUser.name,
      prescriptionNo: rxNo,
      date: new Date().toISOString(),
      status: 'Open',
      consult: { ...consult },
      followUp,
      // Saved with the prescription so the patient's copy prints exactly like this one.
      doctor: { name: currentUser.name, department: currentUser.department || '' },
      patientSnapshot: {
        id: patient.id,
        name: patient.name,
        age: patient.age ?? '',
        gender: patient.gender ?? '',
        phone: patient.phone ?? '',
        address: patient.address ?? '',
      },
      vitalsSnapshot: vitals ? { weight: vitals.weight ?? '', bp: vitals.bp ?? '' } : null,
      items: lines.map((r) => ({
        medicine: r.medicine.trim(),
        form: r.form,
        dosage: r.dosage.trim(),
        duration: r.duration.trim(),
        when: scheduleToText(r.slots),
        slots: r.slots,
      })),
    });
    setSavedMsg(`Saved for ${patient.name}. The pharmacy can now dispense it.`);
  };

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start" aria-label="Prescription pad">
      <div className={`${cardClass} space-y-4`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Write prescription</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Record the consultation, then add each medicine, its form, the dose, and when to take it.</p>
        </div>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Patient</span>
          <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>

        <fieldset className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-600 dark:text-slate-300">Consult and prescribe</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CONSULT_HISTORY_FIELDS.map((f) => (
              <label key={f.key} className="block">
                <span className="block text-xs text-slate-500 mb-1">{f.label}</span>
                <textarea className={textareaClass} rows={2} value={consult[f.key]} onChange={(e) => setConsultField(f.key, e.target.value)} placeholder={f.placeholder} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
          <legend className="px-1 text-xs font-bold text-slate-600 dark:text-slate-300">Diagnosis</legend>
          {CONSULT_DIAGNOSIS_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="block text-xs text-slate-500 mb-1">{f.label}</span>
              {f.key === 'diagnosis' ? (
                <input className={inputClass} value={consult[f.key]} onChange={(e) => setConsultField(f.key, e.target.value)} placeholder={f.placeholder} />
              ) : (
                <textarea className={textareaClass} rows={2} value={consult[f.key]} onChange={(e) => setConsultField(f.key, e.target.value)} placeholder={f.placeholder} />
              )}
            </label>
          ))}
        </fieldset>

        <label className="block">
          <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">Follow-up date</span>
          <input type="date" className={inputClass} value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
        </label>

        {items.map((row, i) => (
          <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 items-end">
              <label className="block">
                <span className="block text-xs text-slate-500 mb-1">Medicine</span>
                <input className={inputClass} value={row.medicine} onChange={(e) => update(i, 'medicine', e.target.value)} placeholder="e.g. Paracetamol" />
              </label>
              <label className="block">
                <span className="block text-xs text-slate-500 mb-1">Form</span>
                <select className={inputClass} value={row.form} onChange={(e) => update(i, 'form', e.target.value)}>
                  {Object.keys(MEDICINE_FORMS).map((f) => <option key={f}>{f}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs text-slate-500 mb-1">Dose</span>
                <input className={inputClass} value={row.dosage} onChange={(e) => update(i, 'dosage', e.target.value)} placeholder={MEDICINE_FORMS[row.form].example} />
              </label>
              <label className="block">
                <span className="block text-xs text-slate-500 mb-1">Duration</span>
                <input className={inputClass} value={row.duration} onChange={(e) => update(i, 'duration', e.target.value)} placeholder="e.g. 8 days" />
              </label>
            </div>
            <button type="button" onClick={() => setItems((rows) => rows.filter((_, j) => j !== i))} disabled={items.length === 1} className={`${ghostButton}`}>
              Remove medicine
            </button>
            <DoseSchedulePicker value={row.slots} onChange={(slots) => update(i, 'slots', slots)} />
          </div>
        ))}

        <div className="flex flex-wrap gap-2 pt-2">
          <button type="button" onClick={() => setItems((rows) => [...rows, blankRow()])} className={ghostButton}>Add medicine</button>
          <button type="button" onClick={saveForPharmacy} className={ghostButton}>Save to pharmacy</button>
          <button type="button" onClick={() => window.print()} disabled={unfinished > 0} className={`${primaryButton} disabled:opacity-50 disabled:cursor-not-allowed`}>
            Print prescription
          </button>
        </div>
        {savedMsg && <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">{savedMsg}</p>}
        {unfinished > 0 && (
          <p role="alert" className="text-xs text-amber-700 dark:text-amber-300">
            Choose when to take {unfinished === 1 ? 'one medicine' : `${unfinished} medicines`} before printing.
          </p>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400">Prescribing as {currentUser.name}.</p>
      </div>

      <PrescriptionTemplate
        doctor={currentUser}
        patient={patient}
        vitals={vitals}
        items={items}
        rxNo={rxNo}
        date={today}
        consult={consult}
        followUp={followUp}
      />
    </section>
  );
}
