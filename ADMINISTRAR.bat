@echo off
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Se necesitan permisos de administrador: acepta el aviso de Windows.
  powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs"
  exit /b
)
set "R=%~dp0"
echo "%~dp0" | find /i "\Users\" >nul && if exist "C:\MotorGrafico\package.json" set "R=C:\MotorGrafico\"
:menu
cls
echo ===== Motor Grafico: administrar =====
echo.
echo   1. Ver estado
echo   2. Iniciar
echo   3. Detener
echo   4. Reiniciar
echo   5. Actualizar a la ultima version
echo   6. Quitar el arranque automatico
echo   0. Salir
echo.
set /p op=Elige una opcion: 
if "%op%"=="1" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\servidor.ps1" estado
if "%op%"=="2" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\servidor.ps1" iniciar
if "%op%"=="3" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\servidor.ps1" detener
if "%op%"=="4" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\servidor.ps1" reiniciar
if "%op%"=="5" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\actualizar.ps1"
if "%op%"=="6" powershell -NoProfile -ExecutionPolicy Bypass -File "%R%scripts\servidor.ps1" quitar
if "%op%"=="0" exit /b
echo.
pause
goto menu
