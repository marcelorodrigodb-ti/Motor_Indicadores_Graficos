@echo off
cd /d "%~dp0"
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Se necesitan permisos de administrador: acepta el aviso de Windows.
  powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs"
  exit /b
)
echo.
echo === Motor Grafico: instalacion ===
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\instalar-todo.ps1"
echo.
pause
