"""Local end-screen recognition. No frames are retained."""
import re
import unicodedata
import time

LABELS={'survived':'Überlebt','death':'Gefallen','mia':'Vermisst · MIA'}

def has_title(lines):
    return bool(re.search(r'\bra[i1l]d[\W_]*(?:ended|beendet|zu ende|endete|abgeschlossen)\b',' '.join(lines),re.I))

def classify(lines):
    text=' '.join(lines).lower()
    text=unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode()
    text=' '+re.sub('[^a-z]+',' ',text).strip()+' '
    if not has_title(lines):return
    if re.search(r' (run through|durchgerannt|durchgelaufen|left the action|deserter) ',text):return
    hits=[k for k,p in (
        ('survived','survived|uberlebt|ueberlebt'),
        ('death','killed in action|kia|im kampf getotet|gefallen|im einsatz getotet'),
        ('mia','missing in action|mia|vermisst|zeit abgelaufen')
    ) if re.search(' ('+p+') ',text)]
    if len(hits)==1:return hits[0]

class Detector:
    def __init__(self):
        self.title_seen=None
        self.live=False
        self.done=False
        self.until=self.next=0
        self.last=None
        self.evidence=False
    def poll(self,raid,now,read):
        if raid and not self.live:
            self.title_seen=None
            self.done=False
            self.evidence=False
            self.next=now+3
            self.last=None
        if self.live and not raid:
            self.until=now+90
            self.next=now
        self.live=raid
        if self.done or (not raid and now>=self.until) or now<self.next:return
        lines=read()
        kind=classify(lines)
        if has_title(lines):self.title_seen=time.time()
        if kind or re.search(r'run through|durchgerannt|left the action|survived|killed in action|missing in action', ' '.join(lines),re.I):
            self.evidence=True
        # Confirm on a separate frame. A loading screen or disconnect is never a verdict.
        self.next=now+(.32 if kind or has_title(lines) else 1.05 if raid else .7 if self.until-now>78 else 1.5)
        if kind and self.last==kind and now-self.seen<4:
            self.done=True
            return kind
        self.last=kind
        self.seen=now

class Deadline:
    """A visual cue only. Never infer a journal outcome from elapsed time."""
    def __init__(self):
        self.samples=[]
        self.pending=None
    def observe(self,at,seconds):
        if not 0<=seconds<=60:return
        if self.samples and at<=self.samples[-1][0]:return
        self.samples=(self.samples+[(at,seconds)])[-6:]
    def ended(self,now):
        if len(self.samples)<2:return
        at,sec=self.samples[-1]
        deadline=at+sec
        if sec>25 or not 0<=now-deadline<=14:return
        if any(2<=at-a<=30 and s>sec and abs(a+s-deadline)<=2 for a,s in self.samples[:-1]):
            self.pending=now+4
    def due(self,now,blocked):
        if blocked:self.pending=None
        if self.pending is None or now<self.pending:return False
        t=self.pending
        self.pending=None
        return now-t<4
