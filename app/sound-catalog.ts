import { AudioLines, Bird, CloudRain, Flame, Waves } from 'lucide-react';

export const soundList = [
  { id: 'rain', file: 'rain', name: { tr: 'Yağmur', en: 'Rain' }, detail: { tr: 'Gerçek yağmur kaydı · stereo', en: 'Real rain recording · stereo' }, icon: CloudRain },
  { id: 'fire', file: 'fireplace', name: { tr: 'Şömine', en: 'Fireplace' }, detail: { tr: 'Gerçek ateş çıtırtıları', en: 'Real crackling fire' }, icon: Flame },
  { id: 'waves', file: 'waves', name: { tr: 'Dalgalar', en: 'Waves' }, detail: { tr: 'Kalundborg kıyısından · stereo', en: 'From the Kalundborg coast · stereo' }, icon: Waves },
  { id: 'birds', file: 'birds', name: { tr: 'Kuşlar', en: 'Birds' }, detail: { tr: 'Doğadan bir sabah kaydı', en: 'A morning recording from nature' }, icon: Bird },
  { id: 'pink', file: 'pink-noise', name: { tr: 'Pembe gürültü', en: 'Pink noise' }, detail: { tr: '1/f spektrum · oktav başına eşit güç', en: '1/f spectrum · equal power per octave' }, icon: AudioLines },
  { id: 'white', file: 'white-noise', name: { tr: 'Beyaz gürültü', en: 'White noise' }, detail: { tr: 'Düz güç spektrumu · geniş bant', en: 'Flat power spectrum · broadband' }, icon: AudioLines },
];

export const emptyVolumes = Object.fromEntries(soundList.map(s => [s.id, 0]));
