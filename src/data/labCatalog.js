// Tests the doctor can request, with units and reference ranges (low/high are used to flag results).
export const LAB_TESTS = [
  { name: 'Random Blood Sugar', category: 'BIOCHEMISTRY', unit: 'mg/dL', low: 70, high: 140, reference: '70 - 140' },
  { name: 'Fasting Blood Sugar', category: 'BIOCHEMISTRY', unit: 'mg/dL', low: 70, high: 100, reference: '70 - 100' },
  { name: 'HbA1c', category: 'BIOCHEMISTRY', unit: '%', low: 4, high: 5.6, reference: '4.0 - 5.6' },
  { name: 'Total Cholesterol', category: 'BIOCHEMISTRY', unit: 'mg/dL', low: 0, high: 200, reference: 'Below 200' },
  { name: 'Serum Creatinine', category: 'BIOCHEMISTRY', unit: 'mg/dL', low: 0.6, high: 1.3, reference: '0.6 - 1.3' },
  { name: 'Blood Urea', category: 'BIOCHEMISTRY', unit: 'mg/dL', low: 15, high: 40, reference: '15 - 40' },
  { name: 'SGPT (ALT)', category: 'BIOCHEMISTRY', unit: 'U/L', low: 7, high: 56, reference: '7 - 56' },
  { name: 'Haemoglobin', category: 'HAEMATOLOGY', unit: 'g/dL', low: 12, high: 17, reference: '12.0 - 17.0' },
  { name: 'Total WBC Count', category: 'HAEMATOLOGY', unit: 'cells/cumm', low: 4000, high: 11000, reference: '4000 - 11000' },
  { name: 'Platelet Count', category: 'HAEMATOLOGY', unit: 'cells/cumm', low: 150000, high: 410000, reference: '1.5 - 4.1 lakh' },
];

export const LAB_CATEGORIES = ['BIOCHEMISTRY', 'HAEMATOLOGY'];

/** High, Low or Normal for a numeric result; blank for text or an empty entry. */
export function flagResult(test, value) {
  const text = String(value ?? '').trim();
  const n = Number(text);
  if (text === '' || !Number.isFinite(n)) return '';
  if (n < test.low) return 'Low';
  if (n > test.high) return 'High';
  return 'Normal';
}

/** Notifications for a user. A notification targets a user ID, or a `to` object (role, department, doctor name). */
export function notificationsFor(notifications = [], user) {
  if (!user) return [];
  return notifications.filter((n) => {
    if (n.userId != null) return String(n.userId) === String(user.id);
    if (n.to) {
      if (n.to.role && n.to.role !== user.role) return false;
      if (n.to.department && n.to.department !== user.department) return false;
      if (n.to.doctorName && n.to.doctorName !== user.name) return false;
      return true;
    }
    return n.role === user.role;
  });
}
