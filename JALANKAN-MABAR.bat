@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js dulu dari https://nodejs.org & pause & exit /b)
start "" http://localhost:3000
node mabar.js
pause
