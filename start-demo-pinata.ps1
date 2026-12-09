#requires -Version 5.1

function ConvertFrom-PinataPaste {
    param([string]$Text)

    if ([string]::IsNullOrEmpty($Text)) {
        return ''
    }

    $value = $Text.Trim()

    for ($i = 0; $i -lt 3; $i++) {
        if ($value -match '^PINATA_JWT\s*=\s*(.*)$') {
            $value = $Matches[1].Trim()
        }

        if ($value.Length -ge 2) {
            $first = $value.Substring(0, 1)
            $last = $value.Substring($value.Length - 1, 1)

            if (($first -eq '"' -and $last -eq '"') -or ($first -eq "'" -and $last -eq "'")) {
                $value = $value.Substring(1, $value.Length - 2).Trim()
            } else {
                break
            }
        } else {
            break
        }
    }

    return $value.Trim()
}

function Test-PinataJwtFormat {
    param([string]$Jwt)

    if ([string]::IsNullOrWhiteSpace($Jwt)) {
        return $false
    }

    return ($Jwt -match '^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$')
}

function Read-PinataJwtFromEnv {
    param([string]$Path)

    if (-not (Test-Path $Path)) {
        return ''
    }

    $line = Get-Content -Path $Path -ErrorAction SilentlyContinue | Where-Object { $_ -match '^\s*PINATA_JWT\s*=' } | Select-Object -First 1

    if (-not $line) {
        return ''
    }

    $value = ConvertFrom-PinataPaste ($line -replace '^\s*PINATA_JWT\s*=\s*', '')

    if ([string]::IsNullOrWhiteSpace($value) -or $value -eq 'your_pinata_jwt_here') {
        return ''
    }

    return $value
}

function Save-PinataJwtToEnv {
    param([string]$Path, [string]$Jwt)

    $directory = Split-Path -Parent $Path

    if ($directory -and -not (Test-Path $directory)) {
        New-Item -ItemType Directory -Force -Path $directory | Out-Null
    }

    $lines = @()
    $hasKey = $false
    $hasPort = $false

    if (Test-Path $Path) {
        foreach ($line in (Get-Content -Path $Path -ErrorAction SilentlyContinue)) {
            if ($line -match '^\s*PINATA_JWT\s*=') {
                $lines += "PINATA_JWT=$Jwt"
                $hasKey = $true
            } else {
                $lines += $line

                if ($line -match '^\s*PORT\s*=') {
                    $hasPort = $true
                }
            }
        }
    }

    if (-not $hasKey) {
        $lines += "PINATA_JWT=$Jwt"
    }

    if (-not $hasPort) {
        $lines += 'PORT=3000'
    }

    Set-Content -Path $Path -Value $lines -Encoding ASCII
}

function Read-PinataSecureText {
    param([string]$Prompt)

    $secure = Read-Host -Prompt $Prompt -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)

    try {
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Test-PinataAuthentication {
    param([string]$Jwt)

    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    try {
        Invoke-RestMethod -Uri 'https://api.pinata.cloud/data/testAuthentication' -Method Get -Headers @{ Authorization = "Bearer $Jwt" } -TimeoutSec 20 | Out-Null

        return @{
            Authenticated = $true
            StatusCode    = 200
        }
    } catch {
        $status = 0

        if ($_.Exception.Response) {
            try {
                $status = [int]$_.Exception.Response.StatusCode
            } catch {
                $status = 0
            }
        }

        return @{
            Authenticated = $false
            StatusCode    = $status
        }
    }
}

function Write-PinataGuidance {
    Write-Host ''
    Write-Host 'Pinata key needed' -ForegroundColor Cyan
    Write-Host '  The key is the long line that starts with eyJ.'
    Write-Host '  It comes from the email draft or from pinata.cloud, API Keys.'
    Write-Host '  It is saved only on this PC in backend\.env and never uploaded to GitHub.'
    Write-Host '  The input is hidden while pasting.'
    Write-Host ''
}

function Ensure-PinataKey {
    param([string]$Path = 'backend\.env')

    $savedKey = Read-PinataJwtFromEnv $Path

    if ($savedKey -and -not (Test-PinataJwtFormat $savedKey)) {
        $savedKey = ''
    }

    if ($savedKey) {
        $result = Test-PinataAuthentication $savedKey

        if ($result.Authenticated) {
            Write-Host '    Pinata key OK' -ForegroundColor Green
            return $true
        }

        if ($result.StatusCode -eq 0) {
            Write-Host '    Cannot reach api.pinata.cloud. Check the lab internet connection or proxy, then run start-demo.cmd again.' -ForegroundColor Red
            return $false
        }

        Write-Host '    The saved Pinata key was rejected by Pinata.' -ForegroundColor Yellow

        if ($result.StatusCode -eq 401 -or $result.StatusCode -eq 403) {
            Write-Host '    The key may be wrong, expired, or missing pinning permissions.' -ForegroundColor Yellow
        }
    }

    Write-PinataGuidance

    for ($attempt = 1; $attempt -le 3; $attempt++) {
        $pasted = Read-PinataSecureText "Paste the Pinata JWT (hidden, attempt $attempt of 3)"

        if ($null -eq $pasted) {
            $pasted = ''
        }

        $key = ConvertFrom-PinataPaste $pasted
        Write-Host "    Received $($key.Length) characters."

        if (-not (Test-PinataJwtFormat $key)) {
            Write-Host '    That does not look like a Pinata JWT.' -ForegroundColor Red

            if ($key -notmatch '^eyJ') {
                Write-Host '    This looks like the API Key or API Secret. I need the long JWT that starts with eyJ.' -ForegroundColor Yellow
            } else {
                Write-Host '    A JWT has three dot-separated parts; check that the whole line was pasted.' -ForegroundColor Yellow
            }

            continue
        }

        $result = Test-PinataAuthentication $key

        if ($result.Authenticated) {
            Save-PinataJwtToEnv $Path $key
            Write-Host "Saved to $Path (this file is git-ignored)." -ForegroundColor Green
            return $true
        }

        if ($result.StatusCode -eq 401 -or $result.StatusCode -eq 403) {
            Write-Host '    Pinata rejected this key: it may be wrong, expired, or missing pinning permissions.' -ForegroundColor Red
        } elseif ($result.StatusCode -eq 0) {
            Write-Host '    Cannot reach api.pinata.cloud. Check the lab internet connection or proxy.' -ForegroundColor Red
        } else {
            Write-Host "    Pinata returned HTTP $($result.StatusCode). Check the key and try again." -ForegroundColor Red
        }
    }

    Write-Host ''
    Write-Host 'Pinata key setup failed after 3 attempts.' -ForegroundColor Red
    Write-Host 'Get the JWT from pinata.cloud, API Keys, then run start-demo.cmd again.' -ForegroundColor Yellow
    return $false
}
