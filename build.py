"""Build the fully local GitHub Pages distribution. Requires Python 3 and npm."""
from pathlib import Path
import hashlib, json, shutil, subprocess, tarfile, tempfile
ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'dist'
CORE = ['tesseract-core', 'tesseract-core-simd', 'tesseract-core-lstm', 'tesseract-core-simd-lstm']
PACKS = {
 'tesseract.js@6.0.1': ('ocr', {'dist/tesseract.min.js':'tesseract.min.js','dist/worker.min.js':'worker.min.js'}),
 'tesseract.js-core@6.0.0': ('ocr/core', {f'{base}{ext}':f'{base}{ext}' for base in CORE for ext in ('.wasm.js','.wasm')}),
 '@zxing/browser@0.1.5': ('zxing', {'umd/zxing-browser.min.js':'zxing-browser.min.js'}),
 **{f'@tesseract.js-data/{lang}@1.0.0': ('ocr/lang', {f'4.0.0_best_int/{lang}.traineddata.gz':f'{lang}.traineddata.gz'}) for lang in ['eng','nld']}
}

def manifest():
    files=sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob('*') if p.is_file() and p.name not in ('offline-assets.js',))
    hash=hashlib.sha256()
    for f in files:
        hash.update(f.encode()); hash.update((OUT/f).read_bytes())
    # Cache every published runtime file; include the generated manifest itself.
    info={'version':hash.hexdigest()[:16], 'files':files+['offline-assets.js','./']}
    (OUT/'offline-assets.js').write_text('globalThis.WALLET_OFFLINE = '+json.dumps(info)+';\n',encoding='utf-8')
    print('Offline files:', len(info['files']), 'bytes:',sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file()))

def build():
    if OUT.exists(): shutil.rmtree(OUT)
    OUT.mkdir()
    for f in ['index.html','manifest.webmanifest','sw.js','icon-192.png','icon-512.png','LICENSE-QR.txt']:
        shutil.copyfile(ROOT/f,OUT/f)
    for spec,(folder,mapping) in PACKS.items():
        with tempfile.TemporaryDirectory() as tmp:
            result=subprocess.run(['npm','pack',spec,'--ignore-scripts','--json','--pack-destination',tmp],check=True,capture_output=True,text=True)
            filename=json.loads(result.stdout)[0]['filename']
            dest=OUT/'vendor'/folder; dest.mkdir(parents=True,exist_ok=True)
            with tarfile.open(Path(tmp)/filename,'r:gz') as tar:
                for src,target in mapping.items():
                    data=tar.extractfile('package/'+src).read()
                    if len(data)<100: raise RuntimeError('Onvolledig bestand: '+src)
                    (dest/target).write_bytes(data)
                licenses=OUT/'vendor'/'licenses'; licenses.mkdir(exist_ok=True)
                for m in tar.getmembers():
                    basename=Path(m.name).name
                    if m.isfile() and ('license' in basename.lower() or 'notice' in basename.lower()):
                        safe=spec.replace('/','-').replace('@','_')+'-'+basename
                        (licenses/safe).write_bytes(tar.extractfile(m).read())
    manifest()
if __name__=='__main__': build()
