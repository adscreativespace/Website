import base64,re,sys
s=open('stamp/index.html').read()
F='libs/node_modules/@fontsource/montserrat/files/'
ff=''.join(f"@font-face{{font-family:Montserrat;font-style:{st};font-weight:{w};src:url(data:font/woff2;base64,{base64.b64encode(open(f'{F}montserrat-latin-{w}-{st}.woff2','rb').read()).decode()}) format('woff2')}}\n" for w,st in [(400,'normal'),(500,'normal'),(600,'normal'),(700,'normal'),(500,'italic')])
s=re.sub(r'<link rel="preconnect"[^>]*>\n<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>', '<style>'+ff+'</style>', s)
inl=lambda p:'<script>'+open(p).read().replace('</script','<\\/script')+'</script>'
s=s.replace('<script src="assets.js"></script>', inl('stamp/assets.js'))
s=s.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>', inl('libs/node_modules/jszip/dist/jszip.min.js'))
s=s.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js"></script>', inl('libs/node_modules/pdf-lib/dist/pdf-lib.min.js'))
assert 'cdnjs' not in s and 'googleapis' not in s and 'assets.js' not in s
s=s.replace('Images and PDFs stay on your device.','Works offline. Images and PDFs stay on your device.')
pwa='''<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#141414">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
'''
s=s.replace('<meta name="claude:search"', pwa+'<meta name="claude:search"',1)
s=s.replace('</body>','<script>if(location.protocol==="https:"&&"serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});</script>\n</body>')
CVURL="'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js'"
assert CVURL in s
if len(sys.argv)>2 and sys.argv[2]=='pwa':
    s=s.replace("const CV_SRC = "+CVURL, "const CV_SRC = 'opencv.js'")
else:  # single offline file: OpenCV carried inside the page
    cvsrc=open('libs/node_modules/@techstark/opencv-js/dist/opencv.js').read(); assert '</script' not in cvsrc.lower()
    s=s.replace('</body>','<script type="text/plain" id="cvsrc">'+cvsrc+'</script>\n</body>',1)
    s=s.replace("const CV_SRC = "+CVURL, "const CV_SRC = '';\nconst CV_SRC_FN = () => URL.createObjectURL(new Blob([document.getElementById('cvsrc').textContent], { type: 'text/javascript' }))")
open(sys.argv[1],'w').write(s)
