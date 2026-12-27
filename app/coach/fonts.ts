import { Barlow, Barlow_Condensed } from 'next/font/google';

/** RunCoach type: Barlow for reading, Barlow Condensed for headings and big numbers. */
export const barlow = Barlow({ variable: '--font-barlow', subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap' });
export const barlowCondensed = Barlow_Condensed({ variable: '--font-barlow-condensed', subsets: ['latin'], weight: ['600'], display: 'swap' });
