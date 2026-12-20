// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

namespace SocialGrabSetup
{
    class Tool
    {
        public string Key;          // "ytdlp", "ffmpeg", "deno"
        public string Name, Description;
        public string CheckFile;    // file in bin that shows the tool is installed
        public string MirrorName;   // file name on our Cloudflare R2 mirror
        public string GitHubUrl;
        public bool IsZip;
        public long ApproxBytes;
        public bool Required;
        public bool Selected = true;
    }

    class CancelledException : Exception { }

    // All install / uninstall work. Runs on a background thread; reports through the callbacks.
    class Installer
    {
        // Fast mirror (Cloudflare R2). Empty for now = use GitHub only.
        public const string MirrorBase = "https://pub-7cb512f085d4479db314eaeed858e444.r2.dev";

        public static readonly string Dest = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Adobe\CEP\extensions\SocialGrab");
        public static readonly string BinDir = Path.Combine(Dest, "bin");
        public static readonly string LogPath = Path.Combine(Path.GetTempPath(), "SocialGrab_install.log");
        const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\SocialGrab";
        const string UninstallerName = "Uninstall SocialGrab.exe";

        public static readonly List<Tool> Tools = new List<Tool>
        {
            new Tool { Key = "ytdlp", Name = "yt-dlp", Description = "Video downloader (required)", CheckFile = "yt-dlp.exe",
                       MirrorName = "yt-dlp.exe", GitHubUrl = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe",
                       IsZip = false, ApproxBytes = 23L << 20, Required = true },
            new Tool { Key = "ffmpeg", Name = "FFmpeg", Description = "Audio, subtitles and 1080p+ (recommended)", CheckFile = "ffmpeg.exe",
                       MirrorName = "ffmpeg.zip", GitHubUrl = "https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-n8.1-latest-win64-lgpl-shared-8.1.zip",
                       IsZip = true, ApproxBytes = 80L << 20 },
            new Tool { Key = "deno", Name = "Deno", Description = "Better YouTube support (optional)", CheckFile = "deno.exe",
                       MirrorName = "deno.zip", GitHubUrl = "https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip",
                       IsZip = true, ApproxBytes = 45L << 20 },
        };

        public Action<string> OnStep = delegate { };
        public Action<double, string> OnProgress = delegate { };   // 0..1 (or -1 = unknown), detail text
        public Action<string> OnLog = delegate { };
        public volatile bool Cancel;
        public string YtdlpVersion = "";

        public static bool IsOffline
        {
#if OFFLINE
            get { return true; }
#else
            get { return false; }
#endif
        }

        public static bool ToolInstalled(Tool t) { return File.Exists(Path.Combine(BinDir, t.CheckFile)); }

        public static bool PremiereRunning()
        {
            try { return Process.GetProcessesByName("Adobe Premiere Pro").Length > 0; }
            catch { return false; }
        }

        void Log(string s)
        {
            string line = DateTime.Now.ToString("HH:mm:ss") + "  " + s;
            try { File.AppendAllText(LogPath, line + Environment.NewLine, Encoding.UTF8); } catch { }
            OnLog(line);
        }

        void Check() { if (Cancel) { throw new CancelledException(); } }

        // ------------------------------------------------------------------ install
        public void Install()
        {
            try { File.WriteAllText(LogPath, "SocialGrab " + BuildInfo.Version + " setup (" + (IsOffline ? "offline" : "online") + ") " + DateTime.Now + Environment.NewLine, Encoding.UTF8); } catch { }

            OnStep("Allowing SocialGrab to load in Premiere Pro");
            OnProgress(-1, "");
            foreach (var v in new[] { 9, 10, 11, 12, 13 })
            {
                using (var k = Registry.CurrentUser.CreateSubKey(@"Software\Adobe\CSXS." + v))
                {
                    k.SetValue("PlayerDebugMode", "1", RegistryValueKind.String);
                }
            }
            Log("PlayerDebugMode set for CSXS.9 - CSXS.13");
            Check();

            OnStep("Copying the panel");
            Directory.CreateDirectory(Dest);
            int files = ExtractResource("payload.panel.zip", Dest, null, true);
            Log("Panel copied: " + files + " files to " + Dest);
            Check();

#if OFFLINE
            OnStep("Installing the included tools");
            int toolFiles = ExtractResource("payload.tools.zip", BinDir, null, false);
            Log("Included tools copied: " + toolFiles + " new files (existing tools were kept)");
#else
            foreach (var t in Tools)
            {
                Check();
                if (ToolInstalled(t)) { Log(t.Name + " already installed - kept"); continue; }
                if (!t.Selected) { Log(t.Name + " skipped by the user"); continue; }
                OnStep("Downloading " + t.Name);
                InstallTool(t);
            }
#endif
            Check();

            OnStep("Checking yt-dlp");
            OnProgress(-1, "");
            YtdlpVersion = RunAndRead(Path.Combine(BinDir, "yt-dlp.exe"), "--version");
            if (string.IsNullOrEmpty(YtdlpVersion))
            {
                throw new Exception("yt-dlp.exe does not start. Your antivirus may have blocked or deleted it.");
            }
            Log("yt-dlp version " + YtdlpVersion);

            OnStep("Registering SocialGrab in Windows");
            WriteUninstaller();
            Log("Uninstaller and Apps & features entry written");
            OnProgress(1, "");
        }

        // Extracts an embedded zip. overwrite=false keeps files that already exist (updated tools).
        int ExtractResource(string resource, string targetDir, Func<string, bool> filter, bool overwrite)
        {
            var asm = Assembly.GetExecutingAssembly();
            using (var s = asm.GetManifestResourceStream(resource))
            {
                if (s == null) { throw new Exception("The installer is damaged (missing " + resource + "). Download it again."); }
                using (var zip = new ZipArchive(s, ZipArchiveMode.Read))
                {
                    return ExtractZip(zip, targetDir, filter, overwrite, false);
                }
            }
        }

        int ExtractZip(ZipArchive zip, string targetDir, Func<string, bool> filter, bool overwrite, bool flatten)
        {
            int count = 0, i = 0;
            string root = Path.GetFullPath(targetDir);
            foreach (var entry in zip.Entries)
            {
                Check();
                i++;
                OnProgress((double)i / zip.Entries.Count, entry.Name);
                if (string.IsNullOrEmpty(entry.Name)) { continue; }   // folder
                if (filter != null && !filter(entry.Name)) { continue; }
                string rel = flatten ? entry.Name : entry.FullName.Replace('/', '\\');
                string outPath = Path.GetFullPath(Path.Combine(root, rel));
                if (!outPath.StartsWith(root, StringComparison.OrdinalIgnoreCase)) { continue; } // safety: stay inside the folder
                if (!overwrite && File.Exists(outPath)) { continue; }
                Directory.CreateDirectory(Path.GetDirectoryName(outPath));
                string tmp = outPath + ".new";
                entry.ExtractToFile(tmp, true);
                if (File.Exists(outPath)) { File.Delete(outPath); }
                File.Move(tmp, outPath);
                count++;
            }
            return count;
        }

        // ------------------------------------------------------------------ tools (online)
        void InstallTool(Tool t)
        {
            Directory.CreateDirectory(BinDir);
            string target = t.IsZip ? Path.Combine(Path.GetTempPath(), "SocialGrab_" + t.Key + ".zip")
                                    : Path.Combine(BinDir, t.CheckFile);
            bool ok = false;
            if (!string.IsNullOrEmpty(MirrorBase))
            {
                try { Download(MirrorBase.TrimEnd('/') + "/" + t.MirrorName, target); ok = true; }
                catch (CancelledException) { throw; }
                catch (Exception ex) { Log("Fast server failed for " + t.Name + ": " + ex.Message + " - trying GitHub"); }
            }
            if (!ok)
            {
                try { Download(t.GitHubUrl, target); }
                catch (CancelledException) { throw; }
                catch (Exception ex)
                {
                    if (t.Required) { throw new Exception("Could not download " + t.Name + ": " + ex.Message + "\nCheck your internet and click Try again - it continues where it stopped."); }
                    Log("Could not download " + t.Name + " (optional): " + ex.Message);
                    return;
                }
            }

            if (t.IsZip)
            {
                OnStep("Unpacking " + t.Name);
                Func<string, bool> filter;
                if (t.Key == "ffmpeg")
                {
                    filter = n => (n.StartsWith("ffmpeg", StringComparison.OrdinalIgnoreCase) && n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                               || (n.StartsWith("ffprobe", StringComparison.OrdinalIgnoreCase) && n.EndsWith(".exe", StringComparison.OrdinalIgnoreCase))
                               || n.EndsWith(".dll", StringComparison.OrdinalIgnoreCase);
                }
                else
                {
                    filter = n => n.Equals(t.CheckFile, StringComparison.OrdinalIgnoreCase);
                }
                using (var zip = ZipFile.OpenRead(target))
                {
                    ExtractZip(zip, BinDir, filter, true, true);
                }
                try { File.Delete(target); } catch { }
            }
            Log(t.Name + (ToolInstalled(t) ? " installed" : " NOT installed"));
        }

        // Downloads url to file. Saves to file.part first and RESUMES it next time.
        void Download(string url, string file)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            // separate partial file per server: R2 and GitHub files are not byte-identical
            string part = file + (url.StartsWith(MirrorBase.Length > 0 ? MirrorBase : "\u0000", StringComparison.OrdinalIgnoreCase) ? ".r2.part" : ".part");
            int attempt = 0;
            while (true)
            {
                Check();
                attempt++;
                long have = File.Exists(part) ? new FileInfo(part).Length : 0;
                try
                {
                    var req = (HttpWebRequest)WebRequest.Create(url);
                    req.UserAgent = "SocialGrab-Setup/" + BuildInfo.Version;
                    req.AllowAutoRedirect = true;
                    req.Timeout = 30000;
                    req.ReadWriteTimeout = 30000;
                    if (have > 0) { req.AddRange(have); }

                    using (var resp = (HttpWebResponse)req.GetResponse())
                    {
                        bool resumed = resp.StatusCode == HttpStatusCode.PartialContent;
                        if (!resumed) { have = 0; }
                        long total = resp.ContentLength > 0 ? resp.ContentLength + have : -1;
                        Log("Downloading " + url + (resumed ? " (resuming at " + Mb(have) + ")" : ""));

                        using (var input = resp.GetResponseStream())
                        using (var output = new FileStream(part, resumed ? FileMode.Append : FileMode.Create, FileAccess.Write))
                        {
                            var buf = new byte[81920];
                            var sw = Stopwatch.StartNew();
                            long done = have, lastBytes = have;
                            double speed = 0;
                            int n;
                            while ((n = input.Read(buf, 0, buf.Length)) > 0)
                            {
                                Check();
                                output.Write(buf, 0, n);
                                done += n;
                                if (sw.ElapsedMilliseconds >= 500)
                                {
                                    double now = (done - lastBytes) / (sw.ElapsedMilliseconds / 1000.0);
                                    speed = speed <= 0 ? now : speed * 0.7 + now * 0.3;
                                    lastBytes = done;
                                    sw.Restart();
                                    string detail = Mb(done) + (total > 0 ? " of " + Mb(total) : "") + "  •  " + Mb((long)speed) + "/s";
                                    if (total > 0 && speed > 0) { detail += "  •  " + Eta((total - done) / speed) + " left"; }
                                    OnProgress(total > 0 ? (double)done / total : -1, detail);
                                }
                            }
                        }
                    }
                    if (File.Exists(file)) { File.Delete(file); }
                    File.Move(part, file);
                    return;
                }
                catch (CancelledException) { throw; }
                catch (WebException ex) when (ex.Response is HttpWebResponse r && (int)r.StatusCode == 416)
                {
                    // The .part file is already complete.
                    if (File.Exists(file)) { File.Delete(file); }
                    File.Move(part, file);
                    return;
                }
                catch (Exception ex) when (ex is WebException || ex is IOException)
                {
                    Log("Download problem (try " + attempt + "/6): " + ex.Message);
                    if (attempt >= 6) { throw; }
                    OnProgress(-1, "Connection lost - retrying in 5 seconds...");
                    for (int i = 0; i < 50; i++) { Check(); Thread.Sleep(100); }
                }
            }
        }

        static string Mb(long bytes) { return (bytes / 1048576.0).ToString(bytes < 10L * 1048576 ? "0.0" : "0") + " MB"; }

        static string Eta(double seconds)
        {
            if (seconds > 359999) { return "a long time"; }
            var t = TimeSpan.FromSeconds(seconds);
            return t.TotalHours >= 1 ? string.Format("{0}h {1:00}m", (int)t.TotalHours, t.Minutes) : string.Format("{0}:{1:00}", t.Minutes, t.Seconds);
        }

        static string RunAndRead(string exe, string args)
        {
            try
            {
                var psi = new ProcessStartInfo(exe, args)
                {
                    UseShellExecute = false, CreateNoWindow = true,
                    RedirectStandardOutput = true, RedirectStandardError = true
                };
                using (var p = Process.Start(psi))
                {
                    string o = p.StandardOutput.ReadToEnd();
                    p.WaitForExit(60000);
                    return p.ExitCode == 0 ? o.Trim() : "";
                }
            }
            catch { return ""; }
        }

        // ------------------------------------------------------------------ uninstall entry
        void WriteUninstaller()
        {
            string uninstallerPath = Path.Combine(Dest, UninstallerName);
#if OFFLINE
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.uninstaller.exe"))
            using (var f = new FileStream(uninstallerPath, FileMode.Create, FileAccess.Write))
            {
                s.CopyTo(f);
            }
#else
            File.Copy(Assembly.GetExecutingAssembly().Location, uninstallerPath, true);
#endif
            long sizeKb = 0;
            try { foreach (var f in Directory.GetFiles(Dest, "*", SearchOption.AllDirectories)) { sizeKb += new FileInfo(f).Length / 1024; } } catch { }

            using (var k = Registry.CurrentUser.CreateSubKey(UninstallKey))
            {
                k.SetValue("DisplayName", "SocialGrab for Premiere Pro");
                k.SetValue("DisplayVersion", BuildInfo.Version);
                k.SetValue("Publisher", "Abgeez");
                k.SetValue("DisplayIcon", uninstallerPath);
                k.SetValue("InstallLocation", Dest);
                k.SetValue("UninstallString", "\"" + uninstallerPath + "\" /uninstall");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                k.SetValue("EstimatedSize", (int)Math.Min(int.MaxValue, sizeKb), RegistryValueKind.DWord);
            }
        }

        // ------------------------------------------------------------------ uninstall
        public void Uninstall()
        {
            OnStep("Removing SocialGrab");
            OnProgress(-1, "");
            Thread.Sleep(1200); // let the copy that started us close
            Exception last = null;
            for (int i = 0; i < 10 && Directory.Exists(Dest); i++)
            {
                try { Directory.Delete(Dest, true); }
                catch (Exception ex) { last = ex; Thread.Sleep(700); }
            }
            if (Directory.Exists(Dest))
            {
                throw new Exception("Could not delete all files. Close Premiere Pro and try again.\n" + (last != null ? last.Message : ""));
            }
            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false); } catch { }
            OnProgress(1, "");
        }
    }
}
