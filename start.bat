@echo off
setlocal
cd /d "%~dp0"
title SW Diary Server

echo.
echo  ==========================================
echo   SW DIARY - DELUXE
echo   http://localhost:8000
echo   Keep this window open while using diary.
echo   Stop: Ctrl+C or close window.
echo  ==========================================
echo.

if not exist serve.py goto NOSERVE

where python >nul 2>nul
if not errorlevel 1 goto PY
where py >nul 2>nul
if not errorlevel 1 goto PYLAUNCH
where python3 >nul 2>nul
if not errorlevel 1 goto PY3
goto NOPY

:PY
python serve.py
goto END

:PYLAUNCH
py serve.py
goto END

:PY3
python3 serve.py
goto END

:NOSERVE
echo  [ERROR] serve.py not found next to start.bat.
echo  Put serve.py in the same folder and run again.
goto END

:NOPY
echo  [ERROR] Python not found in PATH.
echo  Install Python from python.org and check
echo  "Add Python to PATH", then run this file again.
goto END

:END
echo.
pause