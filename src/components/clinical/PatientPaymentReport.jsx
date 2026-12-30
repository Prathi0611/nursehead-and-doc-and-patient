import { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';
import { cardClass, formatRate, inputClass } from './shared';

const tokenOf = () => localStorage.getItem('hms_token');

function toCsv(rows) {
  const header = ['Patient', 'Bed charges', 'Medical and other', 'Paid', 'Outstanding'];
  const lines = rows.map((r) =>
    [r.full_name, r.bed, r.medical, r.paid, r.outstanding]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(',')
  );
  return [header.join(','), ...lines].join('\n');
}

export default function PatientPaymentReport() {
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [openInvoice, setOpenInvoice] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      apiFetch(`/admin/billing-report?search=${encodeURIComponent(query.trim())}`, { token: tokenOf() })
        .then((data) => {
          if (!cancelled) {
            setPatients(data.patients || []);
            setError('');
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err.message || 'Could not load billing data.');
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    if (!selected) return undefined;
    let cancelled = false;
    apiFetch(`/admin/billing-report?patient_id=${selected.patient_id}`, { token: tokenOf() })
      .then((data) => {
        if (!cancelled) {
          setInvoices(data.invoices || []);
          setOpenInvoice(null);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Could not load invoices.');
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const exportCsv = () => {
    const blob = new Blob([toCsv(patients)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'billing-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6" aria-label="Billing reports">
      <div className={`${cardClass} flex flex-wrap items-end justify-between gap-4`}>
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Billing reports</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Search a patient by name. Select a patient to see their invoices on the right.
          </p>
        </div>
        <div className="flex gap-3">
          <input
            className={inputClass}
            type="search"
            placeholder="Search patient name"
            aria-label="Search patient name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="button"
            onClick={exportCsv}
            className="h-10 px-4 rounded-xl bg-cyan-700 text-white text-sm font-semibold hover:bg-cyan-800 cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className={`${cardClass} overflow-x-auto`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-2">Patient</th>
                <th className="py-2">Bed charges</th>
                <th className="py-2">Medical and other</th>
                <th className="py-2">Paid</th>
                <th className="py-2">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.patient_id} className="border-t border-slate-200 dark:border-slate-700">
                  <td className="py-2">
                    <button
                      type="button"
                      className="text-left font-medium text-blue-600 hover:underline cursor-pointer"
                      onClick={() => setSelected(p)}
                    >
                      {p.full_name}
                    </button>
                  </td>
                  <td className="py-2 tabular-nums">{formatRate(p.bed)}</td>
                  <td className="py-2 tabular-nums">{formatRate(p.medical)}</td>
                  <td className="py-2 tabular-nums">{formatRate(p.paid)}</td>
                  <td className="py-2 tabular-nums">{formatRate(p.outstanding)}</td>
                </tr>
              ))}
              {patients.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-slate-500">No patients found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={cardClass}>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {selected ? `Invoices for ${selected.full_name}` : 'Invoices'}
          </h3>
          {!selected && <p className="mt-2 text-sm text-slate-500">Select a patient to see their invoices.</p>}
          {selected && invoices.length === 0 && (
            <p className="mt-2 text-sm text-slate-500">No invoices for this patient.</p>
          )}
          <div className="mt-3 space-y-3">
            {invoices.map((inv) => (
              <div key={inv.invoice_id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{inv.receipt_no || `Invoice #${inv.invoice_id}`}</p>
                    <p className="text-xs text-slate-500">{inv.status}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular-nums">{formatRate(inv.total_amount)}</span>
                    <button
                      type="button"
                      className="text-sm text-blue-600 hover:underline cursor-pointer"
                      onClick={() => setOpenInvoice(openInvoice === inv.invoice_id ? null : inv.invoice_id)}
                    >
                      {openInvoice === inv.invoice_id ? 'Hide' : 'Receipt'}
                    </button>
                  </div>
                </div>
                {openInvoice === inv.invoice_id && (
                  <div className="mt-3 space-y-2 text-sm">
                    {inv.items.map((item, idx) => (
                      <div key={`i${idx}`} className="flex justify-between">
                        <span>{item.description} × {item.quantity}</span>
                        <span className="tabular-nums">{formatRate(item.line_total)}</span>
                      </div>
                    ))}
                    {inv.payments.map((pay, idx) => (
                      <div key={`p${idx}`} className="flex justify-between text-slate-500">
                        <span>Payment · {pay.channel} {pay.method}</span>
                        <span className="tabular-nums">{formatRate(pay.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}