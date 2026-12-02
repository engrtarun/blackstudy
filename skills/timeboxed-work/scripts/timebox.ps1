<#
 timebox.ps1 — PowerShell port of timeboxed-work's scripts/timebox.py
 No Python required. Same CLI shape as the original Python script.

 Usage:
   pwsh -File timebox.ps1 start "15m" --mode soft --intent bounded --id agent-a
   pwsh -File timebox.ps1 check --id agent-a
   pwsh -File timebox.ps1 check --state "<state_file>"
   pwsh -File timebox.ps1 summary --id agent-a
   pwsh -File timebox.ps1 cleanup --id agent-a
#>
$ErrorActionPreference = "Stop"

function Parse-Budget([string]$s, [datetime]$now) {
    if ($s -match '^\s*until\s+(\d{1,2}):(\d{2})\s*$') {
        $h = [int]$Matches[1]; $m = [int]$Matches[2]
        $d = [datetime]::new($now.Year, $now.Month, $now.Day, $h, $m, 0)
        if ($d -le $now) { $d = $d.AddDays(1) }
        return @{ seconds = [int]($d - $now).TotalSeconds; deadline = $d }
    }
    $t = $s -replace '\s',''
    $total = 0
    $m1 = [regex]::Matches($t, '(\d+(?:\.\d+)?)\s*(小时|分钟|秒|h|hr|hrs|hour|hours|m|min|mins|minute|minutes|s|sec|secs|second|seconds)')
    if ($m1.Count -gt 0) {
        foreach ($mm in $m1) {
            $v = [double]$mm.Groups[1].Value
            $unit = $mm.Groups[2].Value.ToLower()
            switch -Regex ($unit) {
                '^(小时|hours?|hrs?|h)$'     { $total += $v * 3600 }
                '^(分钟|minutes?|mins?|m)$'  { $total += $v * 60 }
                '^(秒|seconds?|secs?|s)$'    { $total += $v }
            }
        }
    } elseif ($t -match '^(\d+(?:\.\d+)?)$') {
        $total = [double]$Matches[1] * 60
    } else {
        throw "Cannot parse budget '$s'. Use e.g. '15m', '90min', '1h', '3h15m', 'until 18:30'."
    }
    if ($total -le 0) { throw "Budget must be positive." }
    return @{ seconds = [int]$total; deadline = $now.AddSeconds($total) }
}

function Get-Root {
    if ($env:TIMEBOX_ROOT) { return $env:TIMEBOX_ROOT }
    return (Join-Path $env:TEMP "opencode\timebox")
}
function Get-StatePath($id, $state) {
    if ($state) { return $state }
    if (-not $id) { throw "Pass --id or --state." }
    return (Join-Path (Join-Path (Get-Root) $id) "state.json")
}
function Load-State($path) {
    if (-not (Test-Path $path)) { throw "No timebox state at $path. Run 'start' first." }
    return (Get-Content $path -Raw | ConvertFrom-Json)
}
function Save-State($path, $obj) {
    $dir = Split-Path -Parent $path
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $obj | ConvertTo-Json -Depth 5 | Set-Content -Path $path -Encoding utf8
}
function Buffer-Seconds([int]$duration) {
    if ($duration -lt 600) { return 90 }
    return [int][Math]::Max(300, [Math]::Min(600, [Math]::Round($duration * 0.1)))
}
function Emit($obj) { $obj | ConvertTo-Json -Depth 5 -Compress }

if ($args.Count -lt 1) { throw "Usage: timebox.ps1 start|check|summary|cleanup ..." }
$cmd = $args[0].ToLower()
$budget = $null; $mode = "soft"; $intent = "bounded"; $id = $null; $state = $null
$pos = @()
for ($i = 1; $i -lt $args.Count; $i++) {
    $a = [string]$args[$i]
    switch -Regex ($a) {
        '^--mode$'   { $mode = [string]$args[++$i] }
        '^--intent$' { $intent = [string]$args[++$i] }
        '^--id$'     { $id = [string]$args[++$i] }
        '^--state$'  { $state = [string]$args[++$i] }
        '^--budget$' { $budget = [string]$args[++$i] }
        default      { if ($a -and -not $a.StartsWith('--')) { $pos += $a } }
    }
}
if (-not $id -and -not $state) { $id = "auto-" + [guid]::NewGuid().ToString("N").Substring(0,8) }
$now = Get-Date

switch ($cmd) {
    "start" {
        if (-not $budget -and $pos.Count -gt 0) { $budget = $pos[0] }
        if (-not $budget) { throw "start needs a budget, e.g. '15m'." }
        if ($mode -notin @("soft","guarded","hard")) { throw "mode must be soft|guarded|hard" }
        if ($intent -notin @("bounded","stretch")) { throw "intent must be bounded|stretch" }
        $p = Parse-Budget $budget $now
        $sp = Get-StatePath $id $state
        $o = [ordered]@{
            timebox_id        = $id
            state_file        = $sp
            created_at        = $now.ToString("o")
            deadline_at       = $p.deadline.ToString("o")
            duration_seconds  = $p.seconds
            finalization_buffer_seconds = (Buffer-Seconds $p.seconds)
            mode              = $mode
            intent            = $intent
            status            = "active"
            waiting_counts    = $true
        }
        Save-State $sp $o
        Emit ([ordered]@{ timebox_id=$id; state_file=$sp; deadline_at=$p.deadline.ToString("o"); duration_seconds=$p.seconds; mode=$mode; intent=$intent; status="active" })
    }
    "check" {
        $sp = Get-StatePath $id $state
        $s = Load-State $sp
        $deadline = [datetime]::Parse($s.deadline_at)
        $rem = [int]($deadline - $now).TotalSeconds
        $buf = [int]$s.finalization_buffer_seconds
        if ($rem -le 0) { $st = "expired" } elseif ($rem -le $buf) { $st = "finalizing" } else { $st = "active" }
        Emit ([ordered]@{ timebox_id=$s.timebox_id; state_file=$sp; status=$st; remaining_seconds=$rem; deadline_at=$s.deadline_at; mode=$s.mode; intent=$s.intent; finalization_buffer_seconds=$buf })
    }
    "summary" {
        $sp = Get-StatePath $id $state
        $s = Load-State $sp
        $deadline = [datetime]::Parse($s.deadline_at)
        $rem = [int]($deadline - $now).TotalSeconds
        Emit ([ordered]@{
            timebox_id=$s.timebox_id; state_file=$sp; created_at=$s.created_at; deadline_at=$s.deadline_at
            duration_seconds=[int]$s.duration_seconds; mode=$s.mode; intent=$s.intent
            remaining_seconds=$rem; status=$(if($rem -le 0){"expired"}elseif($rem -le [int]$s.finalization_buffer_seconds){"finalizing"}else{"active"})
            planning = "Identify must/should/could; reserve finalization buffer; checkpoint cadence min(15m, max(5m, remaining/4))."
        })
    }
    "cleanup" {
        $sp = Get-StatePath $id $state
        if (-not (Test-Path $sp)) { Write-Output "NOOP: no state at $sp"; return }
        Remove-Item $sp -Force
        $dir = Split-Path -Parent $sp
        if ((Get-ChildItem $dir -Force -ErrorAction SilentlyContinue | Measure-Object).Count -eq 0) { Remove-Item $dir -Force }
        Emit ([ordered]@{ cleaned=$true; state_file=$sp })
    }
    default { throw "Unknown command '$cmd'. Use start|check|summary|cleanup." }
}
