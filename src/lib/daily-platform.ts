import { DailyRepository, type Exclusive } from "./daily-persistence";
const key = "sajapalja:daily:v1";
const exclusive: Exclusive = (job) =>
  navigator.locks ? navigator.locks.request(key, job) : job();
const repository = new DailyRepository(
  {
    get: async () => localStorage.getItem(key),
    set: async (value) => localStorage.setItem(key, value),
  },
  dailySeed(),
  exclusive,
);
function dailySeed() {
  try {
    const seedKey = key + ":seed";
    let seed = localStorage.getItem(seedKey);
    if (!seed) {
      seed = crypto.getRandomValues(new Uint32Array(3)).join("-");
      localStorage.setItem(seedKey, seed);
    }
    return seed;
  } catch {
    return "browser";
  }
}
export async function createDailyRepository() {
  return repository;
}
