// Static game content: stats, presets, quest pools, achievements, shop, classes.
export type Stat = 'str' | 'agi' | 'vit' | 'int' | 'per' | 'cha';
export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type ItemKind = 'count' | 'timer' | 'check';

export type Nut = 'kcal' | 'protein' | 'water' | 'produce';
export interface DailyItem {
  id: string;
  name: string;
  stat: Stat;
  kind: ItemKind;
  target: number;
  unit: string;
  step: number;
  /** Weekdays it is due (0 is Sunday). Missing means every day. */
  days?: number[];
  /** A ceiling, not a goal: log through the day, then close the log. */
  limit?: boolean;
  /** Set by the player or the body profile; trials and weekly reviews leave it alone. */
  fixed?: boolean;
  /** Nutrition target this item follows. */
  nut?: Nut;
  /** One-line form cue. */
  tip?: string;
  /** The arc that added it; it leaves when the arc ends. */
  arc?: string;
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
  str: '#e5604a', agi: '#46b885', vit: '#e0789e', int: '#5c9ce6', per: '#9a84e3', cha: '#e6b450',
};
export const TIER_COLOR = { common: '#b9b0a2', rare: '#5c9ce6', epic: '#b088f0', legendary: '#f0b94a' } as const;

export const RANKS: Rank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
/** Level a player must reach before the System offers the trial for that rank. */
export const RANK_LEVEL: Record<Rank, number> = { E: 1, D: 10, C: 20, B: 35, A: 50, S: 75 };
export const RANK_COLOR: Record<Rank, string> = {
  E: '#c3c8d4',
  D: '#5fc08c',
  C: '#5c9ce6',
  B: '#a08cff',
  A: '#ff8a4c',
  S: '#f0c04a',
};
/** XP for a side quest of each rank. Gates pay 6x, gold is a fifth of XP. */
export const QUEST_XP: Record<Rank, number> = { E: 10, D: 20, C: 40, B: 80, A: 150, S: 300 };
export const GATE_XP: Record<Rank, number> = { E: 60, D: 120, C: 250, B: 500, A: 900, S: 1600 };
export const DUNGEON_MIN: Record<Rank, number> = { E: 15, D: 25, C: 45, B: 60, A: 90, S: 120 };

export type Lib = Omit<DailyItem, 'id'>;
const L = (name: string, stat: Stat, kind: ItemKind, target: number, unit: string, step: number, x: Partial<Lib> = {}): Lib =>
  ({ name, stat, kind, target, unit, step, ...x });

export const LIBRARY: Lib[] = [
  // strength: bodyweight first, so nobody needs a gym to start
  L('Push-ups', 'str', 'count', 20, 'reps', 5, { tip: 'Hands under shoulders, body in one line, chest to a fist above the floor' }),
  L('Pike push-ups', 'str', 'count', 10, 'reps', 2, { tip: 'Hips high, lower the top of your head toward the floor' }),
  L('Dips', 'str', 'count', 10, 'reps', 2, { tip: 'Between two sturdy chairs. Elbows back, shoulders down' }),
  L('Pull-ups', 'str', 'count', 5, 'reps', 1, { tip: 'Full hang to chin over the bar. A band helps until you can' }),
  L('Inverted rows', 'str', 'count', 12, 'reps', 2, { tip: 'Under a sturdy table, body straight, pull your chest to the edge' }),
  L('Squats', 'str', 'count', 20, 'reps', 5, { tip: 'Feet shoulder-width, hips back and down until thighs are level' }),
  L('Lunges', 'str', 'count', 20, 'reps', 4, { tip: 'Long step, back knee toward the floor, front knee over the ankle' }),
  L('Glute bridges', 'str', 'count', 20, 'reps', 5, { tip: 'Heels close, push through them, squeeze at the top for a second' }),
  L('Sit-ups', 'str', 'count', 20, 'reps', 5),
  L('Leg raises', 'str', 'count', 12, 'reps', 2, { tip: 'Lower back pressed down, lower the legs slowly' }),
  L('Plank', 'str', 'count', 60, 'sec', 15, { tip: 'Elbows under shoulders, glutes tight, hips level' }),
  L('Gym session', 'str', 'check', 1, '', 1),
  L('Run', 'agi', 'count', 2, 'km', 0.5),
  L('Walk', 'agi', 'count', 6000, 'steps', 1000),
  L('Cardio', 'agi', 'timer', 20, 'min', 5),
  L('Skipping rope', 'agi', 'count', 200, 'jumps', 50),
  L('Stretch', 'agi', 'timer', 10, 'min', 5),
  L('Mobility', 'agi', 'timer', 10, 'min', 5, { tip: 'Hips, shoulders and spine, slow and controlled' }),
  L('Time outdoors', 'agi', 'timer', 30, 'min', 10),
  // fuel and recovery
  L('Calories', 'vit', 'count', 2000, 'kcal', 100, { nut: 'kcal', fixed: true, limit: true, tip: 'Log each meal. Close the log at night' }),
  L('Protein', 'vit', 'count', 100, 'g', 10, { nut: 'protein', fixed: true, tip: 'Eggs, dal, paneer, chicken, curd, soy, whey' }),
  L('Water', 'vit', 'count', 8, 'glasses', 1, { nut: 'water', fixed: true }),
  L('Fruit and vegetables', 'vit', 'count', 5, 'servings', 1, { nut: 'produce', fixed: true, tip: 'A serving is a fist-sized portion' }),
  L('Sleep 7 hours', 'vit', 'check', 1, '', 1),
  L('Wake up early', 'vit', 'check', 1, '', 1, { tip: 'Up before 6:30' }),
  L('No junk food', 'vit', 'check', 1, '', 1),
  L('No sugary drinks', 'vit', 'check', 1, '', 1),
  L('Cook a meal', 'vit', 'check', 1, '', 1),
  // mind: study, exams, craft
  L('Read', 'int', 'count', 10, 'pages', 5),
  L('Study', 'int', 'timer', 30, 'min', 5),
  L('Deep work', 'int', 'timer', 60, 'min', 15),
  L('Practice questions', 'int', 'count', 20, 'questions', 5),
  L('Revision', 'int', 'timer', 30, 'min', 10),
  L('Flashcards', 'int', 'count', 30, 'cards', 10),
  L('Mock test', 'int', 'check', 1, '', 1, { tip: 'Full length, timed, no breaks. Review every mistake after' }),
  L('Current affairs', 'int', 'timer', 20, 'min', 5),
  L('New words', 'int', 'count', 10, 'words', 5),
  L('Language practice', 'int', 'timer', 15, 'min', 5),
  L('Coding problems', 'int', 'count', 2, 'problems', 1),
  L('Build session', 'int', 'timer', 60, 'min', 15),
  L('Technical reading', 'int', 'timer', 20, 'min', 5),
  // spirit and stillness
  L('Prayer', 'per', 'count', 2, 'prayers', 1, { fixed: true, tip: 'Set the count your practice asks for' }),
  L('Sacred reading', 'per', 'count', 5, 'pages', 1),
  L('Recitation', 'per', 'count', 108, 'reps', 27, { fixed: true, tip: 'Japa, dhikr, rosary or any repeated prayer. Set your own count' }),
  L('Silent contemplation', 'per', 'timer', 10, 'min', 5),
  L('Meditate', 'per', 'timer', 10, 'min', 5),
  L('Journal', 'per', 'check', 1, '', 1),
  L('Morning intention', 'per', 'check', 1, '', 1, { tip: 'One sentence: what today is for' }),
  L('Evening review', 'per', 'check', 1, '', 1, { tip: 'What went well, what did not, what changes tomorrow' }),
  L('Philosophy reading', 'per', 'count', 5, 'pages', 1),
  L('Gratitude list', 'per', 'count', 3, 'things', 1),
  L('Plan tomorrow', 'per', 'check', 1, '', 1),
  L('No social media before noon', 'per', 'check', 1, '', 1),
  L('No social media', 'per', 'check', 1, '', 1),
  L('Phone-free hour', 'per', 'check', 1, '', 1),
  L('Cold shower', 'per', 'check', 1, '', 1),
  L('Track every expense', 'per', 'check', 1, '', 1),
  // people
  L('Reach out to someone', 'cha', 'check', 1, '', 1),
  L('Speaking practice', 'cha', 'timer', 10, 'min', 5),
  L('One kind act', 'cha', 'check', 1, '', 1),
  L('Act of service', 'cha', 'check', 1, '', 1),
  L('Grooming routine', 'cha', 'check', 1, '', 1),
  L('Do one new thing', 'cha', 'check', 1, '', 1),
  L('Ship something', 'cha', 'check', 1, '', 1, { tip: 'Publish, deploy or show one finished piece of work' }),
];
export const lib = (name: string, x: Partial<Lib> = {}): Lib => ({ ...LIBRARY.find(i => i.name === name)!, ...x });
const on = (days: number[], ...names: string[]) => names.map(n => lib(n, { days }));
const MON_THU = [1, 4], TUE_FRI = [2, 5], WED_SAT = [3, 6];

export type Goal = 'lose' | 'keep' | 'gain';
export interface Track { id: string; name: string; blurb: string; title: string; items: Lib[]; diet?: Goal }
/** Personal tracks. A player picks one, or mixes up to three. */
export const TRACKS: Track[] = [
  { id: 'iron', name: 'Iron body', blurb: 'Build muscle. Push, pull and leg days, a protein target and a calorie surplus', title: 'Iron body training', diet: 'gain',
    items: [...on(MON_THU, 'Push-ups', 'Pike push-ups', 'Dips'), ...on(TUE_FRI, 'Inverted rows', 'Leg raises', 'Plank'), ...on(WED_SAT, 'Squats', 'Lunges', 'Glute bridges'), lib('Protein'), lib('Calories', { limit: false }), lib('Water')] },
  { id: 'lean', name: 'Lean body', blurb: 'Lose fat. Daily steps, circuits, a calorie limit and enough protein to keep muscle', title: 'Lean body training', diet: 'lose',
    items: [lib('Walk', { target: 8000 }), ...on([1, 3, 5], 'Cardio', 'Squats', 'Push-ups'), ...on([2, 4, 6], 'Run', 'Plank', 'Mobility'), lib('Calories'), lib('Protein'), lib('Water'), lib('Fruit and vegetables')] },
  { id: 'hunter', name: 'Hunter', blurb: '100 push-ups, 100 sit-ups, 100 squats and a 10 km run. Every day', title: 'Strength training', diet: 'keep',
    items: [['Push-ups', 100], ['Sit-ups', 100], ['Squats', 100], ['Run', 10]].map(([n, t]) => lib(n as string, { target: t as number })) },
  { id: 'scholar', name: 'Scholar', blurb: 'Study and learning. Focused hours, reading, spaced review and sleep', title: 'Study protocol',
    items: [lib('Study', { target: 60 }), lib('Read', { target: 15 }), lib('Flashcards'), lib('Plan tomorrow'), lib('Sleep 7 hours')] },
  { id: 'aspirant', name: 'Aspirant', blurb: 'Competitive exam preparation. Study blocks, practice questions, revision and a weekly mock test', title: 'Exam preparation',
    items: [lib('Study', { target: 120, step: 15 }), lib('Practice questions', { target: 30 }), lib('Revision'), lib('Current affairs'), lib('Mock test', { days: [0] }), lib('No social media before noon'), lib('Sleep 7 hours')] },
  { id: 'builder', name: 'Builder', blurb: 'Technical skills and craft. Deep work, problems, reading and something shipped every week', title: 'Builder protocol',
    items: [lib('Deep work', { target: 90 }), lib('Coding problems'), lib('Technical reading'), lib('Push-ups'), lib('Ship something', { days: [6] })] },
  { id: 'devotee', name: 'Devotee', blurb: 'Faith and spirit. Prayer, sacred reading, recitation, gratitude and service', title: 'Devotion',
    items: [lib('Prayer'), lib('Sacred reading'), lib('Recitation'), lib('Gratitude list'), lib('Act of service')] },
  { id: 'sage', name: 'Sage', blurb: 'Philosophy and a calm mind. Intention, meditation, reading and an honest evening review', title: 'Inner training',
    items: [lib('Morning intention'), lib('Meditate'), lib('Philosophy reading'), lib('Phone-free hour'), lib('Evening review')] },
  { id: 'paragon', name: 'Paragon', blurb: 'A better life in every direction. A little body, mind, spirit and people each day', title: 'Full ascent',
    items: [lib('Push-ups'), lib('Walk'), lib('Water'), lib('Read'), lib('Meditate'), lib('Reach out to someone'), lib('Plan tomorrow')] },
];
export const MIX_MAX = 3;
/** Combine tracks: the first four objectives of each plus its nutrition targets, no repeats. */
export function mixTracks(ids: string[]): Lib[] {
  const out: Lib[] = [];
  for (const t of TRACKS.filter(x => ids.includes(x.id))) for (const i of t.items.filter((x, k) => k < 4 || x.nut)) if (!out.some(o => o.name === i.name)) out.push(i);
  return out;
}

/** Side quests the System issues each week, by track. Title, rank, stat. */
type Side = [string, Rank, Stat];
export const SIDE: Record<string, Side[]> = {
  any: [['Declutter one room completely', 'D', 'per'], ['Call a family member for 15 minutes', 'E', 'cha'], ['Go a full day without social media', 'C', 'per'], ['Cook a meal you have never cooked', 'D', 'vit'], ['Walk 15,000 steps in one day', 'C', 'agi']],
  iron: [['Hold a 2-minute plank', 'C', 'str'], ['100 push-ups in one session', 'B', 'str'], ['Meal-prep high-protein food for 3 days', 'C', 'vit'], ['Learn one new exercise with good form', 'D', 'str']],
  lean: [['Walk 10 km in one go', 'B', 'agi'], ['A full week with no sugary drinks', 'C', 'vit'], ['Replace one takeaway with a home-cooked meal', 'D', 'vit'], ['Run 3 km without stopping', 'C', 'agi']],
  hunter: [['Run 15 km in one go', 'A', 'agi'], ['200 squats in one session', 'B', 'str'], ['Train before sunrise', 'C', 'str']],
  scholar: [['Teach one topic to someone in 10 minutes', 'C', 'int'], ['Finish a whole book', 'B', 'int'], ['Summarise a chapter on one page', 'D', 'int'], ['Three-hour study session, phone in another room', 'B', 'int']],
  aspirant: [['Full mock test under exam conditions', 'B', 'int'], ['Solve 50 previous-year questions', 'B', 'int'], ['Revise one whole chapter and write a one-page summary', 'C', 'int'], ['Make a formula or fact sheet for one subject', 'D', 'int']],
  builder: [['Fix the bug you have been avoiding', 'C', 'int'], ['Ship a small feature or project', 'B', 'cha'], ['Write a short post about what you built', 'C', 'cha'], ['Solve a hard problem without hints', 'B', 'int']],
  devotee: [['Visit a place of worship', 'D', 'per'], ['Read a full chapter of a sacred text', 'C', 'per'], ['Serve or donate to someone in need', 'C', 'cha'], ['Pray with family or your community', 'D', 'cha']],
  sage: [['Write a letter to your future self', 'C', 'per'], ['Sit in silence for 30 minutes', 'C', 'per'], ['Read one essay and write your takeaway', 'C', 'int'], ['A full day without complaining', 'B', 'per']],
  paragon: [['Try one thing you have never done', 'C', 'cha'], ['Wake before sunrise and watch it', 'D', 'vit'], ['Finish a task you postponed for a month', 'C', 'int']],
};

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
  { id: 'rank', name: 'Old gold', accent: '#e9b04a', cost: 0 },
  { id: 'ash', name: 'Steel', accent: '#8fb3d9', cost: 600 },
  { id: 'jade', name: 'Jade', accent: '#46b885', cost: 800 },
  { id: 'ember', name: 'Ember', accent: '#e8743f', cost: 800 },
  { id: 'crimson', name: 'Crimson gate', accent: '#e5535f', cost: 0, premium: true },
  { id: 'sovereign', name: 'Sovereign ivory', accent: '#ece0c6', cost: 0, premium: true },
  { id: 'abyss', name: 'Abyss', accent: '#9a84e3', cost: 0, premium: true },
];

export const SHOP = {
  shield: 500,
  box: 120,
  freeze: 800,
};
/** A streak freeze protects this many days in a row, starting the day it is used. */
export const FREEZE_DAYS = 3;
export const SHIELD_CAP = { free: 2, premium: 5 };
export const FREE_GATE_LIMIT = 3;
export const SIDE_XP_DAILY_CAP = 400;

/* ---------- arcs: long challenges with their own objectives and a title at the end ---------- */
export interface Arc { id: string; name: string; days: number; blurb: string; adds: string[]; title: string; months?: number[]; premium?: boolean; noRest?: boolean; afterBreak?: boolean }
export const ARCS: Arc[] = [
  { id: 'winter', name: 'Winter arc', days: 90, months: [9, 10, 11, 0], title: 'Winter-forged', adds: ['Cold shower', 'Wake up early'],
    blurb: 'Ninety days of quiet work through the cold months while everyone else hibernates. Starts between October and January' },
  { id: 'summer', name: 'Summer arc', days: 60, months: [3, 4, 5], title: 'Sunforged', adds: ['Time outdoors', 'No sugary drinks'],
    blurb: 'Sixty days to arrive at the end of summer as someone new. Starts between April and June' },
  { id: 'villain', name: 'Villain arc', days: 30, title: 'The antagonist', adds: ['No social media', 'Deep work'], premium: true, noRest: true,
    blurb: 'Thirty days of cold focus. Rest days are suspended. Every day counts' },
  { id: 'monk', name: 'Monk mode', days: 14, title: 'Ascetic', adds: ['Meditate', 'Phone-free hour'], premium: true,
    blurb: 'Two weeks of silence, discipline and no distraction' },
  { id: 'main', name: 'Main character arc', days: 30, title: 'Protagonist', adds: ['Do one new thing', 'Reach out to someone'],
    blurb: 'Thirty days of saying yes, starting things and being the one who shows up' },
  { id: 'glow', name: 'Glow-up arc', days: 45, title: 'Transformed', adds: ['Grooming routine', 'Sleep 7 hours'],
    blurb: 'Forty-five days on how you look, sleep and carry yourself' },
  { id: 'redemption', name: 'Redemption arc', days: 21, title: 'Redeemed', adds: [], afterBreak: true,
    blurb: 'Unlocks after a lost streak. Twenty-one days to prove it was a stumble, not a fall' },
];
export const arcReward = (a: Arc) => ({ gold: a.days * 20, boxes: Math.ceil(a.days / 10), freezes: a.days >= 30 ? 1 : 0 });

/* ---------- seasons: one per calendar month ---------- */
export const SEASONS = ['Resolve', 'Embers', 'Thaw', 'Bloom', 'Iron', 'the Sun', 'Storms', 'Ascent', 'Harvest', 'Shadows', 'Frost', 'the Long Night'];
export type Metric = 'clears' | 'streak' | 'quests' | 'hidden' | 'focus' | 'xp' | 'boxes';
export interface Mission { id: string; name: string; metric: Metric; goal: number; gold: number; boxes: number }
export const MISSIONS: Mission[] = [
  { id: 'c5', name: 'Clear 5 daily quests', metric: 'clears', goal: 5, gold: 100, boxes: 1 },
  { id: 's7', name: 'Hold a 7-day streak', metric: 'streak', goal: 7, gold: 150, boxes: 1 },
  { id: 'b10', name: 'Open 10 random boxes', metric: 'boxes', goal: 10, gold: 100, boxes: 1 },
  { id: 'h5', name: 'Complete 5 hidden quests', metric: 'hidden', goal: 5, gold: 150, boxes: 1 },
  { id: 'q10', name: 'Complete 10 side quests', metric: 'quests', goal: 10, gold: 200, boxes: 1 },
  { id: 'c15', name: 'Clear 15 daily quests', metric: 'clears', goal: 15, gold: 250, boxes: 2 },
  { id: 'f300', name: 'Spend 5 hours in dungeons', metric: 'focus', goal: 300, gold: 200, boxes: 1 },
  { id: 'x2000', name: 'Earn 2,000 XP', metric: 'xp', goal: 2000, gold: 300, boxes: 2 },
  { id: 's21', name: 'Hold a 21-day streak', metric: 'streak', goal: 21, gold: 400, boxes: 2 },
  { id: 'c25', name: 'Clear 25 daily quests', metric: 'clears', goal: 25, gold: 500, boxes: 3 },
];
/** Claiming every mission in a season pays this and a title. */
export const SEASON_FINAL = { gold: 1000, boxes: 5, freezes: 1 };

/* ---------- packs: one-time purchases, each on a real timer ---------- */
export interface Pack { id: string; product: string; name: string; blurb: string; gold: number; boxes: number; shields: number; freezes: number }
export const PACKS: Pack[] = [
  { id: 'beginner', product: 'pack_beginner', name: 'Beginner pack', blurb: 'Only in your first 72 hours', gold: 1500, boxes: 10, shields: 2, freezes: 1 },
  { id: 'starter', product: 'pack_starter', name: 'Starter pack', blurb: 'Unlocked at level 5, for 48 hours', gold: 3000, boxes: 20, shields: 3, freezes: 2 },
  { id: 'season', product: 'pack_season', name: 'Season pack', blurb: 'First week of every season', gold: 2500, boxes: 15, shields: 2, freezes: 2 },
];
/** What a pack would cost in gold at the merchant: the honest anchor shown on the offer. */
export const packWorth = (p: Pack) => p.gold + p.boxes * SHOP.box + p.shields * SHOP.shield + p.freezes * SHOP.freeze;
