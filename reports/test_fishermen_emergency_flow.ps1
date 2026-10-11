# ========================================================================
# SeaSense AI — Automated End-to-End Fishermen & Emergency Response Test
# ========================================================================

Write-Host "========================================================================" -ForegroundColor Cyan
Write-Host "      SEASENSE AI — FISHERMEN PWA & EMERGENCY COMMAND TEST SUITE        " -ForegroundColor Cyan
Write-Host "========================================================================" -ForegroundColor Cyan

$TotalTests = 7
$PassedTests = 0

function Assert-Test {
    param(
        [string]$TestId,
        [string]$Description,
        [bool]$Condition,
        [string]$Detail
    )

    if ($Condition) {
        $global:PassedTests++
        Write-Host " [$TestId] PASS - $Description" -ForegroundColor Green
        Write-Host "         Detail: $Detail" -ForegroundColor DarkGray
    } else {
        Write-Host " [$TestId] FAIL - $Description" -ForegroundColor Red
        Write-Host "         Detail: $Detail" -ForegroundColor Yellow
    }
}

# 1. Test Ingestion Server Health
try {
    $health = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/sos" -Method Get
    Assert-Test -TestId "TC-FE-01" -Description "Emergency SOS Ingestion Listener Health" -Condition ($null -ne $health) -Detail "Port 3000 online, Active alerts count queryable"
} catch {
    Assert-Test -TestId "TC-FE-01" -Description "Emergency SOS Ingestion Listener Health" -Condition $false -Detail $_.Exception.Message
}

# 2. Test Mobile SOS Distress Trigger (Simulating Fisherman PWA / Satellite Uplink)
try {
    $sosPayload = @{
        vessel_id = "VESSEL-PK-082"
        vessel_name = "Al-Madina (PK-082)"
        latitude = 24.8143
        longitude = 66.9806
        sos_type = "ENGINE_FAILURE"
        crew_count = 6
    } | ConvertTo-Json

    $triggerRes = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/sos/trigger" -Method Post -Body $sosPayload -ContentType "application/json"
    $isTriggered = ($triggerRes.status -eq "success" -and $triggerRes.alert.vessel_id -eq "VESSEL-PK-082")
    Assert-Test -TestId "TC-FE-02" -Description "Fisherman Mobile SOS Distress Broadcast" -Condition $isTriggered -Detail "SOS Registered with ID: $($triggerRes.alert.id), Souls on Board: 6"
} catch {
    Assert-Test -TestId "TC-FE-02" -Description "Fisherman Mobile SOS Distress Broadcast" -Condition $false -Detail $_.Exception.Message
}

# 3. Test Active Distress Queue for Admin Command Center
try {
    $activeSos = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/sos" -Method Get
    $hasActive = ($activeSos.active_count -ge 1)
    Assert-Test -TestId "TC-FE-03" -Description "Office Admin Emergency Broadcast Detection" -Condition $hasActive -Detail "Active SOS Count: $($activeSos.active_count) unacknowledged beacons detected"
} catch {
    Assert-Test -TestId "TC-FE-03" -Description "Office Admin Emergency Broadcast Detection" -Condition $false -Detail $_.Exception.Message
}

# 4. Test Mutual Aid Nearest Sister Fleet Spatial Query
try {
    $aid = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/mutual-aid?lat=24.8143&lon=66.9806" -Method Get
    $hasVessels = ($aid.nearest_count -ge 3 -and $aid.vessels[0].distance_nm -gt 0)
    $closest = $aid.vessels[0]
    Assert-Test -TestId "TC-FE-04" -Description "Nearest Fleet Mutual Aid Spatial Query" -Condition $hasVessels -Detail "Closest sister vessel: $($closest.vessel_name) ($($closest.distance_nm) NM away, ETA: $($closest.eta_minutes) min)"
} catch {
    Assert-Test -TestId "TC-FE-04" -Description "Nearest Fleet Mutual Aid Spatial Query" -Condition $false -Detail $_.Exception.Message
}

# 5. Test Live Trailing Breadcrumb Trail Engine
try {
    $trail = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/trail?vessel_id=VESSEL-PK-082" -Method Get
    $hasTrail = ($null -ne $trail.trail -and $trail.total_points -ge 1)
    Assert-Test -TestId "TC-FE-05" -Description "Dynamic Breadcrumb Trailing Polyline Stream" -Condition $hasTrail -Detail "Breadcrumb trail points generated: $($trail.total_points)"
} catch {
    Assert-Test -TestId "TC-FE-05" -Description "Dynamic Breadcrumb Trailing Polyline Stream" -Condition $false -Detail $_.Exception.Message
}

# 6. Test Office Admin Alarm Acknowledgment & Duty Officer Audit
try {
    $ackPayload = @{
        vessel_id = "VESSEL-PK-082"
        responder_name = "Chief Duty Officer (HQ)"
    } | ConvertTo-Json

    $ackRes = Invoke-RestMethod -Uri "http://localhost:3000/api/gps/sos/acknowledge" -Method Post -Body $ackPayload -ContentType "application/json"
    $isAcked = ($ackRes.status -eq "success" -and $ackRes.alert.acknowledged -eq $true)
    Assert-Test -TestId "TC-FE-06" -Description "Office Admin Siren Mute & Audit Acknowledgment" -Condition $isAcked -Detail "Acknowledged by: $($ackRes.alert.acknowledged_by) at $($ackRes.alert.acknowledged_at)"
} catch {
    Assert-Test -TestId "TC-FE-06" -Description "Office Admin Siren Mute & Audit Acknowledgment" -Condition $false -Detail $_.Exception.Message
}

# 7. Test Fisherman Crew Mobile App Route & Standalone PWA
try {
    $crewPage = Invoke-WebRequest -Uri "http://localhost:3001/crew" -UseBasicParsing
    $isOk = ($crewPage.StatusCode -eq 200 -and $crewPage.Content -like "*SeaSense*")
    Assert-Test -TestId "TC-FE-07" -Description "Fisherman Mobile PWA (Tactile PIN & HUD Cockpit)" -Condition $isOk -Detail "Next.js Mobile PWA rendered with 200 OK"
} catch {
    Assert-Test -TestId "TC-FE-07" -Description "Fisherman Mobile PWA (Tactile PIN & HUD Cockpit)" -Condition $false -Detail $_.Exception.Message
}

Write-Host "========================================================================" -ForegroundColor Cyan
Write-Host " RESULT: $PassedTests / $TotalTests Tests Passed ($([math]::Round(($PassedTests / $TotalTests) * 100))% Pass Rate)" -ForegroundColor Cyan
Write-Host "========================================================================" -ForegroundColor Cyan
