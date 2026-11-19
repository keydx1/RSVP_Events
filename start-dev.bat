@echo off
setlocal
rem RSVP System - one click dev startup.
rem Runs: DB migrations + seeders, Laravel backend (:8000), Vite frontend (:5173).
rem PHP/npm are not on the system PATH outside Laragon, so use absolute paths.

set "PHP=C:\laragon\bin\php\php-8.3.36-Win32-vs16-x64"
set "NODE=C:\laragon\bin\nodejs\node-v22"
set "BE=%~dp0rsvp-backend"
set "FE=%~dp0rsvp-frontend"

if not exist "%PHP%\php.exe" (
    echo [X] PHP not found at "%PHP%"
    pause
    exit /b 1
)
if not exist "%NODE%\npm.cmd" (
    echo [X] npm not found at "%NODE%"
    pause
    exit /b 1
)
if not exist "%BE%\artisan" (
    echo [X] artisan not found at "%BE%"
    pause
    exit /b 1
)
if not exist "%FE%\package.json" (
    echo [X] package.json not found at "%FE%"
    pause
    exit /b 1
)

echo.
echo [1/3] Migrating and seeding the database...
pushd "%BE%"
"%PHP%\php.exe" artisan config:clear
"%PHP%\php.exe" artisan migrate --seed --force
if errorlevel 1 goto dbfail
popd
echo       Database is up to date.

echo.
echo [2/3] Starting backend on http://127.0.0.1:8000 ...
start "RSVP Backend" /D "%BE%" cmd /k "%PHP%\php.exe artisan serve"
timeout /t 3 /nobreak >nul

echo [3/3] Starting frontend on http://localhost:5173 ...
start "RSVP Frontend" /D "%FE%" cmd /k "%NODE%\npm.cmd run dev"

echo.
echo   App        : http://localhost:5173
echo   Backend    : http://127.0.0.1:8000
echo   DB check   : http://127.0.0.1:8000/api/health
echo.
echo   Admin      : carlalcantara22sh@gmail.com  /  Carl@12345
echo   Organizer  : banthings2@gmail.com         /  Ayban@12345
echo.
echo Two windows opened. Close them to stop the servers.
timeout /t 10 >nul
exit /b 0

:dbfail
popd
echo.
echo [X] Migration failed - the database was not reached.
echo     Open Laragon and click "Start All" so MySQL is running, then try again.
echo     If MySQL is running, check DB_USERNAME / DB_PASSWORD / DB_DATABASE in
echo     rsvp-backend\.env -- Laragon defaults are user root, empty password, db rsvp.
echo.
pause
exit /b 1
