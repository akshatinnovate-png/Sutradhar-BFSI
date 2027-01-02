// What the world learned: every line is one accident or serious incident, with the cause in a few words. Sources: public accident lists; causes are short paraphrases. Built by a script, sorted by year.
export const CATS = [["mid","Meeting in the air",["Look outside, keep to your height, and do what the collision warning says.","Two clearances can be wrong at once. Say your height aloud.","Radar for all and a warning box in every airliner came from accidents like this."]],["veh","Something on the runway",["Nobody enters a runway on a guess. Stop, and ask.","Look down the whole runway before you put the power on.","Read the clearance back with the name of the runway in it."]],["ice","Ice and snow",["Clean wings or no take-off.","Ice grows? Change your height early, and keep the speed up.","Anti-ice on before the cloud, not in it."]],["ash","Ash in the engines",["Turn back out of the ash, pull the power to idle, and keep trying to start."]],["bird","Birds",["Lights on below 10,000 feet, and think of birds near water and rubbish heaps.","After a strike: fly first, then look at the needles."]],["fuel","Out of fuel",["Decide to go elsewhere while you still have the fuel for it.","Do your own sum: how much, how far, how long.","Say Mayday, fuel. Plain words get you the runway."]],["load","Too heavy, or loaded wrong",["Believe the load sheet only when the numbers make sense.","Cargo is tied down for the bumps, not for the calm.","Too heavy and she still rolls well. She just does not climb."]],["flap","Flaps, slats and take-off settings",["Read the list, touch the lever, look at the needle.","If the horn sounds in the take-off run, stop.","Check the speeds again when anything changes: runway, weight or wind."]],["wind","Wind shear and turbulence",["Speed jumps or drops near a storm? Full power and go around.","Belts on, also for the crew. Slow to the rough air speed.","Wait ten minutes. Storms move."]],["storm","Storms and lightning",["Go round a storm, twenty miles wide, never under it.","Use the weather radar early, and ask for another way in time."]],["wake","The wake of another aircraft",["Leave three minutes behind a heavy, and stay above its path."]],["rud","Controls that jam or run away",["Find out what still works, and fly with that.","Change one thing at a time, and undo it if it gets worse.","Keep the speed at which she still obeys you."]],["fire","Fire and smoke",["Smoke on board means the nearest runway, now.","Count in minutes, not in miles. Masks on first.","Stop her, engines off, doors open. Bags stay."]],["door","Cabin air and broken hull",["Masks on, then down, then talk.","A door that closed badly once will do so again. Mend it the first time.","Old metal hides its cracks. It has to be looked for."]],["metal","Old metal, and repairs done badly",["Write every defect down, and sign only for what you have seen.","The part must match the book, not the part that came out.","Walk around her yourself, with a torch."]],["eng","Engines that stop or burst",["Before you shut one down, both pilots read its number.","Speed first, then height, then the checklist.","Nose down a little. A slow aircraft does not climb on fewer engines."]],["inst","Instruments that lie",["Compare the three, and believe the two that agree.","Pitch and power give you a speed even without a needle.","No horizon outside? Then yours must be right. Check it."]],["disor","No horizon outside",["Dark or cloud outside: eyes on the instruments, not on the feeling in your stomach.","Say it aloud: I have lost it, you have control."]],["hill","Mountains",["Know the safe height for where you are, and do not go under it until you see the runway.","The warning says pull up? Pull, and ask afterwards.","Not sure where you are? Climb first."]],["stall","Too slow",["Nose down, wings level, power. In that order.","Watch the speed yourself, whatever the automatics say.","Close to the ground there is no height to give away. Keep the speed."]],["fog","Fog and bad weather at the runway",["No runway in sight at the minimum: go around.","The second try is not better than the first. Go elsewhere.","Ask for the sight on the runway just before you land."]],["run","Off the end, off the side",["Down in the first third, or go around.","Spoilers, reverse, brakes, and check each one.","Wet runway: half as much again. Work it out before."]],["gear","Wheels and legs",["No three greens? Fly past the tower and let them look.","Burn off fuel, tell the cabin, land softly and hold the bad side up.","A hard landing is written down, even when nobody saw it."]],["land","Hard, short or bounced landings",["Not steady at 500 feet? Go around.","A bounce is a go-around, not a second try.","Keep some power on until she is over the runway."]],["sick","People who fall ill",["Ask for a doctor on board, and tell the ground early.","Two pilots never eat the same meal."]],["train","Training flights",["Practise the bad things high up, or in the simulator.","Say who has control, every time."]],["crew","Two people, one cockpit",["Say what you see. The other one may not have seen it.","One flies, one checks, and both may say stop.","Read it back, and ask when it sounds odd."]],["other","Other causes",["Small things come before big ones. Write them down."]]];
/** year|flight and place|cause|number of the group|number of the lesson, or the lesson itself */
export const ACC = `1920|Handley Page O/400, Golders Green, London|Failed to gain height after takeoff; hit a tree|27|0
1922|Daimler Hire DH.18A and CGEA Farman F.60 Goliath, Thieuloy-Saint-Antoine, France|Mid-air collision|0|2
1923|Aeromarine 75 Columbus, Straits of Florida north of Havana|Botched ditching; sank rapidly|27|0
1923|Air Union Farman F.60 Goliath, East Malling, Kent, England|Engine failure; passengers misunderstood instructions|15|2
1923|Air Union Farman F.60 Goliath, Monsures, Somme, France|Wing structural failure|14|2
1923|Daimler Airway DH.34, Ivinghoe, Buckinghamshire|Stall during emergency landing attempt|19|1
1924|Imperial Airways DH.34, Purley, Surrey|Stall during emergency landing for unknown mechanical defect|19|0
1926|Air Union Blériot 155, Aldington, Kent, England|In-flight fire during emergency landing attempt|12|2
1926|Imperial Airways Handley Page W.10 G-EBMS, English Channel|Engine failure; ditched|15|2
1926|KLM Fokker F.VII H-NACC, Wolverthem, Belgium|Landing attempt in thick fog|20|0
1927|KLM Fokker F.VIII, Sevenoaks, Kent, England|Tailfin structural failure|14|1
1928|Imperial Airways Vickers Vulcan, Croydon (test flight)|Crashed in fog during test flight|20|1
1928|KLM Fokker F.III, Waalhaven, Rotterdam|Stall after takeoff; struck ship masts|19|1
1929|Imperial Airways Handley Page W.10 G-EBMT, English Channel|Engine failure; ditched|15|2
1930|Air Union Farman F.63 Goliath, Marden, Kent|Right tailplane failure; emergency landing|27|0
1931|Australian National Airways Avro Ten Southern Cloud, Snowy Mountains|Disappeared in severe weather|20|1
1931|TWA Fokker F-10, near Bazaar, Kansas|Wing broke off in flight|14|0
1934|Hillman's Airways DH Dragon Rapide, off Folkestone|A mistake by the crew, says the report|26|1
1934|Swissair Curtiss Condor II, Tuttlingen, Germany|Wing separated in thunderstorm|9|1
1934|United Air Lines Boeing 247, Utah canyon|Crashed into canyon in bad weather|18|1
1935|KLM 676 Fokker F.XII, Brilon, Germany|Flew too low; struck mountain in snow|2|0
1935|KLM Douglas DC-2 Gaai, near San Bernardino Pass / Pian San Giacomo|Wing and fuselage icing|2|1
1935|KLM Douglas DC-2 Maraboe, Bushehr, Iran|Rough uneven runway during night takeoff caused fire|12|2
1935|KLM Fokker F.XXII Kwikstaart, Schiphol, Amsterdam|Both left engines failed from fuel system defect|5|1
1935|SABENA Savoia-Marchetti S.73, Tatsfield, Surrey|A mistake by the crew, says the report|26|2
1935|TWA 6 Douglas DC-2, Atlanta, Missouri|Poor visibility and depleted fuel|5|1
1935|United Air Lines Trip 4, Silver Crown, Wyoming|A mistake by the crew, says the report|26|0
1936|Chicago and Southern 4|A mistake by the crew after takeoff|26|2
1936|TWA 1, Uniontown, Pennsylvania|A mistake by the crew, says the report|26|2
1936|United Air Lines 34, Rice Canyon near Newhall, California|A mistake by the crew, says the report|26|1
1937|TWA 15A, Clifton, Pennsylvania|Ice accumulation|2|2
1938|Jersey Airways DH.86, Jersey Airport|A mistake by the crew on takeoff|26|2
1938|Northwest Airlines 2, near Bozeman, Montana|Inaccurate vibration instrument; aircraft prone to flutter|27|0
1939|Pan Am Sikorsky S-43, Guanabara Bay, Brazil|Loss of control after engine failure|15|0
1939|Short S.23 Empire G-ADUU, Atlantic Ocean|Loss of power to engines; ditched|15|0
1940|Deutsche Lufthansa Ju 90, Schönteichen, Saxony|Tail icing|2|0
1941|Northwest Airlines 5, Moorhead, Minnesota|Icing in fog|2|2
1943|American Airlines 63 Flagship Ohio, Trammel, Kentucky|Loss of control in severe turbulence and downdrafts|8|1
1943|Pan Am 1104 (Philippine Clipper), Boonville, California|A mistake by the crew, says the report|26|0
1945|Australian National Airways Stinson Tokana, Tooborac, Victoria|Fatigue crack in wing spar|14|2
1945|Boeing 314 Honolulu Clipper, Pacific east of Oahu|Double engine failure; forced landing|15|0
1945|Eastern Air Lines 45, Florence, South Carolina|Mid-air collision with Douglas A-26 Invader|0|1
1946|American Airlines 2207, near Michigan City, Indiana|Double engine failure; unexplained fuel starvation|5|2
1946|Black Christmas flights (CAT 48, CNAC 140 and 115), Shanghai Longhua, China|Extremely poor visibility|20|0
1946|TWA 513 Constellation, Bern Township, Pennsylvania|Cargo hold fire from wire arcing|12|2
1946|TWA 6963, near Shannon Airport, Ireland|Altimeter made inaccurate by maintenance errors|14|0
1947|Air India Douglas C-48, Korangi Creek, Pakistan|Instrument failure in poor visibility|16|0
1947|Avianca Douglas DC-4, Mount El Tabalazo, Colombia|A mistake by the crew, says the report|26|0
1947|BOAC Douglas C-47A, Barley Hill near Stowting, Kent|Fuel starvation|5|0
1947|CNAC 121, Langya Mountain, China|Fuel starvation|5|0
1947|Delta Air Lines DC-3, Columbus|Mid-air collision with Vultee BT-13|0|2
1947|Eastern Air Lines 665, near Galax, Virginia|Pilot became disoriented|17|0
1947|United Air Lines 521, LaGuardia Airport|A mistake by the crew on takeoff|26|0
1947|United Air Lines 608 Douglas DC-6, Bryce Canyon, Utah|Fuel entered cabin heater intake during fuel transfer; fire|5|1
1948|Airline Transport Carriers DC-3, Diablo Range, California|Engine fire|12|1
1948|BEA S200P, Irish Law, Scotland|A mistake by the crew, says the report|26|0
1948|BEA Vickers Viking, near RAF Gatow, Berlin|Collision with Soviet Yakovlev Yak-3|0|0
1948|Northwest Airlines 421, near Winona, Minnesota|Structural wing failure|14|2
1948|Sabena DC-3, Heathrow Airport, London|A mistake by the crew in poor visibility|20|2
1948|Sabena Douglas DC-4, Libenge, DR Congo|Likely flew into a tornado|8|0
1948|Scandinavian DC-6 and RAF Avro York, Northwood|Mid-air collision|0|0
1948|United Air Lines 624, Mount Carmel, Pennsylvania|Onboard fire; failed extinguishing attempts|12|1
1949|BEA Douglas Dakota, Exhall, Warwickshire|Mid-air collision with RAF Avro Anson|0|2
1949|Eastern Air Lines 537, Washington National Airport|Mid-air collision with Lockheed P-38|0|1
1949|Pan Am 100, Port Washington, New York|Mid-air collision with Cessna 140|0|0
1949|Sabena DC-3|Structural wing failure|14|1
1949|Standard Air Lines 897R, Chatsworth, California|A mistake by the crew, says the report|26|1
1950|Air India (VT-CFK), near Kotagiri|Navigational error; crashed into high ground|18|1
1950|Airflight Avro Tudor V, Llandow, Wales|Improper loading moved centre of gravity past aft limit|6|2
1950|Northwest Orient 307, Minneapolis–Saint Paul|Struck flagpole during approach|23|2
1950|TWA 903, desert near Cairo|Engine fire|12|2
1951|Cubana 493, off Key West|Mid-air collision with U.S. Navy Beech SNB-1|0|2
1951|LOT Lisunov Li-2, Tuszyn, Poland|Engine failure shortly after takeoff|15|1
1951|Miami Airlines C-46 Commando, Elizabeth, New Jersey|Right engine cylinder failure; fire; loss of control|12|1
1951|Qantas Flight LW, Huon Gulf, Papua New Guinea|Loss of control after engine separation|15|2
1951|United Air Lines 610, Larimer County, Colorado|Navigational error|18|2
1952|Aer Lingus C-47, Llyn Gwynant, Wales|Mountain wave triggered by Snowdon massif|2|0
1952|Air France SNCASE Languedoc, Nice|Jammed controls on takeoff|11|0
1952|American Airlines 910, Dallas Love Field|Mid-air collision with Temco Swift|0|1
1952|BOAC 115, Rome Ciampino|Excessive nose-up input on takeoff|19|2
1952|Cubana DC-4, off Bermuda|Stall shortly after takeoff|19|1
1952|Japan Air Lines 301, Mount Mihara|Navigation error blamed|18|0
1952|Ministry of Supply G-AHRF (Viscount), Khartoum International|Starboard undercarriage collapsed on landing|22|0
1952|Pan Am 201 Boeing 377|Passenger door blew out after lock failure|13|2
1952|Pan Am 202, remote Brazil|Possible engine separation|15|1
1952|Pan Am 526A, off Puerto Rico|Engine failure after takeoff; ditched|15|2
1952|TANSA C-47, Palmeiras de Goiás, Brazil|In-flight fire|12|1
1952|de Havilland Australia DHA-3 Drover, Bismarck Sea|Propeller blade penetrated fuselage; pilot unconscious; ditched|15|0
1953|Aeroflot 35 Ilyushin Il-12, Volga River (Kazan)|Bird strikes; magneto switch short circuit shut both engines|4|1
1953|Air France 152 Constellation, Mediterranean off Fethiye, Turkey|Propeller blade fracture; engine separated; ditched|15|0
1953|Air India (VT-AUD), Palam Airport, Delhi|Pilot error; loss of control after takeoff|26|0
1953|Associated Air Transport 1-6-6A, ravine|Wing icing and severe turbulence|2|0
1953|BOAC 783 (Comet), Jagalgori near Calcutta-Dum Dum|Structural problems|14|2
1953|BOAC 783 de Havilland Comet, Calcutta, India|Broke up in mid-air after severe squall|0|2
1953|BOAC 783, near Calcutta|Flew into thunderstorm|9|1
1953|Canadian Pacific Airlines (Comet), Karachi|A mistake by the crew, says the report|26|0
1953|Delta Air Lines 318|Entered downdraft|8|0
1953|Indian Airlines Douglas C-47 VT-CHF, Sonegaon Airport, India|Loss of engine power on takeoff; attempted return to airport|15|0
1953|Miami Airline DC-3, Selleck, Washington|Dual engine bearing failures from negligent maintenance|14|0
1953|National Airlines 470, Gulf of Mexico|Severe turbulence|8|2
1953|Resort Airlines 1081|Stall during left turn|19|0
1953|Sabena Convair CV-240, Frankfurt Airport|Double engine failure after takeoff|15|1
1954|Antonov An-2 CCCP-N140, ice floe|Reverse thrust mistakenly enabled; sank on ice|2|2
1954|BOAC 781 (Comet), Mediterranean off Elba|Metal fatigue in fuselage|14|0
1954|BOAC Stratocruiser, Prestwick Airport|A mistake by the crew, says the report|26|2
1954|KLM 633, River Shannon, Shannon Airport|Landing gear re-extended after takeoff; descended into river|18|1
1954|Linee Aeree Italiane 451, New York approach|Descended too low on approach|18|0
1954|South African Airways 201 (Comet), Mediterranean near Naples|Metal fatigue at window corner stress risers|13|2
1954|Swissair Convair CV-240 HB-IRW, English Channel|Fuel starvation, attributed to pilot error; ditched|5|0
1954|Trans Australia Airlines VH-TVA (Viscount), Mangalore, Victoria|Crashed after takeoff while simulating engine failure|15|1
1954|Trans-Canada Air Lines 9, Moose Jaw|Mid-air collision with RCAF Harvard|0|0
1955|American Airlines 476 Convair CV-240, Fort Leonard Wood, Missouri|Engine fire; wing broke off in emergency landing|12|0
1955|American Airlines 711, Springfield-Branson|A mistake by the crew, says the report|26|0
1955|Pan Am 845/26 Stratocruiser, Pacific off Oregon|Engine tore loose; ditched|15|0
1955|TWA 694, Cincinnati|Mid-air collision with private DC-3|0|0
1955|United Air Lines training flight, Long Island MacArthur Airport|A mistake by the crew, says the report|26|2
1956|BEA G-AMOM (Viscount), Blackbushe|Training pilot mishandled engine controls simulating engine failure|15|1
1956|Capital Airlines N7404 (Viscount), Chicago Midway|Propeller control switch malfunction; landed short|15|1
1956|Indian Airlines Douglas C-47 VT-DBA, Tribhuvan Airport, Nepal|Landed too fast and overran runway|21|2
1956|Northwest Orient Airlines 2 Boeing 377, Puget Sound|Cowl flaps not closed; altitude loss; ditched|7|1
1956|Pan Am 6 Boeing 377, northeast of Hawaii|Two of four engines lost; ditched|15|0
1956|Scottish Airlines Avro York, Żurrieq, Malta|A mistake by the crew, says the report|26|0
1956|Trans-Canada Air Lines 304, Flat Rock, Michigan|Propeller blade shed|15|2
1956|Two airliners over the Grand Canyon|Both flew by eye in the same cloud gap|20|Radar and one control for the whole sky came from it
1956|ČSA 548, Zurich|Engine failure on takeoff|15|1
1957|Air France F-BGNE Super Constellation|Window shattered at 18,000 ft|13|2
1957|American Airlines 87 DC-7|Propeller blade separated and struck fuselage|15|2
1957|BEA 411 G-ALWE (Viscount), Wythenshawe, Manchester|Bolt in starboard flap mechanism failed|7|1
1957|BEA G-AOHP (Viscount), Ballerup, Copenhagen approach|Anti-icing system malfunction; three engines failed|2|2
1957|Eagle Aviation Viking, Blackbushe Airport|Engine failure|15|1
1957|Maritime Central Airways 315, Issoudun, Quebec|Turbulence in thunderstorm|8|2
1957|Northeast Airlines 285, New Bedford, Massachusetts|Premature descent due to pilot error|7|1
1957|Pacoima DC-7, Pacoima, California|Mid-air collision with USAF F-89 Scorpion|0|0
1957|Two Ilyushin Il-14s, Kiev|Mid-air collision|0|0
1957|Varig 850, Atlantic Ocean|Three engines detached; ditched|15|1
1957|Vickers G-AOYF (Viscount), Johannesburg International|Starboard undercarriage collapsed after heavy landing|22|2
1958|BEA G-AORC (Viscount), Prestwick approach, Craigie|Pilot misread altimeter by 10,000 feet|16|0
1958|Capital Airlines 67 N7437 (Viscount), Tri-City Airport, Michigan|Ice accretion on horizontal stabiliser|2|2
1958|Dan-Air Avro York, near Gurgaon, India|In-flight fire from engine failure|12|0
1958|Indian Airlines Douglas C-47 VT-CYN, Tribhuvan Airport, Nepal|Stalled on approach after navigational error in poor weather|18|1
1958|Munich air disaster|Slush on the runway held the wheels back|2|Slush is measured now. Two tries were enough; do not make a third
1958|National Airways Corporation ZK-BRD (Viscount), Whenuapai|Pilot pulled undercarriage lever instead of flaps on landing|7|1
1958|Trans-Canada Air Lines CF-TGL (Viscount), Idlewild|Struck by crashing Seaboard & Western Constellation; burned|12|2
1958|United Air Lines 736|Collision with military fighter jet|0|0
1959|Aerolíneas Argentinas (Comet), near Asunción, Paraguay|Pilot error; controlled flight into terrain|18|0
1959|American Airlines 514, Calverton, New York|Stall during training flight|19|1
1959|Capital Airlines 75 N7463 (Viscount), Chase, Maryland|Broke up in mid-air after entering thunderstorms|0|2
1959|Indian Airlines Douglas C-47 VT-CGI, Silchar, India|Structural failure on approach in bad weather|14|2
1960|Aeroflot 315 An-10A, Lviv Airport|Tail icing; crashed short of runway|2|0
1960|Aeroflot 36 Il-18, Tarasovich, Ukraine|Engine fire|12|2
1960|BEA G-AMNY (Viscount), Luqa, Malta|Malfunctioning hydraulic check valve; lost brakes and steering|11|2
1960|BEA G-AOHU (Viscount), London Heathrow|Nose wheel collapsed on landing; fire followed|12|1
1960|Chicago Helicopter Airways 698 Sikorsky S-58, Illinois|Main rotor failure|27|0
1960|Eastern Air Lines 375 Lockheed L-188, Boston Logan Airport|Multiple bird strikes on takeoff|4|1
1960|Northwest Orient 1-11 Douglas DC-7, Polillo Island, Philippines|Engine failure and in-flight fire; ditched|12|0
1960|Philippine Air Lines S26 DC-3C, Mount Baco|Possible navigation error|18|1
1960|Philippine Air Lines S85 Douglas DC-3, Lahug, Philippines|Loss of control after engine failure on takeoff|15|1
1960|United Air Lines 826 / TWA 266, Staten Island, New York|Mid-air collision over Staten Island|0|2
1960|World Airways 830 DC-6, Mount Barrigada, Guam|A mistake by the crew, says the report|26|0
1961|Aeroflot 068 Tu-104, Koltsovo|Engine failure after takeoff|15|1
1961|Aeroflot 245 Il-18, Chebotovka, Russia|Flaps deployed by mistake; nosedive|7|0
1961|Aeroflot Ilyushin Il-18, near Bogoroditsk|Engine fire; crash-landed, all|12|2
1961|Aerolíneas Argentinas 322 (Comet), Campinas near São Paulo|Pilot error; controlled flight into terrain|18|0
1961|Aerolíneas Argentinas 644 DC-6, Pardo, Buenos Aires|Severe turbulence shortly after takeoff|8|2
1961|Air France 2005 Caravelle, Rabat–Salé|Misread instruments on approach|16|0
1961|All Nippon Airways G-APKJ (Viscount), Osaka Itami|Starboard undercarriage collapsed after heavy landing|22|2
1961|American Airlines 1502 Boeing 707, Montauk Point, New York|Loss of control during training flight|20|0
1961|Ansett-ANA 325 (Viscount), Botany Bay, Sydney|Starboard wing failed in thunderstorm after takeoff|9|1
1961|British European Airways (Comet), Ankara|Following instrument failure|16|1
1961|Derby Aviation Dakota, Canigou mountain, France|Navigation error|18|2
1961|Indian Airlines VT-DIH (Viscount), Ratmalana, Colombo|Co-pilot retracted undercarriage during landing|22|2
1961|KLM 823 Lockheed L-188, Cairo|A mistake by the crew on approach|23|0
1961|Malév Douglas C-47 sightseeing flight, Zugló, Budapest|A mistake by the crew, says the report|26|1
1961|Northeast Airlines N6592C (Viscount), Boston Logan|National Airlines DC-6 took off without clearance and collided|1|0
1961|Northwest Orient 706 Lockheed L-188, Chicago|Maintenance error detached ailerons from control wheels|11|1
1961|President Airlines DC-6, Shannon Airport|Possible pilot error; loss of control after takeoff|26|1
1961|Sabena 548 Boeing 707, Brussels|Runaway stabilizer suspected; first fatal 707 service accident|11|1
1961|TWA 529 Constellation, Chicago Midway|Bolt fell from elevator linkage; pitched up after takeoff|11|0
1961|United Air Lines 859, Denver|Ran off runway; cause traced to thrust reversers|11|2
1962|Aeroflot 213 Il-14, Chersky, Sakha Republic|Controlled flight into terrain in poor weather|18|1
1962|Aeroflot 415 An-10, Sochi|Air traffic control and crew errors|26|0
1962|Alitalia 771 Douglas DC-8, northeast of Mumbai, India|Navigation error; hit high terrain|18|0
1962|American Airlines 1 Boeing 707, Jamaica Bay, Queens|Rudder malfunction|11|1
1962|Canadian Pacific Air Lines 301 Britannia, Honolulu|Engine problems after takeoff; failed three-engine go-around|15|1
1962|Channel Airways Dakota, Isle of Wight|Flew into hill in bad weather|18|0
1962|Eastern Air Lines 512 DC-7B, Idlewild Airport|A mistake by the crew during missed approach|23|2
1962|LOT Vickers Viscount, Okęcie Airport, Warsaw|Loss of control on approach|23|1
1962|Trans-Canada Air Lines CF-THA (Viscount), RCAF Bagotville|Voodoo given takeoff clearance before Viscount cleared runway|1|2
1962|United Air Lines 297 (Viscount), Ellicott City, Maryland|Whistling swan strike caused tailplane structural failure|4|0
1962|United Arab Airlines 869 (Comet), Khao Yai mountains, Thailand|Pilot error; controlled flight into terrain|18|1
1962|United Arab Airlines SU-AID (Viscount), near Wadi Halfa|Fuel exhaustion; crash-landed short of airport|5|1
1962|Varig 810, near Lima, Peru|Go-around, then re-approach; possible navigation instrument misinterpretation|16|2
1963|Aero 217 DC-3, Mariehamn|Poor visibility|20|0
1963|Aeroflot 012 Tu-104, Irkutsk|Premature descent on approach|7|2
1963|Aeroflot 191 Il-18, Ashgabat|Dust storm on landing|9|0
1963|Aeroflot 25 Il-18, Tatarstan|Engine malfunction|15|2
1963|Aeroflot 366 Tu-124, Neva River, Leningrad|Nose gear jammed; fuel burned off, then ran out; ditched|5|1
1963|Aeroflot 663 Avia 14P, Gegechkori, Georgia|Deviated from route in bad weather; struck mountain|18|2
1963|Air Inter 2611 Viscount, near Lyon|Poor weather; crashed into farmhouse|20|1
1963|Continental Air Lines N242V (Viscount), Kansas City Downtown|Ice accretion on horizontal stabiliser lost pitch control|2|0
1963|Icelandair TF-ISU (Viscount), Oslo-Fornebu|Propeller malfunction or ice on tail fins, likely cause|2|1
1963|Indian Airlines Douglas DC-3 VT-AUL, Pathankot, India|Jammed rudder; broke up in mid-air after takeoff|0|1
1963|Middle East Airlines 265 Viscount, Ankara|Mid-air collision with Turkish Air Force C-47|0|0
1963|Northwest Orient 705, Everglades|Broke up in turbulence in severe thunderstorm|8|0
1963|Pan Am 214, Elkton, Maryland|Crashed during severe electrical storm; all|9|0
1963|Philippine Airlines 984 C-47B, Mount Boca|Crashed in bad weather|20|0
1963|Saudi Arabian Government (Comet), Italian Alps|Pilot error; controlled flight into terrain|18|1
1963|Swissair 306, Dürrenäsch|Brakes overheated while clearing fog with power, a wheel burst and burned in the air|12|Hot brakes do not go into the wheel wells
1964|Aeroflot 721 Il-18, Yuzhno-Sakhalinsk|A mistake by the crew on approach|23|0
1964|Air Canada CF-THT (Viscount), Toronto International|Failure of two engines on approach; crash-landed|15|2
1964|Bonanza Air Lines 114 F27, Las Vegas|Approach chart incorrectly marked; hit hilltop in poor weather|18|1
1964|Cambrian Airways G-AMON Viscount|Propeller blade separated and struck fuselage|15|1
1964|Civil Air Transport 106 C-46, Shenkang, Taiwan|Loss of control after engine failure|15|0
1964|Eastern Air Lines 304, Lake Pontchartrain, New Orleans|Loss of control after pitch trim failure|7|0
1964|Linjeflyg 267V Convair 440, Engelholm, Sweden|Premature descent in instrument conditions|7|0
1964|Paradise Airlines 901A Constellation, Lake Tahoe|A mistake by the crew in low visibility|20|0
1964|TWA 707-331 (N769TW), Rome Fiumicino|Thrust reverser malfunction during aborted takeoff; hit roller|1|0
1964|TWA 800 Boeing 707, Rome Fiumicino|Engine failure; thrust reverser failed to deploy|11|0
1964|United Airlines 823 (Viscount), Parrottsville, Tennessee|Inflight fire|12|2
1964|United Arab Airlines SU-AKX (Viscount), Beirut International|Heavy landing|23|1
1965|Aeroflot 101/X-20 Il-18, Alma-Ata|Approach in poor visibility|20|2
1965|Aeroflot 513 Tu-124V, Kuibyshev|Stall after takeoff|19|2
1965|Aeroflot 542 Li-2, Krasnoyarsk Krai|Left wing failed in severe turbulence|8|0
1965|Aeroflot 99 Tu-124, near Murmansk|A mistake by the crew, says the report|26|0
1965|Alia Royal Jordanian Dart Herald, Damascus|Corrosion; broke up mid-air|0|1
1965|Allegheny Airlines 604 Convair CV-440, United States|Engine failure followed by procedural shortcut|15|0
1965|American Airlines 383 (727), Greater Cincinnati|Crew failed to monitor altimeters during visual approach in deteriorating visibility|16|2
1965|British United Airways 1030X DC-3, Jersey Airport|A mistake by the crew on landing|23|1
1965|Eastern Air Lines 663 DC-7B, off Jones Beach, New York|Overreaction during takeoff; lost control|26|0
1965|Eastern Air Lines 853 Super Constellation, Carmel, New York|Mid-air collision with TWA Flight 42|0|1
1965|Iranian Airlines EP-AHC (Viscount), Isfahan International|Port undercarriage collapsed after heavy landing|22|0
1965|Iraqi Airways YI-ACU (Viscount), Cairo International|Hydraulic system failure|11|0
1965|Japan Air Lines 813, San Francisco to Haneda|Uncontained No. 1 engine failure after takeoff; emergency landing in Oakland|15|2
1965|LOT SP-LVA (Viscount), Jeuk|Entered a thundercell|9|0
1965|Pan Am 292, Montserrat|Flew into mountainside in storm; all|9|0
1965|Pan Am 843, San Francisco|Uncontained engine failure on takeoff; emergency landing at Travis AFB|15|0
1965|Philippine Airlines 741 DC-3, Manila|Rudder deflection from pilot error after takeoff|11|2
1965|TWA 42, Carmel, New York|Mid-air collision with Eastern Flight 853 (Constellation)|0|0
1965|United 227, Salt Lake City|Came down far too steeply, fuel lines cut, doors jammed|11|A steep approach is broken off early, not repaired low down
1965|United Airlines 389 Boeing 727, Lake Michigan|Pilots apparently misread altimeters at night|16|0
1965|VASP PP-SRQ (Viscount), Rio de Janeiro–Galeão|Simulated engine failure during takeoff|15|0
1966|Aeroflot 2723 Ilyushin Il-14, Caspian Sea, Azerbaijan|Dual-engine failure after takeoff; ditched|15|2
1966|Aeronaves de Mexico DC-8-51 Tenochtitlan, near Acapulco|Descent made while turning on training flight|18|2
1966|Air India 101, Mont Blanc|The crew misjudged where they were and started down too soon|26|Say your position aloud and let the controller say it back
1966|Air New Zealand DC-8, Auckland|Training flight; No. 4 thrust reverser engaged when thrust lever set to idle (design fault)|11|1
1966|American Flyers 280/D Electra, Ardmore, Oklahoma|Pilot suffered a heart attack|24|0
1966|Ansett-ANA 149 (Viscount), near Winton, Queensland|Mid-air fire caused port wing structural failure|0|0
1966|Avianca 4 Douglas C-54, Cartagena, Colombia|Engine failure|15|0
1966|BOAC 911 Boeing 707, Mount Fuji, Japan|Mid-air breakup in severe turbulence|0|0
1966|BOAC 911, near Mount Fuji|Clear-air turbulence detached tail; airframe overstressed in dive; all|8|0
1966|Braniff International 250 (One-Eleven), near Falls City, Nebraska|Flew into a severe thunderstorm|9|1
1966|Britannia Airways 105 Bristol Britannia, Slovenia|Altimeter set incorrectly on approach|16|1
1966|Canadian Pacific Air Lines 402, Haneda, Japan|Crashed on approach due to pilot error|23|0
1966|Hawker Siddeley test flight G-ARPY (Trident), Felthorpe, Norfolk|Delayed recovery led to deep stall and flat spin|19|2
1966|Iberia (Spantax) 261 DC-3, off Canary Islands|Engine problem two minutes after takeoff; ditched|15|0
1966|Lufthansa 005 Convair 440, Bremen|Stall during go-around after aborted landing|19|2
1966|PIA 17 Sikorsky S-61, Faridpur, Bangladesh|Main gearbox failure|22|1
1966|Pakistan International Airlines 17 Sikorsky S-61 helicopter, Faridpur, Bangladesh|Mechanical failure|27|0
1966|Philippine Air Lines 785 DC-3|Pilot error aggravated by strong turbulence and gusts|8|1
1966|Schreiner Airways Fokker F27 (chartered by Indian Airlines), Banihal Pass, India|Navigational error; struck Pir Panjal range|18|0
1967|Aer Lingus EI-AOF (Viscount), Ashbourne, County Meath|Stalled and crashed|19|2
1967|Aeroflot 2230 Il-18, Koltsovo|Electrical and instrument failure after engine failure|15|0
1967|Aeroflot 5003 An-12, Tolmachevo|In-flight fire after takeoff|12|2
1967|Aeroflot L-51 An-24, Liepāja, Latvia|A mistake by the crew on approach|23|0
1967|Air Ferry DC-4, Manston to Perpignan route|Crew errors caused by carbon monoxide poisoning|24|1
1967|British Midland Argonaut, Stockport, UK|Fuel system defect caused both right engines to fail|5|0
1967|Channel Airways G-ATEK (HS 748), Portsmouth, UK|Wet grass gave too little friction; inadequate braking; slid off runway|21|1
1967|Channel Airways G-AVJZ (Viscount), Southend|Propeller feathered during takeoff|15|0
1967|Delta Air Lines 9877 DC-8, New Orleans|Stall during simulated two-engine-out approach|15|2
1967|Força Aérea Brasileira FAB2100 (Viscount), Santos Dumont, Rio de Janeiro|Undercarriage malfunction|22|0
1967|Lake Central Airlines 527 Convair 580, Marseilles, Ohio|Propeller failure caused in-flight breakup|14|2
1967|Mohawk Airlines 40 (One-Eleven), near Blossburg, Pennsylvania|APU valve failure spread fire to tail section|12|1
1967|Philippine Airlines 345 (F27), Mactan–Cebu, Philippines|Improper load distribution shifted centre of gravity; crashed on approach|6|1
1967|Philippine Airlines 385 F27, Mount Kanlaon|Struck mountain in bad weather|18|1
1967|Piedmont Airlines 22 (727), Asheville|Midair collision with Cessna 310 after departure|0|1
1967|South African Airways 406 Vickers Viscount, Eastern Cape, South Africa|Pilot suffered fatal heart attack on approach|23|2
1967|TWA 128 Convair 880, Constance, Kentucky|A mistake by the crew on approach|23|1
1967|TWA 553 DC-9, Dayton, Ohio|Mid-air collision with Beechcraft Baron|0|1
1967|Thai Airways 601 Caravelle, Kai Tak, Hong Kong|A mistake by the crew on landing during typhoon|9|0
1967|United Air Lines N7431 (Viscount), Norfolk International|Collided with snow tractor on runway|1|1
1967|United Air Lines N7465 (Viscount), Raleigh-Durham|Nose wheel collapsed on landing|22|1
1967|Varig 837 DC-8, Roberts International Airport|A mistake by the crew on approach|23|1
1967|West Coast Airlines 720 F27, Klamath Falls, Oregon|Icing after takeoff|2|0
1968|Aer Lingus 712 (Viscount), Irish Sea|Port tailplane structural failure, likely cause|14|1
1968|Air France 1611 Caravelle, Nice|In-flight fire led to loss of control|12|0
1968|Alitalia 660, Malpensa, Milan|Crew error on approach|23|1
1968|BOAC 712 Boeing 707, Hounslow|Engine failure from metal fatigue; fuel shutoff valve not closed|14|1
1968|BOAC 712, London Heathrow|Engine failure then fire on takeoff; wing explosion during emergency landing|12|2
1968|Braniff 352 Super Electra, Dawson, Texas|Broke up in mid-air in a thunderstorm|0|2
1968|British Eagle 802 (Viscount), near Langenbruck, Germany|All electrical generators disconnected|16|1
1968|Canadian Pacific Air Lines 322, Vancouver|Failed to stop after landing; hit airport buildings|21|0
1968|Capitol Airways DC-8-31, Atlantic City|Crew error during crew training; aircraft written off|20|1
1968|Channel Airways G-APPU (Viscount), Southend|Landed too fast and aquaplaned|21|2
1968|Civil Air Transport 10 Boeing 727, Taiwan|A mistake by the crew, says the report|26|0
1968|Japan Airlines 2, San Francisco Bay|Crashed on landing due to pilot error; all|23|2
1968|KLM DC-8-53 Orville Wright (leased to Viasa), Schiphol|Hangar fire from fuel tank explosion while being serviced|12|2
1968|Los Angeles Airways 417, Compton, California|Main rotor blade separated from fatigue|14|1
1968|Los Angeles Airways 841 Sikorsky S-61L, Paramount, California|Rotor system failure|27|0
1968|MacRobertson Miller 1750 Viscount, Port Hedland|Maintenance error; right wing separated|14|2
1968|Middle East Airlines 272, Beirut|Landed nose-gear-first; gear folded, fire; burned out later|12|2
1968|North Central Airlines 458 Convair 580, Chicago|Pilot error and spatial disorientation|17|1
1968|Northeast Airlines 946 FH-227, Etna, New Hampshire|A mistake by the crew, says the report|26|0
1968|Ozark Air Lines 965 DC-9, St. Louis|Mid-air collision with Cessna 150|0|0
1968|Ozark Air Lines 982 (DC-9), Sioux Gateway Airport|Pilots failed to deice wings and chose improper takeoff thrust|2|2
1968|Pan Am 1, Calcutta|Crew and instrument errors|16|0
1968|Pan Am 217, Caribbean near Caracas|Pilots misled by city lights optical illusion; crashed into sea, all|17|1
1968|Pan Am 799 Boeing 707|Flaps retracted during takeoff|7|2
1968|South African Airways 228, Windhoek|Crew used 707-B flap sequence on 707-C; lift lost shortly after takeoff|7|1
1968|Wien Consolidated 55 F-27B, Pedro Bay, Alaska|Wing separated in severe turbulence|8|1
1969|Aeroflot 1770 Il-18B, Vnukovo|Crew inattention; belly landing|26|0
1969|Aeroflot N-826 An-24|Left propeller detached; steep spiral|15|0
1969|Air Canada CF-THK (Viscount), Sept-Îles|Fire on takeoff|12|1
1969|Allegheny Airlines 853 DC-9, Fairland, Indiana|Mid-air collision with Piper PA-28|0|1
1969|Ariana Afghan Airlines 701 Boeing 727, Gatwick|Approach in dense fog; crashed into house|20|0
1969|Far Eastern Air Transport 104 Dart Herald, Tainan|Engine failure on approach|15|0
1969|Indian Airlines (F27), Agartala–Calcutta route, East Pakistan airspace|Crashed in a thunderstorm while crossing the airspace|9|1
1969|Indian Airlines Douglas DC-3 VT-CJH, Jaipur, India|Overloaded; takeoff downwind or with crosswind|6|0
1969|LAN Chile 160 (727), Santiago|A mistake by the crew, says the report|26|2
1969|LOT Polish Airlines 149 An-24B, Poland|Struck tree and power line on approach|23|2
1969|Luxair LX-LGC (Viscount), Luxembourg Findel|Nose wheel collapsed|22|2
1969|Mexicana 704 (727), Salinas Victoria|A mistake by the crew, says the report|26|1
1969|Pan Am 812, Sydney|Bird strike in No. 2 engine, nose gear collapse on takeoff|4|0
1969|Scandinavian Airlines 933, Santa Monica Bay|Poor crew resource management caused unintentional descent on approach|18|1
1969|TWA 5787, Pomona, New Jersey|Loss of control after hydraulic system was shut off|11|0
1969|United Airlines 266 (727), Santa Monica Bay|Pilots disoriented after unexplained electrical failure|16|1
1970|ALM 980 DC-9, near St. Croix|Fuel exhaustion after failed landing attempts; ditched|5|0
1970|Aeroflot 1661 An-24, Novosibirsk|Collision with weather balloon after takeoff|20|0
1970|Aeroflot 3012 Il-18V|Improper aircraft configuration during takeoff|7|1
1970|Aeroflot U-45 Il-18, Samarkand|Air traffic control error on approach|23|0
1970|Aerolíneas Argentinas 707 HS 748, Loma Alta|Severe turbulence caused loss of control|8|1
1970|Air Canada 621, Brampton, Ontario|Ground spoilers deployed inadvertently before touchdown during go-around; all|7|0
1970|Alitalia 618, JFK|Reverse thrust selected on final approach, plus non-standard ATC vectoring|11|2
1970|British Midland G-AWXI (Viscount), London Heathrow|Engine fire on takeoff|12|1
1970|Cambrian Airways G-AMOA (Viscount), Lulsgate, Bristol|Heavy landing|23|1
1970|China Airlines 206 YS-11, Taipei|Approach in thick fog during thunderstorm|9|1
1970|Condor 316 (737), Reus|Collided on approach with Piper PA-28 Cherokee|1|1
1970|Dan-Air 1903 (Comet), Montseny range, Spain|Navigational errors by air traffic control and pilots|18|0
1970|Dominicana de Aviación 603 (DC-9), Santo Domingo|Dual engine failure after takeoff|15|0
1970|Flugfélag Íslands TF-FIL (F27), Mykines, Faroe Islands|Flew into mountains in heavy fog|18|2
1970|Flying Tiger Line 45, Naha, Okinawa|Crew error: excessive descent on approach|18|1
1970|Indian Airlines Fokker F27, Silchar, India|Flew into high terrain shortly after takeoff|18|1
1970|LANSA 502 Electra, Cusco, Peru|Engine failure shortly after takeoff|15|0
1970|Scandinavian Airlines 986, Fiumicino, Rome|Uncontained No. 1 engine failure while taxiing; fire destroyed aircraft|12|0
1970|Somali Airlines 6O-AAJ (Viscount), Mogadishu|Nose wheel collapsed in heavy landing|22|1
1970|South African Airways 307 (727), Cape Town|Landed with nose landing gear retracted|22|0
1970|Southern Airways 932 DC-9, Huntington, West Virginia|A mistake by the crew on approach|23|1
1970|Spantax Convair 990, Stockholm-Arlanda|Crew lost control shortly after takeoff|26|1
1970|TAROM (One-Eleven), Bucharest Mihail Kogălniceanu|Deteriorating weather|20|0
1970|TWA 707-373C (N790TW), Tel Aviv|Runway collision on takeoff with Israeli Air Force aircraft|1|2
1970|Trans International Airlines 863, JFK|Asphalt jammed right elevator, causing loss of control on takeoff|11|2
1970|United Air Lines 737-200 N9005U, Washington National|Oxygen supply system fire during recharging; no passengers aboard|12|0
1971|Aeroflot An-12, Surgut (22 January)|Icing on approach|2|0
1971|Air Inter F-BOEA (Viscount), Clermont-Ferrand Aulnat|Simulated failure of No. 4 engine|15|0
1971|Alaska 1866, Juneau|A wrong radio bearing, and a hill under it|18|Check one aid against another before you go down
1971|All Nippon Airways 58 (727), en route Chitose-Haneda|Midair collision with JASDF F-86F fighter jet|0|2
1971|Aloha Airlines N7415 (Viscount), Honolulu|Fire broke out upon landing|12|1
1971|Balkan Bulgarian 130 Il-18D|Deviated from course during approach|18|1
1971|British European Airways 706 Vanguard|Corroded rear pressure bulkhead failed structurally|13|0
1971|Canadian Pacific Air Lines 301|Struck while taxiing by Trans Australia 727 cleared despite runway not clear|1|0
1971|Hughes Airwest 706 DC-9-31|Mid-air collision; explosive decompression|0|2
1971|Indian Airlines (HS 748), Chinnamanur near Madurai, India|Flew into high terrain in reduced visibility on approach to Madurai|18|1
1971|Indian Airlines VT-DIX (Viscount), Jaipur|Landed with tailwind on wet runway; overran runway|21|0
1971|Pan Am 6005, Manila|Poor crew resource management and premature descent|7|1
1971|Pan Am 845 (747), San Francisco|Pilot used closed-runway takeoff speeds, not recomputed for the runway used|7|1
1971|Paninternational 112 (One-Eleven), Hamburg|Jet fuel put in water-injection tanks; both engines failed|5|2
1971|People's Liberation Army Air Force Trident 1E, Mongolia|PRC accounts claim the Trident ran out of fuel|5|0
1971|United Arab Airlines 844 (Comet), Tripoli, Libya|Pilot error; controlled flight into terrain|18|1
1971|Western Air Lines 366, Ontario, California|Control lost during three-engine ILS training approach|11|2
1972|Airwork Services D-ANEF (Viscount), Bournemouth|Undercarriage collapsed after heavy landing|22|2
1972|Alitalia 112, approach to Punta Raisi Airport|Crew deviated from approach procedures; struck Mount Longa; all|23|0
1972|American Airlines 96, near Windsor, Ontario|Aft cargo door blew out; its internal lock was not fully engaged|13|2
1972|British European Airways 548 (Trident), Staines|A mistake by the crew, says the report|26|0
1972|Delta Air Lines 9570 (DC-9), Fort Worth|Wake turbulence|8|0
1972|Eastern 401, Everglades|Four men looked at one small lamp and nobody flew|27|One flies, always. The others mend
1972|EgyptAir 707-366 (SU-AOW), Beni Sueif|Probably engine separation during training flight|15|1
1972|EgyptAir Il-62, Almaza Air Base|Landed at wrong airport; overran runway|18|0
1972|Interflug 450, Konigs Wusterhausen, East Germany|Hot air from unsecured air-conditioning coupling caused cargo-bay fire|12|0
1972|Japan Airlines 446, Sheremetyevo Airport, Soviet Union|Crashed on takeoff due to crew error|26|2
1972|Japan Airlines 471, Delhi|Left the safe height before the runway was in sight|27|No runway in sight, no descent below the minimum
1972|Japan Airlines 472, Juhu Airport, India|Landed at Juhu by mistake instead of Santacruz; overran runway, written off|21|0
1972|TWA 604, San Francisco|Crew rejected takeoff after two tire blowouts; overran runway|21|2
1972|Tupolev Tu-134 test flight, Iksha Reservoir, Moscow oblast|Electrical fault shut down both engines; glided and ditched|15|2
1972|Union of Burma Airways XY-ADF (Viscount), Sittwe|Undercarriage collapsed on landing after leaving runway|22|2
1972|United Air Lines 553 (737), Chicago Midway|Pilot error allowed stall while landing|19|2
1973|Aeroflot 13 (A-13) Antonov An-24B, Baku, Azerbaijan|Engine failure on takeoff|15|2
1973|Indian Airlines 440 (737), New Delhi Palam|Crew let aircraft descend below glidepath; hit power lines|18|0
1973|Iraqi Airways YI-ACL (Viscount), Mosul|Fuel exhaustion|5|2
1973|Loftleidir 509|Ground spoilers deployed inadvertently in flight, causing landing accident|7|2
1973|National Airlines 27, cruise flight|Uncontained right engine failure; debris breached cabin window|13|0
1973|Pacific Western Airlines 3801, Telford Lake, Canada|Pilot error by inexperienced, fatigued crew; controlled flight into terrain|14|2
1973|Pan Am 160, Boston|Cockpit smoke, believed to come from cargo, led to loss of control|12|2
1973|VASP PP-SRD (Viscount), Salvador|Undercarriage collapsed|22|2
1973|Varig 707-327C (PP-VLJ), Rio de Janeiro Galeao|Spoiler technical problems caused pitch-down; struck approach lights|7|1
1973|Varig 820, Paris|A cigarette in a lavatory bin, and smoke|12|Smoke alarms and ashtrays in every lavatory door
1974|Aerolíneas TAO HK-1058 (Viscount), Monte San Isidoro|Port tailplane structural failure in flight|14|1
1974|BOAC 910 VC10, South China Sea|Fuel starvation from fuel transfer error; engines restarted|5|0
1974|Court Line 95 (One-Eleven), London Luton|Aztec entered active runway without clearance|1|0
1974|Lufthansa 540 (747), Nairobi|Flight engineer left slat system off; takeoff with slats retracted, stall|7|1
1974|Martinair 138, Seven Virgin Mountains, Sri Lanka|Crashed into mountains due to crew error; all|18|0
1974|Northwest Airlines 6231 (727), Stony Point|Crashed due to icing|2|1
1974|Pan Am 806, Pago Pago|Sinking air and a late look at the height|27|Call the sink rate aloud
1974|TWA 514, Washington|Cleared for the approach, and took it as permission to go low|23|This is why aircraft have a ground warning
1974|TWA 701, Los Angeles|Nose gear collapsed on touchdown|22|0
1974|Turkish 981, near Paris|The DC-10 cargo door that had already failed once|13|A known fault must be mended everywhere at once
1974|Wenela Air Services Douglas DC-4, Francistown, Botswana|Engines overheated and failed; fuel contamination suspected|5|0
1975|British Airways (Northeast) NS552 (Trident), Bilbao|Failed to stop on wet runway|21|2
1975|CSA 540, near Damascus, Syria|QNH/QFE altimeter confusion from language misunderstanding|16|0
1975|Eastern 66, New York|Wind shear under a storm|8|Do not land through a storm because the one before you did
1975|Eastern Air Lines 576 (727), Raleigh-Durham|Struck ground short of runway in heavy rain on ILS approach|20|1
1975|Japan Air Lines (747), Copenhagen|Food poisoning sickened 144 occupants; emergency landing|24|1
1975|Overseas National Airways 032, New York JFK|Bird strike per NTSB, which GE disputed; engine failure led to fire|4|0
1975|Royal Air Lao XW-TDN (Viscount), Phnom Penh|Pilot not qualified to fly the aircraft|26|2
1975|TWA 842, Milan-Malpensa|Poor-visibility approach led to runway excursion and loss of control|20|2
1975|Western Airlines 470 (737), Casper|Overshot snow-covered runway; aircraft damaged beyond repair|2|2
1976|Alaska Airlines 60 (727), Ketchikan|Overran runway due to pilot error|21|0
1976|American Airlines 625 (727), St. Thomas|Pilot error landing on notoriously tricky runway|26|0
1976|Avianca 720-047 (HK-723), Mexico City|Rain squall encountered during landing|8|2
1976|British Airways 476 (Trident), over Yugoslavia|Attributed to air traffic control error|26|2
1976|Cubana de Aviacion 455, near Havana|Mid-air collision with Antonov An-24; the An-24 crashed|0|2
1976|Imperial Iranian Air Force ULF48 (747), near Madrid|Lightning ignited wing fuel tank; flutter led to wing separation (freighter)|9|0
1976|Korean Air Lines 707-373C, near Tehran|Crew error|26|0
1976|Sabah Air GAF Nomad, Kota Kinabalu, Malaysia|Stalled and crashed near airport|19|2
1976|Saudi Arabian Airlines 5130, Istanbul-Yesilkoy|Excessively low approach, possibly from misusing the radar altimeter|16|1
1976|TAME HC-AUE (HS 748), Ecuadorian mountains|Right wing struck trees during mountain flight at 10,000 feet|18|1
1976|Turkish Airlines 452 (727), Isparta|Pilot error; struck high ground during attempted landing|18|2
1977|Aeroflot 331, Havana, Cuba|Landing in poor weather; struck power lines short of runway|20|2
1977|British Airways G-APFK, Prestwick|Fire after simulated engine failure during takeoff|12|0
1977|Dan-Air G-BEBP, Lusaka|Metal fatigue and design flaw; horizontal stabilizer detached|11|1
1977|Delta Air Lines 1080, San Diego|Left stabilizer jammed undetected in trailing-edge-up position|11|1
1977|Ethiopian Airlines ET-ACD, Rome-Fiumicino|Possible crew error|26|2
1977|JAL 715, Kuala Lumpur|Went below the minimum height in rain|20|If the runway is not there at the minimum, go round
1977|KLM 4805 (747), Tenerife|Collided on runway with Pan Am 1736 in heavy fog|1|2
1977|Libyan Arab Airlines Tu-154, near Benghazi|Fuel exhaustion; destination airport fogged in|5|2
1977|Linjeflyg 618 SE-FOZ (Viscount), Bromma approach, Kälvesta|Ice accretion on tailplane; loss of control|2|1
1977|Philippine Air Lines 421, Haneda, Japan|Premature liftoff, runway excursion; left elevator failure and gust lock|7|1
1977|Southern Airways 242 DC-9, Georgia|Hail and water ingestion; both engines flamed out|9|0
1977|Two jumbos at Tenerife|Took off in fog without clearance|1|The word take-off is now used only in the clearance itself
1977|United Airlines 2860, Wasatch Mountains, Utah|ATC and crew errors plus unexplained electrical failure|16|0
1978|Aeroflot 6709 Tu-154B, Maksatikha, Russia|Automatic fuel pump disabled; all engines failed|15|0
1978|Air India 123, Delhi|No. 3 engine failed after ingesting tire pieces on aborted takeoff|15|1
1978|Air India 855, Bombay|One horizon instrument failed over the dark sea|16|Three horizons: believe the two that agree
1978|Allegheny Airlines 453 (One-Eleven), Greater Rochester International|Landed on Runway 28 at too high a speed|23|2
1978|Continental Airlines 603, Los Angeles|Recapped tire tread failed, blowing tires, rupturing fuel tank, causing fire|12|2
1978|Icelandic Airlines 001, Katunayake, Sri Lanka|Crew deviated from procedure; crashed short of runway|23|0
1978|Indian Airlines, Begumpet, Hyderabad|Leading-edge devices failed to deploy on takeoff|27|0
1978|Japan Air Lines 115 (747), Itami|Tailstrike after bounced landing|23|1
1978|LAN-Chile CC-CCX, Buenos Aires|Crew ignored required procedures|26|0
1978|National Airlines 193, Escambia Bay, Pensacola|Came down short of runway on foggy approach|20|0
1978|Olympic Airways 411 (747), Athens|Crew shut off water injection pumps; engine power loss near downtown|15|1
1978|Pacific Southwest Airlines 182 (727), San Diego|Mid-air collision with Cessna 172|0|0
1978|Pacific Western Airlines 314 (737), Cranbrook|Thrust reversers not fully stowed after go-around; crashed|11|1
1978|Philippine Air Force F27|Wind shear during flight|8|0
1978|Sabena 707-329, Tenerife|Nosewheel collapsed after landing short of runway|22|1
1978|United 173, Portland|Worried about the gear until the fuel was gone|22|Crew training changed for ever. Say it louder when it matters
1978|West African Air Cargo 9G-ACL (Viscount), Monrovia|Undercarriage collapsed on landing|22|1
1979|Aeroflot 3582 Tu-154B, Chimkent, Kazakhstan|Three engines failed through flight engineer error|15|1
1979|Air Canada 680 DC-9-32|Fuselage tore open from fatigue|13|2
1979|Air New Zealand 4374 (F27), Auckland|Landing attempted in poor weather; crashed while landing|20|2
1979|Air New Zealand 901, Antarctica|The route in the computer was changed and nobody told the crew|18|White snow under white cloud looks like far away sky
1979|Alia Royal Jordanian 600 (727), Doha|Approach during thunderstorm|9|1
1979|Alidair G-BFYZ (Viscount), Kirkwall|No. 4 propeller struck runway|15|2
1979|American 191, Chicago|An engine tore off and took slats with it|7|Keep the speed you have when something breaks; do not slow down to the book
1979|Biman Bangladesh Airlines, Savar Bazar|Flameout of both engines|5|2
1979|Dan-Air 0034 (HS 748), Sumburgh, Shetland|Elevator gust-lock re-engaged; aircraft could not rotate for takeoff|7|2
1979|Interflug Ilyushin Il-18, Luanda, Angola|Engine failure and pilot error on takeoff|15|1
1979|PIA 740, near Jeddah|In-flight fire|12|1
1979|Quebecair 714, St Lucia|Windshear during landing|8|0
1979|Swissair 316, Ellinikon Airport, Athens|Overran runway on landing due to crew error|21|2
1979|TWA 841 (727), Saginaw|Slat failed to retract; spiral dive; landed safely at Detroit|7|0
1979|Western Airlines 2605, Mexico City|Landed on closed runway in fog, ignoring proper landing guidelines|1|1
1980|Aerotal-Colombia HK-2410X, Eldorado Airport|Entered rain and fog, then crashed and caught fire|12|1
1980|Alidair G-ARBY (Viscount), Ottery St Mary|All four engines failed from fuel exhaustion|5|0
1980|Biman Bangladesh S2-ABQ, Paya Lebar, Singapore|All four engines lost power after takeoff; pilot error suspected|15|2
1980|Bouraq Indonesia Airlines PK-IVS (Viscount), near Jakarta|In-flight failure of starboard elevator|11|2
1980|China Airlines 009 (747), Kai Tak|Tailstrike on landing caused by improper repairs|14|0
1980|Dan-Air 1008 (727), Tenerife|Hit terrain while circling|18|2
1980|Huns Air VT-DJC (Viscount), Vijayawada|Nosewheel collapsed after bouncing three times on landing|22|2
1980|LOT Polish Airlines 007 Ilyushin Il-62, near Warsaw, Poland|Engine with prior vibration problems; turbine disc damaged before fitting|15|0
1980|Nigerian Air Force F27|Thunderstorm conditions; crashed|9|1
1980|Sabena OO-SJH, Douala|Windshear caused gear collapse and wing separation|8|0
1980|Saudia 162|Tire explosion penetrated cabin floor, causing cabin depressurization|13|1
1980|Saudia 163, Riyadh|A cabin fire. She landed, rolled on, and nobody opened the doors in time|12|Stop at once, engines off, doors open
1980|TAAG Angola Airlines D2-TAA (737), Benguela|Landed short; landing gear collapsed; fire|12|2
1980|Thai Airways 231 (HS 748), approach to Bangkok|Stalled after entering a thunderstorm on approach|9|1
1980|Trans World Airlines N797TW, San Francisco|Landed with nose gear retracted|22|2
1981|Aeroméxico 230 (DC-9), Chihuahua|Bad weather and pilot error|20|0
1981|Austral Líneas Aéreas 901 (One-Eleven), Jorge Newbery, Buenos Aires|Weather and pilot error|20|1
1981|Dan-Air 240 (HS 748), Nailstone, Leicestershire|Detached rear door jammed tailplane; overstress broke wings and tail in dive|11|1
1981|Eastern Air Lines 935, en route from Newark|Uncontained failure of tail engine damaged three hydraulic systems|11|2
1981|Far Eastern Air Transport 103 Boeing 737-222|Severe corrosion and metal fatigue|14|0
1981|Hispaniola Airways HI-384HA, Miami|Fatigue caused right main landing gear collapse|14|0
1981|Indian Airlines 557 (HS 748), Mangalore-Bajpe|Overran runway in wet weather and stopped beyond edge|20|0
1981|PIA 320, Quetta|Landed with nose gear retracted|22|2
1981|Somali Airlines 40 Fokker F27, Balad, Somalia|Violent turbulence; right wing separated, spiral dive|8|1
1981|Trans Mediterranean Airways OD-AGT, Narita|Engine problems on return flight; ran off runway|15|1
1982|Aeroflot 343, Luxembourg|Engine 1 thrust reverser failed on landing; veered into ravine|11|0
1982|Aeroflot 411, Mendeleyevo|Both left engines shut down over false fire warnings; stall|12|0
1982|Air Florida 90, Washington|Ice on the wings and wrong power readings|2|Ice off, heat on. If it is slow, push the throttles
1982|Air India 403, Santacruz|Pilot reduced engine power, causing undershoot|15|1
1982|British Airways 009 (747), Jakarta (Halim)|Volcanic ash caused quadruple engine failure; three-engine landing|3|0
1982|Global International Airways N8434, Brasilia|Left main landing gear broke off during emergency landing|14|0
1982|Japan 350, Tokyo|The captain was ill and the others stopped him too late|24|Speak up, take over
1982|Japan Air Lines 792, Shanghai Hongqiao|Mechanical malfunction after takeoff; overshot runway on emergency landing, written off|21|0
1982|Pan Am 759, New Orleans|A downburst at take-off|8|Wait ten minutes. Storms move
1982|Southwest Air Lines 611 (737), Ishigaki|Overran runway; aircraft destroyed|21|2
1982|VASP 168 (727), Fortaleza|Captain descended below minimum descent altitude; hit mountain|18|0
1982|VASP 234 (737), Brasília|Hard nose-first landing; gear collapsed, aircraft broke in two|22|0
1982|World Airways 30, Boston Harbor|Slid off icy runway on landing|23|1
1983|Air Canada 143 (767, Gimli Glider), Gimli|Fuel exhaustion from metric refuelling calculation error|5|1
1983|Air Canada 797, Cincinnati|A fire behind a lavatory wall|12|Land at once with smoke on board. Floor lights came from it
1983|Air Illinois 710 (HS 748), Pinckneyville–Tamaroa, Illinois|Generator failure, sheared drive shaft; continued into thunderstorm and lost power|9|1
1983|Avianca 011, Madrid|One wrong number in the navigation computer|18|Read numbers back, both pilots
1983|Eastern Air Lines 855, near Miami|Incorrect engine maintenance caused oil loss on all three engines|14|2
1983|Iberia 727 (Madrid runway disaster), Madrid|Departing Iberia 727 struck Aviaco DC-9 on runway|27|0
1983|Korean Air Lines 084, Anchorage|Pilot became disoriented in fog and began takeoff from wrong runway|1|2
1983|LAM Mozambique Airlines C9-BAB (737), Quelimane|Undercarriage failure after landing short of runway|22|1
1983|Malaysian Airline System 684 (A300), Kuala Lumpur|Fell short of runway while landing in bad weather|20|1
1983|Ozark Air Lines 650 (DC-9), Sioux Falls|Inadequate ATC supervision of snow-clearing operations|2|2
1983|Pan Am 73 (747), Karachi|Nose gear struck VASI light installation and its base on landing|19|2
1983|Reeve Aleutian Airways 8 Lockheed L-188, Cold Bay, Alaska|Propeller detached, damaging controls and fuselage|15|2
1983|TAAG Angola Airlines 462 Boeing 737-200, Lubango, Angola|Left wing struck ground on landing; authorities cited mechanical failure|23|2
1983|TAME Ecuador 173 (737), Mariscal Lamar|Controlled flight into terrain; pilot inexperience with aircraft|18|2
1983|TAMPA Colombia HK-2401, Medellin|Engine failure and power loss on climbout|15|1
1983|United Airlines 2885, Detroit|Unauthorized seat switch between copilot and flight engineer; crashed 30 seconds after takeoff|15|2
1983|United Airlines 310 Boeing 767, Arapahoe National Forest, Colorado|Fuel system contamination caused dual engine flameout|5|0
1984|Biman Bangladesh Airlines (F27), Dhaka|Landing in poor weather; hit a marsh|20|2
1984|Cameroon Airlines 786 Boeing 737-2H7C, Douala, Cameroon|No. 2 turbine engine failure and fire during taxi|12|0
1984|Conair OY-452, near Bordeaux|Hydraulic pressure loss with nearly empty fuel tanks|11|1
1984|Scandinavian Airlines 901, New York JFK|Crew failed to monitor airspeed and overrelied on autothrottle during landing|11|0
1984|TAAG Angola Airlines D2-TBV (737), Albano Machado|Rear explosion, hydraulic problems; fast touchdown overran runway|11|2
1985|Arrow Air 1285, Gander|Probably ice on the wing|2|Look at the wing with your own eyes
1985|British Airtours 28M (737), Manchester|Cracked combustor in left engine caused fire; aborted takeoff|12|1
1985|China Airlines 006 (747), Pacific (diverted to San Francisco)|No. 4 engine failure; crew distraction led to stall and 31,500 ft plunge|15|0
1985|Delta Air Lines 191, Dallas/Fort Worth approach|Encounter with microburst conditions during approach|8|0
1985|Galaxy 203, Reno|A vibration, and nobody watched the speed|26|First speed, then the noise
1985|Iberia Airlines 610 (727), Bilbao|Struck television antenna while landing|23|1
1985|Japan 123, Mount Osutaka|A bulkhead repair done with one row of rivets too few, and all hydraulics gone|11|The crew flew for 32 minutes with the engines alone
1985|Midwest Express 105 (DC-9), Milwaukee|Crew control inputs after No. 2 engine failure|15|1
1986|Aeroméxico 498 DC-9, residential area|Collision with Piper Cherokee Archer damaged tail|0|1
1986|Cerritos mid-air|A small aircraft in the wrong place|27|Collision warning in every airliner
1986|Indian Airlines Airbus A300 VT-ELV, Chennai|Bird strike during aborted takeoff; overran runway|4|1
1986|Mexicana 940 (727), Maravatío|Overheated tire exploded in wheel well; fire made aircraft uncontrollable|12|2
1986|USAir 499 (DC-9), Erie|Poor pilot judgment; bad weather contributing|20|2
1986|VASP 210 (737), São Paulo-Guarulhos|Aborted takeoff in fog; overran pavement and hit dyke|20|1
1987|Burlington Air Express 721, Kansas City|Pilot's intentional descent and poor crew coordination|18|1
1987|Conair OY-APU, Salzburg|Nosewheel collapsed during landing|22|2
1987|Conair OY-APY, Rome-Ciampino|Nosewheel collapse caused belly landing and fire|12|2
1987|Continental Airlines 1713 (DC-9), Denver Stapleton|ATC confusion, late takeoff after de-icing, inexperienced crew|2|2
1987|Egyptair (A300), Luxor Airport|Touched down 700 m past threshold during a training flight|20|1
1987|LAN Chile CC-CHJ (737), El Loa|Landed short of displaced threshold; nose gear collapsed|22|2
1987|LOT Polish Airlines 5055 Ilyushin Il-62M, Warsaw, Poland|Rear fuselage fire, likely from an ignited auxiliary fuel tank|12|2
1987|Northwest 255, Detroit|Flaps were not set, and the warning had no power|7|Flaps are checked, touched and said
1987|Pan Am 125 Boeing 747|Cargo door malfunction; rapid decompression|13|0
1987|Philippine Airlines 206 (HS 748), Baguio|Poor visibility hampered landing attempt; struck a mountain|18|0
1987|South African 295|Fire in the cargo on the main deck|12|Cargo needs its own fire brigade
1987|Varig 797, Abidjan|Engine failure during return to Abidjan|15|2
1988|Aerolíneas Argentinas 648 (737), Ushuaia|Veered off runway in crosswind during landing|21|2
1988|Air France 296, Habsheim|Too low, too slow, with engines at idle|15|Power takes seconds to come. Keep some on
1988|Aloha Airlines 243 (737), Kahului|Explosive decompression at 24,000 feet|13|2
1988|American Airlines 132 MD-83, Nashville|Hazardous cargo not properly stored; cargo fire|12|1
1988|American Airlines 70, Dallas/Fort Worth|Design standards failed to test worn brake pads, which failed during rejected takeoff|21|1
1988|Avianca 410 (727), Cúcuta|Crashed into low mountains after takeoff; pilot error|18|1
1988|Bouraq Indonesia PK-IVW (Viscount), Sultan Aji Muhammad Sulaiman Airport|Landed during tailwind|21|1
1988|China Southwest Airlines 4146, China|In-flight fire; engine No. 4 detached, loss of control|12|2
1988|Condor Flugdienst 3782 (737), Izmir|ILS problems|16|2
1988|Delta 1141, Dallas|Flaps again, and talk about other things|7|Quiet on the flight deck below 10,000 feet
1988|Ethiopian Airlines 604 (737), Bahir Dar|Multiple bird strike; both engines failed after takeoff|4|0
1988|GAS Air Nigeria 5N-AYJ, Kom Omran|Possible fuel exhaustion|5|1
1988|Horizon Air 2658 DHC-8, Seattle-Tacoma|Improperly installed fuel filter; engine fire|12|1
1988|Indian Airlines 113, Ahmedabad|Went low in poor sight without calling heights|27|Call out heights, ask for the visibility
1988|LACSA 628 (727), San José|Aborted takeoff after V1 could not rotate; overran runway, caught fire|12|2
1988|Merpati Nusantara PK-MVG (Viscount), Medan Polonia|Hydraulic system failure|11|1
1988|TAAG Angola Airlines D2-TOI, Luanda|Struck radio tower on approach, then overran runway|21|1
1988|TACA 110 (737), en route to New Orleans|Hailstorm caused double engine failure|9|0
1988|TACA 110 Boeing 737, New Orleans|Water ingestion caused dual engine flameout|5|1
1988|Talia Airways 2H79 (727), Cyprus|Cancelled IFR and descended into mountains|18|2
1989|Air Ontario 1363, Dryden|Snow on the wings and no way to restart the engines for de-icing|2|When in doubt, clean the wing
1989|Bradley Air Services C-GDOV (HS 748), Dayton, Ohio|Co-pilot instrument disorientation and poor scan under high workload|17|0
1989|British Midland 92 (737), East Midlands|LP compressor vibration caused fire; pilots shut wrong engine|12|2
1989|China Eastern Airlines 5510 An-24, Shanghai, China|Engine failure on takeoff|15|0
1989|Cubana de Aviacion 9046, Havana, Cuba|Takeoff in heavy rain with reduced flaps; downdrafts|7|2
1989|Delta Air Lines 1554 (727), Salt Lake City|Faulty oxygen generator control unit caused fire at gate|11|1
1989|Evergreen International Airlines 17 (DC-9), Saginaw, Texas|Loss of aircraft control|26|0
1989|Faucett Perú 737-200 OB-R-1314, Iquitos|Veered off runway in heavy rain; fire destroyed aircraft|12|0
1989|Flying Tiger Line 066 (747), Kuala Lumpur|Hit hillside on non-directional beacon approach to runway 33|18|1
1989|Interflug 102, Schonefeld, East Germany|Jammed elevators and rudder; maintenance error|11|1
1989|KLM 867 (747), Anchorage|Volcanic ash caused quadruple engine failure; engines restarted, landed safely|3|0
1989|KLM 867 Boeing 747, Redoubt Volcano, Alaska|Volcanic ash; all four engines lost power|3|0
1989|Kenya Airways 5Y-BBK, Addis Ababa Bole|Brake failure after emergency landing|21|0
1989|Korean Air 803, Tripoli, Libya|Crashed short of runway while landing in bad weather|20|0
1989|Partnair 394|Rudder malfunction from maintenance error; in-flight breakup|11|2
1989|Tan-Sahsa 414 (727), Cerro de Hula, Honduras|Unsuccessful approach method|23|2
1989|Transbrasil 801, Guarulhos|Crew wrongly deployed air brakes, causing stall on approach|19|2
1989|USAir 5050, New York|Rudder trim at full, and a late stop|7|Check the trims before every take-off
1989|United Airlines 232, Sioux City, Iowa|Uncontained tail engine failure ruptured all three hydraulic systems|11|2
1989|United Airlines 811 (747), near Honolulu|Cargo door failed in flight; explosive decompression ejected nine passengers|13|2
1989|Varig 254 (737), São José do Xingu|Navigational error led to fuel exhaustion; belly landing in jungle|5|1
1990|Air India 132 (747), Delhi|No. 1 engine pylon-to-wing attachment failed on landing; fire, aircraft written off|12|0
1990|Alitalia 404 (DC-9), Zurich|ILS receiver malfunction and poor pilot judgment|16|1
1990|Avianca 52, New York|Ran out of fuel in the queue and did not say emergency|5|Say Mayday, fuel. Plain words
1990|British Airways 5390|A windscreen held by the wrong screws|13|Match the part with the book, not with the old part
1990|China Southwest 707-3J6B, Guangzhou|Struck by a Boeing 737 while parked|1|0
1990|Faucett Perú OB-1303 (727), off Newfoundland|Crew reported low fuel before planned ditching|5|2
1990|Indian Airlines 605, Bangalore|The engines were left at idle on the way down and nobody noticed|15|Watch the speed yourself, whatever the automatics say
1990|Northwest Airlines 299 and 1482 (727), Wayne County Airport|DC-9 taxied onto active runway|1|1
1990|Northwest Airlines 5 (727), Madison, Florida|Engine loss|15|0
1990|Philippine Airlines 143 (737), Manila|Central fuel tank explosion during pushback|12|0
1990|TAM Airlines 540 (F27), residential area|Failed to execute a go-around; crashed into residential area|23|1
1991|Aeronica YN-BXW (727), Managua Airport|Leaking high-pressure oxygen ignited during replenishment|12|1
1991|China Airlines 358 (747), Taipei|Numbers three and four engines detached after takeoff; all|15|1
1991|Indian Airlines 257 Boeing 737-200, Imphal, India|A mistake by the crew on descent|18|1
1991|Intercontinental de Aviación HK-1708 (Viscount), Medellín Olaya Herrera|Both artificial horizons failed in turbulence|8|2
1991|Interflug (A310), Berlin to Moscow Sheremetyevo|Captain disputed go-around settings; conflicting computer inputs caused stalls|19|2
1991|Lauda 004|A reverser opened in the climb|11|Locks with a third safety came from it
1991|Nigeria Airways 2120 (Nationair DC-8-61), Jeddah|Fire from improperly inflated tires, per summary of cited ASN record|12|2
1991|Okada Air (One-Eleven), Sokoto Airport|Ran out of fuel on approach|5|2
1991|Royal Australian Air Force 707, East Sale|Stall and crash into sea|19|0
1991|Ryan International Airlines 590 (DC-9), Cleveland|Pilots failed to properly deice the aircraft|2|0
1991|SAS 751 (MD-80), Gottröra, Sweden|Ice damaged compressor blades, causing compressor stall|2|0
1991|Scandinavian Airlines 751 MD-81, Gottröra, Sweden|Ice ingested into engines; dual engine failure|2|1
1991|USAir 1493 (737), Los Angeles|Collided with SkyWest Fairchild Metro while landing|1|0
1991|United 585, Colorado Springs|The rudder went over by itself|11|The 737 rudder valve was changed after 585, 427 and Eastwind 517
1992|Aerolineas Argentinas 386 (747)|Cholera-contaminated food served in flight|5|2
1992|Air Inter 148, Strasbourg|The same knob meant 3.3 degrees or 3,300 feet a minute|27|Look at what the aircraft does, not at what you asked for
1992|Bouraq Indonesia PK-IVX (Viscount), Syamsudin Noor Airport|Engine fire on takeoff|12|1
1992|Cessna Citation (757 wake), Billings Logan, Montana|Wake turbulence from a Boeing 757|8|1
1992|China Southern Airlines 3943 Boeing 737-300, Guilin, China|Crew caused engine thrust asymmetry during descent|15|2
1992|Copa Airlines 201|Spatial disorientation led to steep dive and breakup|14|0
1992|El Al 1862, Amsterdam|Two engines fell from the right wing|15|Land fast if she flies fast: slow down only as far as she stays level
1992|Expreso Aéreo 015 (F27), Bellavista, Peru|A mistake by the crew on approach, possibly fatigue and inexperienced co-pilot|14|2
1992|Libyan Arab Airlines 1103 (727), Tripoli|Midair collision with Libyan Air Force MiG-23|0|1
1992|TAMPA-Colombia 707-324C, Miami|Number-three engine separated in flight, taking number-four with it|15|1
1992|TWA 843, JFK|False stall warning prompted aborted takeoff; hard landing broke wing spar|14|2
1992|Thai 311 and PIA 268, Kathmandu|Mountains in cloud, steps of the approach missed|18|Each height on the chart belongs to one distance
1992|Trans-Air Service 671, Istres|Number-three engine separated, taking number-four with it|15|2
1992|Tunisair TS-JHV (727), Tunis-Carthage Airport|Engine run; aircraft ran over wheel blocks into hangar|1|2
1993|Air France 072, Papeete lagoon, Tahiti|Hydroplaned during landing in poor weather|20|2
1993|Air Inter (A300), Montpellier, France|Collided with a light pole while being pushed back|1|2
1993|American Airlines 102, Dallas/Fort Worth|Captain's poor directional control during landing in rainstorm|9|0
1993|China Airlines 605 (747), Kai Tak, Hong Kong|Landed 2,000 ft past threshold with insufficient braking; ran into Victoria Harbour|21|1
1993|China Eastern Airlines 5398 (MD-80), Fuzhou|A mistake by the crew, says the report|26|0
1993|China Eastern Airlines 583 (MD-11), over Pacific near Aleutians|Crew member accidentally deployed slats in cruise|7|1
1993|China Northern Airlines 6901 MD-82, Urumqi, China|Crew did not respond to pull-up alert|18|1
1993|China Northwest Airlines 2119 BAe 146, Yinchuan, China|Right flap actuator failure during takeoff roll|7|2
1993|IAI Westwind (757 wake), John Wayne Airport, California|Wake turbulence from a Boeing 757|8|1
1993|Indian Airlines 440 A300 VT-EDV, Hyderabad|Flaps failed to retract; fuel exhaustion after diversion delay|5|2
1993|Indian Airlines 491, Aurangabad|A lorry on the road behind the runway end|27|Rotate on speed, with all of the runway
1993|Japan Air Lines Cargo 46E (747), Anchorage|No. 2 engine pylon separated; fatigue crack, possibly severe turbulence; landed safely|8|1
1993|Japan Air System 451 (DC-9), Hanamaki|Inexperienced pilot mishandled windshear go-around|8|0
1993|Kuban Airlines 5719 Antonov An-26, Gyumri, Armenia|Overloaded; stalled during go-around|6|0
1993|SAM Colombia 501 (727), Paramo de Frontino|Struck mountain on approach to Medellín|18|0
1993|TACA International 510 (767), La Aurora International, Guatemala|Pilot errors during the approach|23|1
1993|Zambia national football team DHC-5D Buffalo, Gulf of Guinea, Gabon|Engine defects; carbon contamination in gearbox; engine fire|5|1
1994|Airbus Industrie 129 (A330), near Toulouse|Crew reacted slowly and made wrong recovery moves after autopilot setup trouble|19|1
1994|American Eagle 4184, Roselawn|Ice behind the boots of an ATR|2|Leave the ice, change height, no long holding with flaps out
1994|Baikal Airlines 130 Tu-154M, Mamony, Russia|Uncontained engine failure from foreign object damage|15|1
1994|British World Airlines G-OHOT (Viscount), near Uttoxeter|Multiple engine failures in icing conditions|2|0
1994|China Airlines 140, Nagoya|Pilot and autopilot pulled against each other|26|Going round by mistake? Let it, then sort it out
1994|China Northwest Airlines 2303 Tupolev Tu-154M, Xi'an, China|Autopilot malfunction led to overstress and in-flight breakup|11|1
1994|Korean Air 2033 (A300), Jeju, South Korea|Late touchdown after a contested go-around; overran runway and burned|12|2
1994|Oriental Airlines BAC One-Eleven, Tamanrasset, Algeria|Fuel exhaustion after three missed approaches|5|1
1994|Sahara Airlines Boeing 737, Delhi|Collided with Aeroflot Ilyushin 86 shortly after takeoff|1|2
1994|South Pacific Airmotive DC-3 VH-EDC, Sydney|Left engine failed after takeoff; ditched|15|1
1994|TAROM 381 (A310), Bucharest to Paris Orly|Captain overshot flap speed on approach; nose-up trim led to stall|7|2
1994|Transafrik S9-TAN (727), Mbanza Airport|Landed short; undercarriage struck drainage ditch|20|1
1994|USAir 427, Pittsburgh|The rudder went hard over at 190 knots|11|Above the crossover speed the wings win
1995|American 965, Cali|One letter in the computer chose the wrong beacon|18|Mountains near? Climb first, ask after
1995|American Airlines 1572 MD-83, Hartford, Connecticut|Engines ingested tree debris on approach|15|2
1995|Angola Air Charter D2-TJB (727), Huambo Airport|Heavy rain caused aquaplaning off runway|20|1
1995|Azerbaijan Airlines 56 Tupolev Tu-134, Nakhchivan, Azerbaijan|Crew shut down working engine after misreading which engine had failed|15|1
1995|Cameroon Airlines 3701 (737), Douala|Suspected engine thrust asymmetry and loss of control on approach|15|0
1995|Delta Air Lines 157, en route to Los Angeles|Bulkhead failure after inadequate airframe inspection|13|2
1995|East West Airlines VT-EWE (F27), Vadodara, India|Left main landing gear failed; poor maintenance cited as contributing factor|14|2
1995|TAROM 371, Bucharest|One throttle went back by itself after take-off|27|Watch both throttles in the climb
1995|Trans Service Airlift Lockheed L-188, Jamba, Angola|Overloaded beyond specifications; crashed shortly after takeoff|6|1
1995|TransAsia 510A (ATR 72), near Taipei, Taiwan|Lost situational awareness; failed to cross-check navigation|17|1
1996|ADC Airlines 86 (727), Ejirin|Pilots lost control after evasive action near midair collision|0|2
1996|Aeroperú 603|Tape over the static ports|16|Walk round her, touch the ports
1996|Air Africa (operated by Moscow Airways) Antonov An-32B, Kinshasa, DR Congo|Over maximum takeoff weight; overran runway into a market|6|0
1996|Argentine Air Force 707, Buenos Aires International|Failed to reach V2 speed on takeoff roll|27|0
1996|Birgenair 301|Wasps in a speed tube|27|Speed looks wrong? Pitch and power, and compare the three
1996|DAS Air Cargo 707-369C, Bamako|Windshear on landing; wingtip struck ground|8|0
1996|Delta Air Lines 1288 (MD-80), Pensacola|Uncontained turbine engine failure|15|0
1996|Dirgantara Air Service 5940 CASA C-212, Indonesia|Engine failure|15|1
1996|Eastwind Airlines 517 (737), Richmond|Loss of rudder control; landed safely|11|1
1996|Garuda Indonesia 865, Fukuoka, Japan|High-pressure turbine blade separated from right engine during takeoff|15|2
1996|LAC Colombia 028, Asuncion, Paraguay|Loss of in-flight control led to ground collision after takeoff|26|1
1996|TWA 800|Vapour in an empty centre tank|12|Empty tanks are filled with nitrogen now
1996|Two aircraft over Charkhi Dadri|One came down through the height of the other|27|In, out and height on separate ways, and warning boxes for all
1996|ValuJet 592, Everglades|Oxygen canisters in the hold|13|Dangerous goods are written down and refused
1997|Bazair 9Q-CWL (Viscount), Irumu|Onboard fire|12|1
1997|Biman Bangladesh Airlines 609, Sylhet|Heavy fog during approach|20|2
1997|China Southern Airlines 3456 Boeing 737-300, Shenzhen, China|A mistake by the crew on third approach in severe weather|20|1
1997|FedEx Express 14 (MD-11), Newark Liberty|Unstabilized flare|23|0
1997|Fine Air 101, Miami (NW 72nd Avenue)|Freight pallets loaded out of sequence shifted center of gravity, causing stall|6|1
1997|Garuda Indonesia 152 (A300), Medan, Indonesia|Air traffic control error and haze-reduced visibility led to terrain collision on approach|18|0
1997|Korean Air 801, hillside near Guam|A mistake by the crew during approach to Guam|23|2
1997|Olympic Airways 171 (727), Thessaloniki|Thunderstorm pressure, poor crew communication, runway overrun|9|0
1997|Sempati Air 304 (F27), Bandung, Indonesia|Engine failure; crew mishandled single-engine return after takeoff|15|0
1997|United Airlines 826 (747), Pacific Ocean|Severe clear-air turbulence caused in-flight upset|8|2
1997|Varig 265 (737), Carajás|Right main landing gear collapsed during thunderstorm|9|1
1997|Vietnam Airlines 815 Tupolev Tu-134B-3, Cambodia|A mistake by the crew, says the report|26|1
1998|Air France 422 (727), Bogotá|A mistake by the crew after takeoff; crashed into terrain|18|0
1998|American Airlines N845AA (727), Chicago-O'Hare|Crashed short of runway|23|2
1998|Ariana Afghan Airlines (727), Sharki Baratayi mountain|Poor weather while descending toward Kabul|20|2
1998|Beechcraft Baron (757 wake), Port Columbus International|Wake turbulence from a Boeing 757|8|2
1998|Cebu Pacific 387 (DC-9), Misamis Oriental, Philippines|A mistake by the crew on non-regular stopover to Tacloban|26|2
1998|China Airlines 676 (A300), Taipei, Taiwan|Stalled during attempted go-around|19|1
1998|China Eastern Airlines 586 (MD-11), Shanghai Hongqiao|Nose gear failure|22|1
1998|Continental Airlines 475 (737), Guadalajara|Wind shear encountered while landing|8|0
1998|Indian Airlines 503 Dornier 228, Kochi, India|Mechanical failure; stalled and crashed|19|2
1998|LAM Mozambique Airlines ZS-SPF (747)|Engine failure after takeoff; debris caused right-wing fire|12|2
1998|Propair 420 Metroliner, Montréal-Mirabel|Overheated dragged tyres caused landing-gear fire|12|0
1998|Sabena OO-SCW (A340), Brussels Airport|Fatigue crack caused right main landing gear to collapse on landing|14|1
1998|Selva Taxi Aéreo PT-LGN, Manacapuru River, Manaus|No. 2 engine oil pressure failure; overweight; one engine insufficient|6|1
1998|Swissair 111|Fire above the ceiling|12|Smoke means the nearest runway, at once
1998|United Airlines 863 (747), near San Bruno Mountain, San Francisco|Right-wing engine failure forced shutdown|15|2
1999|Air Algérie 7T-VEH (727), Constantine-Ain el Bey|Ran off runway, struck snow mound on landing|1|0
1999|Air France 550 (A320), France|Mid-air collision with a glider; both aircraft landed safely|0|2
1999|Britannia Airways 226A (757), Girona–Costa Brava|Destabilized approach during a thunderstorm|9|0
1999|Channel Express G-CHNL (F27, cargo), Guernsey|Incorrect loading shifted centre of gravity; stall on approach|6|1
1999|China Airlines 642 (MD-11), Hong Kong International|Crashed while landing in typhoon; flipped and caught fire|9|1
1999|China Southwest Airlines 4509 Tupolev Tu-154M, China|Poor maintenance caused loss of pitch control|11|2
1999|EgyptAir 990 (767), off Nantucket, Massachusetts|Relief first officer's flight control inputs|26|0
1999|FedEx Express 087 (MD-11), Subic Bay|Crew failed to respond to erroneous airspeed indication|16|0
1999|Korean Air Cargo 6316 (MD-11), Shanghai Hongqiao|Crew wrongly believed too high; rapid descent initiated|18|0
1999|Korean Air Cargo 8509 (747), London Stansted|Captain mishandled jet after faulty attitude indicator readings|16|0
1999|LAPA 3142 (737), Buenos Aires|Takeoff attempted with incorrect flap configuration|7|0
1999|Lufthansa Cargo 8533 (VT-LCI) (727), Kathmandu|Pilot error combined with ATC error|26|1
1999|Mexican Air Force 737, Loma Bonita Air Base|Nose gear collapsed during emergency landing|22|0
1999|Necon Air 128 (HS 748), approach to Kathmandu, Nepal|Struck a telecommunications tower while approaching the airport|23|2
1999|Qantas 1 (747), Don Mueang, Bangkok|Pilot error and hydroplaning caused runway overrun|21|0
2000|ASA Pesada Antonov An-24, Luanda, Angola|Engine failure shortly after takeoff; loss of control|15|1
2000|Aeroflot Tu-154M transfer flight, Tolmachevo, Novosibirsk|Defective fuel; all three engines failed during descent|5|2
2000|Aeroméxico 250 (DC-9), Reynosa|Late, fast touchdown on waterlogged runway after heavy rain|20|2
2000|Alaska 261|A dry screw in the tail|14|Do not fly on with a jammed trim; do not try it again and again
2000|Alliance Air 7412, Patna|Slow and high on the approach, then a stall near the runway|19|A bad approach is flown again
2000|American Airlines 1291|Cabin outflow valve malfunction|27|0
2000|Aviandina OB-1731 (727), Tacna|In-flight landing gear failure; right main gear retracted|22|0
2000|Avisto Short 360 HB-AAM, Mediterranean off Marsa Brega|Ice in both engines melted, causing dual engine failure|2|2
2000|Concorde, Paris|A strip of metal on the runway cut a tyre, and the tank|22|Runways are swept and looked at
2000|Dirgantara Air Service 3130 Britten-Norman Islander, Indonesia|Overloading|6|1
2000|Emery Worldwide 17, Sacramento Mather Airport|Incorrect maintenance let an elevator control tab detach during takeoff|11|2
2000|Gulf Air 072 Airbus A320, Persian Gulf, Bahrain|Pilot error and spatial disorientation on approach|17|0
2000|Hapag-Lloyd 3378 (A310), near Vienna|Landing gear failed to retract; fuel exhaustion; crash-landed|5|2
2000|Iran Air EP-IBR (A300), Tehran-Mehrabad|Struck by an Air Force C-130 that lost directional control on takeoff|26|0
2000|Singapore Airlines 006 (747), Taipei|Took off from closed runway into construction equipment|1|0
2000|Togo government 707, Hamani Diori Airport, Niamey|Cockpit fire|12|2
2000|Wuhan Airlines 343 Xian Y-7, China|Struck by lightning|9|1
2001|Air Transat 236 Airbus A330, Azores|Fuel leak caused fuel exhaustion; engines-out glide landing|5|0
2001|American 587, New York|Hard rudder kicks left and right|11|Rudder is for landing and lost engines, never for bumps
2001|Emery Worldwide, Nashville|Improper left main landing gear maintenance; aircraft landed gear-up|14|2
2001|Iberia 1456 (A320), Bilbao|Severe low-level turbulence and gusts on landing|8|0
2001|Japan Airlines 907 (747)|Air traffic control error led to near collision|0|0
2001|Loganair 670A Shorts 360, Firth of Forth|Snow or slush in both engines; ditched|2|2
2001|Northwest Airlines 985 (A320), Detroit|Stabilizer trim improperly set; premature rotation during takeoff|7|1
2001|Pakistan International Airlines PK231 (A300), Dubai|Right main landing gear collapsed on touchdown; aircraft veered off runway|21|0
2001|SAS 686 (MD-80), Milan Linate|ATC and Cessna misunderstanding; ground radar inoperative|26|2
2001|Saudia 3830 (747), Kuala Lumpur International Airport|Auxiliary hydraulic pumps apparently off; brakes and steering failed|11|2
2001|TAM Airlines 9755|Uncontained engine failure|15|2
2001|Thai Airways 114 (737), Bangkok|Fuel tank explosion, likely pump running with metal shavings|12|0
2002|Aero JBR (X-JBR), Lake Casa Blanca|Both engines lost power after repeated touch-and-go landings|15|0
2002|Air China 129 (767), Gimhae International, Busan|A mistake by the crew, says the report|26|2
2002|America West 794 (A320), Phoenix|Thrust asymmetry on landing; aircraft veered off runway|21|1
2002|China Airlines 611 (747), Taiwan Strait|Metal fatigue from improper repair after earlier tail strike|14|1
2002|Cronje cargo flight ZS-OJU (HS 748, near George, South Africa|Lost visibility in cloud; navigation equipment partly unserviceable|16|0
2002|Garuda Indonesia 421 Boeing 737-3Q8, Bengawan Solo River, Indonesia|Hail and water ingestion; both engines flamed out|9|0
2002|Gomair 707-123B, Bangui|Technical problems, then descended too quickly on approach|18|2
2002|Laoag International Airlines 585, Manila Bay|Left engine trouble after takeoff; ditched|15|0
2002|Lion Air 386 Boeing 737-200, Indonesia|Inappropriate flap setting on takeoff|7|2
2002|Northwest Airlines 85 (747), Anchorage|Rudder hardover from metal fatigue; landed Anchorage|11|2
2002|Siberia Airlines 852 Tu-204, Omsk|Fuel exhaustion after destination closed and headwinds|5|2
2002|TAME 120 (727), Cumbal Volcano|Stalled and crashed into volcano side|18|1
2002|TransAsia 791 (ATR 72), near Makung City, Taiwan|Icing combined with incorrect crew procedures|2|1
2002|Varig 9051 (727), Belo Horizonte|Ran off side of runway while landing|21|0
2002|Überlingen mid-air|The controller said down, the box said up|26|The box wins
2003|Aero Continente 341 (737), Lima|Crew forgot landing gear while handling flap problem|7|0
2003|Air Algerie 6289 Boeing 737-200, Algeria|Left engine failure five seconds after takeoff; loss of control|15|0
2003|Air Midwest 5481 Beechcraft 1900D, Charlotte, North Carolina|Elevator turnbuckles misset by mechanic; stall on takeoff|11|1
2003|FedEx Express 647, Memphis|Hard landing collapsed right main landing gear|22|2
2003|Hydro Air Cargo 501 (747)|Landed on a runway closed for maintenance|1|1
2003|Singapore Airlines 286 (747), Auckland|Pilots miscalculated takeoff weight and speeds, rotating too early|6|1
2003|Sudan Airways 139 (737), Port Sudan|Crew could not see runway in low visibility during missed approach|20|1
2003|Trans Intair 9Q-CGL (Viscount), gravel strip, Congo|Second engine failed after takeoff attempt with damaged engines|15|1
2003|TransAsia 543 (A321), Tainan|Collided with a truck on the runway while landing|1|2
2003|UTA 141 (727), Cotonou|Overran runway into sea; overloading caused out-of-limits center of gravity|6|1
2003|UTA 141 Boeing 727-200, Cotonou, Benin|Overloaded; failed to climb on takeoff and struck airport structure|6|0
2003|Ukrainian Cargo Airways Ilyushin Il-76MD, Mbuji-Mayi, DR Congo|Cargo door opened in flight causing explosive decompression|13|0
2004|Air Atlanta Icelandic TF-ARR (747), Sharjah Airport|Engine smoke warning; late aborted takeoff overran runway|12|1
2004|Air Tahoma 185 Convair 580, Florence, Kentucky|Cross-feed valve opened improperly; fuel starvation on approach|5|1
2004|BETA Cargo PP-BSE, Manaus|Loud noise during aborted takeoff; gear ruptured right wing|22|2
2004|Biman Bangladesh Airlines 601, Sylhet|Heavy rain; long landing overshot runway|20|2
2004|China Eastern Airlines 5210 CRJ200, Shanghai, China|Ice accumulation on wings|2|1
2004|Gabon Express 221 (HS 748)|Engine failure|15|0
2004|Lion Air 583 MD-82, Indonesia|Pilot error; overran runway on landing|21|0
2004|MK Airlines 1602 (747), Halifax Stanfield International Airport|Incorrect takeoff weight calculation caused stall at runway end|6|2
2004|Pakistan International Airlines 2002 (A300), Jeddah|Tyre burst on takeoff; debris damaged engines and caused fire|12|1
2004|Pinnacle Airlines 3701 CRJ-200, Jefferson City, Missouri|Both engines failed after pilots flew outside envelope|15|2
2004|TransAsia 536 (A320), Taipei Songshan|Crew mismanaged thrust asymmetry on landing; came to rest in a ditch|23|1
2005|Air France 358 (A340), Toronto Pearson|Landed in thunderstorm and overran runway into a creek|9|1
2005|Air India 127, Mumbai|Hydroplaning on wet runway during landing|21|2
2005|Air Transat 961 (A310), Varadero to Quebec City|Rudder detached in flight due to inadequate composite rudder inspection procedure|11|0
2005|Alaska Airlines 536|Operator failed to report baggage cart collision at gate|1|1
2005|Azerbaijan Airlines 217 Antonov An-140, Baku, Azerbaijan|Instrument failure; crashed into beach on return|16|1
2005|Bellview Airlines 210 (737), Lagos|Stalled shortly after takeoff|19|2
2005|Biman Bangladesh Airlines 048, Chittagong|Pilot incompetence, in bad weather|20|0
2005|British Airways 268 (747), Manchester Airport|No. 2 engine failure after takeoff caused compressor stall|15|0
2005|Cargo Plus Aviation 707-300 (Ethiopian wet-lease), Entebbe|Right wing clipped outcrop on approach in heavy rain|20|2
2005|Helios 522|The pressure switch was on manual|27|Horn at 10,000 feet? Masks first
2005|JetBlue 292 (A320), Los Angeles|Nose wheels jammed in abnormal position; emergency landing|11|1
2005|MIBA Aviation 9Q-CPJ (727), Kindu Airport|Skidded off wet runway on landing|21|2
2005|Mandala Airlines 091 (737), Medan|Takeoff begun with flaps in incorrect position|7|1
2005|Northwest Airlines 1495 (DC-9) collided with A319 N368NB, Minneapolis|DC-9 hydraulic malfunction; pilot shut an engine, disabling taxi brakes|11|1
2005|Northwest Airlines 74 (747)|Crew wrongly believed nose gear was down, landed retracted|22|2
2005|Saha Airlines 171, Mehrabad Airport, Tehran|Unstabilized high-speed approach; gear or tyre failure|22|0
2005|Spirit Airlines 171 (A321), Fort Lauderdale|Bounced on landing, causing a tailstrike|23|1
2005|Tuninter 1153 (ATR 72), near Palermo, Italy|Fuel exhaustion after maintenance installed wrong indicators; ditched|5|0
2006|Aerosucre HK-3667X (727), Leticia|Entered fog bank on final approach; hit antenna|20|0
2006|Armavia 967 (A320), Black Sea near Sochi|Controlled flight into terrain caused by pilot error on go-around|18|0
2006|Continental Airlines 1883 (757), Newark Liberty|Landed on a taxiway by mistake|1|0
2006|EasyJet 6074 (A319), near Nantes, France|Electrical failure disabled radios, autopilot, TCAS and captain's flight display|16|0
2006|FedEx Express 630, Memphis|Improper landing gear maintenance led to left main gear collapse|14|0
2006|Mahan Air (A310), Tehran to Birmingham|Wrong DME used for approach; poor crew resource management|18|2
2006|Pakistan International Airlines 688 Fokker F27, near Multan, Pakistan|Engine failure in flight; pilots lost spatial awareness|15|0
2006|TNT Airways 352 (737), East Midlands|Pilot misread ATC message and descended too quickly|18|0
2006|Yeti Airlines Twin Otter, Jumla, Nepal|Stalled and crashed on go-around|19|2
2007|Adam Air 172 (737), Juanda|Structural failure on landing|14|2
2007|Adam Air 574|Spatial disorientation; steep dive and mid-air breakup|0|0
2007|Air Canada 759 (A320), San Francisco|Lined up with parallel taxiway holding four aircraft; go-around followed|1|2
2007|Air Moorea 1121 DHC-6, Moorea-Temae Airport|Elevator cable deteriorated; snapped after takeoff|11|1
2007|Atlasjet 4203 (MD-80), Isparta, Turkey|Pilot spatial disorientation|17|0
2007|China Airlines 120 (737), Naha|Fire after landing|12|0
2007|Kenya Airways 507 Boeing 737-800, Douala, Cameroon|Pilot error; crew coordination, spatial disorientation, autopilot confusion|17|1
2007|Nationwide Airlines 723 (737), Cape Town|Right engine detached during takeoff|15|2
2007|PMTair 241 Antonov An-24B, Cambodia|A mistake by the crew, says the report|26|1
2007|TAM Airlines 3054 (A320), São Paulo Congonhas|Pilot error: one throttle in reverse, other in climb; inoperative reverser; wet runway|11|1
2007|Tigerair Mandala 260 (737), East Java|Unstabilised approach with excessive descent rate; heavy landing|18|1
2008|Atlas Air N527MC (747)|Cargo broke loose and damaged aft bulkhead|6|0
2008|British Airways 38 (777), London Heathrow|Ice crystals in fuel clogged fuel-oil heat exchanger; dual engine failure|2|1
2008|Canadian Airways Congo 9L-LEF (727), Pointe-Noire|An-12 brakes failed while taxiing; struck parked aircraft|1|2
2008|Centurion Air Cargo 164 (747), Madrid, Colombia|Engine fire shortly after takeoff from Bogota|12|2
2008|Conviasa Boeing 737-200 Advanced, Illiniza Volcano|Stalled and crashed into volcano|18|1
2008|Iran Aseman 6895 (Itek Air) Boeing 737-200, Dushanbe (listed under Kyrgyzstan)|Pilots kept altitude below glideslope on final approach|18|2
2008|Kalitta Air 207 (747), Brussels Airport|Bird strike during takeoff; aborted takeoff overran runway|4|0
2008|Lloyd Aéreo Boliviano 301 (727), Trinidad|Weather deviation; ran out of fuel, landed short|5|0
2008|Qantas 30 (747), landed at Manila|Oxygen tank ruptured in flight, causing decompression|13|1
2008|Ryanair 4102 (737), Rome Ciampino|Birdstrikes on both engines; undercarriage collapsed|4|0
2008|Saudi Arabian Airlines 810 (747)|Faulty maintenance caused right-wing fire after landing|12|0
2008|Spanair 5022 (MD-80), Madrid|Takeoff attempted with flaps and slats retracted|7|1
2008|Sudan Airways 109 (A310), Khartoum|Dispatched with port thrust reverser deactivated; veered on landing|11|0
2008|TACA 390 (A320), Tegucigalpa, Honduras|Overran runway after landing in bad weather|20|0
2008|XL Airways Germany 888T (A320), off southern France|Stall during low-speed test; control could not be regained|19|0
2008|Yeti Airlines 103 DHC-6 Twin Otter, Nepal|Controlled flight into terrain in bad weather|18|0
2009|Air France 447|Ice in the speed tubes, and the stick held back|2|Nose down in a stall, always
2009|Aria Air 1525, Mashhad, Iran|Excessive landing speed; overran runway into perimeter wall|21|2
2009|Avient Aviation 324 MD-11F, China|Improper flap and slat setting on takeoff|7|0
2009|Divi Divi Air 014, off Bonaire|Starboard engine failure|15|2
2009|FedEx Express 80 (MD-11), Narita|Strong winds|27|0
2009|Indonesian Air Force F27, Bandung|Reportedly heavy rain; crashed into hangar on landing|20|1
2009|Pel-Air VH-NGA air ambulance, Norfolk Island|Could not land in poor weather; insufficient fuel to divert|5|0
2009|SA Airlink 8911 BAe Jetstream 41, South Africa|Engine failure; crash-landed on a sports field|15|1
2009|Saha Airlines 124, Ahwaz Airport|Uncontained engine failure|15|0
2009|Southwest Airlines 2294 (737), Charleston|Metal fatigue opened fuselage hole|13|0
2009|Turkish Airlines 1951 (737), Amsterdam Schiphol|Possibly faulty left radar altimeter reduced thrust|16|1
2009|US Airways 1549 (A320), Hudson River|Bird strike with Canada geese disabled both engines|4|1
2009|Yemenia 626 Airbus A310, Moroni, Comoros|Stalled on approach; crew did not recover the aircraft|19|0
2010|Aero Caribbean 883 (ATR 72), near Guasimal, Cuba|Icing combined with poor crew decisions|2|2
2010|Agni Air 101 Dornier 228, Nepal|Attitude indicator gave wrong information after generator failure; pilots disoriented|16|0
2010|Air India Express 812, Mangalore|Landed long on a hill-top runway after a high approach|18|If the wheels are not down in the first third, go round
2010|Air Tanzania 100 (737), Mwanza|Nose gear collapsed after runway departure on landing|22|1
2010|Airblue 202 (A321), Margalla Hills, Islamabad|Non-standard self-created approach below minimum altitude; 21 warnings ignored|18|0
2010|Cathay Pacific 780 Airbus A330-342, emergency landing Hong Kong|Fuel contamination at Surabaya damaged engines; dual engine faults|5|0
2010|Ethiopian Airlines 409 Boeing 737-800, Beirut, Lebanon|Stalled and entered spiral dive after takeoff|19|2
2010|Henan Airlines 8387 Embraer E-190, Lindu, China|Crew ignored safety rules while landing in fog|20|1
2010|Kam Air, Manston|Excess fuel and underestimated cargo mass made aircraft overweight, causing tailstrike|6|0
2010|Pegasus Airlines 361 (A319, IZair ferry), Frankfurt|Nose gear malfunction blew both front tyres|22|0
2010|Polish Air Force Tu-154, Smolensk North|Pilot error and/or weather in heavy fog|20|0
2010|Russian-registered Tu-154|Engine stall after crew deactivated a fuel transfer pump|5|1
2010|Saudi Arabian Airlines 9302 (747)|Uncontained engine failure during takeoff|15|0
2010|Sun Way 4412 Ilyushin Il-76, Karachi, Pakistan|Uncontrolled engine failure during takeoff|15|2
2010|Tarco Air Antonov An-24, Zalingei, Sudan|A mistake by the crew on landing|23|1
2010|UPS Airlines 6 (747), near Dubai International Airport|Lithium-ion batteries in cargo hold caught fire|12|2
2010|UTair Boeing 737-500, Vnukovo|Nosewheel collapsed after runway departure on landing|22|0
2010|United Airlines 634 (A319), Newark|Right main landing gear problem; emergency landing with that gear retracted|22|1
2011|Airlines PNG 1600 DHC-8-103, near Madang|Beta (ground braking) prop mode selected in flight; engines failed|11|2
2011|Angara Airlines 9007, Ob River, Russia|In-flight engine fire; ditched|12|0
2011|Gulf Air 270 (A320), Cochin|Pilot error; skidded off runway in heavy rain and strong winds|20|0
2011|Hewa Bora Airways 952 (727), Bangoka Airport|Crashed attempting landing in bad weather|20|1
2011|Iran Air 742 (727), Mehrabad|Nose gear failed to extend; landed with gear retracted|22|0
2011|Kyrgyzstan Air Company 3 Tupolev Tu-134, Osh, Kyrgyzstan|Flipped over after hard landing|23|2
2011|LOT Polish Airlines 16 (767), Warsaw Chopin|Backup system inoperative; circuit breaker accidentally deactivated|27|0
2011|Moremi Air Cessna 208, Xakanaka, Botswana|Engine failure on takeoff|15|1
2011|Omega Aerial Refueling Services 70, Point Mugu|Number-two engine separated from wing during takeoff|15|0
2011|Southwest Airlines 812 (737), Phoenix to Sacramento|Metal fatigue caused six-foot upper fuselage tear|13|1
2011|United Airlines 497 (A320), New Orleans|Erroneous smoke report led to emergency landing; veered off runway|12|0
2012|Agni Air Dornier 228 (flight CHT), Nepal|Crashed into rocky terrain after failed go-around|18|1
2012|Air Bagan 11 Fokker 100, Myanmar|Pilots mistook a road for the runway|26|2
2012|Air Contractors for EAT Leipzig QY6321 (A300), Bratislava|Nose wheel collapsed during landing rollout|22|2
2012|Allied Air 111 (727), Accra|Overshot runway landing in heavy thunderstorm|9|1
2012|Bhoja Air 213 Boeing 737-200, Pakistan|Microbursts; pilots failed to respond appropriately to second one|8|0
2012|Corendon Airlines 773 (737), Antalya|Cockpit fire during pushback|12|0
2012|Dana Air 0992 (MD-80), Lagos|Improperly maintained fuel lines caused dual engine failure|15|0
2012|Sita Air 601 Dornier 228, Nepal|Mid-air engine failure|0|1
2012|Syrian Air 501 (A320)|Mid-air collision with a military helicopter|0|2
2012|UTair 120 (ATR 72), Tyumen Airport, Russia|Incorrect deicing procedures; crashed soon after takeoff|2|0
2013|Associated Aviation 361 Embraer EMB 120, Lagos, Nigeria|Engine failure on takeoff and pilot error|15|2
2013|British Airways 34 (747), O. R. Tambo International Airport|Taxiing on wrong taxiway; wing struck building|1|1
2013|British Airways 762 (A319), London Heathrow|Fan cowl doors left unlatched after maintenance; ruptured fuel pipe caused engine fire|12|1
2013|Cebu Pacific 971 (A320), Francisco Bangoy International Airport|Pilot over-corrected alignment and mistook edge lights for centre lights|26|2
2013|Lao Airlines 301 (ATR 72), near Pakse Airport, Laos|Incorrect procedures on approach; crashed into the Mekong|23|0
2013|Makani Kai Air N687MA, Kalaupapa, Hawaii|Engine failure shortly after takeoff; ditched|15|1
2013|National Airlines 102 (747), Bagram Airfield|Cargo rope snapped; shifted cargo caused loss of control|6|2
2013|Southwest Airlines 345 (737), LaGuardia|Pilot error; nose gear touched down first and collapsed|22|1
2014|Indonesia AirAsia 8501 (A320), Java Sea|Rudder limiter faults, crew actions and thunderstorm led to stall; protections disabled|9|0
2014|Lufthansa 1829 (A321), Bilbao to Munich|Two jammed angle-of-attack sensors triggered protective pitch-down in climb|11|1
2014|Nepal Airlines 183 DHC-6, Dikhara, Nepal|Controlled flight into terrain|18|0
2014|TransAsia 222 (ATR 72), near Magong Airport, Taiwan|Incorrect procedures during landing|23|2
2014|US Airways 1702 (A320), Philadelphia|Pilot confused by warnings from wrong cockpit data entered while taxiing; rejected takeoff|26|2
2015|Allied Services Antonov An-12, near Juba, South Sudan|Possibly overloaded|6|0
2015|American Airlines 1851 (A321), Charlotte|Microburst on approach; windshear precautions not applied during go-around|8|0
2015|Avia Traffic Company 768 (737), Osh|Touched down too hard; overran runway and slid|21|2
2015|CEIBA Intercontinental 071 Boeing 737-800, Senegal|Winglet struck air ambulance, causing decompression; mid-air collision|0|0
2015|Delta Air Lines 159 (747), en route Detroit to Incheon|Hailstorm damage and severe turbulence en route|8|1
2015|TransAsia 235 (ATR 72), Keelung River near Taipei|Engine failure after takeoff; crew shut down working engine by mistake|15|1
2016|Aerosucre 157 (727), Puerto Carreño|Overweight and wrong takeoff configuration; overran and crashed|6|2
2016|American Airlines 383 (767), Chicago O'Hare|Uncontained failure of right CF6-80C2 engine|15|0
2016|Batik Air 7703 (737), Jakarta|Left wingtip struck TransNusa ATR 42 during takeoff roll|27|0
2016|Cargo flight PR-STN (A300), São Paulo to Recife, Brazil|Aft gear collapsed on touchdown; runway excursion|21|0
2016|EgyptAir 804 (A320), Mediterranean Sea|Cockpit fire before crash into sea on approach to Cairo|12|2
2016|FedEx Express 910, Fort Lauderdale|Improper landing gear maintenance led to left main gear collapse|14|1
2016|LaMia 2933 Avro RJ85, near Medellín|Insufficient fuel reserves; fuel exhaustion|5|2
2016|Silk Way Airlines Antonov An-12, Dwyer Airport, Afghanistan|Engine failure; overran runway|15|1
2016|Southwest Airlines 3472 (737), New Orleans to Orlando|Uncontained engine failure; debris holed fuselage|15|1
2016|True Aviation 21 Antonov An-26, Bay of Bengal, Bangladesh|Engine failure on takeoff from Cox's Bazar|15|0
2017|Ameristar Charters 9363 (MD-80), Ypsilanti, Michigan|Elevator jammed and undetected before takeoff attempt|11|0
2017|Peruvian Airlines 112 (737), Jauja|Undercarriage failure caused forced landing and fire|12|2
2017|Turkish Airlines 6491 (ACT Airlines) (747), Manas International Airport|Landing attempt in thick fog; crashed into residential area|20|0
2018|Air Astana 1388 Embraer ERJ-190, Beja, Portugal|Incorrectly installed aileron cable|11|2
2018|Bravo Airways 4406 (MD-80), Kyiv|Unstable approach|23|2
2018|Cebu Pacific 849 (A320), Zamboanga|Nose gear failed; aircraft stuck on runway|22|1
2018|Cubana de Aviación 972 (737), Havana|Weight and balance calculation errors affected liftoff stability|6|1
2018|Iran Aseman Airlines 3704 (ATR 72), near Yasuj Airport|Incorrect procedures; crashed into Mount Dena|27|0
2018|Lufthansa D-AIFA (A340), Frankfurt Airport|Tow truck caught fire while towing aircraft to gate|12|2
2018|Sichuan Airlines 8633 Airbus A319, Xiaojin County, China|Windshield panel blew out, causing explosive decompression|13|0
2018|Southwest Airlines 1380 (737), Philadelphia|Engine debris cracked window; explosive decompression|13|2
2018|United Airlines 1175 (777), Pacific Ocean, Honolulu|Fan blade separation caused uncontained engine failure|15|2
2018|VietJet Air 356 (A321neo), Buon Ma Thuot Airport|Hard landing; both nose gear wheels lost|22|1
2019|Atlantic Air Cargo N437GB, near Nassau, Bahamas|Left engine power loss|15|1
2019|Atlas Air 3591 (767), Trinity Bay near Houston|Pilot error and spatial disorientation|17|0
2019|Bek Air 2100 Fokker 100, Almaty, Kazakhstan|Ice buildup on wings reduced lift on takeoff|2|0
2019|Biman Bangladesh Airlines 060, Yangon|Heavy rain and strong crosswinds on landing|20|1
2019|Miami Air International 293, St. Johns River, Jacksonville|Hydroplaned on landing; runway excursion into water|21|0
2019|North Star Air C-FKGL, Eabamet Lake, Ontario|Pilot moved fuel condition levers while retracting gear|22|1
2019|Saha Airlines 707 freighter EP-CPP, Karaj|Landed on short military runway in low visibility and overran|20|0
2019|SpiceJet 6237 (737), Mumbai|Nose gear collapsed during landing overrun|21|0
2019|Turkish Airlines 467 (737), Odesa|Nose gear collapsed in heavy crosswinds|21|0
2019|Ural Airlines 178 (A321), cornfield near Zhukovsky airport|Both engines ingested birds after takeoff; emergency landing|4|0
2020|Ethiopian Airlines Cargo 3739 (777F), Shanghai Pudong|Fire; media reports blame chlorine dioxide tablets|12|1
2020|Pakistan International Airlines 8303 Airbus A320, Karachi, Pakistan|Dual-engine failure on second approach after belly landing|15|0
2020|Titan Airways G-POWN (A321), Gatwick|Fuelling error put excess Kathon into fuel; both engines affected|15|2
2021|Longtail Aviation 5504 (747), diverted to Liege Airport|Engine failure shortly after departure|15|1
2021|N987AK (MD-87), Houston Executive Airport|Both elevators jammed in trailing-edge-down position|11|1
2021|South Sudan Supreme Airlines Let L-410, Uror County, South Sudan|Dual engine failure|15|2
2021|Transair 810 (737), Honolulu to Maui|Pilots shut down healthy engine, which overheated; ditched|12|0
2021|United Airlines 328 (777), Denver|Two fan blades separated, causing uncontained engine failure|15|0
2022|Aviastar-TU 6534 Tupolev Tu-204C, Hangzhou, China|Oxygen leak caused ground fire during pushback|12|2
2022|British Airways 820 (A320), Copenhagen Airport|Hydraulic fluid leaked onto overheating brakes, causing minor fire|11|0
2022|JetBlue 1748 (A320), Yampa Valley Airport|Tailstrike while pilots evasively manoeuvred to avoid runway incursion on takeoff|1|2
2022|LATAM Airlines Perú 2213 (A320neo), Lima|Crew rejected takeoff after fire truck crossed runway; collision followed|1|2
2022|LATAM Chile 1325 (A320), Asunción|Hailstorm destroyed radome, damaged windshield, knocked out both engines|9|1
2022|Malaysia Airlines 2664 (737), Kuala Lumpur|Pitot-static malfunction gave false speed readings|16|2
2022|Precision Air 494 (ATR 42), Lake Victoria near Bukoba, Tanzania|Bad weather while attempting to land; crashed into Lake Victoria|20|0
2022|SpiceJet 945 (737), Durgapur|Severe turbulence on approach|8|2
2022|Sun Country Airlines 110 (737), Las Vegas|Right main landing gear collapsed on landing|22|2
2023|Asiana Airlines 8124 (A321), Daegu|Passenger opened port-side emergency exit during approach; slide deployed|13|0
2023|Canadian Forces CC-150 Polaris (A310), Guam|Missing wheel chocks let parked jet roll; bias, fatigue, checklist design contributed|1|0
2023|Ural Airlines 1383 (A320), Kamenka, Novosibirsk region|Initial hydraulic-failure alarm; gear-down emergency landing in a field|11|0
2023|Yeti Airlines 691 (ATR 72), Pokhara, Nepal|Propellers mistakenly feathered on landing; aircraft banked sharply left|15|0
2024|Alaska Air Fuel Douglas C-54D, Tanana River, Alaska|Leaking fuel ignited after hot oil; improper maintenance|12|2
2024|Alaska Airlines 1282 (737), Portland|Door plug loss; four bolts reportedly missing|13|1
2024|KLM 1204 (737), Oslo to Amsterdam|Hydraulic failure shortly after takeoff|11|2
2024|Korean Air 189 (737), Incheon to Taichung|Pressurization-system fault|13|1
2024|Qantas 520 (737)|Uncontained engine failure during takeoff|15|0
2024|Ryanair FR-846 (737), Barcelona to Milan Bergamo|Tire failures from crew action errors; anti-skid inoperative|21|2
2024|Safe Air 5Y-IRE (727), Malakal Airport|Broke up on landing; collided with parked MD-82|1|1
2024|Singapore Airlines 321 (777), over Myanmar|Severe turbulence injured 104|8|2
2024|Southwest Airlines 746 (737), Phoenix to Oakland|Damaged power control unit caused Dutch roll|11|0
2024|Total Linhas Aéreas 5682 (737), São Paulo|In-flight fire; aircraft declared hull loss|12|2
2024|Voepass Linhas Aéreas 2283 (ATR 72), near Vinhedo, Brazil|Icing led to loss of control and crash|2|0
2025|American Airlines 1006 (737), Denver|Fire while taxiing after precautionary landing|12|0
2025|JetBlue 1230 (A320), diverted to Tampa|Possible solar-radiation data corruption caused brief flight control malfunction|26|1
2025|UPS Airlines 2976 (MD-11), Louisville|Left engine and pylon separated, fire|12|2
2026|Air India 2379, Phuket to New Delhi|Reportedly turbulence-related altitude loss in cruise|8|2
2026|Arik Air 740 (737)|Uncontained left-engine failure damaged wing leading edge|15|2
2026|Ryanair 1879 (737), Thessaloniki to Memmingen|Uncontained engine failure blew window out during climb|13|2
2026|Smart Air PK-SNS, off Nabire, Indonesia|Loss of engine power shortly after takeoff|15|1`.split('\n').map(t => t.split('|'));
