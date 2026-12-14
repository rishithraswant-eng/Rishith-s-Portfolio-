"""Original, code-native project cover illustrations; no product screenshots."""
from pathlib import Path
import json,math,html

dist=Path(__file__).resolve().parents[1]/'dist'
projects=json.loads((dist/'projects.json').read_text(encoding='utf-8'))
palettes=[('#322371','#a994ff','#ffcb67'),('#43162c','#ff746d','#ac9aff'),('#082d4c','#83d9fb','#b2a2ff'),('#113b3c','#c3ed7d','#ffc173'),('#e9e4d9','#2c51c7','#ec805d'),('#1d1246','#b08cff','#53e1e4'),('#421d32','#ff9476','#fce8ac'),('#102b43','#83e3e5','#a3b7ff'),('#33251d','#ffc776','#e37864'),('#f0dfb8','#467a46','#e39056'),('#122355','#a4bcff','#f7b2bd'),('#0b3149','#72e8dd','#fd947f'),('#4a2243','#ffbdcd','#f6d97b')]

def rect(x,y,w,h,fill,r=20,extra=''):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" {extra}/>'
def text(x,y,t,size=25,fill='#fff',extra=''):return f'<text x="{x}" y="{y}" fill="{fill}" font-family="Arial,sans-serif" font-size="{size}" {extra}>{html.escape(t)}</text>'
def circle(x,y,r,fill,extra=''):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" {extra}/>'
def path(d,stroke,width=3,fill='none',extra=''):return f'<path d="{d}" stroke="{stroke}" stroke-width="{width}" fill="{fill}" stroke-linecap="round" stroke-linejoin="round" {extra}/>'
def line(x,y,x2,y2,c,w=2,extra=''):return path(f'M{x} {y}L{x2} {y2}',c,w,extra=extra)

for n,p in enumerate(projects):
 bg,a,b=palettes[n];light=n in [4,9];ink='#253b34' if light else '#f7f4f0';faint='#344c3820' if light else '#ffffff16';parts=[]
 defs=f'''<defs><radialGradient id="bg"><stop stop-color="{a}" stop-opacity=".48"/><stop offset="1" stop-color="{bg}"/></radialGradient><linearGradient id="silk" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{b}"/><stop offset=".52" stop-color="{a}"/><stop offset="1" stop-color="{bg}"/></linearGradient><linearGradient id="paper" x2=".8" y2="1"><stop stop-color="#fffef5"/><stop offset="1" stop-color="{b}"/></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="21"/></filter><filter id="shadow"><feDropShadow dx="0" dy="22" stdDeviation="24" flood-opacity=".3"/></filter></defs>'''
 parts+=[rect(0,0,900,1100,bg,0),circle(510,470,630,'url(#bg)'),circle(400,450,245,a,'opacity=".15" filter="url(#glow)"')]
 if n==0: # Revision cards: warm paper and violet glass.
  for x,y,angle,label,symbol in [(132,220,-16,'RECALL','f(x)'),(280,300,5,'CONNECT','?'),(440,385,18,'REMEMBER','...')]:
   parts+=[f'<g transform="rotate({angle} {x+145} {y+185})" filter="url(#shadow)">',rect(x,y,290,370,'url(#paper)',24),text(x+30,y+56,label,17,bg,'letter-spacing="3"'),text(x+30,y+205,symbol,88,bg),line(x+30,y+270,x+240,y+270,bg,2,'opacity=".25"'),line(x+30,y+295,x+190,y+295,bg,2,'opacity=".2"'),'</g>']
  parts+=[circle(715,220,65,b),text(715,231,'3K+',30,bg,'text-anchor="middle" font-weight="bold"')]
 elif n==1: # Shared cinema, red orange screens.
  for x,y,r in [(95,260,-9),(345,220,8),(245,455,-3)]:
   parts+=[f'<g transform="rotate({r} {x+210} {y+130})" filter="url(#shadow)">',rect(x,y,420,260,bg,22,extra=f'stroke="{a}" stroke-width="3"'),rect(x+18,y+18,384,205,'url(#silk)',13),path(f'M{x+175} {y+67}l82 48-82 48Z','#fff2e5',1,'#fff2e5'),circle(x+29,y+240,4,a),line(x+50,y+240,x+375,y+240,a,3),'</g>']
  parts+=[path('M125 706C245 810 650 810 780 670',b,4,extra='stroke-dasharray="9 13"')]
 elif n==2: # Robotics: articulated machine, luminous nodes.
  for x,y,rx in [(130,280,-12),(525,410,15)]:parts+=[rect(x,y,240,265,'#ffffff08',24,extra=f'stroke="{a}" stroke-width="1" transform="rotate({rx} {x+120} {y+132})"')]
  parts+=[path('M250 680L380 550L390 360L570 285',a,36),path('M570 285l85 32-15 100',b,16),path('M570 285l-28-93 91-43',b,16)]
  for x,y in [(250,680),(380,550),(390,360),(570,285)]:parts+=[circle(x,y,39,'url(#silk)'),circle(x,y,14,b)]
  parts+=[path('M105 765Q450 610 795 765',a,2,extra='opacity=".3"')]
 elif n==3: # Forecast landscape: amber fan, green uncertain paths.
  for i in range(12):
   d=f'M100 670C300 650 345 {510+i*5} 480 520S650 {300+i*30} 800 {210+i*42}'
   parts+=[path(d,b if i%3==0 else a,2,extra=f'opacity="{.18+i*.045}"')]
  parts+=[circle(480,520,29,b),circle(480,520,9,bg),text(110,292,'Beyond a',50,ink),text(110,349,'single prediction.',50,ink)]
 elif n==4: # Contract, wax orange and electric cobalt.
  parts+=[f'<g transform="rotate(-9 460 470)" filter="url(#shadow)">',rect(215,190,450,590,'#fffdf7',12),rect(250,230,75,75,a,9)]
  for i in range(9):parts+=[line(250,365+i*31,615-(i%3)*49,365+i*31,'#677385',5,'opacity=".28"')]
  parts+=['</g>',circle(635,650,108,b),path('M595 650l29 28 59-70',bg,12),text(106,818,'Clarity before commitment.',25,a)]
 elif n==5: # Crypto transaction trace: orbital ledger.
  for r in [120,215,305]:parts+=[f'<ellipse cx="450" cy="475" rx="{r}" ry="{r*.62}" fill="none" stroke="{a}" stroke-opacity=".3" stroke-width="2" transform="rotate(-30 450 475)"/>']
  for i in range(9):
   angle=i*math.pi*2/9;x=450+math.cos(angle)*295;y=475+math.sin(angle)*190
   parts+=[line(450,475,x,y,b,2,'opacity=".4"'),circle(round(x,2),round(y,2),24,a),circle(round(x,2),round(y,2),9,bg)]
  parts+=[path('M450 325l117 70v150l-117 70-117-70V395Z',b,3,'url(#silk)'),text(450,501,'P',83,ink,'text-anchor="middle"')]
 elif n==6: # Audio agent: sculptural voice ribbons.
  for i in range(33):
   x=105+i*21;h=45+170*(.5+.5*math.sin(i*.48))*math.sin(math.pi*(i+1)/35)
   parts+=[rect(x,460-h/2,10,h,'url(#silk)',5)]
  parts+=[f'<ellipse cx="450" cy="470" rx="330" ry="165" fill="none" stroke="{a}" stroke-width="3" transform="rotate(-25 450 470)"/>',circle(640,630,75,b),path('M618 604h14v52h-14zm28 0h14v52h-14z',bg,1,bg)]
 elif n==7: # Neural waves with multiple joined signals.
  for j in range(4):
   d='M90 '+str(300+j*100)
   for i in range(1,90):
    x=90+i*8;y=300+j*100+math.sin(i*.25+j)*20+math.sin(i*.7+j)*6
    if 32<i<38:y-=math.sin((i-32)*math.pi/6)*70
    d+=f'L{x:.1f} {y:.1f}'
   parts+=[path(d,a if j%2 else b,4,extra='opacity=".8"')]
  parts+=[rect(362,175,173,560,'#ffffff05',50,extra=f'stroke="{a}" stroke-width="1"'),circle(450,460,48,'url(#silk)')]
 elif n==8: # Cyber decoy topology in terracotta/amber.
  for i,(x,y) in enumerate([(190,315),(440,290),(650,450),(385,605),(160,610)]):
   parts+=[line(x,y,440,450,a,2,'opacity=".4"'),path(f'M{x} {y-65}l70 37v80l-70 39-70-39v-80Z',a,2,'url(#silk)'),path(f'M{x-70} {y-28}l70 37 70-37M{x} {y+9}v82',b,2)]
  parts+=[circle(440,450,47,b),path('M420 450l17 17 28-38',bg,7)]
 elif n==9: # Food system: tactile circle plate and ingredients.
  parts+=[circle(450,445,257,'#fdf6e2','filter="url(#shadow)"'),circle(450,445,210,'none',f'stroke="{a}" stroke-opacity=".2" stroke-width="3"')]
  for i in range(12):
   angle=i*math.pi/6;x=450+math.cos(angle)*130;y=445+math.sin(angle)*125
   parts+=[f'<ellipse cx="{x}" cy="{y}" rx="46" ry="21" fill="{a if i%2 else b}" transform="rotate({i*30+30} {x} {y})"/>']
  parts+=[circle(450,445,69,'#d5bd85'),text(450,457,'VIT',32,a,'text-anchor="middle" font-weight="bold"'),path('M150 750C350 820 610 800 770 690',a,3,extra='stroke-dasharray="8 12"')]
 elif n==10: # Incident report: voice folded into paper.
  parts+=[rect(330,210,380,550,'#f1f2ff',15,extra='transform="rotate(8 520 485)" filter="url(#shadow)"')]
  for i in range(8):parts+=[line(395,340+i*39,620-(i%3)*33,340+i*39,a,6)]
  parts+=[rect(90,335,430,270,bg,50,extra=f'stroke="{b}" stroke-width="2"')]
  for i in range(22):parts+=[rect(130+i*15,470-abs(math.sin(i*.4))*64,7,20+abs(math.sin(i*.4))*120,b,3)]
 elif n==11: # Glass: layered translucent shield facets.
  parts+=[circle(450,490,260,a,'opacity=".15" filter="url(#glow)"')]
  for i in range(6):
   x=205+i*45;y=240+i*32;parts+=[path(f'M{x} {y}l360-38-20 320-160 160-180-120Z',b if i==5 else a,2,'url(#silk)',f'opacity="{.12+i*.1}"')]
  parts+=[path('M410 475l52 48 89-126','#fff',9)]
 else: # Event discovery: blush and gold admission tickets.
  for x,y,angle,c in [(160,240,-14,a),(310,385,13,b)]:
   parts+=[f'<g transform="rotate({angle} {x+200} {y+135})" filter="url(#shadow)">',rect(x,y,410,265,c,20),line(x+295,y+20,x+295,y+245,bg,2,'stroke-dasharray="5 9"'),text(x+29,y+66,'MAKE SOMETHING.',17,bg,'letter-spacing="2"'),text(x+29,y+150,'SKITLY',48,bg,'font-weight="bold"')]
   for k in range(10):parts+=[rect(x+325+k*5,y+55,2,150,bg,0)]
   parts+=['</g>']
  parts+=[circle(710,230,68,b),path('M710 189v82m-41-41h82m-70-29 58 58m-58 0 58-58',bg,4)]
 parts+=[text(66,87,p['category'].split('/')[0].strip(),16,ink,'letter-spacing="3" opacity=".7"'),line(65,915,835,915,ink,1,'opacity=".25"')]
 title=p['name'].replace('PHANTASM — ','PHANTASM|').replace('VIT Mess & Sustainability Portal','VIT Mess').split('|')
 for i,t in enumerate(title):parts+=[text(65,985+i*48,t,54 if len(t)<22 else 41,ink,'letter-spacing="-2" font-weight="bold"')]
 svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1100" viewBox="0 0 900 1100" role="img"><title>{html.escape(p["name"])} original project illustration</title>{defs}'+''.join(parts)+'</svg>'
 folder=dist/'assets/projects'/p['slug'];(folder/'poster-v2.svg').write_text(svg,encoding='utf-8');p['poster']=f'./assets/projects/{p["slug"]}/poster-v2.svg'
(dist/'projects.json').write_text(json.dumps(projects,ensure_ascii=False),encoding='utf-8')
print('Created 13 original project illustrations with individual palettes and compositions.')
