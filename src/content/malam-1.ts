import { clock } from '../core/time.ts';
import type { NightSpec } from '../core/night.ts';

/** Malam uji M1. Jebakannya: kereta ke arah yang salah datang lebih dulu. */
export const MALAM_1: NightSpec = {
  start: 'Kita',
  home: 'Hoshi',
  startTime: clock('23:46') + 30,
  line: ['Hana', 'Kita', 'Hoshi'],
  services: [
    { platform: 1, stops: ['Hoshi', 'Kita', 'Hana'], departures: [clock('23:46'), clock('23:57')] },
    { platform: 2, stops: ['Hana', 'Kita', 'Hoshi'], departures: [clock('23:49'), clock('24:00')] },
  ],
};
