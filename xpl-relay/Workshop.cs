using System; using System.Windows.Forms; using System.Drawing; using System.IO; using System.Linq;
class Workshop{
[STAThread] static void Main(){
var f=new Form{Text="XPL Relay  /  Werkstatt",ClientSize=new Size(970,720),StartPosition=FormStartPosition.CenterScreen};
var t=new RichTextBox{ReadOnly=true,Dock=DockStyle.Fill,Font=new Font("Consolas",12),ForeColor=Color.Aquamarine,BackColor=Color.FromArgb(12,18,28)};
f.Controls.Add(t);var timer=new Timer{Interval=450}; DateTime last=DateTime.MinValue;
timer.Tick+=delegate{try{var file=new DirectoryInfo(Application.StartupPath).GetFiles("Relay*").Where(x=>x.Extension==".cs"||x.Extension==".py").OrderByDescending(x=>x.LastWriteTimeUtc).First();
if(last!=file.LastWriteTimeUtc){t.Text="  XPL   /   RELAY     +     LIVE     /     "+file.Name+"\n\n"+File.ReadAllText(file.FullName);last=file.LastWriteTimeUtc;t.SelectionStart=t.TextLength;t.ScrollToCaret();}}catch(IOException){}};
timer.Start();Application.Run(f);}}
