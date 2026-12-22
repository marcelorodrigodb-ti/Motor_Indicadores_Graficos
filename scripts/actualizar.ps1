# Actualiza Motor Gráfico a la última versión publicada en GitHub. Desde la carpeta del proyecto:  .\scripts\actualizar.ps1
# Conserva el .env, la carpeta data\ y la base de datos (las tablas se actualizan solas al arrancar).
param([switch]$SinReiniciar)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
function Version { (Get-Content (Join-Path $raiz 'package.json') -Raw | ConvertFrom-Json).version }

if (-not (Test-Path (Join-Path $raiz '.git'))) { throw 'Esta carpeta no es un clon de Git: para actualizar con este script hay que haberla obtenido con «git clone».' }
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'No se encontró Git (https://git-scm.com).' }
$antes = Version
# Los package-lock.json los reescribe «npm install» en cada equipo: no cuentan como cambios propios.
& git checkout -- package-lock.json client/package-lock.json 2>$null
$cambios = (& git status --porcelain --untracked-files=no)
if ($cambios) { throw "Hay archivos del programa modificados en este equipo; no se actualiza para no perderlos:`n$($cambios -join "`n")" }

Write-Host "Versión instalada: $antes"
$h0 = (& git rev-parse HEAD)
& git pull --ff-only; if ($LASTEXITCODE) { throw 'No se pudieron bajar los cambios (¿hay conexión con GitHub?).' }
$despues = Version
if ((& git rev-parse HEAD) -eq $h0) { Write-Host 'Ya tienes la última versión.'; return }

& npm install --no-audit --no-fund; if ($LASTEXITCODE) { throw 'Falló «npm install».' }
& npm --prefix client install --no-audit --no-fund; if ($LASTEXITCODE) { throw 'Falló «npm install» del cliente.' }
& npm --prefix client run build; if ($LASTEXITCODE) { throw 'Falló la construcción de la interfaz.' }

if (-not $SinReiniciar) {
  if (Get-ScheduledTask -TaskName 'MotorGrafico' -ErrorAction SilentlyContinue) { & (Join-Path $PSScriptRoot 'servidor.ps1') reiniciar }
  else { Write-Host 'Reinicia el servidor para usar la versión nueva (si lo enciendes con «npm start», ciérralo y vuelve a abrirlo).' }
}
Write-Host "Actualizado: $antes → $despues" -ForegroundColor Green
