// The practice circle: pretend people and pretend money, all in the browser. It follows
// the same money rules as Circle.sol so what a visitor learns here is true of a real one.

export const PRACTICE = { contribution: 100_000, bond: 50_000, seats: ["minji", "you", "jun"] as const };
export const YOU = PRACTICE.seats.indexOf("you");

export type Practice = {
  round: number; // 0 based, equals seats.length when finished
  joined: boolean;
  paid: boolean[]; // this round
  missed: boolean[]; // this round
  bonds: number[];
  received: number; // what "you" were paid out
  spent: number; // what "you" paid in
  last: { to: number; amount: number; short: number } | null; // the payout just made
};

const n = PRACTICE.seats.length;
export const start = (): Practice => ({
  round: 0, joined: false, paid: Array(n).fill(false), missed: Array(n).fill(false), bonds: Array(n).fill(0),
  received: 0, spent: 0, last: null,
});

export const join = (s: Practice): Practice => ({ ...s, joined: true, bonds: Array(n).fill(PRACTICE.bond) });

export const pay = (s: Practice, who: number): Practice => ({
  ...s, last: null, paid: s.paid.map((p, i) => p || i === who), spent: s.spent + (who === YOU ? PRACTICE.contribution : 0),
});
export const skip = (s: Practice, who: number): Practice => ({ ...s, last: null, missed: s.missed.map((m, i) => m || i === who) });

export const potOf = (s: Practice) => s.paid.filter(Boolean).length * PRACTICE.contribution;

/** Same as closeRound(): whoever missed loses up to one payment from their bond. */
export function close(s: Practice): Practice {
  let pot = potOf(s);
  const bonds = s.bonds.map((b, i) => {
    if (s.paid[i]) return b;
    const taken = Math.min(b, PRACTICE.contribution);
    pot += taken;
    return b - taken;
  });
  return {
    ...s, bonds, round: s.round + 1, paid: Array(n).fill(false), missed: Array(n).fill(false),
    received: s.received + (s.round === YOU ? pot : 0),
    last: { to: s.round, amount: pot, short: n * PRACTICE.contribution - pot },
  };
}
