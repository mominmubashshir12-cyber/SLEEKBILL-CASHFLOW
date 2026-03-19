@echo off
echo ============================================
echo   Horizon Cashflow Manager - Pre-Install Fix
echo ============================================
echo.
echo This script will close any running Horizon processes
echo so the installer can update all files properly.
echo.

echo Closing Horizon Cashflow Manager...
taskkill /F /IM "Horizon Cashflow Manager.exe" >nul 2>&1
taskkill /F /IM "app.exe" >nul 2>&1

echo Closing background API server...
taskkill /F /IM "api-server.exe" >nul 2>&1

echo.
echo Waiting for processes to terminate...
timeout /t 3 /nobreak >nul

echo.
echo ============================================
echo   All processes closed successfully!
echo   You can now run the Setup installer.
echo ============================================
echo.
pause
