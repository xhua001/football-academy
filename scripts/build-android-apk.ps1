$ErrorActionPreference = "Stop"

function Assert-AndroidStep([string]$Step) {
    if ($LASTEXITCODE -ne 0) {
        throw "$Step failed with exit code $LASTEXITCODE"
    }
}

function Find-AndroidBuildTools {
    $roots = @($env:ANDROID_HOME, "$env:LOCALAPPDATA\Android\Sdk")
    foreach ($root in $roots) {
        if (-not $root) { continue }
        $tools = Join-Path $root "build-tools"
        if (-not (Test-Path -LiteralPath $tools -PathType Container)) { continue }
        $latest = Get-ChildItem -LiteralPath $tools -Directory |
            Where-Object {
                $_.Name -match '^\d+\.\d+\.\d+(-rc\d+)?$' -and
                (Test-Path -LiteralPath (Join-Path $_.FullName "zipalign.exe") -PathType Leaf) -and
                (Test-Path -LiteralPath (Join-Path $_.FullName "apksigner.bat") -PathType Leaf)
            } |
            Sort-Object -Property { [version](($_.Name -split '-')[0]) }, {
                if ($_.Name -match '-rc(\d+)$') { [int]$Matches[1] } else { [int]::MaxValue }
            } -Descending |
            Select-Object -First 1
        if ($latest) { return $latest.FullName }
    }
    throw "Android SDK build-tools with zipalign.exe and apksigner.bat not found. Check ANDROID_HOME."
}

$projectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $projectRoot
try {
    $pkg = Get-Content -Raw -Encoding UTF8 -LiteralPath "package.json" | ConvertFrom-Json
    $version = $pkg.version
    if ($version -notmatch '^\d+\.\d+\.\d+([+-][0-9a-z.-]+)?$') { throw "Invalid package.json version" }

    # Check before Gradle can generate a new key incompatible with existing installs.
    $keystore = Join-Path $HOME ".android\debug.keystore"
    if (-not (Test-Path -LiteralPath $keystore -PathType Leaf)) {
        throw "Restore the original debug.keystore used for previous releases before building."
    }
    $tools = Find-AndroidBuildTools
    $zipalign = Join-Path $tools "zipalign.exe"
    $apksigner = Join-Path $tools "apksigner.bat"

    Write-Host "[1/5] Building web bundle..."
    npm run build
    Assert-AndroidStep "npm run build"
    Write-Host "[2/5] Syncing Capacitor..."
    npx cap sync android
    Assert-AndroidStep "npx cap sync android"

    Write-Host "[3/5] Assembling release..."
    Push-Location "android"
    try {
        .\gradlew.bat assembleRelease
        Assert-AndroidStep "Gradle assembleRelease"
    }
    finally {
        Pop-Location
    }

    $apkDir = Join-Path $projectRoot "android\app\build\outputs\apk\release"
    $unsigned = Join-Path $apkDir "app-release-unsigned.apk"
    if (-not (Test-Path -LiteralPath $unsigned -PathType Leaf)) { throw "Missing $unsigned" }
    $aligned = Join-Path $apkDir "app-release-aligned.apk"
    $signed = Join-Path $apkDir "app-release-signed.apk"
    Write-Host "[4/5] Aligning and signing with $tools..."
    & $zipalign -f 4 $unsigned $aligned
    Assert-AndroidStep "zipalign"
    & $apksigner sign --ks $keystore --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out $signed $aligned
    Assert-AndroidStep "apksigner sign"

    Write-Host "[5/5] Verifying signature..."
    & $apksigner verify --verbose --print-certs $signed
    Assert-AndroidStep "apksigner verify"
    $outDir = Join-Path $projectRoot "releases"
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null
    $output = Join-Path $outDir "FootballAcademy-v$version-Android.apk"
    Move-Item -LiteralPath $signed -Destination $output -Force
    $file = Get-Item -LiteralPath $output
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $output).Hash
    Write-Host ("Output  {0}" -f $file.FullName)
    Write-Host ("Size    {0:N2} MB ({1:N0} bytes)" -f ($file.Length / 1MB), $file.Length)
    Write-Host ("SHA256  {0}" -f $hash)
}
finally {
    Pop-Location
}
