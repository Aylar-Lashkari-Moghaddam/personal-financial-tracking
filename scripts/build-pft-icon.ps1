# Generates the PFT app icon (frontend/public/pft-icon.ico) and a preview sheet.
# Pure Windows PowerShell + System.Drawing (GDI+); no external dependencies.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$Root = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $Root 'frontend\public'
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $OutDir, $LogDir | Out-Null
$IcoPath = Join-Path $OutDir 'pft-icon.ico'
$PreviewPath = Join-Path $LogDir 'pft-icon-preview.png'

function New-RoundedRectPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
    $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

function New-Color([string]$hex) {
    return [System.Drawing.ColorTranslator]::FromHtml($hex)
}

$size = 512
$master = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($master)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# --- Rounded-square gradient background (brand indigo -> sky) ---
$bgPath = New-RoundedRectPath 16 16 480 480 116
$bgBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.PointF]::new(40, 24),
    [System.Drawing.PointF]::new(472, 496),
    (New-Color '#4f46e5'),
    (New-Color '#0ea5e9')
)
$g.FillPath($bgBrush, $bgPath)

# Soft top highlight for depth (fades out before the middle; the brush covers
# the full bitmap so the gradient never wraps and leaves a visible seam).
$glossBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.Rectangle]::new(0, 0, $size, $size),
    [System.Drawing.Color]::FromArgb(56, 255, 255, 255),
    [System.Drawing.Color]::FromArgb(0, 255, 255, 255),
    [single]90
)
$glossBlend = [System.Drawing.Drawing2D.ColorBlend]::new(3)
$glossBlend.Colors = @(
    [System.Drawing.Color]::FromArgb(56, 255, 255, 255),
    [System.Drawing.Color]::FromArgb(18, 255, 255, 255),
    [System.Drawing.Color]::FromArgb(0, 255, 255, 255)
)
$glossBlend.Positions = @([single]0, [single]0.38, [single]1)
$glossBrush.InterpolationColors = $glossBlend
$g.FillPath($glossBrush, $bgPath)
$glossBrush.Dispose()

# Subtle inner rim.
$rimPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(46, 255, 255, 255), 5)
$g.DrawPath($rimPen, $bgPath)

# --- Chart motif (matches the in-app brand mark: ascending bars + baseline) ---
$bars = @(
    @{ X = 146; Y = 250; W = 60; H = 134; R = 30 },
    @{ X = 226; Y = 138; W = 60; H = 246; R = 30 },
    @{ X = 306; Y = 202; W = 60; H = 182; R = 30 }
)
$baseX = 118; $baseY = 352; $baseW = 276; $baseH = 42; $baseR = 21

$shadowBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(46, 8, 15, 40))
$whiteBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)

function Draw-Chart([System.Drawing.Brush]$brush, [single]$dy) {
    $bp = New-RoundedRectPath $baseX ($baseY + $dy) $baseW $baseH $baseR
    $g.FillPath($brush, $bp)
    $bp.Dispose()
    foreach ($bar in $bars) {
        $p = New-RoundedRectPath $bar.X ($bar.Y + $dy) $bar.W $bar.H $bar.R
        $g.FillPath($brush, $p)
        $p.Dispose()
    }
}

Draw-Chart $shadowBrush 10
Draw-Chart $whiteBrush 0

# --- Coin accent (top-right) ---
$coinCx = 392.0; $coinCy = 128.0; $coinR = 43.0; $ringR = 53.0
$shadowEllipseBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(40, 8, 15, 40))
$g.FillEllipse($shadowEllipseBrush, [single]($coinCx - $ringR), [single]($coinCy - $ringR + 9), [single]($ringR * 2), [single]($ringR * 2))
$g.FillEllipse($whiteBrush, [single]($coinCx - $ringR), [single]($coinCy - $ringR), [single]($ringR * 2), [single]($ringR * 2))

$coinBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    [System.Drawing.PointF]::new([single]($coinCx - $coinR), [single]($coinCy - $coinR)),
    [System.Drawing.PointF]::new([single]($coinCx + $coinR), [single]($coinCy + $coinR)),
    (New-Color '#fef3c7'),
    (New-Color '#f59e0b')
)
$g.FillEllipse($coinBrush, [single]($coinCx - $coinR), [single]($coinCy - $coinR), [single]($coinR * 2), [single]($coinR * 2))
$coinRimPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(90, 180, 83, 9), 4)
$g.DrawEllipse($coinRimPen, [single]($coinCx - ($coinR - 8)), [single]($coinCy - ($coinR - 8)), [single](($coinR - 8) * 2), [single](($coinR - 8) * 2))
$coinShinePen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(150, 255, 255, 255), 5)
$coinShinePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$coinShinePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawArc($coinShinePen, [single]($coinCx - $coinR + 13), [single]($coinCy - $coinR + 13), [single](($coinR - 13) * 2), [single](($coinR - 13) * 2), 200, 60)

$g.Dispose()

function Resize-Icon([int]$px) {
    $bmp = [System.Drawing.Bitmap]::new($px, $px, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $rg = [System.Drawing.Graphics]::FromImage($bmp)
    $rg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $rg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $rg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $rg.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $rg.Clear([System.Drawing.Color]::Transparent)
    $destRect = [System.Drawing.Rectangle]::new(0, 0, $px, $px)
    $rg.DrawImage($master, $destRect, 0, 0, $size, $size, [System.Drawing.GraphicsUnit]::Pixel)
    $rg.Dispose()
    return $bmp
}

# --- Build multi-size ICO (PNG-compressed entries, supported since Vista) ---
$sizes = @(256, 128, 64, 48, 32, 24, 16)
$pngBlobs = @()
foreach ($s in $sizes) {
    $resized = Resize-Icon $s
    $ms = [System.IO.MemoryStream]::new()
    $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBlobs += ,$ms.ToArray()
    $resized.Dispose()
    $ms.Dispose()
}

$ms = [System.IO.MemoryStream]::new()
$bw = [System.IO.BinaryWriter]::new($ms)
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]
    $blob = $pngBlobs[$i]
    $dim = if ($s -ge 256) { 0 } else { $s }
    $bw.Write([byte]$dim)
    $bw.Write([byte]$dim)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$blob.Length)
    $bw.Write([uint32]$offset)
    $offset += $blob.Length
}
foreach ($blob in $pngBlobs) {
    $bw.Write($blob)
}
$bw.Flush()
[System.IO.File]::WriteAllBytes($IcoPath, $ms.ToArray())
$bw.Dispose()
$ms.Dispose()

# --- Preview sheet (logs only, gitignored) ---
$sheet = [System.Drawing.Bitmap]::new(860, 360, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sg = [System.Drawing.Graphics]::FromImage($sheet)
$sg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$sg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$sg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$sg.Clear((New-Color '#f3f5fb'))
$darkBrush = [System.Drawing.SolidBrush]::new((New-Color '#0f172a'))
$sg.FillRectangle($darkBrush, 760, 0, 100, 360)
$big = Resize-Icon 256
$sg.DrawImage($big, 34, 52, 256, 256)
$big.Dispose()
$x = 330
foreach ($s in @(64, 48, 32, 24, 16)) {
    $small = Resize-Icon $s
    $sg.DrawImage($small, $x, [int](180 - $s / 2), $s, $s)
    $sg.DrawImage($small, $x, [int](290 - $s / 2), $s, $s)
    $small.Dispose()
    $x += $s + 22
}
$sg.Dispose()
$sheet.Save($PreviewPath, [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()
$master.Dispose()

# --- Verify the ICO parses and report ---
$check = [System.Drawing.Icon]::new($IcoPath)
Write-Host ("Created {0} ({1} bytes); decoded icon {2}x{3}" -f $IcoPath, (Get-Item $IcoPath).Length, $check.Width, $check.Height)
$check.Dispose()
Write-Host ("Preview: {0}" -f $PreviewPath)
