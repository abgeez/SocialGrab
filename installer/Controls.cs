// SocialGrab Setup - Copyright (c) 2026 Abgeez. All rights reserved.
using System;
using System.Drawing;
using System.Windows.Forms;

namespace SocialGrabSetup
{
    enum ButtonKind { Primary, Secondary, Danger }

    // Rounded button: gradient (Primary), flat (Secondary) or red (Danger).
    class ModernButton : SmoothControl
    {
        bool hover, down;
        public ButtonKind Kind = ButtonKind.Primary;

        public ModernButton(string text, ButtonKind kind)
        {
            Text = text;
            Kind = kind;
            Font = Theme.Semibold(10f);
            Cursor = Cursors.Hand;
            Size = Theme.Sz(130, 38);
        }

        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; down = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnMouseDown(MouseEventArgs e) { down = true; Invalidate(); base.OnMouseDown(e); }
        protected override void OnMouseUp(MouseEventArgs e) { down = false; Invalidate(); base.OnMouseUp(e); }
        protected override void OnEnabledChanged(EventArgs e) { Invalidate(); base.OnEnabledChanged(e); }
        protected override void OnTextChanged(EventArgs e) { Invalidate(); base.OnTextChanged(e); }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            Theme.Begin(g);
            var r = new RectangleF(0.5f, 0.5f + (down ? 1 : 0), LW - 1.5f, LH - 2.5f);
            using (var path = Theme.Round(r, 9))
            {
                Color textColor = Color.White;
                if (Kind == ButtonKind.Primary)
                {
                    using (var b = Theme.AccentBrush(r)) { g.FillPath(b, path); }
                    if (hover && Enabled) { using (var w = new SolidBrush(Color.FromArgb(28, 255, 255, 255))) { g.FillPath(w, path); } }
                }
                else if (Kind == ButtonKind.Danger)
                {
                    using (var b = new SolidBrush(Color.FromArgb(hover ? 60 : 36, Theme.Err))) { g.FillPath(b, path); }
                    using (var p = new Pen(Color.FromArgb(110, Theme.Err))) { g.DrawPath(p, path); }
                    textColor = Theme.Err;
                }
                else
                {
                    using (var b = new SolidBrush(hover ? Color.FromArgb(56, 58, 64) : Theme.Surface2)) { g.FillPath(b, path); }
                    using (var p = new Pen(Theme.Border)) { g.DrawPath(p, path); }
                    textColor = Theme.Text;
                }
                if (!Enabled)
                {
                    using (var dim = new SolidBrush(Color.FromArgb(140, Theme.Bg))) { g.FillPath(dim, path); }
                }
                Theme.DrawText(g, Text, Font, textColor, r, StringAlignment.Center, StringAlignment.Center, false);
            }
        }
    }

    // Thin rounded progress bar with the brand gradient.
    class ModernProgress : SmoothControl
    {
        double value;
        public double Value
        {
            get { return value; }
            set { this.value = Math.Max(0, Math.Min(1, value)); Invalidate(); }
        }
        public ModernProgress() { Height = Theme.S(8); }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            Theme.Begin(g);
            var r = new RectangleF(0, 0, LW - 1, LH - 1);
            using (var path = Theme.Round(r, LH / 2f))
            using (var b = new SolidBrush(Theme.Surface2)) { g.FillPath(b, path); }
            if (value > 0)
            {
                var f = new RectangleF(0, 0, Math.Max(LH, (float)((LW - 1) * value)), LH - 1);
                using (var path = Theme.Round(f, LH / 2f))
                using (var b = Theme.AccentBrush(new RectangleF(0, 0, LW, LH))) { g.FillPath(b, path); }
            }
        }
    }

    // A row for one tool: check box, name, description and size/state on the right.
    class ToolRow : SmoothControl
    {
        public bool Checked = true;
        public bool Locked;      // required tool: cannot be unticked
        public string Title, Sub, Right;
        public Color RightColor = Theme.Muted;
        bool hover;

        public ToolRow(string title, string sub, string right)
        {
            Title = title; Sub = sub; Right = right;
            Height = Theme.S(46);
            Cursor = Cursors.Hand;
        }

        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnClick(EventArgs e)
        {
            if (!Locked && Enabled) { Checked = !Checked; Invalidate(); }
            base.OnClick(e);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            var g = e.Graphics;
            Theme.Begin(g);
            var r = new RectangleF(0.5f, 0.5f, LW - 1.5f, LH - 1.5f);
            using (var path = Theme.Round(r, 9))
            {
                using (var b = new SolidBrush(hover && !Locked ? Color.FromArgb(42, 44, 49) : Theme.Surface)) { g.FillPath(b, path); }
                using (var p = new Pen(Theme.Border)) { g.DrawPath(p, path); }
            }

            // check box
            var box = new RectangleF(12, (LH - 18) / 2f, 18, 18);
            using (var bp = Theme.Round(box, 5))
            {
                if (Checked)
                {
                    using (var b = Locked ? (Brush)new SolidBrush(Color.FromArgb(90, 104, 140)) : Theme.AccentBrush(box)) { g.FillPath(b, bp); }
                    using (var pen = new Pen(Color.White, 2f))
                    {
                        pen.StartCap = pen.EndCap = System.Drawing.Drawing2D.LineCap.Round;
                        g.DrawLines(pen, new[] { new PointF(box.X + 4.5f, box.Y + 9.5f), new PointF(box.X + 7.8f, box.Y + 12.8f), new PointF(box.X + 13.5f, box.Y + 5.8f) });
                    }
                }
                else
                {
                    using (var p = new Pen(Color.FromArgb(110, 112, 120), 1.5f)) { g.DrawPath(p, bp); }
                }
            }

            float textX = 42;
            float rightW = 110;
            using (var f1 = Theme.Semibold(9.5f))
            using (var f2 = Theme.Font(8.5f))
            {
                Theme.DrawText(g, Title, f1, Theme.Text, new RectangleF(textX, 5, LW - textX - rightW, 20), StringAlignment.Near, StringAlignment.Near, false);
                Theme.DrawText(g, Sub, f2, Theme.Muted, new RectangleF(textX, 24, LW - textX - rightW, 20), StringAlignment.Near, StringAlignment.Near, false);
                Theme.DrawText(g, Right, f2, RightColor, new RectangleF(LW - rightW - 12, 0, rightW, LH), StringAlignment.Far, StringAlignment.Center, false);
            }
        }
    }
}
