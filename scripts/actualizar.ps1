# Actualiza Motor Gráfico a la última versión publicada en GitHub. Desde la carpeta del proyecto:  .\scripts\actualizar.ps1
# Conserva el .env, la carpeta data\ y la base de datos (las tablas se actualizan solas al arrancar).
param([switch]$SinReiniciar)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
function Hash-Cliente-Rapido($r) { . (Join-Path $r 'scripts\comun.ps1'); Hash-Cliente $r }
function Version { (Get-Content (Join-Path $raiz 'package.json') -Raw | ConvertFrom-Json).version }

$repo = 'https://github.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos'
$antes = Version
Write-Host "Versión instalada: $antes"
$cambio = $false

function Buscar-Git {
  $c = (Get-Command git.exe -ErrorAction SilentlyContinue).Source
  if ($c) { return $c }
  foreach ($r in 'C:\Program Files\Git\cmd\git.exe', 'C:\Program Files (x86)\Git\cmd\git.exe', "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe") { if (Test-Path $r) { return $r } }
  return $null
}
$git = Buscar-Git
if ((Test-Path (Join-Path $raiz '.git')) -and $git) {
  # Instalación con «git clone»: se baja solo lo nuevo. «safe.directory» evita el aviso de dueño distinto al ejecutar como administrador.
  $g = @('-c', "safe.directory=$($raiz -replace '\\', '/')")
  & $git @g checkout -- package-lock.json client/package-lock.json 2>$null   # los lock los reescribe npm: no cuentan como cambios propios
  $cambios = (& $git @g status --porcelain --untracked-files=no)
  if ($cambios) { throw "Hay archivos del programa modificados en este equipo; no se actualiza para no perderlos:`n$($cambios -join "`n")" }
  $h0 = (& $git @g rev-parse HEAD)
  & $git @g pull --ff-only; if ($LASTEXITCODE) { throw 'No se pudieron bajar los cambios (¿hay conexión con GitHub?).' }
  $cambio = ((& $git @g rev-parse HEAD) -ne $h0)
} else {
  # Instalación desde el .zip (sin Git): se descarga la última versión y se copia encima; no se tocan .env, data, certs ni node_modules.
  $temp = Join-Path ([IO.Path]::GetTempPath()) ('motor-grafico-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $temp | Out-Null
  try {
    $zip = Join-Path $temp 'main.zip'
    Write-Host 'Descargando la última versión desde GitHub…'
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    try { Invoke-WebRequest -Uri "$repo/archive/refs/heads/main.zip" -OutFile $zip -UseBasicParsing } catch { throw 'No se pudo descargar la actualización (¿hay conexión con GitHub?).' }
    Expand-Archive -Path $zip -DestinationPath $temp -Force
    $nueva = Get-ChildItem $temp -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'package.json') } | Select-Object -First 1
    if (-not $nueva) { throw 'El archivo descargado no tiene el formato esperado.' }
    $vNueva = (Get-Content (Join-Path $nueva.FullName 'package.json') -Raw | ConvertFrom-Json).version
    $hashAntes = Hash-Cliente-Rapido $raiz
    $null = & robocopy $nueva.FullName $raiz /E /XD node_modules data certs dist .git /XF .env /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { throw "No se pudieron copiar los archivos nuevos (robocopy código $LASTEXITCODE)." }
    $cambio = ($vNueva -ne $antes) -or ($hashAntes -ne (Hash-Cliente-Rapido $raiz))
  } finally { Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue }
}
$despues = Version
if (-not $cambio) { Write-Host 'Ya tienes la última versión.'; return }

. (Join-Path $PSScriptRoot 'comun.ps1')
$null = Instalar-Dependencias $raiz   # solo si cambiaron los package-lock.json
$null = Construir-Cliente $raiz       # solo si cambió la interfaz

if (-not $SinReiniciar) {
  if (Get-ScheduledTask -TaskName 'MotorGrafico' -ErrorAction SilentlyContinue) { & (Join-Path $PSScriptRoot 'servidor.ps1') reiniciar }
  else { Write-Host 'Reinicia el servidor para usar la versión nueva (si lo enciendes con «npm start», ciérralo y vuelve a abrirlo).' }
}
Write-Host "Actualizado: $antes → $despues" -ForegroundColor Green
