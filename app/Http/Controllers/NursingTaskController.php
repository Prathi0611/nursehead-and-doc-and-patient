<?php

namespace App\Http\Controllers;

use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NursingTaskController extends Controller
{
    private const BED_DECISIONS = ['Keep in current care', 'Assign a bed', 'Ready for discharge'];

    // Nurses a doctor can assign tasks to
    public function nurses()
    {
        return response()->json(
            DB::table('staff')
                ->join('users', 'users.id', '=', 'staff.user_id')
                ->where('users.role', 'NURSE')
                ->where('users.is_active', 1)
                ->orderBy('users.name')
                ->get(['staff.staff_id', 'users.name'])
        );
    }

    // Patients a doctor can choose for a task
    public function patients()
    {
        return response()->json(
            DB::table('patients')->orderBy('full_name')->get(['patient_id', 'full_name'])
        );
    }

    // Doctor: tasks this doctor assigned, plus care tasks logged by nurses
    public function index(Request $request)
    {
        $userId = $request->user()->id;

        return response()->json(
            $this->taskQuery()
                ->where(function ($q) use ($userId) {
                    $q->where('nursing_tasks.assigned_by', $userId)
                        ->orWhere('nursing_tasks.source', 'NURSE');
                })
                ->orderByDesc('nursing_tasks.created_at')
                ->get()
        );
    }

    // Doctor: assign a care task to a nurse
    public function store(Request $request)
    {
        $data = $request->validate([
            'patient_id' => 'required|integer|exists:patients,patient_id',
            'staff_id' => 'required|integer|exists:staff,staff_id',
            'task_name' => 'required|string|max:120',
            'instructions' => 'nullable|string|max:2000',
        ]);

        $isNurse = DB::table('staff')
            ->join('users', 'users.id', '=', 'staff.user_id')
            ->where('staff.staff_id', $data['staff_id'])
            ->where('users.role', 'NURSE')
            ->exists();

        if (!$isNurse) {
            return response()->json(['message' => 'Tasks can only be assigned to nurses.'], 422);
        }

        $taskId = DB::table('nursing_tasks')->insertGetId([
            'patient_id' => $data['patient_id'],
            'staff_id' => $data['staff_id'],
            'assigned_by' => $request->user()->id,
            'source' => 'DOCTOR',
            'task_name' => $data['task_name'],
            'instructions' => $data['instructions'] ?? null,
            'status' => 'OPEN',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        AuditLogger::record($request->user()->id, 'CREATE', 'nursing_task', $taskId);

        return response()->json(['task_id' => $taskId], 201);
    }

    // Doctor: record the bed decision after reading the nurse's report
    public function bedDecision(Request $request, int $task)
    {
        $data = $request->validate([
            'bed_decision' => 'required|string|in:' . implode(',', self::BED_DECISIONS),
        ]);

        $userId = $request->user()->id;

        $updated = DB::table('nursing_tasks')
            ->where('task_id', $task)
            ->where(function ($q) use ($userId) {
                $q->where('assigned_by', $userId)
                    ->orWhere('source', 'NURSE');
            })
            ->update([
                'bed_decision' => $data['bed_decision'],
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json(['message' => 'Task not found.'], 404);
        }

        AuditLogger::record($request->user()->id, 'UPDATE', 'nursing_task', $task);

        return response()->json(['message' => 'Bed decision saved.']);
    }

    // Nurse: tasks assigned to me
    public function mine(Request $request)
    {
        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');
        if (!$staffId) {
            return response()->json([]);
        }

        return response()->json(
            $this->taskQuery()
                ->where('nursing_tasks.staff_id', $staffId)
                ->orderByDesc('nursing_tasks.created_at')
                ->get()
        );
    }

    // Nurse: mark a task as started
    public function start(Request $request, int $task)
    {
        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');

        $updated = DB::table('nursing_tasks')
            ->where('task_id', $task)
            ->where('staff_id', $staffId)
            ->where('status', 'OPEN')
            ->update([
                'status' => 'IN_PROGRESS',
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json(['message' => 'Task not found or already started.'], 404);
        }

        return response()->json(['message' => 'Task started.']);
    }

    // Nurse: log a care task she has carried out. It is saved as done, so the doctor sees it in reports.
    public function logCare(Request $request)
    {
        $data = $request->validate([
            'patient_id' => 'required|integer|exists:patients,patient_id',
            'task_name' => 'required|string|max:120',
            'nurse_report' => 'required|string|max:2000',
        ]);

        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');
        if (!$staffId) {
            return response()->json(['message' => 'Only nurses can log care tasks.'], 422);
        }

        $taskId = DB::table('nursing_tasks')->insertGetId([
            'patient_id' => $data['patient_id'],
            'staff_id' => $staffId,
            'assigned_by' => $request->user()->id,
            'source' => 'NURSE',
            'task_name' => $data['task_name'],
            'instructions' => null,
            'nurse_report' => $data['nurse_report'],
            'status' => 'DONE',
            'completed_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        AuditLogger::record($request->user()->id, 'CREATE', 'nursing_task', $taskId);

        return response()->json(['task_id' => $taskId], 201);
    }

    // Nurse: send a finished task back to the doctor with a report
    public function complete(Request $request, int $task)
    {
        $data = $request->validate([
            'nurse_report' => 'required|string|max:2000',
        ]);

        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');

        $updated = DB::table('nursing_tasks')
            ->where('task_id', $task)
            ->where('staff_id', $staffId)
            ->whereIn('status', ['OPEN', 'IN_PROGRESS'])
            ->update([
                'status' => 'DONE',
                'nurse_report' => $data['nurse_report'],
                'completed_at' => now(),
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json(['message' => 'Task not found or already completed.'], 404);
        }

        AuditLogger::record($request->user()->id, 'UPDATE', 'nursing_task', $task);

        return response()->json(['message' => 'Task sent to the doctor.']);
    }

    // Nurse: edit a report already sent to the doctor. The change is time-stamped so the doctor sees it.
    public function editReport(Request $request, int $task)
    {
        $data = $request->validate([
            'nurse_report' => 'required|string|max:2000',
        ]);

        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');

        $updated = DB::table('nursing_tasks')
            ->where('task_id', $task)
            ->where('staff_id', $staffId)
            ->where('status', 'DONE')
            ->update([
                'nurse_report' => $data['nurse_report'],
                'report_edited_at' => now(),
                'updated_at' => now(),
            ]);

        if (!$updated) {
            return response()->json(['message' => 'Report not found or not yet sent.'], 404);
        }

        AuditLogger::record($request->user()->id, 'UPDATE', 'nursing_task', $task);

        return response()->json(['message' => 'Report updated.']);
    }

    private function taskQuery()
    {
        return DB::table('nursing_tasks')
            ->join('patients', 'patients.patient_id', '=', 'nursing_tasks.patient_id')
            ->join('staff', 'staff.staff_id', '=', 'nursing_tasks.staff_id')
            ->join('users', 'users.id', '=', 'staff.user_id')
            ->leftJoin('users as doctors', 'doctors.id', '=', 'nursing_tasks.assigned_by')
            ->leftJoin('admissions', function ($join) {
                $join->on('admissions.patient_id', '=', 'nursing_tasks.patient_id')
                    ->whereNull('admissions.discharged_at');
            })
            ->leftJoin('beds', 'beds.bed_id', '=', 'admissions.bed_id')
            ->leftJoin('wards', 'wards.ward_id', '=', 'beds.ward_id')
            ->select(
                'nursing_tasks.task_id',
                'nursing_tasks.patient_id',
                'patients.full_name as patient_name',
                'patients.gender',
                'patients.date_of_birth',
                'patients.phone',
                'patients.allergies',
                'nursing_tasks.staff_id',
                'users.name as nurse_name',
                'nursing_tasks.assigned_by',
                'nursing_tasks.source',
                'doctors.name as doctor_name',
                'nursing_tasks.task_name',
                'nursing_tasks.instructions',
                'nursing_tasks.status',
                'nursing_tasks.nurse_report',
                'nursing_tasks.report_edited_at',
                'nursing_tasks.bed_decision',
                'nursing_tasks.completed_at',
                'nursing_tasks.created_at',
                'beds.bed_number as current_bed',
                'wards.name as current_ward'
            );
    }
}