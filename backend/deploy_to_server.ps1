[CmdletBinding()]
param(
    [ValidatePattern('^\d{1,3}(\.\d{1,3}){3}$')][string]$Server = '10.53.86.75',
    [ValidatePattern('^[A-Za-z_][A-Za-z0-9_-]*$')][string]$User = 'mrjq',
    [ValidatePattern('^[A-Za-z0-9_.-]+$')][string]$RemoteDirectory = 'ai-physics-portal',
    [ValidatePattern('^[0-9.,:/a-fA-F]+$')][string]$AdminCidrs = '127.0.0.1/32,::1/128,10.53.86.0/24',
    [ValidatePattern('^https://[A-Za-z0-9.-]+(:[0-9]+)?$')][string]$PublicBaseUrl,
    [switch]$PreflightOnly
)
$ErrorActionPreference = 'Stop'
$target = "$User@$Server"
$sshArgs = @('-o', 'ConnectTimeout=8', '-o', 'ServerAliveInterval=15')
$ip = [Net.IPAddress]::Parse($Server)
if ($ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or $RemoteDirectory -in '.', '..') {
    throw '请使用 IPv4 ZeroTier 地址和独立部署目录'
}
$utf8 = [Text.UTF8Encoding]::new($false)

function Invoke-PortalCommand {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program 失败（退出码 $LASTEXITCODE）" }
}

function Invoke-PortalRemoteScript {
    param([string]$Script, [string[]]$Arguments)
    $encoded = [Convert]::ToBase64String($utf8.GetBytes($Script.Replace([string][char]13, '') + [char]10))
    $quoted = ($Arguments | ForEach-Object { "'$_'" }) -join ' '
    Invoke-PortalCommand ssh ($sshArgs + @($target, "printf %s '$encoded' | base64 -d | sh -s -- $quoted"))
}

$check = @'
set -eu
address="$1"
ip -o -4 addr show | awk -v address="$address" '$2 ~ /^zt/ { split($4,p,"/"); if (p[1] == address) found=1 } END { exit !found }'
test "$(id -u)" != 0
docker version --format 'Docker {{.Server.Version}}'
docker compose version
printf '\nPorts and reverse proxies\n'
ss -ltn | awk 'NR == 1 || $4 ~ /:(80|443|8787)$/'
if command -v cloudflared >/dev/null; then cloudflared --version; fi
if command -v systemctl >/dev/null; then systemctl is-active cloudflared || true; fi
'@
Invoke-PortalRemoteScript $check @($Server)
if ($PreflightOnly) { return }

$local = Join-Path $PSScriptRoot '.deploy'
$stage = Join-Path $local ([Guid]::NewGuid().ToString('N'))
$archive = "$stage.tar.gz"
$credentials = Join-Path $local 'initial-settings.env'
$remoteUpload = '.incoming-' + (Split-Path $stage -Leaf)
function New-PortalSecret {
    param([int]$Length)
    $bytes = New-Object byte[] $Length
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return (($bytes | ForEach-Object { $_.ToString('x2') }) -join '')
}

try {
    New-Item -ItemType Directory -Path $stage | Out-Null
    $implementation = @('portal', 'deploy', 'requirements.txt', 'Dockerfile', 'docker-compose.yml', '.dockerignore')
    foreach ($item in $implementation) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $item) -Destination $stage -Recurse
    }
    $source = Join-Path (Split-Path $PSScriptRoot -Parent) '01-content/members'
    $seed = Join-Path $stage 'seed-members'
    if (!(Test-Path -LiteralPath $source -PathType Container)) { throw "找不到只读种子目录 $source" }
    Copy-Item -LiteralPath $source -Destination $seed -Recurse
    Invoke-PortalCommand tar @('-czf', $archive, '-C', $stage, '.')
    if (!(Test-Path -LiteralPath $credentials -PathType Leaf)) {
        $generated = @('ADMIN_USERNAME=admin', "SECRET_KEY=$(New-PortalSecret 32)",
            "ADMIN_INITIAL_PASSWORD=$(New-PortalSecret 18)", "INITIAL_INVITE_CODE=$(New-PortalSecret 12)")
        [IO.File]::WriteAllLines($credentials, $generated, $utf8)
    }
    $baseUrl = if ($PublicBaseUrl) { $PublicBaseUrl } else { "http://$($Server):8787" }
    $envFile = Join-Path $stage 'incoming.env'
    $lines = @(Get-Content -LiteralPath $credentials)
    $lines += @("ADMIN_BIND_IP=$Server", "ADMIN_ALLOWED_CIDRS=$AdminCidrs",
        "PUBLIC_BASE_URL=$baseUrl", 'APP_ENV=production',
        'CORS_ORIGINS=https://aixphysics.github.io,https://mrjq-huang.github.io,http://localhost:5173,http://127.0.0.1:5173')
    if ($PublicBaseUrl) {
        if ($env:TUNNEL_TOKEN -notmatch '^[A-Za-z0-9_+/=-]+$') {
            throw '请在当前 PowerShell 环境设置命名隧道的 TUNNEL_TOKEN'
        }
        $lines += "TUNNEL_TOKEN=$($env:TUNNEL_TOKEN)"
    }
    [IO.File]::WriteAllLines($envFile, $lines, $utf8)
    Invoke-PortalCommand ssh ($sshArgs + @($target, "umask 077 && mkdir -p '$RemoteDirectory/$remoteUpload'"))
    Invoke-PortalCommand scp ($sshArgs + @($archive, "$($target):$RemoteDirectory/$remoteUpload/portal.tar.gz"))
    Invoke-PortalCommand scp ($sshArgs + @($envFile, "$($target):$RemoteDirectory/$remoteUpload/incoming.env"))

    $remoteScript = @'
set -eu
umask 077
cd "$1"
incoming="$2"
public="$3"
cleanup() {
    rm -f "$incoming/portal.tar.gz" "$incoming/incoming.env"
    rmdir "$incoming" 2>/dev/null || true
}
trap cleanup EXIT
mkdir -p data
if [ ! -e .env ]; then
    cp "$incoming/incoming.env" .env
    printf '\nPORTAL_UID=%s\nPORTAL_GID=%s\n' "$(id -u)" "$(id -g)" >> .env
    printf '\nInitial credentials installed\n'
else
    printf '\nExisting credentials preserved\n'
fi
chmod 600 .env
if [ "$public" = yes ]; then
    old_base=$(sed -n 's/^PUBLIC_BASE_URL=//p' .env)
    new_base=$(sed -n 's/^PUBLIC_BASE_URL=//p' "$incoming/incoming.env")
    if [ "$old_base" != "$new_base" ] || ! grep -q '^TUNNEL_TOKEN=.' .env; then
        umask 077
        grep -vE '^(PUBLIC_BASE_URL|TUNNEL_TOKEN)=' .env > .env.next
        grep -E '^(PUBLIC_BASE_URL|TUNNEL_TOKEN)=' "$incoming/incoming.env" >> .env.next
        mv .env.next .env
    fi
    export COMPOSE_PROFILES=public
fi
tar -xzf "$incoming/portal.tar.gz"
chmod 644 deploy/nginx-public.conf
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
'@
    $public = if ($PublicBaseUrl) { 'yes' } else { 'no' }
    Invoke-PortalRemoteScript $remoteScript @($RemoteDirectory, $remoteUpload, $public)
    $adminUrl = "http://$($Server):8787/admin"
    $admin = Invoke-WebRequest -Uri $adminUrl -UseBasicParsing -TimeoutSec 12
    if ($admin.StatusCode -ne 200 -or $admin.Content -notmatch 'AI × Physics') { throw '管理页应答未通过检查' }
    Write-Host "管理后台 $adminUrl"
    Write-Host "首次部署凭据 $credentials"
    if ($PublicBaseUrl) {
        $health = Invoke-RestMethod -Uri "$PublicBaseUrl/api/v1/health" -TimeoutSec 20
        if ($health.status -ne 'ok') { throw '公开健康检查失败' }
        foreach ($path in '/admin', '/api/v1/admin/settings') {
            $status = 200
            try { $null = Invoke-WebRequest -Uri "$PublicBaseUrl$path" -UseBasicParsing -TimeoutSec 12 }
            catch { if (!$_.Exception.Response) { throw }; $status = [int]$_.Exception.Response.StatusCode }
            if ($status -ne 404) { throw "公开平面隔离检查失败 $path HTTP $status" }
        }
        $origin = 'https://aixphysics.github.io'
        $members = Invoke-WebRequest -Uri "$PublicBaseUrl/api/v1/public/members" -UseBasicParsing -TimeoutSec 20 -Headers @{Origin = $origin}
        if ($members.Headers['Access-Control-Allow-Origin'] -ne $origin) { throw 'GitHub Pages CORS 检查失败' }
        Invoke-RestMethod -Uri "$PublicBaseUrl/api/v1/captcha" -TimeoutSec 20 | Out-Null
        Write-Host "PUBLIC_API_BASE_URL=$PublicBaseUrl"
    }
}
finally {
    if (Test-Path -LiteralPath $archive -PathType Leaf) { Remove-Item -LiteralPath $archive }
    if (Test-Path -LiteralPath $stage -PathType Container) {
        $resolvedStage = (Resolve-Path -LiteralPath $stage).Path
        $resolvedLocal = (Resolve-Path -LiteralPath $local).Path
        if ([IO.Path]::GetDirectoryName($resolvedStage) -eq $resolvedLocal -and
            (Split-Path $resolvedStage -Leaf) -match '^[0-9a-f]{32}$') {
            Remove-Item -LiteralPath $resolvedStage -Recurse -Force
        }
    }
}
