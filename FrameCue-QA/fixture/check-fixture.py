"""Independently parse the local GLB fixture and verify rigid and blended skinning."""
import hashlib, json, math, struct, sys
from pathlib import Path

data = Path(sys.argv[1]).read_bytes()
magic, version, size, n, tag = struct.unpack_from('<4sIII4s',data)
assert (magic,version,size,tag)==(b'glTF',2,len(data),b'JSON')
doc = json.loads(data[20:20+n])
assert n%4==0 and len(doc['buffers'])==len(doc['skins'])==len(doc['scenes'])==1
assert doc['asset']['extras']['framecue']==dict(schema=1,model='fc-rig-test',fixture=True,license='MIT',author='FrameCue',unit='m',rest='T',front='+Z',up='+Y',adult=True)
m,tag = struct.unpack_from('<I4s',data,20+n)
assert (tag,m)==(b'BIN\0',size-28-n)
assert doc['buffers']==[{'byteLength':m}]
binary = memoryview(data)[28+n:]
seen=set()
def read(i):
    a=doc['accessors'][i]
    v=doc['bufferViews'][a['bufferView']]
    t={5126:'f',5123:'H'}[a['componentType']]
    k={'VEC3':3,'VEC4':4,'MAT4':16,'SCALAR':1}[a['type']]
    fmt='<'+str(k)+t
    start=v.get('byteOffset',0)+a.get('byteOffset',0)
    assert v['buffer']==0 and start%4==0 and v['byteLength']==a['count']*struct.calcsize(fmt)
    end=start+v['byteLength']
    assert 0<=start<end<=m
    pairs=list(struct.iter_unpack(fmt,binary[start:end]))
    assert all(math.isfinite(x) for row in pairs for x in row)
    if 'min' in a:
        assert a['min']==list(map(min,zip(*pairs)))
        assert a['max']==list(map(max,zip(*pairs)))
    seen.add(i)
    return pairs
nodes=doc['nodes']
skin=doc['skins'][0]
world={}
def walk(i,parent=(0,0,0)):
    assert i not in world
    node=nodes[i]
    assert node.get('rotation',[0,0,0,1])==[0,0,0,1]
    world[i]=tuple(x+y for x,y in zip(parent,node.get('translation',[0,0,0])))
    for child in node.get('children',[]):walk(child,world[i])
for root in doc['scenes'][0]['nodes']:walk(root)
assert len(world)==len(nodes)==65
required={'Hips','Spine','Chest','Neck','Head'}
for side in ('Left','Right'):
    required.update(side+x for x in ('Eye','Shoulder','UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','Toes'))
    required.update(side+d+str(i) for d in ('Thumb','Index','Middle','Ring','Little') for i in range(1,4))
joints=skin['joints']
assert len(required)==len(joints)==53
assert {nodes[i]['name'] for i in joints}==required and nodes[skin['skeleton']]['name']=='Hips'
mats=read(skin['inverseBindMatrices'])
errors=[]
for j,mat in zip(joints,mats,strict=True):
    assert mat[:12]==(1,0,0,0,0,1,0,0,0,0,1,0) and mat[15]==1
    errors.append(max(abs(v+o) for v,o in zip(mat[12:15],world[j])))
assert max(errors)<1e-6
meshes=doc['meshes']
assert [a['name'] for a in meshes]==['Body','Hair','Jeans','Cardigan','TopA','TopB','TopC','Shoes','HandL','HandR','ThumbL','ThumbR']
used=set()
rest=[]
blend=0
tris=0
bounds=[]
eyes=[]
for i,mesh in enumerate(meshes):
    [node]=[n for n in nodes if n.get('mesh')==i]
    assert node['skin']==0 and node['name']==mesh['name']
    [prim]=mesh['primitives']
    assert prim['mode']==4 and prim['material']==i
    material=doc['materials'][i]
    assert material['name']==node['name']
    pbr=material['pbrMetallicRoughness']
    assert all(0<=x<=1 for x in pbr['baseColorFactor'])
    assert 0<=pbr['roughnessFactor']<=1
    p,norm,idx,w=(read(prim['attributes'][k]) for k in ('POSITION','NORMAL','JOINTS_0','WEIGHTS_0'))
    assert len(p)==len(norm)==len(idx)==len(w)
    assert all(abs(math.hypot(*v)-1)<1e-6 for v in norm)
    bounds.extend(p)
    for v,jj,ww in zip(p,idx,w):
        assert abs(sum(ww)-1)<1e-6 and min(ww)>=0 and min(jj)>=0 and max(jj)<53
        used.update(k for k,s in zip(jj,ww) if s)
        blend+=sum(s>0 for s in ww)>1
        # Evaluate the full linear blend at rest in world coordinates.
        for k in range(3):
            q=sum(s*(v[k]+mats[j][12+k]+world[joints[j]][k]) for j,s in zip(jj,ww))
            rest.append(abs(q-v[k]))
    indices=[v[0] for v in read(prim['indices'])]
    assert not len(indices)%3 and set(indices)==set(range(len(p)))
    for k in range(0,len(indices),3):
        a,b,c=[p[q] for q in indices[k:k+3]]
        u=[x-y for x,y in zip(b,a)];v=[x-y for x,y in zip(c,a)]
        area=math.hypot(*(u[t]*v[t-2]-u[t-2]*v[t] for t in range(3)))
        assert area>1e-12
    tris+=len(indices)//3
    if 'targets' in prim:
        assert mesh['extras']['targetNames']==['BlinkLeft','BlinkRight']
        for target,side in zip(prim['targets'],('Left','Right'),strict=True):
            delta=read(target['POSITION'])
            moving=[k for k,d in enumerate(delta) if math.hypot(*d)>1e-7]
            assert len(delta)==len(p) and moving
            assert all(nodes[joints[idx[k][0]]]['name']==side+'Eye' for k in moving)
            eyes.append([mesh['name'],side,len(moving)])
assert len(used)==53 and len(seen)==len(doc['accessors'])
assert max(rest)<1e-6 and blend>0
assert min(q[1] for q in bounds)==0
print(json.dumps(dict(bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),joints=len(used),meshes=len(meshes),materials=len(doc['materials']),accessors=len(seen),vertices=len(bounds),triangles=tris,blendedVertices=blend,blink=eyes,bindMaxM=max(errors),skinAtRestMaxM=max(rest),boundsM=[list(map(min,zip(*bounds))),list(map(max,zip(*bounds)))]),indent=2))
