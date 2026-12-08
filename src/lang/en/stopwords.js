// Our own English stopword list (function words). Written for this project.
const WORDS = `
a about above across after again against ago all almost along already also although always am among an and
another any anybody anyone anything anyway are around as at away back be became because become been before
being below beside besides between beyond both but by can cannot could did do does doing done down during
each either else enough even ever every everyone everything few for from further get gets getting go goes
got had has have having he her here hers herself him himself his how however i if in instead into is it its
itself just least less let like many may me might mine more most much must my myself near neither never
next no nobody none nor not nothing now of off often on once one only onto or other others otherwise our
ours ourselves out over own per perhaps quite rather really same several shall she should since so some
somebody someone something sometimes still such than that the their theirs them themselves then there
therefore these they this those though through throughout thus till to together too toward towards under
until up upon us very via was we well were what whatever when whenever where wherever whether which while
who whoever whole whom whose why will with within without would yet you your yours yourself yourselves
isn't aren't wasn't weren't don't doesn't didn't can't couldn't won't wouldn't shouldn't i'm you're
we're they're it's that's there's i've you've we've they've i'll you'll we'll they'll i'd you'd
`;

export const STOPWORDS = new Set(WORDS.trim().split(/\s+/));

export function isStopword(word) {
  return STOPWORDS.has(word.toLowerCase().replace(/’/g, "'"));
}
