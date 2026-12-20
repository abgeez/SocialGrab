// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Windows.Forms;

namespace SocialGrabSetup
{
    // Colours and fonts shared with the SocialGrab panel design.
    static class Theme
    {
        public static readonly Color Bg = Color.FromArgb(30, 31, 34);
        public static readonly Color Surface = Color.FromArgb(38, 40, 44);
        public static readonly Color Surface2 = Color.FromArgb(46, 48, 53);
        public static readonly Color Border = Color.FromArgb(56, 58, 64);
        public static readonly Color Text = Color.FromArgb(232, 233, 236);
        public static readonly Color Muted = Color.FromArgb(154, 156, 163);
        public static readonly Color Accent = Color.FromArgb(91, 140, 255);
        public static readonly Color Accent2 = Color.FromArgb(164, 91, 255);
        public static readonly Color Ok = Color.FromArgb(62, 207, 142);
        public static readonly Color Warn = Color.FromArgb(245, 184, 61);
        public static readonly Color Err = Color.FromArgb(255, 93, 108);

        // Windows display scale (1.0 = 100%, 1.25 = 125%, 1.5 = 150%).
        // All painting is done in "logical" 96-dpi units and then multiplied by Scale.
        public static readonly float Scale = ReadScale();

        static float ReadScale()
        {
            try
            {
                string o = Environment.GetEnvironmentVariable("SOCIALGRAB_SCALE"); // for testing only
                float f;
                if (!string.IsNullOrEmpty(o) && float.TryParse(o, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out f) && f >= 1f && f <= 4f) { return f; }
                using (var g = Graphics.FromHwnd(IntPtr.Zero)) { return Math.Max(1f, g.DpiX / 96f); }
            }
            catch { return 1f; }
        }

        public static int S(float v) { return (int)Math.Round(v * Scale); }
        public static Point P(float x, float y) { return new Point(S(x), S(y)); }
        public static Size Sz(float w, float h) { return new Size(S(w), S(h)); }

        static string family = PickFamily();
        static string PickFamily()
        {
            try { using (var f = new FontFamily("Segoe UI")) { return f.Name; } } catch { return FontFamily.GenericSansSerif.Name; }
        }

        // Fonts for painting: logical pixels (the Graphics transform scales them).
        public static Font Font(float pt, FontStyle style = FontStyle.Regular)
        {
            return new Font(family, pt * 96f / 72f, style, GraphicsUnit.Pixel);
        }

        public static Font Semibold(float pt)
        {
            try { return new Font("Segoe UI Semibold", pt * 96f / 72f, FontStyle.Regular, GraphicsUnit.Pixel); }
            catch { return new Font(family, pt * 96f / 72f, FontStyle.Bold, GraphicsUnit.Pixel); }
        }

        // Fonts for normal Windows controls (LinkLabel, TextBox): already scaled.
        public static Font ControlFont(float pt, string fam = null)
        {
            return new Font(fam ?? family, pt * 96f / 72f * Scale, FontStyle.Regular, GraphicsUnit.Pixel);
        }

        // Call at the start of every OnPaint: smooth drawing + logical units.
        public static void Begin(Graphics g)
        {
            Smooth(g);
            g.ScaleTransform(Scale, Scale);
        }

        public static void Smooth(Graphics g)
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        }

        public static GraphicsPath Round(RectangleF r, float radius)
        {
            var p = new GraphicsPath();
            float d = Math.Min(radius * 2, Math.Min(r.Width, r.Height));
            if (d <= 0) { p.AddRectangle(r); return p; }
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        public static LinearGradientBrush AccentBrush(RectangleF r)
        {
            if (r.Width < 1) { r.Width = 1; }
            if (r.Height < 1) { r.Height = 1; }
            return new LinearGradientBrush(r, Accent, Accent2, LinearGradientMode.ForwardDiagonal);
        }

        // The SocialGrab logo: gradient rounded square with a white download arrow.
        public static void DrawLogo(Graphics g, RectangleF r)
        {
            using (var path = Round(r, r.Width * 0.27f))
            using (var b = AccentBrush(r))
            {
                g.FillPath(b, path);
            }
            float s = r.Width / 24f;
            using (var pen = new Pen(Color.White, Math.Max(1.5f, 2f * s)))
            {
                pen.StartCap = LineCap.Round;
                pen.EndCap = LineCap.Round;
                pen.LineJoin = LineJoin.Round;
                Func<float, float, PointF> P = (x, y) => new PointF(r.X + x * s, r.Y + y * s);
                g.DrawLine(pen, P(12, 6), P(12, 14));
                g.DrawLines(pen, new[] { P(8.5f, 10.5f), P(12, 14), P(15.5f, 10.5f) });
                g.DrawLine(pen, P(7, 17.5f), P(17, 17.5f));
            }
        }

        public static void DrawText(Graphics g, string text, Font font, Color color, RectangleF r,
                                StringAlignment h = StringAlignment.Near, StringAlignment v = StringAlignment.Near, bool wrap = true)
        {
            using (var sf = new StringFormat())
            using (var b = new SolidBrush(color))
            {
                sf.Alignment = h;
                sf.LineAlignment = v;
                sf.Trimming = StringTrimming.EllipsisCharacter;
                if (!wrap) { sf.FormatFlags |= StringFormatFlags.NoWrap; }
                g.DrawString(text, font, b, r, sf);
            }
        }
    }

    // Base for our custom painted controls (no flicker).
    class SmoothControl : Control
    {
        public SmoothControl()
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer |
                     ControlStyles.ResizeRedraw | ControlStyles.UserPaint | ControlStyles.SupportsTransparentBackColor, true);
            BackColor = Color.Transparent;
            ForeColor = Theme.Text;
        }

        // size in logical (96-dpi) units
        protected float LW { get { return Width / Theme.Scale; } }
        protected float LH { get { return Height / Theme.Scale; } }
    }
}
