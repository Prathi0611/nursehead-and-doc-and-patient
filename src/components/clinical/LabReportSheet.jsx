import { LAB_CATEGORIES } from '../../data/labCatalog';

const fmt = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';

const FLAG_CLASS = { High: 'text-rose-600 font-bold', Low: 'text-amber-600 font-bold', Normal: 'text-emerald-700' };

/** Lab report in the sample letterhead layout: letterhead, patient block, timestamps, results by category, signatures. */
export default function LabReportSheet({ report }) {
  const results = report.results || [];
  const groups = LAB_CATEGORIES
    .map((cat) => ({ cat, rows: results.filter((r) => r.category === cat) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div>
      <div className="print-area bg-white text-slate-800 border border-slate-200 rounded-lg overflow-hidden text-sm">
        <header className="bg-[#1d5fa8] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-white text-[#1d5fa8] flex items-center justify-center font-extrabold">BC</div>
            <div>
              <h2 className="text-lg font-extrabold">BlueChip Pathology Laboratory</h2>
              <p className="text-xs opacity-90">Central Billing &amp; Reception Desk · BlueChip Healthcare</p>
            </div>
          </div>
          <p className="text-xs whitespace-nowrap">Regd. No.: {report.id}</p>
        </header>

        <div className="grid grid-cols-2 gap-x-6 gap-y-1 px-6 py-4 border-b border-slate-200">
          <p><span className="font-semibold text-[#1d5fa8]">Mr./Ms./Mrs.:</span> {report.patientName}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Registered on:</span> {fmt(report.requestedAt)}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Age / Sex:</span> {report.patientAge} / {report.patientGender}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Collected on:</span> {fmt(report.requestedAt)}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Referred by:</span> Dr. {report.doctorName}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Received on:</span> {fmt(report.requestedAt)}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Department:</span> {report.department} · {report.subDepartment}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Reported on:</span> {fmt(report.reportedAt)}</p>
          <p><span className="font-semibold text-[#1d5fa8]">Priority:</span> {report.priority}</p>
        </div>

        <div className="px-6 py-4 space-y-4">
          {groups.map((g) => (
            <table key={g.cat} className="w-full border border-slate-300 border-collapse">
              <thead>
                <tr>
                  <th colSpan={5} className="bg-slate-100 py-1.5 text-center text-xs font-bold tracking-wide border-b border-slate-300">{g.cat}</th>
                </tr>
                <tr className="text-left text-xs text-slate-600 border-b border-slate-300">
                  <th className="px-3 py-1.5 font-semibold">TEST</th>
                  <th className="px-3 py-1.5 font-semibold">VALUE</th>
                  <th className="px-3 py-1.5 font-semibold">UNIT</th>
                  <th className="px-3 py-1.5 font-semibold">REFERENCE</th>
                  <th className="px-3 py-1.5 font-semibold">FLAG</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.test} className="border-b border-slate-200 last:border-0">
                    <td className="px-3 py-1.5">{r.test}</td>
                    <td className="px-3 py-1.5 font-semibold">{r.value}</td>
                    <td className="px-3 py-1.5">{r.unit}</td>
                    <td className="px-3 py-1.5">{r.reference}</td>
                    <td className={`px-3 py-1.5 ${FLAG_CLASS[r.flag] || ''}`}>{r.flag || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}

          <p className="text-xs text-slate-600">
            Values outside the reference range are marked High or Low. Please correlate clinically, and contact your doctor for any unexpected result.
          </p>
          <p className="text-center text-xs text-slate-500">~~~ End of report ~~~</p>
        </div>

        <div className="px-6 pb-6 grid grid-cols-2 gap-6 text-xs">
          <div>
            <div className="h-10 border-b border-slate-400" />
            <p className="font-semibold mt-1">{report.reportedBy || 'Lab Incharge'}</p>
            <p className="text-slate-500">Lab Incharge</p>
          </div>
          <div className="text-right">
            <div className="h-10 border-b border-slate-400" />
            <p className="font-semibold mt-1">Consultant Pathologist</p>
            <p className="text-slate-500">MBBS, MD (Pathology)</p>
          </div>
        </div>

        <footer className="bg-[#1d5fa8] text-white text-center text-xs py-2">
          NOT VALID FOR MEDICO-LEGAL PURPOSE
        </footer>
      </div>

      <div className="print:hidden mt-3 flex justify-end">
        <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#1d5fa8] text-white">
          Print report
        </button>
      </div>
    </div>
  );
}
