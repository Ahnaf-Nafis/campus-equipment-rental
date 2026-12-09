#requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

. (Join-Path $Root 'start-demo-pinata.ps1')

$RpcUrl = 'http://127.0.0.1:8545'
$BackendUrl = 'http://127.0.0.1:3000'
$FrontendUrl = 'http://127.0.0.1:5173'
$ExpectedChainId = '0x7a69'
$ContractAddress = '0x5FbDB2315678afecb367f032d93F642f64180aa3'
$AnvilPrivateKey = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
$LogDir = Join-Path $Root '.demo-logs'

function Write-Step($Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Write-Ok($Text) {
    Write-Host "    $Text" -ForegroundColor Green
}

function Write-Info($Text) {
    Write-Host "    $Text" -ForegroundColor Gray
}

function Find-Tool($Name) {
    $command = Get-Command $Name -ErrorAction SilentlyContinue

    if ($command) {
        return $command.Source
    }

    $fallback = Join-Path $env:USERPROFILE ".foundry\bin\$Name.exe"

    if (Test-Path $fallback) {
        return $fallback
    }

    return $null
}

function Invoke-JsonRpc($Method, $Params) {
    $body = @{
        jsonrpc = '2.0'
        id      = 1
        method  = $Method
        params  = $Params
    } | ConvertTo-Json -Depth 5 -Compress

    return Invoke-RestMethod -Uri $RpcUrl -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 3
}

function Test-Http($Url) {
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500)
    } catch {
        return $false
    }
}

function Test-PortInUse($Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Get-FreePort($StartPort) {
    $port = $StartPort

    while (Test-PortInUse $port) {
        $port++
    }

    return $port
}

function Test-Backend($Url) {
    try {
        $response = Invoke-RestMethod -Uri $Url -TimeoutSec 2
        return [bool]$response.success
    } catch {
        return $false
    }
}

function Test-NodeForVite($VersionText) {
    $clean = $VersionText.Trim().TrimStart('v')
    $parts = $clean.Split('.')

    if ($parts.Count -lt 2) {
        return $false
    }

    $major = 0
    $minor = 0

    [void][int]::TryParse($parts[0], [ref]$major)
    [void][int]::TryParse($parts[1], [ref]$minor)

    if ($major -eq 20 -and $minor -ge 19) {
        return $true
    }

    if ($major -eq 21) {
        return $false
    }

    if ($major -eq 22 -and $minor -ge 12) {
        return $true
    }

    if ($major -ge 23) {
        return $true
    }

    return $false
}

function Wait-ForPort($Port, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

    do {
        if (Test-PortInUse $Port) {
            return $true
        }

        Start-Sleep -Milliseconds 500
    } while ((Get-Date) -lt $deadline)

    return $false
}

function Get-BackendHealth($Url) {
    try {
        return Invoke-RestMethod -Uri $Url -TimeoutSec 5
    } catch {
        if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
            try {
                return ($_.ErrorDetails.Message | ConvertFrom-Json)
            } catch {
            }
        }

        return $null
    }
}

function Wait-ForHttp($Url, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

    do {
        if (Test-Http $Url) {
            return $true
        }

        Start-Sleep -Milliseconds 750
    } while ((Get-Date) -lt $deadline)

    return $false
}

function Wait-ForAnvil([int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)

    do {
        try {
            $chainId = (Invoke-JsonRpc 'eth_chainId' @()).result

            if ($chainId) {
                return $chainId
            }
        } catch {
        }

        Start-Sleep -Milliseconds 500
    } while ((Get-Date) -lt $deadline)

    return $null
}

function Install-Dependencies($Directory, $Label) {
    if (Test-Path (Join-Path $Directory 'node_modules')) {
        Write-Ok "$Label dependencies already installed."
        return
    }

    Write-Step "Installing $Label dependencies (first run only)"
    Push-Location $Directory

    try {
        if (Test-Path 'package-lock.json') {
            & npm ci
        } else {
            & npm install
        }

        if ($LASTEXITCODE -ne 0) {
            throw "npm install failed for $Label."
        }
    } finally {
        Pop-Location
    }
}

Write-Host "Campus Equipment Rental - local demo launcher" -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

Write-Step "Checking prerequisites"

$node = Find-Tool 'node'
$npm = Find-Tool 'npm'
$forge = Find-Tool 'forge'
$anvil = Find-Tool 'anvil'

if (-not $node -or -not $npm) {
    throw "Node.js/npm was not found. Install the Node.js 22 LTS from https://nodejs.org/ and run this again."
}

if (-not $forge -or -not $anvil) {
    throw "Foundry (forge/anvil) was not found. Install it from https://book.getfoundry.sh/getting-started/installation and run this again."
}

if (-not (Test-Path (Join-Path $Root 'lib\forge-std'))) {
    throw "lib/forge-std is missing. Download the full antik-member3 ZIP from GitHub and extract it completely."
}

$nodeVersion = (& $node --version).Trim()
$npmVersion = (& $npm --version).Trim()

if (-not (Test-NodeForVite $nodeVersion)) {
    throw "Node.js $nodeVersion is too old for this frontend. Vite 8 needs Node 20.19+ or 22.12+. Install the Node.js 22 LTS from https://nodejs.org/ and run this again."
}

Write-Ok "Node $nodeVersion"
Write-Ok "npm $npmVersion"
Write-Ok "Foundry ready."

Install-Dependencies (Join-Path $Root 'backend') 'backend'
Install-Dependencies (Join-Path $Root 'frontend') 'frontend'

Write-Step "Starting Anvil"

$chainId = $null

try {
    $chainId = (Invoke-JsonRpc 'eth_chainId' @()).result
} catch {
}

if ($chainId -eq $ExpectedChainId) {
    Write-Ok "Reusing the Anvil node already running on port 8545."
} elseif ($chainId) {
    throw "Port 8545 is already used by another chain (chain id $chainId). Stop it first, then run this script again."
} else {
    Start-Process -FilePath $anvil -ArgumentList '--host', '127.0.0.1', '--port', '8545' -WorkingDirectory $Root

    $chainId = Wait-ForAnvil 30

    if ($chainId -ne $ExpectedChainId) {
        throw "Anvil did not start on http://127.0.0.1:8545."
    }

    Write-Ok "Anvil started on http://127.0.0.1:8545 (chain 31337)."
}

Write-Step "Checking the smart contract"

$code = $null

try {
    $code = (Invoke-JsonRpc 'eth_getCode' @($ContractAddress, 'latest')).result
} catch {
}

if (-not $code -or $code -eq '0x') {
    Write-Step "Deploying the contract (first run on this chain)"

    & $forge script script/DeployCampusEquipmentRental.s.sol --rpc-url $RpcUrl --private-key $AnvilPrivateKey --broadcast

    if ($LASTEXITCODE -ne 0) {
        throw "Contract deployment failed."
    }

    $broadcastFile = Join-Path $Root 'broadcast\DeployCampusEquipmentRental.s.sol\31337\run-latest.json'

    if (Test-Path $broadcastFile) {
        $record = Get-Content $broadcastFile -Raw | ConvertFrom-Json
        $deployment = $record.transactions | Where-Object { $_.contractAddress } | Select-Object -First 1

        if ($deployment -and $deployment.contractAddress) {
            $ContractAddress = $deployment.contractAddress
        }
    }

    Write-Ok "Contract deployed at $ContractAddress"
} else {
    Write-Ok "Contract already deployed at $ContractAddress"
}

# Always point the frontend at the node/contract that is actually running.
$envLocal = @(
    'VITE_NETWORK=anvil'
    "VITE_ANVIL_RPC_URL=$RpcUrl"
    'VITE_ANVIL_CHAIN_ID=31337'
    "VITE_ANVIL_CONTRACT_ADDRESS=$ContractAddress"
    'VITE_API_URL=http://localhost:3000/api'
    'VITE_IPFS_GATEWAY=https://gateway.pinata.cloud/ipfs/'
) -join "`r`n"

Set-Content -Path (Join-Path $Root 'frontend\.env.local') -Value $envLocal -Encoding ASCII
Write-Ok "Wrote frontend/.env.local for this local chain."

Write-Step "Pinata key"

if (-not (Ensure-PinataKey 'backend\.env')) {
    throw "Pinata key setup failed. Run start-demo.cmd again after getting the JWT from pinata.cloud."
}

Write-Step "Starting the upload backend"

$health = $null

if (Test-Backend "$BackendUrl/api/health") {
    Write-Ok "Backend is already running on $BackendUrl."
} else {
    if (Test-PortInUse 3000) {
        throw "Port 3000 is already used by another program. Close it and run start-demo.cmd again."
    }

    $backendDir = Join-Path $Root 'backend'
    $backendLog = Join-Path $LogDir 'backend.log'

    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "node server.js > `"$backendLog`" 2>&1" -WorkingDirectory $backendDir

    if (-not (Wait-ForPort 3000 30)) {
        Write-Host "Last backend log lines:" -ForegroundColor Yellow
        Get-Content $backendLog -Tail 20 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "    $_" }
        throw "The backend did not start. Check the backend window for an error."
    }

    Write-Ok "Backend started on $BackendUrl."
}

$deadline = (Get-Date).AddSeconds(15)

do {
    $health = Get-BackendHealth "$BackendUrl/api/health"

    if ($health) {
        break
    }

    Start-Sleep -Milliseconds 500
} while ((Get-Date) -lt $deadline)

if (-not $health) {
    throw "The backend answered but /api/health did not return JSON. Close the backend window and run start-demo.cmd again."
}

if ($health.storage -ne 'pinata') {
    throw "The running backend is still using local storage. Close the old backend window and run start-demo.cmd again."
}

if (-not $health.pinataAuthenticated) {
    throw "Pinata authentication failed. Check the Pinata key, or close the old backend window and run start-demo.cmd again."
}

Write-Ok "Backend health: storage=pinata, pinataAuthenticated=true."

Write-Step "Starting the frontend"

if (Test-Http $FrontendUrl) {
    Write-Ok "Frontend is already running on $FrontendUrl."
} else {
    $FrontendPort = Get-FreePort 5173
    $FrontendUrl = "http://127.0.0.1:$FrontendPort"

    $frontendDir = Join-Path $Root 'frontend'
    $frontendLog = Join-Path $LogDir 'frontend.log'

    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "npm run dev -- --host 0.0.0.0 --port $FrontendPort --strictPort --bypass-lock > `"$frontendLog`" 2>&1" -WorkingDirectory $frontendDir

    if (-not (Wait-ForHttp $FrontendUrl 60)) {
        Write-Host "Last frontend log lines:" -ForegroundColor Yellow
        Get-Content $frontendLog -Tail 20 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "    $_" }
        throw "The frontend did not start. Check the frontend window for an error."
    }

    Write-Ok "Frontend started on $FrontendUrl."
}

if (-not $NoBrowser) {
    Start-Process $FrontendUrl
}

Write-Host ""
Write-Host "Demo is ready: $FrontendUrl" -ForegroundColor Green
Write-Host ""
Write-Host "MetaMask network" -ForegroundColor Cyan
Write-Host "  RPC URL : $RpcUrl"
Write-Host "  Chain ID: 31337"
Write-Host "  Symbol  : ETH"
Write-Host ""
Write-Host "Test wallets (public Anvil keys, local only)" -ForegroundColor Cyan
Write-Host "  Owner    : 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
Write-Host "  Borrower : 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a"
Write-Host "  Coordinator: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
Write-Host ""
Write-Host "Keep the Anvil, backend and frontend windows open while presenting." -ForegroundColor Yellow
Write-Host "Restarting Anvil resets the chain, so rerun this script to redeploy." -ForegroundColor Yellow
