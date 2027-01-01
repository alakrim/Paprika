# Paprika Writing Guide: NO SLOP Filter & Class Voices

Every player facing string in Paprika (dialogues, barks, quests, chronicles, shrines, items, skills, location taglines, lore notes, and UI messages) must follow this guide and pass `npm run noslop`.

---

## 1. Hard Forbidden Punctuation and Formatting

1. **Zero dashes of any kind (`-`, `–`, `—`).**
   - Hyphens, en dashes, and em dashes are **completely forbidden** in all player facing text.
   - Write compound concepts as two separate words or one closed word: `river fish`, `fair minded`, `soft hearted`, `heart ore`, `fire casting`, `well bucket`, `northeast`, `southeast`, `northwest`, `southwest`, `star reader`, `war drum`, `three days`.
   - Write ranges with words: `keys 1 to 4`, `two or three days`.
   - Write attributions without dashes: `Signed, H.` or `D. of Korrhold` instead of `— H.` or `— D.`.
   - Write interruptions with commas, periods, or natural phrasing, never cut off dashes.
2. **Zero faux dramatic ellipsis stutters (`…` or `...`).**
   - Never start a sentence with `…` (`…Thank you.`, `…It would explain the hat.`, `…I see.`) or use mid sentence hesitation stutters (`You are the one with the… yes.`).
3. **Zero ALL CAPS emphasis words in normal prose.**
   - Do not shout single words for quirky comic timing (`GIVING`, `STILL`, `SO`, `HEAVY`, `YEARS`, `BORING`, `ME`, `ARE`, `LUCK`, `FINE`, `HAVE`). Let word choice carry emphasis.

---

## 2. Prohibited AIsms and Slop Patterns

1. **Two Beat Mic Drop Epigrams (`[Setup]. [Dry stinger].`)**
   - *Banned:* `"The crown broke. The city pretends it did not notice."`, `"Heavy, honest."`, `"Real mass, real consequences."`, `"Washes off. Mostly."`, `"Pens for a thousand. Today, a jackdaw."`, `"The ground has opinions."`
   - *Why:* When every item, street sign, and peasant tries to land a quotable punchline, real turning points lose all weight.
2. **Synthetic Echo Negation and Paradox Loops**
   - *Banned:* `"I knew it. I did not know it. But I knew it."`, `"It was nothing. It was not nothing."`, `"I am fine. Thank you. I am not fine."`, `"These are different things."`, `"and those are two different things"`, `"Stairs. Not all stairs."`, `"It is not X, it is Y."`
3. **Domestic Bathos Prop Crutches**
   - *Banned:* Manufacturing dry irony out of repeated domestic props (`spoon`, `ladder`, `bucket`, `coat`, `shoes`, `soup`, `bread in the oven`, `onions`, `goose`, `kettle`, `chair`, `wall`).
   - *Banned examples:* `"I am not angry. I am holding a spoon."`, `"The ferry is tied to a tree, and so is the ferryman."`, `"I have bread in the oven. I will always have bread in the oven."`, `"There is a cat in the mill, and it is the boss of the mill."`
4. **Characters Explaining Their Own Subtext**
   - *Banned:* Essay like self narration (`"If I ask, I am the one asking. If you ask, it is only conversation."`, `"I thought I would ask, so that I could stop thinking it."`, `"I have become very stupid, and I recommend it."`).
   - *Fix:* State concrete stakes, fears, prices, debts, injuries, weather, or grudges plainly.
5. **Faux Casual Indie Narrator Punchlines**
   - *Banned:* `"which is how you know"`, `"surprisingly well"`, `"nobody admits"`, `"design flaw"`, `"I checked"`, `"ask yourself why"`, `"think about that"`, `"coincidence, I am sure"`, `"mostly listening"`, `"marginally"`, `"for no reason"`, `"in case."`
6. **Generic LLM Fantasy Clichés**
   - *Banned:* `"whispers of"`, `"echoes of"`, `"weight of"`, `"tapestry"`, `"testament to"`, `"unspoken"`, `"lingers"`, `"a quiet kind of"`, `"in its own way"`, `"speaks volumes"`.

---

## 3. Social Class and Personality Voice Registers

No two social classes should sound like the same writer. Use `src/sim/register.ts` (`socialClass`, `toneOf`, `voiced`, `byTone`) for dynamic NPC lines, and write handcrafted NPCs (`src/world/locations/`, `src/schools/`, `src/wilds/`) in their true station and temperament.

### Seven Social Classes (`SocialClass`)

| Class | Who Belongs Here | How They Speak |
| :--- | :--- | :--- |
| **`noble`** | Rulers, titled gentry, high prestige (`pre >= 65`), regents, thanes, lords | Measured, formal, full sentences, few contractions. Speaks of charters, estates, tithes, order, bloodlines, and obligation. Expects deference and rarely explains themselves twice. |
| **`clergy`** | Priests, scribes, alchemists, scholars, Cinder ascetics, school masters | Deliberate, structured, grounded in concrete ritual, doctrine, ledgers, herbs, or craft discipline. Solemn when sincere, pedantic when proud. Never cheeky. |
| **`merchant`** | Merchants, traders, smiths, artisans, innkeepers, bakers | Practical, brisk, alert to coin, weight, supply, spoilage, road safety, and local gossip that affects business. Friendly to paying customers, sharp about debt. |
| **`martial`** | Guards, warriors, hunters, slavers, watch captains | Direct, clipped, tactical. Short clauses focused on gear, gates, watch shifts, tracks, rations, orders, and threats. Blunt imperatives, zero literary flourish. |
| **`common`** | Farmers, miners, lumberjacks, fishers, herders, porters, labourers | Plainspoken vernacular with natural contractions (`don't`, `won't`, `can't`, `it's`, `I've`). Grounded in harvests, wet timber, sore backs, kin, rent, and neighbors. |
| **`outcast`** | Thralls, beggars, Crow outlaws, Gull smugglers | Wary, guarded, streetwise. Thralls and beggars keep sentences short and watch who is listening; outlaws and smugglers use rougher slang, cynical pragmatism, and distrust of banners. |
| **`child`** | Children (`job === 'child'`) | Concrete, literal, curious, direct. Asks simple questions about animals, weapons, bruises, chores, and places. Never speaks like a miniature deadpan comedian. |

### Four Personality Temperaments (`Tone`)

| Tone | Driven By | Surface Shift |
| :--- | :--- | :--- |
| **`warm`** | High `gentle`, `tender`, or `social` | Neighborly, helpful, offers practical care or encouragement without melodrama. |
| **`blunt`** | High `temper` or low `gentle` / `patient` | Impatient, prickly, cuts to the point, pushes back quickly. |
| **`sly`** | High `cunning` or low `honest` | Hedging, fishing for leverage, trading favors, watching reactions. |
| **`wary`** | Low `nerve` or low `bold` | Cautious, checks exits and bystanders, worries about fallout and costs. |

---

## 4. Surface Tone Split (Non-NPC Text)

- **UI, tooltips, settings, item stats, world news (`#news`):** Grounded and plain. Scannable in two seconds on a phone screen.
- **Shrines, relics, bosses, ancient ruins, the Walking Hill:** Spare, concrete, folkloric. Imagery of ash, salt, iron, stone, frost, and vows—never modern irony.
