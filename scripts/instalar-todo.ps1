# Instalación guiada y casi automática de Motor Gráfico en Windows. La ejecuta INSTALAR.bat con permisos de administrador.
# Instala lo que falte (Node.js, Git, PostgreSQL) con winget, crea la base, prepara el .env, construye la interfaz y deja el servidor encendido.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

function Paso($t) { Write-Host "`n=== $t" -ForegroundColor Cyan }
function Preguntar($texto, [bool]$defecto) {
  $sufijo = if ($defecto) { '[S/n]' } else { '[s/N]' }
  $r = (Read-Host "$texto $sufijo").Trim().ToLower()
  if (-not $r) { return $defecto }
  return $r.StartsWith('s') -or $r.StartsWith('y')
}
function Actualizar-Ruta { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Clave-Al-Azar($n = 24) {
  $car = [char[]]'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  $b = New-Object byte[] $n; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  -join ($b | ForEach-Object { $car[$_ % $car.Length] })
}
function Winget($argumentos) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'No se encontró «winget» (Windows 10/11 actualizado). Instala a mano lo que falta (Node.js, Git, PostgreSQL) y vuelve a ejecutar INSTALAR.bat.' }
  $p = Start-Process winget -ArgumentList $argumentos -Wait -PassThru -NoNewWindow
  return $p.ExitCode
}
function Buscar-Git {
  $c = (Get-Command git.exe -ErrorAction SilentlyContinue).Source
  if ($c) { return $c }
  foreach ($r in 'C:\Program Files\Git\cmd\git.exe', 'C:\Program Files (x86)\Git\cmd\git.exe', "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe") { if (Test-Path $r) { return $r } }
  return $null
}
function Node-Ok {
  # Acepta versiones como v27.0.0-alpha.0.4.0: se compara solo número.número.número
  try {
    $v = (& node --version) 2>$null
    if ($v -match '^v?(\d+)\.(\d+)\.(\d+)') { return ([version]"$($Matches[1]).$($Matches[2]).$($Matches[3])" -ge [version]'22.13.0') }
  } catch { }
  return $false
}
function Buscar-Psql {
  $c = (Get-Command psql.exe -ErrorAction SilentlyContinue).Source
  if ($c) { return $c }
  Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue | Sort-Object { [int]($_.FullName -replace '.*PostgreSQL\\(\d+)\\.*', '$1') } -Descending | Select-Object -First 1 -ExpandProperty FullName
}
function Esperar-Puerto($puerto, $seg) { $t = 0; while ($t -lt $seg) { if (Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue) { return $true }; Start-Sleep 1; $t++ }; return $false }

$resumen = New-Object System.Collections.Generic.List[string]
function Anotar($t) { $resumen.Add($t) }
function Conecta-Env {
  # ¿ya funciona la base configurada en .env? (reinstalación sobre algo que anda)
  if (-not (Test-Path (Join-Path $raiz '.env')) -or -not (Test-Path (Join-Path $raiz 'node_modules\pg'))) { return $false }
  $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  & node -e "process.loadEnvFile('.env'); const pg=require('pg'); const c=new pg.Client({connectionString:process.env.DATABASE_URL, connectionTimeoutMillis:4000}); c.connect().then(()=>c.end()).then(()=>process.exit(0)).catch(()=>process.exit(1))" 2>&1 | Out-Null
  $ok = ($LASTEXITCODE -eq 0); $ErrorActionPreference = $prev; return $ok
}

try {
  if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw 'Este instalador necesita permisos de administrador. Cierra esta ventana y abre INSTALAR.bat de nuevo (acepta el aviso de Windows).'
  }
  Write-Host 'Motor Gráfico · instalación' -ForegroundColor Green
  . (Join-Path $PSScriptRoot 'comun.ps1')
  # Si se ejecuta desde Descargas/Escritorio, el programa se instala en una carpeta fija y se sigue desde ahí.
  $destino = Destino-Programa
  if ((Es-Carpeta-De-Usuario $raiz) -and -not (Misma-Ruta $raiz $destino)) {
    Paso "Carpeta definitiva: $destino"
    Migrar-A-Destino $raiz $destino
    Set-Location $destino   # soltar la carpeta de Descargas
    & (Join-Path $destino 'scripts\instalar-todo.ps1')
    $codigo = $LASTEXITCODE
    Write-Host "`nEl programa quedó en $destino. La carpeta descargada ($raiz) ya no se usa: puedes borrarla." -ForegroundColor Green
    exit $codigo
  }
  Write-Host "Carpeta: $raiz"
  Actualizar-Ruta   # por si algo se instaló después de abrir esta ventana

  # 0) Primero se revisa qué hay y en qué versión; solo se instala lo que falta
  Paso 'Revisando lo que ya está instalado'
  $nodeV = if (Get-Command node -ErrorAction SilentlyContinue) { (& node --version) } else { $null }
  $gitExe = Buscar-Git
  $gitV = if ($gitExe) { ((& $gitExe --version) -replace 'git version ', '') } else { $null }
  $pgExe = Buscar-Psql
  $pgV = if ($pgExe) { ((& $pgExe --version) -replace '.*\) ', '') } else { $null }
  $pgSrv = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
  Write-Host ('  Node.js      : ' + $(if ($nodeV) { "$nodeV  " + $(if (Node-Ok) { '(sirve, se deja)' } else { '(muy antiguo: se instalará la LTS)' }) } else { 'no está (se instalará)' }))
  Write-Host ('  Git          : ' + $(if ($gitV) { "$gitV  (se deja)" } else { 'no está (se instalará)' }))
  Write-Host ('  PostgreSQL   : ' + $(if ($pgV) { "$pgV  (se deja)" } elseif ($pgSrv) { 'servicio encontrado (se deja)' } else { 'no está (se instalará la 18)' }))

  # 1) Programas necesarios
  Paso 'Node.js'
  if (Node-Ok) { Anotar ('Node.js ' + (& node --version) + ': ya estaba instalado, no se tocó') }
  else {
    if (Get-Command node -ErrorAction SilentlyContinue) { Write-Host ('Hay Node.js ' + (& node --version) + ', pero se necesita 22.13 o más nuevo: se instala la versión LTS.') -ForegroundColor Yellow }
    Write-Host 'Instalando Node.js (LTS)…'
    $c = Winget 'install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements'
    Actualizar-Ruta
    if (-not (Node-Ok)) { throw "No se pudo instalar Node.js (código $c). Instálalo desde https://nodejs.org y vuelve a ejecutar INSTALAR.bat." }
    Anotar ('Node.js ' + (& node --version) + ': instalado ahora')
  }
  Write-Host ("Node.js " + (& node --version)) -ForegroundColor Green

  Paso 'Git'
  if (Buscar-Git) { Anotar ((& (Buscar-Git) --version) + ': ya estaba instalado, no se tocó') }
  else {
    Write-Host 'Instalando Git (sirve para actualizar el sistema después)…'
    $null = Winget 'install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements'
    Actualizar-Ruta
    if (Buscar-Git) { Anotar ((& (Buscar-Git) --version) + ': instalado ahora') }
  }
  if (Buscar-Git) { Write-Host (& (Buscar-Git) --version) -ForegroundColor Green } else { Write-Host 'Git no quedó instalado: el sistema funciona igual, pero «ACTUALIZAR.bat» necesitará Git.' -ForegroundColor Yellow }

  Paso 'PostgreSQL'
  $claveNuevaPg = $null
  $psql = Buscar-Psql
  $servicio = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
  $verPg = $null
  if ($psql) { try { $verPg = [version](((& $psql --version) -replace '[^\d\.]', ' ').Trim().Split(' ')[0]) } catch { } }
  if ($psql -and $verPg -and $verPg.Major -lt 15) { Write-Host "Hay PostgreSQL $($verPg.Major), pero se recomienda 15 o más nuevo. Se usará el que hay; si algo falla, actualízalo." -ForegroundColor Yellow }
  if ($psql -or $servicio) { Anotar ('PostgreSQL ' + $(if ($verPg) { $verPg.Major } else { '(versión desconocida)' }) + ': ya estaba instalado, no se tocó') }
  if (-not $psql -and -not $servicio) {
    $claveNuevaPg = Clave-Al-Azar 24
    Write-Host 'Instalando PostgreSQL 18 (tarda unos minutos)…'
    $o = "--mode unattended --unattendedmodeui none --superpassword $claveNuevaPg --serverport 5432"
    $c = Winget "install --id PostgreSQL.PostgreSQL.18 -e --silent --accept-package-agreements --accept-source-agreements --override `"$o`""
    Actualizar-Ruta
    $psql = Buscar-Psql
    if (-not $psql) { throw "No se pudo instalar PostgreSQL (código $c). Instálalo desde https://www.postgresql.org/download/windows/ y vuelve a ejecutar INSTALAR.bat." }
    $servicio = Get-Service -Name 'postgresql*' -ErrorAction SilentlyContinue | Select-Object -First 1
    Anotar 'PostgreSQL 18: instalado ahora'
  }
  if ($servicio -and $servicio.Status -ne 'Running') { Write-Host 'Encendiendo el servicio de PostgreSQL…'; Start-Service $servicio.Name }
  if (-not (Esperar-Puerto 5432 90)) { throw 'PostgreSQL no responde en el puerto 5432. Revisa el servicio en «services.msc».' }
  $psql = Buscar-Psql
  Write-Host 'PostgreSQL en marcha.' -ForegroundColor Green

  # Clave del administrador de PostgreSQL: la generada si lo instalamos ahora; si ya existía, la pregunta
  $baseLista = (-not $claveNuevaPg) -and (Conecta-Env)
  if ($baseLista) { Write-Host 'La base de Motor Gráfico ya existe y conecta: no hace falta la clave de «postgres».' -ForegroundColor Green; Anotar 'Usuario y base de datos: ya existían y conectan, no se tocaron' }
  elseif ($claveNuevaPg) { $env:PGPASSWORD = $claveNuevaPg }
  else {
    $listo = $false
    for ($i = 1; $i -le 3 -and -not $listo; $i++) {
      $s = Read-Host 'Clave del usuario «postgres» de tu PostgreSQL (solo se usa ahora para crear la base; no se guarda)' -AsSecureString
      $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
      $prev = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
      & $psql -h 127.0.0.1 -U postgres -X -w -t -A -c 'select 1' 2>&1 | Out-Null
      $listo = ($LASTEXITCODE -eq 0); $ErrorActionPreference = $prev
      if (-not $listo) { Write-Host 'Esa clave no funcionó.' -ForegroundColor Yellow }
    }
    if (-not $listo) { throw 'No se pudo entrar a PostgreSQL con el usuario «postgres».' }
  }

  # 2) Opciones
  Paso 'Opciones'
  $red = Preguntar '¿Abrirlo a otros equipos de la red (otras VLAN), con HTTPS?' $false
  $conPc = Preguntar '¿Encenderlo con el PC, aunque nadie inicie sesión? (Windows pedirá la contraseña de tu usuario)' $true

  # 3) Instalación del sistema
  Paso 'Instalando Motor Gráfico'
  $opciones = @{}
  if (-not $baseLista) { $opciones['CrearBase'] = $true }
  if ($red) { $opciones['AccesoRed'] = $true; $opciones['Https'] = $true }
  & (Join-Path $PSScriptRoot 'instalar.ps1') @opciones
  $env:PGPASSWORD = $null

  Paso 'Arranque automático'
  $tarea = Get-ScheduledTask -TaskName (Nombre-Tarea) -ErrorAction SilentlyContinue
  if ($tarea) { $null = Apuntar-Tarea $raiz; Write-Host 'La tarea de arranque automático ya existe: se deja como está.' -ForegroundColor Green; Anotar 'Arranque automático: ya estaba programado, no se tocó' }
  else { try {
    if ($conPc) { & (Join-Path $PSScriptRoot 'servidor.ps1') instalar -ConElPc } else { & (Join-Path $PSScriptRoot 'servidor.ps1') instalar }
  } catch {
    Write-Host "No se pudo programar el arranque con el PC ($($_.Exception.Message)). Se programa al iniciar sesión." -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'servidor.ps1') instalar
  }; Anotar 'Arranque automático: programado ahora' }
  $puertoYa = 3502
  foreach ($l in Get-Content (Join-Path $raiz '.env') -Encoding UTF8) { if ($l -match '^\s*PORT\s*=\s*(\d+)') { $puertoYa = [int]$Matches[1] } }
  if (Get-NetTCPConnection -LocalPort $puertoYa -State Listen -ErrorAction SilentlyContinue) { Write-Host 'El servidor ya está encendido: se deja funcionando.' -ForegroundColor Green }
  else { & (Join-Path $PSScriptRoot 'servidor.ps1') iniciar }

  # 4) Firewall si se abrió a la red
  $puerto = 3502
  foreach ($l in Get-Content (Join-Path $raiz '.env') -Encoding UTF8) { if ($l -match '^\s*PORT\s*=\s*(\d+)') { $puerto = [int]$Matches[1] } }
  if ($red) {
    Paso 'Firewall de Windows'
    if (-not (Get-NetFirewallRule -DisplayName 'Motor Grafico' -ErrorAction SilentlyContinue)) {
      New-NetFirewallRule -DisplayName 'Motor Grafico' -Direction Inbound -Protocol TCP -LocalPort $puerto -Action Allow -Profile Domain,Private | Out-Null
      Write-Host "Puerto $puerto permitido para redes de dominio y privadas."
    } else { Write-Host 'La regla del firewall ya existía.' }
    Write-Host 'Entre VLAN, el enrutador o firewall de la red también debe permitir ese puerto hacia este equipo.' -ForegroundColor Yellow
  }

  # 5) Claves a mano del administrador
  $claveApp = ''
  foreach ($l in Get-Content (Join-Path $raiz '.env') -Encoding UTF8) { if ($l -match '^ADMIN_PASSWORD=(.*)$') { $claveApp = $Matches[1] } }
  $datos = Join-Path $raiz 'data'; New-Item -ItemType Directory -Force $datos | Out-Null
  $archivo = Join-Path $datos 'claves-instalacion.txt'
  $lineas = @('Claves de la instalación de Motor Gráfico (guárdalas en un administrador de contraseñas y borra este archivo).', '', "Sistema · usuario admin · clave inicial (se cambia al primer ingreso): $claveApp")
  if ($claveNuevaPg) { $lineas += "PostgreSQL · usuario postgres · clave: $claveNuevaPg" }
  Set-Content -Path $archivo -Value $lineas -Encoding UTF8
  & icacls $archivo /inheritance:r /grant:r "$($env:USERNAME):(R,W)" 'SYSTEM:(R,W)' 'Administrators:(R,W)' | Out-Null

  # 6) Listo
  $esquema = if ($red) { 'https' } else { 'http' }
  $url = "${esquema}://127.0.0.1:$puerto"
  Paso 'Resumen'
  foreach ($r in $resumen) { Write-Host " - $r" }
  Paso 'Listo'
  Write-Host "Motor Gráfico: $url" -ForegroundColor Green
  Write-Host "Usuario: admin     Clave inicial: $claveApp   (al entrar, el sistema te pedirá elegir tu propio usuario y contraseña)" -ForegroundColor Yellow
  if ($claveNuevaPg) { Write-Host "PostgreSQL (usuario postgres): $claveNuevaPg" -ForegroundColor Yellow }
  Write-Host "Estas claves quedaron también en: $archivo   (guárdalas y borra ese archivo)"
  if (Esperar-Puerto $puerto 30) { Start-Process $url }
} catch {
  Write-Host "`nNo se pudo terminar la instalación: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
