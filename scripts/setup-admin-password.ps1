$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot\..

Write-Host "=== DimensionX Administrator Password Setup ===" -ForegroundColor Cyan
Write-Host "Your password input is masked and never printed, logged, or committed.`n" -ForegroundColor Yellow

while ($true) {
  $s1 = Read-Host "Enter Administrator Password (min 12 chars)" -AsSecureString
  $s2 = Read-Host "Confirm Administrator Password" -AsSecureString
  $b1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s1)
  $b2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s2)
  $p1 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b1)
  $p2 = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b2)
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b1)
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b2)

  if ($p1.Length -lt 12) {
    Write-Host "Password must be at least 12 characters. Please try again.`n" -ForegroundColor Red
    continue
  }
  if ($p1 -cne $p2) {
    Write-Host "Passwords did not match. Please try again.`n" -ForegroundColor Red
    continue
  }
  $env:DX_TMP_PW = $p1
  $p1 = $null
  $p2 = $null
  break
}

try {
  node .\scripts\upload-admin-hash.mjs
  if ($LASTEXITCODE -ne 0) {
    throw "upload-admin-hash.mjs failed with exit code $LASTEXITCODE"
  }
  Write-Host "`nCloudflare Pages production secrets:" -ForegroundColor Green
  npx wrangler pages secret list --project-name=dimensionx
} finally {
  Remove-Item Env:DX_TMP_PW -ErrorAction SilentlyContinue
}
