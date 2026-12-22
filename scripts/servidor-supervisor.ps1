# Mantiene encendido el servidor de Motor Gráfico: espera a PostgreSQL, lo arranca y, si se cae, lo vuelve a levantar.
# Lo ejecuta la tarea programada «MotorGrafico» (ver scripts\servidor.ps1). No imprime nunca la cadena de conexión.
$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

function Leer-Env($nombre) {
  $v = [Environment]::GetEnvironmentVariable($nombre)
  if ($v) { return $v }
  $f = Join-Path $raiz '.env'
  if (Test-Path $f) {
    foreach ($l in Get-Content $f -Encoding UTF8) { if ($l -match "^\s*$nombre\s*=\s*(.*?)\s*$") { return $Matches[1].Trim('"', "'") } }
  }
  return $null
}

$datos = if ($env:DATA_DIR) { [IO.Path]::GetFullPath([IO.Path]::Combine($raiz, $env:DATA_DIR)) } else { Join-Path $raiz 'data' }
New-Item -ItemType Directory -Force $datos | Out-Null
$logSup = Join-Path $datos 'supervisor.log'
$out = Join-Path $datos 'server.out.log'
$err = Join-Path $datos 'server.err.log'
$hist = Join-Path $datos 'server.historial.log'

function Anotar($m) {
  $linea = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $m
  try {
    if ((Test-Path $logSup) -and (Get-Item $logSup).Length -gt 1MB) { Move-Item $logSup "$logSup.anterior" -Force }
    Add-Content -Path $logSup -Value $linea -Encoding UTF8
  } catch { }
}

# Una sola copia del supervisor a la vez
$mutex = New-Object System.Threading.Mutex($false, 'Local\MotorGraficoSupervisor')
if (-not $mutex.WaitOne(0)) { Anotar 'Ya hay otro supervisor en marcha: este se cierra.'; exit 0 }

$puerto = 3502
$p = Leer-Env 'PORT'; if ($p -match '^\d+$') { $puerto = [int]$p }
$dbHost = '127.0.0.1'; $dbPuerto = 5432
$url = Leer-Env 'DATABASE_URL'
if ($url) { try { $u = [uri]$url; if ($u.Host) { $dbHost = $u.Host }; if ($u.Port -gt 0) { $dbPuerto = $u.Port } } catch { } }

$node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
if (-not $node) { $node = 'C:\Program Files\nodejs\node.exe' }

function Puerto-Abierto($h, $pt) {
  $c = New-Object Net.Sockets.TcpClient
  try { $a = $c.BeginConnect($h, $pt, $null, $null); return ($a.AsyncWaitHandle.WaitOne(1500) -and $c.Connected) } catch { return $false } finally { $c.Close() }
}

# Guarda el registro de la vuelta anterior en el historial (recortado a ~1 MB)
function Archivar-Registros {
  foreach ($f in @($out, $err)) {
    if ((Test-Path $f) -and (Get-Item $f).Length -gt 0) {
      $it = Get-Item $f
      Add-Content -Path $hist -Value ("--- {0} (última escritura {1:yyyy-MM-dd HH:mm:ss}) ---" -f $it.Name, $it.LastWriteTime) -Encoding UTF8
      Add-Content -Path $hist -Value (Get-Content $f -Raw -Encoding UTF8) -Encoding UTF8
    }
    Remove-Item $f -Force -ErrorAction SilentlyContinue
  }
  if ((Test-Path $hist) -and (Get-Item $hist).Length -gt 1MB) {
    $t = Get-Content $hist -Tail 4000 -Encoding UTF8
    Set-Content -Path $hist -Value $t -Encoding UTF8
  }
}

Anotar ("Supervisor iniciado (PID $PID). Servidor: puerto $puerto · base: ${dbHost}:$dbPuerto")
$espera = 3
while ($true) {
  # 1) Esperar a PostgreSQL (al encender el equipo puede tardar)
  $t0 = Get-Date; $avisado = $false
  while (-not (Puerto-Abierto $dbHost $dbPuerto)) {
    if (-not $avisado) { Anotar "Esperando a PostgreSQL en ${dbHost}:$dbPuerto…"; $avisado = $true }
    Start-Sleep -Seconds 3
  }
  if ($avisado) { Anotar ('PostgreSQL responde tras {0:N0} s.' -f ((Get-Date) - $t0).TotalSeconds) }

  # 2) Si quedó un servidor huérfano de una vuelta anterior ocupando el puerto, retirarlo
  $dueno = Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($dueno) {
    $pr = Get-CimInstance Win32_Process -Filter "ProcessId=$($dueno.OwningProcess)" -ErrorAction SilentlyContinue
    if ($pr -and $pr.Name -eq 'node.exe' -and $pr.CommandLine -match 'server[\\/]index\.js') {
      Anotar "El puerto $puerto lo ocupa un servidor anterior (PID $($pr.ProcessId)): se detiene."
      Stop-Process -Id $pr.ProcessId -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2
    } else {
      Anotar "El puerto $puerto está ocupado por otro programa (PID $($dueno.OwningProcess)); se reintenta en 30 s."
      Start-Sleep -Seconds 30; continue
    }
  }

  # 3) Arrancar y esperar a que termine
  Archivar-Registros
  $ini = Get-Date
  $proc = Start-Process -FilePath $node -ArgumentList 'server/index.js' -WorkingDirectory $raiz -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
  $null = $proc.Handle
  Anotar "Servidor arrancado (PID $($proc.Id))."
  $proc.WaitForExit()
  $dur = ((Get-Date) - $ini).TotalSeconds
  Anotar ('El servidor terminó con código {0} tras {1:N0} s.' -f $proc.ExitCode, $dur)

  # 4) Reintento con pausa creciente si se cae enseguida
  if ($dur -ge 60) { $espera = 3 } else { $espera = [Math]::Min($espera * 2, 60) }
  Anotar "Se vuelve a levantar en $espera s."
  Start-Sleep -Seconds $espera
}
