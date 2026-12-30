import { useMemo, useState } from 'react';
import { useHMS } from '../../context/HMSContext';
import { DEPARTMENT_NAMES } from '../../data/hospitalStructure';
import { servicesFor, LAB_GROUP } from '../../data/doctorServices';
import { cardClass, inputClass, ghostButton, primaryButton } from './shared';

const OTHER = '__other__';
const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const Field = ({ label, children }) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">{label}</span>
    {children}
  </label>
);

/**
 * The doctor records the services they gave a patient. Each department has its own list in a
 * pull-down, and "Other" lets the doctor type a service and amount. Lab charges are added
 * automatically when the doctor requests a lab test for the patient.
 */
export default function DoctorServiceCharges() {
  const { state, currentUser, addVisitCharge, removeVisitCharge } = useHMS();
  const department = DEPARTMENT_NAMES.includes(currentUser.department) ? currentUser.department : DEPARTMENT_NAMES[0];
  const services = useMemo(() => servicesFor(department), [department]);
  const patients = useMemo(() => state.users.filter((u) => u.role === 'patient'), [state.users]);

  const [patientId, setPatientId] = useState('');
  const [choice, setChoice] = useState(services[0].name);
  const [qty, setQty] = useState('1');
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const isOther = choice === OTHER;
  const picked = services.find((s) => s.name === choice);
  const unitPrice = isOther ? Number(customPrice) : picked?.price;

  // Only this doctor's charges for the chosen patient are listed here.
  const myCharges = (state.visitCharges || []).filter(
    (c) => String(c.doctorId) === String(currentUser.id) && (!patientId || String(c.patientId) === String(patientId))
  );
  const labCharges = myCharges.filter((c) => c.group === LAB_GROUP);
  const serviceCharges = myCharges.filter((c) => c.group !== LAB_GROUP);
  const total = myCharges.reduce((sum, c) => sum + (c.priceMissing ? 0 : Number(c.unitPrice) * Number(c.qty || 1)), 0);

  const add = (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const patient = patients.find((p) => String(p.id) === String(patientId));
    if (!patient) return setError('Choose the patient.');
    if (isOther && !customName.trim()) return setError('Type the name of the service.');
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || (isOther && customPrice === '')) {
      return setError('Enter a valid amount.');
    }
    const quantity = Math.max(1, Math.floor(Number(qty) || 1));
    addVisitCharge({
      id: `VC-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.name,
      doctorId: currentUser.id,
      doctorName: currentUser.name,
      department,
      description: isOther ? customName.trim() : picked.name,
      group: 'Consultation & doctor services',
      qty: quantity,
      unitPrice,
      custom: isOther,
      auto: false,
      date: new Date().toISOString(),
    });
    setMessage(`Added ${isOther ? customName.trim() : picked.name} for ${patient.name}.`);
    setQty('1');
    setCustomName('');
    setCustomPrice('');
  };

  const chosenPatient = patients.find((p) => String(p.id) === String(patientId));

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-start" aria-label="Service charges">
      <form onSubmit={add} className={`${cardClass} space-y-4`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Services I gave</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {department} department services. Pick only what you gave this patient.
          </p>
        </div>

        <Field label="Patient">
          <select className={inputClass} value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Choose a patient</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </Field>

        <Field label="Service">
          <select className={inputClass} value={choice} onChange={(e) => setChoice(e.target.value)}>
            {services.map((s) => (
              <option key={s.name} value={s.name}>{s.name} · {rupees(s.price)}</option>
            ))}
            <option value={OTHER}>Other (enter amount)</option>
          </select>
        </Field>

        {isOther && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Service name">
              <input className={inputClass} value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Wound cleaning" />
            </Field>
            <Field label="Amount (₹)">
              <input className={inputClass} type="number" min="0" step="1" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} />
            </Field>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity">
            <input className={inputClass} type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Amount per unit">
            <input className={`${inputClass} tabular-nums`} readOnly value={isOther ? (customPrice ? rupees(customPrice) : '—') : rupees(picked?.price)} />
          </Field>
        </div>

        {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
        {message && <p role="status" className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">{message}</p>}
        <button type="submit" className={primaryButton}>Add to patient charges</button>
      </form>

      <div className="space-y-6">
        <div className={`${cardClass} !p-0 overflow-hidden`}>
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Services given{chosenPatient ? ` to ${chosenPatient.name}` : ''} ({serviceCharges.length})
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {serviceCharges.map((c) => (
              <li key={c.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {c.description}{c.custom ? ' (other)' : ''}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{c.patientName} · qty {c.qty}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold tabular-nums">{rupees(Number(c.unitPrice) * Number(c.qty))}</span>
                  <button type="button" onClick={() => removeVisitCharge(c.id)} className={ghostButton}>Remove</button>
                </div>
              </li>
            ))}
            {serviceCharges.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No services recorded yet.</li>}
          </ul>
        </div>

        <div className={`${cardClass} !p-0 overflow-hidden`}>
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Lab charges added automatically ({labCharges.length})</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Added when a lab test is requested, at the hospital's test price.</p>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {labCharges.map((c) => (
              <li key={c.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">{c.description}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{c.patientName}</p>
                </div>
                {c.priceMissing ? (
                  <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">Test price not set</span>
                ) : (
                  <span className="text-sm font-semibold tabular-nums">{rupees(c.unitPrice)}</span>
                )}
              </li>
            ))}
            {labCharges.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No lab tests requested.</li>}
          </ul>
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-between text-sm font-semibold">
            <span>Total of listed charges</span>
            <span className="tabular-nums">{rupees(total)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
