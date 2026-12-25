@echo off
setlocal
title NETRA
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo NETRA needs Node.js. Install it from https://nodejs.org, then open this file again.
  goto stopped
)
set "PY="
for %%P in ("py -3" "python") do if not defined PY (
  %%~P -c "import sys; sys.exit(sys.version_info < (3, 12))" >nul 2>nul && set "PY=%%~P"
)
if not defined PY (
  echo NETRA needs Python 3.12 or newer. Install it from https://www.python.org, then open this file again.
  goto stopped
)

rem Installs only when something it depends on has changed.
fc /b backend\pyproject.toml backend\.venv\installed.txt >nul 2>nul
if errorlevel 1 (
  echo Setting up NETRA. This takes a few minutes, only the first time.
  if not exist backend\.venv\Scripts\python.exe %PY% -m venv backend\.venv || goto failed
  backend\.venv\Scripts\python -m pip install --quiet --disable-pip-version-check -c backend\constraints.txt .\backend || goto failed
  copy /y backend\pyproject.toml backend\.venv\installed.txt >nul
)
fc /b frontend\package-lock.json frontend\node_modules\installed.txt >nul 2>nul
if errorlevel 1 (
  call npm --prefix frontend ci --no-audit --no-fund || goto failed
  copy /y frontend\package-lock.json frontend\node_modules\installed.txt >nul
)
echo Preparing the screens.
call npm --prefix frontend run --silent bundle || goto failed

if not exist .env (
  >.env echo GEMINI_API_KEY=
  echo Paste your Gemini key after GEMINI_API_KEY= in the window that opened, then save it.
  start "" notepad .env
)
echo Keep this window open while you use NETRA. Close it to stop.
set NETRA_OPEN=1
cd backend
.venv\Scripts\python -m app
echo NETRA has stopped.
goto stopped

:failed
echo Setup did not finish. Check your internet connection and try again.
:stopped
pause
