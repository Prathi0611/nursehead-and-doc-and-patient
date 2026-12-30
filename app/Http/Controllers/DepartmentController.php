<?php

namespace App\Http\Controllers;

use App\Models\Department;
use App\Services\AuditLogger;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    public function index()
    {
        return Department::orderBy('name')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100|unique:departments,name',
        ]);

        $department = Department::create($data);

        AuditLogger::record($request->user()->id, 'CREATE', 'department', $department->getKey());

        return response()->json($department, 201);
    }

    public function show(Department $department)
    {
        return $department;
    }

    public function update(Request $request, Department $department)
    {
        $data = $request->validate([
            'name' => 'required|string|max:100|unique:departments,name,' . $department->getKey() . ',' . $department->getKeyName(),
        ]);

        $department->update($data);

        AuditLogger::record($request->user()->id, 'UPDATE', 'department', $department->getKey());

        return $department;
    }

    public function destroy(Request $request, Department $department)
    {
        $departmentId = $department->getKey();

        $department->delete();

        AuditLogger::record($request->user()->id, 'DELETE', 'department', $departmentId);

        return response()->json(['message' => 'Department deleted.']);
    }
}