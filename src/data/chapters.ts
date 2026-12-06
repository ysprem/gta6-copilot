export interface ChapterMissable {
  id: string;
  title: string;
  tag: 'MUST DO' | 'MISSABLE WEAPON' | 'SIDE QUEST' | 'FREE LOOT' | 'TROPHY WATCH';
  when: string;
  detail: string;
  whatYouLose: string;
  copilotPrompt: string;
}

export interface ChapterGuide {
  number: number;
  title: string;
  missionCount: string;
  pointOfNoReturn: string;
  ponrWarning: string;
  quickTip: string;
  missables: ChapterMissable[];
  guideSearchQuery: string;
}

export const CHAPTER_GUIDES: ChapterGuide[] = [
  {
    number: 1,
    title: 'Just Like Paradise',
    missionCount: '22 missions',
    pointOfNoReturn: 'Tourist Trap',
    ponrWarning:
      'Starting “Tourist Trap” wipes your pocket cash and BuckMe checking account, and locks out the Chapter 1 safehouse, Jason’s starting car, and Shirley’s errands. Drop a manual save first (GTA 6 has no mission replay!).',
    quickTip:
      'Move cash into Family Savings (up to $5,000 carries over!) or spend it on weapons before launching Tourist Trap—your weapons and relationship level carry into Chapter 2.',
    guideSearchQuery: 'GTA 6 Chapter 1 missables Tourist Trap guide',
    missables: [
      {
        id: 'ch1_meditation',
        title: 'Lucia’s Balcony Meditation',
        tag: 'TROPHY WATCH',
        when: 'Morning after “Down to Earth” (at Jason’s house)',
        detail:
          'Complete the balcony meditation spot with Lucia right after “Down to Earth”. Keep a Chapter 1 manual save until the Positive Mental Attitude PS5 trophy pops.',
        whatYouLose: 'Disappears permanently after Chapter 1 (only possible missable trophy risk).',
        copilotPrompt: 'How do I trigger Lucia’s balcony meditation in Chapter 1 for Positive Mental Attitude?',
      },
      {
        id: 'ch1_shirley',
        title: 'Finish Shirley’s Errands',
        tag: 'SIDE QUEST',
        when: 'Before starting “Tourist Trap”',
        detail:
          'Complete all of Shirley’s optional Chapter 1 errands before progressing past the point of no return.',
        whatYouLose: 'Shirley’s errands lock permanently once Chapter 1 wraps up.',
        copilotPrompt: 'Where do I find and finish all of Shirley’s errands in GTA 6 Chapter 1?',
      },
      {
        id: 'ch1_stash',
        title: 'Bank $5,000 in Family Savings & Spend Extra Cash',
        tag: 'MUST DO',
        when: 'Right before “Tourist Trap”',
        detail:
          'Deposit up to $5,000 into Family Savings and buy gear/weapons with leftover cash—weapons carry over, pocket cash and BuckMe checking do not.',
        whatYouLose: 'Any pocket cash or BuckMe checking balance gets wiped.',
        copilotPrompt: 'What should I buy or bank before starting Tourist Trap in GTA 6 Chapter 1?',
      },
      {
        id: 'ch1_save',
        title: 'Keep a Chapter 1 Manual Save (15 Slots Available)',
        tag: 'MUST DO',
        when: 'Before “Swamped” and “Tourist Trap”',
        detail:
          'GTA 6 has no mission replay or chapter select. Use one of your 15 manual save slots before major chapter transitions.',
        whatYouLose: 'No way to revisit Chapter 1 safehouse or missions without a save.',
        copilotPrompt: 'Best manual save checkpoints to keep in GTA 6 Chapter 1?',
      },
    ],
  },
  {
    number: 2,
    title: 'Paradise Lost',
    missionCount: '11 missions',
    pointOfNoReturn: 'Checking Out',
    ponrWarning:
      'Chapter 2 is short (11 missions). Starting “Checking Out” locks you out of the Starlet Motel collectibles and Chapter 2 hourglass side jobs before moving into Chapter 3.',
    quickTip:
      'Both Jason and Lucia become playable together in Chapter 2—this is when you can start knocking out partner PS5 trophies like Hot Together, Retail Therapy, and Personal Best!',
    guideSearchQuery: 'GTA 6 Chapter 2 missables Checking Out before Chapter 3',
    missables: [
      {
        id: 'ch2_starlet',
        title: 'Loot the Starlet Motel (Cards & Magazines)',
        tag: 'MUST DO',
        when: 'Before starting “Checking Out”',
        detail:
          'Sweep the Starlet Motel interior for Collectible Cards and Magazines before leaving Chapter 2.',
        whatYouLose: 'Starlet Motel rooms become inaccessible after Chapter 2.',
        copilotPrompt: 'Where are all the collectible cards and magazines in the Starlet Motel in GTA 6 Chapter 2?',
      },
      {
        id: 'ch2_vicki',
        title: 'Complete Vicki’s Timed Side Encounter',
        tag: 'SIDE QUEST',
        when: 'Look for the hourglass icon before “Checking Out”',
        detail:
          'Clear Vicki’s time-sensitive Chapter 2 side mission and any other hourglass-marked tasks on your map before moving to Chapter 3.',
        whatYouLose: 'Hourglass-marked encounters vanish once Chapter 3 begins.',
        copilotPrompt: 'How do I start and complete Vicki’s missable mission in GTA 6 Chapter 2?',
      },
      {
        id: 'ch2_partner_trophies',
        title: 'Start Partner PS5 Trophies (Jason + Lucia)',
        tag: 'TROPHY WATCH',
        when: 'Unlocked after “Breakfast Run” / “Coffee Break”',
        detail:
          'Call your partner to hang out: hit the gym together (Personal Best), rob 3 shops back-to-back while wanted (Retail Therapy), and escape 4 stars together (Hot Together).',
        whatYouLose: 'Not missable, but way faster to start chipping away early.',
        copilotPrompt: 'Fastest way to unlock Hot Together and Retail Therapy PS5 trophies in GTA 6?',
      },
    ],
  },
  {
    number: 3,
    title: 'Welcome to Vice City',
    missionCount: '26 missions',
    pointOfNoReturn: 'The Cartel Heist',
    ponrWarning:
      'Chapter 3 is the largest chapter with the MOST missables! Do NOT start “The Cartel Heist” until you finish Yago’s race, safehouse laptop/books, Halifax’s statue, and mission weapon pickups.',
    quickTip:
      'Complete all optional prep before launching The Cartel Heist—full prep boosts your crew payout from ~$100,000 up to ~$150,000.',
    guideSearchQuery: 'GTA 6 Chapter 3 missables before The Cartel Heist',
    missables: [
      {
        id: 'ch3_yago',
        title: 'Race Against Yago (Vice City Street Race)',
        tag: 'SIDE QUEST',
        when: 'Before starting “The Cartel Heist”',
        detail:
          'Enter a Vice City street race in Chapter 3 to meet Yago and finish his timed race before the chapter ends.',
        whatYouLose: 'Locks out the rest of Yago’s racing storyline and his tuned car.',
        copilotPrompt: 'How do I find and beat Yago’s missable street race in GTA 6 Chapter 3?',
      },
      {
        id: 'ch3_laptop',
        title: 'Unlock the Safehouse Laptop → Free Car & Garage',
        tag: 'FREE LOOT',
        when: 'Before “The Cartel Heist”',
        detail:
          'Crack the Chapter 3 safehouse laptop password and read the safehouse books to claim a free Porsche/Growler and garage.',
        whatYouLose: 'Safehouse laptop secrets and books become inaccessible after Chapter 3.',
        copilotPrompt: 'What is the GTA 6 Chapter 3 safehouse laptop password and how do I claim the free car?',
      },
      {
        id: 'ch3_murals',
        title: 'Find the 1010 Murals → Free Garage & ’95 Grotti Cheetah',
        tag: 'FREE LOOT',
        when: 'Best done in Chapter 3 before the heist',
        detail:
          'Track down the 1010 Murals around Vice City to unlock a free garage property (helps toward the Little Boxes PS5 trophy!) and a ’95 Grotti Cheetah.',
        whatYouLose: 'Huge free cash/garage boost missed for mid-game.',
        copilotPrompt: 'Where are the 1010 Murals in GTA 6 to unlock the free garage and 95 Grotti Cheetah?',
      },
      {
        id: 'ch3_halifax',
        title: 'Give Halifax the Statue (Luxury Watch Side Story)',
        tag: 'SIDE QUEST',
        when: 'Before “The Cartel Heist”',
        detail:
          'Hand over the statue to Halifax in Chapter 3 to unlock the Crowex Octane “Bobby Ambrose” Luxury Watch and Halifax’s side story.',
        whatYouLose: 'Permanently lose the luxury watch and Halifax’s side storyline.',
        copilotPrompt: 'How do I get the statue for Halifax and the Bobby Ambrose watch in GTA 6 Chapter 3?',
      },
      {
        id: 'ch3_weapons',
        title: 'Grab 3 Missable Mission Pickups (Monty, Gil, Boobie)',
        tag: 'MISSABLE WEAPON',
        when: 'During “The Missing Link”, “Safe Word”, and “Bricked Up”',
        detail:
          'Loot Monty’s 1922 Pistol during “The Missing Link”, Gil’s Kalinga .50 Pistol (+$1,500) during “Safe Word”, and Boobie’s cash bag during “Bricked Up”.',
        whatYouLose: 'Unique weapons vanish forever since GTA 6 has no mission replay.',
        copilotPrompt: 'Where exactly do I pick up Monty’s Pistol, Gil’s Kalinga .50, and Boobie’s cash bag in Chapter 3?',
      },
    ],
  },
  {
    number: 4,
    title: 'Vice City, Baby',
    missionCount: 'Late Campaign',
    pointOfNoReturn: 'Sunset',
    ponrWarning:
      '“Sunset” is the Chapter 4 point of no return (with an earlier smaller lock at “VCIA Takedown”). Grab Pete’s unique rifle and finish hourglass jobs before launching Sunset.',
    quickTip:
      'Keep a dedicated manual save right before “VCIA Takedown” and another before “Sunset” so you never miss unique late-game gear.',
    guideSearchQuery: 'GTA 6 Chapter 4 missables Sunset Pete KZ-59 guide',
    missables: [
      {
        id: 'ch4_pete_rifle',
        title: 'Loot Pete’s KZ-59 Unique Assault Rifle',
        tag: 'MISSABLE WEAPON',
        when: 'Before completing Chapter 4',
        detail:
          'Watch carefully during Chapter 4 combat missions to pick up Pete’s unique KZ-59 assault rifle before leaving the mission zone.',
        whatYouLose: 'Unique assault rifle cannot be re-obtained without mission replay.',
        copilotPrompt: 'Which mission has Pete’s KZ-59 rifle in GTA 6 Chapter 4 and where does it drop?',
      },
      {
        id: 'ch4_hourglass',
        title: 'Clear All Hourglass Side Jobs & Safehouse Collectibles',
        tag: 'MUST DO',
        when: 'Before “VCIA Takedown” and “Sunset”',
        detail:
          'Check your map for any hourglass icons (time-sensitive jobs) and loot interior books/cards in Chapter 4 safehouses.',
        whatYouLose: 'Timed jobs and Chapter 4 interior items lock once Chapter 5 starts.',
        copilotPrompt: 'What missable side quests or collectibles should I finish before Sunset in GTA 6 Chapter 4?',
      },
    ],
  },
  {
    number: 5,
    title: 'Top of the World, Ma',
    missionCount: 'Finale & Post-Game',
    pointOfNoReturn: 'Meet Abe (Protective Custody)',
    ponrWarning:
      'The “Meet Abe” prompt during “Protective Custody” launches the finale sequence. After the credits roll, free roam drops you right back before the finale so 100% completion and PS5 trophies stay open!',
    quickTip:
      'You only need to see ONE ending for the Platinum Trophy—your Criminal Profile and Relationship Status change the story ending, not trophies or 100% completion.',
    guideSearchQuery: 'GTA 6 Chapter 5 Protective Custody finale guide post game',
    missables: [
      {
        id: 'ch5_manual_save',
        title: 'Save Before “Meet Abe” at Protective Custody',
        tag: 'MUST DO',
        when: 'Right before talking to Abe',
        detail:
          'Create a permanent Finale Manual Save if you ever want to replay the ending sequence or experiment with alternate choices.',
        whatYouLose: 'No mission replay after finishing the credits.',
        copilotPrompt: 'How do endings work in GTA 6 Chapter 5 without spoiling details?',
      },
      {
        id: 'ch5_postgame',
        title: 'Post-Credits Cleanup: 100% & Platinum Road',
        tag: 'TROPHY WATCH',
        when: 'After Credits (Free Roam)',
        detail:
          'Non-hourglass Strangers & Freaks, 250 Stunts, 5 Bank Vaults, 39 Gang Ops, and A Long Road (100%) can all be wrapped up stress-free in post-game.',
        whatYouLose: 'Nothing locks after credits—just never activate cheat codes on your Platinum save!',
        copilotPrompt: 'Fastest post-game roadmap for GTA 6 100% completion and A Long Road PS5 trophy?',
      },
    ],
  },
];
