<?php

namespace App\Http\Controllers;

use App\Models\Bed;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BedController extends Controller
{
    // Every bed, with its ward and the patient currently in it
    public function index()
    {
        $beds = DB::table('beds')
            ->join('wards', 'wards.ward_id', '=', 'beds.ward_id')
            ->leftJoin('admissions', function ($join) {
                $join->on('admissions.bed_id', '=', 'beds.bed_id')
                    ->whereNull('admissions.discharged_at');
            })
            ->leftJoin('patients', 'patients.patient_id', '=', 'admissions.patient_id')
            ->orderBy('wards.name')
            ->orderBy('beds.bed_number')
            ->select([
                'beds.bed_id',
                'beds.bed_number',
                'beds.status',
                'beds.daily_rate',
                'beds.bed_type',
                'wards.ward_id',
                'wards.name as ward',
                'admissions.admission_id',
                'admissions.admitted_at',
                'patients.patient_id',
                'patients.full_name as patient_name',
            ])
            ->get();

        return response()->json($beds);
    }

    // Management adds one bed or a block of beds to a ward.
    // The ward is created if it doesn't exist yet.
    public function store(Request $request)
    {
        $data = $request->validate([
            'department_id' => 'required|integer|exists:departments,department_id',
            'ward_name' => 'required|string|max:120',
            'prefix' => 'nullable|string|max:20',
            'start' => 'nullable|integer|min:1',
            'count' => 'nullable|integer|min:1|max:50',
            'bed_type' => 'nullable|string|max:30',
            'daily_rate' => 'required|numeric|min:0',
        ]);

        $wardName = trim($data['ward_name']);
        $prefix = trim($data['prefix'] ?? '');
        $first = $data['start'] ?? 1;
        $total = $data['count'] ?? 1;
        $bedType = $data['bed_type'] ?? 'General';
        $rate = round((float) $data['daily_rate'], 2);

        $numbers = [];
        for ($i = 0; $i < $total; $i++) {
            $numbers[] = $prefix . str_pad((string) ($first + $i), 2, '0', STR_PAD_LEFT);
        }

        $clash = DB::table('beds')->whereIn('bed_number', $numbers)->value('bed_number');
        if ($clash) {
            return response()->json([
                'message' => "Bed {$clash} already exists. Change the prefix or the start number.",
            ], 422);
        }

        return DB::transaction(function () use ($data, $wardName, $numbers, $bedType, $rate) {
            $ward = DB::table('wards')->whereRaw('LOWER(name) = ?', [strtolower($wardName)])->first();
            $wardId = $ward?->ward_id ?? DB::table('wards')->insertGetId([
                'department_id' => $data['department_id'],
                'name' => $wardName,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $now = now();
            DB::table('beds')->insert(array_map(fn ($number) => [
                'ward_id' => $wardId,
                'bed_number' => $number,
                'status' => 'FREE',
                'daily_rate' => $rate,
                'bed_type' => $bedType,
                'created_at' => $now,
                'updated_at' => $now,
            ], $numbers));

            return response()->json(['message' => 'Beds added.', 'beds' => $numbers], 201);
        });
    }

    // Nurses and management change a bed's status.
    // An occupied bed must be discharged, not switched by hand, so the stay is billed.
    public function updateStatus(Request $request, Bed $bed)
    {
        $data = $request->validate([
            'status' => 'required|string|in:FREE,OCCUPIED,CLEANING,MAINTENANCE',
        ]);

        if ($bed->status === 'OCCUPIED' && $data['status'] !== 'OCCUPIED') {
            return response()->json(['message' => 'Discharge the patient before changing this bed.'], 422);
        }

        $bed->update($data);

        return response()->json($bed);
    }

    // Management sets the daily bed charge
    public function updateRate(Request $request, Bed $bed)
    {
        $data = $request->validate([
            'daily_rate' => 'required|numeric|min:0',
        ]);

        $bed->daily_rate = $data['daily_rate'];
        $bed->save();

        return response()->json([
            'bed_id' => $bed->bed_id,
            'daily_rate' => $bed->daily_rate,
        ]);
    }
}