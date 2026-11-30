/** Shared OS accessibility preference for CSS and JavaScript; no visible site selector. */
export function motionPreference(){
 const reduced=()=>document.documentElement.dataset.motion==='reduced';
 return {get matches(){return reduced()},addEventListener(_type:string,listener:()=>void){window.addEventListener('lope-motion-change',listener)},removeEventListener(_type:string,listener:()=>void){window.removeEventListener('lope-motion-change',listener)}};
}
