@echo off
cd /d "%~dp0"
echo Starting IRON VANGUARD: RED SHORE on http://localhost:8080 ...
start "" http://localhost:8080
node server.mjs
pause
