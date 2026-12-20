// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Drawing;
using System.Windows.Forms;

namespace SocialGrabSetup
{
    // Small dark question window in the same style as Setup (replaces the grey Windows MessageBox).
    class ModernDialog : Form
    {
        const int W = 400, H = 180;
        readonly string title, message;

        ModernDialog(string title, string message, string yes, string no)
        {
            this.title = title;
            this.message = message;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterParent;
            AutoScaleMode = AutoScaleMode.None;
            ClientSize = Theme.Sz(W, H);
            BackColor = Theme.Surface;
            ShowInTaskbar = false;
            KeyPreview = true;
            DoubleBuffered = true;

            var yesBtn = new ModernButton(yes, ButtonKind.Danger) { Size = Theme.Sz(110, 36), Location = Theme.P(W - 20 - 110, H - 20 - 36) };
            var noBtn = new ModernButton(no, ButtonKind.Primary) { Size = Theme.Sz(140, 36), Location = Theme.P(W - 20 - 110 - 10 - 140, H - 20 - 36) };
            yesBtn.Click += (s, e) => { DialogResult = DialogResult.Yes; Close(); };
            noBtn.Click += (s, e) => { DialogResult = DialogResult.No; Close(); };
            Controls.Add(yesBtn);
            Controls.Add(noBtn);
        }

        protected override void OnKeyDown(KeyEventArgs e)
        {
            if (e.KeyCode == Keys.Escape) { DialogResult = DialogResult.No; Close(); }
            base.OnKeyDown(e);
        }

        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; cp.ClassStyle |= 0x20000; return cp; } // drop shadow
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            Theme.Smooth(g);
            using (var p = new Pen(Theme.Border)) { g.DrawRectangle(p, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1); }
            g.ScaleTransform(Theme.Scale, Theme.Scale);
            MainForm.DrawWarnIcon(g, new RectangleF(22, 24, 26, 26));
            using (var f1 = Theme.Semibold(12f))
            using (var f2 = Theme.Font(9.5f))
            {
                Theme.DrawText(g, title, f1, Theme.Text, new RectangleF(62, 22, W - 82, 28), StringAlignment.Near, StringAlignment.Near, false);
                Theme.DrawText(g, message, f2, Theme.Muted, new RectangleF(62, 54, W - 82, 50));
            }
        }

        // true = the user clicked "yes"
        public static bool Ask(IWin32Window owner, string title, string message, string yes, string no)
        {
            using (var d = new ModernDialog(title, message, yes, no))
            {
                return d.ShowDialog(owner) == DialogResult.Yes;
            }
        }
    }
}
