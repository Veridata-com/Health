"""
Checks each relative risk in evidence.csv against the open full text of its
paper (PubMed Central, BioC JSON). Prints one line per row: id, PMC id and
found, found in table cells, NOT FOUND or not checked.

Usage: python3 scripts/verify-evidence.py [cache-dir]
Full texts are cached in cache-dir (default .cache/verify-evidence).
Behind a proxy, Python reads HTTPS_PROXY from the environment.
"""
import csv,json,re,urllib.request,urllib.error,urllib.parse,sys,os,time
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'.cache','verify-evidence')
os.makedirs(CACHE,exist_ok=True)
rows=list(csv.DictReader(open(os.path.join(ROOT,'packages','evidence','evidence.csv'))))
def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r: return r.read().decode('utf-8','replace')
        except urllib.error.HTTPError as e:
            if e.code==429: time.sleep(3*(i+1)); continue
            raise
    raise RuntimeError('rate limited')
def pmc_for(doi):
    q=urllib.parse.quote(doi+'[doi]')
    ids=json.loads(get(f'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term={q}&retmode=json'))['esearchresult']['idlist']
    if not ids: return None
    d=json.loads(get(f'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/elink.fcgi?dbfrom=pubmed&db=pmc&linkname=pubmed_pmc&retmode=json&id={ids[0]}'))
    l=[x['links'] for ls in d['linksets'] for x in ls.get('linksetdbs',[])]
    return l[0][0] if l else None
def text_for(pmc):
    f=os.path.join(CACHE,f'PMC{pmc}.txt')
    if os.path.exists(f): return open(f).read()
    d=json.loads(get(f'https://www.ncbi.nlm.nih.gov/research/bionlp/RESTful/pmcoa.cgi/BioC_json/PMC{pmc}/unicode'))
    t='\n'.join(p.get('text','') for p in d[0]['documents'][0]['passages'])
    open(f,'w').write(t); return t
def norm(t):
    t=t.replace('·','.').replace(' ',' ').replace(' ',' ')
    t=re.sub(r'[–—−‐-]',  '-', t)
    return t
def fmt_variants(x):
    x=float(x); out=set()
    for d in (1,2,3):
        s=f'{x:.{d}f}'; out.add(s)
    out.add(str(x)); out.add(str(x).rstrip('0').rstrip('.'))
    return out
results={}
for doi in sorted(set(r['doi'] for r in rows if r['doi'].startswith('https://doi.org/'))):
    pmc=pmc_for(doi[len('https://doi.org/'):]); time.sleep(1.5)
    if not pmc: results[doi]=('no PMC',None); continue
    try: t=norm(text_for(pmc))
    except Exception as e: results[doi]=('fetch failed '+str(e),None); continue
    results[doi]=('PMC'+pmc,t)
report=[]
for r in rows:
    st,t=results.get(r['doi'],('n/a',None))
    if t is None or r['relative_risk']=='' : report.append((r['id'],st,'not checked')); continue
    ok=False
    for a in fmt_variants(r['relative_risk']):
        for b in fmt_variants(r['interval_low']) if r['interval_low'] else ['']:
            for c in fmt_variants(r['interval_high']) if r['interval_high'] else ['']:
                pat=re.escape(a)+r'\s*[\(\[]\s*(?:95% CI:?\s*)?'+re.escape(b)+r'\s*(?:-|to|,)\s*'+re.escape(c)
                if re.search(pat,t): ok=True;break
                # Tables put the estimate and its interval in separate cells.
                if b and re.search(r'(?<![\d.])'+re.escape(a)+r'(?![\d])',t) and re.search(r'(?<![\d.])'+re.escape(b)+r'\s*-\s*'+re.escape(c)+r'(?![\d])',t): ok='cells';break
            if ok:break
        if ok:break
    report.append((r['id'],st,('found in table cells' if ok=='cells' else 'found') if ok else 'NOT FOUND'))
for x in report: print(*x, sep='\t')
