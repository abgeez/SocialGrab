// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

namespace SocialGrabSetup
{
    static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            string mode = args.Length > 0 ? args[0].ToLowerInvariant() : "";

            if (mode == "/uninstall")
            {
                // Windows starts us from inside the install folder. Run a copy from TEMP,
                // so the install folder (and this file) can be deleted.
                try
                {
                    string tmp = Path.Combine(Path.GetTempPath(), "SocialGrab_Uninstall.exe");
                    File.Copy(Application.ExecutablePath, tmp, true);
                    Process.Start(new ProcessStartInfo(tmp, "/uninstall-run") { UseShellExecute = false });
                    return 0;
                }
                catch
                {
                    mode = "/uninstall-run";
                }
            }

            Application.Run(new MainForm(mode == "/uninstall-run"));
            return 0;
        }
    }
}
