# rounds: parts that overlap go to different ones. parit.json -> kierrokset.json {id:1..8}
import json,os,collections
P=json.load(open(os.environ.get('SI','../bins')+'/data/osat.json'))['parts'];A=json.load(open('parit.json'));N=8
G=collections.defaultdict(dict)
for k,w in A.items():
    a,b=int(k)//10000,int(k)%10000;G[a][b]=G[b][a]=G[a].get(b,0)+w
o=sorted(range(len(P)),key=lambda i:-sum(1 for w in G[i].values() if w>8)*1e3-sum(G[i].values()));c={};use=[0]*N;miss=0
for i in o:
    s=[0]*N
    for j,w in G[i].items():
        if j in c:s[c[j]]+=w
    m=min(s);r=next(k for k in range(N) if s[k]<=m);c[i]=r;miss+=m;use[r]+=1
json.dump({P[i]['id']:r+1 for i,r in c.items()},open('kierrokset.json','w'));print('kierrokset',use,'jää yhteen',miss,'mm2/taso /',sum(A.values()))
