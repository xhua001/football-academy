$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)

function Test-GameBuildRequired {
    $index = 'dist\index.html'
    if (-not (Test-Path -LiteralPath $index -PathType Leaf)) { return $true }

    $built = (Get-Item -LiteralPath $index).LastWriteTimeUtc
    foreach ($file in 'index.html', 'package.json', 'vite.config.ts') {
        if ((Get-Item -LiteralPath $file).LastWriteTimeUtc -gt $built) { return $true }
    }
    foreach ($file in (Get-ChildItem -LiteralPath 'src', 'public' -Recurse -File -Force)) {
        if ($file.LastWriteTimeUtc -gt $built) { return $true }
    }
    return $false
}

Write-Host '绿茵青春物语 · 一键启动' -ForegroundColor Cyan
try {
    foreach ($command in 'node.exe', 'npm.cmd', 'npx.cmd') {
        if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
            throw "未找到 $command，请安装带 npm 的 Node.js 长期支持版后重新启动。"
        }
    }

    if (-not (Test-Path -LiteralPath 'node_modules\.bin\vite.cmd' -PathType Leaf)) {
        Write-Host '正在安装游戏依赖，请保持网络连接…'
        & npm.cmd install
        if ($LASTEXITCODE -ne 0) { throw '安装失败，请检查网络连接和上方提示。' }
    }

    if (Test-GameBuildRequired) {
        Write-Host '首次启动或游戏文件有更新，正在构建…'
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw '构建失败，请查看上方报错。' }
    } else {
        Write-Host '游戏文件已是最新，跳过构建。' -ForegroundColor Green
    }

    Write-Host '正在打开浏览器。若未自动打开，请访问下方 Local 地址。'
    Write-Host '默认端口为 4173，占用时会自动顺延。不同端口的存档相互独立。'
    Write-Host '游戏期间请保留此窗口。退出时请先存档，再关闭此窗口。' -ForegroundColor Yellow
    & npx.cmd vite preview --host 127.0.0.1 --port 4173 --open
    if ($LASTEXITCODE -ne 0) { throw '游戏服务已异常停止，请查看上方提示。' }
} catch {
    Write-Host "[启动失败] $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
