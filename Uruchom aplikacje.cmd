@echo off
setlocal
title PlaylistLab AI
cd /d "%~dp0"
set "PLAYLISTLAB_NODE=node.exe"
where node.exe >nul 2>nul
if not errorlevel 1 goto run
set "PLAYLISTLAB_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%PLAYLISTLAB_NODE%" goto run
echo Nie znaleziono Node.js. Zainstaluj Node.js i uruchom ten plik ponownie.
pause
exit /b 1
:run
"%PLAYLISTLAB_NODE%" "otworz.cjs"
if errorlevel 1 pause
