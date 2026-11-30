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
rem Wynik trafia tez do pliku test-results.txt (latwo go komus pokazac).
".venv\Scripts\python.exe" -m pytest -v -rs > test-results.txt 2>&1
type test-results.txt
pause
