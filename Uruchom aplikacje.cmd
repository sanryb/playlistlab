@echo off
setlocal
title PlaylistLab v2 (nowy UX)
cd /d "%~dp0"

set "PLAYLISTLAB_NODE=node.exe"
where node.exe >nul 2>nul
if not errorlevel 1 goto deps
set "PLAYLISTLAB_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if exist "%PLAYLISTLAB_NODE%" goto deps
echo Nie znaleziono Node.js. Zainstaluj Node.js i uruchom ten plik ponownie.
pause
exit /b 1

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
echo PlaylistLab v2: otwieram http://127.0.0.1:5175/  (zakonczenie: Ctrl+C)
start "" "http://127.0.0.1:5175/#/playlists"
"%PLAYLISTLAB_NODE%" "node_modules\vite\bin\vite.js" --host 127.0.0.1
if errorlevel 1 pause
