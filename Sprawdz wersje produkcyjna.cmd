@echo off
setlocal
title PlaylistLab - wersja produkcyjna (test lokalny)
cd /d "%~dp0"
rem Buduje frontend (folder dist) i uruchamia go z backendu pod jednym adresem,
rem tak jak bedzie dzialac w internecie. Dane testowe trafiaja do osobnej bazy.

set "PLAYLISTLAB_NODE=node.exe"
where node.exe >nul 2>nul
if not errorlevel 1 goto check
set "PLAYLISTLAB_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%PLAYLISTLAB_NODE%" goto check
echo Nie znaleziono Node.js.
pause
exit /b 1

:check
if not exist "node_modules\vite\bin\vite.js" (
  echo Najpierw uruchom raz "Uruchom aplikacje.cmd" - przygotuje biblioteki.
  pause
  exit /b 1
)
if not exist "backend\.venv\Scripts\python.exe" (
  echo Najpierw uruchom raz "Uruchom aplikacje.cmd" - przygotuje backend.
  pause
  exit /b 1
)

echo Sprawdzam typy i buduje frontend...
"%PLAYLISTLAB_NODE%" "node_modules\typescript\bin\tsc" -b
if errorlevel 1 (
  echo Blad typow - popraw kod przed wystawieniem.
  pause
  exit /b 1
)
"%PLAYLISTLAB_NODE%" "node_modules\vite\bin\vite.js" build
if errorlevel 1 (
  pause
  exit /b 1
)

set "PLAYLISTLAB_STATIC_DIR=%~dp0dist"
set "PLAYLISTLAB_DB=%~dp0backend\data\produkcja-test.db"
set "PLAYLISTLAB_APP_URL=http://127.0.0.1:8080"
set "PLAYLISTLAB_ORIGINS=http://127.0.0.1:8080"
echo.
echo Wersja produkcyjna: http://127.0.0.1:8080  (zakonczenie: Ctrl+C)
start "" "http://127.0.0.1:8080/"
cd backend
".venv\Scripts\python.exe" -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8080
pause
