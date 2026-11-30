from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from io import BytesIO
from PIL import Image
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
import re, sys

def generate(path, invert=True):
    pt=72/25.4
    c=Canvas(str(path), pagesize=(210*pt,297*pt))
    for x,y,w,h,color in [(20,30,80,60,'red'),(110,110,60,80,'blue')]:
        image=Image.new('RGB',(w,h),color)
        c.drawImage(ImageReader(image),x*pt,((297-y-h) if invert else y)*pt,w*pt,h*pt)
    c.showPage(); c.save()

def verify(path):
    info=run(['pdfinfo',str(path)],check=True,capture_output=True,text=True).stdout
    assert re.search(r'Pages:\s+1\b',info)
    m=re.search(r'Page size:\s+([\d.]+) x ([\d.]+) pts',info)
    assert m and abs(float(m[1])-595.276)<1 and abs(float(m[2])-841.89)<1
    with TemporaryDirectory() as d:
        output=str(Path(d)/'page')
        run(['pdftoppm','-r','254','-png','-singlefile',str(path),output],check=True)
        im=Image.open(output+'.png').convert('RGB')
        from PIL import ImageChops
        channels=im.split()
        red=ImageChops.subtract(channels[0],channels[1]).point(lambda x:255 if x>200 else 0)
        blue=ImageChops.subtract(channels[2],channels[0]).point(lambda x:255 if x>200 else 0)
        for mask,expected in [(red,(200,300,1000,900)),(blue,(1100,1100,1700,1900))]:
            actual=mask.getbbox(); assert actual and all(abs(a-b)<=10 for a,b in zip(actual,expected)),(actual,expected)
            print('bounds px:',actual)
        assert im.getpixel((100,100))==(255,255,255)
        assert im.getpixel((1500,500))==(255,255,255)
        print('A4, one page, white space verified')

if __name__=='__main__':
    path=Path(sys.argv[1]); generate(path,invert='--wrong-y' not in sys.argv); verify(path)
