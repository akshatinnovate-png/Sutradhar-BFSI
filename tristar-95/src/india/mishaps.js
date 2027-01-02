// Everything that can go wrong on board, as a list. One line each:
// name | what the crew sees | gravity 1 to 3 | when | what it does | sound | what to do | only on
// when: g on the ground, r early in the take-off run, t at take-off speed, c just after lift-off, a in the air, h high up, p on the approach, * any time
// only on: j jets, p propellers, x with passengers, k freighter, e with a flight engineer, w wide-body
// {n} is the engine, {s} the side, {l} the wheel leg, {o} the place. trouble.js knows what each word does. Checklists are shortened for play; they are not for real aircraft.
const EF = 'fly,idle,cut,fire,b1,b2,mayday,divert,cabin,land', EX = 'fly,idle,cut,mayday,divert,cabin,land', RT = 'stop,tower,cabin,evac', PL = 'pan,divert,cabin,land';
export const ENGINE = `
Engine {n} fire|Fire bell. Fire warning on engine {n}.|3|a|fire:1 smokeE|bell|${EF}
Engine {n} fire, second bottle needed|Engine {n} is on fire and the first bottle may not be enough.|3|a|fire:2 smokeE|bell|${EF}
Engine {n} fire that will not go out|Engine {n} is burning. Get us on the ground.|3|a|fire:9 smokeE|bell|${EF},evac
Engine {n} fire on the take-off run|Fire bell on the runway. Engine {n}.|3|r|fire:1 smokeE|bell|stop,cut,fire,b1,b2,tower,cabin,evac
Engine {n} fire at take-off speed|Engine {n} on fire, too fast to stop. We go.|3|t|fire:1 smokeE|bell|up,fly,idle,cut,fire,b1,b2,mayday,divert,cabin,land
Engine {n} fire just after lift-off|Engine {n} fire. Climb straight ahead first.|3|c|fire:1 smokeE|bell|up,fly,idle,cut,fire,b1,b2,mayday,divert,cabin,land
Engine {n} fire on the approach|Fire on engine {n}. The runway is close, keep coming.|3|p|fire:1 smokeE|bell|fly,idle,cut,fire,b1,mayday,cabin,land,evac
Engine {n} fire while starting|Engine {n} is burning on the stand.|3|g|fire:1 smokeE|bell|cut,fire,b1,b2,tower,evac
Engine {n} tailpipe fire|Flames from the tailpipe of engine {n}. No fire bell.|2|g|flame top:.2|chime|cut,motor,tower
Engine {n} hot start|Engine {n} temperature is running away.|1|g|egt top:.1|chime|cut,wait,relight
Engine {n} hung start|Engine {n} lights, but will not speed up.|1|g|stick:.12|chime|cut,wait,relight
Engine {n} fails at take-off speed|Engine {n} failure! Go, we keep going.|3|t|dead|horn|up,fly,idle,cut,mayday,divert,cabin,land
Engine {n} fails early in the take-off run|Engine {n} failure! Stop, stop.|2|r|dead|horn|stop,cut,tower,cabin
Engine {n} fails in the climb-out|We have lost engine {n}. Nose down a little, keep the speed.|3|c|dead|horn|up,fly,idle,cut,mayday,divert,cabin,land
Engine {n} fails in the cruise|Engine {n} has run down.|2|h|dead relit|horn|fly,idle,cut,low2,relight,pan
Engine {n} fails on the approach|Engine {n} is gone. More power on the rest.|3|p|dead|horn|fly,idle,cut,mayday,cabin,land
Engine {n} flame-out in rain|Engine {n} drowned. Rain and hail.|2|a|dead relit rain|horn|fly,igni,relight,pan
Engine {n} flame-out in ice|Ice went through engine {n}.|2|a|dead relit ice:.3|horn|fly,deice,relight,pan
Engine {n} surges|Loud bangs from engine {n}.|2|a|surge:.7 flame egt|chime|fly,idle,wait,easyup
Engine {n} surges and will not recover|Engine {n} keeps banging, temperature is rising.|2|a|surge:1 flame egt|chime|fly,idle,cut,${PL}
Engine {n} surges at take-off power|Bangs and flames, engine {n}.|3|t|surge:1 flame egt|chime|up,fly,idle,wait,cut,${PL}
Engine {n} loses a fan blade|A bang, then heavy shaking. Engine {n}.|3|a|dead shake:.8 cd:.004|horn|${EX}|j
Engine {n} bursts|Engine {n} has burst!|3|a|dead frag shake:.5 smokeE|bell|${EF}|j
Engine {n} falls off|Engine {n} is gone from the wing.|3|c|gone cd:.008 leak:4 hydG roll:-.006|horn|up,fly,shutleak,mayday,divert,cabin,gravity,land,evac|j
Engine {n} oil leak|Oil quantity of engine {n} is dropping fast.|1|a|oil|chime|idle,cut,${PL}
Engine {n} low oil pressure|Low oil pressure, engine {n}.|2|a|oil|chime|idle,cut,${PL}
Engine {n} oil too hot|Oil temperature of engine {n} in the red.|1|a|oilhot top:.8|chime|idle,wait,easyup
Engine {n} oil filter blocked|Oil filter light, engine {n}. Metal in the oil.|1|a|oil|chime|idle,cut,pan
Engine {n} bearing breaks up|Grinding noise and vibration, engine {n}.|2|a|shake:.45 oil egt|chime|idle,cut,${PL}
Engine {n} high vibration|Vibration needle of engine {n} is off the scale.|1|a|shake:.35|chime|idle,wait,easyup
Engine {n} too hot|Exhaust temperature of engine {n} is over the limit.|1|a|egt top:.75|chime|idle,wait,easyup
Engine {n} turns too fast|Engine {n} overspeed.|2|a|stick:1.08 egt|horn|idle,cut,pan
Engine {n} stuck at high power|The throttle of engine {n} does nothing. It stays at high power.|2|a|stick:.92|chime|fly,cut,${PL}
Engine {n} stuck at idle|Engine {n} will not leave idle.|2|a|top:.03|chime|fly,idle,easyup,pan
Engine {n} loses power slowly|Engine {n} is giving less and less.|2|a|fade|chime|fly,igni,easyup,pan
Engine {n} throttle cable parts|The lever of engine {n} is loose in my hand.|2|a|stick:.55|chime|fly,note:Plan the landing with engine {n} at that power,cut,pan
Engine {n} fuel filter blocked|Fuel filter light, engine {n}. Dirt or ice.|1|a|top:.7|chime|heat,easyup
Engine {n} fuel pump fails|Fuel pressure of engine {n} low.|1|a|top:.8|chime|xfeed,easyup
Engine {n} starved of fuel|Engine {n} is running dry.|2|a|dead relit|horn|fly,xfeed,relight
Engine {n} fuel control fails|Fuel flow of engine {n} is jumping up and down.|2|a|surge:.5|chime|fly,idle,cut,pan
Engine {n} fuel leak at the pylon|White spray behind engine {n}.|3|a|leak:2.5 spray|chime|fly,idle,cut,shutleak,mayday,divert,land,evac
Engine {n} hot air leak|Bleed leak, engine {n}. The pylon is getting hot.|2|a|packoff smokeE|chime|bleed,idle,pan
Engine {n} start valve open|The start valve of engine {n} did not close.|1|a|egt|chime|bleed,note:Watch the temperature
Engine {n} generator lost|Generator {n} is off the line.|1|*|gen|chime|genr
Engine {n} generator drive too hot|Drive temperature high, generator {n}.|1|a|gen|chime|gend,note:Do not reconnect it in the air
Engine {n} bird strike|Birds! Engine {n} took some.|2|c|birds surge:.6 shake:.3|chime|up,fly,idle,wait,easyup,pan
Engine {n} swallows a flock|Vultures. Engine {n} is dying.|3|c|birds dead shake:.4|horn|up,${EX}
Engine {n} takes a kite on the approach|A bird went into engine {n}.|2|p|birds surge:.8|chime|fly,note:Keep coming. The runway is close,land
Engine {n} takes in runway stones|Something went through engine {n} on the ground.|1|r|surge:.4 shake:.2|chime|stop,tower
Engine {n} reverser opens in the air|Reverser of engine {n} unlocked. It is pulling us round.|3|a|rev:.8 shake:.5|horn|fly,idle,cut,mayday,divert,cabin,land|j
Engine {n} reverser light in the air|Reverser light, engine {n}. No pull so far.|1|a|norev|chime|idle,note:Leave engine {n} at idle for the rest of the flight|j
Engine {n} reverser will not open|No reverse on engine {n} at landing.|1|p|norev|none|note:Use the brakes and only the other reversers,land|j
Engine {n} reverser will not close|Reverser of engine {n} is stuck open after landing.|1|g|norev|chime|idle,tower|j
Engine {n} cowling comes loose|A cowling panel is flapping on engine {n}.|2|a|cd:.006 shake:.4|none|spd:220,pan,divert,land
Engine {n} cowling tears off|The cowling of engine {n} has gone. It hit the wing.|2|a|cd:.007 shake:.2 leak:.8|chime|spd:240,shutleak,${PL}
Engine {n} false fire warning|Fire bell for engine {n}, but all needles are normal.|2|a|falsefire|bell|fly,idle,look,note:False alarm. Watch it closely
Engine {n} fire loop broken|Fire loop fault, engine {n}. We would not be warned.|1|*|loop|chime|look,note:Look at engine {n} from the cabin every few minutes
Engine {n} ice on the intake|Ice on the intake of engine {n}. Power is dropping.|1|a|ice:.2 top:.75|chime|deice,easyup
Engine {n} shut down by mistake|Wrong lever. Engine {n} has been switched off.|2|a|cutoff relit|horn|fly,relight
Engine {n} volcanic ash|Sparks round engine {n}. A smell of sulphur.|2|h|ash surge:.6|chime|idle,turn,wait,easyup,pan|j
Propeller {n} will not feather|Propeller {n} is windmilling flat. Heavy drag.|3|a|dead propdrag:9000|horn|fly,idle,cut,feather,${PL}|p
Propeller {n} overspeed|Propeller {n} is running away.|3|a|stick:1.05 propdrag:4000|horn|fly,idle,spd:150,cut,feather,${PL}|p
Propeller {n} loses de-icing|No heat on propeller {n}. Ice hits the hull.|1|a|ice:.2 shake:.3|chime|deice,low2|p
Propeller {n} loses a blade tip|Propeller {n} is shaking the whole aircraft.|3|a|shake:1 dead|horn|fly,cut,feather,mayday,divert,cabin,land|p
Propeller {n} gearbox oil low|Gearbox oil pressure low, engine {n}.|2|a|oil|chime|idle,cut,feather,pan,divert,land|p
Propeller {n} brake drags|The propeller brake of engine {n} is on.|1|g|top:.3|chime|cut,wait,relight|p
Torque of engine {n} jumps|Torque needle of engine {n} is swinging.|1|a|surge:.3|chime|idle,wait,easyup|p
Engine {n} negative torque|Engine {n} is being driven by its propeller.|2|a|dead propdrag:3000|horn|fly,cut,feather,pan,divert,land|p
`;
export const SIDE = `
Tyre bursts on the {s} main gear|A bang below us. {S} main tyre.|2|t|tyre|none|up,note:Leave the gear down for some minutes to cool,gdown,pan,cabin,land
Tyre bursts early in the take-off run, {s} side|Tyre! We are pulling to the {s}.|2|r|tyre|none|stop,tower,cabin
Two tyres burst, {s} side|Two tyres have gone on the {s}.|2|p|tyre2|none|note:Touch down on the other side first. Brake gently,cabin,land
Rubber hits the {s} flap|Tyre pieces have hit the {s} flap.|2|t|tyre flapstick cd:.004|chime|up,fly,${PL}
{S} brake burns|The {s} brakes are on fire.|3|g|brakefire brk:.3|none|stop,tower,evac
{S} brakes too hot|Brake temperature high on the {s}.|1|c|brakehot|chime|gdown,wait,gup
{S} brake locks|The {s} brake is locked. We are pulling.|2|r|brklock|none|stop,tower
No brakes on the {s}|No pressure in the {s} brakes.|2|p|brk:0|chime|note:Keep straight with rudder and nose wheel,rev,land
{S} main gear will not come down|{S} main leg shows red.|3|p|leg|horn|ga,recycle,gravity,mayday,cabin,burn,brace,land,evac
{S} main gear stuck half way|{S} main leg is neither up nor down.|2|p|leghalf|horn|ga,recycle,gravity,land
{S} main gear not locked|No green light for the {s} main leg.|2|p|unlocked|chime|look,gravity,cabin,land
{S} gear door hangs open|The {s} gear door is still open. It shakes.|1|c|cd:.005 shake:.3|chime|spd:220,recycle
{S} gear door tears off|The {s} gear door has gone.|2|c|cd:.003 shake:.2 hydG|chime|spd:240,pan,gravity,land
{S} gear leg cracked|A crack was seen in the {s} leg at take-off. It may fold.|3|a|weakleg|none|mayday,divert,cabin,burn,brace,soft,land,evac
{S} aileron jams|The wheel is stuck to the {s}.|3|a|jA:.12|none|fly,split,mayday,divert,land
{S} aileron flutters|The {s} aileron is buzzing.|2|a|shake:.6 kA:.6|none|spd:220,${PL}
{S} aileron lost|Part of the {s} aileron has broken away.|3|a|kA:.45 roll:.008|none|fly,spd:220,mayday,divert,land
{S} aileron runs away|The trim is rolling us to the {s}.|2|a|roll:.012|none|fly,trimoff,pan
{S} flap stuck, the other moves|Flaps are uneven. We roll to the {s}.|3|p|flapstick roll:.018|chime|fly,note:Do not move the flaps again,ga,longrw,land
{S} flap breaks away|A piece of the {s} flap has gone.|3|p|roll:.022 cd:.006 lift:.9|none|fly,ga,mayday,longrw,land
{S} flap track broken|The {s} flap hangs crooked.|2|p|roll:.010 shake:.3|chime|spd:150,note:Leave the flaps where they are,land
{S} slats stay in|No slats on the {s} side.|2|p|roll:.012 lift:.86|chime|fly,spdup,longrw,land|j
{S} slat tears off|The {s} slat has gone. We roll.|3|c|roll:.020 lift:.86 cd:.006|none|up,fly,spdup,mayday,divert,land|j
{S} spoiler stays up|A spoiler is stuck up on the {s}.|2|a|roll:.014 cd:.012|none|fly,hydcyc,pan,land|j
{S} spoiler floats|The {s} spoilers rise by themselves.|1|a|roll:.007 cd:.005|none|fly,hydcyc|j
{S} wing tip strikes the ground|We touched with the {s} wing tip.|2|t|roll:.006 cd:.003 leak:.4|none|up,fly,look,${PL}
{S} wing hit by a bird|A bird hit the leading edge on the {s}.|1|c|birds lift:.94 roll:.005|none|up,fly,look,pan
{S} wing dented by hail|Hail has beaten in the {s} wing.|2|a|hail lift:.88 cd:.008|none|turn,spdup,${PL}
{S} wing iced|Thick ice on the {s} wing only.|2|a|ice:.5 roll:.012|chime|deice,low2,spdup
{S} wing tank leaks|Fuel is running out of the {s} wing.|3|a|leak:3.5 spray roll:.004|chime|shutleak,look,mayday,divert,land,evac
{S} tank heavier|More fuel on the {s}. We lean that way.|1|a|roll:.008|chime|xfeed
{S} tank vent blocked|Fuel is not coming out of the {s} tank.|1|a|roll:.005|chime|xfeed,pan
{S} fuel cap missing|Fuel is being sucked out over the {s} wing.|2|c|leak:2 spray|none|look,shutleak,pan,divert,land
Lightning hits the {s} wing|A flash and a bang on the {s} wing tip.|1|a|bolt gyro|none|fly,stby,look
{S} windscreen cracks|My windscreen has cracked. The {s} one.|2|a|crack|none|spd:230,low2,wheat,pan
{S} windscreen shatters|The {s} windscreen is white, I cannot see.|3|a|crack2|horn|spd:200,masks,low,mayday,divert,land
{S} side window blows out|The {s} side window has gone.|3|h|crack2 press:9000|horn|masks,low,mayday,divert,cabin,land
{S} air pack too hot|The {s} air pack has tripped.|1|*|pack|chime|packr
{S} air pack smokes|Smoke from the {s} air pack.|2|a|pack smoke:.35|chime|masks,packoff,vent,pan
{S} hot air duct bursts|Hot air is leaking in the {s} wing root.|2|a|pack egt2|chime|bleed,pan,divert
{S} landing light fails|The {s} landing light is out.|1|p|lampL|none|note:Use the other light and the runway lights
{S} emergency exit unlocks|A light for the {s} emergency exit.|1|a|doorl|chime|belts,look
{S} escape slide opens in the cabin|A slide has blown up inside on the {s}.|2|g|slidein|none|stop,tower,cabin|x
{S} wing panel tears away|A panel left the {s} wing.|2|a|cd:.004 shake:.3 roll:.004|none|spd:240,look,pan
{S} wing root vibrates|Heavy buffet on the {s}.|2|a|shake:.6 cd:.004|none|spd:220,look,${PL}
{S} fuel pump fails|Boost pump on the {s} is out.|1|a|pumplow|chime|xfeed
{S} hydraulic pump fails|A pump on the {s} is out, pressure holds.|1|*|pumpH|chime|hydcyc
`;
export const LEG = `
{L} gear will not come down|The {l} leg shows red.|3|p|leg|horn|ga,recycle,gravity,mayday,cabin,burn,brace,land,evac
{L} gear comes down with the hand crank only|The {l} leg hangs, the lever does nothing.|2|p|leghalf|horn|ga,recycle,gravity,cabin,land
{L} gear light fails|No green for the {l} leg. It may be the bulb.|1|p|unlocked|chime|look,note:The leg is down. It was the bulb
{L} gear will not come up|The {l} leg stays out.|1|c|cd:.006|chime|spd:220,recycle,pan
{L} gear collapses on landing|The {l} leg gives way when we touch.|3|p|weakleg|none|soft,land,evac
{L} gear shakes|The {l} wheels shimmy badly.|1|r|shake:.6|none|stop,tower
`;
/** fires and smoke, by the place they start in. @: x only with passengers, k only on the freighter */
export const PLACES = [['the front galley', 'front galley', 'x', 'oven'], ['the rear galley', 'rear galley', 'x', 'oven'], ['the front lavatory', 'front lavatory', 'x', 'bin'], ['the rear lavatory', 'rear lavatory', 'x', 'bin'], ['the forward hold', 'forward hold', '', 'hold'], ['the rear hold', 'rear hold', '', 'hold'], ['the electronics bay', 'electronics bay', '', 'wire'], ['the overhead panel', 'overhead panel', '', 'wire'], ['the first rows of the cabin', 'front cabin', 'x', 'bag'], ['the last rows of the cabin', 'rear cabin', 'x', 'bag'], ['an overhead bin', 'overhead bin', 'x', 'bag'], ['load two', 'load two', 'k', 'load'], ['load five', 'load five', 'k', 'load'], ['load seven', 'load seven', 'k', 'load'], ['the main deck', 'main deck', 'k', 'load'], ['the wheel well', 'wheel well', '', 'well'], ['the tail', 'tail', '', 'wire'], ['the air conditioning bay', 'air bay', '', 'air']];
export const PLACE = `
Fire in {o}|Fire in {o}. The crew is on it.|3|a|burn:1 smoke:.6|bell|masks,halon,vent,mayday,divert,cabin,land,evac
Smoke from {o}|Smoke is coming from {o}.|2|a|smoke:.4|chime|masks,halon,vent,pan,divert,land
Fire in {o} that comes back|It flares up again in {o}.|3|a|burn:2 smoke:.7|bell|masks,halon,halon2,vent,mayday,divert,cabin,land,evac
Burning smell from {o}|There is a burning smell from {o}.|1|a|smoke:.12|none|look,power,wait
False smoke warning, {o}|Smoke warning for {o}, but nobody sees any.|1|a|falsesmoke|bell|look,note:False alarm. The crew keeps checking
Fire in {o} on the ground|Fire in {o}, still on the ground.|3|g|burn:1 smoke:.6|bell|stop,tower,halon,evac
Short circuit in {o}|A flash and a crack in {o}.|1|a|smoke:.2 genx|chime|power,genr,vent
`;
export const PLAIN = `
# Engines and fuel
All engines stop|Every engine has run down. We are a glider.|3|a|deadall relit|horn|glide,mayday,igni,relightall,cabin,divert
All engines stop in volcanic ash|Ash. All engines are gone. Sparks on the windscreen.|3|h|deadall relit ash|horn|glide,turn,masks,mayday,relightall,divert,land|j
All engines stop, and stay stopped|Nothing will start. Find a field or a runway.|3|a|deadall|horn|glide,mayday,relightall,cabin,brace,land,evac
Fuel nearly gone|Fuel is almost finished. A gauge was wrong.|3|a|fuelto:.035|chime|mayday,divert,spd:210,cabin,land
Fuel gauges blank|All fuel gauges are blank.|1|a|gauge|chime|note:Work it out from time and fuel flow,power
Wrong fuel load|Litres were taken for kilos. We have half of what the paper says.|2|c|fuelto:.12|none|pan,divert,land
Water in the fuel|All engines are uneven. Water in the fuel.|2|c|surgeall:.4|chime|fly,igni,wait,easyup,pan,divert,land
Fuel too cold|Fuel temperature near freezing point.|1|h|cold|chime|low2,spdup
Fuel leak that cannot be found|We use twice as much as we should.|2|a|leak:2.2|none|look,shutleak,pan,divert,land
Fuel smell in the cabin|Kerosene smell in the cabin.|2|a|smoke:.1 leak:.4|none|smoking,vent,pan,divert,land|x
Cross-feed valve stuck|The cross-feed will not open.|1|a|pumplow|chime|power,note:Balance the fuel with the engines
Fuel dump valve stuck open|The dump valve does not close.|2|a|leak:6 spray|chime|shutleak,pan,divert,land|w
Too heavy to land|We must go back, and we are far too heavy.|2|c|heavy|none|pan,dump,cabin,soft,land|w
Fuel pumps lose power|All boost pumps have stopped.|2|a|topall:.75|chime|low2,power,pan
Throttles stuck together|All throttle levers are jammed.|3|a|stickall:.6|none|fly,mayday,divert,note:Shut the engines down over the runway,land
Automatic power runs away|The automatic throttle is pushing by itself.|1|a|atrun|none|atoff,spd:230
Power uneven at take-off|The engines are not spooling up together.|1|r|topx:.5|none|stop,wait,easyup
# Hydraulics
Main hydraulic system empty|Main system pressure is zero. No gear, no brakes from it.|2|a|hydG|chime|hydoff,pan,divert,gravity,land
Second hydraulic system empty|Second system is dry. The flaps are gone.|2|a|hydB|chime|hydoff,pan,longrw,aflap,land
Both hydraulic systems lost|Both systems are empty. Controls are very heavy.|3|a|hydG hydB slow:.35 ctl:.5|horn|fly,mayday,divert,gravity,aflap,cabin,brace,land,evac
All hydraulics lost, tail damaged|No hydraulics at all. Only the engines steer.|3|a|hydG hydB slow:.2 ctl:.22|horn|fly,mayday,divert,cabin,gravity,brace,land,evac|w
Hydraulic fluid too hot|Hydraulic temperature is high.|1|a|pumpH|chime|hydcyc,wait
Hydraulic pressure swings|Pressure is going up and down.|1|a|slow:.6|chime|hydcyc
Hydraulic leak in the wheel well|We are losing hydraulic fluid slowly.|2|a|hydGs|chime|gdown,pan,divert,land
Hydraulic fluid mist in the cockpit|Fluid is spraying behind the panel.|2|a|smoke:.35 hydB|chime|masks,hydoff,vent,pan,divert,land
Hydraulic lines burst on take-off|Bang, and the main system is gone.|2|t|hydG|chime|up,fly,hydoff,pan,cabin,gravity,land
Hydraulic pump howls|A terrible noise from a pump.|1|*|pumpH|none|hydcyc
# Flight controls
Stabiliser runs nose down|The trim wheel is running forward!|3|a|run:-.9|horn|grab,trimoff,fly,mayday,divert,land
Stabiliser runs nose up|The trim wheel is running back! Push!|3|a|run:.8|horn|grab,trimoff,fly,mayday,divert,land
Stabiliser stuck|The trim does not move any more.|2|a|kE:.75|chime|trimoff,pan,longrw,land
Elevator jams|The yoke will not move fore and aft.|3|a|kE:.3|none|fly,split,mayday,divert,land
Elevator partly lost|Part of the elevator is gone.|3|a|kE:.45 shake:.5|none|fly,spd:220,mayday,divert,cabin,land
Elevator heavy|The yoke is very heavy.|2|a|kE:.55 slow:.6|chime|hydcyc,pan
Elevator loose|The yoke moves, the nose answers late.|2|a|slow:.55|none|fly,spd:220,pan,divert,land
Rudder hard over|The rudder has gone to the stop!|3|a|hard|none|grab,note:Keep her fast. Above 210 knots the wings are stronger than the rudder,hydcyc,fly,mayday,divert,spdup,land
Rudder jams|The pedals are stuck.|2|a|kR:0|none|fly,split,pan,longrw,land
Rudder lost|The rudder has broken away.|3|a|kR:0 shake:.4|none|fly,spd:220,mayday,divert,land
Rudder trim runs away|The aircraft wants to turn by itself.|1|a|yaw:.006|none|trimoff,fly
Yaw damper fails|She wags her tail. Yaw damper out.|1|a|kR:.7 shake:.2|chime|low2,note:Use the rudder gently|j
Controls freeze with ice|Water has frozen in the controls.|2|a|ctl:.45 ice:.2|none|fly,low2,deice,pan
Controls crossed after repair|She rolls the wrong way at first. Careful.|3|c|kA:.4|none|fly,mayday,divert,land
Control column splits|The two yokes are no longer connected.|2|a|kE:.6 kA:.6|none|fly,note:Use the side that still works,pan,land
Something blocks the pedals|A bottle has rolled under the pedals.|1|a|kR:.4|none|look,note:The first officer has got it out
Tail strike|We scraped the tail at lift-off.|2|c|tail press:900|none|up,fly,look,note:Stay below 10 000 feet,pan,divert,land
Fin damaged|Part of the fin is missing.|3|a|kR:.35 yaw:.004 shake:.5 cd:.006|none|fly,spd:220,mayday,divert,cabin,land
Heavy shaking of the tail|Heavy buffet from the tail.|2|a|shake:.8 kE:.7|none|spd:210,look,${PL}
Flaps do not come out|The flap lever moves, the flaps do not.|2|p|flapstick|chime|ga,aflap,longrw,land
Flaps stuck down|Flaps will not come in.|1|c|flapstick cd:.004|chime|spd:170,recf,pan,land
Flaps run out by themselves|The flaps are moving on their own.|2|a|flapstick cd:.012 shake:.3|chime|spd:170,recf,pan,divert,land
Flaps stuck half way|Flaps have stopped half way.|2|p|flapstick|chime|note:Land faster. Expect a long roll,longrw,land
Slats do not come out|No slats. The stall comes sooner.|2|p|lift:.84|chime|ga,recf,spdup,longrw,land|j
Speed brake stuck out|The speed brake does not go back.|2|a|spoil:.6|chime|fly,hydcyc,spdup,pan|j
Speed brake opens at landing speed|The speed brake came up in the approach!|3|p|spoil:.8|horn|full,hydcyc,ga,land|j
Speed brakes do not come out on landing|No spoilers after touchdown.|1|p|spoil:0|none|note:Brake hard and use reverse,rev,land|j
Take-off warning horn|Horn! Something is not set for take-off.|1|r|horn1|horn|stop,note:Flaps and trim checked and set,tower
Gust lock left on|The controls are locked!|3|r|ctl:0|none|stop,tower
# Wheels and brakes
Gear will not come up|The gear lever is locked. Gear stays down.|1|c|gearjam|chime|spd:230,recycle,pan,land
No gear at all|Nothing. No leg comes down.|3|p|leg3|horn|ga,recycle,gravity,mayday,cabin,burn,brace,land,evac
Gear lever stuck up|The gear lever does not move.|2|p|gearjam|horn|ga,gravity,cabin,land
Gear comes down at high speed|The gear has dropped out by itself!|2|a|geardrop shake:.7 cd:.01|horn|spd:220,look,pan,divert,land
Gear warning horn stuck|The gear horn does not stop.|1|a|horn1|horn|hush,look
Gear pin left in|A ground pin is still in. The gear cannot fold.|1|c|gearjam|chime|spd:230,pan,land
Nose wheel steering lost|No steering on the ground.|1|p|nws|chime|note:Steer with brakes and rudder,land
Nose wheel steering hard over|The nose wheel turns by itself.|2|r|nwsh|none|stop,tower
Nose wheel turned sideways|The nose wheels stand across.|3|p|nws tyreN|none|mayday,cabin,burn,brace,soft,land,evac
Nose tyre bursts|The nose tyre has burst.|2|t|tyreN birds|none|up,look,pan,cabin,land
No brakes|Brake pressure is zero on both sides.|3|p|brk0|chime|longrw,mayday,cabin,rev,land
Brakes weak|The brakes only give half.|2|p|brkh|chime|longrw,rev,land
Anti-skid fails|Anti-skid light. The wheels can lock.|1|p|brkh|chime|note:Press the brakes gently,land
Parking brake stuck on|The parking brake does not release.|1|g|brkdrag|chime|hydcyc,tower
Brakes overheat after a rejected take-off|Smoke from all brakes.|2|g|brakefire|chime|stop,tower,note:Do not set the parking brake,wait
Wheel falls off at take-off|The tower saw a wheel roll off.|3|c|tyre2L cd:.002|none|up,look,mayday,cabin,burn,brace,soft,land,evac
All main tyres low|The tyres are soft. She rolls badly.|1|r|tyresoft|none|stop,tower
Wheel well fire warning|Wheel well fire light!|3|c|wellfire|bell|gdown,wait,mayday,divert,cabin,land,evac
# Air and pressure
Sudden loss of cabin pressure|A bang and fog in the cabin. Masks!|3|h|press:14000|horn|masks,low,mayday,divert,cabin,land
Slow loss of cabin pressure|The cabin is climbing. My ears hurt.|2|h|press:1600|horn|masks,packr,low,pan
Pressure controller fails|The cabin pressure swings.|1|h|press:500|chime|pman
Outflow valve stuck open|The outflow valve is open.|2|h|press:4000|horn|masks,pman,low,pan
Outflow valve stuck closed|Pressure is too high. The door would not open.|1|a|pman|chime|pman,note:Let all pressure out before touchdown
Pressurisation left on manual|The cabin never got pressurised.|3|a|press:3000 quiet|horn|masks,pman,low,wait
Air packs both fail|Both air packs are off.|2|h|pack2 press:2200|chime|masks,packr,low,pan
Fumes from the engines in the air|It smells of old socks. Oil in the air.|2|a|smoke:.18 ill|none|masks,packoff,vent,pan,divert,land
Ozone and dry air|Many passengers cough and rub their eyes.|1|h|people|none|low2,cabin|x
Cabin too hot|The cabin is at 38 degrees.|1|a|people|none|packr,cabin|x
Cabin freezing cold|The heating has failed. Breath is white.|1|h|people|none|packr,low2,cabin|x
Oxygen bottle leaks|Crew oxygen is almost empty.|2|h|o2low|chime|low2,pan
Oxygen bottle bursts in the hold|A bang from below, and a hole in the side.|3|h|press:12000 cd:.006 shake:.3|horn|masks,low,mayday,divert,cabin,land
Masks drop by themselves|All the masks have come down. Pressure is normal.|1|a|maskd|none|look,cabin|x
# Doors and hull
Cargo door opens in flight|The cargo door has torn open!|3|h|press:16000 cd:.018 shake:.7 yaw:.004|horn|masks,low,spd:230,mayday,divert,cabin,land
Cargo door light|The light for the cargo door is on.|1|c|doorl|chime|look,low2,pan
Cabin door not locked|A door light is on.|1|c|doorl|chime|belts,look
Passenger tries to open a door|Someone is pulling at a door handle.|2|a|doorl unruly|chime|cabin,restrain,belts,pan|x
Roof panel tears off|Part of the roof has gone.|3|h|press:20000 cd:.03 shake:.9|horn|masks,low,spd:210,mayday,divert,cabin,land,evac
Hull hit by a truck before departure|A catering truck has bumped us.|2|g|dent|none|stop,tower
Floor sinks after a pressure loss|The floor has buckled. Controls are stiff.|3|h|press:12000 kE:.45 kR:.4|horn|masks,low,fly,mayday,divert,cabin,land
Radome damaged|The nose cone has caved in.|1|a|cd:.005 hail|none|spd:240,look,pan
Antenna tears off|A bang on the roof. A radio is dead.|1|a|radio cd:.001|none|radio2
Window in the cabin cracks|A passenger window has cracked.|1|h|people press:300|none|cabin,low2,belts|x
Cabin window blows out|A cabin window has burst!|3|h|press:15000 people|horn|masks,low,mayday,divert,cabin,doctor,land|x
Aircraft too warm on the stand|Ground power has failed in the heat.|1|g|people|none|cabin,tower|x
# Electrics
All generators lost|We are on the battery. Thirty minutes.|3|a|genall|horn|shed,genrall,mayday,divert,land
Battery too hot|Battery temperature is running away.|2|a|smoke:.15 bat|chime|batoff,vent,pan,divert,land
Battery flat|The battery is dead.|1|g|bat|chime|genr,tower
Main bus dead|Half the instruments are dark.|2|a|blank genx|chime|stby,bustie,pan
All screens and dials dark|Everything in front of me has gone dark.|3|a|blank2|horn|stby,power,bustie,mayday,divert,land
Static converter fails|An inverter has failed.|1|a|gyro|chime|stby,bustie
Bus tie stuck open|The bus tie does not close.|1|a|genx|chime|bustie
Circuit breakers pop out|A whole row of breakers has popped.|1|a|genx|chime|power,look
Lights go out in the cockpit|It is dark in here.|1|a|dark|none|torch,power
Galley power trips|The ovens have tripped the power.|1|a|genx|chime|power,cabin|x
Lightning takes out the electrics|A flash. Half the panel is dark.|2|a|bolt blank genx radio|horn|fly,stby,bustie,radio2,pan
Overvoltage|The voltage is far too high.|1|a|genx|chime|genr
Water drips into the electrics|Water from the galley runs into the electronics bay.|2|a|blank gyro smoke:.1|chime|stby,power,vent,pan,divert,land|w
# Instruments and radio
Airspeed frozen|My speed does not change. It is stuck.|2|a|ias:freeze|none|cross,fly,pan
Airspeed reads too low|The speed reads far too low. Do not push.|2|c|ias:low|horn|cross,fly,pan
Airspeed reads too high|The speed reads too high, and still she shakes.|2|c|ias:high|horn|cross,fly,pan
Airspeed falls to zero|The speed needle has dropped to zero.|2|a|ias:zero|none|pitot,cross,fly
Wasps in the pitot tube|No speed on the take-off run!|2|r|ias:zero|none|stop,tower
Tape over the static ports|Height and speed are both nonsense.|3|c|ias:low altf|horn|up,fly,cross,mayday,divert,land
Altimeter frozen|The altimeter has stopped.|2|a|altf|none|cross,pan
Altimeters differ|Our altimeters are 600 feet apart.|1|a|alto|none|cross
Wrong pressure set|The altimeter setting was read back wrong.|1|p|alto|none|cross,note:Setting checked with the tower
Horizon topples|The artificial horizon is falling over.|3|a|gyro|chime|stby,fly,cross,pan
Compass wrong|The compasses do not agree.|1|a|hdgo|none|cross
Both compasses fail|No heading on either side.|2|a|hdgo gyro|chime|stby,note:Use the magnetic compass,pan
Radio altimeter wrong|It says 0 feet, and we are at 3,000.|1|p|horn1|none|note:Do not trust the automatic landing,land
Autopilot fails|The autopilot has quit and will not come back.|1|a|apdead|none|fly,note:Fly by hand from here
Autopilot dives|The autopilot is pushing us down!|2|a|apdive|none|apoff,grab,fly
ILS fails on the approach|The ILS flags are down.|2|p|ilsx|none|ga,note:Approach by eye or with the other pilot,land
False glide slope|This slope is far too steep.|2|p|ilsx|none|cross,ga,land
Stall warning goes off by itself|The stick shakes, but the speed is good.|2|a|fstall|none|cross,fly,note:False alarm. Shaker off
Overspeed clacker stuck|The clacker does not stop. The speed is normal.|1|a|horn1|none|cross,hush
Ground warning by mistake|“Pull up”, and we are at 30,000 feet.|1|h|horn1|none|cross,hush
Weather radar fails|The radar is black.|1|a|radar|none|belts,note:Ask Control about the weather
Radio dead|Nobody hears us.|2|a|radio|none|radio2,squawk:7600,divert,land
Both radios dead|No radio at all. Look out for light signals.|2|a|radio2x|none|squawk:7600,note:Watch the tower for a green light,divert,land
Microphone stuck on|A stuck button blocks the frequency.|1|a|radio|none|radio2
Clock and timers fail|The clocks have stopped.|1|a|minor|none|note:Use your own watch
Navigation beacon switched off|The beacon ahead is off the air.|1|a|minor|none|cross,note:Steer by compass and time
Lost over cloud|I am not sure where we are.|1|a|minor|none|pan,note:Control gives us a heading
# Crew and passengers
Captain feels ill|I feel dizzy. Take her for a moment.|2|a|ill|none|mateon,pan,divert,land
First officer collapses|The first officer has collapsed.|3|a|fo|none|fly,cabin,doctor,mayday,divert,land
First officer has food poisoning|It was the fish. The first officer is out.|2|a|fo|none|fly,cabin,doctor,pan,land
Flight engineer collapses|The engineer is slumped in the seat.|2|a|minor|none|fly,cabin,doctor,pan,divert,land|e
Both pilots feel sleepy|I can hardly keep my eyes open. Is there gas?|3|a|ill smoke:.05|none|masks,vent,low2,mayday,divert,land
Bright light blinds the crew|A searchlight. I cannot see.|1|p|blind|none|mateon,wait
Coffee on the panel|Coffee all over the radio panel.|1|a|radio smoke:.05|none|radio2,power
Heart attack in the cabin|A man has chest pain, row 17.|3|a|med:25|none|doctor,o2,mayday,divert,cabin,land|x
Passenger stops breathing|They are doing heart massage, row 22.|3|a|med:18|none|doctor,o2,mayday,divert,spdup,land|x
Passenger has a stroke|A woman cannot move her arm.|3|a|med:30|none|doctor,o2,mayday,divert,land|x
Child chokes on a sweet|A child is choking.|2|a|med:6|none|doctor,note:It is out. The child breathes|x
Child has a fit|A child has a fever fit.|2|a|med:30|none|doctor,cold,pan,divert,land|x
Woman in labour|A baby is on the way, row 9.|2|a|med:40|none|doctor,cabin,mayday,divert,land|x
Baby born on board|It is a girl! Both are well.|1|a|people|none|doctor,cabin,pan|x
Severe allergy|A passenger’s throat is swelling shut.|3|a|med:15|none|doctor,o2,mayday,divert,land|x
Asthma attack|A passenger cannot get air. The inhaler is in the hold.|2|a|med:25|none|doctor,o2,low2,pan|x
Passenger in diabetic shock|A passenger is shaking and confused.|2|a|med:25|none|doctor,note:Sugar and juice are helping,pan|x
Passenger with a nosebleed that does not stop|It has been bleeding for half an hour.|1|a|med:60|none|doctor,low2|x
Passenger faints in the aisle|Someone has fainted by the galley.|1|a|people|none|doctor,o2|x
Appendicitis|Terrible pain low on the right, row 31.|2|a|med:60|none|doctor,pan,divert,land|x
Broken leg in turbulence|A steward was thrown to the ceiling.|2|a|turb:6 med:60|none|belts,doctor,pan,divert,land|x
Several people hurt in turbulence|People hit the ceiling. Many are hurt.|3|a|turb:8 med:35|none|belts,doctor,turnl,mayday,divert,cabin,land|x
Food poisoning in the cabin|Forty passengers are sick. It was the meal.|2|a|med:80|none|doctor,cabin,pan,divert,land|x
Suspected cholera|A passenger may have cholera.|2|a|med:90|none|doctor,cabin,pan,note:The health officer meets us,land|x
Burn from hot tea|Boiling tea over a child’s arm.|1|a|med:80|none|doctor,cold,pan|x
Fall in the lavatory|A passenger is locked in and does not answer.|1|a|people|none|look,doctor|x
Death on board|A very old passenger has died in his sleep.|1|a|people|none|doctor,cabin,pan|x
Panic attack|A passenger is screaming that we will crash.|1|a|unruly|none|cabin,belts|x
Drunk passenger|A man is shouting and pushing the crew.|2|a|unruly|none|cabin,restrain,pan|x
Fight in the cabin|Two men are fighting over a seat.|2|a|unruly|none|cabin,restrain,belts,pan|x
Passenger smokes in the lavatory|Smoke alarm. Someone had a bidi in there.|1|a|falsesmoke|bell|look,smoking,cabin|x
Passenger lights a stove|A man is making tea on a kerosene stove in the aisle!|3|a|burn:1 smoke:.5|bell|halon,smoking,vent,mayday,divert,cabin,land,evac|x
Passenger at the cockpit door|Someone is banging on our door.|2|a|unruly|none|cabin,restrain,belts,pan|x
Everybody moves to one side|They all want to see the mountains. We lean.|1|a|roll:.009|none|belts,cabin,fly|x
Child runs into the galley|A child has cut a hand in the galley.|1|a|people|none|doctor,belts|x
Lost child before departure|A mother says her son is not on board.|1|g|people|none|stop,cabin,tower|x
Too many passengers|There are more people than seats.|1|g|people|none|stop,cabin,tower|x
Cabin crew member hurt|A stewardess is hurt, one door has no crew.|1|a|people|none|doctor,cabin,pan|x
Meal cart runs loose|The cart has shot down the aisle.|1|c|people|none|belts,cabin|x
Snake in the cabin|A snake has come out of a basket!|2|a|unruly|none|cabin,note:A passenger has caught it in a blanket,pan|x
Bees in the cabin|A swarm of bees has got in.|2|g|people|none|stop,cabin,tower|x
Mercury spilt|Mercury from a parcel is on the floor. It eats aluminium.|2|a|minor|none|look,cabin,pan,divert,land
Water tank bursts|Water is running down the aisle.|1|a|people|none|power,cabin|x
Toilets blocked|All the lavatories are out of order.|1|a|people|none|cabin|x
# Weather
Wind shear on the approach|Speed is falling. Sinking!|3|p|shear|none|full,ga,land
Wind shear after lift-off|The headwind has gone. Full power!|3|c|shear|none|full,fly
Downburst over the runway|A shaft of rain on the runway. It pushes us down.|3|p|shear rain turb:5|none|full,ga,note:Wait for it to pass,land
Severe turbulence|Hold on! Severe turbulence.|2|a|turb:7|none|belts,spdr,turnl,cabin
Extreme turbulence|I cannot read the dials!|3|a|turb:11|none|belts,spdr,note:Hold the wings level. Let the height go,turnl,cabin,look
Clear air turbulence|Out of a blue sky. Belts!|2|h|turb:7|none|belts,spdr,low2,cabin
Mountain wave|We climb and sink by thousands of feet.|2|a|wave turb:4|none|belts,spdr,turnl
Wake of a big jet|We flew into somebody’s wake. Rolling!|2|p|wake|none|grab,fly,ga
Thunderstorm ahead|The whole windscreen is lit up. We are heading into it.|2|a|rain bolt turb:5|none|belts,turn,igni,spdr
Hail|Hail! It sounds like stones.|2|a|hail turb:4 lift:.95|none|turn,igni,look
Lightning strike|We have been hit by lightning.|1|a|bolt|none|look,cross
Ball lightning in the cabin|A ball of light rolled down the aisle.|1|a|bolt people|none|cabin,look|x
Heavy icing|Ice is building faster than we can shed it.|3|a|ice:1|chime|deice,low2,spdup,turnl,pan
Ice on the tail|The nose drops with the flaps out. Ice on the tail.|3|p|ice:.4 cg:-.02|none|recf,spdup,deice,ga,land
Ice on the windscreen|I cannot see through the ice.|1|a|iced|none|wheat,low2
Snow left on the wings|She does not want to fly. Snow on the wing.|3|t|ice:.8|none|full,fly,deice,pan,land
Fog comes in|The runway has vanished in fog.|2|p|fog|none|ga,note:Use the ILS or go elsewhere,land
Dust storm|A wall of dust. No visibility.|2|a|dust turb:4|none|igni,turn,belts,divert
Monsoon cloudburst|The runway is under water.|2|p|rain wet:.45|none|longrw,note:Touch down firmly and use reverse,land
Crosswind over the limit|35 knots from the side.|2|p|cross:18|none|ga,note:Come in crabbed. Straighten just before touchdown,land
Tailwind on landing|The wind has turned. It is behind us.|1|p|cross:0 tailw:9|none|ga,longrw,land
Gusts on the approach|The wind jumps by 20 knots.|1|p|turb:4 cross:9|none|note:Add ten knots to the approach speed,land
Tornado near the airport|A funnel under that cloud!|3|p|turb:8 cross:14|none|ga,turn,divert,land
Volcanic ash cloud|Sulphur, and the windscreen is turning dull.|3|h|ash surgeall:.5|none|turn,idleall,masks,wait,pan,divert,land|j
Sun in the eyes|Low sun, I cannot see the runway.|1|p|blind|none|ga,land
Slush on the runway|Slush. She does not speed up.|2|r|wet:.4 brkdrag|none|stop,tower
Icy runway|Braking action poor. It is ice.|2|p|wet:.22|none|longrw,rev,note:Keep it straight with the rudder,land
# Birds, runway and other traffic
Bird through the windscreen|A bird came through the windscreen!|3|c|birds crack2 ias:zero|horn|up,fly,masks,mayday,divert,land
Birds along the runway|Hundreds of kites over the runway.|1|r|birds|none|stop,tower
Flock strikes the whole aircraft|Birds everywhere. All engines are rough.|3|c|birds surgeall:.6 shake:.3|horn|up,fly,igni,wait,easyup,mayday,divert,land
Vulture hits the nose|A vulture has hit the nose.|2|a|birds cd:.004 ias:freeze|none|cross,spd:230,pan,divert,land
Cow on the runway|A cow! On the runway!|2|r|obst:cow|none|stop,tower
Cow on the runway while landing|There is a cow on the runway.|2|p|obst:cow|none|ga,note:The tower has it chased away,land
Dogs on the runway|Dogs, right in front.|1|r|obst:dog|none|stop,tower
Dogs on the runway while landing|Dogs on the runway.|1|p|obst:dog|none|ga,land
People cross the runway|People are walking across the runway!|3|r|obst:man|none|stop,tower
Cyclist on the runway while landing|A man on a bicycle, crossing.|2|p|obst:man|none|ga,land
Jeep on the runway|A jeep on our runway.|2|r|obst:jeep|none|stop,tower
Jeep on the runway while landing|A jeep on the runway. Go around.|2|p|obst:jeep|none|ga,land
Another aircraft on our runway|Somebody has taxied onto the runway!|3|p|obst:plane|none|ga,land
Aircraft crosses during take-off|An aircraft is crossing ahead!|3|r|obst:plane|none|stop,tower
Aircraft on a collision course|Traffic, twelve o’clock, same height!|3|a|traffic|none|dodge,pan
Runway lights fail|The runway lights have gone out.|2|p|lampR|none|ga,note:Use your landing lights,land
Runway closed|A burst tyre blocks the runway. It is closed.|1|p|minor|none|ga,divert,land
Runway breaks up|Loose tar and stones on the runway.|1|r|shake:.5|none|stop,tower
Sand on the runway|Sand has drifted over the runway.|1|p|wet:.6|none|longrw,land
Tower goes off the air|The tower has had a power cut.|1|p|radio|none|radio2,squawk:7600,land
Airport closes ahead|Our destination has just closed.|1|a|minor|none|divert,land
Airspace closed|We have to turn away from the border.|1|a|minor|none|turn,pan
Fighter alongside|There is a fighter on our left. He rocks his wings.|2|a|minor|none|squawk:7700,pan,note:Follow him and rock your wings
Tow bar still attached|The tow bar is still on the nose wheel.|1|g|nws|none|stop,tower
Fire truck in the way|The fire engine drives with us, too close.|1|g|minor|none|stop,tower
Fire on the stand next to us|The aircraft next to us is burning.|3|g|smoke:.2|none|stop,packoff,tower,evac
Fuel spill on the stand|Fuel has run out under the wing.|2|g|leak:.5|none|cutall,tower,evac
# Freight
Pallet breaks loose|Something heavy has moved back there!|3|c|cg:.035|none|grab,fly,loadm,mayday,divert,land|k
Load shifts to the back|She pitches up by herself. The load has moved.|3|t|cg:.045|none|grab,fly,loadm,mayday,divert,land|k
Load shifts forward|She is nose heavy. Load one has moved.|2|p|cg:-.035|none|fly,loadm,ga,land|k
Load shifts sideways|We lean. A net has given way.|2|a|roll:.010|none|fly,loadm,pan|k
Lock light on load four|A lock light for load four.|1|a|minor|none|loadm|k
Chemicals leak in the hold|White vapour from a drum. It burns the eyes.|3|a|smoke:.5|chime|masks,vent,loadm,mayday,divert,land,evac|k
Acid runs over the floor|Acid from a battery crate.|2|a|smoke:.2|none|masks,loadm,pan,divert,land|k
Dry ice makes gas|The loadmaster is dizzy. It is the dry ice.|2|a|ill|none|masks,vent,low2,pan|k
Horses panic|The horses are kicking the stalls apart.|2|a|shake:.4|none|loadm,low2,pan|k
Chicks too warm|Ten thousand chicks, and no air in the hold.|1|a|pack|chime|packr,loadm|k
Mail bags on fire|Smoke out of the mail bags.|3|a|burn:1 smoke:.6|bell|masks,halon,packoff,mayday,divert,land,evac|k
Undeclared paint tins|Tins are bursting in load three.|3|a|burn:2 smoke:.6|bell|masks,halon,halon2,mayday,divert,land,evac|k
Loadmaster hurt|Baldev is caught under a pallet.|2|a|med:40|none|loadm,pan,divert,land|k
Overweight load|We are three tonnes too heavy.|1|r|heavy|none|stop,tower|k
Cargo net tears|A net has torn on load six.|1|a|minor|none|loadm,belts|k
Main cargo door not latched|The big door light has come on!|2|c|doorl press:600|chime|loadm,low2,pan,divert,land|k
Roller breaks in take-off|A roller has broken. The load knocks.|1|t|shake:.3|none|up,fly,loadm|k
Fish melts|Ice water from the fish runs into the electrics.|1|a|gyro|chime|stby,loadm,power|k
Tiger awake|The zoo’s tiger has woken up.|2|a|minor|none|loadm,note:Baldev has shut the cockpit door,pan,land|k
Aircraft tips on its tail|Load seven went in first. The nose is coming up!|2|g|cg:.05|none|loadm,tower|k
Compressed gas bottle whistles|A gas bottle is venting in the hold.|2|a|smoke:.15|none|vent,loadm,low2,pan|k
# Two things at once
Engine failure and fog|One engine is out, and the field is in fog.|3|p|deadx fog|horn|fly,idle,cut,mayday,cabin,land
Hydraulics and gear|Main hydraulics are gone, and a leg hangs.|3|p|hydG leghalfL|horn|ga,hydoff,gravity,mayday,cabin,land
Lightning, then smoke|First the flash, now smoke behind the panel.|3|a|bolt smoke:.4 genx|chime|masks,power,vent,mayday,divert,land
Birds, then fire|Birds went in, and now the bell.|3|c|birds firex:1|bell|up,fly,idle,cut,fire,b1,b2,mayday,divert,cabin,land,evac
Ice, and one engine out|Heavy ice, and an engine has quit.|3|a|ice:.6 deadx relit|horn|fly,deice,low2,relight,mayday,divert,land
Pressure loss over the mountains|Masks. And we cannot go below 20,000 feet here.|3|h|press:14000|horn|masks,low,mayday,divert,cabin,land
Two engines out|Two engines have stopped on the same side.|3|a|dead2|horn|fly,spdup,mayday,dump,divert,cabin,land|w4
Fuel short, and the runway is closed|Little fuel, and the runway is blocked.|3|p|fuelto:.05|chime|ga,mayday,divert,land
Tyre, then an engine|Tyre pieces went into an engine.|3|t|tyreL deadx|horn|up,fly,idle,cut,mayday,cabin,land,evac
Generator and radios|Generators are down, and the radio is silent.|2|a|genx radio|chime|shed,genr,radio2,squawk:7600,divert,land
Smoke, and the flaps stay in|Smoke in the cabin, and no flaps.|3|p|smoke:.4 flapstick|chime|masks,vent,aflap,mayday,cabin,land,evac
Sick passenger and a storm|A heart patient on board, and a storm at the airport.|3|p|med:25 rain turb:4|none|doctor,o2,belts,mayday,land|x
`;
const cut = L => L.trim().split('\n').map(l => l.split('|'));
const SEV = ['', 'Caution', 'Urgent', 'Mayday'], CAT = ['Fire in the engine', 'x'];
void CAT; void SEV;
const suits = (o, X) => { o = o || ''; const n = X.ne; if (o === 'w4') return n > 3; return !(o.includes('j') && !X.jet || o.includes('p') && X.jet || o.includes('x') && X.id === 'b737' || o.includes('k') && X.id !== 'b737' || o.includes('e') && !(n > 2 || X.id === 'a300') || o.includes('w') && !(X.big)); };
const up1 = s => s[0].toUpperCase() + s.slice(1);
/** the whole list for one aircraft: [{ id, cat, name, what, sev, ph, fx: [[word, value]], snd, todo: [[step, value]], i engine, s side -1/1, l leg }] */
export function mishaps(X) {
  const L = [], seen = new Set(), add = (r, cat, sub = {}, rep = t => t) => { if (!suits(r[7], X)) return; const name = rep(r[0]); if (seen.has(name)) return; seen.add(name); const pr = t => { const k = t.indexOf(':'); return k < 0 ? [t, null] : [t.slice(0, k), t.slice(k + 1)]; }; L.push({ id: L.length, cat, name, what: rep(r[1]), sev: +r[2], ph: r[3], fx: r[4].split(' ').map(pr), snd: r[5], todo: rep(r[6]).split(/,(?! )/).map(pr), base: r[0], ...sub }); };
  for (const r of cut(ENGINE)) for (let i = 0; i < X.ne; i++) add(r, /fire|bursts/i.test(r[0]) ? 'Engine fire' : 'Engines', { i }, t => t.replaceAll('{n}', i + 1));
  for (const r of cut(SIDE)) for (const s of [-1, 1]) { const w = s < 0 ? 'left' : 'right'; add(r, /gear|yre|brake/i.test(r[0]) ? 'Wheels and brakes' : /leron|flap|lat|poiler/.test(r[0]) ? 'Flight controls' : 'Doors and hull', { s, l: s < 0 ? 1 : 2 }, t => t.replaceAll('{s}', w).replaceAll('{S}', up1(w))); }
  for (const r of cut(LEG)) for (const [l, w] of [[0, 'nose'], [1, 'left main'], [2, 'right main']]) add(r, 'Wheels and brakes', { l, s: l === 1 ? -1 : l === 2 ? 1 : 0 }, t => t.replaceAll('{l}', w).replaceAll('{L}', up1(w)));
  for (const r of cut(PLACE)) for (const [o, , k, kind] of PLACES) if (suits(k, X)) add(r, 'Fire and smoke', { place: kind }, t => t.replaceAll('{o}', o));
  let cat = ''; for (const r of PLAIN.trim().split('\n')) if (r[0] === '#') cat = r.slice(2); else add(r.split('|'), cat);
  if (X.id === 'b747') for (const m of L) if (m.name === 'Rudder hard over') { m.name = 'Lower rudder hard over'; m.what = 'The lower rudder has gone to the stop! The upper one still works.'; }
  return L;
}
