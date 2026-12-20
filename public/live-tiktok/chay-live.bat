@echo off
cd /d "%~dp0"
REM Sua ten TikTok cua ban o dong duoi (khong can dau @)
set TIKTOK=vuihoctienghan.online
call npm install --no-audit --no-fund
node server.js %TIKTOK% --open
pause
