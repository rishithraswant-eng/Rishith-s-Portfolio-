export const hurdles = [
  {key:'creek', name:'Creek cut', start:1.2, finish:6.65, marker:7.12, play:'Run toward the bank and press W to jump the creek.', guide:'A short running jump clears the water.'},
  {key:'roots', name:'Under the roots', start:7.24, finish:10.55, marker:11.1, play:'Hold S while moving to crawl under the roots.', guide:'The underside is too low to walk through. The explorer crouches.'},
  {key:'log', name:'The floodgate', start:12.35, finish:25.6, marker:26.8, play:'Press E at the latch. Wait for the log to settle before crossing.', guide:'Releasing the counterweight rotates the log into a bridge.'},
  {key:'crate', name:'The weight plate', start:27.3, finish:32.45, marker:33.1, play:'At the crate, hold E and move right to push it onto the plate.', guide:'The crate holds a pressure plate down and lifts the wicket.'},
  {key:'planks', name:'Loose planks', start:33.7, finish:37.6, marker:38.3, play:'Hold S and move right to cross gently. Running breaks the planks.', guide:'Moving slowly keeps the damaged deck from collapsing.'},
  {key:'swing', name:'The ravine', start:39.1, finish:52.2, marker:53.2, play:'Press E at the ledge to grab the ring. Swing right, then press W to let go.', guide:'The explorer catches the ring and releases on the forward swing.'},
  {key:'shutter', name:'The breathing gate', start:53.6, finish:58.45, marker:59.1, play:'Wait for the shutter to lift, then run beneath it.', guide:'The shutter cycles on its own. Cross while the opening is clear.'},
  {key:'winch', name:'The jammed winch', start:59.5, finish:63.1, marker:63.64, play:'Hold E beside the wheel to wind its cable all the way up.', guide:'A sustained pull winds the cable and raises the flooded gate.'},
  {key:'spider', name:'The hollow', start:64.35, finish:80.2, marker:81.2, play:'Ring the bell with E. Move past the spider while it follows the sound.', guide:'The bell draws the spider into the brush long enough to cross.'},
  {key:'lanterns', name:'Signal lanterns', start:82, finish:88.5, marker:89.05, play:'Press E at the lanterns in order: middle, left, right.', guide:'Three lanterns signal the latch. The explorer lights the middle, then left, then right.'},
  {key:'lift', name:'The timber lift', start:89.6, finish:98.7, marker:100.0, play:'Step onto the timber platform and press E to ride up to the ledge.', guide:'The platform rises to a higher path above the ravine.'},
  {key:'wind', name:'The headwind', start:103.4, finish:114, marker:115.4, play:'Watch the grass. Hold S to brace through strong gusts, then keep moving.', guide:'The explorer braces when the reeds bend and walks on between gusts.'},
];
export const INDEX=Object.fromEntries(hurdles.map(({key},i)=>[key,i]));
export const LAND=[[-22,4],[6.35,15.7],[25,34.85],[37.1,42],[51.6,90.75],[94.45,127]];
export const LAMPS=[83.45,85.15,86.85];
export const LAMP_ORDER=[1,0,2];
export const LIFT={start:90.72,end:94.52,rise:2.35};
export const END=119;
export const STEP=1/60;
const rises=[[-8,3.5,.42],[6.51,8.26,.17],[10.55,13.15,.22],[25.68,28.42,.24],[37.15,39.26,-.20],[51.68,54.22,.23],[79.35,82.5,-.21]];
export function terrainY(x) {
  if(x<94.45){
    for(const [start,end,height] of rises){
      if(x>start&&x<end)return Math.sin(Math.PI*(x-start)/(end-start))*height;
    }
    return 0;
  }
  return x<100.3?LIFT.rise:Math.max(0,LIFT.rise-(x-100.3)*.68);
}
