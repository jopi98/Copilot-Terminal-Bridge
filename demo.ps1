# Demo: Copilot interacting with a terminal session
# This demonstrates what Copilot can do with the terminal bridge

Write-Host "`n=== Terminal Bridge Demo ===" -ForegroundColor Cyan
Write-Host "This demo shows how Copilot can interact with terminal applications`n" -ForegroundColor Gray

# Load client functions
. .\copilot-client.ps1

Write-Host "`n[1] Creating a new terminal session..." -ForegroundColor Yellow
$session = New-TerminalSession -Shell "powershell.exe"
$sid = $session.id
Write-Host "    Session ID: $sid" -ForegroundColor Green

Write-Host "`n[2] 🪟 A Windows Terminal window should have opened automatically!" -ForegroundColor Yellow
Write-Host "    Watch that window to see Copilot's actions in real-time" -ForegroundColor Cyan
Write-Host "    (If it didn't open, manually connect with: node terminal-client.js $sid)" -ForegroundColor Gray

Write-Host "`n[3] Copilot sends commands with annotations..." -ForegroundColor Yellow
Start-Sleep -Seconds 2

Send-TerminalCommand -SessionId $sid -Command "Write-Host 'Hello from Copilot!' -ForegroundColor Cyan" -Annotate
Start-Sleep -Seconds 1

Send-TerminalCommand -SessionId $sid -Command "Get-Location" -Annotate
Start-Sleep -Seconds 1

Send-TerminalCommand -SessionId $sid -Command "Get-ChildItem | Select-Object -First 5" -Annotate
Start-Sleep -Seconds 2

Write-Host "`n[4] Copilot reads what's on the screen..." -ForegroundColor Yellow
$screen = Get-TerminalScreen -SessionId $sid
Write-Host "`nCurrent screen content ($($screen.lines.Count) lines):" -ForegroundColor Gray
Write-Host "─────────────────────────────────────────" -ForegroundColor DarkGray
Write-Host $screen.screen
Write-Host "─────────────────────────────────────────" -ForegroundColor DarkGray

Write-Host "`n[5] Copilot can detect patterns and respond..." -ForegroundColor Yellow
Write-Host "    Example: If screen contains 'error', Copilot can debug" -ForegroundColor Gray
Write-Host "    Example: If screen shows a prompt, Copilot can respond" -ForegroundColor Gray

Write-Host "`n[6] Demo complete! Session still active." -ForegroundColor Green
Write-Host "    Connect with: node terminal-client.js $sid" -ForegroundColor Cyan
Write-Host "    Or continue interacting via PowerShell functions`n" -ForegroundColor Gray

# Keep session alive
Write-Host "Session ID saved in `$global:demoSessionId" -ForegroundColor Yellow
$global:demoSessionId = $sid
