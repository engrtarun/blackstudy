' Hidden Windows Task Scheduler launcher for scripts/daily-article.mjs.
'
' Usage: wscript.exe //B //Nologo scripts\daily-task.vbs <author> [dry-brief] [force]
' WScript is a GUI-subsystem process, so Task Scheduler never opens (or closes)
' a console window for the long-running Bun pipeline. Exit code is written to
' .cache\daily\logs\task-runner.log for diagnostics.
Option Explicit

Dim shell, fso, root, author, extra, bun, cmd, code, i
Dim args, logFile, logStream

Set args = WScript.Arguments
If args.Count < 1 Then WScript.Quit 2
author = args(0)
extra = ""
For i = 1 To args.Count - 1
  extra = extra & " --" & args(i)
Next

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
shell.CurrentDirectory = root

bun = shell.ExpandEnvironmentStrings("%APPDATA%") & "\npm\node_modules\bun\bin\bun.exe"
If Not fso.FileExists(bun) Then bun = "bun.exe"

cmd = """" & bun & """ """ & root & "\scripts\daily-article.mjs"" --author " & author & extra
code = shell.Run(cmd, 0, True)

On Error Resume Next
logFile = root & "\.cache\daily\logs\task-runner.log"
Set logStream = fso.OpenTextFile(logFile, 8, True)
logStream.WriteLine Now() & " author=" & author & " args=" & Trim(extra) & " exit=" & code
logStream.Close
WScript.Quit code
