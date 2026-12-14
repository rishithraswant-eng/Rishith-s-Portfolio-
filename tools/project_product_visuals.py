"""Source-grounded illustrative interfaces, not captured live screenshots."""
from pathlib import Path
import json,base64,html,math,shutil

base=Path(__file__).resolve().parents[1];dist=base/'dist'
data=json.loads((dist/'projects.json').read_text(encoding='utf-8'))
source=base.parent/'work-content/assets/source-originals'
palettes=[('#17233d','#92baff','#f6b29c'),('#201723','#f38b6c','#e5c1ff'),('#122832','#6ee7d3','#8abaff'),('#142a25','#b4dd88','#f0d4a6'),('#e4e9f1','#4c65c8','#efa47e'),('#dfe8f0','#70b7d6','#263a55'),('#222437','#b0a5fb','#f2b99b'),('#172a38','#72dfdc','#d1d8ea'),('#ede6da','#cf9d5d','#413e4b'),('#d7e4d2','#66865b','#edb36b'),('#252d44','#b6c9ff','#f4b3c6'),('#10252e','#66c7c2','#e8a18e'),('#193c39','#e8d3a4','#f6a7ae')]
def rect(x,y,w,h,c,r=10,extra=''):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" {extra}/>'
def text(x,y,s,size=17,c='#dce5e6',extra=''):return f'<text x="{x}" y="{y}" font-family="Arial,sans-serif" font-size="{size}" fill="{c}" {extra}>{html.escape(str(s))}</text>'
def line(x,y,x2,y2,c,w=2,extra=''):return f'<path d="M{x} {y}L{x2} {y2}" stroke="{c}" stroke-width="{w}" fill="none" {extra}/>'
def circle(x,y,r,c,extra=''):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {extra}/>'
def path(d,c,w=3,fill='none',extra=''):return f'<path d="{d}" stroke="{c}" stroke-width="{w}" fill="{fill}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def image(file,x,y,w,h,fit='xMidYMid meet',extra=''):
 raw=base64.b64encode((source/file).read_bytes()).decode()
 return f'<image href="data:image/png;base64,{raw}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="{fit}" {extra}/>'
def grid(x,y,w,h,c='#ffffff0b'):
 return ''.join(line(x,y+i*h/5,x+w,y+i*h/5,c,1) for i in range(6))+''.join(line(x+i*w/8,y,x+i*w/8,y+h,c,1) for i in range(9))
def chart(x,y,w,h,c,phase=0):
 d=''
 for j in range(70):
  px=x+j*w/69;py=y+h*(.72-j/120+math.sin(j*.23+phase)*.08+math.sin(j*.7)*.025)
  d+=('M' if j==0 else 'L')+f'{px:.2f} {py:.2f}'
 return path(d,c,3)
def browser(x,y,w,h,title,light=False):
 return rect(x,y,w,h,'#f5f7f8' if light else '#111d27',19,extra='filter="url(#shadow)" stroke="#ffffff35" stroke-width="2"')+rect(x,y,w,44,'#e3e8ed' if light else '#202e3a',19)+''.join(circle(x+20+i*15,y+22,4,c) for i,c in enumerate(['#e2938c','#d1b77f','#88aa94']))+rect(x+95,y+11,w-190,22,'#ffffff12' if not light else '#ffffff88',7)+text(x+w/2,y+27,title,10,'#576675' if light else '#a6b5c1','text-anchor="middle"')
def pill(x,y,s,a,bg='#ffffff0a'):
 return rect(x,y,126,30,bg,15)+text(x+13,y+20,s,11,a)

for i,p in enumerate(data):
 bg,a,b=palettes[i];light=i in [4,5,8,9];ink='#223140' if light else '#edf0ee';small='#5e6d75' if light else '#9dafbd'
 defs=f'''<defs><radialGradient id="amb"><stop stop-color="{a}" stop-opacity=".4"/><stop offset="1" stop-color="{bg}"/></radialGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="{a}" stop-opacity=".15"/><stop offset="1" stop-color="{b}" stop-opacity=".05"/></linearGradient><linearGradient id="scene" x2=".8" y2="1"><stop stop-color="{a}"/><stop offset="1" stop-color="{bg}"/></linearGradient><filter id="shadow" x="-30%" y="-30%" width="170%" height="180%"><feDropShadow dx="7" dy="25" stdDeviation="24" flood-color="#030b19" flood-opacity=".35"/></filter><clipPath id="round"><rect x="125" y="325" width="650" height="380" rx="10"/></clipPath></defs>'''
 art=[rect(0,0,900,1100,bg,0),circle(520,440,610,'url(#amb)'),rect(40,40,820,1020,'none',22,'stroke="#ffffff15"')]
 title=p['name'].replace('PHANTASM — ','PHANTASM|').replace('VIT Mess & Sustainability Portal','VIT Mess').split('|')
 art+=[text(65,92,p['category'].split('/')[0].strip().upper(),13,ink,'letter-spacing="2.4" opacity=".6"')]
 for j,t in enumerate(title):art+=[text(65,174+j*44,t,56 if len(t)<20 else 40,ink,'letter-spacing="-2.2" font-weight="bold"')]
 art+=[text(65,1022,'PROJECT VISUALISATION',11,small,'letter-spacing="2"'),line(65,970,835,970,ink,1,'opacity=".15"')]
 # Every scene has a different workflow, not a reused icon with a new label.
 if i==0:
  art+=[f'<g transform="rotate(-5 450 555)">',browser(85,270,730,570,'learn-skit / study workspace'),image('learn-skit-brand.png',107,330,686,270),text(115,638,'Your revision workspace',24),pill(115,665,'MODULE CARDS',a),pill(255,665,'PRACTICE',a),pill(395,665,'NOTES',a)]
  for k in range(3):art+=[rect(115+k*214,714,199,95,'#28354b',11),text(130+k*214,748,['Resume revision','Saved questions','Mistake notebook'][k],13),line(132+k*214,773,270+k*214,773,'#8aa3cb55',4)]
  art+=['</g>',rect(525,755,264,103,'#f2b99b',18,'filter="url(#shadow)"'),text(550,801,'3,000+',38,'#25334a','font-weight="bold"'),text(550,832,'active users',16,'#25334a')]
 elif i==1:
  art+=[f'<g transform="rotate(5 450 560)">',browser(70,295,760,510,'willio / shared room'),rect(92,360,485,293,'#453444',8),rect(92,360,485,293,'url(#scene)',8),circle(410,445,58,'#f4c297'),path('M92 605L235 440 370 570 485 477 577 600V653H92Z','#3b3d50',1,'#3b3d50'),path('M318 460l58 34-58 34Z','#fff1de',1,'#fff1de'),text(605,388,'ROOM CHAT',12),text(605,436,'Everyone in sync.',15,b),text(605,478,'One shared timeline',11),line(112,695,552,695,a,4),circle(312,695,7,b),text(112,735,'Synchronized playback',16)]
  for k in range(4):art+=[circle(625+k*35,620,12,[a,b,'#d7c5a0','#beced5'][k])]
  art+=['</g>']
 elif i==2:
  art+=[browser(75,290,750,550,'signal / mission explorer'),text(108,380,'Choose the next useful action.',24),grid(110,430,445,300)]
  nodes=[(155,550),(240,485),(345,555),(295,655),(480,620),(450,465)]
  for j,(x,y) in enumerate(nodes):art+=[line(x,y,*nodes[(j+1)%6],a,2,'opacity=".45"'),circle(x,y,19,'#203a44',f'stroke="{a}" stroke-width="2"'),text(x,y+4,chr(65+j),12,a,'text-anchor="middle"')]
  art+=[rect(590,430,200,300,'#ffffff05',12),text(610,468,'MISSION TRACE',12,a),text(610,519,'Observe',17),text(610,566,'Estimate',17),text(610,613,'Select action',17),text(610,688,'Illustrative mission',11,small)]
 elif i==3:
  art+=[f'<g transform="rotate(-4 450 560)">',browser(65,280,770,570,'aarthi / forecast workspace'),text(105,381,'A forecast, with context.',27),pill(105,405,'MARKET VIEW',a),pill(245,405,'UNCERTAINTY',a),grid(105,490,525,260),chart(105,490,525,260,a)]
  for j in range(9):art+=[path(f'M420 590Q510 {565+j*8} 630 {490+j*20}',a,1,extra='opacity=".28"')]
  art+=[image('aarthi-ai-hero.png',640,490,150,170),text(650,715,'Model context',12),text(105,810,'Illustrative forecast · no investment result implied',11,small),'</g>']
 elif i==4:
  art+=[browser(70,285,760,550,'procurelink / contract workspace',True),rect(70,329,164,506,'#293d73',0),text(90,378,'ProcureLink',18,'#fff'),text(90,435,'Contracts',14,'#c2cfeb'),text(90,479,'Suppliers',14,'#c2cfeb'),text(90,523,'SupplyIQ',14,'#c2cfeb'),text(265,386,'Contract overview',25,'#283b5a'),text(265,426,'Review. Compare. Decide.',14,'#7d8a9d')]
  for j in range(4):
   art+=[rect(260,465+j*77,540,65,'#ffffff',9,'stroke="#dbe1ec"'),circle(282,497+j*77,5,a),text(302,493+j*77,['Contract review','Supplier comparison','Claims workspace','Source evidence'][j],15,'#3a4961'),text(302,516+j*77,'Illustrative workspace',10,'#8a94a5'),pill(645,481+j*77,['REVIEW','COMPARE','DRAFT','LINKED'][j],a,'#edf1fa')]
 elif i==5:
  art+=[image('phantasm-forensics-logo.png',170,210,560,370),f'<g transform="rotate(-5 450 690)">',browser(80,570,740,300,'phantasm / transaction evidence',True)]
  for j in range(6):
   x=145+j*113;y=700+math.sin(j*1.4)*45
   if j:art+=[line(x-113,700+math.sin((j-1)*1.4)*45,x,y,a,3)]
   art+=[circle(x,y,22,'#edf5fb',f'stroke="{a}" stroke-width="2"'),text(x,y+4,str(j+1),13,'#3d627c','text-anchor="middle"')]
  art+=[text(130,824,'Trace paths. Preserve the evidence.',18,'#354e63'),'</g>']
 elif i==6:
  art+=[browser(90,300,720,530,'bilio / agent session'),circle(450,505,122,'url(#scene)'),circle(450,505,82,'none',f'stroke="{a}" stroke-width="2"'),circle(450,505,52,a,'opacity=".75"'),text(450,692,'An agent that knows when to stop.',22,'#e9e1f2','text-anchor="middle"'),pill(145,747,'VOICE',a),pill(295,747,'INTERRUPTION',a),pill(445,747,'TOOL EVENTS',a)]
  for k in range(25):
   h=12+abs(math.sin(k*.6))*32;art+=[rect(270+k*15,612-h/2,5,h,b,2)]
 elif i==7:
  art+=[f'<g transform="rotate(4 450 560)">',browser(70,300,760,530,'crn / multimodal research'),text(108,390,'One moment. Several signals.',25),rect(105,435,240,330,'#ffffff05',12)]
  d='M175 695L162 590Q153 564 168 559L187 593V496Q186 474 202 478L216 579V469Q220 446 235 463L245 573V485Q255 465 266 486L274 589V539Q290 521 299 545L302 631Q293 695 270 713Z'
  art+=[path(d,a,3,'#ffffff04')]
  for j in range(3):art+=[grid(380,445+j*100,395,78),chart(380,445+j*100,395,78,[a,b,'#a2c4a1'][j],j),text(380,438+j*100,['Movement','Conversation','Temporal features'][j],11,small)]
  art+=[text(110,806,'Research visualisation · synthetic traces',11,small),'</g>']
 elif i==8:
  art+=[image('phantasm-deception-logo.png',220,218,460,370),browser(70,555,760,315,'phantasm / deception topology',True)]
  for j in range(7):
   x=133+j*103;y=710+math.sin(j*1.7)*39
   if j:art+=[line(x-103,710+math.sin((j-1)*1.7)*39,x,y,'#b5a58d',2)]
   art+=[rect(x-22,y-22,44,44,a,7),circle(x,y,7,'#f6ecd9')]
  art+=[text(109,831,'Decoy services. Reviewable events.',18,'#65533f')]
 elif i==9:
  art+=[browser(70,295,760,530,'vit mess / food systems',True),text(105,388,'From today’s menu to its ingredients.',23,'#324e3b'),rect(104,430,260,308,'#e8efe2',12),text(125,465,'Daily menu',17,'#4c6849')]
  for j in range(4):art+=[rect(124,490+j*51,220,39,'#fbfcf7',8),text(140,515+j*51,['Breakfast','Lunch','Snacks','Dinner'][j],13,'#687b60')]
  art+=[rect(390,430,405,308,'#eff3eb',12)]
  for j in range(8):
   x=435+(j%3)*120;y=480+(j//3)*80;art+=[circle(x,y,14,a,'opacity=".55"'),line(x,y,590,565,a,1,'opacity=".3"')]
  art+=[circle(590,565,23,b),text(412,713,'Ingredient origins · illustrative map',11,'#6a7d61'),text(107,796,'Menu → ingredients → sourcing context',16,'#566d4c')]
 elif i==10:
  art+=[browser(245,310,590,500,'incident assistant / review'),text(280,402,'Reviewable incident report',22),text(280,445,'Conversation → structured draft',14,small)]
  for j in range(7):art+=[line(280,494+j*32,760-(j%3)*55,494+j*32,'#a7b6d433',7)]
  art+=[rect(80,245,245,600,'#182338',36,'filter="url(#shadow)" stroke="#b9c7e85c" stroke-width="3"'),rect(99,291,207,512,'#eff2fb',21),rect(155,266,92,9,'#090f19',5),text(120,337,'Incident Assistant',15,'#374768')]
  for j,(label,c) in enumerate([('Record context','#dfe6f5'),('Review transcript','#d9d5ed'),('Check the draft','#e7d6dc')]):art+=[rect(116,383+j*104,173,80,c,12),text(129,416+j*104,label,12,'#57627b'),line(130,437+j*104,267,437+j*104,'#7e8ba74a',3)]
 elif i==11:
  art+=[browser(70,305,760,520,'glasswall / network decisions'),text(109,399,'Explain the network decision.',24)]
  labels=['Traffic','Decision','Evidence','Policy']
  for j in range(4):
   x=115+j*176
   if j:art+=[line(x-40,515,x,515,a,2)]
   art+=[rect(x,467,136,98,'#1d3b45',12,extra=f'stroke="{a}" stroke-opacity=".3"'),text(x+68,521,labels[j],14,'#bde2dd','text-anchor="middle"')]
  art+=[rect(110,612,679,148,'#091a22',11),text(130,650,'DECISION LEDGER',11,a,'letter-spacing="2"'),text(130,690,'trace → explain → enforce',18,b),text(130,725,'Illustrative evidence chain',11,small)]
 else:
  art+=[image('skitly-pond-environment.png',65,235,770,630,'xMidYMid slice'),rect(65,235,770,630,'#061c1c55',17),f'<g transform="rotate(6 540 550)">',rect(380,270,337,585,'#132a2a',35,'filter="url(#shadow)" stroke="#b1c8b1a0" stroke-width="3"'),rect(396,307,305,528,'#f2f1e6',23),rect(482,283,128,10,'#061d1d',5),text(420,361,'SKITLY',28,'#385a4c','font-weight="bold"'),text(420,394,'Find your next hackathon.',13,'#677968')]
  for j in range(3):art+=[rect(418,426+j*116,260,101,['#d9ddbf','#e1d6c4','#cadacf'][j],14),text(434,457+j*116,['Discover','Check eligibility','Plan your trip'][j],16,'#4b6754'),text(434,484+j*116,'Evidence before registration',10,'#70806a'),line(434,505+j*116,641,505+j*116,'#78927d55',3)]
  art+=['</g>']
 svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100" viewBox="0 0 900 1100"><title>'+html.escape(p['name'])+' illustrative product view</title>'+defs+''.join(art)+'</svg>'
 folder=dist/'assets/projects'/p['slug'];(folder/'product-v3.svg').write_text(svg,encoding='utf-8');p['poster']=f'./assets/projects/{p["slug"]}/product-v3.svg';p['visualKind']='Source-grounded product illustration; not a live screenshot'
(dist/'projects.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
print('Created 13 product visualisations; five use repository brand/hero artwork.')
