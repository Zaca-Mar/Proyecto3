param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'stop', 'status')]
  [string]$Action = 'status'
)

$ErrorActionPreference = 'Stop'
$container = 'fittracker-mysql'
$port = 3307

function Test-Port {
  param([int]$p)
  [bool](Get-NetTCPConnection -State Listen -LocalPort $p -ErrorAction SilentlyContinue)
}

function Test-Container {
  $id = docker ps -a --filter "name=^/$container$" --format '{{.ID}}' 2>$null
  return [bool]$id
}

function Test-Running {
  if (-not (Test-Container)) { return $false }
  $state = docker inspect -f '{{.State.Running}}' $container 2>$null
  return ($state -eq 'true')
}

switch ($Action) {
  'start' {
    if (-not (Test-Container)) {
      "No existe el contenedor '$container'. Revisa la guia de migracion a Docker."
      exit 1
    }
    if (Test-Running) {
      "MySQL Docker ya esta corriendo ($container) en 127.0.0.1:$port"
      break
    }
    docker start $container | Out-Null
    $deadline = (Get-Date).AddSeconds(60)
    while (-not (Test-Port $port) -and (Get-Date) -lt $deadline) {
      Start-Sleep -Milliseconds 500
    }
    if (Test-Port $port) {
      "MySQL Docker iniciado ($container) en 127.0.0.1:$port"
    } else {
      "No se pudo iniciar. Ver: docker logs --tail 60 $container"
      exit 1
    }
  }
  'stop' {
    if (-not (Test-Running)) {
      "MySQL Docker no esta corriendo"
      break
    }
    docker stop $container | Out-Null
    "MySQL Docker detenido ($container)"
  }
  'status' {
    if (-not (Test-Container)) {
      "MySQL Docker: contenedor '$container' no existe"
      break
    }
    if (Test-Running) {
      $started = docker inspect -f '{{.State.StartedAt}}' $container
      "MySQL Docker: corriendo ($container) en 127.0.0.1:$port desde $started"
    } else {
      "MySQL Docker: detenido ($container)"
    }
  }
}
