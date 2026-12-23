# Actualiza Motor Gráfico a la última versión publicada en GitHub. Desde la carpeta del proyecto:  .\scripts\actualizar.ps1
# Conserva el .env, la carpeta data\ y la base de datos (las tablas se actualizan solas al arrancar).
param([switch]$SinReiniciar)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$null = New-Item -ItemType Directory -Force (Join-Path $raiz 'data')
try { Start-Transcript -Path (Join-Path $raiz 'data\actualizacion.log') -Append | Out-Null } catch { }   # queda registro de cada actualización para diagnosticar
. (Join-Path $PSScriptRoot 'comun.ps1')
# Desde una carpeta de Descargas/Escritorio: se pasa a la carpeta definitiva y se actualiza allí.
$destino = Destino-Programa
if ((Es-Carpeta-De-Usuario $raiz) -and -not (Misma-Ruta $raiz $destino)) {
  Migrar-A-Destino $raiz $destino
  Set-Location $destino
  try { Stop-Transcript | Out-Null } catch { }
  & (Join-Path $destino 'scripts\actualizar.ps1') @PSBoundParameters
  return
}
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
function Puerto { $p = 3502; $f = Join-Path $raiz '.env'; if (Test-Path $f) { foreach ($l in Get-Content $f) { if ($l -match '^\s*PORT\s*=\s*(\d+)') { $p = [int]$Matches[1] } } }; $p }
function Https-Activo { $f = Join-Path $raiz '.env'; (Test-Path $f) -and [bool](Select-String -Path $f -Pattern '^\s*(TLS_PFX|TLS_CERT)\s*=\s*\S' -Quiet) }
# Pregunta al servidor en marcha qué versión tiene (certificado propio: solo para esta consulta a 127.0.0.1).
function Version-En-Marcha {
  # Se usa curl.exe (viene con Windows 10/11): con -k acepta el certificado propio sin depender de un bloque de PowerShell,
  # que en Windows PowerShell 5.1 falla al validar el certificado desde otro hilo y daba «sin respuesta» aunque el servidor estuviera bien.
  $esquema = if (Https-Activo) { 'https' } else { 'http' }
  $url = "${esquema}://127.0.0.1:$(Puerto)/api/version"
  $curl = Join-Path $env:SystemRoot 'System32\curl.exe'
  if (Test-Path $curl) {
    try {
      $txt = (& $curl -s -k --max-time 8 $url 2>$null) -join ''
      if ($txt) { $v = ($txt | ConvertFrom-Json).version; if ($v) { return $v } }
    } catch { }
    return $null
  }
  try {
    if ($esquema -eq 'https') { [Net.ServicePointManager]::ServerCertificateValidationCallback = { $true } }
    return (Invoke-RestMethod -Uri $url -TimeoutSec 8).version
  } catch { return $null } finally { [Net.ServicePointManager]::ServerCertificateValidationCallback = $null }
}

$despues = Version
$null = Instalar-Dependencias $raiz
$null = Construir-Cliente $raiz
if (-not $cambio) {
  $vm = if ($SinReiniciar) { $despues } else { Version-En-Marcha }
  if ($vm -eq $despues) { Write-Host "Ya tienes la última versión ($despues) y el servidor la está usando." -ForegroundColor Green; try { Stop-Transcript | Out-Null } catch { }; return }
  Write-Host "Los archivos ya están en la $despues, pero el servidor responde con «$(if ($vm) { $vm } else { 'sin respuesta' })»: se reinicia para que use la versión nueva." -ForegroundColor Yellow
}


$reiniciado = $false
if (-not $SinReiniciar) {
  $servidor = Join-Path $PSScriptRoot 'servidor.ps1'
  $tarea = Get-ScheduledTask -TaskName (Nombre-Tarea) -ErrorAction SilentlyContinue
  if ($tarea) {
    # La tarea debe apuntar a ESTA carpeta; si apunta a otra (otra copia instalada), reiniciarla levantaría el programa viejo.
    $apunta = ($tarea.Actions | ForEach-Object { $_.Arguments }) -join ' '
    if ($apunta -notlike "*$(Join-Path $PSScriptRoot 'servidor-supervisor.ps1')*") {
      Write-Host 'La tarea de arranque apuntaba a otra carpeta: se vuelve a registrar para esta.' -ForegroundColor Yellow
      $alInicio = ($tarea.Triggers | Where-Object { $_.CimClass.CimClassName -like '*Boot*' })
      & $servidor quitar
      if ($alInicio) { & $servidor instalar -ConElPc } else { & $servidor instalar }
    }
  } else {
    Write-Host 'El servidor no estaba como tarea programada: se programa para que se levante solo y se pueda reiniciar al actualizar.' -ForegroundColor Yellow
    & $servidor instalar
  }
  & $servidor reiniciar
  $reiniciado = $true
} else { Write-Host 'Reinicio omitido (-SinReiniciar): reinicia el servidor para usar la versión nueva.' -ForegroundColor Yellow }

if ($reiniciado) {
  $v = $null
  for ($i = 0; $i -lt 15 -and -not $v; $i++) { $v = Version-En-Marcha; if (-not $v) { Start-Sleep 2 } }
  if ($v -eq $despues) { Write-Host "Servidor en marcha con la versión $v." -ForegroundColor Green }
  else { Write-Host "ATENCIÓN: se actualizaron los archivos a la versión $despues, pero el servidor responde con la versión «$(if ($v) { $v } else { 'sin respuesta' })». Revisa data\server.err.log y data\supervisor.log." -ForegroundColor Red }
}
Write-Host "Actualizado: $antes -> $despues" -ForegroundColor Green
try { Stop-Transcript | Out-Null } catch { }
