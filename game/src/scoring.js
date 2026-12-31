// End scoring and hammer rules, following real curling.

import { distanceToButton, isInHouse } from './physics.js';

// Only the team holding shot stone (closest to the button) scores,
// one point per stone closer than the opponent's best stone.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(isInHouse)
    .map((stone) => ({ stone, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);

  if (inHouse.length === 0) {
    return { scoringTeam: null, points: 0, countingStones: [], shotStone: null };
  }
  const shotTeam = inHouse[0].stone.team;
  const opponentBest = inHouse.find((entry) => entry.stone.team !== shotTeam);
  const limit = opponentBest ? opponentBest.dist : Infinity;
  const counting = inHouse.filter((entry) => entry.stone.team === shotTeam && entry.dist < limit);
  return {
    scoringTeam: shotTeam,
    points: counting.length,
    countingStones: counting.map((entry) => entry.stone),
    shotStone: inHouse[0].stone,
  };
}

// Hammer (last stone) goes to the team that did not score.
// A blank end (nobody scores) keeps the hammer with the same team.
export function nextHammer(currentHammer, scoringTeam) {
  if (!scoringTeam) return currentHammer;
  return scoringTeam === 'red' ? 'yellow' : 'red';
}

export function otherTeam(team) {
  return team === 'red' ? 'yellow' : 'red';
}
