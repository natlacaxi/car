// Niveau graphique : « fluide » sur téléphone, « équilibré » sur tablette, « beau » sur ordinateur
export let choice = 'auto';
try { choice = localStorage.getItem('talco-city-quality') || 'auto'; } catch {}
const mobile = matchMedia('(pointer: coarse)').matches;
const big = Math.min(screen.width, screen.height) >= 700;                 // tablette : écran tactile large
export const TABLET = mobile && big && choice !== 'low';
export const LOW = choice === 'low' || (choice === 'auto' && mobile && !big);
export const setQuality = value => { try { localStorage.setItem('talco-city-quality', value); } catch {} location.reload(); };
