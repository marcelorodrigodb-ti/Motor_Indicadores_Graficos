# Funciones compartidas por instalar.ps1 y actualizar.ps1: no repiten lo que ya está al día.
function Hash-Archivos($archivos) {
  $h = [Security.Cryptography.SHA256]::Create()
  $texto = ($archivos | Sort-Object FullName | ForEach-Object { (Get-FileHash $_.FullName -Algorithm SHA256).Hash }) -join ''
  return -join ($h.ComputeHash([Text.Encoding]::UTF8.GetBytes($texto)) | ForEach-Object { $_.ToString('x2') })
}
function Hash-Dependencias($raiz) {
  # Los package-lock.json los reescribe npm en cada equipo: no sirven de huella.
  Hash-Archivos (@('package.json', 'client\package.json') | ForEach-Object { Get-Item (Join-Path $raiz $_) -ErrorAction SilentlyContinue })
}
function Hash-Cliente($raiz) {
  $a = @(Get-ChildItem (Join-Path $raiz 'client\src') -Recurse -File) + @(Get-ChildItem (Join-Path $raiz 'client\public') -Recurse -File -ErrorAction SilentlyContinue)
  $a += @('client\index.html', 'client\vite.config.js', 'client\package.json') | ForEach-Object { Get-Item (Join-Path $raiz $_) -ErrorAction SilentlyContinue }
  Hash-Archivos $a
}
# Devuelve una lista de lo hecho/omitido para el resumen final.
function Instalar-Dependencias($raiz, [switch]$Forzar) {
  $marca = Join-Path $raiz 'node_modules\.motor-deps'
  $hash = Hash-Dependencias $raiz
  $completo = (Test-Path (Join-Path $raiz 'node_modules\express')) -and (Test-Path (Join-Path $raiz 'client\node_modules\vite'))
  if (-not $Forzar -and $completo -and (Test-Path $marca) -and ((Get-Content $marca -Raw).Trim() -eq $hash)) { Write-Host 'Dependencias: ya instaladas y al día, se omiten.' -ForegroundColor Green; return 'omitido' }
  & npm install --no-audit --no-fund; if ($LASTEXITCODE) { throw 'Falló «npm install».' }
  & npm --prefix client install --no-audit --no-fund; if ($LASTEXITCODE) { throw 'Falló «npm install» del cliente.' }
  Set-Content -Path $marca -Value $hash -Encoding ASCII
  return 'instalado'
}
function Construir-Cliente($raiz, [switch]$Forzar) {
  $marca = Join-Path $raiz 'client\dist\.motor-build'
  $hash = Hash-Cliente $raiz
  if (-not $Forzar -and (Test-Path (Join-Path $raiz 'client\dist\index.html')) -and (Test-Path $marca) -and ((Get-Content $marca -Raw).Trim() -eq $hash)) { Write-Host 'Interfaz: ya construida y al día, se omite.' -ForegroundColor Green; return 'omitido' }
  & npm --prefix client run build; if ($LASTEXITCODE) { throw 'Falló la construcción de la interfaz.' }
  Set-Content -Path $marca -Value $hash -Encoding ASCII
  return 'construido'
}

# ---------- Carpeta definitiva del programa ----------
# El programa vive en una carpeta fija (por defecto C:\MotorGrafico). Una carpeta de Descargas/Escritorio solo sirve para empezar
# y se puede borrar: ni el servidor ni la tarea de arranque dependen de ella.
# MG_TAREA y MG_DESTINO permiten probar sin tocar la instalación real.
function Nombre-Tarea { if ($env:MG_TAREA) { $env:MG_TAREA } else { 'MotorGrafico' } }
function Destino-Programa { if ($env:MG_DESTINO) { $env:MG_DESTINO.TrimEnd('\') } else { Join-Path $env:SystemDrive 'MotorGrafico' } }
function Misma-Ruta($a, $b) { ([IO.Path]::GetFullPath($a).TrimEnd('\')) -ieq ([IO.Path]::GetFullPath($b).TrimEnd('\')) }
function Es-Carpeta-De-Usuario($ruta) { ([IO.Path]::GetFullPath($ruta)) -like (Join-Path $env:SystemDrive 'Users\*') }
function Argumentos-Tarea { $t = Get-ScheduledTask -TaskName (Nombre-Tarea) -ErrorAction SilentlyContinue; if ($t) { return (($t.Actions | ForEach-Object { $_.Arguments }) -join ' ') }; return $null }

# Copia el programa (sin node_modules, interfaz compilada, claves ni registros) a la carpeta definitiva.
function Copiar-Programa($origen, $destino) {
  New-Item -ItemType Directory -Force $destino | Out-Null
  $null = & robocopy $origen $destino /E /XD node_modules dist data certs /XF .env *.log /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -ge 8) { throw "No se pudo copiar el programa a $destino (robocopy código $LASTEXITCODE)." }
}
function Copiar-Datos($origen, $destino) {
  foreach ($d in 'data', 'certs') {
    if ((Test-Path (Join-Path $origen $d)) -and -not (Test-Path (Join-Path $destino $d))) {
      $null = & robocopy (Join-Path $origen $d) (Join-Path $destino $d) /E /NFL /NDL /NJH /NJS /NP
      if ($LASTEXITCODE -ge 8) { Write-Host "Aviso: no se pudo copiar todo «$d» (robocopy $LASTEXITCODE)." -ForegroundColor Yellow }
    }
  }
  if ((Test-Path (Join-Path $origen '.env')) -and -not (Test-Path (Join-Path $destino '.env'))) { Copy-Item (Join-Path $origen '.env') (Join-Path $destino '.env') }
}
# Hace que la tarea de arranque lance el servidor de esta carpeta (si otro era el que corría, se detiene antes).
function Apuntar-Tarea($raiz) {
  $args0 = Argumentos-Tarea
  if ($null -eq $args0) { return $false }
  $sup = Join-Path $raiz 'scripts\servidor-supervisor.ps1'
  if ($args0 -like "*$sup*") { return $true }
  Write-Host "La tarea de arranque apuntaba a otra carpeta: se cambia a $raiz." -ForegroundColor Yellow
  & (Join-Path $raiz 'scripts\servidor.ps1') detener | Out-Null
  $arg = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$sup`""
  Set-ScheduledTask -TaskName (Nombre-Tarea) -Action (New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg -WorkingDirectory $raiz) | Out-Null
  return $true
}
# Lleva una instalación hecha en una carpeta de usuario (Descargas, Escritorio…) a la carpeta definitiva, con su .env, datos y tarea.
function Migrar-A-Destino($origen, $destino) {
  $habia = Test-Path (Join-Path $destino 'package.json')
  if (-not $habia) {
    Write-Host "Copiando el programa a $destino (la carpeta actual ya no se usará)…"
    $argsTarea = Argumentos-Tarea
    if ($argsTarea -and $argsTarea -like "*$origen*") { & (Join-Path $origen 'scripts\servidor.ps1') detener | Out-Null }   # soltar archivos antes de copiar
    Copiar-Programa $origen $destino
    Copiar-Datos $origen $destino
  } else { Write-Host "Ya hay una instalación en ${destino}: se usa esa; la carpeta actual solo era la descarga." }
  $null = Apuntar-Tarea $destino
}
