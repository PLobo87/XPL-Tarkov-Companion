using System;
using System.Windows.Forms;
using System.Drawing;
using System.Threading;
using System.Runtime.InteropServices;
using System.IO.Pipes;
using System.IO;
using System.Diagnostics;

// XPL Relay • Mausgesten im eigenen Testfeld
partial class Relay : Form {
    TestPanel field = new TestPanel();
    Label status = new Label();
    Button stop = new Button();
    Point start = new Point(112,105), target = new Point(570,105);
    bool running, stopped, pressed, passed;
    Stopwatch clock = new Stopwatch();

    // Nur das Testfeld empfängt die Eingaben. Keine globalen Maustasten.
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr window,int msg,IntPtr flags,IntPtr position);
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer{Interval=16};
    string mode="";
    Point token;
    int hold;
    long mouseDown;
    bool ctrl;
    Color mint=Color.FromArgb(91,235,198);
    Button Add(string title,int x,int width,Action run){
        var b=new Button{Text=title,Bounds=new Rectangle(x,342,width,44),
            BackColor=Color.FromArgb(33,53,74),FlatStyle=FlatStyle.Flat,ForeColor=Color.White};
        b.FlatAppearance.BorderSize=0;
        b.Click+=delegate{run();}; Controls.Add(b);return b;
    }
    Relay(){
        Text="XPL Relay  /  Gestenlabor";
        StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(740,468);
        Font=new Font("Segoe UI",11); BackColor=Color.FromArgb(12,18,28);
        FormBorderStyle=FormBorderStyle.FixedSingle; MaximizeBox=false; KeyPreview=true;
        Controls.Add(new Label{Text="XPL   /   RELAY",ForeColor=mint,Font=new Font("Segoe UI",18,FontStyle.Bold),Bounds=new Rectangle(24,16,310,42)});
        Controls.Add(new Label{Text="GESTENLABOR     •     NUR DIESES FELD",ForeColor=Color.LightSteelBlue,Bounds=new Rectangle(365,26,360,32)});
        field.Bounds=new Rectangle(26,82,688,222);
        field.BackColor=Color.FromArgb(22,35,53); Controls.Add(field);
        token=start;
        field.Paint+=delegate(object sender,PaintEventArgs e){
            var g=e.Graphics;g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            g.DrawLine(Pens.SlateGray,112,105,570,105);
            g.DrawEllipse(Pens.LightSlateGray,69,62,86,86);
            g.DrawEllipse(Pens.Aquamarine,527,62,86,86);
            g.FillEllipse(pressed?Brushes.Gold:Brushes.Aquamarine,token.X-24,token.Y-24,48,48);
            g.DrawString("START",Font,Brushes.White,85,165);
            g.DrawString("ZIEL",Font,Brushes.White,551,165);
        };
        Add("Halten  ·  2 s",26,143,delegate{Begin("hold",2000);});
        Add("Ziehen",179,115,delegate{Begin("drag",600);});
        Add("Strg + Klick",304,142,delegate{Begin("ctrl",100);});
        Add("Reset",456,92,delegate{if(!running){Disarm();stopped=false;token=start;field.Invalidate();status.Text="Bereit";}});
        stop=Add("STOPP   ·   Esc",558,156,Abort);
        stop.BackColor=Color.FromArgb(157,43,64);
        status.Bounds=new Rectangle(26,407,690,50);status.ForeColor=mint;
        status.Text="Bereit   /   Test starten oder den Punkt selbst ziehen"; Controls.Add(status);
        KeyDown+=delegate(object s,KeyEventArgs e){if(e.KeyCode==Keys.Escape)Abort();};
        Deactivate+=delegate{if(running||pressed)Abort();};
        FormClosing+=delegate{Abort();};
        timer.Tick+=delegate{Step();};
        field.MouseDown+=Down;field.MouseUp+=Up;
        field.MouseMove+=delegate(object s,MouseEventArgs e){if(pressed){token=e.Location;field.Invalidate();}};
        SetupTransfer(); Shown+=delegate{new Thread(Listen){IsBackground=true}.Start();};
    }

    // Die Messung beginnt beim tatsächlich empfangenen MouseDown.
    class TestPanel : Panel {
        public bool controlFlag;
        public TestPanel(){DoubleBuffered=true;}
        protected override void WndProc(ref Message m){
            if(m.Msg==513)controlFlag=(m.WParam.ToInt64()&8)!=0;
            base.WndProc(ref m);
        }
    }
    bool Near(Point p,Point q){return Math.Abs(p.X-q.X)<44&&Math.Abs(p.Y-q.Y)<44;}
    void Down(object sender,MouseEventArgs e){
        if(stopped||e.Button!=MouseButtons.Left||!Near(e.Location,start))return;
        pressed=true;ctrl=field.controlFlag;mouseDown=Stopwatch.GetTimestamp();
        token=start;field.Invalidate();
    }
    void Up(object sender,MouseEventArgs e){
        if(!pressed)return;
        pressed=false;
        long ms=(Stopwatch.GetTimestamp()-mouseDown)*1000/Stopwatch.Frequency;
        bool arrived=Near(e.Location,target);
        passed=!running||(mode=="drag"?arrived:mode=="ctrl"?ctrl:ms>=hold-25);
        token=arrived?target:start;field.Invalidate();
        status.Text=(passed?"OK":"Prüfen")+"   /   "+ms+" ms   /   "+(ctrl?"Strg + Klick":arrived?"Ziel erreicht":"Losgelassen");
        running=false;timer.Stop();
    }
    void Abort(){
        Disarm();timer.Stop();running=false;pressed=false;stopped=true;field.Capture=false;
        token=start;field.Invalidate();status.Text="Gestoppt   /   Mit Reset wieder freigeben";
    }
    void Mouse(int message,Point p,int flags){
        SendMessage(field.Handle,message,(IntPtr)flags,(IntPtr)((p.Y<<16)|p.X));
    }
    string Begin(string action,int duration){
        if(armed||stopped||pressed||running||ActiveForm!=this)return "Gesperrt, beschäftigt oder Fenster im Hintergrund";
        mode=action;hold=duration;running=true;passed=false;token=start;
        status.Text="Test läuft   /   Esc stoppt";clock.Restart();
        Mouse(513,start,action=="ctrl"?9:1);
        if(!pressed){Abort();return "Kein Tastendruck empfangen";}
        timer.Start();return "Gestartet";
    }
    void Step(){
        if(!running)return;
        if(ActiveForm!=this){Abort();return;}
        long elapsed=clock.ElapsedMilliseconds;
        if(elapsed<hold)return;
        if(mode=="drag"&&elapsed<hold+850){
            Mouse(512,new Point(start.X+(int)((target.X-start.X)*(elapsed-hold)/850),start.Y),1);return;
        }
        Mouse(514,mode=="drag"?target:start,mode=="ctrl"?8:0);
        if(running)Abort();
    }

    // Die lokale Verbindung erlaubt genau fünf Befehle und nur das eigene Konto.
    string Command(string request){
        if(request=="status")return status.Text;
        if(request=="stop"){Abort();return "Gestoppt";}
        string[] args=request.Split(' ');int ms;
        if(args.Length!=2||!int.TryParse(args[1],out ms)||ms<50||ms>4000||
          (args[0]!="hold"&&args[0]!="drag"&&args[0]!="ctrl"))return "Ungültig";
        return Begin(args[0],ms);
    }
    void Listen(){
        var acl=new PipeSecurity();
        acl.SetAccessRuleProtection(true,false);
        acl.AddAccessRule(new PipeAccessRule(System.Security.Principal.WindowsIdentity.GetCurrent().User,
            PipeAccessRights.FullControl,System.Security.AccessControl.AccessControlType.Allow));
        while(!IsDisposed){
            try{
                using(var pipe=new NamedPipeServerStream("XPLRelayLab1",PipeDirection.InOut,1,PipeTransmissionMode.Byte,PipeOptions.Asynchronous,512,512,acl)){
                    pipe.WaitForConnection();
                    byte[] bytes=new byte[64];
                    var read=pipe.BeginRead(bytes,0,bytes.Length,null,null);
                    if(!read.AsyncWaitHandle.WaitOne(1500))continue;
                    string request=System.Text.Encoding.ASCII.GetString(bytes,0,pipe.EndRead(read));
                    string answer=(string)Invoke(new Func<string>(()=>Command(request)));
                    var result=System.Text.Encoding.UTF8.GetBytes(answer);
                    pipe.Write(result,0,result.Length);
                }
            }catch(IOException){Thread.Sleep(100);}catch(InvalidOperationException){return;}
        }
    }
    [STAThread] static void Main(){
        bool first;
        using(var mutex=new Mutex(true,"Local\\XPLRelayLab1",out first)){
            if(!first)return;
            SetProcessDPIAware(); Application.EnableVisualStyles(); Application.Run(new Relay());
        }
    }
}


