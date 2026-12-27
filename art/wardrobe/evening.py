"""Render V01–V32 with the shared garment components from build.py.
Run python3 evening.py or python3 evening.py --preview. Outputs use evening*.
"""
from pathlib import Path
import importlib.util
import subprocess
import sys
import json
from math import pi,sin,cos

ROOT = Path(__file__).resolve().parent
shared = ROOT / 'build.py'
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('wardrobe_base', shared)
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)
path,line,rect,circ,group = g.path,g.line,g.rect,g.circ,g.group
shade,both,button,bow,petal = g.shade,g.both,g.button,g.bow,g.petal
dark,white,ivory,mirror=g.dark,g.white,g.ivory,g.mirror

def lace(x,y,length,angle=0):
    trim=''
    n=max(1,round(length/11))
    w=length/n
    for i in range(n):
        u=i*w
        trim+=path(f'M{u} 0 q{w/2} 15 {w} 0 Z',A,shade(A,-.2),.55)
        trim+=circ(u+w/2,3.7,1.75,T.c)
        trim+=circ(u+w/2,8.2,1.05,A)
    return group(line(f'M0 0H{length}',A,2.8,.98)+trim,f'translate({x} {y}) rotate({angle})')

def top():
    if N in ['off','one','square','petal','boat','polo','halter','crossband']:
        p=g.top()
        if N=='crossband':
            p+=path('M84 69Q180 98 261 106Q209 105 147 88 L99 112Z',shade(T.c,.18),T.edge)
            p+=path('M276 69Q199 108 135 110L111 109 Q213 98 268 68Z',T.fill,T.edge)
        return p
    # Shaped upper edge for wide crossover fronts or narrow straps.
    deep=N=='deep'
    edge={
       'deep':'M112 106 Q123 76 114 54 L149 38 180 111 211 38 246 54 Q237 76 248 106',
       'vstrap':'M112 106 L131 66 180 110 229 66 248 106',
       'cowl':'M112 106 L131 68 Q180 110 229 68 L248 106',
       'heart':'M112 106L131 74Q155 58 180 91Q205 58 229 74L248 106',
       'double':'M112 106L131 67Q180 94 229 67L248 106',
       'tie':'M112 106 L131 72 H229L248 106',
       'squarestrap':'M112 106L131 72H229L248 106',
    }[N]
    if dress: hem='C249 131 230 147 228 176H132C130 146 111 129 112 106Z'
    else: hem='Q240 145 247 189Q179 197 113 189 Q120 143 112 106Z'
    p=g.sleeves() if S!='bare' else ''
    if not deep:
        c=A if D=='waves' else shade(T.c,-.09)
        strap=line('M130 78Q115 9 145 29Q154 33 153 90',shade(c,-.39),8,1)+line('M130 78Q115 9 145 29Q154 33 153 90',c,5.4,1)
        if N=='double': strap+=group(strap,'translate(14 3)')
        p+=path('M131 67Q180 78 229 67L229 109H131Z',shade(T.c,-.16),T.edge)
        p+=both(strap)
        if N=='tie': p+=both(bow(137,31,T.c,.64))
        if D=='pearl': p+=g.buttons(231,[44,54,64],A,4.6)
        if D=='buckle': p+=both(path('M124 43H145V57H124Z','none',A,4.4))
    p+=T.panel(edge+hem,not dress)
    p+=both(path('M120 118 Q139 139 150 170 L143 169Z',dark,op=.11)+line('M128 121Q144 133 153 170',white,1.5,.3))
    if N=='cowl':
        for j in (4,16,29):
            p+=path(f'M132 {71+j/3}Q180 {130+j} 228 {71+j/3}Q175 {144+j} 132 {71+j/3}',white,op=.28)
    if N=='tie':
        for x in range(134,229,7):
            p+=line(f'M{x} 73l-1 14',T.edge,1.3,.76)
        p+=line('M134 77H226',A,2,.94)
    if N=='double': p+=line('M130 70Q180 97 230 70',A,2.9,.96)
    if N=='vstrap': p+=line('M131 70L180 115 229 70',T.edge,5,.94)
    if N=='deep':
        border=A if D in ('cuffs','piping','border') else T.edge
        x=130 if dress else 120
        p+=line(f'M147 42L180 112 M213 42Q184 132 {x} 165',border,5,1)+line(f'M215 42Q186 132 {x+2} 165',white,1.2,.84)
        if D=='scallop':
            p+=lace(149,42,74,66)+lace(181,111,77,-67)
        if D=='border': p+=both(path('M149 39 L164 100 134 85 124 58Z',A,T.edge))
        if D=='sideknot': p+=both(line('M126 51L130 76 M134 46L138 74',T.edge,2.6,.76))
        if D=='goldpin': p+=line('M216 52L236 68',A,5,1)+button(216,52,A)
        if D=='cuffs': p+=both(path('M48 186L77 197 72 207 43 198Z',A,g.inner.edge))
    if D in ['sunray','knot']:
        p+=both(path('M180 93L120 104 123 97Z M180 93L127 122 123 118Z M180 93L132 79 142 76Z',white,op=.31))
        if D=='knot': p+=bow(180,93,T.c,.65)
    return p

def hem_shape():
    y=174 if dress else 219
    styles={
        'bias':(443,79),'mini':(345,77),'fanmini':(345,47),'wrapmini':(352,73),
        'wraplong':(442,60),'tulip':(400,113),'puffmini':(350,66),'fluted':(438,36),
        'asymmini':(354,76),'layer':(368,54)
    }
    end,left=styles[L]
    waist=132 if dress else 120
    def point(k,t):
        if L in ['tulip','fluted','bias']:
            width=(180-waist)+17*sin(min(1,t*4)*pi/2)
            if L=='fluted': width+=79*max(0,(t-.65)/.35)**1.3
            if L=='bias': width+=36*t*t
        elif L=='puffmini': width=47+64*sin(pi*.72*t)**.65
        else: width=180-waist+(waist-left)*t
        a,b=180+width*k, y+(end-y)*t
        b-=t*(10*k*k+2*cos(k*4*pi))
        if L=='asymmini': b+=k*24*t
        if L=='tulip': b-=22*t*max(0,(1-abs(k)*2))
        if L=='puffmini': b-=18*t*k**4
        return f'{a:.2f} {b:.2f}'
    def across(t): return ' '.join(point(k/36,t) for k in range(-36,37))
    def down(k,end=1): return ' '.join(point(k,j*end/25) for j in range(1,26))
    def shape(t=1): return 'M'+point(-1,0)+'L'+point(1,0)+' '+down(1,t)+' '+' '.join(point(k/36,t) for k in range(36,-37,-1))+' '+' '.join(point(-1,j*t/25) for j in reversed(range(1,25)))+'Z'
    p=B.panel(shape())
    n=14 if L=='fanmini' else 8 if L=='puffmini' else 4
    for i in range(1,n):
        k=i/n
        for m in [-1,1]:
            p+=path('M'+point(m*k,0)+' L'+down(m*k)+' L'+point(m*(k-.48/n),1)+'Z',dark,op=.14)
            p+=line('M'+point(m*k,0)+' L'+down(m*k),white,1.8,.31)
    p+=line('M'+across(.962),B.edge,1.4,.74)
    if L=='layer':
        p+=B.panel(shape(.59),False)+line('M'+across(.54),A,2.2,.95)+line('M'+across(.962),A,2.3,.91)
        p+=both(path('M137 233L111 292 123 294Z',white,op=.15))
    if D=='lace':
        for i in range(17):
            pt=point((i-8)/9,.92).split()
            p+=circ(float(pt[0]),float(pt[1]),5,A)+circ(float(pt[0]),float(pt[1]),2.2,T.c)
    if L in ['wrapmini','wraplong','asymmini']:
        edge='M'+point(.78,0)+' Q201 '+str((y+end)/2)+' '+point(-.62,1)
        p+=line(edge,B.edge,6,.59)+line(edge,A,2.2,.89)
        if D=='constellation': p+=line('M'+across(.961),A,1.9,.95)
    if L=='tulip':
        p+=path(f'M222 {y} C259 292 196 362 169 381 Q240 339 222 {y}',dark,op=.18)
        p+=line(f'M222 {y} C259 292 196 362 169 381',B.edge,2.4,.83)
    if L=='fluted':
        p+=line('M'+across(.645),B.edge,2.8,.7)
        for k in range(-15,16):
            p+=line('M'+point(k/16,.65)+'L'+point(k/16,.986),white,1.6,.27)
    if L=='puffmini':
        p+=line('M'+across(.969),T.edge,5,.48)
        for k in range(-13,14):
            p+=line('M'+point(k/14,.89)+'L'+point(k/14,.992),T.edge,1.6,.57)
    if L=='bias':
        p+=path('M137 229Q169 262 236 286 Q156 279 137 229 M122 248Q146 284 227 308Q154 298 122 248',white,op=.16)
        if D=='waves': p+=line('M'+across(.963),A,4,.87)
    if not dress: p+=rect(119,218,122,15,B.c,2,B.edge)
    return p

def bottom():
    if L in ['pants','romper','shorts']:
        p=g.pants()
        if L=='romper': return group(p,'translate(12 -46) scale(.934 1)')
        if D=='shirred': p+=both(rect(88,357,80,19,B.fill,2,B.edge))
        if D=='buckle': p+=both(line('M143 244L129 368',B.edge))
        if D=='braid': p+=both(line('M92 367H165',A,2,.94))
        return p
    if L=='pleatmini': return group(g.skirt(),'translate(0 77) scale(1 .65)')
    if L=='tennis': return g.skirt()
    return hem_shape()

def embellish():
    p=''
    if D=='lace':
        if N=='squarestrap': p+=lace(131,74,98)
        elif N=='boat': p+=lace(124,61,53,7)+lace(177,68,58,-7)
        else: p+=lace(82,83,196)
    if D in ['sideknot','ribbon','ties']:
        if D=='ties': p+=path('M123 158L101 239 111 236 137 158 M127 169L131 255 143 244 135 160',T.fill,T.edge)
        p+=bow(132,161,T.c if D!='ribbon' else A,.89)
    if D=='shirred':
        for j in range(4): p+=line(f'M87 {78+j*6}Q180 {83+j*6} 273 {78+j*6}',T.edge,2.4,.74)
        for x in range(91,275,7): p+=line(f'M{x} 72v29',ivory,2,.53)
    if D=='tabs':
        p+=g.buttons(229,[54,69],A,4.4)
        for y in [236,252]: p+=rect(192,y,46,11,T.c,3,B.edge)+button(201,y+6,A)
    if D=='braid': p+=line('M143 43V81H217V43',A,7,.96)
    if D=='contrast': p+=bow(180,72,A,.62)
    if D=='rings': p+=path('M171 44A9 9 0 1 0 189 44 A9 9 0 1 0 171 44','none',A,4)
    if D=='shoulder':
        for i in range(6):
            p+=group(path('M0 0L-19 -46 -2 -56Z',shade(A,.08*i),shade(A,-.19)),f'translate(227 80) rotate({i*15-36})')
        p+=button(227,80,A,6)
    if D=='cascade':
        for j in range(4):
            p+=group(path('M0 0Q30 -2 36 22Q16 22 13 36 Q3 26 0 0Z',shade(A,-.08*j),T.edge),f'translate({218+j*7} {38+j*16})')
    if D=='buttons': p+=g.buttons(247,[78,89,100],A,3.8)
    if D=='moon': p+=path('M144 80C108 80 118 116 141 106 Q118 95 144 80Z',A,shade(A,-.26))
    if D=='cuff': p+=line('M114 107Q180 92 218 39',A,3,.98)+line('M283 196L315 186',A,5,.97)
    if D=='petal': p+=petal(117,94,shade(T.c,.13),2,False)
    if D=='constellation':
        for i in range(7):
            p+=petal(138+i*14,105-1.35*i*i,A,.58)
    return p
rows,art=[],[]
for raw in (ROOT/'evening-looks.txt').read_text(encoding='utf8').splitlines():
    if not raw or raw.startswith('#'): continue
    if raw.startswith('['):
        section=raw[1:-1]
        continue
    name,style,colors,zh,more,en,tail=raw.split('|')
    i=len(rows)
    code=f'V{i+1:02}'
    N,S,L,D=style.split()
    u,b,a=colors.split()
    A=g.A='#'+a
    T=g.T=g.Fabric(u,code+'t',A)
    B=g.B=g.Fabric(b,code+'b',A)
    dress=g.dress=L not in ['pleatmini','pants','shorts','asymmini','tennis'] and not (L=='layer' and D=='lace')
    g.S='long' if S=='single' else S
    g.D='athletic' if D=='athletic' else 'custom'
    g.N='off' if N=='crossband' else N
    g.L={'pants':'straight' if N=='double' else 'wide','romper':'shorts','pleatmini':'pleats'}.get(L,L)
    original=g.sleeves
    if N=='off' and S in ['bell','puff']:
        g.sleeves=lambda: group(original(),'translate(0 35) scale(1 .82)')
    if S=='single':
        g.sleeves=lambda: group(T.panel('M245 50Q270 60 281 106L317 198 288 208 249 126 231 84Z'), 'translate(0 0)')
    cloth=bottom()+top()+embellish()
    g.sleeves=original
    if L in ['mini','wrapmini','fanmini','shorts','puffmini','romper','pleatmini','asymmini','layer','tennis']:
        cloth=group(cloth,'translate(0 39)')
    art.append(group(rect(0,0,360,480,g.background[i%4])+cloth,f'translate({i%8*360} {i//8*480})'))
    isShort=L in ['romper','shorts','tennis']
    shape='short' if isShort else 'pants' if L=='pants' else 'dress'
    neck={'polo':'stand','petal':'crew','vstrap':'wrap','deep':'wrap','halter':'halter'}.get(N,'wide')
    sleeve='bare' if S=='bare' else 'short' if S in ['puff','short','elbow','loose','offshort'] else 'long'
    rows.append(dict(code=code,kind='outfit',name=name,group=section,zh=zh+'，'+more,en=en+', '+tail,upperZh=zh,upperEn=en,base=3 if isShort else 0 if L=='pants' else 1,file='evening.png',cols=8,rows=4,index=i,aspect=.75,swatch=T.c,lower=B.c,shape=shape,neck=neck,sleeve=sleeve,hosiery=L not in ['pants','bias','wraplong','fluted']))
assert len(rows)==len({r['name'] for r in rows})==32
svg='<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="1920" viewBox="0 0 2880 1920" stroke-linejoin="round" stroke-linecap="round"><defs>'+''.join(g.defs)+'</defs>'+''.join(art)+'</svg>'
(ROOT/'evening.svg').write_text(svg,encoding='utf8')
(ROOT/'evening-cards.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
for file,w in [('evening-preview.png',960),('evening.png',2880)]:
    subprocess.run(['inkscape',str(ROOT/'evening.svg'),'-o',str(ROOT/file),'-w',str(w),'--export-png-color-mode=RGB_8'],check=True)
    if '--preview' in sys.argv: break
