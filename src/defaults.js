// The default lists of the rules that radar doesn't have. What radar has already (names, verbs,
// counted things, British spellings, and the patterns of the writing style) comes from there, so
// that a list is corrected once and holds for commit messages and documents alike.
import { defaults as radar } from '@tedem/commitlint-plugin-radar';

/** @param {string} words */
const list = (words) => words.split(/\s+/).filter(Boolean);

/** The level of each rule. A guess from the words only warns. */
export const LEVELS = /** @type {const} */ ({
  'writing-style': 'error',
  'american-english': 'error',
  'names-spelled-by-makers': 'error',
  'serial-comma': 'warning',
  'numbers-in-words': 'warning',
  'capital-after-colon': 'warning',
  'joined-sentences': 'warning',
  'quotation-marks': 'warning',
  possessives: 'warning',
  'list-item-periods': 'warning',
  'figure-at-start': 'warning',
  'heading-capitals': 'warning',
  'turkish-comma': 'error',
});

/** Names in radar's list that are also ordinary words when they are written in lowercase. */
export const ORDINARY_NAMES = ['Composer', 'Tailwind', 'Wayfinder'];

/** Names that are written in lowercase, also at the start of a sentence. */
export const LOWERCASE_NAMES = [
  ...radar.LOWERCASE_NAMES,
  ...list('textlint prettier biome oxlint tsc tsup turbo deno bun zsh bash fish vim macports homebrew certbot iyzico'),
];

/** Words that point to a thing: "the", "your". One of them opens the subject of a sentence. */
export const DETERMINERS = list(`the a an this that these those my your our its their his her each every
  another any all both some many more most other fewer several few no one two three four five six seven eight nine ten`);

/** Those of them that stand before one thing only. */
export const SINGULAR = ['a', 'an', 'this', 'that', 'each', 'every', 'another', 'one'];

/** Words that are the whole subject of a sentence. */
export const PRONOUNS = list(`it he she we you they i there everyone everybody everything someone
  somebody something nobody nothing anyone anybody anything`);

/** Pronouns with a verb in them. */
export const PRONOUN_VERBS = list(`it's he's she's we're you're they're i'm there's that's it'll we'll you'll
  they'll i'll we've you've they've i've it'd`);

/** Verbs that are always finite: Where one of them stands, there is a sentence. */
export const AUXILIARIES = list(`is are was were has have had does do did can could will would shall should must
  may might isn't aren't wasn't weren't hasn't haven't hadn't doesn't don't didn't can't cannot couldn't
  won't wouldn't shouldn't mustn't came went gave took wrote became got said knew`);

/** Words that open a clause inside a sentence, which has a verb of its own. */
export const RELATIVES = list(`that which who whom whose where when what why how whether if because while
  until unless although though since once whenever wherever whatever so`);

/** Prepositions, and words that act like them. */
export const PREPOSITIONS = list(`about above across after against along among around as at before behind below
  beneath beside besides between beyond by despite down during except for from in inside instead into like near
  of off on onto out outside over past per plus than through throughout to toward under up upon versus via with
  within without`);

/** Words that may stand between a subject and its verb. */
export const ADVERBS = list(`also always already even ever just never not now often only rarely really simply
  sometimes soon still then therefore thus too usually first again automatically currently normally fast well twice later today`);

/** Verbs in the third person that are hardly ever nouns, besides those that radar's list gives. */
const MORE_VERBS = list(`appear become begin belong bring buy carry come consist consult contain contradict contribute cost cover decide depend differ drive end
  exist gain grow hear learn meet promise revoke rise stick teach travel expect fail feel fit get go happen help hold keep know lack lie live look lose mean need occur own prove
  push put reach receive refer refuse remain represent say see seem sit speak stand stay succeed take tell tend think
  throw understand want win work`);

/**
 * Verbs that are also nouns or adjectives, in the form of the imperative. With an "s", they may be a
 * plural: "bug fixes".
 */
export const AMBIGUOUS_VERBS = list(`abort archive audit batch bind block build bundle bypass cache call cap cause change
  check clean clear clone close comment commit connect copy correct cost count cover cut date debounce default
  display document download draft drain draw drop duplicate embed end escape exit export extract fetch fill filter
  find finish fit fix flag focus force format forward freeze group guard handle help highlight hold import
  increase indent inline input install invoke iterate label launch lead leave let limit link list load lock
  log look lower mark mask match mean measure merge mirror mock move mute name need nest notice offer open
  order overhaul override own parse pass patch pause permit pick pin place plug polish populate port post present
  print process produce prompt push put query quote raise range rate reach read record redirect redesign refresh
  release reload remake repair repeat replay report request reset resize rest result retry return reuse
  revert review rework rewrite rotate round run save say scan schedule scope scroll seed select set share show
  shrink shuffle sign skip slim sort speed spell split stack stand start stop store strip stub style submit
  suit supply support surface swap switch sync tag take talk target test thread tidy time touch
  track transfer transform trap trigger trim try tune turn type update upgrade upload use value view visit wait
  want warn warm watch welcome wire wrap write`);

/** All verbs in the form of the imperative. */
export const VERBS = [...new Set([...radar.VERBS, ...MORE_VERBS, ...AMBIGUOUS_VERBS])];

/** Forms of the past that look like no verb of the lists: "the build broke". */
export const PAST_VERBS = list(`ate began bent bit bled blew bought broke brought built burst bust caught chose cost crept
  cut dealt drank drew drove fell felt fled flew forgot fought found froze gave got grew held hid hit hung hurt kept
  laid lay led left lent lit lost made meant met paid put quit ran rang read rode rose sang sank sat saw sent set shook
  shone shot shut slept slid spent split spoke spread stole stood stuck struck swam swore swept swung thought threw
  told tore won woke wore`);

/** Orders of two words: "go on". */
export const SHORT_ORDERS = ['go on', 'go ahead', 'read on', 'stop here', 'start over', 'try again', 'carry on'];

/** Words that are part of no name, so a capital on them in the middle of a heading is title case. */
export const SMALL_WORDS = list(`a an the and or but nor for from with without to of in on at by as is are be into
  onto over under between about after before when where while how what why which who your our its their this that
  these those not it you we if than then via per up out off`);

/** Words that are common in headings and in no name. */
export const HEADING_WORDS = list(`started starting getting introduction installation installing usage example examples
  configuration configuring settings setup features feature overview requirements prerequisites contributing
  contributors license licenses licensing documentation guide guides reference references options option rules rule
  methods method functions function parameters arguments commands command support supported browsers versions version
  changelog changes notes note security issues issue bugs bug questions troubleshooting development developing
  building testing tests test running deployment deploying advanced basic custom default defaults quick start table
  contents content credits acknowledgments acknowledgements authors author maintainers sponsors backers community
  resources related projects project packages package plugins plugin themes theme tips tutorial tutorials known
  limitations compatibility performance benchmarks benchmark roadmap status motivation background why information
  additional more other multiple single new old using creating adding removing updating upgrading migrating migration
  handling writing reading working making error errors types type values value files file folder folders structure
  code style styles tools tool available common important general simple full complete global local external internal
  environment variables variable events event hooks hook components component properties property attributes
  keyboard shortcuts screenshots screenshot demo demos install uninstall release releases history process
  dependencies build builds steps step manual automatic programmatic optional required first last next`);

/** Names that some texts also write in lowercase, which would make them look like ordinary words. */
export const HEADING_NAMES = list(`Node React Vue Angular Svelte Express Docker Linux Windows Git Python Ruby Rust Go Java
  Swift Bash Stylelint Prettier Babel Jest Vitest Yarn Rollup Webpack Bun Deno Biome Textlint Commitlint Husky Apple
  Google Microsoft Amazon Chrome Firefox Safari Edge Markdown Unix Alpine Next Nuxt Astro Remix Radar Solo May`);

/** Turkish words that are common in headings and in no name. */
export const TURKISH_HEADING_WORDS = list(`ve veya ile için bir bu nasıl neden nedir göre kurulum kullanım kullanımı
  kurulumu özellikler ayarlar ayarları örnek örnekler örnekleri gereksinimler katkı katkıda lisans lisansı destek
  sürüm sürümler sürümleri notları genel bakış başlangıç hızlı yapılandırma sorular sorunlar bilgi hakkında dosya
  dosyalar dosyaları komutlar kurallar kuralları seçenekler`);

/** Units, which keep their figures: "5 MB". */
export const UNITS = list(`B KB MB GB TB kB KiB MiB GiB px pt em rem ms s sec min h kg g mg km m cm mm Hz kHz MHz GHz W
  kW V dB fps`);

/** Verbs that open a quotation of what someone said. */
export const SPEECH = list(`said says asked asks wrote writes replied replies answered answers added explained
  shouted`);

export { radar };
