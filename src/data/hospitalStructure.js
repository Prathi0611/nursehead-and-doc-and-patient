// The five departments. Each has one PA, two doctors, one head nurse and two nurses.
// Doctor names are used to match assignments to the logged-in doctor.
export const DEPARTMENTS = [
  {
    name: 'Cardiology',
    subDepartments: ['Interventional Cardiology', 'Electrophysiology', 'Heart Failure Clinic', 'Preventive Cardiology', 'Cardiac Imaging'],
    pa: 'Neha Iyer',
    doctors: ['Dr. Aarav Sharma', 'Dr. Meera Joshi'],
    headNurse: 'Sunita Rao',
    nurses: ['Anil Kumar', 'Priya Nair'],
  },
  {
    name: 'General Medicine',
    subDepartments: ['Diabetes & Endocrinology', 'Respiratory Medicine', 'Gastroenterology', 'Nephrology', 'Infectious Diseases'],
    pa: 'Rahul Menon',
    doctors: ['Dr. Vikram Patel', 'Dr. Kiran Reddy'],
    headNurse: 'Lakshmi Iyer',
    nurses: ['Deepa Raj', 'Arun Thomas'],
  },
  {
    name: 'Oncology',
    subDepartments: ['Medical Oncology', 'Radiation Oncology', 'Surgical Oncology', 'Haematologic Oncology', 'Palliative Care'],
    pa: 'Sneha Pillai',
    doctors: ['Dr. Elena Rostova', 'Dr. Suresh Babu'],
    headNurse: 'Mary Joseph',
    nurses: ['Ramesh Gupta', 'Fatima Khan'],
  },
  {
    name: 'Gynaecology',
    subDepartments: ['Obstetrics', 'Gynaecologic Oncology', 'Fertility Clinic', 'Antenatal Care', 'Urogynaecology'],
    pa: 'Divya Nair',
    doctors: ['Dr. Ananya Krishnan', 'Dr. Hema Latha'],
    headNurse: 'Geetha Menon',
    nurses: ['Shalini Das', 'Kavitha Rao'],
  },
  {
    name: 'Dermatology',
    subDepartments: ['Medical Dermatology', 'Cosmetic Dermatology', 'Paediatric Dermatology', 'Dermatosurgery', 'Trichology'],
    pa: 'Karthik Subramanian',
    doctors: ['Dr. Nisha Varma', 'Dr. Rohit Shetty'],
    headNurse: 'Usha Devi',
    nurses: ['Vijay Anand', 'Lavanya Prasad'],
  },
];

export const DEPARTMENT_NAMES = DEPARTMENTS.map((d) => d.name);

export const BED_OPTIONS = ['Bed 1', 'Bed 2', 'Bed 3', 'Bed 4', 'Bed 5', 'Bed 6'];

export function departmentFor(name) {
  return DEPARTMENTS.find((d) => d.name === name) || DEPARTMENTS[0];
}

export function subDepartmentsFor(name) {
  return (departmentFor(name) || DEPARTMENTS[0]).subDepartments;
}
