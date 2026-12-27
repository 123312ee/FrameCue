"""Draw 48 original wardrobe flats. Python 3.10+ and Inkscape 1.2+.
Run python3 build.py beside looks.txt and closeups.txt. Use --preview for a fast small render.
"""
from pathlib import Path
import json, subprocess, sys
from math import sin, cos, pi

ROOT = Path(__file__).resolve().parent
defs, atlas, entries = [], [], []
dark, white, ivory = '#302539', '#fffdf6', '#f3ebdb'
mirror = 'translate(360 0) scale(-1 1)'
def shade(c, k):
    rgb = [int(c[i:i+2],16) for i in (1,3,5)]
    return '#' + ''.join(f'{round(a*(1-abs(k))+255*max(k,0)):02x}' for a in rgb)
def path(d, fill='none', line='none', width=1, op=1, extra=''):
    return f'<path d="{d}" fill="{fill}" stroke="{line}" stroke-width="{width}" opacity="{op}" {extra}/>'
def line(d,c=dark,w=1.4,o=.43):
    return path(d,'none',c,w,o)
def group(s,t='',op=1):
    return f'<g transform="{t}" opacity="{op}">{s}</g>'
def both(s):
    return s+group(s,mirror)
def rect(x,y,w,h,c,r=0,stroke='none',op=1):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" stroke="{stroke}" opacity="{op}"/>'
def circ(x,y,r,c,stroke='none',op=1):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{stroke}" opacity="{op}"/>'
def petal(x,y,c,s=1,leaves=False):
    petals=''.join(group(path('M0 0 Q-7 -3 -4 -9 Q0 -15 4 -9 Q7 -3 0 0',c,shade(c,-.17),.45),f'rotate({72*i})') for i in range(5))
    if leaves: petals = path('M0 0 Q5 -21 19 -16 Q15 -1 0 0 M0 0 Q-20 1 -19 15 Q-6 13 0 0','#57715b')+petals
    return group(petals+circ(0,0,2.9,'#e1aa55'),f'translate({x} {y}) scale({s})')
def button(x,y,c,r=3.5):
    return circ(x,y+1.5,r+1,dark,op=.22)+circ(x,y,r,c,shade(c,-.42))+circ(x-1,y-1,r*.5,white,op=.48)
def buttons(x,ys,c,r=3.5): return ''.join(button(x,y,c,r) for y in ys)
def bow(x,y,c,s=1):
    half = path('M0 1 Q-18 24 -21 34 L-12 30 -8 36 -2 4Z',c,shade(c,-.3)) + path('M0 -4 C-30 -22 -29 -11 -27 4 Q-28 18 0 5Z',c,shade(c,-.22))+line('M-1 0 L-21 -6 M-1 3 L-21 9',dark,2,.23)
    return group(half+group(half,'scale(-1 1)')+rect(-5,-6,10,13,shade(c,.12),3,shade(c,-.25)),f'translate({x} {y}) scale({s})')
def pattern(name,c):
    if name=='': return ''
    if name=='stripe': return 36,16,rect(0,0,36,5,c)
    if name=='pin': return 10,10,line('M3 0V10',white,.8,.55)
    if name=='rib': return 5,6,line('M1 0V6',white,1,.24)+line('M3 0V6',dark,1,.13)
    if name=='slub': return 17,13,line('M0 1H17 M2 0V13 M8 0V13 M0 7H17',dark,.6,.14)+line('M0 5H17 M4 0V13',white,.8,.29)
    if name=='twill': return 6,6,line('M0 6L6 0 M-3 3L3 -3 M3 9L9 3',white,.8,.19)
    if name=='dot': return 20,20,circ(5,5,2.6,c)+circ(15,15,2.6,c)
    if name=='flower': return 38,39,petal(9,11,c,.46,True)+petal(29,29,shade(c,.22),.42,True)
    if name=='leaf': return 22,23,path('M3 16Q-2 6 10 3Q14 11 3 16 M12 12Q20 10 20 21Q12 21 12 12',c,op=.77)
    if name=='gingham': return 20,20,rect(0,0,10,20,c,op=.58)+rect(0,0,20,10,c,op=.58)
    if name=='check': return 37,37,rect(1,0,12,37,dark,op=.37)+rect(0,1,37,12,dark,op=.37)+line('M21 0V37 M0 21H37',c,2,.8)+line('M25 0V37 M0 25H37',c,.9,.8)
    if name=='argyle': return 38,48,path('M19 0L38 24 19 48 0 24Z',c,op=.83)+line('M0 0L38 48 M0 48L38 0',white,1.2,.9)
    if name=='tweed': return 13,11,path('M0 1H8V3H0 M5 7H13V9H5 M4 4V10H6V4',white,op=.44)+line('M8 4H13 M9 0V11 M0 6H4',dark,1,.36)
    if name=='hound': return 15,15,path('M0 0H6L12 6V2L15 5V11H10L5 6V11L0 6Z',c)
    if name=='quilt': return 200,22,line('M0 1H200',dark,3,.35)+line('M0 5H200',white,3,.36)
    if name=='cable': return 22,21,line('M3 0 Q3 5 9 10 T15 21 M15 0Q15 5 9 10T3 21 M20 0V21',dark,3.8,.19)+line('M2 0Q2 5 8 10 T14 21 M14 0Q14 5 8 10T2 21',white,2.1,.48)
    if name=='tie': return 27,30,line('M1 1L14 28 26 1 M1 29L14 2 26 29',c,2.7,.83)+circ(13,15,2.9,c)
    if name=='wave': return 32,16,line('M0 15 Q16 -12 32 15 M4 15Q16 -4 28 15 M9 15Q16 5 23 15',c,1.1,.78)
    if name=='stars': return 30,30,path('M7 0L9 6 15 8 9 10 7 16 5 10 0 8 5 6Z',c,op=.9)+circ(22,22,2,c)
    raise ValueError(name)
class Fabric:
    def __init__(self,spec,key,accent):
        color,_,style=spec.partition(':')
        self.c='#'+color
        self.edge=shade(self.c,-.42)
        stops=[(0,-.17),(9,.045),(20,.17),(37,-.035),(54,.075),(72,.01),(88,-.13),(95,.05),(100,-.20)]
        defs.append(f'<linearGradient id="{key}">'+''.join(f'<stop offset="{v}%" stop-color="{shade(self.c,k)}"/>' for v,k in stops)+'</linearGradient>')
        self.fill=f'url(#{key})'
        self.pattern=''
        if style:
            w,h,p=pattern(style,accent)
            defs.append(f'<pattern id="{key}p" patternUnits="userSpaceOnUse" width="{w}" height="{h}">{p}</pattern>')
            self.pattern=f'url(#{key}p)'
    def panel(self,d,shadow=True,textured=True):
        p=group(path(d,'#3a2922',op=.10),'translate(1 4)')+group(path(d,'#3a2922',op=.05),'translate(2 7)') if shadow else ''
        p+=path(d,self.fill,self.edge,1.65)
        if self.pattern and textured: p+=path(d,self.pattern,self.edge,1.1)
        return p
def pocket(x,y,w,h,c,flap=True):
    return group(rect(0,0,w,h,c,2,shade(c,-.32))+line(f'M3 4 V{h-3} H{w-3}V4',white,1,.35)+(path(f'M0 0H{w}V8L{w/2} 13 0 8Z',shade(c,.09),shade(c,-.25))+button(w/2,7,A,2.7) if flap else ''),f'translate({x} {y})')
def pants():
    jeans=L=='jeans'
    end={'shorts':375,'culotte':413}.get(L,447)
    outside,inside={'shorts':(88,168),'wide':(77,170),'culotte':(71,173),'tailored':(98,163),'taper':(111,155),'jogger':(107,152),'cargo':(98,159),'jumpsuit':(73,168)}.get(L,(92,164))
    if L=='jumpsuit': end=446
    p=B.panel(f'M121 220 H239 Q254 236 257 274 L{360-outside} {end} H{360-inside} L180 281 L{inside} {end} H{outside} L103 274 Q106 236 121 220Z')
    seam=A if jeans else shade(B.c,.52)
    p+=both(line('M118 239 Q135 249 107 272 M112 239 Q130 249 107 266',seam,1.6,.92))
    p+=both(path(f'M141 239L{outside+8} {end-3}H{outside+16}Z',dark,op=.12)+path(f'M151 239L{inside-19} {end-3}H{inside-9}Z',white,op=.12)+line(f'M105 275L{outside+4} {end-3}H{inside-4}',seam,1,.73))
    if L in ['tailored','culotte','taper','jumpsuit']:
        p+=both(line(f'M144 242 L{(outside+inside)//2} {end-3}',dark,1.7,.54))
    if L in ['cargo','shorts'] and D in ['safari','shell','flannel']: p+=both(pocket(94,300,45,47,B.c))
    if jeans or L=='jogger':
        p+=both(rect(outside-1,end-14,inside-outside+2,15,shade(B.c,.34 if jeans else -.12),2,B.edge)+line(f'M{outside} {end-3}H{inside}',white,1,.69))
    if L!='jogger': p+=line('M180 236 V277 Q191 276 191 265 V236',seam,1.6,.85)
    p+=rect(119,220,122,17,B.c,3,B.edge)+both(rect(136,218,7,21,shade(B.c,.08),1,B.edge))+button(180,228,A)
    if L=='jogger': p+=bow(180,230,ivory,.52)
    if L=='jumpsuit': p=group(p,'translate(0 -90) scale(1 1.2)')
    return p
def skirt():
    y=174 if dress else 220
    end={'tennis':359,'aline':386,'pencil':397,'tea':417,'full':425,'alineD':402,'sheath':412,'qipao':416,'shirtflare':421,'flare':415,'pleats':415,'gathered':425}.get(L,444)
    left={'mermaid':47,'ball':24,'full':26,'tea':51,'tier':39,'alineD':73,'sheath':100,'qipao':106,'column':91,'pencil':113,'mamian':72,'tennis':63,'pleats':64,'gathered':60}.get(L,58)
    lower=end-y
    waist=132 if dress else 120
    def x(t):
        if L=='mermaid': return waist-15*sin(1.52*pi*t)-95*max(0,(t-.66)/.34)**1.7
        if L in ['sheath','pencil','qipao','column']: return waist-19*min(1,sin(min(1,t*4)*pi*.5))-(waist-19-left)*max(0,(t-.25)/.75)
        if L=='ball': return waist-(waist-left)*(1-(1-t)**2.2)
        return waist-(waist-left)*t**.85
    fitted=L in ['sheath','pencil','qipao','column','mermaid']
    def edge(k,t):
        hem_curve=2*k*k if fitted and L!='mermaid' else 11*k*k+2*cos(k*6*pi)
        return (180+(x(t)-180)*k, y+lower*t-hem_curve*t)
    def point(k,t):
        a,b=edge(k,t)
        return f'{a:.1f} {b:.1f}'
    def hem(t=1):
        return ' '.join(point(i/48,t) for i in range(-48,49))
    shape='M'+point(1,0)+' L'+point(-1,0)+' '+' '.join(point(-1,i/30) for i in range(1,31))+' '+hem()+' '+' '.join(point(1,i/30) for i in reversed(range(1,30)))+'Z'
    p=B.panel(shape)
    def sweep(k): return ' '.join(point(k,i/24) for i in range(1,25))
    pleat=L in ['pleats','tennis','mamian','gathered']
    n=10 if pleat else 3 if fitted else 5
    for j in range(1,n):
        k=j/n
        if L=='mamian' and k<.4: continue
        pts=' '.join(point(k-.45/n,i/24) for i in reversed(range(1,25)))
        p+=both(path('M'+point(k,.01)+' L'+sweep(k)+' '+pts+'Z',dark,op=.22 if pleat else .08 if fitted else .133)+line('M'+point(k,.01)+' L'+sweep(k),white,2.1,.11 if fitted else .22))
    p+=line('M'+hem(.971),B.edge,1.3,.6)
    if L=='mamian':
        p+=both(line('M'+point(.39,.06)+'L'+sweep(.39),A,2.3,.91))
        for j in range(-2,3): p+=petal(180+j*18,398,T.c if D=='plum' else A,.64)
    if L=='mermaid':
        for val in [-.54,-.2,.2,.54]:
            p+=path('M'+point(val,.68)+'L'+point(val-.16,.997)+' '+point(val+.16,.997)+'Z',white,op=.12)
    if L=='tier':
        for t in [.36,.68]:
            p+=line('M'+hem(t),B.edge,3,.7)+line('M'+hem(t+.012),white,2,.8)
            p+=''.join(line('M'+point(i/19,t)+'L'+point(i/19,t+.043),B.edge,1,.58) for i in range(-18,19))
    if L=='tennis': p+=line('M'+hem(.94),ivory,3,.96)+line('M'+hem(.89),ivory,3,.96)
    if D=='beltshirt': p+=line('M180 179V405',B.edge)+buttons(180,range(197,396,28),A)
    if L in ['mamian','column','aline'] and D in ['braid','plum','goldtrim','orchid']:
        c=T.c if D=='plum' else A
        p+=line('M'+hem(.92),c,9,.98)+line('M'+hem(.96),c,2.5,.99)
    if D=='sidebelt': p+=line('M228 180 Q208 322 120 393',T.edge,2,.78)
    if not dress: p+=rect(119,y-2,122,16,B.c,2,B.edge)+line(f'M121 {y+10}H239',white)
    return p
def sleeves():
    if S in ['bare','cape']: return ''
    base={
        'short':('M120 53Q94 57 68 107L102 123 130 89Z','M73 103L104 117'),
        'loose':('M123 52Q96 56 48 120L92 140 131 90Z','M54 115L95 132'),
        'elbow':('M121 51Q96 53 63 151L94 163 128 85Z','M69 140L99 152'),
        'long':('M120 53Q101 48 78 109L43 198 72 208 111 127 129 92Z','M48 187L78 197'),
        'balloon':('M125 51Q89 51 65 105T49 189L43 199 72 208 78 198Q99 186 103 146L135 85Z','M49 187L79 198'),
        'bishop':('M119 52Q90 55 52 124Q14 180 48 191L45 204 69 211 74 198Q92 199 96 151L124 87Z','M48 190L75 197M39 177L54 191M67 191L82 168'),
        'bell':('M121 52Q97 54 73 98L23 162Q42 185 84 191L131 80Z','M30 155Q58 178 86 181M43 168L77 121'),
        'widearm':('M121 51L82 66 24 170 84 198 131 98Z','M34 155L91 182 M30 162L88 191'),
        'puff':('M122 55C99 30 62 72 72 102L80 114 104 123 110 111Q128 111 122 55Z','M76 101L106 113M79 99L79 82M90 104L89 88'),
        'gigot':('M125 54C81 15 52 100 79 126L51 198 74 206 107 133Q120 122 125 54Z','M78 122L102 133 M54 189L78 197'),
        'offshort':('M112 70L84 74 76 127 107 136 123 83Z','M79 119L108 127')
    }
    d,hem=base[S]
    f=inner if D in ['vest','waistcoat','puffer','varsity','chinesevest'] else T
    p=f.panel(d)+line(hem,f.edge,1.8,.74)
    if S=='long': p+=line('M68 139L85 125 M68 146L85 132',f.edge,1.5,.48)+button(66,198,A,2.5)
    if D=='goldtrim': p+=line('M30 160L90 187',A,6,1)
    if D=='athletic': p+=line('M72 103L104 117',B.c,12,1)+line('M72 103L104 117',ivory,2,.97)
    if D=='varsity': p+=line('M48 191L75 201',T.c,4,.96)
    if D=='safari': p+=path('M91 117L101 121 89 157 79 153Z',T.c,T.edge)+button(94,126,A)
    return both(p)
def top():
    # Cut the neckline into the front panel, leaving the tabletop visible.
    upper={
       'crew':'L151 40 C153 77 207 77 209 40 L246 54',
       'split':'L151 40 Q151 61 174 61 L180 84 186 61 Q209 61 209 40 L246 54',
       'boat':'L122 50 Q180 69 238 50 L246 54',
       'square':'L143 40 143 78 217 78 217 40 246 54',
       'shirt':'L153 37 180 73 207 37 246 54',
       'polo':'L153 37 180 73 207 37 246 54',
       'camp':'L153 37 180 84 207 37 246 54',
       'wrap':'L151 38 180 82 209 38 246 54',
       'cross':'L151 38 180 82 209 38 246 54',
       'lapel':'L151 38 180 111 209 38 246 54',
       'petal':'L151 40 C153 77 207 77 209 40 L246 54',
       'mandarin':'L154 38H206L246 54',
       'stand':'L154 38H206L246 54',
    }
    start='M114 54 '+upper.get(N,'')+' Q232 70 248 106'
    end='Q128 70 114 54Z'
    if N=='halter':
        start='M112 106 Q143 64 153 33 H207 Q217 65 248 106'
        end='Z'
    if N=='one':
        start='M112 106 Q180 90 216 36L249 49Q230 74 248 106'
        end='Z'
    if N=='off':
        start='M112 106 L105 70H255L248 106'
        end='Z'
    lower='Q246 141 252 196 Q180 202 108 196 Q114 141 112 106'
    if dress and L!='jumpsuit': lower='C250 129 230 146 228 176 H132 C130 146 110 129 112 106'
    if L=='jumpsuit': lower='Q247 138 240 176 H120 Q113 140 112 106'
    if D=='waistcoat': lower='L248 188 205 207 180 188 155 207 112 188 112 106'
    if D=='peplum': lower='Q234 141 239 154 L267 199 Q180 211 93 199 L121 154 Q126 141 112 106'
    d=start+' '+lower+' '+end
    p=''
    if D in ['shell','hood']:
        p+=both(T.panel('M180 78C78 76 111 12 180 22Z')+path('M179 68L136 47Q144 26 179 29Z',T.edge))
    p+=sleeves()
    if N in ['lapel','camp','polo','shirt']:
        p+=path('M151 37 Q180 48 209 37 L215 128H149Z',ivory if N=='lapel' or D in ['vest','waistcoat'] else T.edge,T.edge)
    p+=T.panel(d,not dress)
    p+=both(path('M117 109L136 135 121 128Z M118 117L137 146 122 137Z',dark,op=.11))
    if not dress and D not in ['waistcoat','peplum']: p+=line('M110 190Q180 196 250 190',T.edge)
    if dress and D not in ['clasp','beltshirt','tux','drape','fan']:
        p+=both(path('M133 110 Q145 130 151 173 L145 173Z',dark,op=.123)+line('M136 110Q149 132 151 173',white,1.5,.26))
    if N=='crew': p+=line('M150 41C152 78 208 78 210 41',T.edge,5,.9)
    if N=='square': p+=line('M140 42V81H220V42',T.edge,3,.8)+line('M138 43V84H222V43',white,1,.63)
    if N=='boat': p+=line('M119 53Q180 73 241 53',A if D=='simple' else T.edge,5,.9)
    if N=='halter':
        p+=both(path('M163 42L128 129 140 123Z',dark,op=.17)+line('M169 42L155 106',white,3,.28))+rect(152,29,56,14,T.c,4,T.edge)+line('M154 42H206',A,3,1)
    if N in ['stand','mandarin']:
        p+=path('M153 42V24Q180 32 207 24V42Q180 56 153 42Z',T.fill,T.edge,1.6)+line('M180 30V49',T.edge,1.6,1)
    if N=='off':
        p+=T.panel('M83 69 Q180 75 277 69 L286 103 Q180 111 74 103Z',False)+line('M80 97Q180 106 280 97',white,2,.52)
    if N in ['cross','wrap']:
        c=A if N=='cross' else T.edge
        near_waist=132 if dress else 121
        p+=line(f'M153 40L181 85 M211 41 Q176 100 {near_waist} 165',c,10 if N=='cross' else 5,.94)+line(f'M210 41Q175 100 {near_waist} 165',white,1.2,.82)
    if D in ['buttons','cardigan','braid','denim','flannel','safari','beltshirt','patch','varsity','chinesevest','bamboo']:
        p+=line('M180 63V'+str(173 if dress else 194),T.edge,6,.7)
        if D not in ['chinesevest','bamboo']:
            p+=buttons(180,range(83,174 if dress else 190,22),A,4 if D in ['cardigan','braid','varsity'] else 3)
    if D in ['vest','waistcoat']:
        p+=path('M142 43L180 113 218 43 205 37 155 37Z',ivory,inner.edge,1.2)+line('M143 43L180 114 217 43',T.edge,5,.94)
        if D=='waistcoat':
            p+=line('M180 111V188',T.edge,2,.82)+buttons(180,range(119,188,20),A)+both(line('M122 159L157 163',T.edge,5,.97))
    if N in ['shirt','polo','camp']:
        c=ivory if D in ['vest','waistcoat'] else B.c if D=='athletic' else shade(T.c,.1)
        p+=both(path('M152 34L180 65 151 79 137 46Z',c,shade(c,-.36),1.3)+line('M141 48L153 74 174 64',ivory,2,.79))
        if N=='camp': p+=both(path('M143 77L167 70 180 91Z',c,T.edge))
        if N=='polo': p+=buttons(180,[75,87],B.c,2.6)
    if N=='lapel':
        p+=both(path('M153 34L180 116 142 85 151 76 129 70Z',A if D=='tux' else shade(T.c,.12),T.edge,1.5))
        p+=both(line('M122 154L160 160',T.edge,6,.9)+line('M123 153L159 159',white,1.2,.82))
        p+=line('M180 114V174',T.edge,2,.97)
    if N=='petal': p+=both(path('M151 40 Q127 94 178 80 L180 69 Q158 65 151 40Z',A,shade(A,-.28),1.25))
    if D in ['denim','flannel','patch','safari']:
        p+=pocket(121,98,43,39,T.c,D!='patch')
        if D!='patch': p+=pocket(196,98,43,39,T.c)
        if D=='denim': p+=line('M119 80 Q180 96 241 80 M130 139V193 M230 139V193',A,1.8,.96)
        if D=='flannel': p+=both(line('M122 121L141 136 M128 113L154 135 M137 113L161 134 M153 112L162 121',A,1.7,.75))
    if D=='overalls':
        p+=both(path('M116 54L137 46 151 123 130 123Z',B.fill,B.edge,1.5)+rect(126,86,26,17,A,3,B.edge)+rect(130,90,18,9,B.c,2))
        p+=B.panel('M127 107H233V167L244 191V220H116V191L127 167Z',False)+pocket(146,125,68,54,B.c,False)+line('M132 113H228 M149 131H211 M149 135H211',A,2,1)
    if D=='double': p+=both(buttons(161,[109,141,172],A,4.9))
    if D=='tie':
        p+=path('M170 51L152 163 172 149 180 72 195 135 207 145 186 51Z',shade(T.c,.23),T.edge)+bow(180,55,shade(T.c,.15),1.2)
    if D=='braid':
        p+=line('M150 41C152 78 208 78 210 41 M180 68V195 M111 191Q180 197 249 191',A,6,.98)
        p+=both(line('M124 100H158 M124 154H158',A,6,.99)+line('M124 104V120H158V104 M124 157V179H158V157',T.edge,1,.92))
        p+=buttons(180,[85,113,143,172],'#c69b5a',4.1)
    if D=='trench':
        p+=path('M113 59L130 51 164 110 119 119Z',shade(T.c,.06),T.edge)+both(path('M86 67L133 49 137 58 91 78Z',T.c,T.edge)+button(127,56,A))
        p+=buttons(199,[114,139,183],A)
    if D in ['zip','shell','puffer','halfzip']:
        if D in ['shell','halfzip']:
            p+=path('M114 54L151 39Q180 62 209 39L246 54 242 86H118Z',A,T.edge)
            p+=both(path('M114 54L113 85 80 98Q90 66 114 54',A,T.edge))
        p+=line('M180 32V'+str(109 if D=='halfzip' else 195),T.edge,7,1)+line('M180 32V'+str(109 if D=='halfzip' else 195),ivory,1.3,.98)+rect(176,41,8,18,'#bfc1bc',2,T.edge)
        p+=both(line('M123 165L149 139',T.edge,6,.92)+line('M123 165L149 139',ivory,1.2,.9))
    if D=='hood':
        p+=path('M132 130H228Q230 154 240 160V177H120V160Q130 155 132 130Z',T.c,T.edge)+both(line('M151 57L155 111',A,4,1)+button(151,57,T.edge,3.1))
    if D=='sailor':
        p+=both(path('M112 52L148 37 180 99 120 77Z',ivory,T.edge))+line('M120 50L124 72 180 94 236 72 240 50',A,4,1)+bow(180,94,T.edge,.83)
    if D=='varsity':
        p+=both(line('M122 164L148 141',A,7,1))+line('M111 188Q180 194 249 188 M149 42C156 80 204 80 211 42',A,4,.96)
    if D=='bibfront':
        p+=line('M150 43Q151 62 173 62L180 87 187 62 Q209 62 210 43',A,4,1)
        p+=both(line('M138 50Q144 74 165 74L177 103',A,2,.9)+petal(148,86,A,.52))
    return p
def knot(x,y,c):
    return group(path('M0 0 C-24 -14 -26 12 0 0 C24 12 26 -14 0 0', 'none',shade(c,-.33),4)+line('M0 0 C-24 -14 -26 12 0 0 C24 12 26 -14 0 0',c,2.7,1)+button(0,0,c,3.8),f'translate({x} {y})')
def ornament():
    p=''
    if D in ['trench','beltshirt','sidebelt','fold','buckle','sash','starbelt','bowbelt','waves','tux']:
        y=155 if D=='trench' else 173
        c=T.c if D in ['trench','beltshirt','sidebelt','buckle'] else A
        x0=129 if dress and D!='tux' else 117
        p+=rect(x0,y-7,360-2*x0,14,c,3,shade(c,-.36))
        if D in ['trench','beltshirt','sidebelt']: p+=path(f'M{202 if D=="sidebelt" else 168} {y-7}h24v14h-24Z','none',A,4.5)
        if D=='buckle': p+=group(circ(0,0,7,T.c,A)+path('M-9 0A9 7 0 1 1 9 0A9 7 0 1 1 -9 0','none',A,3),'translate(180 173) scale(1.4 1)')
    if D in ['waisttie','peplum','sash','bowbelt','bow','tiefront','bigbow']:
        x,y,s={'bigbow':(103,77,1.54),'peplum':(125,150,.9),'sash':(132,172,1.14),'tiefront':(180,81,.66),'waisttie':(125,162,.83)}.get(D,(180,173,1.0))
        p+=bow(x,y,T.c if D in ['waisttie','peplum'] else A,s)
    if D=='crystal': p+=''.join(button(x,53+10*sin((x-120)*pi/120),A,2.7) for x in range(121,241,7))
    if D=='drape':
        for j in [0,10,20]:
            p+=path(f'M{217+j} {39+j*.5} Q211 {94+j} 117 {128+j} Q204 {108+j} {217+j} {39+j*.5}',white,op=.27)
        p+=button(124,146,A,7)
    if D=='fan':
        for i in range(5):
            p+=group(path('M0 0L-22 -52 -2 -62Z',shade(T.c,.10+i*.055),T.edge),f'translate(225 83) rotate({i*17-26})')
        p+=button(225,83,A,7)
    if D=='clasp':
        p+=T.panel('M151 39 Q179 80 209 39 Q280 54 302 156 Q242 182 180 106 Q118 182 58 156 Q80 54 151 39Z')+both(line('M147 60L87 147 M152 74L114 139',T.edge,2,.48))+button(216,68,A,8)
    if D in ['chinesevest','bamboo']: p+=''.join(knot(180,y,A) for y in range(63,186,27))
    if D in ['magnolia','diagonal','orchid','plum']:
        p+=line('M154 30Q180 38 206 30 M180 35V49Q231 65 244 102',A,3.5,1)
        p+=''.join(knot(x,y,A) for x,y in [(180,46),(207,63),(230,83)])
    if D in ['magnolia','plum','orchid','bamboo']:
        p+=line('M122 139Q149 115 131 61 M139 104L165 81 M141 94L123 80', '#655244' if D!='orchid' else A,2.1,.95)
        for x,y in [(135,67),(161,86),(124,82),(138,111)]:
            if D=='bamboo':
                p+=group(path('M0 0Q15 -35 24 -27Q22 -12 0 0 M0 0Q-18 20 -14 27Q3 13 0 0 M0 0Q18 3 23 12Q8 13 0 0',A),f'translate({x} {y})')
            else: p+=petal(x,y,A,.78 if D=='plum' else 1.0,True)
    return p

inner=Fabric('f4eddf:slub','inner',ivory)
background=['#f8f5ef','#f7f2eb','#faf6ef','#f6f3ed']
def export(filename,w):
    subprocess.run(['inkscape',str(ROOT/'wardrobe.svg'),'-o',str(ROOT/filename),'-w',str(w),'--export-png-color-mode=RGB_8'],check=True)

if __name__ == '__main__':
    closeups = [s.split('|') for s in (ROOT/'closeups.txt').read_text(encoding='utf-8').splitlines()
                if s and not s.startswith('#')]
    assert len(closeups) == 48 and all(len(row)==2 for row in closeups)
    for raw in (ROOT/'looks.txt').read_text(encoding='utf-8').splitlines():
        if not raw or raw.startswith('#'): continue
        if raw.startswith('['):
            section=raw.strip('[]')
            continue
        name,style,palette,zh,tail,en,tailEN=raw.split('|')
        N,S,L,D=style.split()
        index=len(entries)
        code=f'W{index+1:02}'
        up,down,accent=palette.split()
        A='#'+accent
        T,B=Fabric(up,code+'u',A),Fabric(down,code+'d',A)
        trousers=L in ['jeans','jogger','bib','shorts','wide','tailored','taper','culotte','cargo','straight','jumpsuit']
        dress=L in ['sheath','shirtflare','tea','full','tier','flarelong','alineD','column','mermaid','ball','qipao','jumpsuit']
        neck=({'shirt':'stand','polo':'stand','camp':'wrap','lapel':'wrap','mandarin':'stand','petal':'crew','cross':'wrap','one':'wide','off':'wide','square':'wide','boat':'wide','split':'crew'}).get(N,N)
        sleeve='bare' if S=='bare' else 'short' if S in ['puff','elbow','loose','offshort','short','cape'] else 'long'
        shape='short' if L in ['shorts','tennis'] else 'coat' if D in ['trench','shell','double'] else 'pants' if trousers else 'dress'
        base={'pants':4 if L in ['jeans','bib'] else 0,'short':3,'dress':5 if N=='mandarin' or L=='qipao' else 1,'coat':2}[shape]
        entries.append(dict(code=code,kind='outfit',name=name,group=section,zh=zh+'，'+tail,en=en+', '+tailEN,base=base,file='wardrobe.png',aspect=.75,cols=8,rows=6,index=index,swatch=T.c,shape=shape,neck=neck,sleeve=sleeve,upperZh=closeups[index][0],upperEn=closeups[index][1]))
        cloth=(pants() if trousers else skirt())+top()+ornament()
        if L in ['shorts','tennis']:
            cloth=group(cloth,'translate(0 33)')
        back=rect(0,0,360,480,background[index%4])
        atlas.append(group(back+cloth,f'translate({index%8*360} {index//8*480})'))
    assert len(entries)==len({it['name'] for it in entries})==48
    assert all(it['neck'] in ['crew','stand','wrap','wide','halter'] for it in entries)
    svg='<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="2880" viewBox="0 0 2880 2880" stroke-linejoin="round" stroke-linecap="round"><defs>'+''.join(defs)+'</defs>'+''.join(atlas)+'</svg>'
    (ROOT/'cards.json').write_text(json.dumps(entries,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    (ROOT/'wardrobe.svg').write_text(svg,encoding='utf-8')
    export('preview.png',960)
    if '--preview' not in sys.argv:
        export('wardrobe.png',2880)
        assert (ROOT/'wardrobe.png').stat().st_size<12*1024**2
