/*
 * Knowledge base for the portal help assistant.
 * Every answer describes steps that exist in the portal today.
 * `roles` lists who sees the topic; 'all' shows it to everyone.
 */
export const HELP_TOPICS = [
  {
    id: 'book',
    roles: ['patient'],
    title: 'Book an appointment',
    keywords: ['book', 'appointment', 'schedule', 'visit', 'reserve', 'slot'],
    answer:
      'To book a visit:\n1. Open Appointments from the left menu.\n2. Choose a doctor, a date and a time.\n3. Add a short reason for the visit (optional).\n4. Select Book Visit. The booking appears in your appointment list.',
  },
  {
    id: 'cancel',
    roles: ['patient'],
    title: 'Cancel or reschedule',
    keywords: ['cancel', 'reschedule', 'change', 'move', 'postpone'],
    answer:
      'Open Appointments and find the visit. Select Cancel on any visit that still shows as Scheduled. To move a visit, cancel it and book a new time. Please cancel early so another patient can use the slot.',
  },
  {
    id: 'prescriptions',
    roles: ['patient'],
    title: 'View prescriptions and reports',
    keywords: ['prescription', 'medicine', 'report', 'lab', 'result', 'records'],
    answer:
      'Open Prescriptions from the left menu. Your prescriptions and reports appear there after your doctor saves a consultation. For questions about what a medicine is for, please ask your doctor or pharmacist.',
  },
  {
    id: 'pay',
    roles: ['patient'],
    title: 'Pay a bill',
    keywords: ['pay', 'payment', 'bill', 'receipt', 'upi', 'online'],
    answer:
      'Open Bills & Receipts. For an unpaid bill, make the payment and then select Pay Online Ref to enter the transaction reference. The front desk confirms the payment. Settled bills can be viewed as receipts.',
  },
  {
    id: 'register-patient',
    roles: ['patient', 'receptionist', 'admin'],
    title: 'Register a new patient',
    keywords: ['register', 'registration', 'new patient', 'sign up', 'create account', 'add patient'],
    answer:
      'Patients can register from the Register link on the hospital website. Staff can register a patient from the New Patient tab: fill in Full Name and the other details, then select Save Patient. The new patient appears in the patient list.',
  },
  {
    id: 'invoice',
    roles: ['receptionist'],
    title: 'Create and print an invoice',
    keywords: ['invoice', 'bill', 'print', 'charge', 'billing', 'amount'],
    answer:
      'Select New Invoice. Choose the patient, enter a title, then fill in one or more items, each with a label and an amount. Select Save. To print, open the invoice receipt and select Print Receipt.',
  },
  {
    id: 'checkin',
    roles: ['receptionist'],
    title: 'Check in a patient',
    keywords: ['check in', 'checkin', 'arrive', 'walk in', 'walk-in', 'queue'],
    answer:
      'Open Appointment Check-In, find the patient\'s visit and select Check-In. For a walk-in patient, use Book & Check-In, which books the visit and checks the patient in together.',
  },
  {
    id: 'vitals',
    roles: ['headnurse'],
    title: 'Record vital signs',
    keywords: ['vitals', 'vital', 'pressure', 'pulse', 'temperature', 'spo2', 'record', 'save'],
    answer:
      'Open Record Vitals. Choose the patient, then enter blood pressure, heart rate, SpO2 and temperature. Add a note if needed and select Save Vitals. Readings outside the normal range are flagged for the doctor.',
  },
  {
    id: 'care-tasks',
    roles: ['headnurse'],
    title: 'Update care tasks',
    keywords: ['care', 'task', 'nursing', 'note', 'ward'],
    answer:
      'Open Care Tasks to see the tasks for your assigned patients. Mark a task complete when it is done. Use the nursing note field to record anything the doctor should know.',
  },
  {
    id: 'queue',
    roles: ['doctor'],
    title: "Today's queue and consultations",
    keywords: ['queue', 'today', 'consult', 'consultation', 'patient list', 'next'],
    answer:
      "Open Today's Queue to see your patients for the day. Select a patient to start the consultation. Write your notes and diagnosis, add prescriptions, then save. Saved notes appear in Medical Records.",
  },
  {
    id: 'doctor-records',
    roles: ['doctor'],
    title: 'Find medical records',
    keywords: ['record', 'history', 'past', 'previous', 'medical record'],
    answer:
      'Open Today\'s Queue to see your patients for the day. Open a patient to write the consultation notes and diagnosis and add prescriptions, then select Save Consultation. Saved notes appear in Medical Records.',
  },
  {
    id: 'staff',
    roles: ['admin'],
    title: 'Add or manage staff accounts',
    keywords: ['staff', 'user', 'account', 'add user', 'doctor account', 'nurse account', 'role', 'deactivate', 'disable'],
    answer:
      'Open Users & Staff and select Add Account. Enter the name, email, role and department, then save. To stop someone signing in, select Deactivate on their row. Select Activate to restore access.',
  },
  {
    id: 'departments',
    roles: ['admin'],
    title: 'Departments, wards and beds',
    keywords: ['department', 'ward', 'bed', 'floor', 'beds'],
    answer:
      'The Overview shows each department with its beds in use. Bed status for each ward is listed on the same screen, where you can set a bed to Available, Occupied or Maintenance.',
  },
  {
    id: 'pharmacy',
    roles: ['admin'],
    title: 'Pharmacy stock',
    keywords: ['pharmacy', 'stock', 'medicine', 'restock', 'low stock', 'expiry'],
    answer:
      'Open Pharmacy to see stock levels. Items marked low need restocking. Select Add Medicine to add a new item, or restock an existing one from its row.',
  },
  {
    id: 'reports',
    roles: ['admin'],
    title: 'Billing reports',
    keywords: ['report', 'export', 'csv', 'download', 'billing report', 'revenue'],
    answer:
      'Open Billing Reports to see every invoice with its status and channel. Select Export CSV to download the list as a spreadsheet file.',
  },
  {
    id: 'signin',
    roles: ['all'],
    title: 'Sign in and sign out',
    keywords: ['login', 'log in', 'sign in', 'signin', 'password', 'sign out', 'logout', 'forgot'],
    answer:
      'Use your hospital email and password on the Sign in page. To leave a portal, select Sign out at the bottom of the left menu. If you forget your password, contact the hospital front desk or the administrator, who can reset your account.',
  },
  {
    id: 'theme',
    roles: ['all'],
    title: 'Change the display mode',
    keywords: ['dark', 'light', 'theme', 'mode', 'display', 'colour', 'color'],
    answer:
      'Select Dark mode or Light mode in the top bar. Your choice is remembered on this device.',
  },
  {
    id: 'reset',
    roles: ['all'],
    title: 'Reset demo data',
    keywords: ['reset', 'demo', 'restore', 'original', 'clear'],
    answer:
      'This restores the sample data in this browser so you can run the demonstration again. Use the reset button at the bottom of the left menu.',
  },
];

const ROLE_NAMES = {
  admin: 'Admin',
  doctor: 'Doctor',
  nurse: 'Nurse',
  receptionist: 'Front desk',
  patient: 'Patient',
};

export const MEDICAL_KEYWORDS = [
  'pain', 'symptom', 'dose', 'dosage', 'how much', 'should i take', 'diagnos', 'fever', 'bleeding',
  'chest', 'emergency', 'allergy', 'side effect',
];

export const MEDICAL_REPLY =
  'I can help you use this portal, but I cannot give medical advice. If you feel unwell, contact your doctor. In an emergency, go to the nearest emergency department or call your local emergency number right away.';

export const NO_MATCH_REPLY =
  'I could not find an answer to that. Try one of the topics listed above, or contact the hospital front desk for help.';

export const GREETING =
  'Hello. I can explain how to use this portal step by step. Choose a topic below or type your question.';

export const DISCLAIMER =
  'Portal help only. For medical questions, please speak to your doctor.';

/** Returns the topics a given role should see. */
export function topicsForRole(role) {
  return HELP_TOPICS.filter((topic) => topic.roles.includes('all') || topic.roles.includes(role));
}

/** Finds the best matching topic for a free-text question. */
export function answerFor(question, role) {
  const text = question.trim().toLowerCase();
  if (!text) return null;

  if (MEDICAL_KEYWORDS.some((word) => text.includes(word))) {
    return { title: 'Medical question', answer: MEDICAL_REPLY };
  }

  const visible = topicsForRole(role);
  let best = null;
  let bestScore = 0;
  visible.forEach((topic) => {
    const score = topic.keywords.reduce((total, word) => (text.includes(word) ? total + 1 : total), 0);
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  });

  if (best) return { title: best.title, answer: best.answer };

  // The question may be about a task that belongs to another role
  let elsewhere = null;
  let elsewhereScore = 0;
  HELP_TOPICS.forEach((topic) => {
    if (topic.roles.includes('all')) return;
    const score = topic.keywords.reduce((total, word) => (text.includes(word) ? total + 1 : total), 0);
    if (score > elsewhereScore) {
      elsewhere = topic;
      elsewhereScore = score;
    }
  });
  if (elsewhere) {
    const owners = elsewhere.roles.map((r) => ROLE_NAMES[r] || r).join(' or ');
    return {
      title: elsewhere.title,
      answer: `This task is handled in the ${owners} portal. Sign out and sign in with that role to use it, or ask a colleague in that role to help.`,
    };
  }
  return { title: null, answer: NO_MATCH_REPLY };
}
