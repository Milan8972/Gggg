// SurveyPro CAD 2025 — Standalone Windows Setup Executable Source
// Compatible with built-in Windows .NET Framework 4.x csc.exe (C# 5.0 syntax)
// Zero external NuGet dependencies required.
// Build: installer\Build_SurveyPro_EXE.bat

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

[assembly: AssemblyTitle("SurveyPro CAD 2025 Setup")]
[assembly: AssemblyDescription("Standalone installer for SurveyPro CAD 2025 AutoCAD CUIX workspace and AutoLISP suite")]
[assembly: AssemblyProduct("SurveyPro CAD 2025")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace SurveyProSetup
{
    public static class InstallerCore
    {
        public const string EmbeddedResourceName = "SurveyPro_CAD_2025.zip";
        public const string DefaultInstallDir = @"C:\SurveyPro_CAD_2025";

        public static int ExtractEmbeddedPackage(string targetDir, bool registerAcadDoc, Action<string> log, Action<int> progress)
        {
            if (string.IsNullOrWhiteSpace(targetDir))
            {
                throw new ArgumentException("Install directory cannot be empty.");
            }

            string fullTargetRoot = Path.GetFullPath(targetDir).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            Directory.CreateDirectory(fullTargetRoot);
            string targetPrefix = fullTargetRoot + Path.DirectorySeparatorChar;

            Assembly asm = Assembly.GetExecutingAssembly();
            Stream resStream = asm.GetManifestResourceStream(EmbeddedResourceName);
            if (resStream == null)
            {
                throw new InvalidOperationException("Embedded package resource '" + EmbeddedResourceName + "' not found. Rebuild using Build_SurveyPro_EXE.bat.");
            }

            int extractedCount = 0;
            using (resStream)
            using (ZipArchive archive = new ZipArchive(resStream, ZipArchiveMode.Read))
            {
                int total = archive.Entries.Count;
                int index = 0;
                foreach (ZipArchiveEntry entry in archive.Entries)
                {
                    index++;
                    // Strip leading "SurveyPro_CAD_2025/" folder if present inside zip
                    string relName = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                    string topPrefix = "SurveyPro_CAD_2025" + Path.DirectorySeparatorChar;
                    if (relName.StartsWith(topPrefix, StringComparison.OrdinalIgnoreCase))
                    {
                        relName = relName.Substring(topPrefix.Length);
                    }

                    if (string.IsNullOrEmpty(relName))
                    {
                        continue;
                    }

                    string destinationPath = Path.GetFullPath(Path.Combine(fullTargetRoot, relName));
                    // Guard against zip-slip path traversal
                    if (!destinationPath.StartsWith(targetPrefix, StringComparison.OrdinalIgnoreCase))
                    {
                        throw new InvalidOperationException("Blocked unsafe archive entry: " + entry.FullName);
                    }

                    if (entry.Name.Length == 0)
                    {
                        Directory.CreateDirectory(destinationPath);
                    }
                    else
                    {
                        string parent = Path.GetDirectoryName(destinationPath);
                        if (!string.IsNullOrEmpty(parent))
                        {
                            Directory.CreateDirectory(parent);
                        }
                        using (Stream inStream = entry.Open())
                        using (FileStream outStream = new FileStream(destinationPath, FileMode.Create, FileAccess.Write, FileShare.None))
                        {
                            inStream.CopyTo(outStream);
                        }
                        extractedCount++;
                    }

                    if (progress != null && total > 0)
                    {
                        progress((int)((index * 100L) / total));
                    }
                }
            }

            log("Extracted " + extractedCount + " files to " + fullTargetRoot);

            if (registerAcadDoc)
            {
                int registered = RegisterAcadDocLoader(fullTargetRoot, log);
                if (registered == 0)
                {
                    log("AutoCAD 2025 AppData Support folder not found yet.");
                    log("Run Menus\\Install_SurveyPro.ps1 after installing AutoCAD, or load SurveyPro_Startup.lsp via APPLOAD.");
                }
            }

            return extractedCount;
        }

        private static int RegisterAcadDocLoader(string installDir, Action<string> log)
        {
            string appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            string acadRoot = Path.Combine(appData, "Autodesk", "AutoCAD 2025");
            if (!Directory.Exists(acadRoot))
            {
                return 0;
            }

            string normalized = installDir.Replace('\\', '/');
            string loaderLine = "(if (findfile \"" + normalized + "/SurveyPro_Startup.lsp\") (load \"" + normalized + "/SurveyPro_Startup.lsp\"))";
            int count = 0;

            string[] supportDirs;
            try
            {
                supportDirs = Directory.GetDirectories(acadRoot, "Support", SearchOption.AllDirectories);
            }
            catch (Exception ex)
            {
                log("Warning scanning AutoCAD Support folders: " + ex.Message);
                return 0;
            }

            foreach (string dir in supportDirs)
            {
                string acaddoc = Path.Combine(dir, "acaddoc.lsp");
                string existing = File.Exists(acaddoc) ? File.ReadAllText(acaddoc, Encoding.UTF8) : "";
                if (existing.IndexOf("SurveyPro_Startup.lsp", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    StringBuilder sb = new StringBuilder();
                    sb.AppendLine();
                    sb.AppendLine(";; SurveyPro CAD 2025 Auto-Loader");
                    sb.AppendLine(loaderLine);
                    File.AppendAllText(acaddoc, sb.ToString(), Encoding.UTF8);
                    log("Registered auto-loader in " + acaddoc);
                }
                else
                {
                    log("Auto-loader already present in " + acaddoc);
                }
                count++;
            }

            return count;
        }
    }

    public class SetupForm : Form
    {
        private TextBox pathBox;
        private CheckBox chkAcadDoc;
        private CheckBox chkOpenFolder;
        private ProgressBar progressBar;
        private TextBox logBox;
        private Button btnInstall;
        private Button btnBrowse;
        private Button btnExtractOnly;

        public SetupForm()
        {
            this.Text = "SurveyPro CAD 2025 — Setup";
            this.Size = new Size(580, 440);
            this.MinimumSize = new Size(540, 400);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;
            this.BackColor = Color.FromArgb(24, 27, 32);
            this.ForeColor = Color.FromArgb(230, 233, 238);
            this.Font = new Font("Segoe UI", 9f, FontStyle.Regular);

            Panel header = new Panel();
            header.Dock = DockStyle.Top;
            header.Height = 68;
            header.BackColor = Color.FromArgb(18, 21, 25);

            Label title = new Label();
            title.Text = "SurveyPro CAD 2025 Setup";
            title.Font = new Font("Segoe UI", 14f, FontStyle.Bold);
            title.ForeColor = Color.White;
            title.Location = new Point(20, 12);
            title.AutoSize = true;

            Label subtitle = new Label();
            subtitle.Text = "AutoCAD 2025 CUIX Workspace, AutoLISP Suite (60 Commands), Icons & PDF Manuals";
            subtitle.ForeColor = Color.FromArgb(154, 165, 180);
            subtitle.Location = new Point(21, 41);
            subtitle.AutoSize = true;

            Panel accent = new Panel();
            accent.Dock = DockStyle.Bottom;
            accent.Height = 2;
            accent.BackColor = Color.FromArgb(47, 124, 246);

            header.Controls.Add(title);
            header.Controls.Add(subtitle);
            header.Controls.Add(accent);
            this.Controls.Add(header);

            Label lblDir = new Label();
            lblDir.Text = "Install Directory:";
            lblDir.Location = new Point(20, 86);
            lblDir.AutoSize = true;
            this.Controls.Add(lblDir);

            pathBox = new TextBox();
            pathBox.Text = InstallerCore.DefaultInstallDir;
            pathBox.Location = new Point(20, 108);
            pathBox.Width = 438;
            pathBox.BackColor = Color.FromArgb(31, 36, 43);
            pathBox.ForeColor = Color.White;
            pathBox.BorderStyle = BorderStyle.FixedSingle;
            this.Controls.Add(pathBox);

            btnBrowse = new Button();
            btnBrowse.Text = "Browse...";
            btnBrowse.Location = new Point(468, 106);
            btnBrowse.Size = new Size(80, 26);
            btnBrowse.FlatStyle = FlatStyle.Flat;
            btnBrowse.FlatAppearance.BorderColor = Color.FromArgb(58, 68, 84);
            btnBrowse.BackColor = Color.FromArgb(38, 44, 53);
            btnBrowse.ForeColor = Color.White;
            btnBrowse.Click += new EventHandler(OnBrowse);
            this.Controls.Add(btnBrowse);

            chkAcadDoc = new CheckBox();
            chkAcadDoc.Text = "Register AutoCAD 2025 acaddoc.lsp auto-loader automatically";
            chkAcadDoc.Checked = true;
            chkAcadDoc.Location = new Point(20, 144);
            chkAcadDoc.AutoSize = true;
            this.Controls.Add(chkAcadDoc);

            chkOpenFolder = new CheckBox();
            chkOpenFolder.Text = "Open installation folder after setup completes";
            chkOpenFolder.Checked = true;
            chkOpenFolder.Location = new Point(20, 168);
            chkOpenFolder.AutoSize = true;
            this.Controls.Add(chkOpenFolder);

            progressBar = new ProgressBar();
            progressBar.Location = new Point(20, 200);
            progressBar.Size = new Size(528, 16);
            progressBar.Minimum = 0;
            progressBar.Maximum = 100;
            this.Controls.Add(progressBar);

            logBox = new TextBox();
            logBox.Multiline = true;
            logBox.ReadOnly = true;
            logBox.ScrollBars = ScrollBars.Vertical;
            logBox.Location = new Point(20, 226);
            logBox.Size = new Size(528, 118);
            logBox.Font = new Font("Consolas", 8.5f);
            logBox.BackColor = Color.FromArgb(14, 17, 21);
            logBox.ForeColor = Color.FromArgb(198, 208, 222);
            logBox.BorderStyle = BorderStyle.FixedSingle;
            logBox.Text = "Ready to install SurveyPro CAD 2025.\r\nClick Install to extract SurveyPro.cuix, AutoLISP tools, icons, menus, and PDF manuals.";
            this.Controls.Add(logBox);

            btnExtractOnly = new Button();
            btnExtractOnly.Text = "Extract Only";
            btnExtractOnly.Location = new Point(286, 358);
            btnExtractOnly.Size = new Size(116, 32);
            btnExtractOnly.FlatStyle = FlatStyle.Flat;
            btnExtractOnly.FlatAppearance.BorderColor = Color.FromArgb(58, 68, 84);
            btnExtractOnly.BackColor = Color.FromArgb(38, 44, 53);
            btnExtractOnly.ForeColor = Color.White;
            btnExtractOnly.Click += new EventHandler(OnExtractOnly);
            this.Controls.Add(btnExtractOnly);

            btnInstall = new Button();
            btnInstall.Text = "Install";
            btnInstall.Location = new Point(412, 358);
            btnInstall.Size = new Size(136, 32);
            btnInstall.FlatStyle = FlatStyle.Flat;
            btnInstall.FlatAppearance.BorderSize = 0;
            btnInstall.BackColor = Color.FromArgb(47, 124, 246);
            btnInstall.ForeColor = Color.White;
            btnInstall.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            btnInstall.Click += new EventHandler(OnInstall);
            this.Controls.Add(btnInstall);
        }

        private void OnBrowse(object sender, EventArgs e)
        {
            using (FolderBrowserDialog dlg = new FolderBrowserDialog())
            {
                dlg.Description = "Choose folder to install SurveyPro CAD 2025";
                dlg.SelectedPath = pathBox.Text;
                if (dlg.ShowDialog() == DialogResult.OK)
                {
                    pathBox.Text = dlg.SelectedPath;
                }
            }
        }

        private void AppendLog(string message)
        {
            logBox.AppendText("\r\n" + message);
        }

        private void OnExtractOnly(object sender, EventArgs e)
        {
            RunSetup(false);
        }

        private void OnInstall(object sender, EventArgs e)
        {
            RunSetup(chkAcadDoc.Checked);
        }

        private void RunSetup(bool registerAcad)
        {
            btnInstall.Enabled = false;
            btnExtractOnly.Enabled = false;
            btnBrowse.Enabled = false;
            progressBar.Value = 0;
            logBox.Clear();
            logBox.AppendText("Starting SurveyPro CAD 2025 installation...");

            try
            {
                string target = pathBox.Text.Trim();
                InstallerCore.ExtractEmbeddedPackage(
                    target,
                    registerAcad,
                    new Action<string>(AppendLog),
                    new Action<int>(delegate(int pct) { progressBar.Value = Math.Max(0, Math.Min(100, pct)); })
                );

                AppendLog("");
                AppendLog("DONE! Next in AutoCAD 2025:");
                AppendLog("  1. OPTIONS -> Files: add " + target + " to Support & Trusted Paths");
                AppendLog("  2. Run CUILOAD -> load " + Path.Combine(target, "SurveyPro.cuix"));
                AppendLog("  3. Run CUI once -> click Apply/OK, then run SP_MAIN");

                if (chkOpenFolder.Checked && Directory.Exists(target))
                {
                    Process.Start("explorer.exe", target);
                }

                MessageBox.Show(
                    "SurveyPro CAD 2025 has been installed to:\n" + target + "\n\nLoad SurveyPro.cuix via CUILOAD inside AutoCAD 2025.",
                    "SurveyPro CAD 2025 Setup",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
            }
            catch (Exception ex)
            {
                AppendLog("ERROR: " + ex.Message);
                MessageBox.Show(
                    "Installation failed:\n" + ex.Message,
                    "SurveyPro CAD 2025 Setup Error",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
            finally
            {
                btnInstall.Enabled = true;
                btnExtractOnly.Enabled = true;
                btnBrowse.Enabled = true;
            }
        }
    }

    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            // Silent CLI support: SurveyPro_CAD_2025_Setup.exe /S /D=C:\CustomDir
            bool silent = false;
            string targetDir = InstallerCore.DefaultInstallDir;
            bool registerAcad = true;

            foreach (string arg in args)
            {
                if (string.Equals(arg, "/S", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(arg, "--silent", StringComparison.OrdinalIgnoreCase))
                {
                    silent = true;
                }
                else if (arg.StartsWith("/D=", StringComparison.OrdinalIgnoreCase))
                {
                    targetDir = arg.Substring(3).Trim('"');
                }
                else if (string.Equals(arg, "/NOACAD", StringComparison.OrdinalIgnoreCase))
                {
                    registerAcad = false;
                }
            }

            if (silent)
            {
                try
                {
                    InstallerCore.ExtractEmbeddedPackage(
                        targetDir,
                        registerAcad,
                        new Action<string>(delegate(string m) { Console.WriteLine(m); }),
                        null
                    );
                    return 0;
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine("ERROR: " + ex.Message);
                    return 1;
                }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm());
            return 0;
        }
    }
}
