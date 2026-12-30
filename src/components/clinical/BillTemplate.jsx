import Modal from '../ui/Modal';
import { LAB_GROUP } from '../../data/doctorServices';

const GROUP_ORDER = ['Bed & Nursing charges', 'Consultation & doctor services', LAB_GROUP, 'Medicines & other'];
const LAB_WORDS = /\b(lab|test|blood|cbc|urine|x-?ray|profile|haemo|hemo|platelet|sgpt|creatinine|urea|cholesterol|hba1c|sugar)\b/i;
const BED_WORDS = /\b(bed|nursing|nurse|room|ward|stay|icu)\b/i;
const DOCTOR_WORDS = /\b(consult|dressing|injection|procedure|ecg|echo|visit|review|nebul|cannul|scan|usg|biopsy|cryo|chemo|port|antenatal|speculum|tmt|stress|cardiac|wound|check-up|management)\b/i;

/** Bill lines from the database have no group, so the group is worked out from the description. */
export function groupOf(line) {
  if (line.group) return line.group;
  const text = String(line.description || '');
  if (LAB_WORDS.test(text)) return LAB_GROUP;
  if (BED_WORDS.test(text)) return 'Bed & Nursing charges';
  if (DOCTOR_WORDS.test(text)) return 'Consultation & doctor services';
  return 'Medicines & other';
}

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const lineTotal = (l) => Number(l.qty || 1) * Number(l.unitPrice || 0);

/**
 * Hospital bill in the clinic layout: letterhead, patient line, bill summary by group,
 * then each charge with its quantity, rate and amount, and the grand total.
 */
export default function BillTemplate({ billNo, date, patient = {}, doctorLabel, lines = [], payment }) {
  const grouped = GROUP_ORDER.map((name) => ({
    name,
    items: lines.filter((l) => groupOf(l) === name),
  })).filter((g) => g.items.length > 0);
  const grand = lines.reduce((sum, l) => sum + (l.priceMissing ? 0 : lineTotal(l)), 0);
  const missing = lines.filter((l) => l.priceMissing).length;

  return (
    <div className="print-area bg-white text-slate-900 rounded-xl overflow-hidden border border-slate-200 text-[13px]">
      <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-4 border-b border-slate-300">
        <div className="space-y-0.5">
          <h2 className="text-xl font-extrabold tracking-wide text-[#2f6db5]">BLUECHIP HEALTHCARE</h2>
          <p className="text-xs">Central Billing &amp; Reception Desk</p>
          <p className="text-xs">Reg. No. HMS-2026-IND</p>
        </div>
        <div className="text-right text-xs space-y-0.5">
          <p className="font-bold text-[#2f6db5]">Bill / Receipt</p>
          <p>Bill No.: {billNo || '—'}</p>
          <p>Date: {date || '—'}</p>
        </div>
      </div>

      <div className="px-6 py-3 text-xs space-y-1">
        <div className="flex flex-wrap justify-between gap-2">
          <p><span className="font-semibold">Patient:</span> {patient.name || '—'}</p>
          <p><span className="font-semibold">ID:</span> {patient.id ?? '—'}</p>
        </div>
        <div className="flex flex-wrap justify-between gap-2">
          <p><span className="font-semibold">Age / Sex:</span> {patient.age || '—'} / {patient.gender || '—'}</p>
          <p><span className="font-semibold">Mob. No.:</span> {patient.phone || '—'}</p>
        </div>
        {patient.address && <p><span className="font-semibold">Address:</span> {patient.address}</p>}
        {doctorLabel && <p><span className="font-semibold">Consulting doctor:</span> {doctorLabel}</p>}
      </div>

      <div className="px-6 py-3 border-y border-slate-300">
        <p className="text-xs font-bold text-center mb-2">BILL SUMMARY</p>
        <table className="w-full text-xs">
          <tbody>
            {grouped.map((g) => (
              <tr key={g.name} className="border-b border-slate-200">
                <td className="py-1">{g.name}</td>
                <td className="py-1 text-right tabular-nums">{rupees(g.items.reduce((s, l) => s + (l.priceMissing ? 0 : lineTotal(l)), 0))}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-1.5">Total bill amount</td>
              <td className="py-1.5 text-right tabular-nums">{rupees(grand)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="px-6 py-3">
        {lines.length === 0 && <p className="text-sm text-slate-400">No charges on this bill.</p>}
        {grouped.map((g) => (
          <div key={g.name} className="mb-3">
            <p className="text-xs font-bold mb-1">{g.name}</p>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-y-2 border-slate-800">
                  <th className="text-left py-1 font-bold">Description</th>
                  <th className="text-center py-1 font-bold w-14">Qty</th>
                  <th className="text-right py-1 font-bold w-24">Rate</th>
                  <th className="text-right py-1 font-bold w-28">Amount</th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((l, i) => (
                  <tr key={`${g.name}-${i}`} className="border-b border-slate-200">
                    <td className="py-1.5 pr-2">{l.description}</td>
                    <td className="py-1.5 text-center tabular-nums">{l.qty || 1}</td>
                    <td className="py-1.5 text-right tabular-nums">{l.priceMissing ? '—' : rupees(l.unitPrice)}</td>
                    <td className="py-1.5 text-right tabular-nums">{l.priceMissing ? 'Price not set' : rupees(lineTotal(l))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {missing > 0 && <p className="text-[11px] text-amber-700">{missing} lab test(s) have no price in the price list and are not in the total.</p>}
      </div>

      {payment && (
        <div className="px-6 py-3 border-t border-slate-300 text-xs space-y-0.5">
          <p><span className="font-semibold">Payment status:</span> {payment.status}</p>
          {payment.method && <p><span className="font-semibold">Paid by:</span> {payment.method}{payment.channel ? ` (${payment.channel})` : ''}</p>}
          {payment.ref && <p><span className="font-semibold">Ref / UTR:</span> {payment.ref}</p>}
          {payment.paidAt && <p><span className="font-semibold">Settled on:</span> {payment.paidAt}</p>}
        </div>
      )}

      <div className="bg-[#2f6db5] text-white text-xs px-6 py-2.5 flex justify-between">
        <span>Contact the front desk for billing questions</span>
        <span>BlueChip Healthcare</span>
      </div>
    </div>
  );
}

/** The bill in a window, with a Print button that prints only the bill. */
export function BillModal({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <Modal open onClose={onClose} title={title} subtitle="Hospital bill and payment receipt" maxWidth="max-w-3xl">
      {children}
      <div className="no-print mt-4 flex justify-end">
        <button type="button" onClick={() => window.print()} className="inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold bg-cyan-600 hover:bg-cyan-700 text-white">
          Print
        </button>
      </div>
    </Modal>
  );
}
