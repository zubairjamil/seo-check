// English function words (articles, pronouns, prepositions, conjunctions,
// auxiliaries, determiners and common particles). Natural English prose is
// roughly 40–55% function words; word salad and keyword stuffing have very few.
// prettier-ignore
export const FUNCTION_WORDS = new Set([
  // articles and determiners
  'a', 'an', 'the', 'this', 'that', 'these', 'those', 'some', 'any', 'each', 'every',
  'either', 'neither', 'no', 'all', 'both', 'few', 'many', 'much', 'more', 'most', 'other',
  'another', 'such', 'what', 'which', 'whatever', 'whichever', 'own', 'several', 'enough',
  // pronouns
  'i', 'me', 'my', 'mine', 'myself', 'you', 'your', 'yours', 'yourself', 'yourselves',
  'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself',
  'we', 'us', 'our', 'ours', 'ourselves', 'they', 'them', 'their', 'theirs', 'themselves',
  'who', 'whom', 'whose', 'one', 'ones', 'someone', 'something', 'anyone', 'anything',
  'everyone', 'everything', 'nobody', 'nothing',
  // prepositions
  'of', 'to', 'in', 'on', 'at', 'for', 'with', 'by', 'from', 'about', 'into', 'onto',
  'over', 'under', 'between', 'through', 'during', 'before', 'after', 'above', 'below',
  'up', 'down', 'out', 'off', 'around', 'among', 'against', 'along', 'across', 'behind',
  'beyond', 'within', 'without', 'toward', 'towards', 'upon', 'near', 'via', 'per', 'like',
  'since', 'until', 'till', 'despite', 'except', 'inside', 'outside',
  // conjunctions
  'and', 'or', 'but', 'nor', 'so', 'yet', 'if', 'than', 'then', 'because', 'although',
  'though', 'while', 'whereas', 'unless', 'whether', 'as', 'once', 'when', 'where', 'why',
  'how',
  // auxiliaries and modals
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'have', 'has', 'had', 'having',
  'do', 'does', 'did', 'doing', 'done', 'can', 'could', 'will', 'would', 'shall', 'should',
  'may', 'might', 'must', 'ought',
  // contractions
  "it's", "don't", "doesn't", "didn't", "isn't", "aren't", "wasn't", "weren't", "can't",
  "won't", "wouldn't", "shouldn't", "couldn't", "i'm", "you're", "we're", "they're",
  "i've", "you've", "we've", "they've", "i'll", "you'll", "we'll", "they'll", "that's",
  "there's", "let's", "he's", "she's",
  // common particles and adverbs that glue sentences together
  'not', 'there', 'here', 'also', 'just', 'only', 'very', 'too', 'even', 'still',
  'again', 'ever', 'never', 'always', 'often', 'now', 'well',
]);
