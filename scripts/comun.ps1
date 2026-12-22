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
