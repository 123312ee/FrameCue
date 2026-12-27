"""Original FrameCue garment flats and prompt data, L01–L16.
Place beside art/wardrobe/build.py, or pass --base PATH/TO/build.py.
Requires Python 3.10+ and Inkscape. No dependencies on private collections.
"""
import argparse
from pathlib import Path
import importlib.util
import json
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base', type=Path, default=ROOT/'build.py')
parser.add_argument('--preview', action='store_true')
args = parser.parse_args()
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('wardrobe_base', args.base)
g = importlib.util.module_from_spec(spec)
spec.loader.exec_module(g)
path, line, rect, circ = g.path, g.line, g.rect, g.circ
both, bow, petal, button, shade, group = g.both, g.bow, g.petal, g.button, g.shade, g.group
ivory = g.ivory

# Each row keeps neckline, lower cut and fabric separate so a fabric override
# never inherits the old lining or textile. The shot comes from the pose card.
data = """晴空滚边睡衣|camp long straight patch|8cb8cc:slub 8cb8cc:slub f9efda|I02 R01 11 0
晴蓝色开领睡衣，象牙白滚条沿领缘和门襟转折|长袖，方贴袋与直筒睡裤脚沿用白色滚边|细密棉府绸平整不透，袖口留出折边
a sky blue pajama shirt with ivory piping along the notched collar and opening|a trimmed patch pocket, long sleeves and matching straight pajama pants with piped cuffs|opaque cotton poplin with smooth folded edges
草莓奶霜灯笼短裤|petal puff shorts buttons|dd8190:dot e78d98:dot fbf0dc|I16 R03 11 8
草莓粉圆点上衣，奶油白双瓣小翻领下系小结，短泡袖|同色灯笼短裤在裤口抽细褶，边缘镶乳白细边|双层棉布有细小的绉纹，裤腿有完整衬里
a strawberry pink dotted top with puff sleeves and a bow beneath a cream petal collar|matching bloomer shorts gathered at ivory-edged leg openings|double-layer cotton with a fine crinkle and fully lined shorts
苔色披领晨袍|wrap widearm flarelong belt|6d887c:slub 6d887c:slub e0d7b3|I15 R09 0 0
苔绿色晨袍，宽披领交叠，浅米色滚边接过肩线|宽袖收边，腰带绕到一侧系结，前片交叠到脚踝，两侧缝大贴袋|厚实棉麻外袍搭配同色不透长内裙
a moss green robe with a broad shawl collar and beige piping across the shoulders|wide sleeves, patch pockets, a side-tied belt and overlapping ankle-length panels|substantial linen and cotton over a matching opaque full-length dress
麦芽亨利领套装|crew long jogger henley|d0a369:rib 6d5c51:rib 624433|I34 R06 11 0
麦芽色圆领上衣，短门襟排三枚深棕小扣，落肩长袖|袖口收窄，搭咖啡色束脚长裤，裤腰系奶白抽绳|细密华夫格棉料，暖光下可见浅浅的方形凹纹
a malt gold Henley with dropped shoulders and three brown buttons on a short placket|slim cuffs and coffee brown joggers with an ivory drawstring|dense waffle cotton with a fine grid of shallow dimples
柚花长衬衫裙|shirt elbow shirtflare buttons|f5e3c7:flower f5e3c7:flower d88343|I21 R10 0 0
米白色长衬衫裙，尖领两侧散落橙色小花|翻边中袖，中线排橘色圆扣，圆弧下摆过膝|双层纱布细软，内层不透，门襟与弧形裙边平整
an ivory house dress with a point collar and tiny orange blossoms|turned elbow sleeves, orange buttons down the center and a curved below-knee hem|soft double gauze with an opaque inner layer
靛青竹叶系带套装|cross bell culotte goldtrim|305878:leaf 294862:slub b7d3ca|I31 R12 0 0
靛青短罩衫，交领镶浅青宽边，肩头饰细小竹叶纹|前襟在腰侧系紧，七分喇叭袖，配深蓝阔腿裙裤|不透的竹节棉布，袖缘和裤口压细密双线
an indigo wrap jacket with a wide jade collar band and bamboo leaves on the shoulders|a side tie, three-quarter bell sleeves and dark blue culottes|opaque slub cotton with double rows of stitching at the cuffs and hems
明黄水手领短套装|crew loose shorts sailor|efbf4e 364f78:twill 354975|I22 R04 0 0
明黄色家居上衣，宽大白色水手领镶海军蓝滚边，领下系蓝结|宽短袖，藏蓝直筒短裤的裤脚镶两道明黄窄边|细密运动棉布，衣身不透，裤侧有双排缝线
a sunflower yellow lounge top with a broad white sailor collar, navy piping and a blue bow|loose short sleeves and straight navy shorts with twin yellow hem bands|opaque cotton jersey with double side seams
紫藤短披衫与家居裙|square bishop tier twin|9988b4 f4e8d7:slub e1d5f4|I03 R07 0 0
奶白方领家居裙，肩头披紫藤色短外衫，领下系对襟细带|长灯笼袖收在手腕，短衫下露出三层抽褶中长裙|外衫为细软针织，裙身有全长棉衬，光线下保持不透
an ivory square-neck house dress under a wisteria bolero with fine ties|long bishop sleeves and three gathered tiers falling to mid-calf|a soft knit bolero and a fully lined opaque cotton dress
黑莓花藤鱼尾礼服|boat long mermaid vines|3f2843 402743 b98ba9|M19 SC19 4 0
黑莓紫浅船领晚礼服，肩头蔓延浅紫花枝|长袖贴腕，腰线收窄，六片鱼尾摆从膝下展开|肩袖用花枝蕾丝，袖面可透光，衣身与长裙由深紫色不透全衬固定遮盖
a blackberry purple gown with a boat neck and lilac vines across the shoulders|fitted long sleeves, a narrow waist and six mermaid panels flaring below the knees|open floral lace sleeves and a continuous opaque plum lining fixed beneath the bodice and skirt
水蓝星点多层舞裙|halter bare ball stars|628ba8 87adc7 fff5c5|M12 SC05 3 0
水蓝色高挂脖礼裙，领口放射出浅金星点|腰头系深蓝细带，两道弧形裙缘错层铺开成钟形长摆|透明星点网纱罩在不透的蓝色连身裙外，内层从领口固定至裙脚
a water blue halter gown with gold stars radiating from a high neck|a slim navy belt and staggered curved tiers forming a full bell skirt|transparent star netting over an opaque blue dress securely lined from neck to hem
柑橙单肩长披带|one bare column trailing|d85a35 d85a35 f6a477|M11 SC07 9 0
柑橙单肩礼服，斜领顶端以圆扣别住同色长披带|长披带在肩后分成两幅，直筒裙摆落到脚面|披带用轻雾薄纱，衣身与长裙为完整不透的绉缎，肩扣固定
a tangerine one-shoulder gown with a round clasp at the high end of the diagonal neckline|two long drapes trailing from the shoulder behind a floor-length column skirt|misty voile drapes secured by the clasp over an opaque crepe satin gown
翡翠花窗立领裙|mandarin elbow qipao jade|166250 1c6b59 d2b985|M40 SC28 0 0
翡翠绿立领裙，领缘镶金线，肩上铺对称菱形花窗纹|五分袖，腰侧一排小金扣，直身裙过膝，裙边重复花窗纹|花窗纹由镂空蕾丝构成，衣身贴合翠绿不透内衬，只有袖片透光
an emerald dress with gold piping at the stand collar and a diamond lattice yoke|elbow sleeves, small gold side buttons and a straight below-knee skirt with a matching lattice border|openwork lace over an opaque emerald lining secured throughout the dress, with light passing only through the sleeves
葡萄酒红点纱灯笼袖|square bishop full dotted|892942 892942 f3b596|M47 SC18 0 0
酒红方领晚装，肩头聚起圆点灯笼袖，领口镶淡金细边|袖口收窄，侧腰别浅金结，宽圆摆垂至小腿|半透明圆点雪纺袖搭配完整不透的酒红色衣身和裙片
a wine red square-neck dress with dotted bishop sleeves and pale gold piping|narrow cuffs, a gold bow at one side and a full calf-length circle skirt|translucent dotted chiffon sleeves with a completely opaque wine red bodice and skirt
香草白绣花蓬裙|off offshort tea scallops|e6d9ba e4d5b2 947d54|M07 SC25 2 2
香草白露肩礼裙，宽折边绕过上臂，领边绣小朵雏菊|收腰短袖，蓬松裙摆过膝，底缘裁成扇贝形|裙脚外罩透明欧根纱，胸腰及裙身配固定不透内衬，透光边只在膝下
a vanilla white off-the-shoulder dress with tiny daisies embroidered on a folded band|short sleeves, a fitted waist and a full below-knee skirt with a scalloped edge|a sheer organza border below the knees over a dress with a fixed opaque lining throughout
暮紫双层披风礼裙|crew cape flarelong wings|614368 614368 c9a2c9|M46 SC24 5 0
暮紫色圆领礼服，肩前一对小扣固定双幅短披风|披风侧摆低垂，细腰带以下为纵向分片的及踝长裙|半透明渐紫雪纺披风搭配深紫色整件不透内裙，裙身随动作保持覆盖
a dusky violet round-neck gown with twin shoulder clasps holding a split cape|dipping cape edges, a slim belt and vertical panels reaching the ankles|a translucent violet chiffon cape over an opaque deep purple dress that stays covered in motion
夜湖蓝银线长礼服|wrap bell flarelong moon|183552 244f6e b6d9df|I10 R02 4 0
夜湖蓝交叠V领礼服，细银线沿领边向一侧汇合|七分喇叭袖口缀弦月纹，侧腰扣住整片长裙，外裙呈弧面交叠|银线细网纱外裙与宽袖透光，内层蓝色不透长裙固定在肩腰，前后覆盖稳定
a midnight blue wrap gown with silver lines tracing a crossover V|three-quarter bell sleeves with crescent cuffs, a side clasp and curved overlapping skirt panels|silver-thread mesh sleeves and overskirt over an opaque long blue dress anchored at the shoulders and waist for secure coverage"""

# Sleeve overlays use the same edge as the matching sleeve piece in build.py.
# Pattern tiles are drawn locally. The inner dress remains a solid silhouette.
def motif(key, color, pattern='lace'):
    tile = {
       'lace': line('M0 14Q7 5 18 2M0 2Q8 5 18 14',color,1.15,.95)+petal(8,8,color,.48),
       'star': path('M8 0L10 6L16 8L10 10L8 16L6 10L0 8L6 6Z',color),
       'dot': circ(4,4,2.35,color)+circ(13,13,2.35,color),
       'grid': line('M0 0L18 18M0 18L18 0',color,1.6,.92)+circ(9,9,2.7,color),
       'mesh': line('M0 0L18 18M0 18L18 0M0 9L9 0M9 18L18 9M9 0L18 9M0 9L9 18',color,.8,.89)
    }[pattern]
    g.defs.append(f'<pattern id="{key}" width="18" height="18" patternUnits="userSpaceOnUse">{tile}</pattern>')
    return f'url(#{key})'

def sleeve(detail):
    if detail not in ['vines','jade','dotted','moon']: return g.sleeves()
    d,texture = {
      'vines': ('M120 53Q101 48 78 109L43 198 72 208 111 127 129 92Z','lace'),
      'jade': ('M121 51Q96 53 63 151L94 163 128 85Z','grid'),
      'dotted': ('M119 52Q90 55 52 124Q14 180 48 191L45 204 69 211 74 198Q92 199 96 151L124 87Z','dot'),
      'moon': ('M121 52Q97 54 73 98L23 162Q42 185 84 191L131 80Z','mesh')
    }[detail]
    edge={
      'vines':'M48 187L78 197','jade':'M69 140L99 152',
      'dotted':'M48 190L75 197','moon':'M30 155Q58 178 86 181'
    }[detail]
    return both(path(d,T.c,T.edge,1.8,.39)+path(d,motif(code+'s',T.edge,texture),T.edge,1.3,.95)+line(edge,T.c,7,.98)+line(edge,A,1.8,.96))

def accent():
    p=''
    if number==1:
        p+=both(line('M147 38L140 47 151 78 166 76 180 92',A,3,1)+line('M48 188L77 199 M94 430H165',A,4,1))
        p+=line('M180 92V193 M121 100H163',A,3,1)+g.buttons(180,[110,137,163,187],A,3.6)
    elif number==2:
        p+=bow(180,76,A,.65)
        d='M120 217H240Q287 254 275 332L265 349H186L180 313L174 349H95Q65 299 120 217Z'
        p+=B.panel(d)+rect(119,215,122,17,B.c,3,B.edge)+line('M122 224H238',A,3,1)
        p+=both(path('M93 338H176V354H93Z',B.c,B.edge)+line('M94 347H175',ivory,4,1))
        for j in range(10): p+=both(line(f'M{98+8*j} 338l{-4+j} -16',B.edge,1.4,.53))
    elif number==3:
        p+=path('M147 40L180 79 213 40 201 37H159Z',T.fill,T.edge)
        p+=line('M146 40L180 87 M215 40 Q180 90 132 163 Q115 260 130 426',A,11,1)
        p+=both(line('M28 162L87 187',A,9,1)+g.pocket(105,236,48,57,T.c,False))
        p+=rect(128,166,104,17,T.c,3,T.edge)+path('M208 171L198 272 218 265 221 178 246 252 258 245 223 169Z',T.fill,T.edge)
        p+=bow(219,175,T.c,.68)
    elif number==4:
        g.defs.append('<pattern id="waffle" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 2H8 M0 6H8" stroke="#78552e" stroke-width=".7" opacity=".25"/></pattern>')
        p+=path('M116 65L180 75 244 65 250 194H110Z','url(#waffle)')
        p+=rect(171,68,18,69,T.c,3,T.edge)+g.buttons(180,[79,103,125],A,4.2)
        p+=both(line('M49 187L77 197',T.edge,6,.8))
    elif number==5:
        p+=line('M180 94V406',T.edge,1.4,.69)+g.buttons(180,range(195,411,28),A,3.4)
        p+=both(line('M69 142L98 153',A,5,.97)+line('M70 137L97 147',ivory,4,.92))
    elif number==6:
        p+=both(line('M30 155Q58 178 86 181',A,8,1)+line('M73 400H169',A,3,.94))+bow(126,154,A,.8)
    elif number==7:
        p+=both(line('M89 362H165 M89 350H165',T.c,5,1))
    elif number==8:
        p+=path('M150 75H210L233 174H128Z',B.fill,B.edge)
        p+=both(path('M145 41L166 82Q156 150 126 154L114 101 115 54Z',T.fill,T.edge)+line('M145 44L163 83Q151 145 127 150',A,4,.88))
        p+=line('M156 88H204',T.c,5,1)+bow(180,90,T.c,.87)
    elif number==9:
        p+=both(line('M119 58Q144 102 168 136Q126 243 132 293',A,2.2,.95))
        for j in range(9):
            p+=both(petal(121+5*j,59+j*9,A,.55+.1*(j%3)))
        p+=both(path('M151 191Q131 261 139 316Q150 242 164 195Z',motif(code+'l',A)))
    elif number==10:
        d='M130 181Q59 191 19 366Q167 412 341 366Q315 219 230 181Z'
        p+=path(d,T.c,T.edge,1.2,.27)+path(d,motif(code+'l',A,'star'),B.edge,1.1,.87)
        p+=path('M130 176Q77 200 47 306Q168 340 313 306Q282 204 230 176Z',A,B.edge,1.3,.21)
        p+=rect(129,167,102,16,'#2d516f',3)
        for j in range(4):
            p+=both(group(path('M0 -9L2 -2 8 0 2 2 0 9 -2 2 -8 0 -2 -2Z',A),f'translate({162-j*9} {51+j*13})'))
    elif number==11:
        p+=button(225,64,A,8)+button(225,64,ivory,4)
    elif number==12:
        pat=motif(code+'l',A,'grid')
        p+=path('M119 55L135 48L180 82L225 48L241 55Q235 96 180 109Q125 96 119 55',pat)
        p+=line('M151 28Q180 35 209 28 M119 55Q147 99 180 109Q211 101 241 55',A,2.5,1)
        p+=path('M108 370H252V403H108Z',pat)+g.buttons(223,[136,153,170,187,204],A)
    elif number==13:
        p+=line('M140 43V81H220V43',A,4,1)+rect(129,166,102,16,T.c,2,T.edge)+bow(133,177,A,1.14)
    elif number==14:
        for j in range(9): p+=petal(94+j*21,86+3*(j%2),ivory,.71)
        p+=rect(131,168,98,12,A,4)
        for j in range(-5,6):
            x=180+j*24
            y=405-abs(j)*2
            p+=path(f'M{x-13} {y}q13 39 26 0Z',T.c,A,1.15,.49)+petal(x,y+4,ivory,.6)
    elif number==15:
        d='M149 41Q68 55 24 257L90 227Q135 132 180 88Z'
        p+=both(path(d,T.c,T.edge,2,.39)+line('M147 51L58 230 M119 68L43 242',A,2.2,.86)+line('M26 249L85 219',T.c,5,.85)+button(143,55,A,6))
        p+=rect(130,172,100,8,A,2)
    else:
        d='M132 170Q95 211 52 406Q129 451 282 386Q239 256 228 172Z'
        p+=path(d,B.c,A,2,.26)+path(d,motif(code+'l',A,'mesh'),A,1.5,.53)
        p+=line('M150 39L180 87 M211 42L134 166 Q134 311 282 386',A,3.5,1)+button(134,166,A,6.7)
        p+=both(path('M51 132C24 141 36 167 63 156Q43 155 51 132Z',A,T.edge))
    return p

# Default close-ups retain visible textile cues. Their alternatives contain
# only the silhouette, color and trim, including for the eight evening pieces.
collars = [
    ('领面是平整的棉府绸','smooth cotton poplin at the collar'),
    ('细小绉纹顺着肩头延伸','fine crinkled cotton at the shoulders'),
    ('棉麻领面带有细小竹节纹','a slub linen collar'),
    ('领边可见细密华夫格纹','a fine waffle texture at the neck'),
    ('双层纱布领面柔软不透','soft opaque double gauze at the collar'),
    ('竹节棉领缘压双线','double stitching on slub cotton'),
    ('衣领用不透的细密运动棉','an opaque cotton jersey collar'),
    ('外衫有细腻的针织纹理','a fine knit texture on the bolero'),
    ('花枝蕾丝从领口延伸至肩头，衣身下有深紫色固定内衬','floral lace extending onto the shoulders with opaque plum backing on the bodice'),
    ('透明星点网纱下是固定的蓝色不透内衬','sheer star netting over opaque blue lining'),
    ('绉缎衣身不透，薄纱披带透光','an opaque crepe satin bodice with a light voile drape'),
    ('花窗蕾丝下衬不透的翡翠绿底色','openwork lace over opaque emerald backing'),
    ('酒红衣身不透，肩外的雪纺袖微微透光','an opaque wine red bodice with translucent chiffon at the shoulders'),
    ('绣花折领下有不透的固定衬布','opaque backing beneath the embroidered band'),
    ('披风透光，领下为深紫色不透内裙','a sheer cape over an opaque dark violet neckline'),
    ('银线细网纱下有固定不透的蓝色内衬','silver mesh over an opaque blue lining at the neckline'),
]
rows=data.splitlines()
assert len(rows)==48
cards,looks,art=[],[],[]
for i in range(16):
    number=i+1
    code=f'L{number:02}'
    name,style,palette,mix=rows[3*i].split('|')
    N,S,L,D=style.split()
    u,b,a=palette.split()
    pose,scene,shoes,socks=mix.split()
    uz,cz,fz=rows[3*i+1].split('|')
    ue,ce,fe=rows[3*i+2].split('|')
    A=g.A='#'+a
    T=g.T=g.Fabric(u,code+'t',A)
    B=g.B=g.Fabric(b,code+'b',A)
    g.N,g.S,g.D,g.L=N,S,D,L
    pants=L in ['wide','culotte','straight','jogger','shorts']
    g.dress=not pants
    original=g.sleeves
    if D in ['vines','jade','dotted','moon']: g.sleeves=lambda:sleeve(D)
    bottom='' if number==2 else g.pants() if pants else g.skirt()
    drawing=bottom+g.top()+accent()
    g.sleeves=original
    if number==11:
        d='M225 46Q282 131 334 379L300 359 279 400Q249 245 222 60Z'
        drawing=path(d,A,T.edge,2,.55)+line('M235 65Q269 140 300 357',T.edge,2,.38)+drawing
    if L=='shorts': drawing=group(drawing,'translate(0 39)')
    art.append(group(rect(0,0,360,480,g.background[i%4])+drawing,f'translate({i%8*360} {i//8*480})'))
    shape='short' if L=='shorts' else 'pants' if pants else 'dress'
    neck={'mandarin':'stand','wrap':'wrap','cross':'wrap','halter':'halter','crew':'crew','petal':'crew','shirt':'stand','camp':'wrap'}.get(N,'wide')
    length='bare' if S in ['bare','cape'] else 'short' if S in ['puff','loose','offshort','elbow'] else 'long'
    cutZ=uz+'，'+cz
    cutE=ue+', '+ce
    cards.append(dict(code=code,kind='outfit',name=name,group='居家时光' if i<8 else '轻纱礼服',
        zh=cutZ+'，'+fz,en=cutE+', '+fe,cutZh=cutZ,cutEn=cutE,upperZh=uz+"，"+collars[i][0],upperEn=ue+", "+collars[i][1],upperCutZh=uz,upperCutEn=ue,
        base=3 if L=='shorts' else 0 if pants else 5 if N=='mandarin' else 1,
        file='lounge.png',cols=8,rows=2,index=i,aspect=.75,swatch=T.c,lower=B.c,shape=shape,neck=neck,sleeve=length,
        hosiery=L in ['shorts','tea','full','qipao','shirtflare']))
    looks.append(dict(outfit=code,pose=pose,scene=scene,shoes=int(shoes),hosiery=int(socks)))
assert len({l['pose'] for l in looks}) == len({l['scene'] for l in looks}) == len(looks)
svg='<svg xmlns="http://www.w3.org/2000/svg" width="2880" height="960" viewBox="0 0 2880 960" stroke-linejoin="round" stroke-linecap="round"><defs>'+''.join(g.defs)+'</defs>'+''.join(art)+'</svg>'
(ROOT/'lounge.svg').write_text(svg,encoding='utf8')
for f,records in [('lounge-cards.json',cards),('lounge-looks.json',looks)]:
    (ROOT/f).write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
for f,w in [('lounge-preview.png',1152),('lounge.png',2880)]:
    subprocess.run(['inkscape',str(ROOT/'lounge.svg'),'-o',str(ROOT/f),'-w',str(w),'--export-png-color-mode=RGB_8'],check=True)
    if args.preview: break
