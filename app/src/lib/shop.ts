/**
 * The Honey Shop — cosmetic prizes the learner can buy with Honey earned by
 * answering accurately. Purely local (no backend): owning a prize is a badge
 * of progress. Costs scale with prestige.
 */

export interface Prize {
  id: string;
  name: string;
  emoji: string;
  cost: number;
  description: string;
}

export const PRIZES: Prize[] = [
  { id: "flower-crown", name: "Flower Crown", emoji: "🌼", cost: 40, description: "A cheery bloom for Dotty the bee." },
  { id: "honey-pot", name: "Golden Honey Pot", emoji: "🍯", cost: 80, description: "Proof you've been busy as a bee." },
  { id: "party-hat", name: "Party Hat", emoji: "🎉", cost: 120, description: "Celebrate every streak in style." },
  { id: "sunglasses", name: "Cool Shades", emoji: "🕶️", cost: 160, description: "The future's so bright after a perfect lesson." },
  { id: "rocket", name: "Rocket Booster", emoji: "🚀", cost: 240, description: "Buzz through lessons at warp speed." },
  { id: "trophy", name: "Champion Trophy", emoji: "🏆", cost: 400, description: "For the dedicated braille master." },
  { id: "rainbow", name: "Rainbow Trail", emoji: "🌈", cost: 600, description: "Leave a rainbow as you fly the path." },
  { id: "crown", name: "Royal Crown", emoji: "👑", cost: 1000, description: "Queen bee of the whole hive." },
];

export function getPrize(id: string): Prize | undefined {
  return PRIZES.find((p) => p.id === id);
}
