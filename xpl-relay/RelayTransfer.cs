using System;
using System.Runtime.InteropServices;
using System.Diagnostics;
using System.Windows.Forms;
using System.Drawing;

partial class Relay {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr w,int id,uint mod,uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr w,int id);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point pt);
    [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr w,ref Point pt);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr w,out RECT rect);
    [StructLayout(LayoutKind.Sequential)] struct RECT {public int l,t,r,b;}
    [StructLayout(LayoutKind.Sequential)] struct MouseData { public int x,y,data;public uint flags,time;public UIntPtr info; }
    [StructLayout(LayoutKind.Sequential)] struct Key {public ushort vk,scan;public uint flags,time;public UIntPtr info;}
    [StructLayout(LayoutKind.Explicit)] struct Payload {
        [FieldOffset(0)] public MouseData mouse;
        [FieldOffset(0)] public Key key;
    }
    [StructLayout(LayoutKind.Sequential)] struct Input { public uint type; public Payload payload; }
    [DllImport("user32.dll")] static extern uint SendInput(uint count,Input[] inputs,int size);
    static Input Ctrl(bool up){var i=new Input();i.type=1;i.payload.key.vk=0xA2;i.payload.key.flags=up?2u:0u;return i;}
    static Input LeftInput(bool up){var i=new Input();i.payload.mouse.flags=up?4u:2u;return i;}
    readonly System.Windows.Forms.Timer expiry=new System.Windows.Forms.Timer{Interval=30000};
    bool armed;
    void Disarm(){
        expiry.Stop();
        if(armed){UnregisterHotKey(Handle,41);UnregisterHotKey(Handle,42);}
        armed=false;
    }
    string Arm(){
        if(stopped||running||pressed||armed||ActiveForm!=this)return "Nicht bereit";
        armed=RegisterHotKey(Handle,41,0x4000,0x77);
        if(!armed||!RegisterHotKey(Handle,42,0x4000,0x1B)){Disarm();return "F8 oder Esc belegt";}
        expiry.Start();return "30 s  /  Quelle "+source.X+", "+source.Y+" prüfen. F8 einmalig · Esc abbr.";
    }
    protected override void WndProc(ref Message m){
        if(m.Msg==0x0312 && armed){
            Disarm();
            if(m.WParam.ToInt32()==42){Abort();return;}
            if(m.WParam.ToInt32()==41){status.Text=Transfer();return;}
        }
        base.WndProc(ref m);
    }
    bool movePocket;
    Point source, slotTarget;
    void Prepare(string label, int y, Point startAt, Point endAt){
        Add(label,26,688,delegate{
            if(armed)return;
            source=startAt; slotTarget=endAt; movePocket=!slotTarget.IsEmpty;
            status.Text=Arm();
        }).Top=y;
    }
    string MovePocket(IntPtr w,Point origin){
        Point here=Cursor.Position;
        int size=Marshal.SizeOf(typeof(Input));
        if(SendInput(1,new[]{LeftInput(false)},size)!=1)return "Keine Eingabe";
        try{
            System.Threading.Thread.Sleep(145);
            Point last=here;
            for(int k=1;k<=26;k++){
                if(GetForegroundWindow()!=w||GetAsyncKeyState(27)<0||Cursor.Position!=last)
                    return "Abbruch / Fokus, Esc oder Bewegung";
                var next=new Point(here.X+(slotTarget.X-origin.X)*k/26,here.Y+(slotTarget.Y-origin.Y)*k/26);
                if(WindowFromPoint(next)!=w)return "Abbruch / Fenstergrenze";
                Cursor.Position=next;last=next;
                System.Threading.Thread.Sleep(16);
            }
            System.Threading.Thread.Sleep(95);
            return "Ziehversuch beendet   /   Tasche im Spiel prüfen";
        }finally{SendInput(1,new[]{LeftInput(true)},size);}
    }
    string Transfer(){
        IntPtr w=GetForegroundWindow();Point p=Cursor.Position;RECT r;
        if(stopped||w==IntPtr.Zero||WindowFromPoint(p)!=w||
           !GetClientRect(w,out r)||r.r!=3440||r.b!=1440||!ScreenToClient(w,ref p)||
           Math.Abs(p.X-source.X)>24||Math.Abs(p.Y-source.Y)>24)return "Abbruch / Fenster oder Mausposition";
        bool game=false;
        foreach(var proc in Process.GetProcessesByName("EscapeFromTarkov")){
            using(proc){if(proc.MainWindowHandle==w)game=true;}
        }
        if(!game||Control.ModifierKeys!=Keys.None||Control.MouseButtons!=MouseButtons.None||
           GetForegroundWindow()!=w)return "Abbruch / Fokus oder Eingabe";
        Point now=Cursor.Position;
        if(WindowFromPoint(now)!=w||!ScreenToClient(w,ref now)||now!=p)return "Abbruch / Bewegung";
        int size=Marshal.SizeOf(typeof(Input));
        if(movePocket)return MovePocket(w,p);
        bool down=false;
        if(SendInput(1,new[]{Ctrl(false)},size)!=1)return "Strg nicht angenommen";
        try{
            System.Threading.Thread.Sleep(160);
            now=Cursor.Position;
            if(GetForegroundWindow()!=w||WindowFromPoint(now)!=w||!ScreenToClient(w,ref now)||now!=p||GetAsyncKeyState(27)<0)return "Abbruch vor Klick";
            down=SendInput(1,new[]{LeftInput(false)},size)==1;
            if(!down)return "Klick nicht angenommen";
            System.Threading.Thread.Sleep(95);
            down=SendInput(1,new[]{LeftInput(true)},size)!=1;
            System.Threading.Thread.Sleep(110);
        }finally{
            if(down)SendInput(1,new[]{LeftInput(true)},size);
            SendInput(1,new[]{Ctrl(true)},size);
        }
        return "Strg + Klick zeitversetzt gesendet   /   Tasche prüfen";
    }
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    void SetupTransfer(){

        ClientSize=new Size(740,696);
        Prepare("CAT aus Lager   ·   Strg-Klick",464,new Point(2169,475),Point.Empty);
        Prepare("Ohne Weste   ·   CAT von Tasche 1 nach 4",519,new Point(1356,493),new Point(1637,493));
        Prepare("MMAC   ·   Alu-Schiene in Tasche 1",574,new Point(2923,307),new Point(1356,676));
        Prepare("MMAC   ·   Analgin in Tasche 2 unten",629,new Point(2420,222),new Point(1451,761));
        expiry.Tick+=delegate{Disarm();status.Text="Zeit abgelaufen / keine Eingabe";};
    }
}






