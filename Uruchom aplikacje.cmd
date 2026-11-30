@echo off
setlocal
title PlaylistLab
cd /d "%~dp0"

set "PLAYLISTLAB_NODE=node.exe"
where node.exe >nul 2>nul
if not errorlevel 1 goto backend
set "PLAYLISTLAB_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%PLAYLISTLAB_NODE%" goto backend
echo Nie znaleziono Node.js. Zainstaluj Node.js i uruchom ten plik ponownie.
pause
exit /b 1

:backend
rem Backend (konta i zapis planow na serwerze) startuje w osobnym oknie.
rem Bez Pythona aplikacja dziala dalej w trybie bez konta.
set "HAS_PY="
where py >nul 2>nul && set "HAS_PY=1"
if not defined HAS_PY (python --version >nul 2>nul && set "HAS_PY=1")
if exist "backend\.venv\Scripts\python.exe" set "HAS_PY=1"
if defined HAS_PY (
  start "PlaylistLab - backend" cmd /c call "%~dp0backend\Uruchom backend.cmd"
) else (
  echo Nie znaleziono Pythona - konta beda niedostepne, planer dziala w trybie bez konta.
)

:deps
rem Kopia korzysta z bibliotek oryginalnego projektu (lacze katalogow, oryginal nie jest zmieniany).
if exist "node_modules\vite\bin\vite.js" goto run
if not exist "..\playlistlab-frontend\node_modules\vite\bin\vite.js" (
  echo Nie znaleziono bibliotek w folderze playlistlab-frontend. Uruchom "pnpm install" w tym folderze.
  pause
  exit /b 1
)
mklink /J node_modules "..\playlistlab-frontend\node_modules" >nul

:run
echo PlaylistLab: otwieram http://127.0.0.1:5175/  (zakonczenie: Ctrl+C)
start "" "http://127.0.0.1:5175/#/playlists"
"%PLAYLISTLAB_NODE%" "node_modules\vite\bin\vite.js" --host 127.0.0.1
if errorlevel 1 pause
