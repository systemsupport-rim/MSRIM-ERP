@echo off
echo.
echo ================================================================
echo   MS Ramaiah Institute of Management - MSRIM Digital Campus
echo   ERP Portal v3.4 - Proprietary Software
echo   Owner: M S Ramaiah Institute of Management, Bangalore
echo   All Rights Reserved (c) 2024-2026
echo ================================================================
echo.
echo  Modules: 110+ ^| Users: 9 Roles ^| Features: 200+
echo ================================================================
echo.

cd /d "%~dp0"

:: Build frontend if not built yet
if not exist "%~dp0frontend\dist\index.html" (
  echo [!] Frontend not built yet. Building now...
  cd /d "%~dp0frontend"
  call npm run build
  cd /d "%~dp0"
)

:: Check if ERP is already running via PM2
pm2 describe msrim-erp > nul 2>&1
if %errorlevel%==0 (
  echo [*] ERP is already running via PM2.
  pm2 status msrim-erp
) else (
  echo [1/1] Starting MSRIM ERP with PM2 (auto-restart enabled)...
  pm2 start ecosystem.config.js
  pm2 save
)

timeout /t 2 /nobreak > nul

echo.
echo ================================================================
echo  MSRIM Digital Campus ERP is RUNNING!
echo.
echo  Dashboard:   http://localhost:5000/dashboard
echo  Portal URL:  http://localhost:5000
echo  API Health:  http://localhost:5000/api/health
echo.
echo  Login Credentials:
echo   Admin:    systemsupport@msrim.org  / support@2026
echo   Student:  student1                / Stu@123
echo   Accounts: accounts                / Acc@123
echo.
echo  Auto-start: ON (runs on every Windows login)
echo  To stop:    pm2 stop msrim-erp
echo  To view log:pm2 logs msrim-erp
echo ================================================================
echo.

start http://localhost:5000/dashboard
