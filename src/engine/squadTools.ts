import type { Platform } from '../types/copilot';

export interface SquadDare {
  id: string;
  title: string;
  vibe: 'Chaos' | 'Stealth' | 'Stunt' | 'Heist' | 'Survival';
  difficulty: 'Chill' | 'Spicy' | 'Unhinged';
  brief: string;
  winCondition: string;
}

export const SQUAD_DARES: SquadDare[] = [
  {
    id: 'dare_no_brakes',
    title: 'No-Brakes Causeway Run',
    vibe: 'Stunt',
    difficulty: 'Spicy',
    brief:
      'Grab the fastest sports car you can find near the beach and floor it end-to-end across the main Vice highway without touching the brake pedal once.',
    winCondition: 'First person to cross the far bridge without wrecking or spinning out wins.',
  },
  {
    id: 'dare_jetski_stars',
    title: '4-Star Jet Ski Survival',
    vibe: 'Survival',
    difficulty: 'Unhinged',
    brief:
      'Trigger a 3–4 star wanted level at the marina, hop onto a jet ski, and stay alive weaving through coastal canals and under piers while police boats and choppers chase you.',
    winCondition: 'Start the stopwatch — longest survival time (or actually escaping on water!) wins.',
  },
  {
    id: 'dare_bus_escape',
    title: 'City Bus Getaway Challenge',
    vibe: 'Chaos',
    difficulty: 'Spicy',
    brief:
      'Pull off a quick robbery or rack up 3 stars, then escape using ONLY a stolen city bus, box truck, or garbage truck—no sports cars allowed.',
    winCondition: 'Clear your wanted stars without stepping out of the heavy vehicle.',
  },
  {
    id: 'dare_stealth_melee',
    title: 'Zero-Gun Store & Alley Sweep',
    vibe: 'Stealth',
    difficulty: 'Spicy',
    brief:
      'Hit a guarded yard or corner store without firing a single bullet—rely purely on stealth takedowns, distractions, and clean footwork.',
    winCondition: 'Get in, grab the loot, and slip away without firing a gun.',
  },
  {
    id: 'dare_taxi_karma',
    title: 'World’s Worst Uber Driver',
    vibe: 'Chaos',
    difficulty: 'Chill',
    brief:
      'Steal a cab or sedan and obey ZERO traffic laws while trying to take the wildest shortcuts (stairs, alleyways, boardwalks) to a waypoint 2 miles away.',
    winCondition: 'Reach the destination with all 4 doors still attached.',
  },
  {
    id: 'dare_first_person',
    title: 'First-Person Only Shootout',
    vibe: 'Heist',
    difficulty: 'Spicy',
    brief:
      'Lock your camera into First-Person mode for an entire mission or police standoff—no third-person corner peeking allowed.',
    winCondition: 'Survive 3 minutes or finish the objective without switching camera views.',
  },
  {
    id: 'dare_vehicle_chain',
    title: '3-Vehicle Escape Relay',
    vibe: 'Survival',
    difficulty: 'Chill',
    brief:
      'Get 3 stars and escape the cops by switching across three totally different vehicle classes in one chase: car → motorcycle → boat (or heli).',
    winCondition: 'Lose the cops on the 3rd vehicle type.',
  },
  {
    id: 'dare_pistol_only',
    title: 'John Wick Starter Pistol Only',
    vibe: 'Heist',
    difficulty: 'Unhinged',
    brief:
      'Clear your next combat encounter using only a basic pistol and hard cover—no rifles, shotguns, or explosives.',
    winCondition: 'Clear the wave with 70%+ accuracy or zero armor refills.',
  },
  {
    id: 'dare_rooftop_parkour',
    title: 'Floor Is Lava — Downtown Run',
    vibe: 'Stunt',
    difficulty: 'Chill',
    brief:
      'Climb onto a strip-mall or apartment roof and travel 3 city blocks using only rooftops, AC units, awnings, and vehicle hoods without touching the asphalt.',
    winCondition: 'Make it 3 blocks without your boots hitting the street.',
  },
  {
    id: 'dare_blind_waypoint',
    title: 'No-Minimap Navigation',
    vibe: 'Chaos',
    difficulty: 'Chill',
    brief:
      'Pick a landmark across Leonida, hide the HUD/radar (or have your friend be your verbal GPS while looking at the map!), and drive purely off street signs and callouts.',
    winCondition: 'Arrive at the landmark faster than your friend’s time.',
  },
];

export interface ControlAction {
  action: string;
  category: 'Combat' | 'Driving' | 'Stealth & World';
  keys: Record<Platform, string[]>;
}

export const CONTROL_CHEATSHEET: ControlAction[] = [
  {
    action: 'Snap to Hard Cover',
    category: 'Combat',
    keys: { PS5: ['R1'], Xbox: ['RB'], PC: ['Q'] },
  },
  {
    action: 'Weapon / Gear Wheel',
    category: 'Combat',
    keys: { PS5: ['Hold L1'], Xbox: ['Hold LB'], PC: ['Hold Tab'] },
  },
  {
    action: 'Combat Roll (While Aiming)',
    category: 'Combat',
    keys: { PS5: ['L2', '□'], Xbox: ['LT', 'X'], PC: ['RMB', 'Space'] },
  },
  {
    action: 'Quick Reload',
    category: 'Combat',
    keys: { PS5: ['○'], Xbox: ['B'], PC: ['R'] },
  },
  {
    action: 'Handbrake Drift / Hairpin Turn',
    category: 'Driving',
    keys: { PS5: ['R1'], Xbox: ['RB'], PC: ['Space'] },
  },
  {
    action: 'Duck Inside Vehicle (Dodge Bullets)',
    category: 'Driving',
    keys: { PS5: ['✕'], Xbox: ['A'], PC: ['X'] },
  },
  {
    action: 'Drive-By Aim & Fire',
    category: 'Driving',
    keys: { PS5: ['L1'], Xbox: ['LB'], PC: ['RMB', 'LMB'] },
  },
  {
    action: 'Look Behind While Driving',
    category: 'Driving',
    keys: { PS5: ['R3'], Xbox: ['RS'], PC: ['C'] },
  },
  {
    action: 'Crouch / Stealth Mode',
    category: 'Stealth & World',
    keys: { PS5: ['L3'], Xbox: ['LS'], PC: ['Ctrl'] },
  },
  {
    action: 'Switch Camera / First-Person',
    category: 'Stealth & World',
    keys: { PS5: ['Touchpad'], Xbox: ['View'], PC: ['V'] },
  },
  {
    action: 'Pull Up Phone / Quick Menu',
    category: 'Stealth & World',
    keys: { PS5: ['D-Pad ↑'], Xbox: ['D-Pad ↑'], PC: ['↑ Arrow'] },
  },
];
