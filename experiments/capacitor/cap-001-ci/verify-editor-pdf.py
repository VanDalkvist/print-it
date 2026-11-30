"""Independent Poppler + Pillow oracle: actual pixels, physical layout, blank paper."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from PIL import Image, ImageChops
import re,sys

def verify(path, mode):
    expected = [(5,5,180,135)] if mode == "native" else [(5,6,190,142.5),(5,155,180,135)]
    info=run(["pdfinfo",str(path)],check=True,capture_output=True,text=True).stdout
    assert re.search(r"Pages:\s+1\b",info),info
    m=re.search(r"Page size:\s+([\d.]+) x ([\d.]+) pts",info)
    assert m and abs(float(m[1])-595.276)<1 and abs(float(m[2])-841.89)<1,info
    with TemporaryDirectory() as d:
        out=str(Path(d)/"page")
        run(["pdftoppm","-r","254","-png","-singlefile",str(path),out],check=True)
        im=Image.open(out+".png").convert("RGB")
        diff=ImageChops.difference(im,Image.new("RGB",im.size,"white"))
        r,g,b=diff.split();mask=ImageChops.lighter(ImageChops.lighter(r,g),b).point(lambda n:255 if n>60 else 0)
        remaining=mask.copy()
        for x,y,w,h in expected:
            box=tuple(round(v*10) for v in (x,y,x+w,y+h))
            area=(max(0,box[0]-20),max(0,box[1]-20),min(im.width,box[2]+20),min(im.height,box[3]+20))
            sub=mask.crop(area).getbbox();assert sub,"missing rendered image"
            actual=(sub[0]+area[0],sub[1]+area[1],sub[2]+area[0],sub[3]+area[1])
            assert all(abs(a-b)<=20 for a,b in zip(actual,box)),(actual,box)
            for fx,fy,color in [(.25,.25,(255,0,0)),(.75,.25,(0,255,0)),(.25,.75,(0,0,255)),(.75,.75,(255,255,0))]:
                sample=im.getpixel((round((x+w*fx)*10),round((y+h*fy)*10)))
                assert all(abs(a-b)<=25 for a,b in zip(sample,color)),(sample,color)
            remaining.paste(0,area)
            print("actual image bounds (px)",actual,"expected",box)
        assert remaining.getbbox() is None,"unexpected content outside placed images"
        print("PASS",mode,"A4, imported quadrant pixels, positions, sizes and blank paper")

if __name__=="__main__":
    if len(sys.argv)!=3 or sys.argv[2] not in ("native","browser"):raise SystemExit("usage: verify-editor-pdf.py PDF native|browser")
    verify(Path(sys.argv[1]),sys.argv[2])
