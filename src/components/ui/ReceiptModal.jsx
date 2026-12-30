import Modal from './Modal';
import StatusBadge from './StatusBadge';

/**
 * Official printable hospital invoice & payment settlement receipt.
 * Displays Online vs Offline payment channel, transaction reference, and receptionist verification.
 */
export function ReceiptBody({ bill }) {
  return (
    <>
      <div className="print-area space-y-6">
        {/* Hospital Letterhead */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <img src="/bluechip-mark.png" alt="" className="h-10 w-10 object-contain" />
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white text-base">
                BlueChip Healthcare
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Central Billing & Reception Desk • Reg. No. HMS-2026-IND
              </p>
            </div>
          </div>
          <div className="text-right">
            <StatusBadge label={bill.status} />
            <p className="mt-1 text-xs font-mono-tech text-slate-500 dark:text-slate-400">
              {bill.date}
            </p>
          </div>
        </div>

        {/* Patient & Payment Meta */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 p-4 text-xs">
          <div className="space-y-1.5">
            <p className="uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Patient Details
            </p>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{bill.patientName}</p>
            <p className="font-mono-tech text-slate-600 dark:text-slate-300">
              ID: {bill.patientId} • Care: {bill.visitType}
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
              Payment Settlement Info
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {bill.paymentChannel ? (
                <StatusBadge label={bill.paymentChannel} />
              ) : (
                <span className="text-slate-500 dark:text-slate-400">Not Settled Yet</span>
              )}
              {bill.paymentMethod && (
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {bill.paymentMethod}
                </span>
              )}
            </div>
            {bill.transactionRef && (
              <p className="font-mono-tech text-slate-600 dark:text-slate-300">
                Ref / UTR: {bill.transactionRef}
              </p>
            )}
            {bill.handledBy && (
              <p className="text-slate-600 dark:text-slate-400">
                Verified by: <span className="font-semibold text-slate-800 dark:text-slate-200">{bill.handledBy}</span>
              </p>
            )}
          </div>
        </div>

        {/* Itemized Breakdown */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800/80 text-xs uppercase text-slate-600 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3 font-semibold">Charge Description</th>
                <th className="px-4 py-3 font-semibold text-center">Qty</th>
                <th className="px-4 py-3 font-semibold text-right">Rate</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {bill.items.map((item, idx) => (
                <tr key={`${bill.id}-item-${idx}`} className="bg-white dark:bg-slate-900">
                  <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                    {item.description}
                  </td>
                  <td className="px-4 py-3 text-center font-mono-tech text-slate-600 dark:text-slate-400">
                    {item.qty}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tech text-slate-600 dark:text-slate-400">
                    ₹{Number(item.unitPrice).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tech font-semibold text-slate-900 dark:text-white">
                    ₹{(Number(item.qty) * Number(item.unitPrice)).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 dark:bg-slate-800/50 border-t-2 border-slate-200 dark:border-slate-700">
              <tr>
                <td colSpan={3} className="px-4 py-3.5 text-right font-bold text-slate-700 dark:text-slate-200">
                  Grand Total
                </td>
                <td className="px-4 py-3.5 text-right text-lg font-extrabold font-mono-tech text-cyan-700 dark:text-cyan-300">
                  ₹{bill.totalAmount.toLocaleString()}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {bill.status === 'Paid' && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            
            <span>
              Payment Settled on {bill.paidAt || bill.date} ({bill.paymentChannel} — {bill.paymentMethod})
            </span>
          </div>
        )}
      </div>

      <div className="no-print mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm cursor-pointer"
        >
          
          Print Receipt
        </button>
      </div>
    </>
  );
}

function ReceiptModal({ bill, onClose }) {
  if (!bill) return null;
  return (
    <Modal
      open={Boolean(bill)}
      onClose={onClose}
      title={`Invoice ${bill.id}`}
      subtitle="Official Hospital Billing Statement & Payment Receipt"
      maxWidth="max-w-2xl"
    >
      <ReceiptBody bill={bill} />
    </Modal>
  );
}

export default ReceiptModal;
