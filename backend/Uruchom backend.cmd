@echo off
setlocal
title PlaylistLab - backend (FastAPI)
cd /d "%~dp0"

if exist ".venv\Scripts\python.exe" goto install
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY (python --version >nul 2>nul && set "PY=python")
if not defined PY (
  echo Nie znaleziono Pythona 3.10 lub nowszego.
  echo Zainstaluj go ze strony https://www.python.org/downloads/ i uruchom ten plik ponownie.
  pause
  exit /b 1
)
echo Tworze srodowisko Pythona w folderze backend\.venv ...
%PY% -m venv .venv
if errorlevel 1 (
  echo Nie udalo sie utworzyc srodowiska .venv.
  pause
  exit /b 1
)

:install
rem Biblioteki instalujemy tylko przy pierwszym uruchomieniu albo po zmianie requirements.txt.
fc /b requirements.txt .venv\requirements.installed >nul 2>nul && goto audio
echo Instaluje biblioteki backendu (pierwsze uruchomienie, potrzebny internet)...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 (
  echo Instalacja bibliotek nie powiodla sie. Sprawdz polaczenie z internetem.
  pause
  exit /b 1
)
copy /y requirements.txt .venv\requirements.installed >nul
goto audio

:audio
rem Analiza nagran (librosa) jest opcjonalna - gdy instalacja sie nie uda, backend dziala bez niej.
fc /b requirements-audio.txt .venv\audio.installed >nul 2>nul && goto run
echo Instaluje biblioteke librosa do analizy BPM (pierwsze uruchomienie, moze potrwac kilka minut)...
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements-audio.txt
if errorlevel 1 (
  echo.
  echo UWAGA: nie udalo sie zainstalowac librosa. Backend dziala, ale bez automatycznego wykrywania BPM.
  echo Sprobuj ponownie pozniej albo zainstaluj recznie: .venv\Scripts\python -m pip install -r requirements-audio.txt
  echo.
  goto run
)
copy /y requirements-audio.txt .venv\audio.installed >nul

:run
echo.
echo Backend PlaylistLab: http://127.0.0.1:8000
echo Dokumentacja API:    http://127.0.0.1:8000/api/docs
echo Zakonczenie: zamknij to okno albo nacisnij Ctrl+C.
echo.
".venv\Scripts\python.exe" -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
pause
