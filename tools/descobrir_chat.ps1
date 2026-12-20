# Descobre o chat id do grupo. O token e digitado AQUI (oculto), nao fica salvo em arquivo.
$s = Read-Host "Cole o token do bot (nao aparece na tela)" -AsSecureString
$t = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
$r = Invoke-RestMethod "https://api.telegram.org/bot$t/getUpdates"
$ids = $r.result | ForEach-Object { $_.message.chat } | Where-Object { $_ } | Select-Object id, title, type -Unique
if ($ids) { $ids | Format-Table -AutoSize; Write-Host "Use o id do GRUPO (numero negativo) como TELEGRAM_CHAT_ID." }
else { Write-Host "Nada encontrado: mande uma mensagem no grupo (ex.: /ajuda) e rode de novo." }
$t = $null
