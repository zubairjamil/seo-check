// Our own small sentiment lexicon for titles (SPEC 7.3). English only.
const POSITIVE = `
amazing awesome beautiful best better boost bright brilliant celebrate clean clever comfortable
confident cool delight delightful easy effective effortless elegant enjoy excellent exciting
fantastic fast favorite favourite free fresh friendly fun gain genius gift glad good gorgeous
great happy healthy helpful honest ideal impressive improve incredible inspiring joy kind
love lovely lucky magic marvelous master nice perfect pleasant positive powerful pretty
proud proven quick reliable remarkable rich safe save simple smart smooth solid special
strong stunning success successful super superb support terrific thrive top transform trust
ultimate valuable victory win winning wonderful worth wow
`;
const NEGATIVE = `
abuse afraid alarming angry annoying anxious awful bad banned boring broken careless
crash crisis critical cruel damage danger dangerous dead deadly debt decline destroy
difficult disaster disgusting dread dumb fail failure fake fatal fear flaw hard harm hate
horrible hurt ignore illegal insane kill lazy lie lies lose loss mess mistake mistakes myth
nasty never nightmare painful panic poor problem regret risk risky ruin sad scam scary
shame shocking sick slow stop struggle stupid suffer terrible threat toxic trap trouble
ugly unfair useless warning waste weak worry worse worst wrong
`;

export const POSITIVE_WORDS = new Set(POSITIVE.trim().split(/\s+/));
export const NEGATIVE_WORDS = new Set(NEGATIVE.trim().split(/\s+/));

/** Sentiment score: positive words minus negative words. */
export function sentimentScore(words) {
  let score = 0;
  for (const w of words) {
    if (POSITIVE_WORDS.has(w)) score++;
    else if (NEGATIVE_WORDS.has(w)) score--;
  }
  return score;
}
