import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiFetch,
  ROLE_FROM_API,
  listUsers,
  createUser,
  updateUser,
  ROLE_TO_API,
  listReceptionPatients,
  registerReceptionPatient,
  listReceptionAppointments,
  bookWalkInAppointment,
  checkInAppointment,
  listPrices,
  listReceptionInvoices,
  createReceptionInvoice,
  payInvoiceCash,
  verifyOnlinePaymentRef,
  rejectOnlinePaymentRef,
  listMyBills,
  submitOnlineBillRef as submitOnlineBillRefApi,
} from '../api/client';
import { bookingProblem } from '../utils/booking';
import { INITIAL_PA_USER, INITIAL_PA_REQUESTS, INITIAL_DOCTOR_BLOCKS } from '../data/mockData';
import { labPriceFor, LAB_GROUP } from '../data/doctorServices';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_BILLS,
  INITIAL_BED_LOG,
  INITIAL_BED_STAYS,
  INITIAL_BEDS,
  INITIAL_ROSTERS,
  INITIAL_DEPARTMENTS,
  INITIAL_MEDICAL_RECORDS,
  INITIAL_NURSING_ACTIVITIES,
  INITIAL_PHARMACY,
  INITIAL_USERS,
  INITIAL_VITALS,
} from '../data/mockData';

const fromApiUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: ROLE_FROM_API[u.role] ?? u.role.toLowerCase(),
  status: u.is_active ? 'Active' : 'Inactive',
});

const APPT_STATUS_FROM_API = {
  BOOKED: 'Scheduled',
  RESCHEDULED: 'Scheduled',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

// "09:00 AM" -> "09:00:00"
const to24Time = (time) => {
  const [hm, period] = time.split(' ');
  let [h, m] = hm.split(':').map(Number);
  if (period === 'PM' && h !== 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
};

// "2026-12-19 14:30:00" -> "02:30 PM"
const fromApiTime = (slot) => {
  const [h, m] = slot.slice(11, 16).split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
};

const fromApiAppointment = (a, doctors, patientUserId) => {
  const doc = doctors.find((d) => d.id === String(a.doctor_id));
  return {
    id: a.appointment_id,
    patientId: patientUserId,
    patientName: '',
    doctorId: String(a.doctor_id),
    doctorName: doc?.name || '',
    department: doc?.department || '',
    date: a.slot_start.slice(0, 10),
    time: fromApiTime(a.slot_start),
    visitType: 'OPD',
    reason: a.reason || '',
    status: APPT_STATUS_FROM_API[a.status] ?? a.status,
  };
};

// Reception desk appointments: a booked visit that has been checked in shows as Checked-In.
const fromReceptionAppointment = (a) => {
  const live = a.status === 'BOOKED' || a.status === 'RESCHEDULED';
  return {
    id: a.appointment_id,
    patientId: a.patient_id,
    patientName: a.patient_name,
    doctorId: String(a.doctor_id),
    doctorName: a.doctor_name,
    department: '',
    date: a.slot_start.slice(0, 10),
    time: fromApiTime(a.slot_start),
    visitType: 'OPD',
    reason: a.reason || '',
    status: live && a.checked_in_at ? 'Checked-In' : APPT_STATUS_FROM_API[a.status] ?? a.status,
  };
};

const BILL_STATUS_FROM_API = {
  UNPAID: 'Unpaid',
  PENDING_VERIFICATION: 'Pending Verification',
  PAID: 'Paid',
};

// Maps a bill from the database into the shape the screens and the receipt use.
const fromApiBill = (b) => {
  const payments = b.payments || [];
  const latest = payments[payments.length - 1];
  const pending = payments.find((p) => p.channel === 'ONLINE' && !p.verified_at);
  return {
    id: `INV-${b.invoice_id}`,
    invoiceId: b.invoice_id,
    receiptNo: b.receipt_no,
    patientId: b.patient_id,
    patientName: b.patient_name || '',
    date: (b.created_at || '').slice(0, 10),
    visitType: 'OPD',
    items: (b.items || []).map((i) => ({
      description: i.description,
      qty: i.quantity,
      unitPrice: i.unit_price,
    })),
    totalAmount: b.total_amount,
    status: BILL_STATUS_FROM_API[b.status] ?? b.status,
    paymentChannel: latest ? (latest.channel === 'CASH' ? 'Offline' : 'Online') : null,
    paymentMethod: latest?.method || null,
    transactionRef: latest?.reference || b.receipt_no || null,
    pendingPaymentId: pending?.payment_id ?? null,
    paidAt: b.paid_at,
  };
};

const BED_STATUS_FROM_API = {
  FREE: 'Available',
  OCCUPIED: 'Occupied',
  CLEANING: 'Cleaning',
  MAINTENANCE: 'Maintenance',
};

const BED_STATUS_TO_API = {
  Available: 'FREE',
  Occupied: 'OCCUPIED',
  Cleaning: 'CLEANING',
  Maintenance: 'MAINTENANCE',
};

// "2026-12-19 21:47:20" -> "19 Dec, 09:47 PM" (in the browser's timezone)
const stampLabel = (value) =>
  value
    ? new Date(String(value).replace(' ', 'T')).toLocaleString([], {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

// A bed from the database, shaped the way the bed screens use it.
const fromApiBed = (b) => ({
  id: b.bed_id,
  room: b.bed_number,
  ward: b.ward,
  wardId: b.ward_id,
  type: b.bed_type || 'General',
  dailyRate: Number(b.daily_rate) || 0,
  status: BED_STATUS_FROM_API[b.status] ?? b.status,
  patientId: b.patient_id ?? null,
  patientName: b.patient_name ?? null,
  admissionId: b.admission_id ?? null,
  admittedAt: stampLabel(b.admitted_at),
  allocatedBy: null,
  notes: '',
});

const TOKEN_KEY = 'hms_token';

export const STORAGE_KEY = 'medcare_hms_state_v1';
const USER_KEY = 'medcare_hms_active_user';

const HMSContext = createContext(null);

function getDefaultState() {
  return {
    users: [...INITIAL_USERS, INITIAL_PA_USER],
    doctors: [],
    departments: INITIAL_DEPARTMENTS,
    beds: [],
    bedLog: INITIAL_BED_LOG,
    bedStays: INITIAL_BED_STAYS,
    patientUploads: [],
    receptionPatients: [],
    nursePatients: [],
    prices: [],
    rosters: INITIAL_ROSTERS,
    appointments: [...INITIAL_PA_REQUESTS, ...INITIAL_APPOINTMENTS],
    vitals: INITIAL_VITALS,
    medicalRecords: INITIAL_MEDICAL_RECORDS,
    nursingActivities: INITIAL_NURSING_ACTIVITIES,
    headBedRequests: [],
    nurseAssignments: [],
    nurseReports: [],
    headReports: [],
    pharmacy: INITIAL_PHARMACY,
    bills: INITIAL_BILLS,
    doctorBlocks: INITIAL_DOCTOR_BLOCKS,
    paAudit: [],
    notifications: [],
    labRequests: [],
    prescriptions: [],
    doctorServices: {},
    headTasks: [],
    visitCharges: [],
  };
}

/** Bed stays for admissions saved before stays were tracked. */
function migrateStays(beds, savedStays) {
  const stays = savedStays ?? INITIAL_BED_STAYS;
  const open = new Set(stays.filter((s) => !s.dischargedAt).map((s) => s.bedId));
  const missing = beds
    .filter((b) => b.status === 'Occupied' && b.patientId && !open.has(b.id))
    .map((b) => ({
      id: `STAY-${b.id}`,
      bedId: b.id,
      room: b.room,
      ward: b.ward,
      type: b.type,
      dailyRate: b.dailyRate,
      patientId: b.patientId,
      patientName: b.patientName,
      admittedAt: new Date().toISOString(),
      dischargedAt: null,
      allocatedBy: b.allocatedBy || null,
      dischargedBy: null,
      billId: null,
    }));
  return [...stays, ...missing];
}

/** Adds the PA user, PA requests and doctor blocks to saved data that was created before they existed. */
function withPaSeeds(s) {
  const users = s.users || [];
  const apts = s.appointments || [];
  const have = new Set(apts.map((a) => a.id));
  return {
    ...s,
    users: users.some((u) => u.role === 'pa') ? users : [...users, INITIAL_PA_USER],
    appointments: [...INITIAL_PA_REQUESTS.filter((r) => !have.has(r.id)), ...apts],
    doctorBlocks: s.doctorBlocks || INITIAL_DOCTOR_BLOCKS,
    paAudit: s.paAudit || [],
    notifications: s.notifications || [],
  };
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    // Beds always come from the database, so saved beds are not reused here.
    const beds = [];
    return withPaSeeds({ ...getDefaultState(), ...parsed, beds, bedStays: migrateStays(beds, parsed.bedStays) });
  } catch {
    return getDefaultState();
  }
}

/**
 * Evaluates vital readings and returns 'Normal', 'Warning', or 'Critical'.
 */
export function evaluateVitalsAlert({ heartRate, spo2, temperature, bp }) {
  const sys = Number(String(bp || '120/80').split('/')[0]) || 120;
  const hr = Number(heartRate) || 75;
  const o2 = Number(spo2) || 98;
  const temp = Number(temperature) || 98.6;

  if (o2 < 90 || sys >= 180 || sys < 85 || hr > 130 || hr < 45 || temp >= 103) {
    return 'Critical';
  }
  if (o2 < 95 || sys >= 140 || hr > 100 || temp >= 100.2) {
    return 'Warning';
  }
  return 'Normal';
}

export function HMSProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const token = currentUser?.token;

  // Keep portals in other browser tabs in step: apply changes saved elsewhere
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        setState({ ...getDefaultState(), ...JSON.parse(event.newValue) });
      } catch {
        /* ignore malformed data */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Load users and departments from the database for admin accounts only
  useEffect(() => {
    if (!token || currentUser?.role !== 'admin') return;
    Promise.all([listUsers(token), apiFetch('/departments', { token })])
      .then(([users, departments]) =>
        setState((prev) => ({
          ...prev,
          users: users.map(fromApiUser),
          departments: departments.map((d) => ({
            id: d.department_id,
            name: d.name,
            head: '',
            floor: '',
            activeBeds: 0,
            occupiedBeds: 0,
          })),
        }))
      )
      .catch(() => {});
  }, [token, currentUser?.role]);

  // Load doctors and this patient's appointments from the database
  useEffect(() => {
    if (!token || currentUser?.role !== 'patient') return;
    Promise.all([apiFetch('/doctors', { token }), apiFetch('/appointments', { token })])
      .then(([doctorList, appts]) => {
        const doctors = doctorList.map((d) => ({
          id: String(d.staff_id),
          name: d.name,
          department: d.department || '',
          specialization: d.specialization || '',
        }));
        setState((prev) => ({
          ...prev,
          doctors,
          appointments: appts.map((a) => fromApiAppointment(a, doctors, currentUser.id)),
        }));
      })
      .catch(() => {});
  }, [token, currentUser?.role, currentUser?.id]);

  // Load medical records for this patient or doctor from the database
  useEffect(() => {
    if (!token || (currentUser?.role !== 'patient' && currentUser?.role !== 'doctor')) return;
    const path = currentUser.role === 'doctor' ? '/doctor/records' : '/my-records';
    apiFetch(path, { token })
      .then((records) => {
        setState((prev) => ({
          ...prev,
          medicalRecords: records.map((r) => ({
            id: r.id,
            patientId: r.patient_user_id,
            patientName: r.patient_name,
            doctorId: String(r.doctor_id),
            doctorName: r.doctor_name,
            department: '',
            date: r.date,
            visitType: 'OPD',
            diagnosis: r.diagnosis,
            clinicalNotes: r.notes || '',
            prescriptions: r.prescriptions,
          })),
        }));
      })
      .catch(() => {});
  }, [token, currentUser?.role]);

  // Load this doctor's appointments from the database
  useEffect(() => {
    if (!token || currentUser?.role !== 'doctor') return;
    apiFetch('/doctor/appointments', { token })
      .then((appts) => {
        setState((prev) => ({
          ...prev,
          appointments: appts.map((a) => ({
            ...fromApiAppointment(a, prev.doctors, a.patient_id),
            doctorId: currentUser.id,
            patientName: a.patient_name,
          })),
        }));
      })
      .catch(() => {});
  }, [token, currentUser?.role, currentUser?.id]);

  // Load this patient's bills, or the desk's invoices and the price list, from the database
  useEffect(() => {
    if (!token || (currentUser?.role !== 'patient' && currentUser?.role !== 'receptionist')) return;
    const billsRequest =
      currentUser.role === 'patient' ? listMyBills(token) : listReceptionInvoices(token);
    const priceRequest = currentUser.role === 'receptionist' ? listPrices(token) : Promise.resolve(null);
    Promise.all([billsRequest, priceRequest])
      .then(([bills, prices]) =>
        setState((prev) => ({
          ...prev,
          bills: bills.map(fromApiBill),
          ...(prices ? { prices } : {}),
        }))
      )
      .catch(() => {});
  }, [token, currentUser?.role]);

  // Load beds, and the patient list for nurses and admins, from the database
  useEffect(() => {
    if (currentUser?.role !== 'nurse' && currentUser?.role !== 'headnurse' && currentUser?.role !== 'admin') return;
    // Demo sign-in has no database token. Show the built-in bed board and patient list instead of an empty one.
    if (!token) {
      setState((prev) => ({
        ...prev,
        beds: prev.beds?.length ? prev.beds : INITIAL_BEDS,
        nursePatients: prev.nursePatients?.length
          ? prev.nursePatients
          : (prev.users || [])
              .filter((u) => u.role === 'patient')
              .map((u) => ({ patientId: u.id, name: u.name, phone: u.phone || '' })),
      }));
      return;
    }
    Promise.all([apiFetch('/beds', { token }), apiFetch('/patients', { token })])
      .then(([beds, patients]) =>
        setState((prev) => ({
          ...prev,
          beds: beds.map(fromApiBed),
          nursePatients: patients.map((p) => ({
            patientId: p.patient_id,
            name: p.full_name,
            phone: p.phone || '',
          })),
        }))
      )
      .catch(() => {});
  }, [token, currentUser?.role]);

  // The doctor needs the hospital's price list to price lab tests as they are requested.
  useEffect(() => {
    if (!token || currentUser?.role !== 'doctor') return;
    listPrices(token)
      .then((prices) => setState((prev) => ({ ...prev, prices })))
      .catch(() => {});
  }, [token, currentUser?.role]);

  // Load the reception desk's patients, doctors and appointments from the database
  useEffect(() => {
    if (!token || currentUser?.role !== 'receptionist') return;
    Promise.all([
      listReceptionPatients(token),
      apiFetch('/doctors', { token }),
      listReceptionAppointments(token),
    ])
      .then(([patientRows, doctorList, appts]) => {
        const doctors = doctorList.map((d) => ({
          id: String(d.staff_id),
          name: d.name,
          department: d.department || '',
          specialization: d.specialization || '',
        }));
        setState((prev) => ({
          ...prev,
          doctors,
          receptionPatients: patientRows.map((p) => ({
            patientId: p.patient_id,
            userId: p.user_id,
            name: p.full_name,
            phone: p.phone || '',
          })),
          appointments: appts.map(fromReceptionAppointment),
        }));
      })
      .catch(() => {});
  }, [token, currentUser?.role]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [currentUser]);

  // --- Authentication ---
  const login = async (email, password) => {
    try {
      const data = await apiFetch('/login', {
        method: 'POST',
        body: { email: email.trim(), password },
      });
      const user = {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        // A department's nurse head gets the Nurse Head portal; other nurses keep the Nurse portal.
        role: data.user.portal === 'HEADNURSE' ? 'headnurse' : ROLE_FROM_API[data.user.role],
        department: data.user.department || '',
        status: 'Active',
        token: data.token,
      };
      localStorage.setItem(TOKEN_KEY, data.token);
      setCurrentUser(user);
      return { ok: true, user };
    } catch (err) {
      return { ok: false, error: err.message || 'Could not sign in. Check your details and try again.' };
    }
  };

  // Demo sign-in for a department's nurse head. Needs no server, so the portal opens even when the API is down.
  const loginDemoHead = ({ name, department, email }) => {
    localStorage.removeItem(TOKEN_KEY);
    const user = {
      id: `DEMO-HEAD-${department.replace(/\W+/g, '-')}`,
      name,
      email,
      role: 'headnurse',
      department,
      status: 'Active',
    };
    setCurrentUser(user);
    return user;
  };

  const loginAsRole = (role) => {
    // Saved browser data can predate newer demo accounts, so fall back to the built-in list.
    const user =
      state.users.find((u) => u.role === role && u.status === 'Active') ||
      INITIAL_USERS.find((u) => u.role === role && u.status === 'Active');
    if (!user) return null;
    if (!state.users.some((u) => u.id === user.id)) {
      setState((prev) => ({ ...prev, users: [...prev.users, user] }));
    }
    setCurrentUser(user);
    return user;
  };

  // --- Nurse head: doctor bed requests, bed + nurse allocation, nurse assignment, nurse and head reports ---
  const requestBedFromHead = ({ patient, department, doctorName, reason }) =>
    setState((prev) => ({
      ...prev,
      headBedRequests: [
        {
          id: `HBR-${Date.now().toString().slice(-7)}`,
          patientId: patient.id,
          patientName: patient.name,
          department,
          doctorName,
          reason,
          status: 'Requested',
          bed: null,
          nurseName: null,
          requestedAt: nowLabel(),
        },
        ...(prev.headBedRequests || []),
      ],
    }));

  const allocateHeadBed = (requestId, { bed, nurseName, headName }) =>
    setState((prev) => ({
      ...prev,
      headBedRequests: (prev.headBedRequests || []).map((r) =>
        r.id === requestId ? { ...r, status: 'Allocated', bed, nurseName, allocatedBy: headName, allocatedAt: nowLabel() } : r
      ),
    }));

  const assignNurseToPatient = ({ patient, department, nurseName, headName }) =>
    setState((prev) => ({
      ...prev,
      nurseAssignments: [
        { id: `NAS-${Date.now().toString().slice(-7)}`, patientId: patient.id, patientName: patient.name, department, nurseName, assignedBy: headName, assignedAt: nowLabel() },
        ...(prev.nurseAssignments || []),
      ],
    }));

  const addNurseReport = ({ patient, department, nurseName, note, headName }) =>
    setState((prev) => ({
      ...prev,
      nurseReports: [
        { id: `NRP-${Date.now().toString().slice(-7)}`, patientId: patient.id, patientName: patient.name, department, nurseName, note, status: 'Submitted', submittedAt: nowLabel(), recordedBy: headName },
        ...(prev.nurseReports || []),
      ],
    }));

  const forwardHeadReport = ({ patient, department, doctorName, summary, sourceIds, headName }) =>
    setState((prev) => ({
      ...prev,
      nurseReports: (prev.nurseReports || []).map((r) => (sourceIds.includes(r.id) ? { ...r, status: 'Forwarded' } : r)),
      headReports: [
        { id: `HRP-${Date.now().toString().slice(-7)}`, patientId: patient.id, patientName: patient.name, department, doctorName, summary, sourceIds, headName, sentAt: nowLabel() },
        ...(prev.headReports || []),
      ],
    }));

  // --- Doctor: task for the nurse head, and the head's report back to the doctor ---
  const addHeadTask = ({ patient, department, doctorId, doctorName, task, instructions }) =>
    setState((prev) => ({
      ...prev,
      headTasks: [
        {
          id: `HT-${Date.now().toString().slice(-7)}`,
          patientId: patient.id,
          patientName: patient.name,
          department,
          doctorId,
          doctorName,
          task,
          instructions: instructions || '',
          status: 'Open',
          createdAt: nowLabel(),
          report: null,
          reportedAt: null,
        },
        ...(prev.headTasks || []),
      ],
    }));

  /** Nurse head gives a doctor's task to one nurse in the department. */
  const assignHeadTask = (taskId, { nurseName, headName }) =>
    setState((prev) => ({
      ...prev,
      headTasks: (prev.headTasks || []).map((t) =>
        t.id === taskId
          ? { ...t, assignedNurse: nurseName, assignedBy: headName, assignedAt: nowLabel() }
          : t
      ),
    }));

  const completeHeadTask = (taskId, { report, headName }) =>
    setState((prev) => {
      const task = (prev.headTasks || []).find((t) => t.id === taskId);
      if (!task) return prev;
      const sentAt = nowLabel();
      return {
        ...prev,
        headTasks: prev.headTasks.map((t) =>
          t.id === taskId ? { ...t, status: 'Reported', report, reportedAt: sentAt, reportedBy: headName } : t
        ),
        headReports: [
          {
            id: `HRP-${Date.now().toString().slice(-7)}`,
            taskId,
            patientId: task.patientId,
            patientName: task.patientName,
            department: task.department,
            doctorName: task.doctorName,
            summary: report,
            sourceIds: [],
            headName,
            sentAt,
            task: task.task,
          },
          ...(prev.headReports || []),
        ],
      };
    });

  // --- Doctor: lab requests, notifications, prescriptions and service charges ---
  const requestLabTests = (request) =>
    setState((prev) => {
      // Each requested test adds its lab charge to the patient's charges, using the hospital's TEST price.
      const labCharges = (request.tests || []).map((t) => {
        const price = labPriceFor(t.name, prev.prices);
        return {
          id: `VC-${request.id}-${t.name.replace(/\s+/g, '-')}`,
          patientId: request.patientId,
          patientName: request.patientName,
          doctorId: request.doctorId,
          doctorName: request.doctorName,
          department: request.department,
          description: `Lab: ${t.name}`,
          group: LAB_GROUP,
          qty: 1,
          unitPrice: price ?? 0,
          priceMissing: price === null,
          auto: true,
          sourceId: request.id,
          date: request.requestedAt,
        };
      });
      return {
        ...prev,
        visitCharges: [...labCharges, ...(prev.visitCharges || [])],
        labRequests: [request, ...(prev.labRequests || [])],
      notifications: [
        {
          id: `NTF-${Date.now()}`,
          role: 'lab',
          message: `${request.doctorName} requested ${request.tests.length} lab test(s) for ${request.patientName}.`,
          requestId: request.id,
          read: false,
          createdAt: request.requestedAt,
        },
        ...(prev.notifications || []),
      ],
      };
    });

  const markNotificationsRead = (predicate) =>
    setState((prev) => ({
      ...prev,
      notifications: (prev.notifications || []).map((n) => (predicate(n) ? { ...n, read: true } : n)),
    }));

  const savePrescription = (rx) =>
    setState((prev) => ({ ...prev, prescriptions: [rx, ...(prev.prescriptions || [])] }));

  const addDoctorService = (doctorId, { name, price }) => {
    const cleanName = (name || '').trim();
    const amount = Number(price);
    if (!cleanName) return 'Enter the service name.';
    if (!Number.isFinite(amount) || amount < 0) return 'Enter a valid price.';
    setState((prev) => {
      const list = (prev.doctorServices || {})[doctorId] || [];
      const entry = { id: `SVC-${Date.now()}`, name: cleanName, price: amount };
      return { ...prev, doctorServices: { ...(prev.doctorServices || {}), [doctorId]: [...list, entry] } };
    });
    return null;
  };

  /** Services the doctor gave a patient on this visit. The doctor picks each one from the department list. */
  const addVisitCharge = (charge) =>
    setState((prev) => ({ ...prev, visitCharges: [{ ...charge }, ...(prev.visitCharges || [])] }));

  const removeVisitCharge = (chargeId) =>
    setState((prev) => ({ ...prev, visitCharges: (prev.visitCharges || []).filter((c) => c.id !== chargeId) }));

  const updateDoctorService = (doctorId, serviceId, patch) =>
    setState((prev) => {
      const list = (prev.doctorServices || {})[doctorId] || [];
      return {
        ...prev,
        doctorServices: {
          ...(prev.doctorServices || {}),
          [doctorId]: list.map((svc) => (svc.id === serviceId ? { ...svc, ...patch } : svc)),
        },
      };
    });

  const removeDoctorService = (doctorId, serviceId) =>
    setState((prev) => {
      const list = (prev.doctorServices || {})[doctorId] || [];
      return {
        ...prev,
        doctorServices: { ...(prev.doctorServices || {}), [doctorId]: list.filter((svc) => svc.id !== serviceId) },
      };
    });

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setCurrentUser(null);
  };

  const resetDemoData = () => {
    const fresh = getDefaultState();
    setState(fresh);
    if (currentUser) {
      const matching = fresh.users.find((u) => u.role === currentUser.role) || null;
      setCurrentUser(matching);
    }
  };

  // --- Admin Actions ---
  /** Creates the account in the database, then adds it to the screen. Throws on failure. */
  const addUser = async (payload) => {
    const dept = state.departments.find((d) => d.name === payload.department);
    const created = await createUser(token, {
      name: payload.name,
      email: payload.email,
      password: payload.password,
      role: ROLE_TO_API[payload.role],
      department_id: dept?.id ?? null,
      specialization: payload.specialization ?? null,
    });
    const user = fromApiUser(created);
    setState((prev) => ({ ...prev, users: [...prev.users, user] }));
    return user;
  };

  /** Activates or deactivates the account in the database, then updates the screen. */
  const toggleUserStatus = async (userId) => {
    const user = state.users.find((u) => u.id === userId);
    if (!user) return;
    const updated = await updateUser(token, userId, { is_active: user.status !== 'Active' });
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? fromApiUser(updated) : u)),
    }));
  };

  /** Creates the department in the database, then adds it to the screen. Throws on failure. */
  const addDepartment = async (dept) => {
    const created = await apiFetch('/departments', {
      method: 'POST',
      body: { name: dept.name },
      token,
    });
    const newDept = {
      id: created.department_id,
      name: created.name,
      head: '',
      floor: '',
      activeBeds: 0,
      occupiedBeds: 0,
    };
    setState((prev) => ({ ...prev, departments: [...prev.departments, newDept] }));
    return newDept;
  };

  const addMedicine = (med) => {
    const id = `MED-${String(state.pharmacy.length + 1).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      pharmacy: [{ id, ...med }, ...prev.pharmacy],
    }));
  };

  const restockMedicine = (medId, amount) => {
    setState((prev) => ({
      ...prev,
      pharmacy: prev.pharmacy.map((m) =>
        m.id === medId ? { ...m, stock: m.stock + Number(amount) } : m
      ),
    }));
  };

  // --- Beds (database) ---
  const actorName = () => currentUser?.name || 'System';
  const nowLabel = () =>
    new Date().toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  const logEntry = (bed, action, detail = '') => ({
    id: `BLG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    bedId: bed.id,
    room: bed.room,
    action,
    detail,
    by: actorName(),
    time: nowLabel(),
  });
  const addBedLog = (entry) =>
    setState((prev) => ({ ...prev, bedLog: [entry, ...(prev.bedLog || [])] }));

  /** Reloads every bed from the database into the screen. */
  const reloadBeds = async () => {
    const rows = await apiFetch('/beds', { token });
    setState((prev) => ({ ...prev, beds: rows.map(fromApiBed) }));
  };

  /** Bed charge for a stay on this device: each started day counts, with a minimum of one day. */
  const stayBilling = (stay, endIso) => {
    const ms = new Date(endIso) - new Date(stay.admittedAt);
    const days = Math.max(1, Math.ceil(ms / 86400000));
    return { days, amount: days * Number(stay.dailyRate || 0) };
  };

  /** Used by the patient's stay screen. */
  const stayCharges = (stay, nowIso = new Date().toISOString()) => stayBilling(stay, nowIso);

  /**
   * Sets a bed's status in the database. An occupied bed must be discharged, not changed here.
   * Throws with a readable message on failure.
   */
  const updateBedStatus = async (bedId, status) => {
    const apiStatus = BED_STATUS_TO_API[status];
    const bed = state.beds.find((b) => b.id === bedId);
    if (!apiStatus || !bed) throw new Error('Choose a valid bed status.');
    if (bed.status === status) return;
    if (status === 'Occupied') throw new Error('Admit a patient to a bed to make it occupied.');
    if (bed.status === 'Occupied') throw new Error('Discharge the patient before changing this bed.');

    if (!token) {
      setState((prev) => ({ ...prev, beds: prev.beds.map((b) => (b.id === bedId ? { ...b, status } : b)) }));
      addBedLog(logEntry(bed, `Status set to ${status}`));
      return;
    }
    await apiFetch(`/beds/${bedId}/status`, { method: 'PATCH', body: { status: apiStatus }, token });
    setState((prev) => ({
      ...prev,
      beds: prev.beds.map((b) => (b.id === bedId ? { ...b, status } : b)),
    }));
    addBedLog(logEntry(bed, `Status set to ${status}`));
  };

  /**
   * Admits a patient to a free bed in the database. Throws with the server's message on failure.
   * Admission notes are not stored yet; the database has no column for them.
   */
  const allocateBed = async ({ bedId, patientId, notes = '' }) => {
    const bed = state.beds.find((b) => b.id === bedId);
    const patient = (state.nursePatients || []).find((p) => String(p.patientId) === String(patientId));
    if (!bed || !patient) throw new Error('Choose a patient and an available bed.');

    if (!token) {
      setState((prev) => ({
        ...prev,
        beds: prev.beds.map((b) =>
          b.id === bedId
            ? { ...b, status: 'Occupied', patientId: patient.patientId, patientName: patient.name, admittedAt: nowLabel(), allocatedBy: actorName(), notes }
            : b
        ),
      }));
      addBedLog(logEntry(bed, 'Allocated', patient.name));
      return true;
    }

    await apiFetch(`/beds/${bedId}/allocate`, {
      method: 'POST',
      body: { patient_id: patient.patientId },
      token,
    });
    await reloadBeds();
    addBedLog(logEntry(bed, 'Allocated', patient.name));
    return true;
  };

  /**
   * Discharges the patient in the database. The server works out the bed charge and adds it
   * to a new invoice. Returns { totalAmount, days, invoiceId }, or null if the bed is not occupied.
   */
  const releaseBed = async (bedId) => {
    const bed = state.beds.find((b) => b.id === bedId);
    if (!bed || bed.status !== 'Occupied') return null;

    if (!token) {
      // Demo mode has no billing system, so no charge is raised. The bed goes to cleaning.
      setState((prev) => ({
        ...prev,
        beds: prev.beds.map((b) =>
          b.id === bedId ? { ...b, status: 'Cleaning', patientId: null, patientName: null, admittedAt: null, allocatedBy: null, notes: '' } : b
        ),
      }));
      addBedLog(logEntry(bed, 'Discharged', bed.patientName || ''));
      return { totalAmount: 0, days: 0, invoiceId: null };
    }

    const result = await apiFetch(`/beds/${bedId}/discharge`, { method: 'POST', token });
    await reloadBeds();
    addBedLog(logEntry(bed, 'Discharged', bed.patientName || ''));
    return {
      totalAmount: Number(result.amount),
      days: result.days,
      invoiceId: result.invoice_id,
    };
  };

  /** Adds beds to a ward in the database. Throws with the server's message on failure. */
  const addBeds = async ({
    departmentId,
    ward,
    prefix = '',
    start = 1,
    count = 1,
    type = 'General',
    dailyRate = 0,
  }) => {
    const created = await apiFetch('/admin/beds', {
      method: 'POST',
      body: {
        department_id: Number(departmentId),
        ward_name: (ward || '').trim(),
        prefix: (prefix || '').trim(),
        start: Number(start) || 1,
        count: Number(count) || 1,
        bed_type: type,
        daily_rate: Number(dailyRate) || 0,
      },
      token,
    });
    await reloadBeds();
    return created;
  };

  // --- Duty rosters (doctor assigns nurse work times) ---
  const saveRoster = ({ nurseId, date, start, end, ward, instructions = '' }) => {
    if (!nurseId || !date || !start || !end) return 'Choose a nurse, date and shift times.';
    if (start >= end) return 'The shift must end after it starts.';
    const roster = {
      id: `ROS-${Date.now()}`,
      nurseId,
      date,
      start,
      end,
      ward: ward.trim() || 'Unassigned',
      instructions: instructions.trim(),
      createdBy: actorName(),
    };
    setState((prev) => ({ ...prev, rosters: [roster, ...(prev.rosters || [])] }));
    return null;
  };

  const deleteRoster = (rosterId) => {
    setState((prev) => ({ ...prev, rosters: prev.rosters.filter((r) => r.id !== rosterId) }));
  };

  // --- Appointments ---
  const bookAppointment = ({ patientId, doctorId, date, time, visitType = 'OPD', reason, status = 'Requested' }) => {
    const patient = state.users.find((u) => u.id === patientId);
    const doctor = state.users.find((u) => u.id === doctorId);
    if (!patient || !doctor) return null;
    if (bookingProblem(state.appointments, doctorId, date, time)) return null;

    const newApt = {
      id: `APT-2026-${101 + state.appointments.length}`,
      patientId: patient.id,
      patientName: patient.name,
      doctorId: doctor.id,
      doctorName: doctor.name,
      department: doctor.department || 'General Medicine',
      date,
      time,
      visitType,
      reason,
      status,
      urgency: 'Routine',
      triageNote: '',
      preTests: [],
    };
    setState((prev) => ({ ...prev, appointments: [newApt, ...prev.appointments] }));
    return newApt;
  };

  /** Books a visit in the database for the signed-in patient. Throws with the server's message on failure. */
  const bookPatientAppointment = async ({ doctorId, date, time, reason }) => {
    const created = await apiFetch('/appointments', {
      method: 'POST',
      body: {
        doctor_id: Number(doctorId),
        slot_start: `${date} ${to24Time(time)}`,
        reason: reason?.trim() || null,
      },
      token,
    });
    // A new request waits for the Physician Assistant until it is confirmed.
    const apt = { ...fromApiAppointment(created, state.doctors, currentUser.id), reason: reason || '', status: 'Requested' };
    setState((prev) => ({ ...prev, appointments: [apt, ...prev.appointments] }));
    return apt;
  };

  /** Cancels one of the signed-in patient's appointments in the database. Throws on failure. */
  const cancelPatientAppointment = async (aptId) => {
    const updated = await apiFetch(`/appointments/${aptId}/cancel`, { method: 'PATCH', token });
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === aptId ? { ...a, status: APPT_STATUS_FROM_API[updated.status] ?? 'Cancelled' } : a
      ),
    }));
  };

  /** Saves the consultation and its prescriptions, then marks the appointment completed. Throws on failure. */
  const completeConsultation = async ({ appointmentId, diagnosis, clinicalNotes, prescriptions }) => {
    const consultation = await apiFetch('/consultations', {
      method: 'POST',
      body: {
        appointment_id: Number(appointmentId),
        notes: clinicalNotes?.trim() || 'No notes recorded.',
        diagnosis: diagnosis.trim(),
      },
      token,
    });

    for (const rx of prescriptions) {
      await apiFetch(`/consultations/${consultation.consultation_id}/prescriptions`, {
        method: 'POST',
        body: {
          medicine: rx.medicine.trim(),
          dosage: rx.dosage.trim(),
          frequency: rx.frequency.trim(),
          duration: rx.duration.trim(),
        },
        token,
      });
    }

    await apiFetch(`/doctor/appointments/${appointmentId}/complete`, { method: 'PATCH', token });

    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        String(a.id) === String(appointmentId) ? { ...a, status: 'Completed' } : a
      ),
    }));
    return consultation;
  };

  // --- Reception desk (RECEPTIONIST role) ---
  const refreshReceptionAppointments = async () => {
    const appts = await listReceptionAppointments(token);
    setState((prev) => ({ ...prev, appointments: appts.map(fromReceptionAppointment) }));
  };

  /** Books a walk-in visit in the database. Throws with the server's message on failure. */
  const bookWalkIn = async ({ patientId, doctorId, date, time, reason }) => {
    const created = await bookWalkInAppointment(token, {
      patient_id: Number(patientId),
      doctor_id: Number(doctorId),
      slot_start: `${date} ${to24Time(time)}`,
      reason: reason?.trim() || null,
    });
    await refreshReceptionAppointments();
    return created;
  };

  /** Records check-in in the database, then updates the screen. Throws on failure. */
  const checkInPatient = async (appointmentId) => {
    await checkInAppointment(token, appointmentId);
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status: 'Checked-In' } : a
      ),
    }));
  };

  /** Creates the login account and the patient record together. Throws with the server's message on failure. */
  const registerPatient = async ({ name, email, password, phone, dateOfBirth, gender, address }) => {
    const created = await registerReceptionPatient(token, {
      full_name: name.trim(),
      email: email.trim(),
      password,
      phone: phone.trim(),
      date_of_birth: dateOfBirth,
      gender,
      address: address?.trim() || null,
    });
    setState((prev) => ({
      ...prev,
      receptionPatients: [
        ...(prev.receptionPatients || []),
        {
          patientId: created.patient_id,
          userId: created.user_id,
          name: created.full_name,
          phone: created.phone || '',
        },
      ],
    }));
    return created;
  };

  // --- Billing (database) ---
  const replaceBill = (updated) =>
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => (b.invoiceId === updated.invoice_id ? fromApiBill(updated) : b)),
    }));

  /** Creates an invoice from price-list items. Throws with the server's message on failure. */
  const createBill = async ({ patientId, items }) => {
    const created = await createReceptionInvoice(token, {
      patient_id: Number(patientId),
      items: items.map((i) => ({
        service_price_id: Number(i.servicePriceId),
        quantity: Number(i.quantity),
      })),
    });
    setState((prev) => ({ ...prev, bills: [fromApiBill(created), ...prev.bills] }));
    return created;
  };

  /** Records cash taken at the desk, with change. Throws with the server's message on failure. */
  const collectCash = async (invoiceId, amountTendered) => {
    const updated = await payInvoiceCash(token, invoiceId, Number(amountTendered));
    replaceBill(updated);
    return updated;
  };

  /** Patient submits a UPI or bank reference. The bill then waits for the desk. Throws on failure. */
  const submitOnlineBillRef = async ({ invoiceId, paymentMethod, transactionRef }) => {
    const updated = await submitOnlineBillRefApi(token, invoiceId, {
      method: paymentMethod,
      reference: transactionRef,
    });
    replaceBill(updated);
    return updated;
  };

  /** Desk confirms an online reference. Throws on failure. */
  const verifyOnlinePayment = async (bill) => {
    const updated = await verifyOnlinePaymentRef(token, bill.pendingPaymentId);
    replaceBill(updated);
    return updated;
  };

  /** Desk rejects an online reference; the bill goes back to unpaid. Throws on failure. */
  const rejectOnlinePayment = async (bill) => {
    const updated = await rejectOnlinePaymentRef(token, bill.pendingPaymentId);
    replaceBill(updated);
    return updated;
  };

  // --- Physician Assistant: triage, first-come approval, offers and patient responses ---
  const paStamp = () => Date.now() + Math.floor(Math.random() * 1000);
  const paAuditLine = (action, detail, actor) => ({ id: `AUD-${paStamp()}`, at: nowLabel(), actor, action, detail });
  const paNoticeLine = (patientId, appointmentId, text) => ({ id: `NTF-${paStamp()}`, patientId, appointmentId, text, at: nowLabel() });
  const CONFIRMED = ['Scheduled', 'Checked-In', 'In Consultation', 'Completed'];
  const PENDING = ['Requested', 'Awaiting Patient', 'Patient Declined'];

  /** Approves a request. Returns an error message if the slot cannot be given, otherwise null. */
  const paApprove = (aptId, paName, triage = {}) => {
    const apt = state.appointments.find((a) => a.id === aptId);
    if (!apt) return 'Appointment not found.';
    const holder = state.appointments.find(
      (a) => a.id !== aptId && a.doctorId === apt.doctorId && a.date === apt.date && a.time === apt.time && CONFIRMED.includes(a.status)
    );
    if (holder) {
      return `This slot is already booked for ${holder.patientName}. Offer ${apt.patientName} a new free slot instead.`;
    }
    const earlier = state.appointments.find(
      (a) =>
        a.id !== aptId && a.doctorId === apt.doctorId && a.date === apt.date && a.time === apt.time &&
        PENDING.includes(a.status) && (a.requestedAt || 0) < (apt.requestedAt || 0)
    );
    if (earlier) {
      return `${earlier.patientName} asked for this slot first. Approve that request first (first come, first served).`;
    }
    const tests = [];
    const urgency = triage.urgency ?? apt.urgency ?? 'Routine';
    const note = triage.triageNote ?? apt.triageNote ?? '';
    const text =
      `Your appointment with ${apt.doctorName} on ${apt.date} at ${apt.time} is confirmed.` +
      (tests.length ? ` Before your visit please complete: ${tests.join(', ')}.` : '') +
      ' Please arrive 15 minutes early.';
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === aptId ? { ...a, status: 'Scheduled', approvedBy: paName, urgency, triageNote: note, preTests: tests, proposals: [] } : a
      ),
      paAudit: [
        paAuditLine('Approved', `Approved by PA ${paName} on behalf of ${apt.doctorName}: ${apt.patientName}, ${apt.date} ${apt.time}`, paName),
        ...(prev.paAudit || []),
      ],
      notifications: [paNoticeLine(apt.patientId, aptId, text), ...(prev.notifications || [])],
    }));
    return null;
  };

  /**
   * Offers the patient other slots, with the same doctor or another doctor.
   * proposals: [{ doctorId, doctorName, date, time }]. The patient chooses one.
   */
  const paOfferSlots = (aptId, paName, { reason, message, proposals }) => {
    const apt = state.appointments.find((a) => a.id === aptId);
    if (!apt || !proposals.length) return;
    const list = proposals.map((p, i) => ({ ...p, id: `PRP-${paStamp()}-${i}` }));
    const options = list.map((p) => `${p.doctorName}, ${p.date} at ${p.time}`).join('; ');
    const text = `${message} Options: ${options}.`;
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === aptId ? { ...a, status: 'Awaiting Patient', proposals: list, offerMessage: message, offerReason: reason } : a
      ),
      paAudit: [
        paAuditLine('Offer sent', `${apt.patientName}, ${apt.doctorName}: ${reason} Offered ${options}. Message: ${message}`, paName),
        ...(prev.paAudit || []),
      ],
      notifications: [paNoticeLine(apt.patientId, aptId, text), ...(prev.notifications || [])],
    }));
  };

  /** The patient accepts one offered slot (proposalId) or declines all of them (accept = false). */
  const patientRespond = (aptId, proposalId, accept, patientName) => {
    const apt = state.appointments.find((a) => a.id === aptId);
    if (!apt) return;
    if (!accept) {
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === aptId ? { ...a, status: 'Patient Declined' } : a)),
        paAudit: [paAuditLine('Offer declined', `${patientName} declined the offered slots for ${apt.doctorName}`, `Patient ${patientName}`), ...(prev.paAudit || [])],
        notifications: [paNoticeLine(apt.patientId, aptId, 'Your choice has been recorded. The PA will contact you about other options.'), ...(prev.notifications || [])],
      }));
      return;
    }
    const pick = (apt.proposals || []).find((p) => p.id === proposalId);
    if (!pick) return;
    const doctor = state.users.find((u) => u.id === pick.doctorId);
    const text = `Confirmed: ${pick.doctorName} on ${pick.date} at ${pick.time}.`;
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === aptId
          ? {
              ...a,
              status: 'Scheduled',
              doctorId: pick.doctorId,
              doctorName: pick.doctorName,
              department: doctor?.department || a.department,
              date: pick.date,
              time: pick.time,
              proposals: [],
              offerMessage: undefined,
              offerReason: undefined,
            }
          : a
      ),
      paAudit: [
        paAuditLine('Offer accepted', `${patientName} accepted ${pick.doctorName}, ${pick.date} at ${pick.time} (was ${apt.doctorName}, ${apt.date} ${apt.time})`, `Patient ${patientName}`),
        ...(prev.paAudit || []),
      ],
      notifications: [paNoticeLine(apt.patientId, aptId, text), ...(prev.notifications || [])],
    }));
  };

  /** Declines a request with a reason, and optionally redirects the patient. */
  const paReject = (aptId, paName, reason, redirectTo = 'None') => {
    const apt = state.appointments.find((a) => a.id === aptId);
    if (!apt) return;
    const redirect = redirectTo && redirectTo !== 'None' ? ` You can try ${redirectTo} instead.` : '';
    const text = `Your appointment request with ${apt.doctorName} could not be booked. Reason: ${reason}.${redirect}`;
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === aptId ? { ...a, status: 'Rejected', rejectReason: reason, redirectTo } : a
      ),
      paAudit: [
        paAuditLine('Rejected', `${apt.patientName} with ${apt.doctorName}: ${reason}${redirectTo !== 'None' ? ` (redirected to ${redirectTo})` : ''}`, paName),
        ...(prev.paAudit || []),
      ],
      notifications: [paNoticeLine(apt.patientId, aptId, text), ...(prev.notifications || [])],
    }));
  };

  const updateAppointmentStatus = (aptId, status) => {
    setState((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) => (a.id === aptId ? { ...a, status } : a)),
    }));
  };

  // --- Doctor Consultation & Prescriptions ---
  const saveConsultationAndPrescription = ({
    appointmentId,
    patientId,
    doctor,
    visitType,
    diagnosis,
    clinicalNotes,
    prescriptions,
  }) => {
    const patient = state.users.find((u) => u.id === patientId);
    if (!patient) return null;

    const record = {
      id: `REC-${501 + state.medicalRecords.length}`,
      patientId: patient.id,
      patientName: patient.name,
      doctorId: doctor.id,
      doctorName: doctor.name,
      department: doctor.department || 'General Medicine',
      date: new Date().toISOString().slice(0, 10),
      visitType,
      diagnosis,
      clinicalNotes,
      prescriptions,
    };

    setState((prev) => ({
      ...prev,
      medicalRecords: [record, ...prev.medicalRecords],
      appointments: prev.appointments.map((a) =>
        a.id === appointmentId ? { ...a, status: 'Completed' } : a
      ),
    }));
    return record;
  };

  // --- Nurse Vitals & Activities ---
  const recordVitals = ({
    patientId,
    recordedBy,
    bp,
    heartRate,
    weight,
    temperature,
    spo2,
    respRate,
    bloodSugar,
    notes,
  }) => {
    const patient = state.users.find((u) => u.id === patientId);
    if (!patient) return null;

    const alertLevel = evaluateVitalsAlert({ heartRate, spo2, temperature, bp });
    const now = new Date();
    const timeLabel = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateLabel = now.toISOString().slice(0, 10);

    const entry = {
      id: `VIT-${901 + state.vitals.length}`,
      patientId: patient.id,
      patientName: patient.name,
      recordedBy,
      timestamp: `${dateLabel} ${timeLabel}`,
      bp,
      heartRate: Number(heartRate),
      weight: weight === '' || weight === undefined ? null : Number(weight),
      temperature: Number(temperature),
      spo2: Number(spo2),
      respRate: Number(respRate),
      bloodSugar: Number(bloodSugar),
      alertLevel,
      notes,
    };

    setState((prev) => ({ ...prev, vitals: [entry, ...prev.vitals] }));
    return entry;
  };

  const addNursingNote = ({ patientId, nurseName, type, note }) => {
    const patient = state.users.find((u) => u.id === patientId);
    if (!patient) return null;

    const activity = {
      id: `NRS-${301 + state.nursingActivities.length}`,
      patientId: patient.id,
      patientName: patient.name,
      nurseName,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type,
      note,
      completed: false,
    };

    setState((prev) => ({
      ...prev,
      nursingActivities: [activity, ...prev.nursingActivities],
    }));
    return activity;
  };

  const toggleCareTask = (taskId) => {
    setState((prev) => ({
      ...prev,
      nursingActivities: prev.nursingActivities.map((t) =>
        t.id === taskId ? { ...t, completed: !t.completed } : t
      ),
    }));
  };

  // --- Patient-uploaded old records (photos) ---
  /** Saves uploaded record photos. Returns an error message, or null on success. */
  const addPatientUpload = ({ patientId, patientName, note, images }) => {
    const incoming = images.reduce((n, src) => n + src.length, 0);
    const stored = (localStorage.getItem(STORAGE_KEY) || '').length;
    if (stored + incoming > 4500000) {
      return 'There is not enough storage left in this browser for these photos. Use smaller photos or fewer at a time.';
    }
    const upload = {
      id: `UPL-${Date.now()}`,
      patientId,
      patientName,
      note,
      images,
      uploadedAt: nowLabel(),
    };
    setState((prev) => ({ ...prev, patientUploads: [upload, ...(prev.patientUploads || [])] }));
    return null;
  };

  // --- Doctor assigns care tasks; nurse works them and reports back ---
  /** Doctor assigns a care task to a named nurse. Returns an error message, or null. */
  const assignCareTask = ({ patientId, nurseId, type, instructions, assignedBy }) => {
    const patient = state.users.find((u) => u.id === patientId && u.role === 'patient');
    const nurse = state.users.find((u) => u.id === nurseId && u.role === 'nurse');
    if (!patient) return 'Choose a patient.';
    if (!nurse) return 'Choose a nurse.';
    if (!instructions || !instructions.trim()) return 'Write the instructions for the nurse.';
    const task = {
      id: `NRS-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.name,
      nurseId: nurse.id,
      nurseName: nurse.name,
      assignedBy,
      doctorName: assignedBy,
      time: nowLabel(),
      type,
      note: instructions.trim(),
      completed: false,
      status: 'Assigned',
      report: '',
      bedDecision: '',
      reportedAt: null,
    };
    setState((prev) => ({ ...prev, nursingActivities: [task, ...prev.nursingActivities] }));
    return null;
  };

  const startCareTask = (taskId) => {
    setState((prev) => ({
      ...prev,
      nursingActivities: prev.nursingActivities.map((t) => (t.id === taskId ? { ...t, status: 'In progress' } : t)),
    }));
  };

  /** Nurse sends the completed task back to the doctor, with a bed decision. */
  const submitNurseReport = (taskId, { report }) => {
    setState((prev) => ({
      ...prev,
      nursingActivities: prev.nursingActivities.map((t) =>
        t.id === taskId
          ? { ...t, completed: true, status: 'Reported', report: report.trim(), reportedAt: nowLabel() }
          : t
      ),
    }));
  };

  /**
   * Doctor records the bed decision after reading the nurse's report.
   * "Assign a bed" creates a pending bed request for the nurse on that task.
   * The request stays open until a bed is allocated to that patient.
   */
  const setCareBedDecision = (taskId, decision) => {
    setState((prev) => ({
      ...prev,
      nursingActivities: prev.nursingActivities.map((t) =>
        t.id === taskId
          ? {
              ...t,
              bedDecision: decision,
              bedDecisionBy: actorName(),
              bedDecisionAt: nowLabel(),
              bedAssignedAt: null,
              bedAssignedBy: null,
              bedAssignedBed: null,
            }
          : t
      ),
    }));
  };

  /** Bed requests waiting for a nurse to allocate a bed. Optionally limited to one nurse. */
  const getPendingBedRequests = (nurseId = null) =>
    state.nursingActivities.filter(
      (t) =>
        t.bedDecision === 'Assign a bed' &&
        !t.bedAssignedAt &&
        (nurseId === null || t.nurseId === nurseId)
    );

  // --- Receptionist Billing, Online & Offline Payments (local, replaced by the API above) ---
  const createInvoice = ({ patientId, visitType, items }) => {
    const patient = state.users.find((u) => u.id === patientId);
    if (!patient) return null;

    const totalAmount = items.reduce(
      (sum, item) => sum + Number(item.qty) * Number(item.unitPrice),
      0
    );

    const invoice = {
      id: `INV-2026-${8801 + state.bills.length}`,
      patientId: patient.id,
      patientName: patient.name,
      date: new Date().toISOString().slice(0, 10),
      visitType,
      items,
      totalAmount,
      status: 'Unpaid',
      paymentChannel: null,
      paymentMethod: null,
      transactionRef: null,
      submittedByPatient: false,
      handledBy: null,
      paidAt: null,
    };

    setState((prev) => ({ ...prev, bills: [invoice, ...prev.bills] }));
    return invoice;
  };

  const recordPayment = ({
    billId,
    paymentChannel, // 'Online' | 'Offline'
    paymentMethod, // 'UPI Transfer' | 'NetBanking / NEFT' | 'Cash (Desk)' | 'Card POS Terminal'
    transactionRef,
    handledBy,
  }) => {
    const timestamp = `${new Date().toISOString().slice(0, 10)} ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) =>
        b.id === billId
          ? {
              ...b,
              status: 'Paid',
              paymentChannel,
              paymentMethod,
              transactionRef: transactionRef || `${paymentChannel.toUpperCase()}-${b.id.slice(-4)}`,
              handledBy,
              paidAt: timestamp,
            }
          : b
      ),
    }));
  };

  const submitOnlinePaymentRef = ({ billId, paymentMethod, transactionRef }) => {
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) =>
        b.id === billId
          ? {
              ...b,
              status: 'Pending Verification',
              paymentChannel: 'Online',
              paymentMethod,
              transactionRef,
              submittedByPatient: true,
              handledBy: 'Awaiting Receptionist Verification',
            }
          : b
      ),
    }));
  };

  // --- AI Clinical Copilot Insights Generator ---
  const getRoleInsights = (user) => {
    if (!user) return [];
    const pendingVerify = state.bills.filter((b) => b.status === 'Pending Verification');
    const unpaidBills = state.bills.filter((b) => b.status === 'Unpaid');
    const criticalOrWarnVitals = state.vitals.filter((v) => v.alertLevel !== 'Normal');
    const lowStockMeds = state.pharmacy.filter((m) => m.stock <= m.minStock);

    switch (user.role) {
      case 'admin':
        return [
          {
            level: lowStockMeds.length > 0 ? 'warning' : 'normal',
            title: `${lowStockMeds.length} Low-Stock Pharmacy Alerts`,
            detail: lowStockMeds.map((m) => `${m.name} (${m.stock} left)`).join(', ') || 'All stock levels healthy.',
            tab: 'pharmacy',
          },
          {
            level: pendingVerify.length > 0 ? 'info' : 'normal',
            title: `${pendingVerify.length} Online Payments Awaiting Desk Verification`,
            detail: `₹${unpaidBills.reduce((s, b) => s + b.totalAmount, 0).toLocaleString()} total outstanding across ${unpaidBills.length} unpaid bills.`,
            tab: 'billing',
          },
          {
            level: 'info',
            title: 'Hospital Bed & Staff Telemetry',
            detail: `${state.users.filter((u) => u.status === 'Active').length} active accounts across ${state.departments.length} departments.`,
            tab: 'staff',
          },
        ];
      case 'doctor': {
        const myQueue = state.appointments.filter(
          (a) => a.doctorId === user.id && a.status !== 'Completed' && a.status !== 'Cancelled'
        );
        return [
          {
            level: 'info',
            title: `${myQueue.length} Active Patients in Your Queue`,
            detail: myQueue.map((a) => `${a.patientName} (${a.visitType})`).join(' • ') || 'Queue cleared for today.',
            tab: 'queue',
          },
          {
            level: criticalOrWarnVitals.length > 0 ? 'warning' : 'normal',
            title: `${criticalOrWarnVitals.length} Elevated Vital Readings Flagged`,
            detail: criticalOrWarnVitals[0]
              ? `${criticalOrWarnVitals[0].patientName}: BP ${criticalOrWarnVitals[0].bp}, SpO2 ${criticalOrWarnVitals[0].spo2}%`
              : 'All recent patient vitals within normal bounds.',
            tab: 'records',
          },
        ];
      }
      case 'headnurse':
      case 'nurse': {
        const openTasks = state.nursingActivities.filter((t) => !t.completed);
        return [
          {
            level: criticalOrWarnVitals.length > 0 ? 'warning' : 'normal',
            title: `${criticalOrWarnVitals.length} Patients Require Vital Re-check`,
            detail: criticalOrWarnVitals.map((v) => `${v.patientName} (${v.alertLevel})`).join(', ') || 'No abnormal readings.',
            tab: 'vitals',
          },
          {
            level: 'info',
            title: `${openTasks.length} Pending Nursing Care Tasks`,
            detail: openTasks[0] ? `Next: ${openTasks[0].patientName} — ${openTasks[0].type}` : 'All shift tasks completed.',
            tab: 'care',
          },
        ];
      }
      case 'receptionist':
        return [
          {
            level: pendingVerify.length > 0 ? 'warning' : 'normal',
            title: `${pendingVerify.length} Online UTR / UPI Reference(s) to Verify`,
            detail: pendingVerify[0]
              ? `${pendingVerify[0].patientName} submitted ${pendingVerify[0].transactionRef} (₹${pendingVerify[0].totalAmount})`
              : 'No pending online payment verifications.',
            tab: 'billing',
          },
          {
            level: 'info',
            title: `${unpaidBills.length} Unpaid Invoices Ready for Cash / Card / Online Settlement`,
            detail: `Total receivable: ₹${unpaidBills.reduce((s, b) => s + b.totalAmount, 0).toLocaleString()}`,
            tab: 'billing',
          },
          {
            level: 'info',
            title: `${state.appointments.filter((a) => a.status === 'Scheduled').length} Scheduled Arrivals Pending Check-In`,
            detail: 'Check in arriving patients to route them to the doctor queue.',
            tab: 'desk',
          },
        ];
      case 'patient': {
        // Bills are loaded from the database for the signed-in patient only.
        const myBills = state.bills.filter((b) => b.status !== 'Paid');
        const myApts = state.appointments.filter(
          (a) => a.patientId === user.id && a.status !== 'Completed'
        );
        return [
          {
            level: myBills.length > 0 ? 'warning' : 'normal',
            title: `${myBills.length} Open Bill(s) on Your Account`,
            detail:
              myBills.length > 0
                ? 'Pay offline at Reception Desk or submit your UPI/Online transaction ref for instant verification.'
                : 'All hospital bills are settled.',
            tab: 'bills',
          },
          {
            level: 'info',
            title: `${myApts.length} Upcoming / Active Appointment(s)`,
            detail: myApts[0] ? `${myApts[0].doctorName} on ${myApts[0].date} at ${myApts[0].time}` : 'Book a consultation anytime.',
            tab: 'appointments',
          },
        ];
      }
      default:
        return [];
    }
  };

  return (
    <HMSContext.Provider
      value={{
        state,
        currentUser,
        login,
        loginAsRole,
        loginDemoHead,
        logout,
        resetDemoData,
        addUser,
        toggleUserStatus,
        addDepartment,
        addMedicine,
        restockMedicine,
        updateBedStatus,
        allocateBed,
        releaseBed,
        stayCharges,
        addBeds,
        saveRoster,
        deleteRoster,
        bookAppointment,
        bookPatientAppointment,
        cancelPatientAppointment,
        bookWalkIn,
        checkInPatient,
        registerPatient,
        completeConsultation,
        updateAppointmentStatus,
        paApprove,
        paOfferSlots,
        patientRespond,
        paReject,
        saveConsultationAndPrescription,
        recordVitals,
        addNursingNote,
        toggleCareTask,
        assignCareTask,
        addPatientUpload,
        startCareTask,
        submitNurseReport,
        setCareBedDecision,
        getPendingBedRequests,
        requestBedFromHead,
        allocateHeadBed,
        assignNurseToPatient,
        assignHeadTask,
        addNurseReport,
        forwardHeadReport,
        addHeadTask,
        completeHeadTask,
        requestLabTests,
        markNotificationsRead,
        savePrescription,
        addDoctorService,
        addVisitCharge,
        removeVisitCharge,
        updateDoctorService,
        removeDoctorService,
        createBill,
        collectCash,
        submitOnlineBillRef,
        verifyOnlinePayment,
        rejectOnlinePayment,
        createInvoice,
        recordPayment,
        submitOnlinePaymentRef,
        getRoleInsights,
      }}
    >
      {children}
    </HMSContext.Provider>
  );
}

export function useHMS() {
  const ctx = useContext(HMSContext);
  if (!ctx) throw new Error('useHMS must be used within HMSProvider');
  return ctx;
}