$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot\..
$env:Path += ";C:\Program Files\GitHub CLI"

Write-Host "=== DimensionX Cloudflare API Token Verifier & Uploader ===" -ForegroundColor Cyan
Write-Host "Paste ONLY the raw token value (no 'Bearer ' prefix). Input is masked.`n" -ForegroundColor Yellow

$st = Read-Host "Paste Cloudflare API Token (Pages:Edit)" -AsSecureString
$bt = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($st)
$env:DX_TMP_CF_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bt)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bt)

try {
  node .\scripts\upload-cf-token.mjs
  if ($LASTEXITCODE -ne 0) {
    throw "upload-cf-token.mjs failed with exit code $LASTEXITCODE"
  }
} finally {
  Remove-Item Env:DX_TMP_CF_TOKEN -ErrorAction SilentlyContinue
}
