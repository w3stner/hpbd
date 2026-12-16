param(
    [string]$InputFile = "assets\images\sage-pixel.jpg",
    [string]$OutputFile = "assets\images\sage-pixel.png",
    [int]$Tolerance = 42,
    [int]$MinComponent = 600
)

Add-Type -AssemblyName System.Drawing

$code = @'
using System;
using System.Collections.Generic;
using System.Drawing;

public static class BgRemover
{
    public static void Process(string inputPath, string outputPath, int tolerance, int minComponent)
    {
        Bitmap bmp = new Bitmap(inputPath);
        int w = bmp.Width;
        int h = bmp.Height;

        int[] px = new int[w * h];
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
                px[y * w + x] = bmp.GetPixel(x, y).ToArgb();
        bmp.Dispose();

        long sr = 0, sg = 0, sb = 0;
        int count = 0;
        for (int x = 0; x < w; x++)
        {
            AddBorder(px[x], ref sr, ref sg, ref sb, ref count);
            AddBorder(px[(h - 1) * w + x], ref sr, ref sg, ref sb, ref count);
        }
        for (int y = 0; y < h; y++)
        {
            AddBorder(px[y * w], ref sr, ref sg, ref sb, ref count);
            AddBorder(px[y * w + w - 1], ref sr, ref sg, ref sb, ref count);
        }
        int br = (int)(sr / count);
        int bg = (int)(sg / count);
        int bb = (int)(sb / count);

        bool[] isBg = new bool[w * h];
        Stack<int> stack = new Stack<int>();

        for (int x = 0; x < w; x++)
        {
            Seed(px, isBg, stack, x, br, bg, bb, tolerance);
            Seed(px, isBg, stack, (h - 1) * w + x, br, bg, bb, tolerance);
        }
        for (int y = 0; y < h; y++)
        {
            Seed(px, isBg, stack, y * w, br, bg, bb, tolerance);
            Seed(px, isBg, stack, y * w + w - 1, br, bg, bb, tolerance);
        }

        int[] dx = { 1, -1, 0, 0 };
        int[] dy = { 0, 0, 1, -1 };

        while (stack.Count > 0)
        {
            int idx = stack.Pop();
            int x = idx % w;
            int y = idx / w;
            for (int k = 0; k < 4; k++)
            {
                int nx = x + dx[k];
                int ny = y + dy[k];
                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                int ni = ny * w + nx;
                if (isBg[ni]) continue;
                if (Dist(px[ni], br, bg, bb) <= tolerance)
                {
                    isBg[ni] = true;
                    stack.Push(ni);
                }
            }
        }

        int[] comp = new int[w * h];
        for (int i = 0; i < comp.Length; i++) comp[i] = -1;
        List<int> sizes = new List<int>();
        Queue<int> queue = new Queue<int>();

        for (int i = 0; i < px.Length; i++)
        {
            if (isBg[i] || comp[i] != -1) continue;
            int id = sizes.Count;
            int size = 0;
            queue.Enqueue(i);
            comp[i] = id;
            while (queue.Count > 0)
            {
                int idx = queue.Dequeue();
                size++;
                int x = idx % w;
                int y = idx / w;
                for (int k = 0; k < 4; k++)
                {
                    int nx = x + dx[k];
                    int ny = y + dy[k];
                    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                    int ni = ny * w + nx;
                    if (isBg[ni] || comp[ni] != -1) continue;
                    comp[ni] = id;
                    queue.Enqueue(ni);
                }
            }
            sizes.Add(size);
        }

        for (int i = 0; i < px.Length; i++)
        {
            if (isBg[i] || sizes[comp[i]] < minComponent)
                px[i] = 0;
            else
                px[i] = px[i] | unchecked((int)0xFF000000);
        }

        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++)
            for (int x = 0; x < w; x++)
            {
                Color c = Color.FromArgb(px[y * w + x]);
                if (c.A > 0)
                {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }

        if (maxX < 0) throw new Exception("Empty result: everything transparent.");

        int pad = 6;
        minX = Math.Max(0, minX - pad);
        minY = Math.Max(0, minY - pad);
        maxX = Math.Min(w - 1, maxX + pad);
        maxY = Math.Min(h - 1, maxY + pad);

        int nw = maxX - minX + 1;
        int nh = maxY - minY + 1;
        Bitmap outBmp = new Bitmap(nw, nh);
        for (int y = 0; y < nh; y++)
            for (int x = 0; x < nw; x++)
                outBmp.SetPixel(x, y, Color.FromArgb(px[(minY + y) * w + (minX + x)]));

        outBmp.Save(outputPath, System.Drawing.Imaging.ImageFormat.Png);
        outBmp.Dispose();
    }

    private static void AddBorder(int argb, ref long sr, ref long sg, ref long sb, ref int count)
    {
        Color c = Color.FromArgb(argb);
        sr += c.R; sg += c.G; sb += c.B; count++;
    }

    private static int Dist(int argb, int br, int bg, int bb)
    {
        Color c = Color.FromArgb(argb);
        int dr = Math.Abs(c.R - br);
        int dg = Math.Abs(c.G - bg);
        int db = Math.Abs(c.B - bb);
        int m = dr > dg ? dr : dg;
        return m > db ? m : db;
    }

    private static void Seed(int[] px, bool[] isBg, Stack<int> stack, int idx, int br, int bg, int bb, int tolerance)
    {
        if (isBg[idx]) return;
        if (Dist(px[idx], br, bg, bb) <= tolerance)
        {
            isBg[idx] = true;
            stack.Push(idx);
        }
    }
}
'@

Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing

$inputPath = Join-Path $PSScriptRoot $InputFile
$outputPath = Join-Path $PSScriptRoot $OutputFile
[BgRemover]::Process($inputPath, $outputPath, $Tolerance, $MinComponent)
Write-Host "OK: $outputPath"
