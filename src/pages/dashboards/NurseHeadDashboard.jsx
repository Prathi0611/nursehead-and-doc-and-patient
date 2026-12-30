import { useEffect, useState } from 'react';
import NurseBedAllocation from '../../components/clinical/NurseBedAllocation';
import NurseAssignedTasks from '../../components/clinical/NurseAssignedTasks';
import { HeadBedRequestsPanel, NurseAssignmentPanel, NurseReportsPanel, PatientSummaryPanel } from '../../components/clinical/NurseHeadPanels';
import NurseHeadTasksPanel from '../../components/clinical/NurseHeadTasksPanel';
import { DEPARTMENT_NAMES } from '../../data/hospitalStructure';
import StatusBadge from '../../components/ui/StatusBadge';
import { evaluateVitalsAlert, useHMS } from '../../context/HMSContext';
import { apiFetch } from '../../api/client';
import DashboardLayout from '../../layouts/DashboardLayout';

const EMPTY_VITALS = { bp: '122/78', pulse: '76', spo2: '98', temperature: '98.4', weight: '', height: '' };

const stamp = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '-');

// The database stores temperature in Celsius. The nurse types Fahrenheit.
const toCelsius = (f) => Math.round(((Number(f) - 32) * 5 / 9) * 10) / 10;
const toFahrenheit = (c) => Math.round((Number(c) * 9 / 5 + 32) * 10) / 10;

const CARE_TYPES = ['Medication Round', 'SpO2 & Oxygen Check', 'IV Line & Dressing Care', 'Shift Handoff Update'];

const fieldClass =
  'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white';

/** Nurse Head portal: replaces the nurse portal. Keeps vitals, assigned tasks, care tasks and bed allocation. */
function NurseHeadDashboard() {
  const { state, currentUser, getPendingBedRequests } = useHMS();
  const token = currentUser?.token || localStorage.getItem('hms_token');
  const [activeTab, setActiveTab] = useState('requests');
  // Each nurse head sees only the department they were signed in for.
  const department = DEPARTMENT_NAMES.includes(currentUser.department) ? currentUser.department : DEPARTMENT_NAMES[0];
  const headName = currentUser.name;

  // Patients come from the database and are shared by Vitals and Care Tasks.
  const [patients, setPatients] = useState([]);

  // Vitals: readings come from the database.
  const [patientId, setPatientId] = useState('');
  const [vitalsForm, setVitalsForm] = useState(EMPTY_VITALS);
  const [history, setHistory] = useState([]);
  const [vitalsFeedback, setVitalsFeedback] = useState({ tone: 'ok', text: '' });
  const [savingVitals, setSavingVitals] = useState(false);

  // Care tasks: logged in the database.
  const [careTasks, setCareTasks] = useState([]);
  const [careForm, setCareForm] = useState({ patientId: '', type: CARE_TYPES[0], note: '' });
  const [careFeedback, setCareFeedback] = useState({ tone: 'ok', text: '' });
  const [savingCare, setSavingCare] = useState(false);

  const navItems = [
    { id: 'requests', label: 'Doctor Bed Requests', badge: (state.headBedRequests || []).filter((r) => r.department === department && r.status === 'Requested').length },
    { id: 'assign', label: 'Nurse Assignment' },
    { id: 'summary', label: 'Patient Summary' },
    { id: 'nreports', label: 'Tasks & Reports' },
    { id: 'assigned', label: 'Assigned Tasks' },
    { id: 'beds', label: 'Bed Allocation', badge: getPendingBedRequests(currentUser.id).length },
  ];

  // The alert rules use Fahrenheit, which is what the nurse types.
  const previewAlert = evaluateVitalsAlert({
    heartRate: vitalsForm.pulse,
    spo2: vitalsForm.spo2,
    temperature: Number(vitalsForm.temperature) || 98.4,
    bp: vitalsForm.bp,
  });

  useEffect(() => {
    apiFetch('/my-nursing-tasks/patients', { token })
      .then((data) => {
        setPatients(data);
        setPatientId((prev) => prev || (data[0] ? String(data[0].patient_id) : ''));
      })
      .catch(() => setVitalsFeedback({ tone: 'error', text: 'Could not load patients.' }));
  }, [token]);

  const loadHistory = (id) => {
    if (!id) {
      setHistory([]);
      return;
    }
    apiFetch(`/patients/${id}/vitals`, { token })
      .then((data) => setHistory(Array.isArray(data) ? data : []))
      .catch(() => setHistory([]));
  };

  useEffect(() => {
    loadHistory(patientId);
  }, [patientId, token]);

  const loadCareTasks = () => {
    apiFetch('/my-nursing-tasks', { token })
      .then((data) => setCareTasks(Array.isArray(data) ? data.filter((t) => t.source === 'NURSE') : []))
      .catch(() => setCareTasks([]));
  };

  useEffect(() => {
    loadCareTasks();
  }, [token]);

  const handleSaveVitals = async (e) => {
    e.preventDefault();
    if (!patientId) {
      setVitalsFeedback({ tone: 'error', text: 'Choose a patient.' });
      return;
    }
    setSavingVitals(true);
    setVitalsFeedback({ tone: 'ok', text: '' });
    try {
      await apiFetch(`/patients/${patientId}/vitals`, {
        method: 'POST',
        token,
        body: {
          temperature: toCelsius(vitalsForm.temperature),
          blood_pressure: vitalsForm.bp.trim(),
          pulse: Number(vitalsForm.pulse),
          spo2: Number(vitalsForm.spo2),
          weight: vitalsForm.weight === '' ? null : Number(vitalsForm.weight),
          height_cm: vitalsForm.height === '' ? null : Number(vitalsForm.height),
        },
      });
      const name = patients.find((p) => String(p.patient_id) === String(patientId))?.full_name || 'patient';
      setVitalsFeedback({ tone: 'ok', text: `Saved vitals for ${name}.` });
      setVitalsForm((prev) => ({ ...prev, weight: '', height: '' }));
      loadHistory(patientId);
    } catch (err) {
      setVitalsFeedback({ tone: 'error', text: err.message || 'Vitals could not be saved.' });
    } finally {
      setSavingVitals(false);
    }
  };

  const handleAddCare = async (e) => {
    e.preventDefault();
    const chosen = careForm.patientId || (patients[0] ? String(patients[0].patient_id) : '');
    if (!chosen) {
      setCareFeedback({ tone: 'error', text: 'Choose a patient.' });
      return;
    }
    setSavingCare(true);
    setCareFeedback({ tone: 'ok', text: '' });
    try {
      await apiFetch('/my-nursing-tasks/care', {
        method: 'POST',
        token,
        body: {
          patient_id: Number(chosen),
          task_name: careForm.type,
          nurse_report: careForm.note.trim(),
        },
      });
      const name = patients.find((p) => String(p.patient_id) === chosen)?.full_name || 'patient';
      setCareFeedback({ tone: 'ok', text: `Care task saved for ${name}.` });
      setCareForm((p) => ({ ...p, note: '' }));
      loadCareTasks();
    } catch (err) {
      setCareFeedback({ tone: 'error', text: err.message || 'The care task could not be saved.' });
    } finally {
      setSavingCare(false);
    }
  };

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Nurse head, <span className="font-semibold text-slate-900 dark:text-white">{department}</span> department
      </p>
      {activeTab === 'requests' && <HeadBedRequestsPanel department={department} headName={headName} />}
      {activeTab === 'assign' && <NurseAssignmentPanel department={department} headName={headName} />}
      {activeTab === 'summary' && <PatientSummaryPanel department={department} />}
      {activeTab === 'nreports' && (
        <div className="space-y-10">
          <NurseHeadTasksPanel department={department} headName={headName} />
          <NurseReportsPanel department={department} headName={headName} />
        </div>
      )}
      {activeTab === 'beds' && <NurseBedAllocation />}

      {activeTab === 'assigned' && <NurseAssignedTasks />}

    </DashboardLayout>
  );
}

export default NurseHeadDashboard;