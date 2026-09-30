@echo off
cd /d "%~dp0"
node scripts\setup.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
start http://localhost:8080
node --env-file-if-exists=.env server/index.ts
pause
