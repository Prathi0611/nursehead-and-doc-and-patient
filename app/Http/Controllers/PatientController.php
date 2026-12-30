<?php

namespace App\Http\Controllers;

use App\Models\Patient;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PatientController extends Controller
{
    // Nurses and management register a new patient: a login account plus a patient record
    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'date_of_birth' => 'required|date|before:today',
            'gender' => 'required|string|max:20',
            'phone' => 'required|string|max:20',
            'address' => 'nullable|string|max:255',
            'allergies' => 'nullable|string',
            'emergency_contact' => 'nullable|string|max:20',
        ]);

        $patient = DB::transaction(function () use ($data) {
            // The User model hashes the password automatically
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'role' => 'PATIENT',
                'is_active' => true,
            ]);

            return Patient::create([
                'user_id' => $user->id,
                'full_name' => $data['name'],
                'date_of_birth' => $data['date_of_birth'],
                'gender' => $data['gender'],
                'phone' => $data['phone'],
                'address' => $data['address'] ?? null,
                'allergies' => $data['allergies'] ?? null,
                'emergency_contact' => $data['emergency_contact'] ?? null,
            ]);
        });

        return response()->json($patient, 201);
    }
}