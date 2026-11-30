'use client';

import {motion,useReducedMotion} from 'framer-motion';

type LogoProps = {dark?: boolean; className?: string};

export default function Logo({dark = false,className}: LogoProps){
  const reduced = useReducedMotion() === true;
  const classes = ['brand','kinetic-logo',className].filter(Boolean).join(' ');

  return <motion.span
    className={classes}
    initial={reduced ? false : {opacity:0,scale:.92,rotateX:12,y:10}}
    animate={reduced ? undefined : {opacity:1,scale:1,rotateX:0,y:0}}
    transition={{type:'spring',stiffness:260,damping:20,mass:.8}}
    whileHover={reduced ? undefined : {scale:1.03,y:-2,filter:'drop-shadow(0 8px 16px rgba(136, 0, 27, 0.25))'}}
    whileTap={reduced ? undefined : {scale:.97}}
    style={{willChange:reduced ? 'auto' : 'transform, opacity',perspective:900,transformStyle:'preserve-3d'}}
  >
    <span className="signature-mark kinetic-logo-mark">
      <img className="lope-symbol kinetic-logo-image" src={`/assets/lope-symbol-v4-${dark ? 'white' : 'black'}.png`} width={455} height={285} alt="" aria-hidden="true" />
    </span>
    <span className="kinetic-logo-copy">LOPE<span className="brand-sub">TRUCKING SERVICES</span></span>
  </motion.span>;
}
