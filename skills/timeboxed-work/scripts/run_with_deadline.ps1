<#
 run_with_deadline.ps1 — PowerShell port of timeboxed-work's run_with_deadline.py
 Wraps a long command and terminates the child process tree when the timebox
 deadline is reached. No Python required.

 Usage:
   pwsh -File run_with_deadline.ps1 --state "<state_file>" -- <command> [args...]
#>
$ErrorActionPreference = "Stop"

$state = $null
$idx = -1
for ($i = 0; $i -lt $args.Count; $i++) {
    if ([string]$args[$i] -eq '--state') { $state = [string]$args[$i+1]; $idx = $i + 2; break }
}
if (-not $state) { throw "Pass --state <state_file>." }
if ($idx -ge $args.Count -or [string]$args[$idx] -ne '--') { throw "Use '--' before the command." }
$exe = [string]$args[$idx+1]
$cmdArgs = @()
if ($idx + 2 -lt $args.Count) { $cmdArgs = @($args[($idx+2)..($args.Count-1)]) }

if (-not (Test-Path $state)) { throw "No timebox state at $state." }
$s = Get-Content $state -Raw | ConvertFrom-Json
$deadline = [datetime]::Parse($s.deadline_at)
$remaining = [int]($deadline - (Get-Date)).TotalSeconds
if ($remaining -le 0) {
    Write-Output ([ordered]@{ stopped=$true; reason="timebox already expired"; command=$exe } | ConvertTo-Json -Compress)
    exit 124
}

$psi = [System.Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $exe
foreach ($a in $cmdArgs) { $psi.ArgumentList.Add([string]$a) }
$psi.UseShellExecute = $false
$psi.RedirectStandardOutput = $true
$psi.RedirectStandardError = $true
$p = [System.Diagnostics.Process]::new()
$p.StartInfo = $psi
$outHandler = [System.Diagnostics.DataReceivedEventHandler]{ param($sender,$e) if ($e.Data) { [Console]::Out.WriteLine($e.Data) } }
$errHandler = [System.Diagnostics.DataReceivedEventHandler]{ param($sender,$e) if ($e.Data) { [Console]::Error.WriteLine($e.Data) } }
$p.add_OutputDataReceived($outHandler)
$p.add_ErrorDataReceived($errHandler)
[void]$p.Start()
$p.BeginOutputReadLine()
$p.BeginErrorReadLine()

$timeoutMs = $remaining * 1000
$finished = $p.WaitForExit($timeoutMs)
$stopped = $false
if (-not $finished) {
    $stopped = $true
    try { Stop-Process -Id $p.Id -Force -ErrorAction Stop } catch {}
    [void]$p.WaitForExit(5000)
}
$code = $p.ExitCode
if ($stopped) { $code = 124 }
Write-Output ([ordered]@{ stopped=$stopped; exit_code=$code; deadline_at=$s.deadline_at; command=$exe; args=$cmdArgs } | ConvertTo-Json -Compress)
exit $code
