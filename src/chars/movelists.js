// Short, player-facing move lists for the HOW TO PLAY fighter guide.
// Kept separate from the character files so the guide text can be edited
// without touching gameplay data.
export const MOVELISTS = {
  brann: {
    style: 'All-rounder. Honest sword reach, solid kill power, a counter for reckless foes.',
    mechanic: 'None — Brann is the baseline every other fighter is measured against.',
    specials: [
      ['SPECIAL', 'Cinder Wave', 'A crescent of flame flies forward.'],
      ['SIDE+SPECIAL', 'Flash Lunge', 'A burning dash; also crosses gaps in the air.'],
      ['UP+SPECIAL', 'Rising Ember', 'Spinning ascent that drags foes up and launches at the top.'],
      ['DOWN+SPECIAL', 'Kindle Guard', 'Parry stance. Get hit during it and Brann answers with a heavier cut.'],
    ],
  },
};
