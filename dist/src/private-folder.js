"use strict";
const { execFileSync } = require("node:child_process");
const path = require("node:path");
// Limit allow entries to the current identity, SYSTEM and local administrators.
// Pass the path as data so quoting and special characters cannot alter the script.
module.exports = function privateFolder(folder, prepare = false) {
  const system = process.env.SystemRoot || "C:\\Windows";
  const shell = path.join(
    system,
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  const script = [
    "$ErrorActionPreference='Stop'",
    "$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User",
    "$allowed=@($sid.Value,'S-1-5-18','S-1-5-32-544')",
    "$root=$env:VIC_CHECK_DIR",
    "$acl=Get-Acl -LiteralPath $root",
    prepare
      ? "$acl.SetAccessRuleProtection($true,$false); $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow')); Set-Acl -LiteralPath $root -AclObject $acl"
      : "",
    "$targets=@(Get-Item -LiteralPath $root -Force)+@(Get-ChildItem -LiteralPath $root -Force -File)",
    "foreach($item in $targets){",
    "if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Link'}",
    "$a=Get-Acl -LiteralPath $item.FullName",
    "if($allowed -notcontains $a.GetOwner([Security.Principal.SecurityIdentifier]).Value){throw 'Owner'}",
    "$rules=$a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])",
    "if(!$rules.Count){throw 'Empty ACL'}",
    "foreach($r in $rules){if($r.AccessControlType -eq 'Allow' -and $allowed -notcontains $r.IdentityReference.Value){throw 'Shared directory'}}",
    "}",
  ].join("\n");
  try {
    execFileSync(shell, ["-NoProfile", "-NonInteractive", "-Command", script], {
      windowsHide: true,
      timeout: 20000,
      stdio: "pipe",
      env: {
        SystemRoot: system,
        windir: system,
        VIC_CHECK_DIR: folder,
        TEMP: process.env.TEMP || folder,
        TMP: process.env.TMP || folder,
      },
    });
    return true;
  } catch {
    return false;
  }
};
