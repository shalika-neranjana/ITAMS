// NIPO ITAMS PC inventory agent: runs the embedded Send-PcInventory.ps1 and presents
// its progress and result in the console. Built by build-exe.ps1, which fills in
// __ENDPOINT__ and __TOKEN__. Written in C# 5 (the compiler built into Windows).
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

static class PcInventory
{
    const string Endpoint = "__ENDPOINT__";
    const string Token = "__TOKEN__";
    const int Width = 72;       // width of the divider lines
    const int LabelWidth = 18;  // width of the label column

    static readonly object Gate = new object();
    static readonly Queue<string> Lines = new Queue<string>();

    static void Put(string text, ConsoleColor color)
    {
        Console.ForegroundColor = color;
        Console.Write(text);
        Console.ResetColor();
    }

    static void PutLine(string text, ConsoleColor color) { Put(text + "\n", color); }

    static string Fit(string s, int max)
    {
        s = (s ?? "").Replace("\r", " ").Replace("\n", " ");
        return s.Length <= max ? s : s.Substring(0, max - 3) + "...";
    }

    static void Rule(ConsoleColor color)
    {
        PutLine("  " + new string('─', Width), color);
    }

    static void Header()
    {
        Console.WriteLine();
        Put("  NIPO ITAMS", ConsoleColor.White);
        PutLine("  |  PC Inventory Agent", ConsoleColor.Gray);
        PutLine("  National Intellectual Property Office", ConsoleColor.DarkGray);
        Rule(ConsoleColor.DarkGray);
        Console.WriteLine();
    }

    static void Section(string title)
    {
        PutLine("  " + title.ToUpperInvariant(), ConsoleColor.Cyan);
        Rule(ConsoleColor.DarkGray);
    }

    static void Row(string label, string value, ConsoleColor color)
    {
        if (string.IsNullOrEmpty(value)) value = "-";
        Put("  " + label.PadRight(LabelWidth), ConsoleColor.DarkGray);
        PutLine(Fit(value, Width - LabelWidth), color);
    }

    // "[ OK ]", "[FAIL]" or a spinner in the same fixed-width marker.
    static void Marker(string text, ConsoleColor color)
    {
        Put("  [", ConsoleColor.DarkGray);
        Put(text, color);
        Put("]", ConsoleColor.DarkGray);
    }

    static string Str(Dictionary<string, object> d, string key)
    {
        object v;
        if (d == null || !d.TryGetValue(key, out v) || v == null) return "";
        var list = v as IEnumerable;
        if (list != null && !(v is string))
        {
            var parts = new List<string>();
            foreach (object o in list) parts.Add(Convert.ToString(o));
            return string.Join(", ", parts.ToArray());
        }
        return Convert.ToString(v);
    }

    static Dictionary<string, object> Json(string text)
    {
        try { return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(text); }
        catch { return null; }
    }

    static int Main(string[] args)
    {
        bool quiet = Array.IndexOf(args, "--quiet") >= 0;
        try { Console.OutputEncoding = new UTF8Encoding(false); } catch { }
        try { Console.Title = "NIPO ITAMS - PC Inventory Agent"; } catch { }

        Header();

        string temp = Path.Combine(Path.GetTempPath(), "itams-" + Guid.NewGuid().ToString("N") + ".ps1");
        int code = 1;
        string error = null;
        Dictionary<string, object> summary = null, result = null;
        var started = DateTime.Now;

        try
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Send-PcInventory.ps1"))
            using (var r = new StreamReader(s))
                File.WriteAllText(temp, r.ReadToEnd(), new UTF8Encoding(true));

            var psi = new ProcessStartInfo("powershell.exe",
                "-NoProfile -ExecutionPolicy Bypass -File \"" + temp + "\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
            };
            psi.EnvironmentVariables["ITAMS_ENDPOINT"] = Endpoint;
            psi.EnvironmentVariables["ITAMS_TOKEN"] = Token;
            psi.EnvironmentVariables["ITAMS_EXE"] = "1";

            var err = new StringBuilder();
            using (var p = new Process { StartInfo = psi })
            {
                p.OutputDataReceived += delegate(object o, DataReceivedEventArgs e)
                {
                    if (e.Data != null) lock (Gate) Lines.Enqueue(e.Data);
                };
                p.ErrorDataReceived += delegate(object o, DataReceivedEventArgs e)
                {
                    if (e.Data != null) err.AppendLine(e.Data);
                };

                Section("Progress");
                p.Start();
                p.BeginOutputReadLine();
                p.BeginErrorReadLine();

                string step = null;
                int tick = 0;
                const string spin = "|/-\\";
                try { Console.CursorVisible = false; } catch { }

                Action<bool> finish = delegate(bool ok)
                {
                    if (step == null) return;
                    Put("\r", ConsoleColor.Gray);
                    Marker(ok ? " OK " : "FAIL", ok ? ConsoleColor.Green : ConsoleColor.Red);
                    Put("  " + step, ok ? ConsoleColor.Gray : ConsoleColor.Red);
                    PutLine(new string(' ', 10), ConsoleColor.Gray);
                    step = null;
                };

                while (true)
                {
                    string line = null;
                    lock (Gate) { if (Lines.Count > 0) line = Lines.Dequeue(); }
                    if (line != null)
                    {
                        if (line == "STEP:collect") { finish(true); step = "Collecting hardware and network details"; }
                        else if (line == "STEP:send") { finish(true); step = "Submitting inventory to ITAMS"; }
                        else if (line.StartsWith("SUMMARY:")) summary = Json(line.Substring(8));
                        else if (line.StartsWith("RESULT:")) result = Json(line.Substring(7));
                        continue;
                    }
                    if (p.HasExited)
                    {
                        p.WaitForExit(); // flush the async readers
                        lock (Gate) { if (Lines.Count > 0) continue; }
                        break;
                    }
                    if (step != null)
                    {
                        Put("\r", ConsoleColor.Gray);
                        Marker("  " + spin[tick++ % 4] + " ", ConsoleColor.Cyan);
                        Put("  " + step, ConsoleColor.Gray);
                    }
                    Thread.Sleep(90);
                }

                code = p.ExitCode;
                if (code != 0 || result == null) error = err.Length > 0 ? err.ToString().Trim() : "Exit code " + code;
                finish(error == null);
                try { Console.CursorVisible = true; } catch { }
            }
        }
        catch (Exception ex)
        {
            error = ex.Message;
        }
        finally
        {
            try { File.Delete(temp); } catch { }
        }

        Console.WriteLine();
        if (error != null)
        {
            Section("Result");
            Row("Status", "Synchronisation failed", ConsoleColor.Red);
            Row("Reason", Fit(error, 140), ConsoleColor.Gray);
            Row("Action", "Check the network connection and try again. If the problem continues, contact the IT unit.", ConsoleColor.Gray);
            if (code == 0) code = 1;
        }
        else
        {
            if (summary != null)
            {
                Section("System information");
                Row("Computer name", Str(summary, "hostname"), ConsoleColor.White);
                Row("Make and model", Str(summary, "device"), ConsoleColor.White);
                Row("Serial number", Str(summary, "serial"), ConsoleColor.White);
                Row("Processor", Str(summary, "processor"), ConsoleColor.White);
                Row("Memory", Str(summary, "ramGb") + " GB", ConsoleColor.White);
                Row("Storage", Str(summary, "storage"), ConsoleColor.White);
                Row("Operating system", Str(summary, "os"), ConsoleColor.White);
                Row("IP address", Str(summary, "ips"), ConsoleColor.White);
                Row("MAC address", Str(summary, "mac"), ConsoleColor.White);
                Console.WriteLine();
            }

            bool created = Str(result, "action") == "created";
            Section("ITAMS record");
            Row("Status", created ? "New asset registered" : "Existing record updated", ConsoleColor.Green);
            Row("Asset tag", Str(result, "assetTag"), ConsoleColor.White);
            Row("Asset ID", Str(result, "assetId"), ConsoleColor.White);
            Row("Current IP", Str(result, "ipAddresses"), ConsoleColor.White);
            Console.WriteLine();
            Rule(ConsoleColor.DarkGray);
            Put("  ", ConsoleColor.Gray);
            Put("Completed successfully", ConsoleColor.Green);
            PutLine("   " + (DateTime.Now - started).TotalSeconds.ToString("0.0") + " s   " + DateTime.Now.ToString("yyyy-MM-dd HH:mm"), ConsoleColor.DarkGray);
        }

        if (!quiet) { Console.WriteLine(); PutLine("  Press any key to close.", ConsoleColor.DarkGray); Console.ReadKey(true); }
        return code;
    }
}
