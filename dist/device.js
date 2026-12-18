// Keep touch-device quality consistent when an iPhone rotates.
export const isMobile=matchMedia('(pointer: coarse), (max-width: 700px)').matches;
let preference;
try{preference=localStorage.getItem('portfolio-effects');}catch{}
export function lowEffects(){return document.documentElement.dataset.effects==='light';}
export function setEffects(value){
  document.documentElement.dataset.effects=value==='full'?'full':'light';
  try{localStorage.setItem('portfolio-effects',document.documentElement.dataset.effects);}catch{}
  document.dispatchEvent(new Event('effectschange'));
}
document.documentElement.dataset.effects=preference||(isMobile?'light':'full');
export const frameGap=()=>isMobile?(lowEffects()?32:16):0;
