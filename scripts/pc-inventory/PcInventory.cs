// Tiny launcher: runs the embedded Send-PcInventory.ps1 and reports the result.
// Built by build-exe.ps1, which fills in __ENDPOINT__ and __TOKEN__.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;

static class PcInventory
{
    const string Endpoint = "__ENDPOINT__";
    const string Token = "__TOKEN__";

    static int Main(string[] args)
    {
        bool quiet = Array.IndexOf(args, "--quiet") >= 0;
        string temp = Path.Combine(Path.GetTempPath(), "itams-" + Guid.NewGuid().ToString("N") + ".ps1");
        int code = 1;
        try
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Send-PcInventory.ps1"))
            using (var r = new StreamReader(s))
                File.WriteAllText(temp, r.ReadToEnd(), new System.Text.UTF8Encoding(true));

            var psi = new ProcessStartInfo("powershell.exe",
                "-NoProfile -ExecutionPolicy Bypass -File \"" + temp + "\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            psi.EnvironmentVariables["ITAMS_ENDPOINT"] = Endpoint;
            psi.EnvironmentVariables["ITAMS_TOKEN"] = Token;

            Console.WriteLine("Collecting PC information...");
            using (var p = Process.Start(psi))
            {
                string o = p.StandardOutput.ReadToEnd().Trim();
                string e = p.StandardError.ReadToEnd().Trim();
                p.WaitForExit();
                code = p.ExitCode;
                if (o.Length > 0) Console.WriteLine(o);
                if (code != 0) Console.Error.WriteLine("FAILED: " + (e.Length > 0 ? e : "exit code " + code));
            }
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("FAILED: " + ex.Message);
        }
        finally
        {
            try { File.Delete(temp); } catch { }
        }
        if (!quiet) { Console.WriteLine("\nPress any key to close..."); Console.ReadKey(true); }
        return code;
    }
}
