const functions = require('../JS/functions.js')

let calculateSoldData = [
  // baseline
  {total:10, cutoff:10, sold:0, listed: 10, delisted: 0},

  // keep total steady, reduce cutoff
  {total:10, cutoff:5, sold:0, listed: 10, delisted: 0},
  {total:10, cutoff:0, sold:0, listed: 10, delisted: 0},
  {total:10, cutoff:-5, sold:5, listed: 15, delisted: 0},

  // keep cutoff steady, reduce total
  {total:5, cutoff:10, sold:0, listed: 10, delisted: 5},
  {total:0, cutoff:10, sold:0, listed: 10, delisted: 10},
  {total:-5, cutoff:10, sold:0, listed: 10, delisted: 15},

  // negatives
  // baseline
  {total:-5, cutoff:-5, sold:5, listed: 0, delisted: 0},
  // keep total steady, increce cutoff

  {total:-5, cutoff:0, sold:0, listed: 0, delisted: 5},
  {total:-5, cutoff:5, sold:0, listed: 5, delisted: 10},

  // keep cutoff steady, increce total
  {total:0, cutoff:-5, sold:5, listed: 5, delisted: 0},
  {total:5, cutoff:-5, sold:5, listed: 10, delisted: 0},
]

describe.each(calculateSoldData)(
  'calculate for(%o)',
  ({total:total,cutoff:cutoff,sold:expectedSold,listed:expectedListed, delisted:expectedDelisted}) => {
    let [sold, listed, delisted] = functions.calculateSold(total, cutoff)

    test(`sold ${expectedSold}`, () => {
      expect(sold).toBe(expectedSold);
    });

    test(`listed ${expectedListed}`, () => {
      expect(listed).toBe(expectedListed);
    });

    test(`delisted ${expectedDelisted}`, () => {
      expect(delisted).toBe(expectedDelisted);
    });
  },
);