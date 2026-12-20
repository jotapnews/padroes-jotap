# Le o token do arquivo COLE_O_TOKEN_AQUI.txt (fora do repositorio), mostra o chat id e APAGA o token do arquivo.
$f = "J:\CONSPIRACIONAL JP\COLE_O_TOKEN_AQUI.txt"
$t = (Get-Content $f -Raw -ErrorAction SilentlyContinue)
if (-not $t -or -not $t.Trim()) { Write-Host "Arquivo vazio: cole o token no bloco de notas, salve (Ctrl+S) e rode de novo."; return }
$t = $t.Trim()
try { $r = Invoke-RestMethod "https://api.telegram.org/bot$t/getUpdates" } catch { Write-Host "Token recusado ou sem internet."; return }
$ids = $r.result | ForEach-Object { $_.message.chat } | Where-Object { $_ } | Select-Object id, title, type -Unique
if ($ids) { $ids | Format-Table -AutoSize; Write-Host "Use o numero NEGATIVO do grupo como TELEGRAM_CHAT_ID." }
else { Write-Host "Nada encontrado: mande uma mensagem no grupo (ex.: /ajuda) e rode de novo." }
Set-Content $f "" ; $t = $null
