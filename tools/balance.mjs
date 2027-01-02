// Plays many seeds with each bot and prints how runs end.
import { greedyBot, play, randomBot } from '../test/bots.ts';

for (const [name, bot] of Object.entries({ randomBot, greedyBot })) {
  const endings = {};
  let turns = 0, alive = 0, dead = 0, scars = 0;
  const runs = 500;
  for (let seed = 0; seed < runs; seed++) {
    const { state } = play(bot, seed);
    endings[state.ending ?? 'stuck'] = (endings[state.ending ?? 'stuck'] ?? 0) + 1;
    turns += state.turn;
    for (const s of state.stops) { alive += s.people; dead += s.dead; scars += s.scars; }
  }
  const avg = (n) => (n / runs).toFixed(1);
  console.log(name.padEnd(11), JSON.stringify(endings), `stops ${avg(turns)}  alive ${avg(alive)}  dead ${avg(dead)}  raids won ${avg(scars)}`);
}
