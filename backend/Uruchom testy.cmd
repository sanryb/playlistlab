@echo off
setlocal
title PlaylistLab - testy backendu
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Najpierw uruchom raz "Uruchom backend.cmd" - utworzy srodowisko Pythona.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements-dev.txt
".venv\Scripts\python.exe" -m pytest -v
pause
