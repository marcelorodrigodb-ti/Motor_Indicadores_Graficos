@echo off
rem Actualiza Motor Grafico a la ultima version. Hacer doble clic (pide permisos de administrador).
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Se necesitan permisos de administrador: acepta el aviso de Windows.
  powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs"
  exit /b
)
set "MG_RAIZ=%~dp0"
rem Si este archivo esta en una carpeta de usuario (Descargas...) y el programa ya esta en C:\MotorGrafico, se usa ese.
echo "%~dp0" | find /i "\Users\" >nul && if exist "C:\MotorGrafico\package.json" set "MG_RAIZ=C:\MotorGrafico\"
echo.
echo === Motor Grafico: actualizar ===
if not exist "%MG_RAIZ%package.json" (
  echo.
  echo Este archivo debe estar dentro de la carpeta de Motor Grafico ^(donde esta package.json^).
  echo Copialo ahi y vuelve a ejecutarlo.
  goto fin
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText('%~f0'); Invoke-Expression $t.Substring($t.IndexOf('#PS'+'#')+4)"
if exist "%MG_RAIZ%scripts\actualizar.ps1" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%MG_RAIZ%scripts\actualizar.ps1"
) else (
  echo No se encontro scripts\actualizar.ps1 y no se pudo descargar.
)
:fin
echo.
pause
exit /b
#PS#
# Si la instalacion no es un clon de Git (se bajo el .zip), el programa de actualizacion puede ser una version vieja con errores:
# se baja la ultima antes de usarlo. En un clon de Git lo trae el propio "git pull".
$raiz = $env:MG_RAIZ.TrimEnd('\')
if (-not (Test-Path (Join-Path $raiz '.git'))) {
  $base = 'https://raw.githubusercontent.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos/main/scripts/'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  New-Item -ItemType Directory -Force (Join-Path $raiz 'scripts') | Out-Null
  foreach ($f in 'actualizar.ps1', 'comun.ps1', 'servidor.ps1', 'servidor-supervisor.ps1') {
    $tmp = Join-Path ([IO.Path]::GetTempPath()) ("mg-" + $f)
    try {
      Invoke-WebRequest -Uri ($base + $f) -OutFile $tmp -UseBasicParsing
      if ((Get-Item $tmp).Length -gt 500) { Copy-Item $tmp (Join-Path $raiz "scripts\$f") -Force }
    } catch { Write-Host "No se pudo bajar $f (se usa la copia local): $($_.Exception.Message)" -ForegroundColor Yellow }
    Remove-Item $tmp -Force -ErrorAction SilentlyContinue
  }
  Write-Host 'Programa de actualizacion al dia.'
}
