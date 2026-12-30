/** Shared booking rules: fixed time slots, one patient per doctor per slot, no past dates, 10-digit phones. */

export const APPOINTMENT_SLOTS = [
  '09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
  '12:00 PM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM', '04:30 PM', '05:00 PM',
];

/** Today's date in local time as YYYY-MM-DD. */
export function todayISO() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}

export function isValidPhone(value) {
  return /^\d{10}$/.test(String(value || '').trim());
}

export function isPastDate(date) {
  return !date || date < todayISO();
}

function activeBookings(appointments, doctorId, date) {
  return appointments.filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'Cancelled' && a.status !== 'Rejected');
}

/** Slots still free for a doctor on a date. */
export function freeSlotsFor(appointments, doctorId, date) {
  const taken = new Set(activeBookings(appointments, doctorId, date).map((a) => a.time));
  return APPOINTMENT_SLOTS.filter((slot) => !taken.has(slot));
}

/** Returns a message explaining why a booking cannot be made, or null when it can. */
export function bookingProblem(appointments, doctorId, date, time) {
  if (!doctorId) return 'Choose a doctor.';
  if (!date) return 'Choose a date.';
  if (isPastDate(date)) return 'Appointments can only be booked from today onwards.';
  if (!APPOINTMENT_SLOTS.includes(time)) return 'Choose a time slot.';
  if (activeBookings(appointments, doctorId, date).some((a) => a.time === time)) {
    return 'That time slot is already booked for this doctor. Please choose another slot.';
  }
  return null;
}

/** A doctor in the department who is free at this date and time, or null. */
export function freeDoctorFor(appointments, doctors, department, date, time) {
  return (
    doctors.find(
      (d) =>
        d.department === department &&
        !activeBookings(appointments, d.id, date).some((a) => a.time === time)
    ) || null
  );
}

/** Slots on a date where at least one doctor in the department is free. */
export function slotsForDepartment(appointments, doctors, department, date) {
  return APPOINTMENT_SLOTS.filter((slot) => freeDoctorFor(appointments, doctors, department, date, slot));
}
