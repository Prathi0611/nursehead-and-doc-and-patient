const API = '/api';

export async function apiFetch(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.errors = data?.errors || {};
    throw error;
  }
  return data;
}

// Backend role names mapped to the frontend's role names.
export const ROLE_FROM_API = {
  MANAGEMENT: 'admin',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  PATIENT: 'patient',
  RECEPTIONIST: 'receptionist',
};

// Frontend role names mapped to the backend's role names.
export const ROLE_TO_API = {
  admin: 'MANAGEMENT',
  doctor: 'DOCTOR',
  nurse: 'NURSE',
  patient: 'PATIENT',
  receptionist: 'RECEPTIONIST',
};

export const listUsers = (token) =>
  apiFetch('/users', { token });

export const createUser = (token, data) =>
  apiFetch('/users', { method: 'POST', body: data, token });

export const updateUser = (token, id, data) =>
  apiFetch(`/users/${id}`, { method: 'PATCH', body: data, token });

// Reception desk endpoints (RECEPTIONIST role).
export const listReceptionPatients = (token) =>
  apiFetch('/reception/patients', { token });

export const registerReceptionPatient = (token, data) =>
  apiFetch('/reception/patients', { method: 'POST', body: data, token });

export const listReceptionAppointments = (token) =>
  apiFetch('/reception/appointments', { token });

export const bookWalkInAppointment = (token, data) =>
  apiFetch('/reception/appointments', { method: 'POST', body: data, token });

export const checkInAppointment = (token, appointmentId) =>
  apiFetch(`/reception/appointments/${appointmentId}/check-in`, { method: 'PATCH', token });

// Price list (read by staff who raise bills).
export const listPrices = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/prices', { token });
// Billing: desk side.
export const listReceptionInvoices = (token) =>
  apiFetch('/reception/invoices', { token });

export const createReceptionInvoice = (token, data) =>
  apiFetch('/reception/invoices', { method: 'POST', body: data, token });

export const payInvoiceCash = (token, invoiceId, amountTendered) =>
  apiFetch(`/reception/invoices/${invoiceId}/cash`, {
    method: 'POST',
    body: { amount_tendered: amountTendered },
    token,
  });

export const verifyOnlinePaymentRef = (token, paymentId) =>
  apiFetch(`/reception/payments/${paymentId}/verify`, { method: 'PATCH', token });

export const rejectOnlinePaymentRef = (token, paymentId) =>
  apiFetch(`/reception/payments/${paymentId}/reject`, { method: 'PATCH', token });

// Billing: patient side.
export const listMyBills = (token) =>
  apiFetch('/my-bills', { token });

export const submitOnlineBillRef = (token, invoiceId, data) =>
  apiFetch(`/my-bills/${invoiceId}/online-payment`, { method: 'POST', body: data, token });
export function createPrice(payload) {
  return apiFetch('/admin/prices', {
    method: 'POST',
    body: payload,
    token: localStorage.getItem('hms_token'),
  });
}

export function updatePrice(id, payload) {
  return apiFetch(`/admin/prices/${id}`, {
    method: 'PATCH',
    body: payload,
    token: localStorage.getItem('hms_token'),
  });
}
export function listRosterNurses(token = localStorage.getItem('hms_token')) {
  return apiFetch('/rosters/nurses', { token });
}

export function listRosters(params = {}, token = localStorage.getItem('hms_token')) {
  const qs = new URLSearchParams(params).toString();
  return apiFetch(`/rosters${qs ? `?${qs}` : ''}`, { token });
}

export function createRoster(payload, token = localStorage.getItem('hms_token')) {
  return apiFetch('/rosters', { method: 'POST', body: payload, token });
}

export function removeRoster(id, token = localStorage.getItem('hms_token')) {
  return apiFetch(`/rosters/${id}`, { method: 'DELETE', token });
}

// Pharmacy (medicines with stock, reorder level and price).
export function listPharmacy(token = localStorage.getItem('hms_token')) {
  return apiFetch('/pharmacy', { token });
}

export function createPharmacyItem(payload) {
  return apiFetch('/admin/pharmacy', {
    method: 'POST',
    body: payload,
    token: localStorage.getItem('hms_token'),
  });
}

export function updatePharmacyItem(id, payload) {
  return apiFetch(`/admin/pharmacy/${id}`, {
    method: 'PATCH',
    body: payload,
    token: localStorage.getItem('hms_token'),
  });
}

export function restockPharmacyItem(id, amount) {
  return apiFetch(`/admin/pharmacy/${id}/restock`, {
    method: 'POST',
    body: { amount },
    token: localStorage.getItem('hms_token'),
  });
}

// Nursing care tasks and reports (stored in MySQL).
export const listNursingNurses = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/nursing-tasks/nurses', { token });

export const listNursingPatients = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/nursing-tasks/patients', { token });

// Doctor: tasks this doctor assigned, with nurse reports.
export const listDoctorNursingTasks = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/nursing-tasks', { token });

export const createNursingTask = (payload, token = localStorage.getItem('hms_token')) =>
  apiFetch('/nursing-tasks', { method: 'POST', body: payload, token });

export const saveBedDecision = (taskId, bedDecision, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/nursing-tasks/${taskId}/bed-decision`, {
    method: 'PATCH',
    body: { bed_decision: bedDecision },
    token,
  });

// Nurse: tasks assigned to me, and the start and report actions.
export const listMyNursingTasks = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/my-nursing-tasks', { token });

export const startNursingTask = (taskId, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/my-nursing-tasks/${taskId}/start`, { method: 'PATCH', token });

export const completeNursingTask = (taskId, nurseReport, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/my-nursing-tasks/${taskId}/complete`, {
    method: 'PATCH',
    body: { nurse_report: nurseReport },
    token,
  }); 
// Doctor: queue, consultations and records (stored in MySQL).
export const listDoctorAppointments = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/doctor/appointments', { token });

export const createConsultation = (payload, token = localStorage.getItem('hms_token')) =>
  apiFetch('/consultations', { method: 'POST', body: payload, token });

export const addConsultationPrescription = (consultationId, payload, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/consultations/${consultationId}/prescriptions`, { method: 'POST', body: payload, token });

export const completeDoctorAppointment = (appointmentId, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/doctor/appointments/${appointmentId}/complete`, { method: 'PATCH', token });

export const listDoctorRecords = (token = localStorage.getItem('hms_token')) =>
  apiFetch('/doctor/records', { token });

export const editNursingReport = (taskId, nurseReport, token = localStorage.getItem('hms_token')) =>
  apiFetch(`/my-nursing-tasks/${taskId}/report`, { method: 'PATCH', body: { nurse_report: nurseReport }, token });
