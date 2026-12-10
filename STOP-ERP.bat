@echo off
echo Stopping MSRIM Digital Campus ERP...
pm2 stop msrim-erp
echo Done. The ERP will restart automatically on next login.
pause
