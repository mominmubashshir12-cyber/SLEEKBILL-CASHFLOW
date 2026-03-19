@echo off
setlocal enabledelayedexpansion
echo ============================================================
echo   Horizon Cashflow Manager - Complete Installer
echo   This will close any running processes and install the update.
echo ============================================================
echo.

:: Step 1: Kill any running Horizon processes
echo [Step 1/4] Closing running applications...
taskkill /F /IM "Horizon Cashflow Manager.exe" >nul 2>&1
taskkill /F /IM "app.exe" >nul 2>&1
taskkill /F /IM "api-server.exe" >nul 2>&1
echo   Done.

:: Step 2: Wait for processes to fully terminate
echo [Step 2/4] Waiting for processes to terminate...
timeout /t 5 /nobreak >nul
echo   Done.

:: Step 3: Force-delete the old api-server.exe to guarantee overwrite
echo [Step 3/4] Removing old backend engine...
set "APP_DIR=%LOCALAPPDATA%\Horizon Cashflow Manager"
if exist "%APP_DIR%\api-server.exe" (
    del /F /Q "%APP_DIR%\api-server.exe" >nul 2>&1
    if exist "%APP_DIR%\api-server.exe" (
        echo   WARNING: Could not delete old file. Retrying...
        timeout /t 3 /nobreak >nul
        taskkill /F /IM "api-server.exe" >nul 2>&1
        timeout /t 2 /nobreak >nul
        del /F /Q "%APP_DIR%\api-server.exe" >nul 2>&1
    )
    echo   Old engine removed.
) else (
    echo   No old engine found (fresh install).
)

:: Step 4: Launch the installer from the same directory as this batch file
echo [Step 4/4] Starting installer...
set "SETUP_FILE="
for %%f in ("%~dp0Horizon Cashflow Manager*setup*.exe") do set "SETUP_FILE=%%f"

if defined SETUP_FILE (
    echo   Found: !SETUP_FILE!
    echo.
    echo   The installer will now open. Follow the on-screen instructions.
    echo   DO NOT close this window until the installation is complete.
    echo.
    start /wait "" "!SETUP_FILE!"
    echo.
    echo ============================================================
    echo   Installation complete! You can now open Horizon Cashflow Manager.
    echo ============================================================
) else (
    echo   ERROR: Could not find setup file!
    echo   Please make sure the setup .exe file is in the same folder as this script.
    echo   Expected: "Horizon Cashflow Manager_x.x.x_x64-setup.exe"
)

echo.
pause
