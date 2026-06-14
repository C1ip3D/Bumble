/**
 * A friendly local leaderboard. With no backend, we seed a roster of
 * bee-buddies with fixed XP and slot the real learner in by their own XP, so
 * the board feels alive and gives something to climb toward.
 */

export interface LeaderRow {
  name: string;
  emoji: string;
  xp: number;
  you?: boolean;
}

const BUDDIES: Omit<LeaderRow, "you">[] = [
  { name: "Buzzy", emoji: "🐝", xp: 1240 },
  { name: "Maya", emoji: "🌸", xp: 980 },
  { name: "Pip", emoji: "🍯", xp: 870 },
  { name: "Clover", emoji: "🍀", xp: 760 },
  { name: "Sunny", emoji: "☀️", xp: 540 },
  { name: "Dot", emoji: "⠿", xp: 430 },
  { name: "Hazel", emoji: "🌼", xp: 300 },
  { name: "Fern", emoji: "🌿", xp: 180 },
  { name: "Sprout", emoji: "🌱", xp: 90 },
];

/** Build the ranked board, inserting the learner by their XP. */
export function buildLeaderboard(userXp: number): LeaderRow[] {
  const rows: LeaderRow[] = [...BUDDIES, { name: "You", emoji: "🎓", xp: userXp, you: true }];
  return rows.sort((a, b) => b.xp - a.xp);
}
