# Instala Motor Gráfico en este equipo (Windows). Desde la carpeta del proyecto:
#   .\scripts\instalar.ps1                      instala, prepara .env y te dice cómo crear la base
#   .\scripts\instalar.ps1 -InicioAutomatico    además lo deja encendido al iniciar sesión (tarea programada, sin administrador)
#   .\scripts\instalar.ps1 -InicioConElPc     lo deja encendido con el PC, sin iniciar sesión (PowerShell como administrador)
#   .\scripts\instalar.ps1 -AccesoRed         abre el servidor a otros equipos y VLAN de la red (HOST=0.0.0.0); con -Https crea un certificado propio
#   .\scripts\instalar.ps1 -CrearBase         crea solo el usuario y la base (necesita la clave del usuario «postgres»: variable PGPASSWORD o la pide psql)
#   .\scripts\instalar.ps1 -DatabaseUrl "postgresql://usuario:clave@127.0.0.1:5432/base"   si ya tienes la base creada
# Se puede repetir sin riesgo: no pisa un .env que ya existe ni vuelve a generar claves.
param([string]$DatabaseUrl, [int]$PuertoPg = 5432, [switch]$InicioAutomatico, [switch]$InicioConElPc, [switch]$AccesoRed, [switch]$Https, [switch]$CrearBase, [switch]$Forzar, [switch]$SinConstruir)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

function Paso($t) { Write-Host "`n== $t" -ForegroundColor Cyan }
function Clave-Al-Azar($n = 24) {
  $car = [char[]]'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  $b = New-Object byte[] $n; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  -join ($b | ForEach-Object { $car[$_ % $car.Length] })
}
function Poner-Env($texto, $nombre, $valor) {
  if ($texto -match "(?m)^$nombre=.*$") { return [regex]::Replace($texto, "(?m)^$nombre=.*$", { param($m) "$nombre=$valor" }) }
  return $texto.TrimEnd() + "`n$nombre=$valor`n"
}
function Leer-Env($texto, $nombre) { if ($texto -match "(?m)^$nombre=(.*)$") { return $Matches[1].Trim() } return '' }

Paso 'Revisando Node.js'
$v = (& node --version) 2>$null
if (-not $v) { throw 'No se encontró Node.js. Instálalo (versión 22.13 o más nueva) desde https://nodejs.org y vuelve a ejecutar este script.' }
$m = if ($v -match '^v?(\d+)\.(\d+)\.(\d+)') { [version]"$($Matches[1]).$($Matches[2]).$($Matches[3])" } else { [version]'0.0' }  # admite v27.0.0-alpha.0.4.0
if ($m -lt [version]'22.13') { throw "Node.js $v es muy antiguo: se necesita la 22.13 o más nueva (https://nodejs.org)." }
Write-Host "Node.js $v"

Paso 'Dependencias'
. (Join-Path $PSScriptRoot 'comun.ps1')
$null = Instalar-Dependencias $raiz -Forzar:$Forzar
if (-not $SinConstruir) {
  Paso 'Interfaz'
  $null = Construir-Cliente $raiz -Forzar:$Forzar
}

Paso 'Configuración (.env)'
$archivo = Join-Path $raiz '.env'
$nuevo = -not (Test-Path $archivo)
$texto = if ($nuevo) { Get-Content (Join-Path $raiz '.env.example') -Raw -Encoding UTF8 } else { Get-Content $archivo -Raw -Encoding UTF8 }
$claveAdmin = $null; $claveBase = $null
# Si el puerto del sistema ya lo usa otro programa (otro sistema en este PC), se elige el siguiente libre.
if ($nuevo) {
  $pu = [int](Leer-Env $texto 'PORT'); if (-not $pu) { $pu = 3502 }
  $libre = $pu; while ((Get-NetTCPConnection -LocalPort $libre -State Listen -ErrorAction SilentlyContinue) -and $libre -lt $pu + 50) { $libre++ }
  if ($libre -ne $pu) { Write-Host "El puerto $pu ya lo usa otro programa de este equipo: Motor Gráfico usará el $libre." -ForegroundColor Yellow; $texto = Poner-Env $texto 'PORT' "$libre" }
}
if (-not (Leer-Env $texto 'ADMIN_PASSWORD')) { $claveAdmin = Clave-Al-Azar; $texto = Poner-Env $texto 'ADMIN_PASSWORD' $claveAdmin }
if ($DatabaseUrl) { $texto = Poner-Env $texto 'DATABASE_URL' $DatabaseUrl }
elseif ((Leer-Env $texto 'DATABASE_URL') -match ':CLAVE@') { $claveBase = Clave-Al-Azar; $texto = Poner-Env $texto 'DATABASE_URL' "postgresql://motor_grafico:$claveBase@127.0.0.1:$PuertoPg/motor_grafico" }
[IO.File]::WriteAllText($archivo, $texto, (New-Object Text.UTF8Encoding $false))
Write-Host ($(if ($nuevo) { '.env creado.' } else { '.env actualizado (lo que ya tenías se respetó).' }))
if ($claveAdmin) { Write-Host "Usuario administrador: admin    Clave inicial: $claveAdmin   (también está en .env; el sistema te pedirá cambiarla al entrar)" -ForegroundColor Yellow }

if ($AccesoRed -or $Https) {
  Paso 'Acceso desde la red'
  $texto = Poner-Env $texto 'HOST' '0.0.0.0'
  if ($Https -and -not (Leer-Env $texto 'TLS_PFX')) {
    $ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | ForEach-Object { $_.IPAddress })
    $san = (@("DNS=$env:COMPUTERNAME", 'DNS=localhost') + ($ips | ForEach-Object { "IPAddress=$_" })) -join '&'
    $cert = New-SelfSignedCertificate -Subject "CN=$env:COMPUTERNAME" -TextExtension @("2.5.29.17={text}$san") -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(5) -KeyExportPolicy Exportable
    New-Item -ItemType Directory -Force (Join-Path $raiz 'certs') | Out-Null
    $pfxClave = Clave-Al-Azar 20
    Export-PfxCertificate -Cert $cert -FilePath (Join-Path $raiz 'certs\motor-grafico.pfx') -Password (ConvertTo-SecureString $pfxClave -AsPlainText -Force) | Out-Null
    Remove-Item "Cert:\CurrentUser\My\$($cert.Thumbprint)" -Force
    $texto = Poner-Env (Poner-Env $texto 'TLS_PFX' 'certs/motor-grafico.pfx') 'TLS_PFX_PASSWORD' $pfxClave
    Write-Host 'Certificado propio creado en certs\ (válido 5 años). Los navegadores avisarán que no lo conocen: es normal con un certificado propio; para evitarlo usa uno de tu empresa (TLS_PFX o TLS_CERT y TLS_KEY).' -ForegroundColor Yellow
  } elseif (-not $Https -and -not (Leer-Env $texto 'TLS_PFX') -and -not (Leer-Env $texto 'TLS_CERT')) {
    Write-Host 'Aviso: sin HTTPS la contraseña viaja sin cifrar por la red. Repite con -Https para cifrarla.' -ForegroundColor Yellow
  }
  [IO.File]::WriteAllText($archivo, $texto, (New-Object Text.UTF8Encoding $false))
  $puertoRed = Leer-Env $texto 'PORT'; if (-not $puertoRed) { $puertoRed = '3502' }
  Write-Host 'Servidor abierto a la red (HOST=0.0.0.0). Falta permitir el puerto en el firewall de Windows; con PowerShell como administrador:'
  Write-Host "  New-NetFirewallRule -DisplayName 'Motor Grafico' -Direction Inbound -Protocol TCP -LocalPort $puertoRed -Action Allow -Profile Any" -ForegroundColor White
  Write-Host '  (para limitarlo a ciertas redes añade -RemoteAddress 192.168.10.0/24,192.168.20.0/24). Entre VLAN, además, el enrutador o el firewall de la red debe permitir ese puerto hacia este equipo.'
  Write-Host ('Otros equipos entran por: ' + $(if ($Https) { 'https' } else { 'http' }) + "://$env:COMPUTERNAME`:$puertoRed" + $(if ($ips) { '  o  ' + (($ips | ForEach-Object { ($(if ($Https) { 'https' } else { 'http' })) + "://$_`:$puertoRed" }) -join '  ') } else { '' }))
}

Paso 'Base de datos'
$url = Leer-Env $texto 'DATABASE_URL'
function Probar-Conexion {
  $previo = $ErrorActionPreference; $ErrorActionPreference = 'Continue' # un fallo de conexión no debe cortar el script
  & node -e "process.loadEnvFile('.env'); const pg=require('pg'); const c=new pg.Client({connectionString:process.env.DATABASE_URL, connectionTimeoutMillis:4000}); c.connect().then(()=>c.query('select 1')).then(()=>c.end()).then(()=>process.exit(0)).catch((e)=>{console.error(e.message);process.exit(1)})" 2>&1 | Out-Null
  $ok = ($LASTEXITCODE -eq 0)
  $ErrorActionPreference = $previo
  return $ok
}
$conecta = Probar-Conexion
if (-not $conecta -and $CrearBase) {
  $psql = (Get-Command psql.exe -ErrorAction SilentlyContinue).Source
  if (-not $psql) { $psql = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue | Sort-Object { [int]($_.FullName -replace '.*PostgreSQL\\(\d+)\\.*', '$1') } -Descending | Select-Object -First 1 -ExpandProperty FullName }
  if ($psql) {
    $u = [uri]$url
    $claveDb = $u.UserInfo.Split(':', 2)[1]
    Write-Host 'Creando el usuario y la base en PostgreSQL…'
    $previo = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    & $psql -h $u.Host -p $(if ($u.Port -gt 0) { $u.Port } else { 5432 }) -U postgres -X -w -v ON_ERROR_STOP=1 -v clave=$claveDb -f (Join-Path $PSScriptRoot 'crear-base.sql') 2>&1 | Out-Host
    $ErrorActionPreference = $previo
    $conecta = Probar-Conexion
  } else { Write-Host 'No se encontró «psql» para crear la base automáticamente.' -ForegroundColor Yellow }
}
if ($conecta) {
  Write-Host 'Conecta con PostgreSQL. Creando el esquema y las tablas del sistema…' -ForegroundColor Green
  $previo = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  & node (Join-Path $raiz 'server\preparar-base.js') 2>&1 | Out-Host
  $okTablas = ($LASTEXITCODE -eq 0); $ErrorActionPreference = $previo
  if (-not $okTablas) { throw 'No se pudieron crear las tablas del sistema (revisa el mensaje de arriba).' }
}
else {
  Write-Host 'Todavía no se puede conectar a la base. Hace falta PostgreSQL (15 o más nuevo) y crear el usuario y la base.' -ForegroundColor Yellow
  $clave = if ($claveBase) { $claveBase } else { ([uri]$url).UserInfo.Split(':', 2)[1] }
  Write-Host 'Con un administrador de PostgreSQL (por ejemplo «postgres»), ejecuta:'
  Write-Host "  psql -h 127.0.0.1 -U postgres -v clave=`"$clave`" -f scripts/crear-base.sql" -ForegroundColor White
  Write-Host 'Después vuelve a ejecutar este script (o arranca con «npm start»).'
}

if ($InicioConElPc) {
  Paso 'Arranque con el encendido del PC'
  & (Join-Path $PSScriptRoot 'servidor.ps1') instalar -ConElPc
  if ($conecta) { & (Join-Path $PSScriptRoot 'servidor.ps1') iniciar } else { Write-Host 'Se encenderá con el PC, o con «.\scripts\servidor.ps1 iniciar» cuando la base esté lista.' }
} elseif ($InicioAutomatico) {
  Paso 'Arranque automático con Windows'
  & (Join-Path $PSScriptRoot 'servidor.ps1') instalar
  if ($conecta) { & (Join-Path $PSScriptRoot 'servidor.ps1') iniciar } else { Write-Host 'Se encenderá al iniciar sesión, o con «.\scripts\servidor.ps1 iniciar» cuando la base esté lista.' }
}

Paso 'Listo'
$puerto = Leer-Env $texto 'PORT'; if (-not $puerto) { $puerto = '3502' }
Write-Host "Para encenderlo a mano:  npm start      Luego abre  http://127.0.0.1:$puerto"
