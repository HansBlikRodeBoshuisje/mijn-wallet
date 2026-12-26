"""Build the offline Wallet, verifying SHA-256 before extracting npm tarballs."""
from pathlib import Path
import hashlib, json, re, shutil, subprocess, tarfile, tempfile, sys

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'dist'
LOCK = ROOT / 'npm-sha256.json'
TESSERACT = 'tesseract.js@6.0.1'
CORE = ['tesseract-core', 'tesseract-core-simd', 'tesseract-core-lstm', 'tesseract-core-simd-lstm']
PACKS = {
    TESSERACT: ('ocr', {'dist/tesseract.min.js':'tesseract.min.js','dist/worker.min.js':'worker.min.js'}),
    'pdfjs-dist@4.10.38': ('pdf', {'build/pdf.mjs':'build/pdf.mjs','build/pdf.worker.mjs':'build/pdf.worker.mjs'}),
    '@zxing/browser@0.1.5': ('zxing', {'umd/zxing-browser.min.js':'zxing-browser.min.js'}),
    **{f'@tesseract.js-data/{lang}@1.0.0': ('ocr/lang', {f'4.0.0_best_int/{lang}.traineddata.gz':f'{lang}.traineddata.gz'}) for lang in ['eng','nld']}
}

def pack(spec, tmp):
    result = subprocess.run(['npm','pack',spec,'--ignore-scripts','--json','--pack-destination',str(tmp)],check=True,capture_output=True,text=True)
    filename = json.loads(result.stdout)[0]['filename']
    p = tmp / Path(filename).name
    return p, hashlib.sha256(p.read_bytes()).hexdigest()

def extract(p, spec, folder, mapping):
    dest = OUT/'vendor'/folder
    dest.mkdir(parents=True,exist_ok=True)
    with tarfile.open(p,'r:gz') as tar:
        for src,target in mapping.items():
            data = tar.extractfile('package/'+src).read()
            if len(data)<100: raise RuntimeError('Onvolledig bestand: '+src)
            (dest/target).parent.mkdir(parents=True,exist_ok=True)
            (dest/target).write_bytes(data)
        if folder == 'pdf':
            for m in tar.getmembers():
                if m.isfile() and m.name.startswith(('package/cmaps/','package/standard_fonts/','package/wasm/')):
                    rel = Path(m.name.removeprefix('package/'))
                    if rel.is_absolute() or '..' in rel.parts:
                        raise RuntimeError('Onveilig pakketpad')
                    target = dest/rel
                    target.parent.mkdir(parents=True,exist_ok=True)
                    target.write_bytes(tar.extractfile(m).read())
        licenses = OUT/'vendor'/'licenses'
        licenses.mkdir(exist_ok=True)
        for m in tar.getmembers():
            basename=Path(m.name).name
            if m.isfile() and ('license' in basename.lower() or 'notice' in basename.lower()):
                safe=spec.replace('/','-').replace('@','_')+'-'+basename
                (licenses/safe).write_bytes(tar.extractfile(m).read())

def manifest():
    files=sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file() and p.name!='offline-assets.js')
    h=hashlib.sha256()
    for f in files:
        h.update(f.encode()); h.update((OUT/f).read_bytes())
    info={'version':h.hexdigest()[:16],'files':files+['offline-assets.js','./']}
    (OUT/'offline-assets.js').write_text('globalThis.WALLET_OFFLINE = '+json.dumps(info)+';\n',encoding='utf-8')
    print('Offline files:', len(info['files']))

def build(candidate=False):
    expected={} if candidate else json.loads(LOCK.read_text(encoding='utf-8'))
    if not candidate and (not isinstance(expected,dict) or not expected or any(not isinstance(v,str) or not re.fullmatch(r'[a-f0-9]{64}',v) for v in expected.values())):
        raise RuntimeError('Ongeldig SHA-256-lockbestand')
    if not candidate:
        if OUT.exists(): shutil.rmtree(OUT)
        OUT.mkdir()
        for f in ['index.html','app.js','app.css','barcode.js','backup.js','vibe-lock.js','vibe-util.js','vibe-pdf.js','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','LICENSE-QR.txt','vendor/qr.js']:
            (OUT/f).parent.mkdir(parents=True,exist_ok=True)
            shutil.copyfile(ROOT/f,OUT/f)
    actual={}
    queue=list(PACKS.items())
    with tempfile.TemporaryDirectory() as td:
        tmp=Path(td)
        while queue:
            spec,(folder,mapping)=queue.pop(0)
            p,digest=pack(spec,tmp)
            actual[spec]=digest
            if not candidate and expected.get(spec)!=digest:
                raise RuntimeError('SHA-256 wijkt af of ontbreekt: '+spec)
            if spec==TESSERACT:
                with tarfile.open(p,'r:gz') as tar:
                    meta=json.load(tar.extractfile('package/package.json'))
                dep=meta['dependencies']['tesseract.js-core']
                m=re.fullmatch(r'\^?(\d+\.\d+\.\d+)',dep)
                if not m: raise RuntimeError('Core-versie kan niet veilig worden afgeleid: '+dep)
                # Pin the minimum exact compatible version declared by this Tesseract release.
                core='tesseract.js-core@'+m.group(1)
                queue.append((core,('ocr/core',{f'{base}{ext}':f'{base}{ext}' for base in CORE for ext in ('.wasm.js','.wasm')})))
            if not candidate: extract(p,spec,folder,mapping)
    if candidate:
        (ROOT/'npm-sha256.candidate.json').write_text(json.dumps(actual,indent=2,sort_keys=True)+'\n',encoding='utf-8')
        print('Kandidaatlock: controleer vóór commit; niet automatisch vertrouwd.')
        return
    if expected!=actual: raise RuntimeError('Lockbestand bevat onverwachte pakketten')
    manifest()

if __name__=='__main__':
    if sys.argv[1:] not in ([],['--candidate-lock']): raise SystemExit('Gebruik: build.py [--candidate-lock]')
    build('--candidate-lock' in sys.argv)
