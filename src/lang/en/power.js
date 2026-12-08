// Our own list of English "power words" for titles (SPEC 7.3): words that add
// urgency, curiosity, value, trust or emotion. Click-through heuristic only.
export const POWER_WORDS = `
absolute amazing astonishing authentic awesome backed beautiful best bestselling better
bold bonus breakthrough brilliant budget certified cheap cheat checklist clever complete
confidential crucial definitive delightful discover easy effortless elite epic essential
exclusive expert explained exposed extraordinary fast fearless fix forbidden free fresh
genius genuine guaranteed handpicked hidden honest huge hurry ideal immediately important
incredible insider inspiring instant instantly jaw-dropping killer latest legendary lifetime
limited little-known love lucrative magic massive master mistakes must-have mind-blowing
new now perfect powerful premium priceless proven quick quickly rare ready real reliable
remarkable revealed revolutionary rich safe save secret secrets sensational shocking simple
simply smart special spectacular step-by-step stunning successful super superior surprising
tested this today top tremendous truth ultimate unbelievable uncovered unique unlimited
unlock unusual urgent useful valuable vital warning wealth winning wonderful worst wow
blueprint shortcut hack hacks tricks tips ways reasons lessons strategies foolproof
painless smooth affordable bargain deal discount profit boost skyrocket transform
dominate crush beat win worry pitfall avoid danger dangerous fail failure lies myth myths
scam trap mistake regret disaster lazy beginner beginners pro pros advanced ultimate
critical essential everything nothing never always instantly secretly finally
`
  .trim()
  .split(/\s+/);
