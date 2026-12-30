import { DOSE_SLOTS, scheduleToText } from './DoseSchedulePicker';

// Short form labels used before the medicine name, as on clinic prescriptions.
const FORM_SHORT = {
  Tablet: 'TAB.',
  Capsule: 'CAP.',
  Syrup: 'SYP.',
  'Syringe (injection)': 'INJ.',
  Drops: 'DROPS',
  Ointment: 'OINT.',
};
// Unit used for the total quantity, shown as "(Tot: 8 Tab)".
const FORM_UNIT = { Tablet: 'Tab', Capsule: 'Cap' };

const lines = (text) =>
  String(text ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

/** Names are stored with the title ("Dr. Aarav Sharma"); the template adds it once. */
function doctorLabel(name) {
  if (!name) return '—';
  return /^dr\.?\s/i.test(name) ? name.trim() : `Dr. ${name.trim()}`;
}

/** "2026-09-04" -> "04-09-2026"; anything else is returned as typed. */
function formatDay(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value || '';
}

function totalQuantity(row) {
  const days = parseInt(row.duration, 10);
  const perDay = DOSE_SLOTS.filter((s) => row.slots?.[s.key]).length;
  const unit = FORM_UNIT[row.form];
  return unit && days > 0 && perDay > 0 ? { count: days * perDay, unit } : null;
}

/**
 * Printable prescription in the clinic layout: hospital header with the doctor's details,
 * patient line with ID, age, sex and mobile, address and vitals, Chief Complaints beside
 * Clinical Findings, diagnosis, the Rx table (medicine, dosage, duration), advice, follow-up.
 */
export default function PrescriptionTemplate({
  doctor,
  patient,
  vitals,
  items,
  rxNo,
  date,
  consult = {},
  followUp = '',
}) {
  const rows = items.filter((m) => m.medicine.trim());
  const complaints = lines(consult.chief_complaints);
  const findings = lines(consult.examination);
  const advice = lines(consult.recommendations);
  const sex = patient?.gender ? String(patient.gender).charAt(0).toUpperCase() : '—';

  return (
    <div className="print-area bg-white text-slate-900 rounded-xl overflow-hidden border border-slate-200 max-w-2xl mx-auto text-[13px]">
      <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-4 border-b border-slate-300">
        <div className="space-y-0.5">
          <p className="font-bold text-[#2f6db5]">{doctorLabel(doctor?.name)}</p>
          <p className="text-xs">{doctor?.department ? `${doctor.department} Department` : 'Medical Physician'}</p>
          {doctor?.regNo && <p className="text-xs">Reg. No: {doctor.regNo}</p>}
        </div>
        <div className="text-right">
          <h2 className="text-xl font-extrabold tracking-wide text-[#2f6db5]">BLUECHIP HEALTHCARE</h2>
          <p className="text-xs">Central Billing &amp; Reception Desk</p>
          <p className="text-xs">Reg. No. HMS-2026-IND</p>
        </div>
      </div>

      <div className="px-6 py-3 text-xs space-y-1">
        <div className="flex flex-wrap justify-between gap-2">
          <p>
            <span className="font-semibold">ID:</span> {patient?.id ?? '—'} - OPD PATIENT ({sex}) / {patient?.age ?? '—'} Y
          </p>
          <p>
            <span className="font-semibold">Mob. No.:</span> {patient?.phone || '—'}
          </p>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <p>
            <span className="font-semibold">Patient:</span> {patient?.name || '—'}
          </p>
          <p>
            <span className="font-semibold">Date:</span> {date} · <span className="font-semibold">Rx No.:</span> {rxNo}
          </p>
        </div>
        <p>
          <span className="font-semibold">Address:</span> {patient?.address || '—'}
        </p>
        <p>
          <span className="font-semibold">Weight (Kg):</span> {vitals?.weight ?? '—'},{' '}
          <span className="font-semibold">BP:</span> {vitals?.bp ?? '—'} mmHg
        </p>
      </div>

      <div className="grid grid-cols-2 border-y border-slate-300 text-xs">
        <div className="px-6 py-2 border-r border-slate-300">
          <p className="font-bold text-center mb-2">Chief Complaints</p>
          {complaints.length === 0 && <p className="text-slate-400">—</p>}
          {complaints.map((c, i) => (
            <p key={i}>* {c}</p>
          ))}
        </div>
        <div className="px-6 py-2">
          <p className="font-bold text-center mb-2">Clinical Findings</p>
          {findings.length === 0 && <p className="text-slate-400">—</p>}
          {findings.map((f, i) => (
            <p key={i}>* {f}</p>
          ))}
        </div>
      </div>

      <div className="px-6 py-3 text-xs space-y-1">
        <p className="font-bold">Diagnosis:</p>
        {lines(consult.diagnosis).length === 0 && <p className="text-slate-400">—</p>}
        {lines(consult.diagnosis).map((d, i) => (
          <p key={i}>* {d}</p>
        ))}
      </div>

      <div className="px-6 py-3">
        <p className="text-2xl font-serif leading-none mb-2">℞</p>
        {rows.length === 0 ? (
          <p className="text-sm text-slate-400">No medicines added yet.</p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-y-2 border-slate-800">
                <th className="text-left py-1.5 font-bold w-[45%]">Medicine Name</th>
                <th className="text-left py-1.5 font-bold">Dosage</th>
                <th className="text-left py-1.5 font-bold">Duration</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m, i) => {
                const total = totalQuantity(m);
                return (
                  <tr key={i} className="border-b border-slate-200 align-top">
                    <td className="py-2 pr-2">
                      <p className="font-semibold">
                        {i + 1}) {FORM_SHORT[m.form] || ''} {m.medicine}
                      </p>
                    </td>
                    <td className="py-2 pr-2">
                      <p>{m.dosage || '—'}</p>
                      <p className="text-[11px] text-slate-600">{scheduleToText(m.slots) || 'Timing not set'}</p>
                    </td>
                    <td className="py-2">
                      <p>{m.duration || '—'}</p>
                      {total && <p className="text-[11px] text-slate-600">(Tot: {total.count} {total.unit})</p>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {advice.length > 0 && (
        <div className="px-6 py-3 text-xs space-y-1">
          <p className="font-bold">Advice:</p>
          {advice.map((a, i) => (
            <p key={i}>* {a}</p>
          ))}
        </div>
      )}

      {followUp && (
        <div className="px-6 py-3 text-xs">
          <span className="font-bold">Follow Up:</span> {formatDay(followUp)}
        </div>
      )}

      <div className="bg-[#2f6db5] text-white text-xs px-6 py-2.5 flex justify-between">
        <span>Contact the front desk for appointments</span>
        <span>BlueChip Healthcare</span>
      </div>
    </div>
  );
}
