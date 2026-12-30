<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\AppointmentController;
use App\Http\Controllers\BedController;
use App\Http\Controllers\ConsultationController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\DoctorController;
use App\Http\Controllers\LabOrderController;
use App\Http\Controllers\LabResultController;
use App\Http\Controllers\PatientController;
use App\Http\Controllers\PrescriptionController;
use App\Http\Controllers\RecordsController;
use App\Http\Controllers\VitalsController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\DoctorAppointmentController;
use App\Http\Controllers\MedicalRecordController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ReceptionController;
use App\Http\Controllers\ServicePriceController;
use App\Http\Controllers\ReceptionBillingController;
use App\Http\Controllers\PatientBillingController;
use App\Http\Controllers\AdmissionController;
use App\Http\Controllers\NursingTaskController;
use App\Http\Controllers\DutyRosterController;
use App\Http\Controllers\MedicineController;
use App\Http\Controllers\AdminBillingController;

Route::post('/login', [AuthController::class, 'login']);
Route::get('/public/doctors', [DoctorController::class, 'index']);

Route::middleware('auth:sanctum')->group(function () {
    Route::middleware('role:RECEPTIONIST')->prefix('reception')->group(function () {
        Route::get('/patients', [ReceptionController::class, 'patients']);
        Route::post('/patients', [ReceptionController::class, 'register']);
        Route::get('/appointments', [ReceptionController::class, 'appointments']);
        Route::post('/appointments', [ReceptionController::class, 'book']);
        Route::patch('/appointments/{appointment}/check-in', [ReceptionController::class, 'checkIn']);
    });
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::get('/doctors', [DoctorController::class, 'index']);
});

Route::middleware(['auth:sanctum', 'role:MANAGEMENT'])->group(function () {
    Route::apiResource('departments', DepartmentController::class);

    Route::get('/users', [AdminController::class, 'users']);
    Route::post('/users', [AdminController::class, 'store']);
    Route::patch('/users/{user}', [AdminController::class, 'update']);
    Route::get('/admin/appointments', [AdminController::class, 'appointments']);
});

Route::middleware(['auth:sanctum', 'role:PATIENT'])->group(function () {
    Route::get('/appointments', [AppointmentController::class, 'index']);
    Route::post('/appointments', [AppointmentController::class, 'store']);
    Route::patch('/appointments/{appointment}/reschedule', [AppointmentController::class, 'reschedule']);
    Route::patch('/appointments/{appointment}/cancel', [AppointmentController::class, 'cancel']);
    Route::get('/my-records', [MedicalRecordController::class, 'patientRecords']);
});

Route::middleware(['auth:sanctum', 'role:DOCTOR'])->group(function () {
    Route::apiResource('consultations', ConsultationController::class)
        ->only(['index', 'store', 'show']);
    Route::get('/doctor/appointments', [DoctorAppointmentController::class, 'index']);
    Route::patch('/doctor/appointments/{appointment}/complete', [DoctorAppointmentController::class, 'complete']);
    Route::get('/doctor/records', [MedicalRecordController::class, 'doctorRecords']);
    Route::post('/consultations/{consultation}/prescriptions', [PrescriptionController::class, 'store']);
    Route::post('/consultations/{consultation}/lab-orders', [LabOrderController::class, 'store']);
    Route::post('/lab-orders/{labOrder}/results', [LabResultController::class, 'store']);
});

Route::middleware(['auth:sanctum', 'role:DOCTOR,MANAGEMENT'])->group(function () {
    Route::get('/lab-results/{labResult}/report', [LabResultController::class, 'report']);
    Route::get('/lab-orders/{labOrder}/result', [RecordsController::class, 'labResult']);
});

Route::middleware(['auth:sanctum', 'role:NURSE'])->group(function () {
    Route::post('/patients/{patient}/vitals', [VitalsController::class, 'store']);
});

Route::middleware(['auth:sanctum', 'role:NURSE,MANAGEMENT'])->group(function () {
    Route::get('/patients', [RecordsController::class, 'patients']);
    Route::post('/patients', [PatientController::class, 'store']);
    Route::get('/patients/{patient}/vitals', [RecordsController::class, 'vitals']);
    Route::patch('/beds/{bed}/status', [BedController::class, 'updateStatus']);
});

// Reception desk (RECEPTIONIST)
Route::middleware(['auth:sanctum', 'role:RECEPTIONIST'])->prefix('reception')->group(function () {
    Route::get('/patients', [ReceptionController::class, 'patients']);
    Route::post('/patients', [ReceptionController::class, 'register']);
    Route::get('/appointments', [ReceptionController::class, 'appointments']);
    Route::post('/appointments', [ReceptionController::class, 'book']);
    Route::patch('/appointments/{appointment}/check-in', [ReceptionController::class, 'checkIn']);
});

// Price list: read-only for staff who raise bills
Route::middleware(['auth:sanctum', 'role:MANAGEMENT,DOCTOR,RECEPTIONIST'])->get('/prices', [ServicePriceController::class, 'index']);

// Pharmacy: read-only for staff who need stock and price
Route::middleware(['auth:sanctum', 'role:MANAGEMENT,DOCTOR,NURSE,RECEPTIONIST'])->get('/pharmacy', [MedicineController::class, 'index']);

// Price list and pharmacy: Management edits
Route::middleware(['auth:sanctum', 'role:MANAGEMENT'])->prefix('admin')->group(function () {
    Route::get('/billing-report', [AdminBillingController::class, 'report']);
    Route::post('/prices', [ServicePriceController::class, 'store']);
    Route::patch('/prices/{servicePrice}', [ServicePriceController::class, 'update']);
    Route::post('/pharmacy', [MedicineController::class, 'store']);
    Route::patch('/pharmacy/{medicine}', [MedicineController::class, 'update']);
    Route::post('/pharmacy/{medicine}/restock', [MedicineController::class, 'restock']);
});

// Reception billing: invoices, cash, and online verification
Route::middleware(['auth:sanctum', 'role:RECEPTIONIST'])->prefix('reception')->group(function () {
    Route::get('/invoices', [ReceptionBillingController::class, 'index']);
    Route::post('/invoices', [ReceptionBillingController::class, 'store']);
    Route::post('/invoices/{invoice}/cash', [ReceptionBillingController::class, 'payCash']);
    Route::patch('/payments/{payment}/verify', [ReceptionBillingController::class, 'verifyOnline']);
    Route::patch('/payments/{payment}/reject', [ReceptionBillingController::class, 'rejectOnline']);
});

// Patient bills and online payment submission
Route::middleware(['auth:sanctum', 'role:PATIENT'])->group(function () {
    Route::get('/my-bills', [PatientBillingController::class, 'index']);
    Route::post('/my-bills/{invoice}/online-payment', [PatientBillingController::class, 'submitOnlinePayment']);
});

// Beds and admissions
Route::middleware(['auth:sanctum', 'role:NURSE,MANAGEMENT'])->group(function () {
    Route::get('/beds', [BedController::class, 'index']);
    Route::get('/beds/{bed}/summary', [\App\Http\Controllers\BedSummaryController::class, 'show']);
    Route::post('/beds/{bed}/allocate', [AdmissionController::class, 'allocate']);
    Route::post('/beds/{bed}/discharge', [AdmissionController::class, 'discharge']);
});

Route::middleware(['auth:sanctum', 'role:MANAGEMENT'])->group(function () {
    Route::post('/admin/beds', [BedController::class, 'store']);
    Route::patch('/admin/beds/{bed}/rate', [BedController::class, 'updateRate']);
});

Route::middleware(['auth:sanctum', 'role:PATIENT'])->group(function () {
    Route::get('/my-stays', [AdmissionController::class, 'myStays']);
});

// Nursing care tasks
Route::middleware(['auth:sanctum', 'role:DOCTOR'])->group(function () {
    Route::get('/nursing-tasks/nurses', [NursingTaskController::class, 'nurses']);
    Route::get('/nursing-tasks/patients', [NursingTaskController::class, 'patients']);
    Route::get('/nursing-tasks', [NursingTaskController::class, 'index']);
    Route::post('/nursing-tasks', [NursingTaskController::class, 'store']);
    Route::patch('/nursing-tasks/{task}/bed-decision', [NursingTaskController::class, 'bedDecision']);
});

Route::middleware(['auth:sanctum', 'role:NURSE'])->group(function () {
    Route::get('/my-nursing-tasks', [NursingTaskController::class, 'mine']);
    Route::patch('/my-nursing-tasks/{task}/start', [NursingTaskController::class, 'start']);
    Route::patch('/my-nursing-tasks/{task}/complete', [NursingTaskController::class, 'complete']); 
    Route::get('/my-nursing-tasks/patients', [NursingTaskController::class, 'patients']); 
    Route::post('/my-nursing-tasks/care', [\App\Http\Controllers\NursingTaskController::class, 'logCare']);
    Route::patch('/my-nursing-tasks/{task}/report', [NursingTaskController::class, 'editReport']);
});

// Duty rosters
Route::middleware(['auth:sanctum', 'role:DOCTOR,MANAGEMENT'])->group(function () {
    Route::get('/rosters/nurses', [DutyRosterController::class, 'nurses']);
    Route::get('/rosters', [DutyRosterController::class, 'index']);
    Route::post('/rosters', [DutyRosterController::class, 'store']);
    Route::delete('/rosters/{roster}', [DutyRosterController::class, 'destroy']);
});

Route::middleware(['auth:sanctum', 'role:NURSE'])->group(function () {
    Route::get('/my-rosters', [DutyRosterController::class, 'mine']);
});