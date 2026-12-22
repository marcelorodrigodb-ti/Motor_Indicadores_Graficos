@echo off
rem Descarga e instala Motor Grafico. Basta con guardar SOLO este archivo y hacerle doble clic (instala Git si falta, clona el sistema y lo instala).
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Se necesitan permisos de administrador: acepta el aviso de Windows.
  powershell -NoProfile -Command "Start-Process -FilePath \"%~f0\" -Verb RunAs"
  exit /b
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText('%~f0'); Invoke-Expression $t.Substring($t.IndexOf('#PS'+'#')+4)"
echo.
pause
exit /b
#PS#
$ErrorActionPreference = 'Stop'
$destino = 'C:\MotorGrafico'
$repo = 'https://github.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos.git'
function Actualizar-Ruta { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host 'Instalando Git...'
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'No se encontro winget. Instala Git desde https://git-scm.com y vuelve a ejecutar este archivo.' }
    Start-Process winget -ArgumentList 'install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements' -Wait -NoNewWindow
    Actualizar-Ruta
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'No se pudo instalar Git.' }
  }
  if (Test-Path (Join-Path $destino '.git')) { Write-Host "Ya existe ${destino}: se actualiza."; & git -C $destino pull --ff-only }
  elseif (Test-Path $destino) { throw "La carpeta $destino ya existe y no es una instalacion de Motor Grafico." }
  else { Write-Host "Descargando Motor Grafico en $destino ..."; & git clone $repo $destino; if ($LASTEXITCODE) { throw 'No se pudo descargar el sistema (revisa la conexion).' } }
  Set-Location $destino
  & cmd /c "INSTALAR.bat"
} catch { Write-Host "`nError: $($_.Exception.Message)" -ForegroundColor Red }
