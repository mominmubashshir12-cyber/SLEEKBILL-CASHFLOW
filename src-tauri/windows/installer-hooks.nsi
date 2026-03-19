!macro NSIS_HOOK_PREINSTALL
  ; Kill any running Horizon Cashflow Manager and its sidecar
  ; This prevents Windows from locking api-server.exe during updates
  DetailPrint "Closing running Horizon processes..."
  nsExec::ExecToLog 'taskkill /F /IM "Horizon Cashflow Manager.exe"'
  nsExec::ExecToLog 'taskkill /F /IM "app.exe"'
  nsExec::ExecToLog 'taskkill /F /IM "api-server.exe"'
  ; Wait for processes to fully terminate
  Sleep 2000
  DetailPrint "All processes closed. Proceeding with installation..."
!macroend
