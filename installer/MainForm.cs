// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace SocialGrabSetup
{
    class MainForm : Form
    {
        enum Page { Welcome, Working, Done, Failed, UninstallAsk, Uninstalled }

        readonly bool uninstallMode;
        Page page;
        Installer installer;
        Thread worker;

        // header texts painted on the form
        string heading = "", subheading = "", stepText = "", detailText = "", messageText = "";
        Color messageColor = Theme.Muted;
        double progress = -1;

        readonly ModernButton primaryBtn, secondaryBtn, closeX, minX;
        readonly ModernProgress bar;
        readonly List<ToolRow> toolRows = new List<ToolRow>();
        readonly TextBox logBox;
        readonly LinkLabel detailsLink;
        readonly System.Windows.Forms.Timer spinTimer, premiereTimer;
        int spin;
        bool premiereOpen;

        const int W = 560, H = 440, Pad = 28;

        public MainForm(bool uninstall)
        {
            uninstallMode = uninstall;
            Text = uninstall ? "Uninstall SocialGrab" : "SocialGrab Setup";
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterScreen;
            AutoScaleMode = AutoScaleMode.None; // we scale everything ourselves (Theme.Scale)
            ClientSize = Theme.Sz(W, H);
            BackColor = Theme.Bg;
            ForeColor = Theme.Text;
            Font = Theme.ControlFont(9f);
            DoubleBuffered = true;
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            // window buttons (custom title bar)
            closeX = new ModernButton("✕", ButtonKind.Secondary) { Size = Theme.Sz(30, 28), Location = Theme.P(W - 40, 10), Font = Theme.Font(9f) };
            minX = new ModernButton("—", ButtonKind.Secondary) { Size = Theme.Sz(30, 28), Location = Theme.P(W - 76, 10), Font = Theme.Font(9f) };
            closeX.Click += (s, e) => Close();
            minX.Click += (s, e) => WindowState = FormWindowState.Minimized;
            Controls.Add(closeX);
            Controls.Add(minX);

            primaryBtn = new ModernButton("Install", ButtonKind.Primary) { Size = Theme.Sz(150, 40), Location = Theme.P(W - Pad - 150, H - Pad - 40) };
            secondaryBtn = new ModernButton("Cancel", ButtonKind.Secondary) { Size = Theme.Sz(110, 40), Location = Theme.P(W - Pad - 150 - 10 - 110, H - Pad - 40) };
            primaryBtn.Click += PrimaryClick;
            secondaryBtn.Click += SecondaryClick;
            Controls.Add(primaryBtn);
            Controls.Add(secondaryBtn);

            bar = new ModernProgress { Location = Theme.P(Pad, 230), Size = Theme.Sz(W - Pad * 2, 8), Visible = false };
            Controls.Add(bar);

            logBox = new TextBox
            {
                Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical, BorderStyle = BorderStyle.None,
                BackColor = Theme.Surface, ForeColor = Theme.Muted, Font = Theme.ControlFont(8.5f, "Consolas"),
                Location = Theme.P(Pad + 10, 286), Size = Theme.Sz(W - Pad * 2 - 20, 70), Visible = false
            };
            Controls.Add(logBox);

            detailsLink = new LinkLabel
            {
                Text = "Show details", AutoSize = true, Location = Theme.P(Pad, H - Pad - 30), Visible = false,
                LinkColor = Theme.Muted, ActiveLinkColor = Theme.Text, BackColor = Color.Transparent, Font = Theme.ControlFont(8.5f),
                LinkBehavior = LinkBehavior.HoverUnderline
            };
            detailsLink.Click += (s, e) => { logBox.Visible = !logBox.Visible; detailsLink.Text = logBox.Visible ? "Hide details" : "Show details"; Invalidate(); };
            Controls.Add(detailsLink);

            spinTimer = new System.Windows.Forms.Timer { Interval = 40 };
            spinTimer.Tick += (s, e) => { spin = (spin + 12) % 360; InvalidateL(Pad, 180, 40, 40); if (progress < 0) { InvalidateL(Pad, 225, W - Pad * 2, 20); } };

            // watch Premiere Pro: show a warning as soon as it is open
            premiereTimer = new System.Windows.Forms.Timer { Interval = 1500 };
            premiereTimer.Tick += (s, e) => UpdatePremiere();
            premiereTimer.Start();

            if (uninstallMode) { ShowUninstallAsk(); } else { ShowWelcome(); }
            UpdatePremiere();
        }

        // repaint a part of the window given in logical units
        void InvalidateL(float x, float y, float w, float h)
        {
            Invalidate(new Rectangle(Theme.S(x) - 2, Theme.S(y) - 2, Theme.S(w) + 4, Theme.S(h) + 4));
        }

        bool PremiereMatters { get { return page == Page.Welcome || page == Page.UninstallAsk || page == Page.Failed; } }

        void UpdatePremiere()
        {
            bool open = false;
            try { open = PremiereMatters && Installer.PremiereRunning(); } catch { }
            if (PremiereMatters) { primaryBtn.Enabled = !open; }
            if (open != premiereOpen)
            {
                premiereOpen = open;
                if (!open && messageColor == Theme.Warn) { messageText = ""; }
                Invalidate();
            }
        }

        // ------------------------------------------------------------ dragging the borderless window
        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hWnd, int msg, int wParam, int lParam);

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if (e.Button == MouseButtons.Left && e.Y < Theme.S(56))
            {
                ReleaseCapture();
                SendMessage(Handle, 0xA1, 0x2, 0); // WM_NCLBUTTONDOWN, HTCAPTION
            }
        }

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ClassStyle |= 0x20000; // CS_DROPSHADOW
                cp.Style |= 0x20000;      // WS_MINIMIZEBOX (taskbar minimize works)
                return cp;
            }
        }

        // ------------------------------------------------------------ pages
        void ClearTools()
        {
            foreach (var r in toolRows) { Controls.Remove(r); r.Dispose(); }
            toolRows.Clear();
        }

        void ShowWelcome()
        {
            page = Page.Welcome;
            heading = "SocialGrab";
            subheading = "Download videos, audio and subtitles from YouTube, TikTok, Facebook and Instagram right inside Premiere Pro.";
            messageText = "";
            bar.Visible = false; logBox.Visible = false; detailsLink.Visible = false;
            primaryBtn.Text = "Install"; primaryBtn.Kind = ButtonKind.Primary; primaryBtn.Enabled = true; primaryBtn.Visible = true;
            secondaryBtn.Text = "Cancel"; secondaryBtn.Visible = true; secondaryBtn.Enabled = true;

            ClearTools();
            int y = 196;
            foreach (var t in Installer.Tools)
            {
                bool have = Installer.ToolInstalled(t);
                string right = have ? "Installed ✓" : (Installer.IsOffline ? "Included" : "~" + (t.ApproxBytes >> 20) + " MB download");
                var row = new ToolRow(t.Name, t.Description, right)
                {
                    Location = Theme.P(Pad, y), Width = Theme.S(W - Pad * 2),
                    Locked = t.Required || have || Installer.IsOffline,
                    Checked = true,
                    RightColor = have ? Theme.Ok : Theme.Muted,
                    Tag = t
                };
                toolRows.Add(row);
                Controls.Add(row);
                y += 46 + 8;
            }
            UpdatePremiere();
            Invalidate();
        }

        void ShowWorking(bool uninstall)
        {
            page = Page.Working;
            ClearTools();
            heading = uninstall ? "Uninstalling..." : "Installing...";
            subheading = uninstall ? "Removing SocialGrab from Premiere Pro." : "Please wait. If the internet stops, click Try again - downloads continue where they stopped.";
            stepText = "Starting"; detailText = ""; messageText = ""; progress = -1;
            bar.Visible = true; bar.Value = 0;
            logBox.Text = ""; logBox.Visible = false; detailsLink.Visible = true; detailsLink.Text = "Show details";
            primaryBtn.Visible = false;
            secondaryBtn.Text = "Cancel"; secondaryBtn.Visible = !uninstall; secondaryBtn.Enabled = true;
            spinTimer.Start();
            UpdatePremiere();
            Invalidate();
        }

        void ShowDone()
        {
            page = Page.Done;
            spinTimer.Stop();
            heading = "SocialGrab is installed";
            subheading = "Open Premiere Pro, then go to  Window  →  Extensions  →  SocialGrab";
            stepText = ""; detailText = "";
            messageText = (string.IsNullOrEmpty(installer.YtdlpVersion) ? "" : "yt-dlp " + installer.YtdlpVersion + "   •   ") + "Uninstall any time from Windows Settings → Apps.";
            messageColor = Theme.Muted;
            bar.Visible = false; logBox.Visible = false; detailsLink.Visible = false;
            primaryBtn.Text = "Finish"; primaryBtn.Kind = ButtonKind.Primary; primaryBtn.Visible = true; primaryBtn.Enabled = true;
            secondaryBtn.Visible = false;
            Invalidate();
        }

        void ShowFailed(string message, bool uninstall)
        {
            page = Page.Failed;
            spinTimer.Stop();
            heading = uninstall ? "Uninstall stopped" : "Installation stopped";
            subheading = message;
            stepText = ""; detailText = "";
            messageText = "Details are saved in: " + Installer.LogPath;
            messageColor = Theme.Muted;
            bar.Visible = false; detailsLink.Visible = true;
            primaryBtn.Text = "Try again"; primaryBtn.Kind = ButtonKind.Primary; primaryBtn.Visible = true; primaryBtn.Enabled = true;
            secondaryBtn.Text = "Close"; secondaryBtn.Visible = true; secondaryBtn.Enabled = true;
            UpdatePremiere();
            Invalidate();
        }

        void ShowUninstallAsk()
        {
            page = Page.UninstallAsk;
            heading = "Uninstall SocialGrab?";
            subheading = "This removes the SocialGrab panel and its tools from Premiere Pro. Your downloaded videos in Documents\\SocialGrab Downloads are kept.";
            messageText = "";
            bar.Visible = false; logBox.Visible = false; detailsLink.Visible = false;
            primaryBtn.Text = "Uninstall"; primaryBtn.Kind = ButtonKind.Danger; primaryBtn.Visible = true; primaryBtn.Enabled = true;
            secondaryBtn.Text = "Cancel"; secondaryBtn.Visible = true; secondaryBtn.Enabled = true;
            UpdatePremiere();
            Invalidate();
        }

        void ShowUninstalled()
        {
            page = Page.Uninstalled;
            spinTimer.Stop();
            heading = "SocialGrab was removed";
            subheading = "Thank you for using SocialGrab. Your downloaded videos were kept.";
            stepText = ""; detailText = ""; messageText = "";
            bar.Visible = false; logBox.Visible = false; detailsLink.Visible = false;
            primaryBtn.Text = "Close"; primaryBtn.Kind = ButtonKind.Secondary; primaryBtn.Visible = true; primaryBtn.Enabled = true;
            secondaryBtn.Visible = false;
            Invalidate();
        }

        // ------------------------------------------------------------ buttons
        void PrimaryClick(object sender, EventArgs e)
        {
            switch (page)
            {
                case Page.Welcome:
                case Page.Failed:
                    if (uninstallMode) { StartUninstall(); } else { StartInstall(); }
                    break;
                case Page.UninstallAsk:
                    StartUninstall();
                    break;
                case Page.Done:
                case Page.Uninstalled:
                    Close();
                    break;
            }
        }

        void SecondaryClick(object sender, EventArgs e)
        {
            if (page == Page.Working)
            {
                if (installer != null) { installer.Cancel = true; }
                secondaryBtn.Enabled = false;
                stepText = "Cancelling...";
                Invalidate();
                return;
            }
            Close();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (page == Page.Working)
            {
                if (!ModernDialog.Ask(this, "Stop the installation?",
                        "You can run Setup again later. Downloads continue where they stopped.", "Stop", "Keep installing"))
                {
                    e.Cancel = true;
                    return;
                }
                if (installer != null) { installer.Cancel = true; }
            }
            base.OnFormClosing(e);
        }

        bool PremiereCheck()
        {
            if (!Installer.PremiereRunning()) { return true; }
            premiereOpen = true;
            primaryBtn.Enabled = false;
            Invalidate();
            return false;
        }

        void StartInstall()
        {
            if (!PremiereCheck()) { return; }
            foreach (var r in toolRows) { ((Tool)r.Tag).Selected = r.Checked; }
            installer = NewInstaller();
            ShowWorking(false);
            worker = new Thread(() =>
            {
                try
                {
                    installer.Install();
                    UI(ShowDone);
                }
                catch (CancelledException) { UI(() => ShowFailed("Installation was cancelled. Click Try again to continue.", false)); }
                catch (Exception ex) { UI(() => ShowFailed(ex.Message, false)); }
            }) { IsBackground = true };
            worker.Start();
        }

        void StartUninstall()
        {
            if (!PremiereCheck()) { return; }
            installer = NewInstaller();
            ShowWorking(true);
            worker = new Thread(() =>
            {
                try
                {
                    installer.Uninstall();
                    UI(ShowUninstalled);
                }
                catch (Exception ex) { UI(() => ShowFailed(ex.Message, true)); }
            }) { IsBackground = true };
            worker.Start();
        }

        Installer NewInstaller()
        {
            var ins = new Installer();
            ins.OnStep = s => UI(() => { stepText = s; detailText = ""; Invalidate(); });
            ins.OnProgress = (p, d) => UI(() =>
            {
                progress = p;
                bar.Value = p < 0 ? 0 : p;
                if (!string.IsNullOrEmpty(d)) { detailText = d; }
                InvalidateL(0, 170, W, 110);
            });
            ins.OnLog = s => UI(() => { logBox.AppendText(s + Environment.NewLine); });
            return ins;
        }

        void UI(Action a)
        {
            if (IsDisposed) { return; }
            try { if (InvokeRequired) { BeginInvoke(a); } else { a(); } } catch { }
        }

        // ------------------------------------------------------------ painting
        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            Theme.Smooth(g);
            using (var p = new Pen(Theme.Border)) { g.DrawRectangle(p, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1); }
            g.ScaleTransform(Theme.Scale, Theme.Scale); // from here: logical units

            // top bar
            Theme.DrawLogo(g, new RectangleF(16, 16, 18, 18));
            using (var f = Theme.Font(9f)) { Theme.DrawText(g, Text, f, Theme.Muted, new RectangleF(42, 14, 300, 22), StringAlignment.Near, StringAlignment.Near, false); }

            // big logo + heading
            int top = 70;
            bool big = page == Page.Welcome || page == Page.UninstallAsk;
            if (big)
            {
                Theme.DrawLogo(g, new RectangleF(Pad, top, 52, 52));
                using (var f = Theme.Semibold(20f)) { Theme.DrawText(g, heading, f, Theme.Text, new RectangleF(Pad + 66, top - 4, W - Pad * 2 - 66 - 60, 38), StringAlignment.Near, StringAlignment.Near, false); }
                string pill = "v" + BuildInfo.Version + "  •  " + (uninstallMode ? "Uninstall" : (Installer.IsOffline ? "Offline installer" : "Online installer"));
                DrawPill(g, pill, new PointF(Pad + 68, top + 34));
                if (premiereOpen && page == Page.Welcome)
                {
                    DrawPremiereBanner(g, new RectangleF(Pad, top + 64, W - Pad * 2, 54));
                }
                else
                {
                    using (var f = Theme.Font(9.5f)) { Theme.DrawText(g, subheading, f, Theme.Muted, new RectangleF(Pad, top + 64, W - Pad * 2, 40)); }
                }
                if (premiereOpen && page == Page.UninstallAsk)
                {
                    DrawPremiereBanner(g, new RectangleF(Pad, 206, W - Pad * 2, 54));
                }
                if (page == Page.Welcome && !premiereOpen)
                {
                    using (var f = Theme.Font(8.5f))
                    {
                        Theme.DrawText(g, "Works with Premiere Pro 2019 and newer  •  Installs for this Windows user only", f, Color.FromArgb(120, 122, 130),
                                   new RectangleF(Pad, 170, W - Pad * 2, 20), StringAlignment.Near, StringAlignment.Near, false);
                    }
                }
            }
            else
            {
                // status icon
                var ir = new RectangleF(Pad, top + 4, 40, 40);
                if (page == Page.Done || page == Page.Uninstalled) { DrawCircleIcon(g, ir, Theme.Ok, true); }
                else if (page == Page.Failed) { DrawCircleIcon(g, ir, Theme.Err, false); }
                else { Theme.DrawLogo(g, ir); }

                using (var f = Theme.Semibold(17f)) { Theme.DrawText(g, heading, f, Theme.Text, new RectangleF(Pad + 54, top - 2, W - Pad * 2 - 54, 34), StringAlignment.Near, StringAlignment.Near, false); }
                using (var f = Theme.Font(9.5f)) { Theme.DrawText(g, subheading, f, Theme.Muted, new RectangleF(Pad + 54, top + 32, W - Pad * 2 - 54, 70)); }

                if (page == Page.Working)
                {
                    // spinner + step
                    DrawSpinner(g, new RectangleF(Pad + 2, 190, 22, 22));
                    using (var f = Theme.Semibold(10.5f)) { Theme.DrawText(g, stepText, f, Theme.Text, new RectangleF(Pad + 34, 190, W - Pad * 2 - 34, 22), StringAlignment.Near, StringAlignment.Center, false); }
                    using (var f = Theme.Font(8.5f))
                    {
                        string pct = progress >= 0 ? ((int)(progress * 100)) + "%" : "";
                        Theme.DrawText(g, pct, f, Theme.Text, new RectangleF(Pad, 244, 60, 20), StringAlignment.Near, StringAlignment.Near, false);
                        Theme.DrawText(g, detailText, f, Theme.Muted, new RectangleF(Pad + 60, 244, W - Pad * 2 - 60, 20), StringAlignment.Far, StringAlignment.Near, false);
                    }
                    if (progress < 0)
                    {
                        // moving stripe when the size is unknown
                        float x = Pad + (float)((spin / 360.0) * (W - Pad * 2 - 80));
                        using (var b = Theme.AccentBrush(new RectangleF(x, 230, 80, 8))) using (var path = Theme.Round(new RectangleF(x, 230, 80, 7), 3.5f)) { g.FillPath(b, path); }
                    }
                }
                if (page == Page.Failed && premiereOpen)
                {
                    DrawPremiereBanner(g, new RectangleF(Pad, 196, W - Pad * 2, 54));
                }
                if (page == Page.Done)
                {
                    // the 3 steps as chips
                    float x = Pad + 54;
                    foreach (var step in new[] { "Open Premiere Pro", "Window", "Extensions", "SocialGrab" })
                    {
                        x = DrawChip(g, step, new PointF(x, 196)) + 6;
                    }
                }
            }

            if (logBox.Visible)
            {
                var lr = new RectangleF(Pad, 278, W - Pad * 2, 86);
                using (var path = Theme.Round(lr, 8)) using (var b = new SolidBrush(Theme.Surface)) { g.FillPath(b, path); }
            }

            if (!string.IsNullOrEmpty(messageText))
            {
                using (var f = Theme.Font(8.5f)) { Theme.DrawText(g, messageText, f, messageColor, new RectangleF(Pad, H - Pad - 40 - 44, W - Pad * 2, 40)); }
            }

            // footer
            if (!detailsLink.Visible)
            {
                using (var f = Theme.Font(8.5f)) { Theme.DrawText(g, "© 2026 Abgeez", f, Color.FromArgb(111, 113, 121), new RectangleF(Pad, H - Pad - 40, 200, 40), StringAlignment.Near, StringAlignment.Center, false); }
            }
        }

        // Modern amber warning card: "Premiere Pro is open"
        void DrawPremiereBanner(Graphics g, RectangleF r)
        {
            using (var path = Theme.Round(r, 10))
            using (var b = new SolidBrush(Color.FromArgb(34, Theme.Warn)))
            using (var p = new Pen(Color.FromArgb(120, Theme.Warn)))
            {
                g.FillPath(b, path);
                g.DrawPath(p, path);
            }
            DrawWarnIcon(g, new RectangleF(r.X + 14, r.Y + (r.Height - 24) / 2f, 24, 24));
            using (var f1 = Theme.Semibold(10f))
            using (var f2 = Theme.Font(8.5f))
            {
                Theme.DrawText(g, "Premiere Pro is open", f1, Theme.Warn, new RectangleF(r.X + 50, r.Y + 7, r.Width - 60, 22), StringAlignment.Near, StringAlignment.Near, false);
                Theme.DrawText(g, "Save your work and close Premiere Pro to continue. This updates by itself.", f2, Theme.Text,
                               new RectangleF(r.X + 50, r.Y + 28, r.Width - 60, 20), StringAlignment.Near, StringAlignment.Near, false);
            }
        }

        public static void DrawWarnIcon(Graphics g, RectangleF r)
        {
            var tri = new[] { new PointF(r.X + r.Width / 2f, r.Y + 1), new PointF(r.Right - 1, r.Bottom - 2), new PointF(r.X + 1, r.Bottom - 2) };
            using (var b = new SolidBrush(Theme.Warn)) { g.FillPolygon(b, tri); }
            using (var p = new Pen(Theme.Warn, 2.5f)) { p.LineJoin = System.Drawing.Drawing2D.LineJoin.Round; g.DrawPolygon(p, tri); }
            using (var p = new Pen(Theme.Bg, 2.4f))
            {
                p.StartCap = p.EndCap = System.Drawing.Drawing2D.LineCap.Round;
                float cx = r.X + r.Width / 2f;
                g.DrawLine(p, cx, r.Y + r.Height * 0.36f, cx, r.Y + r.Height * 0.62f);
            }
            using (var b = new SolidBrush(Theme.Bg)) { g.FillEllipse(b, r.X + r.Width / 2f - 1.6f, r.Y + r.Height * 0.72f, 3.2f, 3.2f); }
        }

        void DrawPill(Graphics g, string text, PointF at)
        {
            using (var f = Theme.Font(8f))
            {
                var size = g.MeasureString(text, f);
                var r = new RectangleF(at.X, at.Y, size.Width + 16, 22);
                using (var path = Theme.Round(r, 10))
                using (var b = new SolidBrush(Theme.Surface))
                using (var p = new Pen(Theme.Border))
                {
                    g.FillPath(b, path);
                    g.DrawPath(p, path);
                }
                Theme.DrawText(g, text, f, Theme.Muted, r, StringAlignment.Center, StringAlignment.Center, false);
            }
        }

        float DrawChip(Graphics g, string text, PointF at)
        {
            using (var f = Theme.Semibold(9f))
            {
                var size = g.MeasureString(text, f);
                var r = new RectangleF(at.X, at.Y, size.Width + 18, 26);
                using (var path = Theme.Round(r, 8))
                using (var b = new SolidBrush(Theme.Surface2)) { g.FillPath(b, path); }
                Theme.DrawText(g, text, f, Theme.Text, r, StringAlignment.Center, StringAlignment.Center, false);
                return r.Right;
            }
        }

        void DrawCircleIcon(Graphics g, RectangleF r, Color c, bool tick)
        {
            using (var b = new SolidBrush(Color.FromArgb(40, c))) { g.FillEllipse(b, r); }
            using (var p = new Pen(c, 2.5f))
            {
                p.StartCap = p.EndCap = System.Drawing.Drawing2D.LineCap.Round;
                float s = r.Width / 40f;
                if (tick)
                {
                    g.DrawLines(p, new[] { new PointF(r.X + 12 * s, r.Y + 20.5f * s), new PointF(r.X + 18 * s, r.Y + 26.5f * s), new PointF(r.X + 28.5f * s, r.Y + 14 * s) });
                }
                else
                {
                    g.DrawLine(p, r.X + 14 * s, r.Y + 14 * s, r.X + 26 * s, r.Y + 26 * s);
                    g.DrawLine(p, r.X + 26 * s, r.Y + 14 * s, r.X + 14 * s, r.Y + 26 * s);
                }
            }
        }

        void DrawSpinner(Graphics g, RectangleF r)
        {
            using (var p = new Pen(Theme.Surface2, 3f)) { g.DrawEllipse(p, r); }
            using (var p = new Pen(Theme.Accent, 3f))
            {
                p.StartCap = p.EndCap = System.Drawing.Drawing2D.LineCap.Round;
                g.DrawArc(p, r, spin, 100);
            }
        }
    }
}
