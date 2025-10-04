Set WshShell = CreateObject("WScript.Shell") 
WshShell.Run chr(34) & "C:\Projects\repair-shop-app\backend\start_fastapi.bat" & Chr(34), 0
Set WshShell = Nothing