@echo off
title BengalGrid AI Digital Twin
echo ===================================================
echo  Starting BengalGrid AI Modern Web Application
echo ===================================================
if exist "C:\Program Files\nodejs" set "PATH=C:\Program Files\nodejs;%PATH%"
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm.cmd not found. Please install Node.js 18+.
    pause
    exit /b 1
)
if not exist "node_modules" (
    echo [INFO] Installing dependencies...
    call npm.cmd install
)
call npm.cmd run dev
pause
