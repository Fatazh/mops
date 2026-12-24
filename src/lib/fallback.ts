import type { InvitationRecord, WishRecord } from './types';

export const DEFAULT_INVITATION: InvitationRecord = {
  id: 'demo_putri_majid',
  slug: 'putri_majid',
  couple_short: 'Putri & Majid',
  wedding_date: '2027-08-14T08:00:00+07:00',
  date_label_long: 'Sabtu, 14 Agustus 2027',
  date_label_short: '14.08.27',
  city_pair: 'Lampung & Tegal',
  opening_quote:
    'Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu merasa tenteram di sampingnya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.',
  opening_cite: 'QS. Ar-Rum: 21',
  hero_photo: '',
  couple_photo: '',
  detail_photo: '',
  bride_name: 'Putri Maharani, S.Ds.',
  bride_parents: 'Putri kedua dari Bapak H. Hendra Gunawan & Ibu Hj. Ratna Dewi',
  bride_ig: 'putrimaharani',
  groom_name: 'Majid Pratama, S.Kom.',
  groom_parents: 'Putra pertama dari Bapak Drs. Bambang Wijaya & Ibu Sri Wahyuni',
  groom_ig: 'majidpratama',
  events: [
    {
      id: 'akad-nikah',
      tag: 'Prosesi Pertama',
      title: 'Akad Nikah',
      date: 'Sabtu, 14 Agustus 2027',
      time: '08.00 – 10.00 WIB',
      venue: 'Balai Adat Sai Bumi',
      address: 'Jl. Contoh No. 18, Bandar Lampung',
      startUtc: '20270814T010000Z',
      endUtc: '20270814T030000Z',
      mapsUrl: 'https://maps.google.com/?q=Bandar+Lampung',
    },
    {
      id: 'resepsi',
      tag: 'Silaturahmi',
      title: 'Resepsi & Ramah Tamah',
      date: 'Sabtu, 14 Agustus 2027',
      time: '11.00 – 14.30 WIB',
      venue: 'Taman Balai Adat Sai Bumi',
      address: 'Jl. Contoh No. 18, Bandar Lampung',
      startUtc: '20270814T040000Z',
      endUtc: '20270814T073000Z',
      mapsUrl: 'https://maps.google.com/?q=Bandar+Lampung',
    },
  ],
  story: [
    {
      year: '2021',
      title: 'Pertemuan di Serambi Kota',
      text: 'Berawal dari diskusi kecil tentang arsitektur kayu dan tipografi nusantara sambil moci di dekat Alun-Alun Tegal, obrolan sore itu tumbuh menjadi persahabatan yang hangat.',
    },
    {
      year: '2024',
      title: 'Langkah Pulang yang Sama',
      text: 'Jarak Lampung dan Tegal mengajarkan arti jeda, sabar, dan pulang. Setiap pertemuan keluarga mempertemukan adat Lampung yang agung dengan keramahan Tegal yang apa adanya.',
    },
    {
      year: '2026',
      title: 'Khidmat Khitbah',
      text: 'Di bawah langit senja Lampung, kedua keluarga duduk bersila dalam satu doa, menyatukan niat baik menuju ikatan yang sakinah, mawaddah, dan warahmah.',
    },
    {
      year: '2027',
      title: 'Akad di Balai Adat',
      text: 'InsyaAllah pada Sabtu, 14 Agustus 2027, kami mengucap janji suci dan mengundang keluarga serta sahabat untuk melangitkan doa terbaik.',
    },
  ],
  is_published: true,
};

export const DEFAULT_WISHES: WishRecord[] = [
  {
    id: 'demo_w1',
    invitation: 'demo_putri_majid',
    sender_name: 'Keluarga Besar Bapak Suryadi',
    message:
      'Selamat menempuh hidup baru, Putri dan Majid. Semoga senantiasa sakinah, mawaddah, warahmah serta diberkahi keturunan yang sholeh dan sholehah.',
    created: '2027-07-10T08:15:00.000Z',
  },
  {
    id: 'demo_w2',
    invitation: 'demo_putri_majid',
    sender_name: 'Nadia Kusuma',
    message:
      'Barakallahu lakuma wa baraka alaikuma. Ikut berbahagia melihat perjalanan kalian dari Tegal sampai pelaminan. Doa terbaik selalu untuk rumah barunya.',
    created: '2027-07-12T13:42:00.000Z',
  },
  {
    id: 'demo_w3',
    invitation: 'demo_putri_majid',
    sender_name: 'Raka & Dinda',
    message:
      'Ndherek mangayubagya, mugi dados keluarga ingkang tansah pinaringan berkah, tentrem, lan langgeng ngantos kaken-ninen.',
    created: '2027-07-14T18:05:00.000Z',
  },
];
