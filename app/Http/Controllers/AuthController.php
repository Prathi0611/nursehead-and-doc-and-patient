<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Invalid email or password.'],
            ]);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'This account is disabled.'], 403);
        }

        $token = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $this->portalUser($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    /**
     * The user as the portals see them. A nurse who is her department's head gets the
     * HEADNURSE portal and her department name. Everyone else keeps the database role.
     */
    private function portalUser(User $user): array
    {
        $staff = DB::table('staff')
            ->join('departments', 'departments.department_id', '=', 'staff.department_id')
            ->where('staff.user_id', $user->id)
            ->first(['staff.is_head', 'departments.name as department']);

        $isHead = (bool) ($staff->is_head ?? false);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'portal' => $isHead ? 'HEADNURSE' : $user->role,
            'department' => $staff->department ?? null,
        ];
    }
}
