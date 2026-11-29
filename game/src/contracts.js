// The career layer of Jembatan Nusantara: 18 named contracts across the
// seven islands, each with a story, a budget, a goal the physics checks,
// and a reward. Finishing contracts earns coins, unlocks upgrades and
// feats, and writes a line in the season log. Free-play sandbox sits
// beside the career and never runs out of parts.

/** Goal kinds the sim checks every step: deliver | survive | launch | span | lift | race */
export const CONTRACTS = [
  { id: 'c01', n: 1, name: 'Jembatan Bambu Pertama', island: 'bambu', story: 'Nenek Sari di Pulau Bambu kehabisan beras. Bangun jembatan bambu dari desa ke Batu Kecil, lalu kirim satu peti beras menyeberang.',
    goal: 'span', from: 'bambu', to: 'kecil-barat', budget: 120, timeLimit: 0, reward: 60,
    tip: 'Jangkar di kedua tepi, lalu balok bambu segitiga — segitiga tidak goyah.' },
  { id: 'c02', n: 2, name: 'Peti Beras ke Karang', island: 'karang', story: 'Anak-anak Pulau Karang menunggu beras. Jembatan sudah ada — sekarang kirim 2 peti melewatinya tanpa ada yang jatuh ke laut.',
    goal: 'deliver', count: 2, from: 'bambu', to: 'karang', budget: 90, timeLimit: 90, reward: 70,
    tip: 'Peti meluncur di atas balok miring. Roda membantu, tali menahan.' },
  { id: 'c03', n: 3, name: 'Menara Pengawas Karang', island: 'karang', story: 'Badai musim hujan datang dari barat. Bangun menara kayu di tebing Karang yang bertahan 20 detik diterpa angin kencang.',
    goal: 'survive', seconds: 20, from: 'karang', to: 'karang', budget: 150, timeLimit: 60, reward: 80,
    tip: 'Menara tinggi butuh kaki lebar dan tali penahan ke tanah.' },
  { id: 'c04', n: 4, name: 'Jembatan Gantung Selat', island: 'api', story: 'Para penambang belerang Pulau Api butuh jalan ke mercusuar. Rentangkan jembatan gantung dari Karang ke Pulau Api — tali di atas, balok di bawah.',
    goal: 'span', from: 'karang', to: 'api', budget: 200, timeLimit: 0, reward: 110,
    tip: 'Tali hanya kuat ditarik. Gantung balok dari tali, jangan tekan talinya.' },
  { id: 'c05', n: 5, name: 'Gerobak Belerang', island: 'api', story: 'Belerang harus sampai ke dermaga sebelum hujan abu turun. Bangun gerobak beroda yang menggelinding sendiri menyeberangi jembatan.',
    goal: 'deliver', count: 1, from: 'api', to: 'karang', budget: 160, timeLimit: 120, reward: 100,
    tip: 'Dua roda + piston = gerobak berjalan. Roda bermotor di jalan datar.' },
  { id: 'c06', n: 6, name: 'Roket Suar Pertama', island: 'mercusuar', story: 'Mercusuar padam semalam. Luncurkan roket bambu ke ketinggian suar agar kapal malam ini melihat Pulau Mercusuar.',
    goal: 'launch', height: 300, from: 'mercusuar', to: 'mercusuar', budget: 180, timeLimit: 90, reward: 120,
    tip: 'Roket butuh rangka ringan dan arah lurus ke atas. Bambu, bukan baja.' },
  { id: 'c07', n: 7, name: 'Menara Merapi', island: 'api', story: 'Abu Merapi menutupi langit. Bangun menara baja di lereng gunung yang bertahan 30 detik dalam badai abu dan angin.',
    goal: 'survive', seconds: 30, from: 'api', to: 'api', budget: 260, timeLimit: 90, reward: 150,
    tip: 'Baja kuat tapi berat — fondasi jangkar ganda dan penahan tali.' },
  { id: 'c08', n: 8, name: 'Jembatan Layang Timur', island: 'mercusuar', story: 'Pedagang timur ingin jalan pintas. Bentangkan jembatan dari Pulau Api ke Mercusuar, cukup kuat untuk 3 peti sekaligus.',
    goal: 'deliver', count: 3, from: 'api', to: 'mercusuar', budget: 240, timeLimit: 150, reward: 140,
    tip: 'Tiga peti berarti tiga kali beban — baja di tengah, bambu di tepi.' },
  { id: 'c09', n: 9, name: 'Balon Pengintai', island: 'terapung', story: 'Hutan Pulau Terapung menyembunyikan sarang burung langka. Angkat pengintai dengan balon hingga 150 meter dan tahan 15 detik.',
    goal: 'lift', height: 150, seconds: 15, from: 'terapung', to: 'terapung', budget: 170, timeLimit: 120, reward: 110,
    tip: 'Balon naik, tali menahan. Angin muson mendorong — ikat dari dua sisi.' },
  { id: 'c10', n: 10, name: 'Kapal Layar Selat', island: 'bambu', story: 'Nelayan butuh kapal layar yang berlayar sendiri dari Bambu ke Karang. Layar menangkap angin muson — jangan sampai terbalik.',
    goal: 'race', from: 'bambu', to: 'karang', budget: 220, timeLimit: 180, reward: 150,
    tip: 'Layar besar di tiang tinggi, pemberat baja di bawah lambung.' },
  { id: 'c11', n: 11, name: 'Roket ke Mercusuar', island: 'mercusuar', story: 'Suar mercusuar harus menyala sebelum kapal dagang tiba. Luncurkan roket tepat ke zona suar di puncak menara.',
    goal: 'launch', height: 180, zone: 'beacon', from: 'mercusuar', to: 'mercusuar', budget: 240, timeLimit: 120, reward: 170,
    tip: 'Zona suar kecil — roket ringan, dorongan pendek, arah tepat.' },
  { id: 'c12', n: 12, name: 'Jembatan Badai', island: 'karang', story: 'Badai terbesar musim ini datang malam ini. Jembatan Karang–Api harus bertahan 25 detik diterpa angin badai penuh.',
    goal: 'survive', seconds: 25, from: 'karang', to: 'api', budget: 300, timeLimit: 120, reward: 180,
    tip: 'Badai menguji semua sambungan — segitiga, tali penahan, jangkar.' },
  { id: 'c13', n: 13, name: 'Konvoi Tiga Peti', island: 'terapung', story: 'Panen cengkih Pulau Terapung harus sampai ke mercusuar. Kirim 3 peti sekaligus melewati dua jembatan tanpa satu pun jatuh.',
    goal: 'deliver', count: 3, from: 'terapung', to: 'mercusuar', budget: 280, timeLimit: 180, reward: 190,
    tip: 'Peti berat — jembatan harus baja di bentangan terpanjang.' },
  { id: 'c14', n: 14, name: 'Menara Kembar', island: 'api', story: 'Dua menara kembar di Pulau Api untuk menara api. Bangun keduanya setinggi 200 piksel dan tahan 20 detik.',
    goal: 'survive', seconds: 20, from: 'api', to: 'api', budget: 320, timeLimit: 150, reward: 200,
    tip: 'Satu menara jatuh, kontrak gagal — bangun keduanya sama kuat.' },
  { id: 'c15', n: 15, name: 'Kereta Gantung', island: 'mercusuar', story: 'Wisatawan ingin naik kereta gantung dari Karang ke Mercusuar. Gantung kabin dari tali baja dan tarik dengan piston.',
    goal: 'deliver', count: 1, from: 'karang', to: 'mercusuar', budget: 340, timeLimit: 180, reward: 210,
    tip: 'Kabin gantung di tali, piston menarik perlahan — jangan sentak.' },
  { id: 'c16', n: 16, name: 'Roket Kembar Merapi', island: 'api', story: 'Dua roket sekaligus dari kawah Merapi ke langit timur. Keduanya harus melewati ketinggian 250 meter.',
    goal: 'launch', height: 250, count: 2, from: 'api', to: 'api', budget: 380, timeLimit: 150, reward: 230,
    tip: 'Dua roket, dua rangka — pisahkan agar ledakan satu tidak menjatuhkan lainnya.' },
  { id: 'c17', n: 17, name: 'Jembatan Nusantara', island: 'terapung', story: 'Mimpi besar: satu jalan dari Pulau Bambu sampai Pulau Terapung, menyeberangi seluruh kepulauan. Lima bentangan, satu jalan.',
    goal: 'span', from: 'bambu', to: 'terapung', budget: 520, timeLimit: 0, reward: 320,
    tip: 'Gunakan semua yang kau pelajari: segitiga, tali, baja, jangkar.' },
  { id: 'c18', n: 18, name: 'Badai Abad Ini', island: 'api', story: 'Badai abad ini datang. Jembatan Nusantara harus bertahan 40 detik penuh — dan satu peti obat harus sampai ke Mercusuar di tengah badai.',
    goal: 'deliver', count: 1, from: 'bambu', to: 'mercusuar', budget: 600, timeLimit: 240, reward: 400,
    tip: 'Kontrak terakhir. Semua pulau, semua badai, satu peti obat.' },
];

export function contractById(id) {
  return CONTRACTS.find((c) => c.id === id) ?? CONTRACTS[0];
}

/** 8 upgrades bought with coins; each changes one build rule. */
export const UPGRADES = [
  { id: 'u-bamboo', name: 'Bambu Tua', cost: 80, blurb: 'Balok bambu +25% kuat patah.' },
  { id: 'u-steel', name: 'Baja Ringan', cost: 100, blurb: 'Balok baja −30% harga.' },
  { id: 'u-rope', name: 'Tali Tambang Tebal', cost: 70, blurb: 'Tali +40% kuat patah.' },
  { id: 'u-wheel', name: 'Roda Karet', cost: 90, blurb: 'Roda mencengkeram tanah, tidak selip.' },
  { id: 'u-rocket', name: 'Roket Ganda', cost: 120, blurb: 'Roket +30% dorongan.' },
  { id: 'u-wind', name: 'Ramalan Angin', cost: 60, blurb: 'Prakiraan angin muson terlihat di HUD.' },
  { id: 'u-budget', name: 'Anggaran Desa', cost: 110, blurb: '+40 koin untuk setiap kontrak baru.' },
  { id: 'u-repair', name: 'Bengkel Apung', cost: 140, blurb: 'Perbaiki satu balok patah saat berjalan (tombol R).' },
];

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) ?? null;
}

/** 20 feats the season log hands out for notable builds. */
export const FEATS = [
  { id: 'f-first-bridge', name: 'Jembatan Pertama', blurb: 'Selesaikan kontrak 1.' },
  { id: 'f-no-break', name: 'Tanpa Satu Pun Patah', blurb: 'Selesaikan kontrak tanpa balok patah.' },
  { id: 'f-cheap', name: 'Hemat Desa', blurb: 'Selesaikan kontrak dengan sisa anggaran ≥50%.' },
  { id: 'f-tall-tower', name: 'Menara 200', blurb: 'Bangun menara setinggi 200 piksel.' },
  { id: 'f-rocket', name: 'Roket ke Mercusuar', blurb: 'Roket mencapai zona suar.' },
  { id: 'f-storm', name: 'Penakluk Badai', blurb: 'Bertahan 25 detik dalam badai penuh.' },
  { id: 'f-three-crates', name: 'Konvoi Tiga Peti', blurb: 'Kirim 3 peti sekaligus tanpa jatuh.' },
  { id: 'f-balloon', name: 'Pengintai Langit', blurb: 'Balon bertahan 15 detik di ketinggian.' },
  { id: 'f-sail', name: 'Pelaut Muson', blurb: 'Kapal layar sampai tanpa terbalik.' },
  { id: 'f-steel', name: 'Baja Nusantara', blurb: 'Bangun dengan 20 balok baja dalam satu kontrak.' },
  { id: 'f-piston', name: 'Mesin Piston', blurb: 'Kendaraan piston bergerak 300 piksel.' },
  { id: 'f-rope-only', name: 'Hanya Tali', blurb: 'Selesaikan kontrak hanya dengan tali dan jangkar.' },
  { id: 'f-fast', name: 'Secepat Kilat', blurb: 'Selesaikan kontrak dalam 30 detik.' },
  { id: 'f-all-islands', name: 'Tujuh Pulau', blurb: 'Bangun di ketujuh pulau.' },
  { id: 'f-grand-bridge', name: 'Jembatan Nusantara', blurb: 'Selesaikan kontrak 17.' },
  { id: 'f-century', name: 'Badai Abad Ini', blurb: 'Selesaikan kontrak 18.' },
  { id: 'f-sandbox', name: 'Bebas Berkarya', blurb: 'Bangun 100 bagian di mode bebas.' },
  { id: 'f-collapse', name: 'Runtuh Indah', blurb: 'Saksikan 10 balok patah dalam satu runtuhan.' },
  { id: 'f-rich', name: 'Lumbung Desa', blurb: 'Kumpulkan 1.000 koin.' },
  { id: 'f-perfect', name: 'Tanpa Cela', blurb: 'Selesaikan 5 kontrak tanpa satu pun balok patah.' },
];

export function featById(id) {
  return FEATS.find((f) => f.id === id) ?? null;
}
