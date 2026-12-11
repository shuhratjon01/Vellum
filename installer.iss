#define MyAppName "Vellum"
#define MyAppVersion "0.1.0"
#define MyAppPublisher "null_user010"
#define MyAppExeName "vellum.exe"
#define SourceDir "C:\Users\shuhratjon\Desktop\Vellum\src-tauri\target\release"
#define IconFile "C:\Users\shuhratjon\Desktop\Vellum\src-tauri\icons\icon.ico"
#define ProjectDir "C:\Users\shuhratjon\Desktop\Vellum"

[Setup]
; Новый GUID, не совпадающий с DarkWord: Tools → Generate GUID
AppId={{6F3B2D1E-8A4C-4E7B-9D2F-1C5A8B7E3D40}}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir={#ProjectDir}\installer
OutputBaseFilename=Vellum-Setup-{#MyAppVersion}
SetupIconFile={#IconFile}
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Создать значок на рабочем столе"; GroupDescription: "Дополнительно:"; Flags: unchecked

[Files]
Source: "{#SourceDir}\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\Удалить {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "Запустить {#MyAppName}"; Flags: nowait postinstall skipifsilent