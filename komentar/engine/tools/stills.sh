#!/bin/bash
# check stills (scale 0.5) + contact sheet.  usage: bash tools/stills.sh TAG FRAME [FRAME ...]
cd "$(dirname "$0")/.."; source tools/env.sh; tag=$1; shift; mkdir -p stills
for f in "$@"; do
  npx remotion still src/index.jsx Story stills/${tag}_$(printf %04d $f).png --frame=$f --scale=0.5 --gl=swangle $BROWSER >/tmp/still_$f.log 2>&1 || { echo "FAIL frame $f:"; grep -iE "error" /tmp/still_$f.log | head -3; }
done
python3 - "$tag" <<'PY'
import sys,glob
from PIL import Image, ImageDraw
tag=sys.argv[1]; fs=sorted(glob.glob(f"stills/{tag}_*.png"))
if not fs: sys.exit("no stills rendered")
ims=[Image.open(f) for f in fs]; w,h=ims[0].size; cols=6; rows=(len(ims)+cols-1)//cols
sheet=Image.new('RGB',(cols*w,rows*h),'black'); d=ImageDraw.Draw(sheet)
for i,(f,im) in enumerate(zip(fs,ims)):
    x,y=(i%cols)*w,(i//cols)*h; sheet.paste(im,(x,y)); d.text((x+6,y+6),f.split('_')[-1][:-4],fill='red')
sheet.save(f"stills/sheet_{tag}.jpg",quality=85); print("sheet", f"stills/sheet_{tag}.jpg", len(ims))
PY
