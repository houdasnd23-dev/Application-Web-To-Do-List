$base = "http://127.0.0.1:8000/api"
$script:ok = 0
$script:fail = 0

function Api($method, $path, $token, $body) {
    $headers = @{ Accept = "application/json" }
    if ($token) { $headers["Authorization"] = "Bearer $token" }
    $params = @{ Method = $method; Uri = "$base$path"; Headers = $headers; UseBasicParsing = $true }
    if ($body) {
        $params["ContentType"] = "application/json"
        $params["Body"] = ($body | ConvertTo-Json)
    }
    try {
        $r = Invoke-WebRequest @params
        $json = $null
        if ($r.Content) { $json = $r.Content | ConvertFrom-Json }
        return @{ Status = [int]$r.StatusCode; Json = $json }
    } catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        return @{ Status = $status; Json = $null }
    }
}

function Check($name, $expected, $actual) {
    if ("$expected" -eq "$actual") {
        Write-Host "OK     $name ($actual)" -ForegroundColor Green
        $script:ok++
    } else {
        Write-Host "ECHEC  $name : attendu $expected, obtenu $actual" -ForegroundColor Red
        $script:fail++
    }
}

function Login($email) {
    $r = Api "POST" "/login" $null @{ email = $email; password = "password" }
    return $r.Json.token
}

$suffix = Get-Random -Maximum 99999
$toDelete = @()
$tChef = Login "dev-chef@taskly.local"
$tMembre = Login "dev-membre@taskly.local"
$membreId = (Api "GET" "/profile" $tMembre $null).Json.id

Write-Host "--- 1. Dates du projet ---"
$pd = Api "POST" "/projects" $tChef @{ name = "Dates $suffix"; start_date = "2026-12-01"; end_date = "2026-12-31" }
Check "Projet avec dates cree" 201 $pd.Status
if ($pd.Json.id) { $toDelete += $pd.Json.id }
Check "start_date renvoye" $true ("$($pd.Json.start_date)" -like "2026-12-01*")
Check "end_date renvoye" $true ("$($pd.Json.end_date)" -like "2026-12-31*")
$pk = Api "POST" "/projects" $tChef @{ name = "Dates KO $suffix"; start_date = "2026-12-31"; end_date = "2026-12-01" }
if ($pk.Json.id) { $toDelete += $pk.Json.id }
Check "Date de fin avant le debut refusee" 422 $pk.Status

Write-Host "--- Preparation : deux projets ---"
$p1 = Api "POST" "/projects" $tChef @{ name = "P1 $suffix" }
$p2 = Api "POST" "/projects" $tChef @{ name = "P2 $suffix" }
$toDelete += $p1.Json.id
$toDelete += $p2.Json.id
$col1 = $p1.Json.columns[0].id
$col2 = $p1.Json.columns[1].id
$otherCol = $p2.Json.columns[0].id
Check "Chef ajoute le membre au projet P1" 201 (Api "POST" "/projects/$($p1.Json.id)/members" $tChef @{ email = "dev-membre@taskly.local" }).Status

Write-Host "--- 2. Validation de la priorite ---"
Check "Priorite invalide refusee" 422 (Api "POST" "/columns/$col1/tasks" $tChef @{ title = "Prio KO"; priority = "nimporte" }).Status

Write-Host "--- 3. Notification de nouvelle tache ---"
$before = (Api "GET" "/notifications/unread-count" $tMembre $null).Json.count
$task = Api "POST" "/columns/$col1/tasks" $tChef @{ title = "Tache $suffix"; priority = "moyenne" }
Check "Priorite valide acceptee" 201 $task.Status
$taskId = $task.Json.id
$after = (Api "GET" "/notifications/unread-count" $tMembre $null).Json.count
Check "Nouvelle tache : un membre du projet est notifie" $true ($after -gt $before)

Write-Host "--- 4. Notification de changement de statut ---"
Api "PATCH" "/tasks/$taskId/assign" $tChef @{ assigned_to = $membreId } | Out-Null
$beforeChef = (Api "GET" "/notifications/unread-count" $tChef $null).Json.count
Check "Le membre assigne deplace la tache" 200 (Api "PATCH" "/tasks/$taskId/move" $tMembre @{ column_id = $col2 }).Status
$afterChef = (Api "GET" "/notifications/unread-count" $tChef $null).Json.count
Check "Changement de statut : le chef est notifie" $true ($afterChef -gt $beforeChef)
$types = @((Api "GET" "/notifications" $tMembre $null).Json.data | ForEach-Object { $_.type } | Select-Object -Unique)
Write-Host "Types de notifications recus par le membre : $($types -join ', ')"

Write-Host "--- 5. Coherence tache, colonne et projet ---"
Check "Deplacement vers la colonne d'un autre projet refuse" 422 (Api "PATCH" "/tasks/$taskId/move" $tChef @{ column_id = $otherCol }).Status

Write-Host "--- Nettoyage ---"
foreach ($id in $toDelete) { if ($id) { Api "DELETE" "/projects/$id" $tChef $null | Out-Null } }

Write-Host ""
Write-Host "Resultat : $script:ok reussis, $script:fail echecs"