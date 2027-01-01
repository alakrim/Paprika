// Automated NO-SLOP dialogue and prose filter for Paprika.
// Uses the TypeScript compiler AST to inspect all player-facing string literals and template literals.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(process.cwd(), 'src');

// Pure graphics/physics/audio/math/world-geometry plumbing files with no player prose.
const SKIP_DIRS = new Set(['render', 'physics', 'core', 'audio']);
const SKIP_FILES = new Set([
  'src/world/materials.ts',
  'src/world/builder.ts',
  'src/world/facade.ts',
  'src/world/realm.ts',
  'src/world/overworld.ts',
  'src/world/location.ts',
  'src/world/worldgen.ts',
  'src/ui/input.ts',
  'src/sim/path.ts',
  'src/sim/ruin.ts',
  'src/sim/shelf.ts',
  'src/sim/psyche.ts',
  'src/sim/register.ts',
  'src/game/fx.ts',
  'src/game/parts.ts',
  'src/game/hero.ts',
  'src/wilds/ecology.ts',
  'src/wilds/herds.ts',
  'src/wilds/hut.ts',
  'src/wilds/mouth.ts',
  'src/works/shapes.ts',
  'src/schools/halls.ts',
  'src/preview.ts',
  'src/war.ts',
  'src/bench.ts',
]);

// Property keys whose values are internal IDs, slugs, CSS, or technical metadata, not prose.
const TECH_PROP_KEYS = new Set([
  'id', 'loc', 'in', 'from', 'to', 'target', 'part', 'realm', 'faction', 'race', 'job', 'role',
  'shop', 'weapon', 'weaponId', 'holdWeapon', 'kind', 'body', 'mat', 'mat2', 'branch', 'glyph',
  'color', 'className', 'href', 'src', 'key', 'seat', 'home', 'school', 'art', 'skill', 'mood',
  'icon', 'anim', 'req', 'by', 'own', 'k', 'e', 'v', 's', 'o', 'g', 'p', 'c', 'b', 'a', 'st',
  'style', 'type', 'tag', 'biome', 'cave', 'den', 'base', 'prefix', 'suffix', 'slug',
]);

// Callee method/function names whose string arguments are technical selectors/IDs/events.
const TECH_CALLEES = new Set([
  '$', 'querySelector', 'querySelectorAll', 'getElementById', 'createElement', 'closest',
  'addEventListener', 'removeEventListener', 'getAttribute', 'setAttribute', 'hasAttribute',
  'removeAttribute', 'getItem', 'setItem', 'removeItem', 'sfx', 'play', 'matchMedia',
  'getContext', 'includes', 'startsWith', 'endsWith', 'split', 'join', 'replace',
  'indexOf', 'has', 'get', 'delete', 'add', 'filter', 'find', 'some', 'every',
  'classList', 'toggle', 'contains', 'remove', 'setProperty', 'log', 'warn', 'error',
  'facet', 'value', 'talent', 'nudgeFacet', 'nudgeValue', 'rank', 'good', 'makeCreature',
  'makePerson', 'enter', 'spot', 'spots', 'settlements', 'parts', 'each', 'fresh', 'once',
  'feel', 'drop', 'on', 'off', 'emit', 'dataset', 'style', 'can', 'learn', 'take', 'hasArt',
  'sheet', 'exec', 'test', 'match', 'URLSearchParams', 'Rng',
]);

// Allowed uppercase abbreviations or non-slop short tokens.
const ALLOWED_ALLCAPS = new Set([
  'WASD', 'FPS', 'HP', 'XP', 'MP', 'UI', 'NPC', 'NPCs', 'AI', 'OK', 'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII',
  'E', 'Q', 'H', 'M', 'K', 'I', 'A', 'B', 'C', 'D', 'F', 'G', 'J', 'L', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  'NE', 'NW', 'SE', 'SW', 'AM', 'PM',
]);

interface Finding {
  file: string;
  line: number;
  rule: string;
  detail: string;
  text: string;
}

const SLOP_PHRASES: [RegExp, string][] = [
  [/\bwhich is how you know\b/i, 'Faux-knowing punchline ("which is how you know")'],
  [/\bth(ose|ese) are (two )?different things\b/i, 'Synthetic contrast cliché ("different things")'],
  [/\bit was nothing\.\s*it was not nothing\b/i, 'Echo-negation loop'],
  [/\bi am not angry\b/i, 'Deadpan denial cliché ("I am not angry")'],
  [/\bholding a spoon\b|\bbread in the oven\b|\bunclaimed goose\b|\bdancing bear who is not a bear\b/i, 'Domestic bathos prop cliché'],
  [/\bnobody admits\b/i, 'Faux-deadpan narrator trope ("nobody admits")'],
  [/\bsurprisingly well\b/i, 'Faux-casual understatement ("surprisingly well")'],
  [/\bdesign flaw\b/i, 'Anachronistic modern-ironic phrasing ("design flaw")'],
  [/\bmarginally\b/i, 'Dry modern-ironic adverb ("marginally")'],
  [/\bask yourself why\b/i, 'Rhetorical stinger ("ask yourself why")'],
  [/\bthink about that\b/i, 'Mic-drop stinger ("think about that")'],
  [/\bcoincidence,\s*i['’]?m sure\b/i, 'Sarcastic cliché ("coincidence, I am sure")'],
  [/\bthe ground has opinions\b/i, 'Quirky deadpan cliché'],
  [/\breal mass,\s*real consequences\b/i, 'Two-beat AI copywriting slogan'],
  [/\bi checked\./i, 'Quirky deadpan stinger ("I checked.")'],
  [/\bi have looked\./i, 'Quirky deadpan stinger ("I have looked.")'],
  [/\bmostly listening\./i, 'Deadpan punchline ("Mostly listening.")'],
  [/\bi knew it\.\s*i did not know it\b/i, 'Echo-negation loop'],
  [/\bi am fine\.\s*thank you\.\s*i am not fine\b/i, 'Echo-negation loop'],
  [/\bthat is the whole (of it|religion)\b/i, 'Grandiose summary cliché'],
  [/\bmore or less not stopped\b/i, 'Wry understatement cliché'],
  [/\bi have become very stupid,\s*and i recommend it\b/i, 'Self-narrating subtext cliché'],
  [/\bif i ask,\s*i am the one asking\b/i, 'Self-narrating subtext cliché'],
  [/\bi thought i would ask,\s*so that i could stop thinking it\b/i, 'Self-narrating subtext cliché'],
  [/\bit is a small town for a big ear\b/i, 'Epigram cliché'],
  [/\bwhispers of\b|\bechoes of\b|\btapestry\b|\btestament to\b|\bunspoken\b|\ba quiet kind of\b|\bspeaks volumes\b|\bin its own way\b/i, 'Generic LLM fantasy cliché'],
  [/\.\s+(mostly|quietly|slowly|eventually|sincerely|personally|apparently|presumably|in case|for no reason|not yet|usually|hardly|barely)\.?$/i, 'Trailing 1-2 word mic-drop fragment'],
  [/\bnot\s+[a-z]+\.\s+just\s+/i, 'Two-beat negation contrast ("Not X. Just Y.")'],
  [/\bnot all\s+[a-z ]+\.\s+(enough|one|only)\b/i, 'Two-beat negation epigram ("Not all X. Enough/One...")'],
  [/\bit is not\s+[^.!?]{2,35}\.\s+it is\s+/i, 'Antithetical AI contrast ("It is not X. It is Y.")'],
  [/\bthat is (also )?the (problem|point|catch|comfort|good part|frightening part)\.?$/i, 'Self-explaining stinger ("That is the point/problem/catch.")'],
  [/\bwhich was my mistake\.?$/i, 'Wry deadpan stinger'],
  [/\bwhich makes it worse\.?$/i, 'Wry deadpan stinger'],
  [/\bwhich was worse\.?$/i, 'Wry deadpan stinger'],
  [/\bboth sentences are true\.?$/i, 'Self-referential AI aphorism ("Both sentences are true.")'],
  [/\bfor no reason\.?$/i, 'Quirky deadpan stinger ("For no reason.")'],
  [/\bdo not ask\.?$/i, 'Overused deadpan stinger'],
  [/\byou know which ones\.?$/i, 'Winking narrator stinger'],
  [/\bthere is that\.?$/i, 'Wry deadpan filler'],
  [/\bso there we are\.?$/i, 'Wry deadpan filler'],
  [/\bnot about [^.!?]{2,30}\.\s*it is about\b/i, 'Two-beat AI contrast ("Not about X. It is about Y.")'],
  [/\bsomeone bled for this\b/i, 'Overwrought micro-tagline'],
  [/\bheavy,\s*honest\.?$/i, 'Two-word AI copywriting cliché'],
  [/\bpretends it did not notice\b/i, 'Two-beat mic-drop cliché'],
  [/\band (so )?(is|are|did|do) (the|some|most)\b[^.!?]{0,28}\.?$/i, 'Zeugma/wry parallel punchline ("and so is the ferryman / and so do some other things")'],
  [/\bthe rest is paperwork\b/i, 'Anachronistic modern-ironic punchline'],
  [/\bask me on a worse day\b/i, 'Quirky deadpan stock line'],
  [/\bnow it is not even that\b/i, 'Deadpan reversal stinger'],
  [/\bthe wall has been better company\b/i, 'Self-conscious indie-playwright quip'],
  [/\bnot a fair person,\s*but is a tired one\b/i, 'Two-beat antithetical aphorism'],
  [/\bonly good news i have\b/i, 'Wry deadpan stinger'],
  [/\bwho is not a bear\b/i, 'Quirky surreal bathos cliché'],
  [/\bboss of the mill\b/i, 'Quirky deadpan animal joke'],
  [/\brun out of names and chairs\b/i, 'Domestic bathos joke'],
  [/\bvery old spoon\b/i, 'Domestic bathos prop crutch'],
  [/\bdivided the pans\b/i, 'Domestic bathos euphemism'],
  [/\btold,\s*slowly\b/i, 'Dry adverb punchline ("told, slowly")'],
];

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    const rel = path.relative(process.cwd(), full).replace(/\\/g, '/');
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(ent.name)) continue;
      collectFiles(full, out);
    } else if (ent.isFile() && ent.name.endsWith('.ts')) {
      if (SKIP_FILES.has(rel)) continue;
      out.push(full);
    }
  }
  return out;
}

function stripHtmlTags(s: string): string {
  // Replace HTML tags with a space so CSS attributes like min-width or class="foo-bar" are ignored,
  // while visible text inside tags IS inspected!
  return s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function isTechnicalLiteral(text: string, node: ts.Node): boolean {
  const raw = text.trim();
  if (!raw) return true;

  // Imports / exports
  if (ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent)) return true;

  // Object property key: { 'drovers-stance': ... }
  if (ts.isPropertyAssignment(node.parent) && node.parent.name === node) return true;

  // Computed property access: MAP['drovers-stance']
  if (ts.isElementAccessExpression(node.parent) && node.parent.argumentExpression === node) return true;

  // Type literal / union type
  if (ts.isLiteralTypeNode(node.parent)) return true;

  // Switch case value: case 'squeezed':
  if (ts.isCaseClause(node.parent) && node.parent.expression === node) return true;

  // Comparison against constant string: x === 'cinder-crown'
  if (
    ts.isBinaryExpression(node.parent) &&
    [
      ts.SyntaxKind.EqualsEqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ts.SyntaxKind.EqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsToken,
    ].includes(node.parent.operatorToken.kind)
  ) {
    return true;
  }

  // Property assignment to a technical key
  if (ts.isPropertyAssignment(node.parent) && node.parent.initializer === node) {
    const key = ts.isIdentifier(node.parent.name)
      ? node.parent.name.text
      : ts.isStringLiteral(node.parent.name)
        ? node.parent.name.text
        : '';
    if (TECH_PROP_KEYS.has(key)) return true;
  }

  // Call argument to known technical functions/methods
  if (ts.isCallExpression(node.parent)) {
    const expr = node.parent.expression;
    const callee = ts.isIdentifier(expr)
      ? expr.text
      : ts.isPropertyAccessExpression(expr)
        ? expr.name.text
        : '';
    if (TECH_CALLEES.has(callee)) return true;
  }

  // Pure CSS selector, URL, hex color, file path, single slug identifier, or format token
  if (/^[#.][a-zA-Z0-9_-]+(\s+[#.a-zA-Z0-9_:*\[\]="'>-]+)*$/.test(raw)) return true;
  if (/^#[0-9a-fA-F]{3,8}$/.test(raw)) return true;
  if (/^[a-z0-9]+([_:/.-][a-z0-9]+)+$/i.test(raw) && !raw.includes(' ')) return true;
  if (/^[a-zA-Z0-9_]+$/.test(raw)) return true;
  if (/^(\.\.?\/|https?:\/\/)/.test(raw)) return true;
  if (/^font|rgb\(|rgba\(|px |rem |em |vh |vw |var\(--/.test(raw)) return true;
  if (/^[-+*/=<>^|,.:;!@#$%&~`'"]+$/.test(raw)) return true;
  if (/^[a-z0-9_-]+\s*:\s*[^ ]+$/i.test(raw)) return true;

  // Inside an HTML template where the chunk is purely HTML markup/attributes with no prose
  if (raw.includes('<') && raw.includes('>') && stripHtmlTags(raw).length === 0) return true;
  // Template chunk that starts/ends mid-attribute (e.g. 'style="color:' or '" class="foo">')
  if (/^["']?\s*(style|class|id|data-[a-z]+|role|aria-hidden|viewBox|stroke|fill|transform|preserveAspectRatio|width|height|x|y|x1|y1|x2|y2|r|min|max|step|value|type|maxlength|autocomplete|spellcheck)=/i.test(raw)) return true;
  if (/^(border-color|color|width|height|font-size|padding|margin|min-width|white-space|flex|overflow-x)\s*:/i.test(raw)) return true;

  return false;
}

function checkText(file: string, line: number, raw: string, findings: Finding[]) {
  const clean = stripHtmlTags(raw);
  if (!clean) return;
  // Skip pure numbers, pure symbols, or single lowercase slugs / ID prefixes
  if (/^[0-9.,%+\s:()cxs/]+$/i.test(clean)) return;
  if (/^[a-z0-9]+(-[a-z0-9]+)+$/.test(clean)) return; // pure kebab-case id like 'vael-auren'
  if (/^[a-z0-9_]+-$/.test(clean)) return; // pure id prefix like 'kin-', 'watch-', 'society-'
  if (/^den-\d+$/i.test(clean)) return;
  if (/^[a-z]+-[a-z]+-$/.test(clean)) return; // id prefix like 'minds-' or 'relic-'

  // 1. HARD RULE: Zero dashes (-, –, —) in player-facing text
  if (/[-–—]/.test(clean)) {
    // Allow negative math formatting only if literally just "-1" etc. (already skipped above)
    // Ignore CSS font strings like "JetBrains Mono" (no dash anyway) or SVG dasharray
    if (!/^\d+\s+\d+$/.test(clean) && !/stroke-dasharray|text-anchor|font-size/.test(raw)) {
      findings.push({ file, line, rule: 'NO_DASH', detail: 'Forbidden dash character (-, –, or —) in player-facing text', text: clean });
    }
  }

  // 2. HARD RULE: Zero faux-dramatic ellipsis stutters
  if (/…|\.\.\./.test(clean)) {
    // Allow UI button suffix like "Ask about…" ONLY if we want? Actually keep UI menu prompts clean or check strictly!
    // Wait: let's flag mid-sentence or leading ellipsis stutters (`…Word`, `word…`, `...word`), while allowing clean trailing menu prompt `…` ONLY if not dialogue? Better: flag ALL `…` and `...` in dialogue/prose!
    if (!/^(Ask about|Say something|Pass on something you heard|Start a rumour|About )/.test(clean)) {
      findings.push({ file, line, rule: 'NO_ELLIPSIS_STUTTER', detail: 'Forbidden ellipsis stutter (… or ...)', text: clean });
    }
  }

  // 3. HARD RULE: Zero ALL-CAPS emphasis words inside normal prose sentences
  const words = clean.match(/\b[A-Z]{2,}\b/g) ?? [];
  const lowerWords = clean.match(/\b[a-z]{2,}\b/g) ?? [];
  if (lowerWords.length >= 2) {
    for (const w of words) {
      if (!ALLOWED_ALLCAPS.has(w)) {
        findings.push({ file, line, rule: 'NO_ALLCAPS_EMPHASIS', detail: `Forbidden ALL-CAPS emphasis word "${w}"`, text: clean });
        break;
      }
    }
  }

  // 4. HARD RULE: Banned AIsm phrases & slop patterns
  for (const [rx, desc] of SLOP_PHRASES) {
    if (rx.test(clean)) {
      findings.push({ file, line, rule: 'NO_SLOP_PHRASE', detail: desc, text: clean });
    }
  }

  // 5. HARD RULE: Echo-negation repetition ("Word. Not word." / "X. Not X.")
  if (/\b([a-z]{3,})\.\s+not\s+(all\s+)?\1\b/i.test(clean)) {
    findings.push({ file, line, rule: 'NO_ECHO_LOOP', detail: 'Echo-negation loop ("X. Not X.")', text: clean });
  }
}

function scanFile(fullPath: string, findings: Finding[]) {
  const rel = path.relative(process.cwd(), fullPath).replace(/\\/g, '/');
  const content = fs.readFileSync(fullPath, 'utf8');
  const sf = ts.createSourceFile(fullPath, content, ts.ScriptTarget.Latest, true);

  function visit(node: ts.Node) {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isTechnicalLiteral(node.text, node)) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        checkText(rel, line + 1, node.text, findings);
      }
    } else if (ts.isTemplateExpression(node)) {
      // Reconstruct template with placeholder tokens for interpolations so cross-span patterns are caught,
      // while avoiding false positives from HTML attributes in markup templates!
      const parts: string[] = [node.head.text];
      for (const span of node.templateSpans) {
        parts.push('__expr__');
        parts.push(span.literal.text);
      }
      const joined = parts.join('');
      if (!isTechnicalLiteral(joined, node)) {
        // Ignore pure HTML wrapper templates where dashes only exist in attributes (stripHtmlTags handles that)
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        // Also ignore pure ID templates like `minds-${k}-${id}` or `den-${id}` or `q:${id}`
        const stripped = stripHtmlTags(joined);
        const looksLikeId = /^[a-z0-9_.:|/-]+$/i.test(stripped) && !stripped.includes(' ');
        if (!looksLikeId) {
          checkText(rel, line + 1, joined, findings);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
}

const files = collectFiles(ROOT);
const findings: Finding[] = [];
for (const f of files) scanFile(f, findings);

const byFile = new Map<string, Finding[]>();
for (const f of findings) {
  const list = byFile.get(f.file) ?? [];
  list.push(f);
  byFile.set(f.file, list);
}

const byRule = new Map<string, number>();
for (const f of findings) byRule.set(f.rule, (byRule.get(f.rule) ?? 0) + 1);

if (findings.length === 0) {
  console.log(`NO-SLOP CHECK PASSED: 0 violations across ${files.length} files.`);
  process.exit(0);
}

console.log(`NO-SLOP CHECK FAILED: ${findings.length} violation(s) across ${byFile.size} / ${files.length} files.\n`);
console.log('Summary by rule:');
for (const [r, c] of [...byRule.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${r}: ${c}`);
}
console.log('');

const limit = process.argv.includes('--all') ? Infinity : 80;
let shown = 0;
for (const [file, list] of [...byFile.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${file} (${list.length}):`);
  for (const item of list) {
    if (shown >= limit) break;
    console.log(`  L${item.line} [${item.rule}] ${item.detail}`);
    console.log(`    "${item.text.slice(0, 140)}${item.text.length > 140 ? ' [...]' : ''}"`);
    shown++;
  }
  if (shown >= limit) break;
}
if (findings.length > limit) {
  console.log(`\n... ${findings.length - limit} more violations omitted. Pass --all to view every finding.`);
}
process.exit(1);
