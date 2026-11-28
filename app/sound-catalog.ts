import { AudioLines, Bird, CloudRain, Flame, Waves } from 'lucide-react';

export const soundList = [
  { id: 'rain', file: 'rain', name: 'Yağmur', detail: 'Gerçek yağmur kaydı · stereo', icon: CloudRain },
  { id: 'fire', file: 'fireplace', name: 'Şömine', detail: 'Gerçek ateş çıtırtıları', icon: Flame },
  { id: 'waves', file: 'waves', name: 'Dalgalar', detail: 'Kalundborg kıyısından · stereo', icon: Waves },
  { id: 'birds', file: 'birds', name: 'Kuşlar', detail: 'Doğadan bir sabah kaydı', icon: Bird },
  { id: 'pink', file: 'pink-noise', name: 'Pembe gürültü', detail: '1/f spektrum · oktav başına eşit güç', icon: AudioLines },
  { id: 'white', file: 'white-noise', name: 'Beyaz gürültü', detail: 'Düz güç spektrumu · geniş bant', icon: AudioLines },
];

export const emptyVolumes = Object.fromEntries(soundList.map(s => [s.id, 0]));
