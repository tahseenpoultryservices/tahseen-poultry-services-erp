$ErrorActionPreference = "Stop"
$failed = $false

Write-Host "`n=== BILLING FINAL LOCK CHECK ===" -ForegroundColor Cyan

if (!(Test-Path '.\src\routes\_authenticated\billing.tsx')) {
    Write-Host 'FAIL: Missing .\src\routes\_authenticated\billing.tsx' -ForegroundColor Red
    $failed = $true
} else {
    $actual = (Get-FileHash '.\src\routes\_authenticated\billing.tsx' -Algorithm SHA256).Hash
    if ($actual -eq 'C03A6FCEFB6A97E8C369438979B1856D577E44F4564B27D0D222928CE81C0EA1') {
        Write-Host 'PASS: .\src\routes\_authenticated\billing.tsx' -ForegroundColor Green
    } else {
        Write-Host 'WARNING: LOCKED FILE CHANGED -> .\src\routes\_authenticated\billing.tsx' -ForegroundColor Red
        $failed = $true
    }
}

if (!(Test-Path '.\src\lib\billing.ts')) {
    Write-Host 'FAIL: Missing .\src\lib\billing.ts' -ForegroundColor Red
    $failed = $true
} else {
    $actual = (Get-FileHash '.\src\lib\billing.ts' -Algorithm SHA256).Hash
    if ($actual -eq '05372A74CE3EC95383723F903A257ECD1E9614DE66AF199E13B0DE3BFDA43360') {
        Write-Host 'PASS: .\src\lib\billing.ts' -ForegroundColor Green
    } else {
        Write-Host 'WARNING: LOCKED FILE CHANGED -> .\src\lib\billing.ts' -ForegroundColor Red
        $failed = $true
    }
}

if (!(Test-Path '.\src\components\DesktopToolbar.tsx')) {
    Write-Host 'FAIL: Missing .\src\components\DesktopToolbar.tsx' -ForegroundColor Red
    $failed = $true
} else {
    $actual = (Get-FileHash '.\src\components\DesktopToolbar.tsx' -Algorithm SHA256).Hash
    if ($actual -eq '9363578AF00ED7BF2D88E96871F13211F176D116FEC879CFCA47FAD5D65461FB') {
        Write-Host 'PASS: .\src\components\DesktopToolbar.tsx' -ForegroundColor Green
    } else {
        Write-Host 'WARNING: LOCKED FILE CHANGED -> .\src\components\DesktopToolbar.tsx' -ForegroundColor Red
        $failed = $true
    }
}

if (!(Test-Path '.\src\components\ToolbarLogPanel.tsx')) {
    Write-Host 'FAIL: Missing .\src\components\ToolbarLogPanel.tsx' -ForegroundColor Red
    $failed = $true
} else {
    $actual = (Get-FileHash '.\src\components\ToolbarLogPanel.tsx' -Algorithm SHA256).Hash
    if ($actual -eq '32F36A0C2DA362D37466FE486BC04B83A736078851DE16800DEC4F1615AC63EC') {
        Write-Host 'PASS: .\src\components\ToolbarLogPanel.tsx' -ForegroundColor Green
    } else {
        Write-Host 'WARNING: LOCKED FILE CHANGED -> .\src\components\ToolbarLogPanel.tsx' -ForegroundColor Red
        $failed = $true
    }
}

if (!(Test-Path '.\src\components\tps-ai\GlobalTPSAIMic.tsx')) {
    Write-Host 'FAIL: Missing .\src\components\tps-ai\GlobalTPSAIMic.tsx' -ForegroundColor Red
    $failed = $true
} else {
    $actual = (Get-FileHash '.\src\components\tps-ai\GlobalTPSAIMic.tsx' -Algorithm SHA256).Hash
    if ($actual -eq 'AA5C35323B248FC90324C37DF99C6D3484C562BBA781C962F8C99F621ECCD9F2') {
        Write-Host 'PASS: .\src\components\tps-ai\GlobalTPSAIMic.tsx' -ForegroundColor Green
    } else {
        Write-Host 'WARNING: LOCKED FILE CHANGED -> .\src\components\tps-ai\GlobalTPSAIMic.tsx' -ForegroundColor Red
        $failed = $true
    }
}

if ($failed) {
    Write-Host "`nBILLING LOCK: FAIL" -ForegroundColor Red
    exit 1
}

Write-Host "`nBILLING LOCK: PASS" -ForegroundColor Green
exit 0
