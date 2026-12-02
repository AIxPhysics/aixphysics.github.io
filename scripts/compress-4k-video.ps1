<#
.SYNOPSIS
将实验室未来实拍的 4K 视频原片一键压制成秒开级网页双源视频与首帧海报

.EXAMPLE
.\scripts\compress-4k-video.ps1 -InputVideo "D:\raw-drone-shot.mov"
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$InputVideo,
    [string]$FfmpegPath = "ffmpeg"
)

$Root = Split-Path -Parent $PSScriptRoot
$HeroDir = Join-Path $Root "02-media\hero"

if (-not (Test-Path $InputVideo)) {
    Write-Error "找不到输入视频文件: $InputVideo"
    exit 1
}

Write-Host "1/3 提取高清首帧静态海报 hero-poster.jpg ..." -ForegroundColor Cyan
& $FfmpegPath -y -i $InputVideo -vframes 1 -vf "scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160" -q:v 2 (Join-Path $HeroDir "hero-poster.jpg")

Write-Host "2/3 压制桌面端真 4K 视频流 hero-4k.mp4 (去除无用音轨 + FastStart 秒开优化) ..." -ForegroundColor Cyan
& $FfmpegPath -y -i $InputVideo -an -vf "scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160" -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart (Join-Path $HeroDir "hero-4k.mp4")

Write-Host "3/3 压制移动端轻量自适应视频流 hero-1080p.mp4 ..." -ForegroundColor Cyan
& $FfmpegPath -y -i $InputVideo -an -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080" -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart (Join-Path $HeroDir "hero-1080p.mp4")

Write-Host "全部完成！新 4K 首屏视频已输出至 $HeroDir" -ForegroundColor Green
