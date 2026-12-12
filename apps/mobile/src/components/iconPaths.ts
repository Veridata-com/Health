/** Icon outlines on a 24 point grid, shared by the phone and web icons. */
export const PATHS = {
  today: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
  estimate: 'M3 5C8 5 9 6 11 10C13 14 15 19 21 19M3 21H21',
  improve: 'M4 18L10 12L14 15L20 7M15 7H20V12',
  causes: 'M4 6H20M4 12H15M4 18H10',
  progress: 'M5 20V13M10 20V8M15 20V11M20 20V4',
  settings: 'M4 7H14M18 7H20M4 17H6M10 17H20M16 4V10M8 14V20',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2H4.5ZM10 21h4',
  shield: 'M12 3L20 6V12C20 16.5 16.5 20 12 21C7.5 20 4 16.5 4 12V6Z',
  chevron: 'M9 5L16 12L9 19',
  check: 'M5 12.5L10 17L19 7',
  close: 'M6 6L18 18M18 6L6 18',
  back: 'M15 5L8 12L15 19',
  arrow: 'M4 12H19M13 6L19 12L13 18',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  flame: 'M12 21c-3.9 0-6.5-2.6-6.5-6.2c0-3.4 2.6-5.6 4.2-8.8c.6 2.1 1.7 3.3 3.1 3.9c.4-1.7 1.1-3.2 2.2-4.4c2 2.6 3.5 5.6 3.5 9.1C18.5 18.4 15.9 21 12 21Z',
} as const;

export type IconName = keyof typeof PATHS;
