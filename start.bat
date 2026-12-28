@echo off
rem Starts the whole project fresh: old copies are stopped first. Keep this window open.
cd /d "%~dp0"
call npm run restart
pause
