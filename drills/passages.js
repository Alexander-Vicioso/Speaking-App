// Practice material. Passages and model sentences are from published speeches and books in the public domain.
export const PASSAGES = [
  { text: "The world will little note, nor long remember what we say here, but it can never forget what they did here.", who: "Abraham Lincoln, Gettysburg Address, 1863" },
  { text: "If there is no struggle there is no progress. Those who profess to favor freedom and yet deprecate agitation are men who want crops without plowing up the ground; they want rain without thunder and lightning. They want the ocean without the awful roar of its many waters.", who: "Frederick Douglass, West India Emancipation, 1857" },
  { text: "So, first of all, let me assert my firm belief that the only thing we have to fear is fear itself, nameless, unreasoning, unjustified terror which paralyzes needed efforts to convert retreat into advance.", who: "Franklin D. Roosevelt, First Inaugural Address, 1933" },
  { text: "Let every nation know, whether it wishes us well or ill, that we shall pay any price, bear any burden, meet any hardship, support any friend, oppose any foe, in order to assure the survival and the success of liberty.", who: "John F. Kennedy, Inaugural Address, 1961" },
  { text: "Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure. We are met on a great battlefield of that war. We have come to dedicate a portion of that field, as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this.", who: "Abraham Lincoln, Gettysburg Address, 1863" },
];

// Sounds that are often confused. The words are ordinary pairs and the sentences are our own.
export const SOUNDS = [
  { id: "th-t", name: "th and t", example: "thin, tin", how: "For th, let the tip of your tongue show between your teeth and keep the air moving. For t, press the tongue behind your teeth, then release.",
    pairs: [["thin", "tin"], ["thank", "tank"], ["three", "tree"], ["thought", "taught"], ["path", "pat"], ["both", "boat"]],
    text: "I thought both paths led to the theater. Three months is short compared with thirty years. The truth is worth more than a thousand excuses." },
  { id: "th-d", name: "th and d", example: "they, day", how: "Both use your voice. For th, the tongue touches the teeth and the sound continues. For d, the tongue stops the air completely.",
    pairs: [["they", "day"], ["then", "den"], ["though", "dough"], ["those", "doze"], ["breathe", "breed"], ["lather", "ladder"]],
    text: "They would rather gather there than drive the other way. My brother breathes easily in this weather. Those who doubt the idea should hear the whole argument." },
  { id: "endings", name: "Final consonants", example: "past, pass", how: "Finish the last sound before you start the next word. Final t and d are the first sounds to disappear in quick speech.",
    pairs: [["past", "pass"], ["guest", "guess"], ["mist", "miss"], ["bold", "bowl"], ["mind", "mine"], ["field", "feel"]],
    text: "I asked the first guest to find the last field. The next test had the best facts on its list. She kept most of the old gold and sold the rest." },
  { id: "t-d", name: "Final t and d", example: "seat, seed", how: "The vowel is shorter before t and longer before d. Your voice continues through the d.",
    pairs: [["seat", "seed"], ["bet", "bed"], ["bat", "bad"], ["cot", "cod"], ["wrote", "rode"], ["bright", "bride"]],
    text: "She put the bat beside the bed and shut the lid. The road was wide, but the cart hit the side. He said he had not decided what to eat." },
  { id: "p-b", name: "p and b", example: "pack, back", how: "Your lips close for both. Release a small burst of air for p. Use your voice, with no burst, for b.",
    pairs: [["pack", "back"], ["pie", "buy"], ["pair", "bear"], ["cap", "cab"], ["rope", "robe"], ["simple", "symbol"]],
    text: "Pack the big box before the boat pulls up. Bob keeps a pair of books about public speaking. A simple problem became a symbol of poor planning." },
  { id: "s-sh", name: "s and sh", example: "sip, ship", how: "For s, keep your lips relaxed and the tongue close behind your teeth. For sh, draw the tongue back slightly and round your lips.",
    pairs: [["sip", "ship"], ["see", "she"], ["sell", "shell"], ["self", "shelf"], ["lease", "leash"], ["mass", "mash"]],
    text: "She should see the shop before the sale finishes. Some of the shelves were still in the shipping box. I wish the session had started sooner." },
  { id: "v-w", name: "v and w", example: "vest, west", how: "For v, touch your upper teeth to your lower lip. For w, round both lips and don't let the teeth touch.",
    pairs: [["vest", "west"], ["vine", "wine"], ["vent", "went"], ["verse", "worse"], ["veil", "whale"], ["vow", "wow"]],
    text: "We never wanted to visit the village in winter. The view was worth every wave of the voyage. Vivian waited while the driver moved the van." },
  { id: "r-l", name: "r and l", example: "right, light", how: "For l, the tongue tip touches the ridge behind your teeth. For r, it touches nothing.",
    pairs: [["right", "light"], ["road", "load"], ["wrong", "long"], ["pray", "play"], ["fry", "fly"], ["correct", "collect"]],
    text: "The right light on the road led us all along. Please read the long letter aloud for Rachel. Larry really learned to row on the river." },
  { id: "n-ng", name: "n and ng", example: "thin, thing", how: "For n, the tongue tip is up behind the teeth. For ng, the back of the tongue lifts instead. Keep the ng in words that end in -ing.",
    pairs: [["thin", "thing"], ["sin", "sing"], ["win", "wing"], ["ran", "rang"], ["ban", "bang"], ["run", "rung"]],
    text: "Bring the thing you were working on this morning. Nothing is wrong with planning and then changing the plan. The king was running along the long wing of the inn." },
  { id: "i-ee", name: "Short i and long e", example: "ship, sheep", how: "For long e, spread your lips and hold the vowel. For short i, relax your mouth and keep it brief.",
    pairs: [["ship", "sheep"], ["bit", "beat"], ["live", "leave"], ["fill", "feel"], ["sit", "seat"], ["list", "least"]],
    text: "Each of the six keys will fit this green tin. He did feel a bit weak at the beach this week. Leave the list on the seat and sit still for me." },
];

// `say` is how to deliver it.
export const TECHNIQUES = [
  { id: "claim", name: "Plain claim", term: "assertion", use: "States a position with no hedging, so listeners know exactly where you stand.",
    build: ["State your position in ten words or fewer.", "Remove \"I think\", \"kind of\" and \"maybe\".", "Give one reason if you need it, then stop."],
    line: "A house divided against itself cannot stand.", who: "Abraham Lincoln, House Divided speech, 1858", check: "Would someone who disagrees know exactly what to argue with?",
    say: "Let your pitch fall on the last word, then stay silent for two seconds. Silence reads as certainty." },
  { id: "concede", name: "Concede and reframe", term: "concession", use: "Admits the obvious objection first, which earns trust, then moves the listener to the point you want to discuss.",
    build: ["Name what the other side has right.", "Turn with but.", "State the larger point, and end there."],
    line: "We choose to go to the moon in this decade and do the other things, not because they are easy, but because they are hard.", who: "John F. Kennedy, Rice University, 1962", check: "Did you admit something real, and does the second half matter more?",
    say: "Say the concession quickly and lightly. Slow down after but." },
  { id: "distinction", name: "Distinction", term: "distinctio", use: "Separates two ideas that people treat as one, which lets you set the terms of the discussion.",
    build: ["Take the word everyone is using.", "Say what it isn't.", "Name the thing you actually mean."],
    line: "The difference between the almost right word and the right word is really a large matter. 'Tis the difference between the lightning-bug and the lightning.", who: "Mark Twain, letter to George Bainton, 1888", check: "Does the difference change what someone would do?",
    say: "Pause between the two words so that the listener has time to separate them." },
  { id: "three", name: "Rule of three", term: "tricolon", use: "Makes a claim feel complete. Two items sound like a pair, and four sound like a list.",
    build: ["Choose three points in the same grammatical form.", "Order them so that the last is the longest or the strongest.", "Stop after the third."],
    line: "With malice toward none, with charity for all, with firmness in the right.", who: "Abraham Lincoln, Second Inaugural Address, 1865 (excerpt)", check: "Do all three parts share the same form, with the strongest last?",
    say: "Keep the first two level and quick. Slow down for the third." },
  { id: "contrast", name: "Contrast", term: "antithesis", use: "Sharpens a position by placing it directly beside its opposite.",
    build: ["State one side in a short clause.", "State the opposite in a clause with the same shape.", "Change only the words that carry the difference."],
    line: "If a free society cannot help the many who are poor, it cannot save the few who are rich.", who: "John F. Kennedy, Inaugural Address, 1961", check: "Do the two halves match in shape and oppose each other in meaning?",
    say: "Pause at the turn. Stress only the words that oppose each other." },
  { id: "opening", name: "Repeated opening", term: "anaphora", use: "Builds momentum. Listeners remember the repeated words, so repeat the ones that matter.",
    build: ["Choose the words you most want remembered.", "Begin two or three clauses with them.", "Change what follows each time."],
    line: "We can not dedicate, we can not consecrate, we can not hallow this ground.", who: "Abraham Lincoln, Gettysburg Address, 1863", check: "Are the repeated words the ones you want remembered?",
    say: "Give the repeated words the same rhythm each time, and let the volume rise." },
  { id: "ending", name: "Repeated ending", term: "epistrophe", use: "Returns every clause to the same idea, which makes the conclusion feel unavoidable.",
    build: ["Choose the word or phrase you want to land on.", "Write two or three clauses that end with it.", "Keep the clauses short."],
    line: "Government of the people, by the people, for the people, shall not perish from the earth.", who: "Abraham Lincoln, Gettysburg Address, 1863", check: "Does each clause arrive at the same word?",
    say: "Land on the repeated word each time. Pause before the last one." },
  { id: "chain", name: "Chain", term: "anadiplosis", use: "Shows how one thing leads to another. The chain sounds logical, so check that each link is true.",
    build: ["Begin with a cause.", "Use the last word of each clause to open the next one.", "Stop at the result you want to stress."],
    line: "For want of a nail the shoe was lost; for want of a shoe the horse was lost; and for want of a horse the rider was lost.", who: "Benjamin Franklin, The Way to Wealth, 1758", check: "Is every link in the chain true?",
    say: "Stress each word when it first appears, and speed up slightly as the chain moves." },
  { id: "reversal", name: "Reversal", term: "chiasmus", use: "Turns a phrase around to correct how people see a relationship.",
    build: ["Write a clause that connects two things.", "Swap their positions in the second clause.", "Confirm that the reversed half says something true and different."],
    line: "Ask not what your country can do for you, ask what you can do for your country.", who: "John F. Kennedy, Inaugural Address, 1961", check: "Does the second half say something the first half doesn't?",
    say: "Say the first half evenly. Slow the second half so that the reversal is heard." },
];

export const STORY_PROMPTS = ["trip", "argument", "mistake", "gift", "surprise", "job or class", "risk you took", "piece of advice"]
  .flatMap((what) => ["first", "last", "best", "worst"].map((which) => `Your ${which} ${what}`));

// Lines from speakers who aren't in the public domain. The file is only in the private copy of the app.
export const voices = () => fetch(new URL("../words/voices.json", import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
