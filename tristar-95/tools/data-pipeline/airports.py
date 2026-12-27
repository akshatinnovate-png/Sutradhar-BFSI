import csv,json,math,re
OUT='/home/user/Sutradhar-BFSI/tristar-95/data/'
CC='AF PK IN NP BT BD LK MV MM TH LA KH VN MY SG ID BN PH TL CN HK MO TW MN KP KR JP RU KZ UZ TM KG TJ IR IQ SY LB IL JO SA KW BH QA AE OM YE TR CY GE AM AZ KE TZ UG RW BI ET ER DJ SO SS SD EG MG MZ MW ZM ZW KM SC MU RE YT'.split()
# opened after 1995 (or replaced a 1995 airport that is listed instead)
POST='''IN-0025 IN-0107 IN-0276 IN-0308 IN-0392 IN-0393 IN-0014 VASD VOBL VOHS VOCI VOKN VOKU VOGA VEDG VAKP VALT VELP VIKG VAJM_ VOCP_ OPIS OPGD OPSK_ OPST VTBS VTSG VHHH ZGGG ZPPP ZSQD WMKK RKSI RKNW RKNY RKJB RJGG RJBE RJAH RJNS RJFR RJFS RJSR RJNW RJOW RJDT_ OTHH OMDW OMAL_ OIIE OEDF VYNT VDSA VDTI VDKK ZMCK LTFM LTFJ LTFH_ LTCV LTCU LTCT LTFO LTDA_ WIMM WAHI WICA WALS_ WARR_ VCRI VRMV_ OKDI HTMS HKKI_ HUHO FAKN_ RCMQ RPSM RPLK UT1A OIIP VVVD VVPQ_ VVCI_ OEAO OERS OENN OEKK URML_ URKG_ URRP URWA_ OBBI_ OJAQ_ HEAR_ HEAX_ HEBA HESX HEMA_ HEOW_ WBCF_ WADL VVDN_ HAAB_ ZWNL HABU_ OMFJ_ VNBW VNPR VNPK_ UZ-0001 HTCH_ WARW WALR WAMG_ WAVV_ WAJJ_ RPVP_ RPVB_'''.split()
CHINA='ZBAA ZBTJ ZBYN ZBLA ZBSJ ZGHA ZGKL ZGNN ZGSZ ZJSY ZGZJ ZHHH ZLDH ZLLL ZLXY ZPJH ZPLJ ZSAM ZSNB ZSSS ZSJN ZSWZ ZUCK ZUUU ZULS ZUXC ZWAK ZWAT ZWSH ZWTN ZWWW ZYHB ZYTL ZYTX ZYQQ ZGBH ZLGM ZLJQ ZUBD ZBOW ZHYC_ ZSCN_ ZYCC_ ZSFZ_'.split()
DROP={'VIDP':['11L','11R'],'WSSS':['02R'],'RJTT':['05'],'WIII':['06'],'ZBAA':['01','19'],'VVNB':['11R'],'OMAA':['13R','13L_'],'UAAA':['05L'],'RJAA':['16L'],'RCTP':[],'HECA':['05R'],'RKPC':[]}
MED='VOHY VOBG WMSA OPRN OTBD OEDR VOCC VDPP VDSR OAKN OAHR OAMS OAJL OAUZ HAAB HAAS HRYR HBBA HUEN HTKJ FSIA FIMP VNKT VQPR ZKPY UTDD UTDL VOTR VOMD VILD VISR VASN VEVZ VEJS VERK VEMN VEDB VOPN'.split()
CITY={'VABB':'Bombay','VOMM':'Madras','VECC':'Calcutta','VIDP':'Delhi','VOTV':'Trivandrum','VOCC':'Cochin','VOBG':'Bangalore','VOHY':'Hyderabad','VABO':'Baroda','VOCL':'Calicut','VYYY':'Rangoon (Yangon)','VVTS':'Ho Chi Minh City','UACC':'Akmola','UAAA':'Almaty','UASS':'Semipalatinsk','WAAA':'Ujung Pandang','VOML':'Mangalore','VABM':'Belgaum','VEBN':'Varanasi','VIAL':'Allahabad','WMSA':'Kuala Lumpur','OPRN':'Islamabad','OEDR':'Dhahran','VOVI':'Visakhapatnam','ZULS':'Lhasa','VCBI':'Colombo','RJAA':'Tokyo (Narita)','RJTT':'Tokyo (Haneda)','HTDA':'Dar es Salaam','OTBD':'Doha','VAOZ':'Nasik','VOGO':'Goa','VEGT':'Guwahati','VDPP':'Phnom Penh','VDSR':'Siem Reap','HAAB':'Addis Ababa','HKJK':'Nairobi','VEBD':'Bagdogra','WSSS':'Singapore','RKSS':'Seoul (Kimpo)','VTBD':'Bangkok','UUEE':'Moscow (Sheremetyevo)','UUDD':'Moscow (Domodedovo)','UTDL':'Leninabad','OAKB':'Kabul'}
NAME={'VABB':'Sahar International','VIDP':'Indira Gandhi International','VECC':'Dum Dum','VOMM':'Meenambakkam','VOBG':'HAL Bangalore','VOHY':'Begumpet','WMSA':'Subang International','RKSS':'Kimpo International','OPRN':'Chaklala','OPKC':'Quaid-e-Azam International','VCBI':'Katunayake','HAAB':'Bole International','VTBD':'Don Muang','VISR':'Srinagar','OPLA':'Lahore','RCTP':'Chiang Kai Shek International','VYYY':'Mingaladon'}
HIST=[dict(ident='VHHX',name='Kai Tak International',city='Hong Kong',cc='HK',elev=9,rw=[('13','31',22.3270,114.1940,22.3049,114.2166,60)]),
 dict(ident='ZGGG',name='Baiyun (old field)',city='Canton (Guangzhou)',cc='CN',elev=11,rw=[('03','21',23.1712,113.2582,23.1990,113.2712,60)]),
 dict(ident='ZPPP',name='Wujiaba',city='Kunming',cc='CN',elev=1895,rw=[('03','21',24.9797,102.7345,25.0060,102.7520,45)]),
 dict(ident='ZSQD',name='Liuting',city='Qingdao',cc='CN',elev=10,rw=[('17','35',36.2795,120.3700,36.2500,120.3790,45)]),
 dict(ident='WIMM',name='Polonia',city='Medan',cc='ID',elev=27,rw=[('05','23',3.5500,98.6620,3.5670,98.6815,45)])]
rw={}
for r in csv.DictReader(open('raw/runways.csv')):
    if r['closed']=='1': continue
    try: L=float(r['length_ft'])*.3048
    except: continue
    if r['surface'][:3].upper() in('GRV','GRS','TUR','SAN','DIR','UNP','GRA'): continue
    rw.setdefault(r['airport_ident'],[]).append((r,L))
def f(x): return round(float(x),6)
A=[]
rows=list(csv.DictReader(open('raw/airports.csv'))); post={p for p in POST if not p.endswith('_')}; hist={h['ident'] for h in HIST}
for a in rows:
    i=a['ident']; 
    if a['iso_country'] not in CC or i in post or i in hist or a['type'] in('closed','heliport'): continue
    la,lo=float(a['latitude_deg']),float(a['longitude_deg'])
    if lo<28 or lo>179.5 or la<-30 or la>77: continue
    if a['iso_country']=='CN' and i not in CHINA: continue
    if a['iso_country']=='TR' and lo<29.3: continue
    big=a['type']=='large_airport' or i in MED
    if not big and not(a['type']=='medium_airport' and a['scheduled_service']=='yes'): continue
    R=[]
    for r,L in rw.get(i,[]):
        if L<(1500 if i in MED else 1900) or r['le_ident'] in DROP.get(i,[]): continue
        w=min(75,max(30,float(r['width_ft'] or 148)*.3048))
        if all(r[k] for k in('le_latitude_deg','le_longitude_deg','he_latitude_deg','he_longitude_deg')):
            p=(f(r['le_latitude_deg']),f(r['le_longitude_deg']),f(r['he_latitude_deg']),f(r['he_longitude_deg']))
        else:
            m=re.match(r'(\d+)',r['le_ident']); 
            if not m or R: continue
            h=math.radians(float(r['le_heading_degT'] or int(m[1])*10)); dy=math.cos(h)*L/2/111195; dx=math.sin(h)*L/2/111195/math.cos(math.radians(la))
            p=(round(la-dy,6),round(lo-dx,6),round(la+dy,6),round(lo+dx,6))
        R.append((r['le_ident'],r['he_ident'],*p,round(w)))
    if a['iso_country']=='CN' and i!='ZBAA': R=R[:1]
    if not R: continue
    try: el=round(float(a['elevation_ft'])*.3048,1)
    except: el=None
    A.append(dict(i=i,t=a['iata_code'],n=NAME.get(i,re.sub(r' (International )?Airport.*| \(.*|/.*','',a['name'])),c=CITY.get(i,re.sub(r' ?\(.*|,.*','',a['municipality']) or a['name'].split()[0]),k=a['iso_country'],p=[f(la),f(lo)],e=el,b=1 if big else 0,r=R))
for h in HIST:
    r=h['rw'][0]; A.append(dict(i=h['ident'],t={'VHHX':'HKG','ZGGG':'CAN','ZPPP':'KMG','ZSQD':'TAO','WIMM':'MES'}[h['ident']],n=h['name'],c=h['city'],k=h['cc'],p=[round((r[2]+r[4])/2,5),round((r[3]+r[5])/2,5)],e=h['elev'],b=1,r=h['rw']))
json.dump(A,open(OUT+'airports.json','w'),separators=(',',':'),ensure_ascii=False)
from collections import Counter
print(len(A),sum(a['b'] for a in A),Counter(a['k'] for a in A).most_common(40)); ids={a['i'] for a in A}; print('missing',[m for m in MED+list(CITY)+CHINA if m not in ids and not m.endswith('_')])
print([(a['i'],a['c'],a['n'],len(a['r'])) for a in A if a['k'] in('IN','PK','AF','KE','ET','TH','SG')])
N=[]
for n in csv.DictReader(open('raw/navaids.csv')):
    try: la,lo=float(n['latitude_deg']),float(n['longitude_deg'])
    except: continue
    if n['iso_country'] in CC and lo>28 and -30<la<77 and n['type'] in('VOR','VOR-DME','VORTAC','NDB','NDB-DME'):
        N.append([n['ident'],n['name'],0 if n['type'].startswith('V') else 1,round(float(n['frequency_khz'])),round(la,4),round(lo,4)])
json.dump(N,open(OUT+'navaids.json','w'),separators=(',',':'),ensure_ascii=False); print('nav',len(N))
# places
OLD={'Mumbai':'Bombay','Chennai':'Madras','Kolkata':'Calcutta','Bengaluru':'Bangalore','Thiruvananthapuram':'Trivandrum','Kochi':'Cochin','Vadodara':'Baroda','Astana':'Akmola','Nur-Sultan':'Akmola','Makassar':'Ujung Pandang','Guwahati':'Guwahati','Khujand':'Leninabad','Varanasi':'Varanasi','Mangaluru':'Mangalore','Mysuru':'Mysore','Naypyidaw':None,'Putrajaya':None,'Prayagraj':'Allahabad','Kozhikode':'Calicut','Puducherry':'Pondicherry','Shimla':'Simla','Sittwe':'Akyab','Rangoon':'Rangoon'}
P=[]
for g in json.load(open('raw/ne_10m_populated_places.geojson'))['features']:
    q=g['properties']; lo,la=g['geometry']['coordinates'][:2]; n=q['NAME']
    if q['ISO_A2'] not in CC and q['ADM0NAME'] not in('Taiwan','Somaliland'): continue
    if lo<28 or la<-30 or la>77: continue
    n=OLD.get(n,n)
    if n is None: continue
    P.append([n,round(la,3),round(lo,3),q['POP_MAX'],1 if 'capital' in q['FEATURECLA'].lower() and 'Admin-0' in q['FEATURECLA'] else 0])
P.sort(key=lambda p:-p[3]); json.dump(P,open(OUT+'places.json','w'),separators=(',',':'),ensure_ascii=False); print('places',len(P),P[:5])
# borders / coast simplified for the map
from shapely.geometry import shape,box
B=box(24,-34,180,78)
def lines(fn,tol):
    o=[]
    for g in json.load(open(fn))['features']:
        s=shape(g['geometry']).intersection(B).simplify(tol)
        for l in (s.geoms if hasattr(s,'geoms') else [s]):
            if l.geom_type=='LineString' and len(l.coords)>1 and l.length>tol*6: o.append([round(c*100) for p in l.coords for c in p[:2]])
    return o
def rel(L):
    r=[]
    for l in L:
        q=l[:2]
        for i in range(2,len(l)): q.append(l[i]-l[i-2])
        r.append(q)
    return r
M=dict(coast=rel(lines('raw/ne_10m_coastline.geojson',.03)),border=rel(lines('raw/ne_10m_admin_0_boundary_lines_land.geojson',.03)),river=rel(lines('raw/ne_10m_rivers_lake_centerlines.geojson',.04)))
json.dump(M,open(OUT+'map.json','w'),separators=(',',':'))
