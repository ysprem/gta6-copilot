export type TrophyGrade = 'Platinum' | 'Gold' | 'Silver' | 'Bronze';

export type TrophyGroup =
  | 'Watch-Out & Partner'
  | 'Crime & Money'
  | 'Activities & Combat'
  | 'Side Strands'
  | 'Story';

export interface Ps5Trophy {
  id: string;
  name: string;
  grade: TrophyGrade;
  group: TrophyGroup;
  description: string;
  tip: string;
  chapterHint?: string;
  isHidden?: boolean;
  isWatchOut?: boolean;
}

/**
 * Verified PS5 Trophy Roadmap for Grand Theft Auto VI
 * (55 total trophies: 1 Platinum, 2 Gold, 6 Silver, 46 Bronze — 100% single-player, 0 online).
 */
export const PS5_TROPHIES: Ps5Trophy[] = [
  // Platinum & Gold
  {
    id: 'tr_platinum',
    name: 'Vice Got a Price!',
    grade: 'Platinum',
    group: 'Watch-Out & Partner',
    description: 'Congratulations! You’re a Leonida Legend. Earn all other 54 PS5 trophies.',
    tip: 'Zero online trophies, zero difficulty trophies. NEVER enable cheat codes on your Platinum save—cheats disable trophies and saving.',
  },
  {
    id: 'tr_long_road',
    name: 'A Long Road',
    grade: 'Gold',
    group: 'Activities & Combat',
    description: 'Attain 100% Completion in GTA 6.',
    tip: 'Biggest Platinum time sink (~100h of the 200h roadmap): covers story, 8 Strangers & Freaks strands, 39 Gang Ops, 8 Bank Vaults, 70/80 challenges, 200/277 vehicles, and collectibles.',
  },
  {
    id: 'tr_finale',
    name: 'You Gotta Know When to Get Off',
    grade: 'Gold',
    group: 'Story',
    description: 'Complete the final story mission in Chapter 5.',
    tip: 'Unlocks on any ending—you do not need multiple endings for the Platinum.',
    chapterHint: 'Chapter 5',
    isHidden: true,
  },

  // Watch-Out & Partner Trophies (Jason + Lucia)
  {
    id: 'tr_pma',
    name: 'Positive Mental Attitude',
    grade: 'Bronze',
    group: 'Watch-Out & Partner',
    description: 'Meditate at every meditation spot across Leonida.',
    tip: 'WATCH-OUT: Do Lucia’s balcony meditation at Jason’s house in Chapter 1 (right after “Down to Earth”) and keep a Ch. 1 manual save. Meditating with both characters together speeds up spots!',
    chapterHint: 'Chapter 1 Watch-Out',
    isWatchOut: true,
  },
  {
    id: 'tr_hot_together',
    name: 'Hot Together',
    grade: 'Bronze',
    group: 'Watch-Out & Partner',
    description: 'Lose a 4-star Wanted Level with your partner and escape the heat.',
    tip: 'Available from Chapter 2 onward. Bank vault robberies automatically trigger 4 stars—escape completely out of the red heat zone, not just the flashing search cones.',
    chapterHint: 'Chapter 2+',
  },
  {
    id: 'tr_retail_therapy',
    name: 'Retail Therapy',
    grade: 'Bronze',
    group: 'Watch-Out & Partner',
    description: 'Rob 3 shops back-to-back with your partner without losing your Wanted Level.',
    tip: 'Chain 3 nearby corner stores quickly in a fast car with your partner riding shotgun—if your stars fade between shops, the chain resets. Wait ~30s after shop #3 for the trophy to pop.',
    chapterHint: 'Chapter 2+',
  },
  {
    id: 'tr_personal_best',
    name: 'Personal Best',
    grade: 'Bronze',
    group: 'Watch-Out & Partner',
    description: 'Max out Strength for both Jason and Lucia.',
    tip: 'Bring your partner along when hitting the gym—both characters train simultaneously, cutting the grind in half!',
    chapterHint: 'Chapter 2+',
  },

  // Silver Trophies
  {
    id: 'tr_cunning_stunts',
    name: 'Cunning Stunts',
    grade: 'Silver',
    group: 'Activities & Combat',
    description: 'Complete 250 Stunts across Leonida.',
    tip: 'Hit ramps across Vice City rooftops, Keys bridges, Port Gellhorn docks, and Kalaga ridges on a nimble motorcycle for fast retries.',
  },
  {
    id: 'tr_shootist',
    name: 'The Shootist',
    grade: 'Silver',
    group: 'Activities & Combat',
    description: 'Earn a Gold Medal in all Shooting Range challenges (42 total).',
    tip: 'Upgrade weapon handling/extended mags first so reload downtime never breaks your accuracy multiplier.',
  },
  {
    id: 'tr_strangers',
    name: 'Strangers & Freaks',
    grade: 'Silver',
    group: 'Side Strands',
    description: 'Complete 8 multi-part Strangers & Freaks mission strands across Leonida.',
    tip: 'Non-hourglass Strangers & Freaks stay open post-game, though doing Yago’s Chapter 3 street race early gives you an extra smooth strand.',
  },
  {
    id: 'tr_deck',
    name: 'Don’t Touch My Deck',
    grade: 'Silver',
    group: 'Activities & Combat',
    description: 'Complete 3 Collectible Card sets.',
    tip: 'Grab the Starlet Motel cards in Chapter 2 and safehouse cards as you progress so you have fewer left in post-game.',
  },
  {
    id: 'tr_wainker',
    name: 'You WAiNKer!',
    grade: 'Silver',
    group: 'Activities & Combat',
    description: 'WAiNK It at 100 locations across Leonida.',
    tip: 'Make a habit of snapping landmarks whenever you enter a new district so you naturally clear 60+ during the campaign.',
  },
  {
    id: 'tr_max_withdrawal',
    name: 'Maximum Withdrawal',
    grade: 'Silver',
    group: 'Crime & Money',
    description: 'Rob 5 Bank Vaults and escape.',
    tip: 'Bring your partner along to knock out “Hot Together” (4-star escape) at the same time as your first bank vault job!',
  },

  // Crime & Money Bronze
  {
    id: 'tr_sneakthief',
    name: 'Sneakthief',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Rob a jewelry store without being detected.',
    tip: 'Scout cameras first, disable alarms, and use suppressed weapons or stealth takedowns only.',
  },
  {
    id: 'tr_blitz_play',
    name: 'A Classic Blitz Play',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Rob an Armored Truck and escape.',
    tip: 'Block the truck at a red light or ambush it on a side road, blow the rear doors, grab the loot, and cut into an alley.',
  },
  {
    id: 'tr_pest_control',
    name: 'Pest Control',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Rob an Illegal Operation belonging to each of the 9 gangs.',
    tip: 'Counts toward the 39 Gang Operations needed for 100% completion—clear ones in each territory as you unlock regions.',
  },
  {
    id: 'tr_dime_dollar',
    name: 'Dime on the Dollar',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Earn $250,000 laundering Marked Bills through your contacts.',
    tip: 'Save marked bills from bank vaults and gang stashes and launder them consistently through contacts.',
  },
  {
    id: 'tr_little_boxes',
    name: 'Little Boxes',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Purchase all 8 garage properties.',
    tip: 'Tip: Completing the Chapter 3 1010 Murals and safehouse laptop secrets unlocks free garages, saving serious cash!',
  },
  {
    id: 'tr_treat_yo_self',
    name: 'Treat Yo Self',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Spend $100,000 across all shops.',
    tip: 'Naturally pops while buying weapon upgrades, outfits, and vehicle mods—easy to finish in Chapter 3+.',
  },
  {
    id: 'tr_scooter_bros',
    name: 'On the Spot',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Register 10 vehicles in the Scooter Bros app.',
    tip: 'Register stolen or bought rides as soon as you unlock garages.',
  },
  {
    id: 'tr_whip_it',
    name: 'Whip It Good',
    grade: 'Bronze',
    group: 'Crime & Money',
    description: 'Discover 100 unique vehicles across land, sea, and air.',
    tip: 'Hop briefly into every unique boat, utility truck, bike, and helicopter you pass—you need 200 for 100% completion anyway.',
  },

  // Activities & Combat Bronze
  {
    id: 'tr_gunslinger',
    name: 'Gunslinger',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Take down 5 enemies in a single use of Combat Focus.',
    tip: 'Pop Combat Focus during a crowded gang hideout raid with a high-capacity rifle or SMG and chain headshots.',
  },
  {
    id: 'tr_ten_pin',
    name: 'Ten Pin',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Bowl ’em over with a melee drive-by.',
    tip: 'Hop on a motorcycle, equip a melee weapon, and swing at a target while riding past.',
  },
  {
    id: 'tr_master_none',
    name: 'Master of None',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Try each of the 9 activity types once.',
    tip: 'Knock out bowling, fishing, arcade, drone race, gym, shooting range, and local sports as you explore.',
  },
  {
    id: 'tr_top_fun',
    name: 'Top Fun',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Win a Top Fun Drone Race at every location (14 total).',
    tip: 'Smooth throttle control through tight gate turns beats boosting blindly into walls.',
  },
  {
    id: 'tr_earn_cash',
    name: 'Earn Cash, Not Kudos',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Win 20 different races.',
    tip: 'Start with Vice City street races in Chapter 3 (which also introduces Yago!).',
  },
  {
    id: 'tr_fishing',
    name: 'Baited My Tackle',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Beat Cal in a fishing challenge.',
    tip: 'Watch line tension on big pulls—let the fish tire out before reeling aggressively.',
  },
  {
    id: 'tr_arcade',
    name: 'Stick Fiddler',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Complete any of the four in-game arcade games.',
    tip: 'Find an arcade cabinet at boardwalk bars or lounges; any single game completion pops it.',
  },
  {
    id: 'tr_one_last_thing',
    name: 'One Last Thing',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Complete 50 Challenges.',
    tip: 'You need 70 of 80 for 100% completion, so keep an eye on active combat/driving challenges as you play.',
  },
  {
    id: 'tr_goodtime_state',
    name: 'The Goodtime State',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Explore all of Leonida.',
    tip: 'Grab a helicopter once Vice City opens in Chapter 3 to sweep remaining fogged coastal and rural edges.',
  },
  {
    id: 'tr_capital_offense',
    name: 'Capital Offense',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Smash your way out of a vehicle showroom in classic style.',
    tip: 'Walk into a luxury car dealership, hop in a display supercar, and floor it straight through the front glass!',
  },
  {
    id: 'tr_bowling',
    name: 'Let’s Go Bowling',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Follow-through at the Kolt & Associates’ bowling alley.',
    tip: 'Fun quick bronze—visit the Kolt & Associates alley for a quick game.',
  },
  {
    id: 'tr_in_beginning',
    name: 'In The Beginning…',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Enjoy a cocktail with a view on Ocean Beach.',
    tip: 'Easy quick bronze once Ocean Beach opens—grab a drink at a beachfront patio.',
  },
  {
    id: 'tr_vcia',
    name: 'Catch Me If You Can',
    grade: 'Bronze',
    group: 'Activities & Combat',
    description: 'Make an unscheduled departure at VCIA.',
    tip: 'Breach the Vice City International Airport tarmac, steal a jet, and take off cleanly before police block the runway.',
  },

  // Side Character Strands
  {
    id: 'tr_andy',
    name: 'Road to Rehabilitation',
    grade: 'Bronze',
    group: 'Side Strands',
    description: 'Complete the final mission for Andy.',
    tip: 'Part of the Strangers & Freaks strands across Leonida.',
  },
  {
    id: 'tr_kenton',
    name: 'This Was No Boat Accident',
    grade: 'Bronze',
    group: 'Side Strands',
    description: 'Complete the final mission for Kenton.',
    tip: 'Coastal stranger strand—complete all stages to pop the trophy.',
  },
  {
    id: 'tr_billy',
    name: 'The Lone Rider',
    grade: 'Bronze',
    group: 'Side Strands',
    description: 'Complete the final mission for Billy.',
    tip: 'Track Billy’s side quest markers as new regions unlock.',
  },
  {
    id: 'tr_randy',
    name: 'Supply & Demand',
    grade: 'Bronze',
    group: 'Side Strands',
    description: 'Complete the final mission for Randy.',
    tip: 'Follow up on Randy’s vehicle/supply side jobs starting in Chapter 3.',
  },
  {
    id: 'tr_bret',
    name: 'Fair Game',
    grade: 'Bronze',
    group: 'Side Strands',
    description: 'Hunt a unique animal for Bret.',
    tip: 'Bring a scoped rifle or bow for a clean hunting takedown in the wilds.',
  },

  // Story Trophies (hidden by default to prevent spoilers)
  {
    id: 'tr_ch1_start',
    name: 'Just Like Paradise',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete “Gone Fishing” in Chapter 1.',
    tip: 'Automatic story trophy.',
    chapterHint: 'Chapter 1',
    isHidden: true,
  },
  {
    id: 'tr_ch1_done',
    name: 'Paradise Lost',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete Chapter 1.',
    tip: 'Check the Chapter 1 Must-Do list before starting Tourist Trap!',
    chapterHint: 'Chapter 1',
    isHidden: true,
  },
  {
    id: 'tr_trust',
    name: 'Trust',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete “Breakfast Run” in Chapter 2.',
    tip: 'Automatic story trophy.',
    chapterHint: 'Chapter 2',
    isHidden: true,
  },
  {
    id: 'tr_break_bank',
    name: 'Break the Bank',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete “The Cartel Heist” in Chapter 3.',
    tip: 'Check the Chapter 3 Must-Do list first—The Cartel Heist is a major Point of No Return!',
    chapterHint: 'Chapter 3',
    isHidden: true,
  },
  {
    id: 'tr_family_matters',
    name: 'Family Matters',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete “Child’s Play” in Chapter 4.',
    tip: 'Automatic story trophy.',
    chapterHint: 'Chapter 4',
    isHidden: true,
  },
  {
    id: 'tr_hijacked',
    name: 'Hi-Jacked',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete “VCIA Takedown” in Chapter 4.',
    tip: 'Automatic story trophy.',
    chapterHint: 'Chapter 4',
    isHidden: true,
  },
  {
    id: 'tr_top_world',
    name: 'Top of the World, Ma',
    grade: 'Bronze',
    group: 'Story',
    description: 'Complete Chapter 4.',
    tip: 'Finish Chapter 4 missables before starting “Sunset”.',
    chapterHint: 'Chapter 4',
    isHidden: true,
  },
];
