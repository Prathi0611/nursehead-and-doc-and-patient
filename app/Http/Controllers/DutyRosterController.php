<?php

namespace App\Http\Controllers;

use App\Services\AuditLogger;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DutyRosterController extends Controller
{
    // Nurses a doctor can put on the roster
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

    // All rosters, optionally filtered by ?from=YYYY-MM-DD&to=YYYY-MM-DD
    public function index(Request $request)
    {
        $query = $this->rosterQuery()->orderBy('duty_rosters.shift_date')->orderBy('duty_rosters.start_time');

        if ($request->filled('from')) {
            $query->where('duty_rosters.shift_date', '>=', $request->query('from'));
        }
        if ($request->filled('to')) {
            $query->where('duty_rosters.shift_date', '<=', $request->query('to'));
        }

        return response()->json($query->get());
    }

    // Doctor adds a shift for a nurse. Only one duty per nurse per day.
    public function store(Request $request)
    {
        $data = $request->validate([
            'staff_id' => 'required|integer|exists:staff,staff_id',
            'shift_date' => 'required|date',
            'start_time' => 'required|date_format:H:i',
            'end_time' => 'required|date_format:H:i',
            'notes' => 'nullable|string|max:255',
        ]);

        if ($data['end_time'] <= $data['start_time']) {
            return response()->json(['message' => 'End time must be after start time.'], 422);
        }

        $isNurse = DB::table('staff')
            ->join('users', 'users.id', '=', 'staff.user_id')
            ->where('staff.staff_id', $data['staff_id'])
            ->where('users.role', 'NURSE')
            ->exists();

        if (!$isNurse) {
            return response()->json(['message' => 'Rosters can only be set for nurses.'], 422);
        }

        $shiftDate = Carbon::parse($data['shift_date'])->toDateString();

        $existing = $this->dutyOnDate($data['staff_id'], $shiftDate);
        if ($existing) {
            return $this->clashResponse($existing);
        }

        try {
            $rosterId = DB::table('duty_rosters')->insertGetId([
                'staff_id' => $data['staff_id'],
                'created_by' => $request->user()->id,
                'shift_date' => $shiftDate,
                'start_time' => $data['start_time'],
                'end_time' => $data['end_time'],
                'notes' => $data['notes'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        } catch (QueryException $e) {
            // Two doctors saved at the same moment: the unique index stopped the second one
            $existing = $this->dutyOnDate($data['staff_id'], $shiftDate);
            if ($existing && ($e->errorInfo[1] ?? null) === 1062) {
                return $this->clashResponse($existing);
            }
            throw $e;
        }

        AuditLogger::record($request->user()->id, 'CREATE', 'duty_roster', $rosterId);

        return response()->json(['roster_id' => $rosterId], 201);
    }

    // Doctor removes a shift
    public function destroy(Request $request, int $roster)
    {
        $deleted = DB::table('duty_rosters')->where('roster_id', $roster)->delete();

        if (!$deleted) {
            return response()->json(['message' => 'Roster not found.'], 404);
        }

        AuditLogger::record($request->user()->id, 'DELETE', 'duty_roster', $roster);

        return response()->json(['message' => 'Roster removed.']);
    }

    // The signed-in nurse's own shifts
    public function mine(Request $request)
    {
        $staffId = DB::table('staff')->where('user_id', $request->user()->id)->value('staff_id');
        if (!$staffId) {
            return response()->json([]);
        }

        return response()->json(
            $this->rosterQuery()
                ->where('duty_rosters.staff_id', $staffId)
                ->orderBy('duty_rosters.shift_date')
                ->orderBy('duty_rosters.start_time')
                ->get()
        );
    }

    private function rosterQuery()
    {
        return DB::table('duty_rosters')
            ->join('staff', 'staff.staff_id', '=', 'duty_rosters.staff_id')
            ->join('users', 'users.id', '=', 'staff.user_id')
            ->leftJoin('users as doctors', 'doctors.id', '=', 'duty_rosters.created_by')
            ->select(
                'duty_rosters.roster_id',
                'duty_rosters.staff_id',
                'users.name as nurse_name',
                'doctors.name as doctor_name',
                'duty_rosters.shift_date',
                'duty_rosters.start_time',
                'duty_rosters.end_time',
                'duty_rosters.notes'
            );
    }

    // The duty already set for this nurse on this date, with the doctor who set it
    private function dutyOnDate($staffId, string $shiftDate)
    {
        return DB::table('duty_rosters')
            ->leftJoin('users as doctors', 'doctors.id', '=', 'duty_rosters.created_by')
            ->where('duty_rosters.staff_id', $staffId)
            ->where('duty_rosters.shift_date', $shiftDate)
            ->first(['duty_rosters.roster_id', 'doctors.name as doctor_name']);
    }

    private function clashResponse($existing)
    {
        $doctor = $existing->doctor_name ?: 'another doctor';

        return response()->json([
            'message' => "This nurse already has a duty on this date, set by {$doctor}. Ask that doctor to remove it first.",
        ], 422);
    }
}