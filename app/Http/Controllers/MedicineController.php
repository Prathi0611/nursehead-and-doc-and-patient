<?php

namespace App\Http\Controllers;

use App\Services\AuditLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MedicineController extends Controller
{
    // Medicine list with stock and price (all staff roles that the route allows)
    public function index()
    {
        return response()->json(
            DB::table('medicines')
                ->where('is_active', 1)
                ->orderBy('name')
                ->get([
                    'medicine_id', 'code', 'name', 'category', 'stock',
                    'reorder_level', 'unit_price', 'expiry',
                ])
        );
    }

    // Management adds a medicine with its price and reorder level
    public function store(Request $request)
    {
        $data = $this->validated($request, true);

        $code = 'MED-' . strtoupper(substr(md5(uniqid('', true)), 0, 6));

        $id = DB::table('medicines')->insertGetId([
            'code' => $code,
            'name' => $data['name'],
            'category' => $data['category'] ?? 'General',
            'stock' => $data['stock'] ?? 0,
            'reorder_level' => $data['reorder_level'] ?? 0,
            'unit_price' => $data['unit_price'],
            'expiry' => $data['expiry'] ?? null,
            'is_active' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        AuditLogger::record($request->user()->id, 'CREATE', 'medicine', $id);

        return response()->json(['medicine_id' => $id, 'code' => $code], 201);
    }

    // Management edits name, category, price, reorder level or expiry
    public function update(Request $request, int $medicine)
    {
        $exists = DB::table('medicines')->where('medicine_id', $medicine)->exists();
        if (!$exists) {
            return response()->json(['message' => 'Medicine not found.'], 404);
        }

        $data = array_filter($this->validated($request, false), fn ($v) => $v !== null);
        $data['updated_at'] = now();

        DB::table('medicines')->where('medicine_id', $medicine)->update($data);

        AuditLogger::record($request->user()->id, 'UPDATE', 'medicine', $medicine);

        return response()->json(['message' => 'Medicine updated.']);
    }

    // Management adds stock
    public function restock(Request $request, int $medicine)
    {
        $data = $request->validate([
            'amount' => 'required|integer|min:1|max:100000',
        ]);

        $exists = DB::table('medicines')->where('medicine_id', $medicine)->exists();
        if (!$exists) {
            return response()->json(['message' => 'Medicine not found.'], 404);
        }

        DB::table('medicines')
            ->where('medicine_id', $medicine)
            ->increment('stock', $data['amount'], ['updated_at' => now()]);

        AuditLogger::record($request->user()->id, 'RESTOCK', 'medicine', $medicine);

        return response()->json(['message' => 'Stock updated.']);
    }

    private function validated(Request $request, bool $creating): array
    {
        $required = $creating ? 'required' : 'sometimes|required';

        return $request->validate([
            'name' => $required . '|string|max:150',
            'category' => 'nullable|string|max:80',
            'stock' => 'nullable|integer|min:0',
            'reorder_level' => 'nullable|integer|min:0',
            'unit_price' => $required . '|numeric|min:0.01',
            'expiry' => 'nullable|date_format:Y-m',
        ]);
    }
}