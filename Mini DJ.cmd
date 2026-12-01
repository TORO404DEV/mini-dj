@echo off
rem Mini DJ: double-click to start it (Windows). Needs Node 22+ and Brave, Chrome or Edge.
cd /d "%~dp0"
node server.cjs
pause
