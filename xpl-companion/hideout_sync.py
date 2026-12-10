"""Only accept a station's own unambiguous heading during a local Hideout scan."""
import re
import unicodedata

def automatic(prefs,raid,busy):
    return not (raid or busy or prefs.get("sightPaused") or prefs.get("hideoutAuto") is False)

def active(prefs,now):
    key=str(prefs.get('hideoutRequest',''))
    return key if key.isascii() and key.isdigit() and len(key)==13 and 0<=now-int(key)/1000<1800 else ''

def norm(text):
    return ' '.join(re.findall(r'\w+',unicodedata.normalize('NFKC',text).casefold()))

def heading(lines,catalog):
    candidates=set()
    rows=[norm(line) for line in lines if line.strip()]
    for s in catalog.get('stations',[]):
        for label in {norm(s['en']),norm(s['de'])}:
            for i,row in enumerate(rows):
                if not row.startswith(label+' ') and row!=label:
                    continue
                value=row[len(label):].strip()
                if not value and i+1<len(rows):
                    value=rows[i+1]
                m=re.fullmatch(r'(?:(?:current|aktuelle) )?(?:level|lvl|stufe) ([0-6])',value)
                if m and int(m[1])<=len(s['levels']):
                    candidates.add((s['key'],int(m[1])))
                elif value in ('not constructed','not built','nicht gebaut','nicht errichtet'):
                    candidates.add((s['key'],0))
    return next(iter(candidates)) if len(candidates)==1 else None

class Reader:
    def __init__(self,catalog):
        self.catalog=catalog
        self.last=-10
        self.session=self.prior=None
        self.stamp=None
        self.next_check=0

    def reset(self):
        self.prior=self.stamp=None
        self.last=-10
        self.next_check=0

    def observe(self,gray,tick,ocr,cv):
        # Only the heading can establish a level. Re-read candidates on the
        # next distinct capture, skip expensive OCR on stable empty panels.
        if tick-self.last<(.30 if self.prior else .65):return None
        h,w=gray.shape
        top=gray[:round(h*.29),round(w*.52):]
        sample=cv.resize(top,(210,66),interpolation=cv.INTER_AREA)
        changed=self.stamp is None or (cv.absdiff(sample,self.stamp)>24).sum()>15
        if not changed and tick<self.next_check:return None
        if self.last+2.5<tick:self.prior=None
        self.last=tick
        self.stamp=sample
        result=heading(ocr(top),self.catalog)
        accepted=result if result and result==self.prior else None
        self.prior=result
        self.next_check=tick+(.30 if result and not accepted else 3.5)
        return accepted

    def scan(self,gray,tick,key,ocr):
        if self.session!=key:
            self.session,self.prior,self.last=key,None,-10
        if tick-self.last<.9:
            return None
        self.last=tick
        h,w=gray.shape
        # Inspect the top of the selected station panel only. Prerequisites and
        # upgrade buttons further down must never supply a station level.
        top=gray[:round(h*.29),round(w*.52):]
        result=heading(ocr(top),self.catalog)
        accepted=result if result==self.prior else None
        self.prior=result
        return accepted
