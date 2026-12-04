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

Write-Host "--- Authentification ---"
$tAdmin  = Login "dev-admin@taskly.local"
$tChef   = Login "dev-chef@taskly.local"
$tMembre = Login "dev-membre@taskly.local"
Check "Login admin, chef et membre renvoient un token" $true ([bool]($tAdmin -and $tChef -and $tMembre))
Check "Sans token : dashboard" 401 (Api "GET" "/dashboard" $null $null).Status
Check "Faux token : dashboard" 401 (Api "GET" "/dashboard" "999|invalide" $null).Status
Check "Mauvais mot de passe" 401 (Api "POST" "/login" $null @{ email = "dev-membre@taskly.local"; password = "mauvais" }).Status

$suffix = Get-Random -Maximum 99999
$reg = Api "POST" "/register" $null @{ name = "Test $suffix"; email = "test$suffix@taskly.local"; password = "password123"; password_confirmation = "password123"; role_id = 1 }
Check "Inscription" 201 $reg.Status
Check "Role force a membre malgre role_id=1" "membre" $reg.Json.user.role.name
$regId = $reg.Json.user.id

$prof = Api "PUT" "/profile" $tMembre @{ phone = "0600000000" }
Check "Modification du profil" 200 $prof.Status
Check "Profil : telephone enregistre" "0600000000" $prof.Json.phone

Write-Host "--- Administration ---"
$adminId  = (Api "GET" "/profile" $tAdmin $null).Json.id
$chefId   = (Api "GET" "/profile" $tChef $null).Json.id
$membreId = (Api "GET" "/profile" $tMembre $null).Json.id
Check "Admin : liste des utilisateurs" 200 (Api "GET" "/users" $tAdmin $null).Status
Check "Membre : liste des utilisateurs interdite" 403 (Api "GET" "/users" $tMembre $null).Status
$role = Api "PUT" "/users/$regId/role" $tAdmin @{ role_id = 2 }
Check "Admin change un role" 200 $role.Status
Check "Role devenu chef" "chef" $role.Json.role.name
Check "Role inexistant" 422 (Api "PUT" "/users/$regId/role" $tAdmin @{ role_id = 99 }).Status
Check "Admin ne change pas son propre role" 403 (Api "PUT" "/users/$adminId/role" $tAdmin @{ role_id = 3 }).Status
Check "Admin ne supprime pas son propre compte" 403 (Api "DELETE" "/users/$adminId" $tAdmin $null).Status
Check "Admin supprime l'utilisateur de test" 200 (Api "DELETE" "/users/$regId" $tAdmin $null).Status
Check "Utilisateur inexistant" 404 (Api "DELETE" "/users/999999" $tAdmin $null).Status

Write-Host "--- Projets, taches et notifications ---"
Check "Membre : creation de projet interdite" 403 (Api "POST" "/projects" $tMembre @{ name = "Interdit" }).Status
$proj = Api "POST" "/projects" $tChef @{ name = "Projet test $suffix"; description = "Test MySQL" }
Check "Chef : creation de projet" 201 $proj.Status
$projId = $proj.Json.id
$nbCols = @($proj.Json.columns).Count
Check "Le projet a 3 colonnes" 3 $nbCols
$col1 = $proj.Json.columns[0].id
$col2 = $proj.Json.columns[1].id
Check "Chef ajoute le membre au projet" 201 (Api "POST" "/projects/$projId/members" $tChef @{ email = "dev-membre@taskly.local" }).Status
$task = Api "POST" "/columns/$col1/tasks" $tChef @{ title = "Ma tache"; assigned_to = $membreId }
Check "Chef cree une tache assignee" 201 $task.Status
$taskId = $task.Json.id

$count = (Api "GET" "/notifications/unread-count" $tMembre $null).Json.count
Check "Membre : au moins 2 notifications non lues" $true ($count -ge 2)
$notifs = (Api "GET" "/notifications" $tMembre $null).Json.data
Check "Notification project_added" $true (@($notifs | Where-Object { $_.type -eq "project_added" }).Count -ge 1)
Check "Notification task_assigned" $true (@($notifs | Where-Object { $_.type -eq "task_assigned" }).Count -ge 1)

$dm = (Api "GET" "/dashboard" $tMembre $null).Json
Check "Dashboard membre : my_projects >= 1" $true ($dm.my_projects -ge 1)
Check "Dashboard membre : my_tasks >= 1" $true ($dm.my_tasks -ge 1)
Check "Dashboard membre : pas de statistiques globales" $true ($null -eq $dm.users_total)
$da = (Api "GET" "/dashboard" $tAdmin $null).Json
Check "Dashboard admin : statistiques globales" $true (($null -ne $da.users_total) -and ($da.projects_total -ge 1) -and ($da.tasks_total -ge 1))

Check "Membre deplace sa tache" 200 (Api "PATCH" "/tasks/$taskId/move" $tMembre @{ column_id = $col2 }).Status
Check "Membre ne supprime pas la tache" 403 (Api "DELETE" "/tasks/$taskId" $tMembre $null).Status
Check "Chef commente la tache" 201 (Api "POST" "/tasks/$taskId/comments" $tChef @{ content = "Priorite a finir avant jeudi." }).Status
$notifs = (Api "GET" "/notifications" $tMembre $null).Json.data
Check "Notification comment_added" $true (@($notifs | Where-Object { $_.type -eq "comment_added" }).Count -ge 1)
Check "Membre lit les commentaires" 200 (Api "GET" "/tasks/$taskId/comments" $tMembre $null).Status
Check "Membre liste ses taches" 200 (Api "GET" "/my-tasks" $tMembre $null).Status

$firstId = @($notifs)[0].id
Check "Marquer une notification comme lue" 200 (Api "PATCH" "/notifications/$firstId/read" $tMembre $null).Status
Check "Notification inexistante" 404 (Api "PATCH" "/notifications/999999/read" $tMembre $null).Status
Check "Tout marquer comme lu" 200 (Api "PATCH" "/notifications/read-all" $tMembre $null).Status
Check "Compteur a zero" 0 (Api "GET" "/notifications/unread-count" $tMembre $null).Json.count

Check "Colonne non vide : suppression refusee" 422 (Api "DELETE" "/columns/$col2" $tChef $null).Status
Check "Createur du projet : retrait refuse" 422 (Api "DELETE" "/projects/$projId/members/$chefId" $tChef $null).Status
Check "Assignation a un non-membre refusee" 422 (Api "PATCH" "/tasks/$taskId/assign" $tChef @{ assigned_to = $adminId }).Status
$other = Api "POST" "/projects" $tChef @{ name = "Autre projet $suffix" }
$otherId = $other.Json.id
Check "Membre : projet d'un autre refuse" 403 (Api "GET" "/projects/$otherId" $tMembre $null).Status

Write-Host "--- Nettoyage et deconnexion ---"
Check "Chef supprime la tache" 200 (Api "DELETE" "/tasks/$taskId" $tChef $null).Status
Api "DELETE" "/projects/$projId" $tChef $null | Out-Null
Api "DELETE" "/projects/$otherId" $tChef $null | Out-Null
Check "Deconnexion" 200 (Api "POST" "/logout" $tMembre $null).Status
Check "Token supprime apres deconnexion" 401 (Api "GET" "/profile" $tMembre $null).Status

Write-Host ""
Write-Host "Resultat : $script:ok reussis, $script:fail echecs"