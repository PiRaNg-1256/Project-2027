// Static game content: stats, presets, quest pools, achievements, shop, classes.
export type Stat = 'str' | 'agi' | 'vit' | 'int' | 'per' | 'cha';
export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type ItemKind = 'count' | 'timer' | 'check';

export interface DailyItem {
  id: string;
  name: string;
  stat: Stat;
  kind: ItemKind;
  target: number;
  unit: string;
  step: number;
}

export const STATS: Record<Stat, { name: string; short: string; desc: string }> = {
  str: { name: 'Strength', short: 'STR', desc: 'Training, lifting, bodyweight work' },
  agi: { name: 'Agility', short: 'AGI', desc: 'Cardio, sport, steps, mobility' },
  vit: { name: 'Vitality', short: 'VIT', desc: 'Sleep, water, food, recovery' },
  int: { name: 'Intelligence', short: 'INT', desc: 'Study, reading, deep work, skills' },
  per: { name: 'Perception', short: 'PER', desc: 'Meditation, journaling, self-control' },
  cha: { name: 'Charisma', short: 'CHA', desc: 'People, communication, presence' },
};
export const STAT_KEYS = Object.keys(STATS) as Stat[];
export const STAT_COLOR: Record<Stat, string> = {
  str: '#ff6b4a', agi: '#34d399', vit: '#f472b6', int: '#4cc9ff', per: '#a78bfa', cha: '#fbbf24',
};
export const TIER_COLOR = { common: '#9aa4b8', rare: '#4cc9ff', epic: '#b26bff', legendary: '#ffb020' } as const;

export const RANKS: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
/** Level a player must reach before the System offers the trial for that rank. */
export const RANK_LEVEL: Record<Rank, number> = { E: 1, D: 10, C: 20, B: 35, A: 50, S: 75 };
export const RANK_COLOR: Record<Rank, string> = {
  E: '#c3c8d4',
  D: '#5fc08c',
  C: '#5aa6ff',
  B: '#a08cff',
  A: '#ff8a4c',
  S: '#f0c04a',
};
/** XP for a side quest of each rank. Gates pay 6x, gold is a fifth of XP. */
export const QUEST_XP: Record<Rank, number> = { E: 10, D: 20, C: 40, B: 80, A: 150, S: 300 };
export const GATE_XP: Record<Rank, number> = { E: 60, D: 120, C: 250, B: 500, A: 900, S: 1600 };
export const DUNGEON_MIN: Record<Rank, number> = { E: 15, D: 25, C: 45, B: 60, A: 90, S: 120 };

type Lib = Omit<DailyItem, 'id'>;
const L = (name: string, stat: Stat, kind: ItemKind, target: number, unit: string, step: number): Lib =>
  ({ name, stat, kind, target, unit, step });

export const LIBRARY: Lib[] = [
  L('Push-ups', 'str', 'count', 20, 'reps', 5),
  L('Sit-ups', 'str', 'count', 20, 'reps', 5),
  L('Squats', 'str', 'count', 20, 'reps', 5),
  L('Pull-ups', 'str', 'count', 5, 'reps', 1),
  L('Plank', 'str', 'count', 60, 'sec', 15),
  L('Gym session', 'str', 'check', 1, '', 1),
  L('Run', 'agi', 'count', 2, 'km', 0.5),
  L('Walk', 'agi', 'count', 6000, 'steps', 1000),
  L('Cardio', 'agi', 'timer', 20, 'min', 5),
  L('Stretch', 'agi', 'timer', 10, 'min', 5),
  L('Sleep 7 hours', 'vit', 'check', 1, '', 1),
  L('Water', 'vit', 'count', 8, 'glasses', 1),
  L('No junk food', 'vit', 'check', 1, '', 1),
  L('Cook a meal', 'vit', 'check', 1, '', 1),
  L('Read', 'int', 'count', 10, 'pages', 5),
  L('Study', 'int', 'timer', 30, 'min', 5),
  L('Deep work', 'int', 'timer', 60, 'min', 15),
  L('Language practice', 'int', 'timer', 15, 'min', 5),
  L('Meditate', 'per', 'timer', 10, 'min', 5),
  L('Journal', 'per', 'check', 1, '', 1),
  L('No social media before noon', 'per', 'check', 1, '', 1),
  L('Cold shower', 'per', 'check', 1, '', 1),
  L('Gratitude list', 'per', 'count', 3, 'things', 1),
  L('Reach out to someone', 'cha', 'check', 1, '', 1),
  L('Speaking practice', 'cha', 'timer', 10, 'min', 5),
  L('One kind act', 'cha', 'check', 1, '', 1),
];
const lib = (name: string) => LIBRARY.find(i => i.name === name)!;

export const PATHS: { id: string; name: string; blurb: string; title: string; items: Lib[] }[] = [
  { id: 'hunter', name: 'Hunter', blurb: '100 push-ups, 100 sit-ups, 100 squats and a 10 km run. Every day', title: 'Strength training',
    items: [['Push-ups', 100], ['Sit-ups', 100], ['Squats', 100], ['Run', 10]].map(([n, t]) => ({ ...lib(n as string), target: t as number })) },
  { id: 'warrior', name: 'Warrior', blurb: 'Bodyweight training and a daily run', title: 'Body training',
    items: ['Push-ups', 'Sit-ups', 'Squats', 'Run'].map(lib) },
  { id: 'scholar', name: 'Scholar', blurb: 'Reading, study and a walk to clear the head', title: 'Mind training',
    items: ['Read', 'Study', 'Walk', 'Journal'].map(lib) },
  { id: 'monk', name: 'Monk', blurb: 'Stillness, reflection and control over impulses', title: 'Inner training',
    items: ['Meditate', 'Journal', 'Stretch', 'No social media before noon'].map(lib) },
  { id: 'builder', name: 'Builder', blurb: 'Deep work with enough training to sustain it', title: 'Builder protocol',
    items: ['Deep work', 'Push-ups', 'Read', 'Sleep 7 hours'].map(lib) },
  { id: 'custom', name: 'Custom', blurb: 'Start empty and choose every objective yourself', title: 'Daily quest', items: [] },
];

export const INTENSITY = [
  { id: 'novice', name: 'Novice', mult: 0.5, note: 'Half the standard targets' },
  { id: 'standard', name: 'Standard', mult: 1, note: 'A real but reachable day' },
  { id: 'hardened', name: 'Hardened', mult: 2, note: 'Double. For people already training' },
];

export const PENALTIES = ['Run 2 km', '50 burpees', 'Cold shower', '1 hour with the phone off', '30 minutes of cleaning'];

/** Hidden quests the System may issue. Short, doable today, concrete. */
export const HIDDEN: { id: string; text: string; stat: Stat }[] = [
  { id: 'h1', text: 'Do 30 squats before noon', stat: 'str' },
  { id: 'h2', text: 'Hold a plank for 90 seconds in total', stat: 'str' },
  { id: 'h3', text: 'Carry something heavy up the stairs', stat: 'str' },
  { id: 'h4', text: '20 push-ups, any time today', stat: 'str' },
  { id: 'h5', text: 'Take the stairs every time today', stat: 'agi' },
  { id: 'h6', text: 'Walk for 15 minutes after a meal', stat: 'agi' },
  { id: 'h7', text: 'Stretch your hips and back for 5 minutes', stat: 'agi' },
  { id: 'h8', text: 'Get outside before 10 in the morning', stat: 'agi' },
  { id: 'h9', text: 'Drink a full glass of water right now', stat: 'vit' },
  { id: 'h10', text: 'Eat one portion of vegetables you did not plan to', stat: 'vit' },
  { id: 'h11', text: 'Be in bed 30 minutes earlier than usual', stat: 'vit' },
  { id: 'h12', text: 'No caffeine after 2 in the afternoon', stat: 'vit' },
  { id: 'h13', text: 'Cook something instead of ordering', stat: 'vit' },
  { id: 'h14', text: 'Read 15 pages of a book', stat: 'int' },
  { id: 'h15', text: 'Learn one thing and explain it in two sentences', stat: 'int' },
  { id: 'h16', text: 'Spend 25 minutes on the task you are avoiding', stat: 'int' },
  { id: 'h17', text: 'Watch a lecture instead of short videos', stat: 'int' },
  { id: 'h18', text: 'Write down tomorrow’s three priorities', stat: 'int' },
  { id: 'h19', text: 'Two minutes of slow breathing, eyes closed', stat: 'per' },
  { id: 'h20', text: 'Write three things you did well this week', stat: 'per' },
  { id: 'h21', text: 'Leave your phone in another room for an hour', stat: 'per' },
  { id: 'h22', text: 'Eat one meal without a screen', stat: 'per' },
  { id: 'h23', text: 'Delete one app that wastes your time', stat: 'per' },
  { id: 'h24', text: 'Clear your desk completely', stat: 'per' },
  { id: 'h25', text: 'Message someone you have not spoken to in a month', stat: 'cha' },
  { id: 'h26', text: 'Give someone a specific compliment', stat: 'cha' },
  { id: 'h27', text: 'Call a family member instead of texting', stat: 'cha' },
  { id: 'h28', text: 'Ask a question in a meeting or class', stat: 'cha' },
  { id: 'h29', text: 'Thank someone for something they did months ago', stat: 'cha' },
  { id: 'h30', text: 'Start a conversation with someone new', stat: 'cha' },
];

/** Job classes, decided by the dominant stat at level 10 and refined at rank A. */
export const CLASSES: Record<Stat, [string, string]> = {
  str: ['Vanguard', 'Warlord'],
  agi: ['Striker', 'Phantom'],
  vit: ['Warden', 'Colossus'],
  int: ['Arcanist', 'Archmage'],
  per: ['Seer', 'Oracle'],
  cha: ['Envoy', 'Sovereign'],
};

export const ECHO_TIERS = [
  { days: 21, name: 'Soldier' },
  { days: 40, name: 'Knight' },
  { days: 66, name: 'Elite' },
  { days: 120, name: 'Marshal' },
  { days: 365, name: 'Sovereign' },
];

export const THEMES: { id: string; name: string; accent: string | null; cost: number; premium?: boolean }[] = [
  { id: 'rank', name: 'System blue', accent: '#4cc9ff', cost: 0 },
  { id: 'ash', name: 'Frost', accent: '#9ef0ff', cost: 600 },
  { id: 'jade', name: 'Jade', accent: '#3fc7a4', cost: 800 },
  { id: 'ember', name: 'Ember', accent: '#ff7a45', cost: 800 },
  { id: 'crimson', name: 'Crimson gate', accent: '#ff5d6c', cost: 0, premium: true },
  { id: 'sovereign', name: 'Sovereign gold', accent: '#f0c04a', cost: 0, premium: true },
  { id: 'abyss', name: 'Abyss', accent: '#8f8cff', cost: 0, premium: true },
];

export const SHOP = {
  shield: 500,
  box: 120,
};
export const SHIELD_CAP = { free: 2, premium: 5 };
export const FREE_GATE_LIMIT = 3;
export const SIDE_XP_DAILY_CAP = 400;
