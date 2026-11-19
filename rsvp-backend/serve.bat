@echo off
setlocal
rem RSVP System - backend only (http://127.0.0.1:8000).
rem
rem Runs the pinned Laragon PHP directly instead of whatever "php" resolves to.
rem On this machine "php" points at C:\Users\acer\.config\herd\bin\php.bat, and
rem when Laravel Herd updates PHP 8.5 in the background the DLLs are replaced
rem under the running process, which produces:
rem     PHP Fatal error: Unable to start curl module in Unknown on line 0
rem Pinning the path here means a Herd update can never break the backend.

set "PHP=C:\laragon\bin\php\php-8.3.36-Win32-vs16-x64"
set "HOST=127.0.0.1"
set "PORT=8000"

pushd "%~dp0"

if not exist "%PHP%\php.exe" (
    echo [X] PHP not found at "%PHP%"
    echo     Open Laragon once, or change PHP= at the top of this file.
    popd
    pause
    exit /b 1
)

echo.
echo   Backend : http://%HOST%:%PORT%
echo   Health  : http://%HOST%:%PORT%/api/health
echo   PHP     : %PHP%
echo.

"%PHP%\php.exe" artisan serve --host=%HOST% --port=%PORT%
set "CODE=%ERRORLEVEL%"

echo.
if not "%CODE%"=="0" (
    echo [X] php artisan serve exited with code %CODE%.
    echo     Port %PORT% already in use : netstat -ano ^| findstr :%PORT%
    echo     MySQL not running        : Laragon, then Start All
    echo     Database "rsvp" missing   : see README / ask your setup notes
)
popd
pause
