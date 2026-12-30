<?php

namespace App\Http\Controllers;

use App\Models\ServicePrice;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServicePriceController extends Controller
{
    private const CATEGORIES = ['CONSULTATION', 'TEST', 'MEDICINE', 'OTHER'];

    // GET /api/prices  (MANAGEMENT, DOCTOR, RECEPTIONIST)
    // Returns active prices only. Optional ?category=CONSULTATION
    public function index(Request $request): JsonResponse
    {
        $query = ServicePrice::query()
            ->where('is_active', true)
            ->orderBy('category')
            ->orderBy('name');

        if ($request->filled('category')) {
            $query->where('category', strtoupper((string) $request->input('category')));
        }

        return response()->json($query->get());
    }

    // POST /api/admin/prices  (MANAGEMENT only)
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'category' => ['required', 'string', 'in:' . implode(',', self::CATEGORIES)],
            'department_id' => ['nullable', 'integer'],
            'unit_price' => ['required', 'numeric', 'min:0', 'max:1000000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $data['updated_by'] = $request->user()->id;
        $price = ServicePrice::create($data);

        AuditLogger::record($request->user()->id, 'PRICE_CREATED', 'service_price', $price->service_price_id);

        return response()->json($price, 201);
    }

    // PATCH /api/admin/prices/{servicePrice}  (MANAGEMENT only)
    public function update(Request $request, ServicePrice $servicePrice): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'category' => ['sometimes', 'required', 'string', 'in:' . implode(',', self::CATEGORIES)],
            'department_id' => ['sometimes', 'nullable', 'integer'],
            'unit_price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:1000000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $servicePrice->fill($data);
        $servicePrice->updated_by = $request->user()->id;
        $servicePrice->save();

        AuditLogger::record($request->user()->id, 'PRICE_UPDATED', 'service_price', $servicePrice->service_price_id);

        return response()->json($servicePrice);
    }
}