// Profils graphiques Talco City v33 : priorité au rendu sur tablette/ordinateur,
// avec adaptation progressive pour éviter les chutes brutales de fluidité.
export let choice = 'auto';
try { choice = localStorage.getItem('talco-city-quality') || 'auto'; } catch {}
const mobile = matchMedia('(pointer: coarse)').matches;
const big = Math.min(screen.width, screen.height) >= 700;
export const ULTRA = choice === 'ultra' || (choice === 'auto' && mobile && big);
export const TABLET = mobile && big && choice !== 'low';
export const LOW = choice === 'low' || (choice === 'auto' && mobile && !big);
export const setQuality = value => { try { localStorage.setItem('talco-city-quality', value); } catch {} location.reload(); };
