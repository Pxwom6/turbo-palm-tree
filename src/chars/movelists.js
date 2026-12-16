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
  rivet: {
    style: 'Zoner and builder. Controls space with gadgets, swats with a long wrench, struggles against rushdown.',
    mechanic: 'SCRAP meter: gadgets cost scrap. It refills slowly, and every wrench hit refunds a chunk. Too little scrap and the gadget fizzles.',
    specials: [
      ['SPECIAL', 'Rivet Gun', 'Three fast rivets with light flinch. Cheap.'],
      ['SIDE+SPECIAL', 'Buzz Drone', 'A hovering drone that zaps nearby foes. Press again to sic it on them.'],
      ['UP+SPECIAL', 'Gyro Lift', 'Steady, steerable propeller climb with a rotor on top. Free.'],
      ['DOWN+SPECIAL', 'Sentry', 'Builds a turret that fires along the ground. Press again beside it to kick it into an explosion. In the air: a mine.'],
    ],
  },
  sable: {
    style: 'Rushdown speedster. Tiny frame data, wall jumps, low damage per hit; wins with combos and edge-guards.',
    mechanic: 'SHADOW DECOY: leave an after-image, then swap places with it. Foes who strike the decoy are slowed by its smoke.',
    specials: [
      ['SPECIAL', 'Bell Shuriken', 'A quick spinning star; angles downward in the air.'],
      ['SIDE+SPECIAL', 'Pounce', 'A low leap. On hit she springs off the victim and can act at once.'],
      ['UP+SPECIAL', 'Sky Scratch', 'An instant claw dash in any of eight directions.'],
      ['DOWN+SPECIAL', 'Shadow Decoy', 'Place a decoy; press again to swap with it.'],
    ],
  },
  vesper: {
    style: 'Floaty aerial trickster with five jumps. Light hits, superb off-stage game, but she is launched early.',
    mechanic: 'HEX MARK: brand a foe with a moon sigil, pile on damage, then detonate it from anywhere. The more you dealt, the bigger the blast.',
    specials: [
      ['SPECIAL', 'Lullaby Dust', 'A lingering moondust cloud that chips and slows.'],
      ['SIDE+SPECIAL', 'Flutter Dive', 'A steerable swoop. On hit she flutters back and can act again.'],
      ['UP+SPECIAL', 'Moonrise', 'Dissolves into moths and reappears in any of eight directions.'],
      ['DOWN+SPECIAL', 'Hex Mark', 'Brand a foe at close range; press again to detonate the mark.'],
    ],
  },
  mossback: {
    style: 'Super-heavy bruiser. Slow, enormous, armoured swings with great reach; hard to launch, easy to outrun.',
    mechanic: 'CORE HEAT: taking damage stokes his core. When the meter is full his next strong attack erupts in fire for about 30% more damage and launch.',
    specials: [
      ['SPECIAL', 'Boulder Heave', 'Tears up a rock and lobs it. It bounces once, then shatters.'],
      ['SIDE+SPECIAL', 'Landslide', 'A fully armoured shoulder charge. Huge launch, long recovery.'],
      ['UP+SPECIAL', 'Upheaval', 'A stone pillar erupts beneath him and throws him skyward.'],
      ['DOWN+SPECIAL', 'Tremor', 'A stomp that sends shockwaves along the floor both ways. In the air: a plummeting stomp.'],
    ],
  },
  oso: {
    style: 'Grappler. Slow and heavy, short reach, but the best grab in the game and throws that end stocks.',
    mechanic: 'CROWD HYPE: grabs, throws, taunts and hits soaked up by Flex fill the meter. When it is full, his next throw is a Showstopper with 35% more damage and launch.',
    specials: [
      ['SPECIAL', 'Bear Hug', 'An armoured lunging grab: two squeezes, then a suplex behind him.'],
      ['SIDE+SPECIAL', 'Lariat Express', 'An armoured charging clothesline with a big sideways launch.'],
      ['UP+SPECIAL', 'Top-Rope Dive', 'A high leap, then a crashing body press with a landing shockwave.'],
      ['DOWN+SPECIAL', 'Flex', 'A pose that shrugs off weaker hits and builds Hype, ending in a double-biceps burst.'],
    ],
  },
  pip: {
    style: 'Small, slippery brawler. Slides everywhere, hits hard for his size, and has to get inside longer weapons.',
    mechanic: 'CHILL: every ice hit adds a stack to that foe. At three stacks the next ice hit freezes them solid. Stacks melt after six seconds.',
    specials: [
      ['SPECIAL', 'Snowball', 'Hold to pack it bigger, release to lob it. Three sizes.'],
      ['SIDE+SPECIAL', 'Belly Rocket', 'A long belly slide that can be cancelled into a jump or attack.'],
      ['UP+SPECIAL', 'Ice Rocket', 'Rides a steerable icicle upward; it shatters at the top.'],
      ['DOWN+SPECIAL', 'Cold Snap', 'A frosty burst worth two chill stacks. In the air: Icicle Drop, a plunging spike.'],
    ],
  },
  dusty: {
    style: 'Mid-range gunslinger. Strong pokes, an armoured ball form, and a revolver that must be managed.',
    mechanic: 'SIX CHAMBERS: every shot spends a round, and the sixth is a Deadeye slug that can end a stock. Only Reload Roll refills the cylinder.',
    specials: [
      ['SPECIAL', 'Quickdraw', 'A quick cork shot. Press again to fan the hammer. The last round is the Deadeye.'],
      ['SIDE+SPECIAL', 'Tumble', 'Curls into an armoured ball and rolls through foes; bounces off shields.'],
      ['UP+SPECIAL', 'Blast Hop', 'Drops dynamite and rides the bang upward inside his shell.'],
      ['DOWN+SPECIAL', 'Reload Roll', 'An evasive roll that refills all six chambers if it finishes.'],
    ],
  },
  thistle: {
    style: 'Trapper. Long, slow whip attacks with a sweet spot at the tip, and a garden that makes the ground dangerous.',
    mechanic: 'THE GARDEN: planted seeds grow into snapvines that root and poison the first foe to touch them. Two at a time; Full Bloom detonates them all.',
    specials: [
      ['SPECIAL', 'Seed Spit', 'Lobs a seed that plants where it lands. Hold a direction to aim.'],
      ['SIDE+SPECIAL', 'Vine Lash', 'A very long whip crack, strongest at the tip. In the air it tethers to ledges.'],
      ['UP+SPECIAL', 'Dandelion Drift', 'A long, slow, steerable float. Hold down to drop out early.'],
      ['DOWN+SPECIAL', 'Full Bloom', 'Every planted seed bursts into thorns. With none planted: a poison pollen puff.'],
    ],
  },
  zeph: {
    style: 'Spacing and aerial control. Tall, floaty, three jumps and a very long staff; light, and uncomfortable under pressure.',
    mechanic: 'GALE: hold Still Water to gather up to three wind pips. Each special spends pips to become stronger. A hard launch blows one away.',
    specials: [
      ['SPECIAL', 'Gust Palm', 'A rolling gust that shoves foes back. With a pip: Thunderclap, a fast lightning bolt.'],
      ['SIDE+SPECIAL', 'Crane Dive', 'A flying kick. With a pip it goes farther and ends in a wind burst.'],
      ['UP+SPECIAL', 'Updraft', 'A whirlwind carries him up. Every pip spent adds height.'],
      ['DOWN+SPECIAL', 'Still Water', 'Hold to meditate and gather pips. In the air: a plunging staff spike.'],
    ],
  },
  marrow: {
    style: 'Mid-range brawler with tethers. Wide cutlass arcs, a huge anchor swing, and strong play around the ledge.',
    mechanic: 'LOOSE SKULL: throw your own head. It hops after foes and bites, and can be recalled through anything. While it is out, your strong attacks lose their sweet spot.',
    specials: [
      ['SPECIAL', 'Skull Toss', 'Lob the skull; press again to call it straight back, hitting on the way.'],
      ['SIDE+SPECIAL', 'Anchor Hook', 'Hooks a foe at the tip and drags them in. In the air it reels you to a ledge.'],
      ['UP+SPECIAL', 'Powder Keg', 'Rides a keg blast upward. Costs 3% of your own damage.'],
      ['DOWN+SPECIAL', 'Dead Man\'s Tide', 'A ghost wave rolls along the floor both ways. In the air: a diving plunge.'],
    ],
  },
  lumen: {
    style: 'Orbital mage. Long, slow pole strikes with a glowing sweet spot; dangerous with wisps stocked, ordinary without.',
    mechanic: 'WISPS: conjure up to three wisps that orbit you, burn foes on contact and snuff out enemy projectiles. Your other specials spend them.',
    specials: [
      ['SPECIAL', 'Kindle', 'Light a wisp. At three, flare them into a wider orbit instead.'],
      ['SIDE+SPECIAL', 'Flare', 'Launch every wisp as a homing bolt. With none: a short spark.'],
      ['UP+SPECIAL', 'Beamstep', 'Zip as a streak of light in any of eight directions.'],
      ['DOWN+SPECIAL', 'Dazzle', 'A flash that reflects projectiles and stuns. More wisps: bigger, longer; at three it launches.'],
    ],
  },
};
