// pi-web-win98 launcher
//
// One click: starts the Windows 98 build of Pi Web and opens the browser.
//
// It calls the same guardian script the scheduled tasks call, so the two
// paths cannot drift apart, and it opens the browser only once the server
// answers. Running it twice is harmless: the guardian sees the port is
// busy and does nothing.
//
// Build:
//   powershell -NoProfile -Command "& 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' -nologo -target:winexe -out:PiWeb98.exe PiWeb98.cs"

using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

internal static class PiWeb98
{
    private const string InstallDir = @"P:\Github\Tool\pi-web-win98";
    private const string ScriptPath = @"P:\Github\Tool\scripts\start-piweb-win98.ps1";
    private const string NodePath = @"P:\Program Files\nodejs\node.exe";
    private const string PasswordFile = @"C:\Users\faixi\Desktop\pi-web-password.txt";
    private const int Port = 30144;

    [STAThread]
    private static int Main()
    {
        try
        {
            // Already up? Then just show it.
            if (IsListening(Port))
            {
                OpenBrowser();
                return 0;
            }

            if (!File.Exists(ScriptPath))
            {
                ShowError("找不到啟動腳本：\n" + ScriptPath);
                return 1;
            }

            // The guardian reads the password and the allowed hosts, starts the
            // server detached and waits for it to answer. Run it hidden: it
            // would otherwise flash a console window.
            var psi = new ProcessStartInfo
            {
                FileName = "powershell.exe",
                Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"" + ScriptPath + "\"",
                UseShellExecute = false,
                CreateNoWindow = true,
            };
            using (var guard = Process.Start(psi))
            {
                if (guard == null)
                {
                    ShowError("無法啟動守護腳本。");
                    return 1;
                }

                // The script waits for the server itself; this is the outer
                // bound on that wait.
                if (!guard.WaitForExit(120000))
                {
                    try { guard.Kill(); } catch { }
                    ShowError("啟動逾時。請看日誌：\n" + Path.Combine(InstallDir, "logs"));
                    return 1;
                }
            }

            if (IsListening(Port))
            {
                OpenBrowser();
                return 0;
            }

            ShowError("服務沒有起來。請看日誌：\n" + Path.Combine(InstallDir, "logs"));
            return 1;
        }
        catch (Exception error)
        {
            ShowError("啟動失敗：" + error.Message);
            return 1;
        }
    }

    private static bool IsListening(int port)
    {
        try
        {
            var probe = new TcpClient();
            var connected = probe.BeginConnect(IPAddress.Loopback, port, null, null);
            if (!connected.AsyncWaitHandle.WaitOne(700)) return false;
            probe.EndConnect(connected);
            probe.Close();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static void OpenBrowser()
    {
        try
        {
            Process.Start(new ProcessStartInfo
            {
                FileName = "http://127.0.0.1:" + Port,
                UseShellExecute = true,
            });
        }
        catch
        {
            // A browser that refuses to open is not a reason to fail the launch.
        }
    }

    private static void ShowError(string message)
    {
        try
        {
            System.Windows.Forms.MessageBox.Show(
                message,
                "Pi Web 98",
                System.Windows.Forms.MessageBoxButtons.OK,
                System.Windows.Forms.MessageBoxIcon.Error);
        }
        catch
        {
            Console.Error.WriteLine(message);
        }
    }
}
