$ErrorActionPreference = 'Stop'

$backupRoot = 'D:\Medical Backup'
$backupScript = 'D:\Medical_Software\backup-project.ps1'
$taskName = 'Medical Software Daily Backup'

New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null

$action = New-ScheduledTaskAction `
    -Execute 'PowerShell.exe' `
    -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$backupScript`""
$trigger = New-ScheduledTaskTrigger -Daily -At '5:45 PM'
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable

Register-ScheduledTask `
    -TaskName $taskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Description 'Creates a daily Medical Software project backup after 6:00 PM.' `
    -Force | Out-Null

Write-Output "Scheduled task '$taskName' created. It will run daily at 6:05 PM."
Write-Output "Backups will be saved in $backupRoot"