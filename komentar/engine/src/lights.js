// light presets: sun colour/intensity, hemisphere, fog, sky gradient, sun offset
const base = {sun: '#fff2d6', si: 2.4, sky: '#a9d8ff', gnd: '#e6c890', hi: 1.2, fog: '#cfe7f7', near: 80, far: 420, sunOff: [-30, 50, 40], shadow: 40, top: '#2f86dc', hor: '#cdeaf8', sunOn: 1};
const night = {sun: '#9fb4e0', si: 1.2, sky: '#6a7fb0', gnd: '#1a1f30', hi: 1.2, fog: '#16203a', near: 60, far: 420, sunOff: [-30, 50, 30], shadow: 40, top: '#0a1430', hor: '#2c3f6e', sunOn: 0};
export const LIGHTS = {
  siang: {...base},
  pagi: {...base, sun: '#ffe2b8', si: 2.2, sky: '#bfe0ff', fog: '#f2e2cc', top: '#5a9ae0', hor: '#ffe4c4', sunOff: [-45, 28, 30]},
  sore: {...base, sun: '#ffc890', si: 2.2, sky: '#ffd9b0', gnd: '#c8a070', fog: '#f2c9a0', top: '#4a6ab0', hor: '#ffc89a', sunOff: [-40, 22, 40]},
  malam: {...night},
  mendung: {...base, sun: '#e6e9ee', si: 1.4, sky: '#c9d2dc', gnd: '#9a9488', hi: 1.3, fog: '#b9c2cc', near: 50, far: 300, top: '#8a97a8', hor: '#cfd6de', sunOn: 0},
  hujan: {...base, sun: '#d6dde6', si: 1.1, sky: '#a9b6c4', gnd: '#6a6a66', hi: 1.25, fog: '#8f9aa6', near: 30, far: 220, top: '#5f6c7c', hor: '#9aa6b2', sunOn: 0},
  badai: {...base, sun: '#c6ccd6', si: 0.9, sky: '#7a8696', gnd: '#4a4a48', hi: 1.15, fog: '#5c6672', near: 25, far: 180, top: '#3a4452', hor: '#6a7482', sunOn: 0},
  salju: {...base, sun: '#eef3fb', si: 1.5, sky: '#e6edf7', gnd: '#c9d2dc', hi: 1.35, fog: '#dfe6ef', near: 40, far: 260, top: '#9fb0c8', hor: '#e8eef6', sunOn: 0},
  malam_salju: {...night, sky: '#8a9ac0', hi: 1.3, fog: '#2a3550'},
  meja: {sun: '#fff0dc', si: 1.9, sky: '#fff4e4', gnd: '#7a5a40', hi: 1.15, fog: '#3a2a20', near: 60, far: 200, sunOff: [-8, 16, 8], shadow: 22, top: '#3a2a20', hor: '#5a3a28', sunOn: 0},
  ruang: {sun: '#fff6e6', si: 1.5, sky: '#fff8ec', gnd: '#8a6a4a', hi: 1.3, fog: '#5a6a6a', near: 60, far: 200, sunOff: [6, 10, 6], shadow: 12, top: '#3f6e6a', hor: '#3f6e6a', sunOn: 0},
  ruang_malam: {sun: '#ffd8a0', si: 0.9, sky: '#c9b89a', gnd: '#3a2a20', hi: 1.0, fog: '#2a2420', near: 60, far: 200, sunOff: [4, 10, 6], shadow: 12, top: '#2a2420', hor: '#2a2420', sunOn: 0},
  kokpit: {...night, si: 1.3, hi: 1.7, sky: '#a8b6d8', near: 30, far: 120, sunOff: [3, 8, 6], shadow: 8},
  kabin: {sun: '#fff4e4', si: 1.0, sky: '#fff4e4', gnd: '#7a6a5a', hi: 1.25, fog: '#c9c2b4', near: 40, far: 120, sunOff: [2, 8, 4], shadow: 14, top: '#c9c2b4', hor: '#c9c2b4', sunOn: 0},
  studio: {sun: '#fff6e6', si: 1.4, sky: '#ffffff', gnd: '#4a3a3a', hi: 1.3, fog: '#351f22', near: 60, far: 200, sunOff: [-4, 10, 8], shadow: 14, top: '#351f22', hor: '#4a2a2e', sunOn: 0},
  studio_terang: {sun: '#fff6e6', si: 1.6, sky: '#ffffff', gnd: '#c9b89a', hi: 1.4, fog: '#f6ecd6', near: 60, far: 200, sunOff: [-4, 10, 8], shadow: 14, top: '#f6ecd6', hor: '#f6ecd6', sunOn: 0},
  kantor_pelayanan: {sun: '#fff4e4', si: 1.5, sky: '#f4fbff', gnd: '#c9a57a', hi: 1.15, fog: '#efe6d2', near: 40, far: 120, sunOff: [-8, 12, 10], shadow: 18, top: '#7fb7e6', hor: '#d6ecf6', sunOn: 0},
  sepia: {...base, sun: '#ffd9a0', si: 2.0, sky: '#e8cfa0', gnd: '#8a6a46', hi: 1.1, fog: '#d9c39a', near: 50, far: 300, top: '#b08a5a', hor: '#efd9b0', sunOn: 0},
};
// pick an outdoor preset from time + weather
export function skyLight(time = 'siang', weather = 'cerah') {
  if (weather === 'salju') return time === 'malam' ? 'malam_salju' : 'salju';
  if (time === 'malam') return 'malam';
  if (weather === 'badai') return 'badai';
  if (weather === 'hujan') return 'hujan';
  if (weather === 'mendung') return 'mendung';
  return LIGHTS[time] ? time : 'siang';
}
