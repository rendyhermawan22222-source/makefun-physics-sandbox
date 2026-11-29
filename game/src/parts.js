// The build catalogue for Jembatan Nusantara: 12 parts the player buys
// with contract coins and places with mouse or keyboard. Every part has a
// cost, a material (which decides its breaking strain in physics.js) and a
// build verb the toolbar shows.

export const PARTS = [
  { id: 'bamboo', name: 'Balok Bambu', short: 'Bambu', key: '1', cost: 4, material: 'bamboo', kind: 'beam', width: 6,
    blurb: 'Ringan, lentur, murah — jembatan desa.' },
  { id: 'wood', name: 'Balok Kayu', short: 'Kayu', key: '2', cost: 8, material: 'wood', kind: 'beam', width: 7,
    blurb: 'Lebih kaku dari bambu, lebih berat.' },
  { id: 'steel', name: 'Balok Baja', short: 'Baja', key: '3', cost: 16, material: 'steel', kind: 'beam', width: 6,
    blurb: 'Paling kuat, paling berat, paling mahal.' },
  { id: 'rope', name: 'Tali Tambang', short: 'Tali', key: '4', cost: 3, material: 'rope', kind: 'rope', width: 2,
    blurb: 'Hanya menarik, tidak mendorong — gantung, jangan tekan.' },
  { id: 'piston', name: 'Piston Bambu', short: 'Piston', key: '5', cost: 14, material: 'piston', kind: 'piston', width: 8,
    blurb: 'Memendek-memanjang sendiri — mesin penggerak.' },
  { id: 'wheel', name: 'Roda', short: 'Roda', key: '6', cost: 10, material: 'wood', kind: 'wheel', width: 0,
    blurb: 'Klik untuk pasang roda bermotor di rangka.' },
  { id: 'rocket', name: 'Roket', short: 'Roket', key: '7', cost: 22, material: 'steel', kind: 'rocket', width: 0,
    blurb: 'Dorongan ke atas — arahkan dengan klik kedua.' },
  { id: 'balloon', name: 'Balon Udara', short: 'Balon', key: '8', cost: 12, material: 'rope', kind: 'balloon', width: 0,
    blurb: 'Mengangkat apa pun yang diikat di bawahnya.' },
  { id: 'sail', name: 'Layar', short: 'Layar', key: '9', cost: 9, material: 'rope', kind: 'sail', width: 3,
    blurb: 'Menangkap angin muson — tarik dari tiang ke tiang.' },
  { id: 'anchor', name: 'Jangkar', short: 'Jangkar', key: '0', cost: 2, material: 'steel', kind: 'anchor', width: 0,
    blurb: 'Titik tetap di tanah — pangkal semua jembatan.' },
  { id: 'crate', name: 'Peti Kargo', short: 'Peti', key: 'C', cost: 6, material: 'wood', kind: 'crate', width: 0,
    blurb: 'Muatan yang harus sampai ke pulau seberang.' },
  { id: 'eraser', name: 'Bongkar', short: 'Bongkar', key: 'X', cost: 0, material: null, kind: 'eraser', width: 0,
    blurb: 'Klik bagian untuk membongkarnya (uang kembali separuh).' },
];

export function partById(id) {
  return PARTS.find((p) => p.id === id) ?? PARTS[0];
}

export function partByKey(key) {
  return PARTS.find((p) => p.key.toLowerCase() === key.toLowerCase()) ?? null;
}

/** Cost of one beam segment, scaled by its length (per 40 px). */
export function beamCost(part, lengthPx) {
  return Math.max(1, Math.round(part.cost * (lengthPx / 60)));
}

/** Cost of a placed single part (wheel, rocket, balloon, crate, anchor). */
export function placeCost(part) {
  return part.cost;
}
