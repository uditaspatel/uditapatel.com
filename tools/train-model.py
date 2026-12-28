# Trains the small language model on the home page: python3 train-model.py 2
# Needs numpy and Shakespeare's plays as c.txt (the tinyshakespeare text file).
import numpy as np,re,json,base64,time,sys
seed=int(sys.argv[1]);rng=np.random.default_rng(seed)
t=open('c.txt').read();t=re.sub(r"^[^\n]*:\n","",t,flags=re.M).lower().replace("'","");t=re.sub(r"[^a-z]+"," ",t)
X=np.array([0 if c==' ' else ord(c)-96 for c in t],dtype=np.int64);n=int(len(X)*.95)
C,E,H,V=10,8,48,27;f=np.float32
P=[rng.normal(0,.3,(V,E)),rng.normal(0,1/np.sqrt(C*E),(C*E,H)),np.zeros(H),rng.normal(0,1/np.sqrt(H),(H,H)),np.zeros(H),rng.normal(0,.05,(H,V)),np.zeros(V)]
P=[p.astype(f) for p in P];M=[np.zeros_like(p) for p in P];S=[np.zeros_like(p) for p in P]
W=np.lib.stride_tricks.sliding_window_view(X,C+1)
def fw(P,b):
    e=P[0][b[:,:C]].reshape(len(b),-1);a=np.tanh(e@P[1]+P[2]);h=np.tanh(a@P[3]+P[4]);z=h@P[5]+P[6];z-=z.max(1,keepdims=True);p=np.exp(z);p/=p.sum(1,keepdims=True);return e,a,h,p
def loss(P,W):
    b=W[rng.integers(0,len(W),20000)];return -np.log(fw(P,b)[3][np.arange(len(b)),b[:,C]]).mean()
T=60000;B=384;t0=time.time();LIM=95
i=0
while True:
    i+=1;fr=(time.time()-t0)/LIM
    if fr>=1:break
    lr=.004*(1-fr)**1.2+2e-5
    b=W[rng.integers(0,n-C,B)];e,a,h,p=fw(P,b);p[np.arange(B),b[:,C]]-=1;p/=B
    g=[None]*7;g[5]=h.T@p;g[6]=p.sum(0);d=(p@P[5].T)*(1-h*h);g[3]=a.T@d;g[4]=d.sum(0);d=(d@P[3].T)*(1-a*a);g[1]=e.T@d;g[2]=d.sum(0)
    de=(d@P[1].T).reshape(-1,E);ge=np.zeros_like(P[0]);np.add.at(ge,b[:,:C].ravel(),de);g[0]=ge
    for k in range(7):
        M[k]+=.1*(g[k]-M[k]);S[k]+=.001*(g[k]**2-S[k]);P[k]-=(lr*M[k]/(1-.9**i)/(np.sqrt(S[k]/(1-.999**i))+1e-8)).astype(f)
q=[];Q=[]
for p in P:
    s=float(abs(p).max()/127);r=np.round(p/s).astype(np.int8);q.append(r*f(s));Q.append([s,r])
print(seed,i,'val',loss(P,W[n:]),'quant',loss(q,W[n:]),'params',sum(p.size for p in P))
raw=b''.join(r.tobytes() for s,r in Q);json.dump({'scales':[round(s,7) for s,_ in Q],'data':base64.b64encode(raw).decode()},open(f'm{seed}.json','w'))
r2=np.random.default_rng(1)
for pr in ['to be or not ','the king of ','my lord ','the neural net']:
    s=pr
    for _ in range(70):
        x=np.array([[0 if c==' ' else ord(c)-96 for c in s[-C:].rjust(C)]+[0]]);p=fw(q,x)[3][0]**(1/.55);p/=p.sum();k=r2.choice(27,p=p);s+=' ' if k==0 else chr(96+k)
    print('  ',s)
