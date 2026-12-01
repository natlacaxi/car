// Niveau graphique : « fluide » sur téléphone et tablette, « beau » sur ordinateur
export let choice = 'auto';
try { choice = localStorage.getItem('talco-city-quality') || 'auto'; } catch {}
const mobile = matchMedia('(pointer: coarse)').matches;
export const LOW = choice === 'low' || (choice === 'auto' && mobile);
export const setQuality = value => { try { localStorage.setItem('talco-city-quality', value); } catch {} location.reload(); };
