@echo off
cd /d "%~dp0"
echo Dang cai/cap nhat thu vien...
call npm install --no-audit --no-fund
node server.js --demo --open
pause
