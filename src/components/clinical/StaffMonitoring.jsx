import { useHMS } from '../../context/HMSContext';
import StatCard from '../ui/StatCard';
import { cardClass, todayISO } from './shared';

/** Admin view of doctors' and nurses' work: appointments, shifts, tasks, reports, and beds. */
function StaffMonitoring() {
  const { state } = useHMS();
  const today = todayISO();
    // Only active staff appear on the monitoring page.
  const doctors = state.users.filter((u) => u.role === 'doctor' && u.status === 'Active');
  const nurses = state.users.filter((u) => u.role === 'nurse' && u.status === 'Active');
  const tasks = state.nursingActivities.filter((t) => t.status !== undefined);
  const bedLog = state.bedLog || [];
  const rosters = state.rosters || [];

  const doctorRow = (doc) => {
    const appts = state.appointments.filter((a) => a.doctorId === doc.id);
    return {
      doc,
      today: appts.filter((a) => a.date === today).length,
      total: appts.length,
      completed: appts.filter((a) => a.status === 'Completed').length,
      assigned: tasks.filter((t) => t.assignedBy === doc.name).length,
      reportsBack: tasks.filter((t) => t.assignedBy === doc.name && t.status === 'Reported').length,
    };
  };

  const nurseRow = (nurse) => {
    const shift = rosters.find((r) => r.nurseId === nurse.id && r.date === today);
    const mine = tasks.filter((t) => t.nurseId === nurse.id || t.nurseName === nurse.name);
    return {
      nurse,
      shift: shift ? `${shift.start} – ${shift.end}` : 'No shift today',
      ward: shift?.ward || '—',
      vitals: state.vitals.filter((v) => v.recordedBy === nurse.name).length,
      open: mine.filter((t) => t.status !== 'Reported' && !t.completed).length,
      reports: mine.filter((t) => t.status === 'Reported').length,
      beds: bedLog.filter((e) => e.by === nurse.name && e.action === 'Allocated').length,
    };
  };

  const dRows = doctors.map(doctorRow);
  const nRows = nurses.map(nurseRow);
  const cell = 'px-5 py-3';

  return (
    <section className="space-y-6" aria-label="Staff monitoring">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Doctors" value={doctors.length} subtitle={`${dRows.reduce((n, r) => n + r.today, 0)} appointments today`} />
        <StatCard title="Nurses on duty today" value={rosters.filter((r) => r.date === today).length} subtitle={`${nurses.length} nurses in total`} />
        <StatCard title="Tasks assigned by doctors" value={tasks.filter((t) => t.assignedBy).length} subtitle={`${tasks.filter((t) => t.status === 'Reported').length} reports returned`} />
        <StatCard title="Open nurse tasks" value={tasks.filter((t) => t.status === 'Assigned' || t.status === 'In progress').length} subtitle="Waiting for nurses" />
      </div>

      <div className={`${cardClass} !p-0 overflow-x-auto`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Doctors</h2>
        </div>
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="text-left"><th className={cell}>Doctor</th><th className={cell}>Department</th><th className={cell}>Today</th><th className={cell}>Total appointments</th><th className={cell}>Completed</th><th className={cell}>Tasks assigned</th><th className={cell}>Reports back</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {dRows.map((r) => (
              <tr key={r.doc.id}>
                <td className={`${cell} font-semibold`}>{r.doc.name}</td>
                <td className={cell}>{r.doc.department}</td>
                <td className={`${cell} tabular-nums`}>{r.today}</td>
                <td className={`${cell} tabular-nums`}>{r.total}</td>
                <td className={`${cell} tabular-nums`}>{r.completed}</td>
                <td className={`${cell} tabular-nums`}>{r.assigned}</td>
                <td className={`${cell} tabular-nums`}>{r.reportsBack}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`${cardClass} !p-0 overflow-x-auto`}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Nurses, shifts and work</h2>
        </div>
        <table className="w-full min-w-[860px] text-sm">
          <thead><tr className="text-left"><th className={cell}>Nurse</th><th className={cell}>Shift today</th><th className={cell}>Ward</th><th className={cell}>Vitals recorded</th><th className={cell}>Open tasks</th><th className={cell}>Reports sent</th><th className={cell}>Beds allocated</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {nRows.map((r) => (
              <tr key={r.nurse.id}>
                <td className={`${cell} font-semibold`}>{r.nurse.name}</td>
                <td className={`${cell} tabular-nums`}>{r.shift}</td>
                <td className={cell}>{r.ward}</td>
                <td className={`${cell} tabular-nums`}>{r.vitals}</td>
                <td className={`${cell} tabular-nums`}>{r.open}</td>
                <td className={`${cell} tabular-nums`}>{r.reports}</td>
                <td className={`${cell} tabular-nums`}>{r.beds}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default StaffMonitoring;
