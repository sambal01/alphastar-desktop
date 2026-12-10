; Compile with /DAppVersion, /DBundlePath, and /DOutputPath.
#define AppName "Alpha Star"
#define Executable "Alpha Star.exe"

[Setup]
AppId=AlphaStarClinicDesktop
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=AlphaStar Laboratory
DefaultDirName={localappdata}\Programs\Alpha Star Clinic
DefaultGroupName=Alpha Star
DisableProgramGroupPage=yes
AllowNoIcons=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=..\src\assets\alphastar-windows.ico
WizardSmallImageFile=..\src\assets\alphastarlogo.png
WizardSmallImageBackColor=clWhite
WizardStyle=modern
Compression=zip
SolidCompression=no
OutputDir={#OutputPath}
OutputBaseFilename=Alpha-Star-{#AppVersion}-Setup-x64
UninstallDisplayIcon={app}\{#Executable}

[Files]
Source: "..\src\assets\alphastar picture.png"; DestName: "alphastar-install-logo.png"; Flags: dontcopy
Source: "{#BundlePath}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\sambal01\Alpha Star"; Filename: "{app}\{#Executable}"; WorkingDir: "{app}"; Comment: "Alpha Star"; AppUserModelID: "com.squirrel.alphastar_clinic.AlphaStarClinic"
Name: "{userdesktop}\Alpha Star"; Filename: "{app}\{#Executable}"; WorkingDir: "{app}"; Comment: "Alpha Star"; AppUserModelID: "com.squirrel.alphastar_clinic.AlphaStarClinic"

[InstallDelete]
Type: files; Name: "{userdesktop}\Alpha Star Clinic.lnk"; Check: IsLegacyAlphaStarShortcut(ExpandConstant('{userdesktop}\Alpha Star Clinic.lnk'))
Type: files; Name: "{userprograms}\sambal01\Alpha Star Clinic.lnk"; Check: IsLegacyAlphaStarShortcut(ExpandConstant('{userprograms}\sambal01\Alpha Star Clinic.lnk'))

[Run]
Filename: "{app}\{#Executable}"; Description: "Open Alpha Star"; Flags: postinstall nowait skipifsilent

[Code]
var
  PercentLabel: TNewStaticText;

function IsLegacyAlphaStarShortcut(FileName: String): Boolean;
var
  Shortcut, Shell: Variant;
  Target, LegacyFolder: String;
begin
  Result := False;
  if not FileExists(FileName) then Exit;
  try
    Shell := CreateOleObject('WScript.Shell');
    Shortcut := Shell.CreateShortcut(FileName);
    Target := Shortcut.TargetPath;
    Target := LowerCase(Target);
    LegacyFolder := LowerCase(ExpandConstant('{localappdata}\alphastar_clinic\'));
    Result := (Target = LowerCase(ExpandConstant('{app}\Alpha Star Clinic.exe'))) or
      (Pos(LegacyFolder, Target) = 1);
  except
    Result := False;
  end;
end;

procedure InitializeWizard;
var
  Heading: TNewStaticText;
  Logo: TBitmapImage;
  PageWidth, ContentTop, LogoWidth, LogoHeight, LogoAreaHeight, ProgressLeft, ProgressWidth: Integer;
begin
  WizardForm.StatusLabel.Visible := False;
  WizardForm.FilenameLabel.Visible := False;
  PageWidth := WizardForm.InstallingPage.ClientWidth;
  ContentTop := (WizardForm.InstallingPage.ClientHeight - ScaleY(176)) div 2;
  if ContentTop < 0 then ContentTop := 0;
  ProgressLeft := ScaleX(34);
  ProgressWidth := PageWidth - 2 * ProgressLeft;

  ExtractTemporaryFile('alphastar-install-logo.png');
  Logo := TBitmapImage.Create(WizardForm);
  Logo.Parent := WizardForm.InstallingPage;
  Logo.PngImage.LoadFromFile(ExpandConstant('{tmp}\alphastar-install-logo.png'));
  LogoAreaHeight := ScaleY(62);
  LogoHeight := LogoAreaHeight;
  LogoWidth := Round(Logo.PngImage.Width * LogoHeight / Logo.PngImage.Height);
  if LogoWidth > ProgressWidth then
  begin
    LogoWidth := ProgressWidth;
    LogoHeight := Round(Logo.PngImage.Height * LogoWidth / Logo.PngImage.Width);
  end;
  Logo.SetBounds((PageWidth - LogoWidth) div 2,
    ContentTop + ScaleY(13) + (LogoAreaHeight - LogoHeight) div 2, LogoWidth, LogoHeight);
  Logo.Stretch := True;

  Heading := TNewStaticText.Create(WizardForm);
  Heading.Parent := WizardForm.InstallingPage;
  Heading.AutoSize := False;
  Heading.Alignment := taCenter;
  Heading.SetBounds(0, ContentTop + ScaleY(83), PageWidth, ScaleY(26));
  Heading.Caption := 'Installing Alpha Star';
  Heading.Font.Size := 13;
  Heading.Font.Style := [fsBold];
  Heading.Font.Color := $003A4717;

  WizardForm.ProgressGauge.Parent := WizardForm.InstallingPage;
  WizardForm.ProgressGauge.SetBounds(ProgressLeft, ContentTop + ScaleY(116), ProgressWidth, ScaleY(16));

  PercentLabel := TNewStaticText.Create(WizardForm);
  PercentLabel.Parent := WizardForm.InstallingPage;
  PercentLabel.AutoSize := False;
  PercentLabel.Alignment := taCenter;
  PercentLabel.SetBounds(0, ContentTop + ScaleY(140), PageWidth, ScaleY(24));
  PercentLabel.Caption := '0%';
  PercentLabel.Font.Size := 11;
  PercentLabel.Font.Style := [fsBold];
  PercentLabel.Font.Color := $005B5910;
end;

procedure CurInstallProgressChanged(CurProgress, MaxProgress: Integer);
begin
  if MaxProgress > 0 then
    PercentLabel.Caption := IntToStr(Round(CurProgress * 100.0 / MaxProgress)) + '%';
end;
