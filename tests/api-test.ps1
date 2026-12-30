param([string]$Base = "http://127.0.0.1:8000/api")

$script:pass = 0
$script:fail = 0

function Login($email) {
    $body = @{ email = $email; password = "Password@123" } | ConvertTo-Json
    $r = Invoke-RestMethod -Method Post -Uri "$Base/login" -ContentType "application/json" -Body $body
    return @{ Authorization = "Bearer $($r.token)"; Accept = "application/json" }
}

function Call($method, $path, $headers, $body = $null) {
    $p = @{ Method = $method; Uri = "$Base$path"; Headers = $headers; ContentType = "application/json" }
    if ($body) { $p.Body = ($body | ConvertTo-Json -Compress) }
    try {
        $null = Invoke-RestMethod @p
        return 200
    } catch {
        return [int]$_.Exception.Response.StatusCode.value__
    }
}

function Check($name, $expected, $actual) {
    if ($expected -eq "ok") { $ok = ($actual -eq 200) } else { $ok = ($actual -eq $expected) }
    if ($ok) {
        $script:pass++
        Write-Host "PASS  $name ($actual)" -ForegroundColor Green
    } else {
        $script:fail++
        Write-Host "FAIL  $name expected $expected, got $actual" -ForegroundColor Red
    }
}

$doc = Login "doctor@hms.test"
$nur = Login "nurse@hms.test"
$mgmt = Login "management@hms.test"
$pat = Login "patient@hms.test"

Write-Host "`n--- Management ---" -ForegroundColor Cyan
Check "management lists departments" "ok" (Call GET "/departments" $mgmt)
$deptName = "Test-" + (Get-Date -Format "HHmmss")
Check "management creates department" "ok" (Call POST "/departments" $mgmt @{ name = $deptName })
Check "patient cannot list departments" 403 (Call GET "/departments" $pat)

Write-Host "`n--- Patient ---" -ForegroundColor Cyan
$slot = (Get-Date).AddDays((Get-Random -Minimum 20 -Maximum 300)).Date.AddHours(9).ToString("yyyy-MM-dd HH:mm:ss")
Check "patient books appointment" "ok" (Call POST "/appointments" $pat @{ doctor_id = 1; slot_start = $slot })
Check "patient lists appointments" "ok" (Call GET "/appointments" $pat)
Check "patient cannot list patients" 403 (Call GET "/patients" $pat)

Write-Host "`n--- Nurse ---" -ForegroundColor Cyan
Check "nurse lists patients" "ok" (Call GET "/patients" $nur)
$vitals = @{ temperature = 37; blood_pressure = "118/76"; pulse = 70; spo2 = 98; weight = 66 }
Check "nurse records vitals" "ok" (Call POST "/patients/1/vitals" $nur $vitals)
Check "nurse views vitals" "ok" (Call GET "/patients/1/vitals" $nur)
Check "nurse marks bed occupied" "ok" (Call PATCH "/beds/1/status" $nur @{ status = "OCCUPIED" })
Check "nurse marks bed free" "ok" (Call PATCH "/beds/1/status" $nur @{ status = "FREE" })

Write-Host "`n--- Doctor ---" -ForegroundColor Cyan
Check "doctor lists consultations" "ok" (Call GET "/consultations" $doc)
Check "doctor searches doctors" "ok" (Call GET "/doctors?search=doctor" $doc)
$rx = @{ medicine = "Paracetamol"; dosage = "500 mg"; frequency = "Twice daily"; duration = "5 days" }
Check "doctor adds prescription" "ok" (Call POST "/consultations/1/prescriptions" $doc $rx)
Check "patient cannot add prescription" 403 (Call POST "/consultations/1/prescriptions" $pat $rx)
Check "lab result not recorded yet" 404 (Call GET "/lab-orders/1/result" $doc)
Check "unknown lab order returns 404" 404 (Call GET "/lab-orders/999/result" $mgmt)

Write-Host "`n$script:pass passed, $script:fail failed" -ForegroundColor Yellow