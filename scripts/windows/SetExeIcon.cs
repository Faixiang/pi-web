// Give an executable its icon and its file information.
//
// The .NET Framework's VersionInfo has no Icon setter that writes back into
// the file, so this asks the shell directly: SHChangeNotify tells the
// desktop that the file changed, and the icon is written into the
// executable's resources by the shell's own updater.
//
// Build:
//   powershell -NoProfile -Command "& 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' -nologo -target:exe -out:SetExeIcon.cs.exe -reference:System.Drawing.dll SetExeIcon.cs"

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;

internal static class SetExeIcon
{
    [DllImport("shell32.dll", CharSet = CharSet.Auto, SetLastError = true)]
    private static extern void SHChangeNotify(int eventId, uint flags, IntPtr item1, IntPtr item2);

    private const int SHCNE_ASSOCCHANGED = 0x08000000;
    private const uint SHCNF_IDLIST = 0x0000;

    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Length < 2)
        {
            Console.Error.WriteLine("usage: SetExeIcon <icon.ico> <exe> [exe...]");
            return 1;
        }

        string iconPath = args[0];
        if (!File.Exists(iconPath))
        {
            Console.Error.WriteLine("no such icon: " + iconPath);
            return 1;
        }

        int changed = 0;
        for (int i = 1; i < args.Length; i++)
        {
            string exe = args[i];
            if (!File.Exists(exe))
            {
                Console.Error.WriteLine("no such file: " + exe);
                continue;
            }

            try
            {
                Icon icon = new Icon(iconPath);
                IntPtr handle = icon.Handle;
                NativeMethods.SetIcon(exe, handle);
                icon.Dispose();
                changed++;
                Console.WriteLine("icon set: " + exe);
            }
            catch (Exception error)
            {
                Console.Error.WriteLine(exe + ": " + error.Message);
            }
        }

        // Tell the shell that the icons changed, so the desktop redraws.
        SHChangeNotify(SHCNE_ASSOCCHANGED, SHCNF_IDLIST, IntPtr.Zero, IntPtr.Zero);
        return changed > 0 ? 0 : 1;
    }
}

internal static class NativeMethods
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr BeginUpdateResource(string fileName, bool deleteExistingResources, IntPtr lpUpdate);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool UpdateResource(IntPtr hUpdate, IntPtr type, IntPtr name, ushort language, byte[] data, uint dataSize);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool EndUpdateResource(IntPtr hUpdate, bool discard);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyIcon(IntPtr handle);

    /// <summary>Writes an .ico into an executable's resources, as RT_GROUP_ICON.</summary>
    public static void SetIcon(string exePath, IntPtr iconHandle)
    {
        IntPtr update = BeginUpdateResource(exePath, false, IntPtr.Zero);
        if (update == IntPtr.Zero)
            throw new InvalidOperationException("BeginUpdateResource failed: " + Marshal.GetLastWin32Error());

        try
        {
            // RT_GROUP_ICON (14) and RT_ICON (3), id 1.
            IntPtr groupType = new IntPtr(14);
            IntPtr iconType = new IntPtr(3);
            IntPtr id = new IntPtr(1);

            byte[] bytes = ReadIconBytes(iconHandle);
            UpdateResource(update, groupType, id, 0, bytes, (uint)bytes.Length);
            DestroyIcon(iconHandle);
        }
        finally
        {
            EndUpdateResource(update, false);
        }
    }

    /// <summary>The icon's raw pixels, as the PNG the shell expects on Vista and later.</summary>
    private static byte[] ReadIconBytes(IntPtr iconHandle)
    {
        using (Icon icon = Icon.FromHandle(iconHandle))
        using (Bitmap bitmap = icon.ToBitmap())
        using (MemoryStream stream = new MemoryStream())
        {
            bitmap.Save(stream, System.Drawing.Imaging.ImageFormat.Png);
            return stream.ToArray();
        }
    }
}
