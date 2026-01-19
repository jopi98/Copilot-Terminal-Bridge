# Copilot Terminal Bridge Helper Functions
# Source this file in your PowerShell session: . .\copilot-client.ps1

$script:BridgeUrl = "http://localhost:3000"

function New-TerminalSession {
    param(
        [string]$Shell = "powershell.exe",
        [int]$Cols = 120,
        [int]$Rows = 30,
        [switch]$NoAutoOpen
    )
    
    $body = @{
        shell = $Shell
        cols = $Cols
        rows = $Rows
        autoOpen = -not $NoAutoOpen.IsPresent
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BridgeUrl/session/create" -Method Post -Body $body -ContentType "application/json"
    
    if (-not $NoAutoOpen.IsPresent) {
        Write-Host "✓ Terminal window opened automatically" -ForegroundColor Green
    }
    
    return $response.session
}

function Get-TerminalSessions {
    $response = Invoke-RestMethod -Uri "$BridgeUrl/sessions" -Method Get
    return $response.sessions
}

function Write-TerminalSession {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId,
        
        [Parameter(Mandatory=$true)]
        [string]$Data,
        
        [string]$Colorize = $null
    )
    
    $body = @{
        data = $Data
    }
    
    if ($Colorize) {
        $body.colorize = $Colorize
    }
    
    $bodyJson = $body | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BridgeUrl/session/$SessionId/write" -Method Post -Body $bodyJson -ContentType "application/json"
    return $response
}

function Get-TerminalScreen {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId
    )
    
    $response = Invoke-RestMethod -Uri "$BridgeUrl/session/$SessionId/screen" -Method Get
    return $response
}

function Resize-TerminalSession {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId,
        
        [Parameter(Mandatory=$true)]
        [int]$Cols,
        
        [Parameter(Mandatory=$true)]
        [int]$Rows
    )
    
    $body = @{
        cols = $Cols
        rows = $Rows
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BridgeUrl/session/$SessionId/resize" -Method Post -Body $body -ContentType "application/json"
    return $response
}

function Remove-TerminalSession {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId
    )
    
    $response = Invoke-RestMethod -Uri "$BridgeUrl/session/$SessionId" -Method Delete
    return $response
}

# Helper: Send command with Enter
function Send-TerminalCommand {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId,
        
        [Parameter(Mandatory=$true)]
        [string]$Command,
        
        [switch]$Annotate
    )
    
    if ($Annotate) {
        # Send as comment to avoid parsing issues
        Write-TerminalSession -SessionId $SessionId -Data "# [Copilot: $Command]`r" -Colorize "gray"
    }
    
    Write-TerminalSession -SessionId $SessionId -Data "$Command`r"
}

# Helper: Read and display screen
function Show-TerminalScreen {
    param(
        [Parameter(Mandatory=$true)]
        [string]$SessionId
    )
    
    $screen = Get-TerminalScreen -SessionId $SessionId
    Write-Host "=== Terminal Screen (Session: $SessionId) ===" -ForegroundColor Cyan
    Write-Host $screen.screen
    Write-Host "=== End of Screen ===" -ForegroundColor Cyan
}

Write-Host "✓ Terminal Bridge client functions loaded" -ForegroundColor Green
Write-Host "Available commands:" -ForegroundColor Yellow
Write-Host "  New-TerminalSession, Get-TerminalSessions" -ForegroundColor Gray
Write-Host "  Write-TerminalSession, Get-TerminalScreen" -ForegroundColor Gray
Write-Host "  Send-TerminalCommand, Show-TerminalScreen" -ForegroundColor Gray
Write-Host "  Resize-TerminalSession, Remove-TerminalSession" -ForegroundColor Gray
