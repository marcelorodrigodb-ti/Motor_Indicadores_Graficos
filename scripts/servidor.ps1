# Manejo del servidor de Motor Gráfico como tarea programada de Windows (inicia con tu sesión y se vuelve a levantar si cae).
#   .\scripts\servidor.ps1 instalar   registra la tarea «MotorGrafico»: arranca al iniciar sesión (solo tu usuario, sin administrador)
#   .\scripts\servidor.ps1 instalar -ConElPc   arranca con el encendido del PC, sin que nadie inicie sesión (PowerShell como administrador;
#                                               corre como cuenta del sistema (SYSTEM): no pide contraseñas)
#   .\scripts\servidor.ps1 iniciar | detener | reiniciar | estado
#   .\scripts\servidor.ps1 quitar     elimina la tarea
param([Parameter(Position = 0)][ValidateSet('instalar', 'quitar', 'iniciar', 'detener', 'reiniciar', 'estado')][string]$Accion = 'estado', [switch]$ConElPc)
$ErrorActionPreference = 'Stop'
$nombre = if ($env:MG_TAREA) { $env:MG_TAREA } else { 'MotorGrafico' }
$raiz = Split-Path -Parent $PSScriptRoot
$sup = Join-Path $PSScriptRoot 'servidor-supervisor.ps1'

function Puerto { $p = 3502; $f = Join-Path $raiz '.env'; if (Test-Path $f) { foreach ($l in Get-Content $f) { if ($l -match '^\s*PORT\s*=\s*(\d+)') { $p = [int]$Matches[1] } } }; $p }
function Escuchando { Get-NetTCPConnection -LocalPort (Puerto) -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 }
function Esperar($arriba, $seg) { $t = 0; while ((-not (Escuchando)) -eq $arriba -and $t -lt $seg * 2) { Start-Sleep -Milliseconds 500; $t++ }; [bool](Escuchando) }
# Al detener la tarea Windows cierra el supervisor pero deja vivo a node: se retira aquí (solo si es este servidor)
function Retirar-Servidor { $e = Escuchando; if ($e) { $pr = Get-CimInstance Win32_Process -Filter "ProcessId=$($e.OwningProcess)"; if ($pr -and $pr.Name -eq 'node.exe' -and $pr.CommandLine -match 'server[\\/]index\.js') { Stop-Process -Id $pr.ProcessId -Force } } }
function Hay-Tarea { [bool](Get-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue) }

switch ($Accion) {
  'instalar' {
    $yo = "$env:USERDOMAIN\$env:USERNAME"
    $arg = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$sup`""
    $paso = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg -WorkingDirectory $raiz
    $gatillo = if ($ConElPc) { New-ScheduledTaskTrigger -AtStartup } else { New-ScheduledTaskTrigger -AtLogOn -User $yo }
    $ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)
    $quien = New-ScheduledTaskPrincipal -UserId $yo -LogonType Interactive -RunLevel Limited
    $desc = 'Enciende el servidor de Motor Gráfico y lo vuelve a levantar si se cae.'
    if ($ConElPc) {
      if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Para que arranque con el encendido del PC abre PowerShell «como administrador» y repite el comando.'
      }
      # Corre como la cuenta del sistema (SYSTEM): no necesita contraseña de nadie ni que alguien inicie sesión.
      # Además del arranque, un vigilante cada 5 minutos la vuelve a lanzar si por cualquier motivo no está corriendo.
      $vigilante = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 5)
      $sistema = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
      Register-ScheduledTask -TaskName $nombre -Action $paso -Trigger @($gatillo, $vigilante) -Settings $ajustes -Principal $sistema -Description $desc -Force | Out-Null
      Write-Output "Tarea «$nombre» registrada como servicio del sistema: arranca con el encendido del PC, aunque nadie inicie sesión, y se vuelve a levantar sola si falla."
    } else {
      Register-ScheduledTask -TaskName $nombre -Action $paso -Trigger $gatillo -Settings $ajustes -Principal $quien -Description $desc -Force | Out-Null
      Write-Output "Tarea «$nombre» registrada para $yo (inicia al abrir sesión)."
    }
  }
  'quitar' {
    if (Hay-Tarea) { Stop-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue; Unregister-ScheduledTask -TaskName $nombre -Confirm:$false; Write-Output "Tarea «$nombre» eliminada." } else { Write-Output 'La tarea no existe.' }
  }
  'iniciar' {
    if (-not (Hay-Tarea)) { throw 'La tarea no está instalada: ejecuta primero «instalar».' }
    Start-ScheduledTask -TaskName $nombre
    Write-Output ('Servidor escuchando: ' + (Esperar $true 90))
  }
  'detener' {
    if (Hay-Tarea) { Stop-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue; Start-Sleep 1; Retirar-Servidor }
    Write-Output ('Servidor escuchando: ' + (Esperar $false 20))
  }
  'reiniciar' {
    if (-not (Hay-Tarea)) { throw 'La tarea no está instalada: ejecuta primero «instalar».' }
    Stop-ScheduledTask -TaskName $nombre -ErrorAction SilentlyContinue
    Start-Sleep 1; Retirar-Servidor
    $null = Esperar $false 20
    Start-ScheduledTask -TaskName $nombre
    Write-Output ('Servidor escuchando: ' + (Esperar $true 90))
  }
  'estado' {
    if (Hay-Tarea) { $t = Get-ScheduledTask -TaskName $nombre; $i = Get-ScheduledTaskInfo -TaskName $nombre; Write-Output ("Tarea: $($t.State) · último resultado $($i.LastTaskResult) · última ejecución $($i.LastRunTime)") } else { Write-Output 'Tarea: no instalada' }
    $e = Escuchando
    if ($e) { Write-Output "Servidor: escuchando en el puerto $(Puerto) (PID $($e.OwningProcess))" } else { Write-Output "Servidor: no escucha en el puerto $(Puerto)" }
  }
}
