# QGX Alpha-gen-x One-Command Startup Script
# Starts backend (Flask on port 5000) and frontend (http.server on port 8000)

Write-Host "Starting QGX Alpha-gen-x..." -ForegroundColor Cyan

# Check if venv exists
if (-Not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Host "ERROR: Virtual environment not found at .venv\" -ForegroundColor Red
    Write-Host "Run: python -m venv .venv" -ForegroundColor Yellow
    exit 1
}

# Start backend in background job
Write-Host "Starting Flask backend on http://localhost:5000..." -ForegroundColor Green
$backendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    & ".venv\Scripts\python.exe" backend/app.py
}

# Wait briefly for backend to initialize
Start-Sleep -Seconds 2

# Start frontend in background job
Write-Host "Starting frontend server on http://localhost:8000..." -ForegroundColor Green
$frontendJob = Start-Job -ScriptBlock {
    Set-Location $using:PWD
    & ".venv\Scripts\python.exe" -m http.server 8000
}

# Wait for servers to start
Start-Sleep -Seconds 1

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "QGX Alpha-gen-x is running!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Backend:  http://localhost:5000" -ForegroundColor Yellow
Write-Host "Frontend: http://localhost:8000" -ForegroundColor Yellow
Write-Host "`nOpen your browser to:" -ForegroundColor White
Write-Host "  http://localhost:8000/index.html" -ForegroundColor Magenta
Write-Host "`nPress Ctrl+C to stop all servers" -ForegroundColor White
Write-Host "========================================`n" -ForegroundColor Cyan

# Monitor jobs and keep script running
try {
    while ($true) {
        # Check if jobs are still running
        if ($backendJob.State -eq 'Completed' -or $backendJob.State -eq 'Failed') {
            Write-Host "Backend stopped unexpectedly" -ForegroundColor Red
            break
        }
        if ($frontendJob.State -eq 'Completed' -or $frontendJob.State -eq 'Failed') {
            Write-Host "Frontend stopped unexpectedly" -ForegroundColor Red
            break
        }
        Start-Sleep -Seconds 1
    }
}
finally {
    # Cleanup on exit
    Write-Host "`nStopping servers..." -ForegroundColor Yellow
    Stop-Job -Job $backendJob -ErrorAction SilentlyContinue
    Stop-Job -Job $frontendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $backendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $frontendJob -ErrorAction SilentlyContinue
    Write-Host "Servers stopped." -ForegroundColor Green
}
