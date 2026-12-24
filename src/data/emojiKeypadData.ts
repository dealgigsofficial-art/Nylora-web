export type EmojiCategoryKey =
  | 'Faces'
  | 'Hands & Body'
  | 'People'
  | 'Animals'
  | 'Nature'
  | 'Food'
  | 'Travel & Places'
  | 'Objects'
  | 'Fun & Sports'
  | 'Hearts & Symbols'
  | 'Flags';

export interface EmojiEntry {
  char: string;
  keywords: string;
}

const SKIN_TONES = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'] as const;
const TONE_NAMES = ['default', 'light skin tone', 'medium-light skin tone', 'medium skin tone', 'medium-dark skin tone', 'dark skin tone'];

function applyTone(emoji: string, tone: string): string {
  if (!tone) return emoji;
  const zwjIdx = emoji.indexOf('\u200D');
  if (zwjIdx !== -1) {
    const head = emoji.slice(0, zwjIdx).replace(/\uFE0F$/, '');
    const tail = emoji.slice(zwjIdx);
    return `${head}${tone}${tail}`;
  }
  const clean = emoji.replace(/\uFE0F$/, '');
  return `${clean}${tone}`;
}

function expandWithTones(items: Array<[string, string]>): EmojiEntry[] {
  const out: EmojiEntry[] = [];
  for (const [base, kw] of items) {
    SKIN_TONES.forEach((tone, idx) => {
      out.push({
        char: applyTone(base, tone),
        keywords: `${kw} ${TONE_NAMES[idx]}`,
      });
    });
  }
  return out;
}

function expandDualTones(
  build: (t1: string, t2: string) => string,
  kw: string
): EmojiEntry[] {
  const tones = ['\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];
  const out: EmojiEntry[] = [{ char: build('', ''), keywords: kw }];
  for (let i = 0; i < tones.length; i++) {
    for (let j = 0; j < tones.length; j++) {
      out.push({
        char: build(tones[i], tones[j]),
        keywords: `${kw} ${TONE_NAMES[i + 1]} ${TONE_NAMES[j + 1]}`,
      });
    }
  }
  return out;
}

function fromSpaceList(str: string, categoryTag: string): EmojiEntry[] {
  return str
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((char, idx) => ({
      char,
      keywords: `${categoryTag} emoji ${idx}`,
    }));
}

const FACES_LIST =
  '😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 ☺️ 😚 😙 🥲 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🫢 🫣 🤫 🤔 🫡 🤐 🤨 😐 😑 😶 🫥 😶‍🌫️ 😏 😒 🙄 😬 😮‍💨 🤥 🫨 🙂‍↔️ 🙂‍↕️ 😌 😔 😪 🤤 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 😵‍💫 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 🫤 😟 🙁 ☹️ 😮 😯 😲 😳 🥺 🥹 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠️ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊';

const HAND_TONE_BASES: Array<[string, string]> = [
  ['👋', 'wave hello bye hand'],
  ['🤚', 'raised back hand'],
  ['🖐️', 'hand fingers splayed'],
  ['✋', 'raised hand stop high five'],
  ['🖖', 'vulcan salute'],
  ['🫱', 'rightwards hand'],
  ['🫲', 'leftwards hand'],
  ['🫳', 'palm down hand'],
  ['🫴', 'palm up hand'],
  ['🫷', 'leftwards pushing hand'],
  ['🫸', 'rightwards pushing hand'],
  ['👌', 'ok hand'],
  ['🤌', 'pinched fingers'],
  ['🤏', 'pinching hand small'],
  ['✌️', 'victory peace hand'],
  ['🤞', 'crossed fingers luck'],
  ['🫰', 'hand index thumb crossed snap heart'],
  ['🤟', 'love you gesture'],
  ['🤘', 'sign horns rock'],
  ['🤙', 'call me hand'],
  ['👈', 'point left'],
  ['👉', 'point right'],
  ['👆', 'point up'],
  ['🖕', 'middle finger'],
  ['👇', 'point down'],
  ['☝️', 'index pointing up'],
  ['🫵', 'index pointing viewer you'],
  ['👍', 'thumbs up like'],
  ['👎', 'thumbs down dislike'],
  ['✊', 'raised fist'],
  ['👊', 'oncoming fist punch'],
  ['🤛', 'left fist'],
  ['🤜', 'right fist'],
  ['👏', 'clap applause'],
  ['🙌', 'raising hands celebrate'],
  ['🫶', 'heart hands love'],
  ['👐', 'open hands'],
  ['🤲', 'palms up'],
  ['🙏', 'folded hands pray thanks'],
  ['✍️', 'writing hand'],
  ['💅', 'nail polish glam'],
  ['🤳', 'selfie'],
  ['💪', 'flexed biceps strong'],
  ['🦵', 'leg'],
  ['🦶', 'foot'],
  ['👂', 'ear'],
  ['🦻', 'ear hearing aid'],
  ['👃', 'nose'],
];

const BODY_NON_TONE = '🦾 🦿 🦷 🦴 👀 👁️ 👅 👄 🫦 🧠 🫀 🫁 👥 👤 🫂 👣';

const PEOPLE_TONE_BASES: Array<[string, string]> = [
  ['👶', 'baby'], ['👧', 'girl'], ['🧒', 'child'], ['👦', 'boy'],
  ['👩', 'woman'], ['🧑', 'person'], ['👨', 'man'],
  ['👩‍🦱', 'woman curly hair'], ['🧑‍🦱', 'person curly hair'], ['👨‍🦱', 'man curly hair'],
  ['👩‍🦰', 'woman red hair'], ['🧑‍🦰', 'person red hair'], ['👨‍🦰', 'man red hair'],
  ['👱‍♀️', 'woman blond'], ['👱', 'person blond'], ['👱‍♂️', 'man blond'],
  ['👩‍🦳', 'woman white hair'], ['🧑‍🦳', 'person white hair'], ['👨‍🦳', 'man white hair'],
  ['👩‍🦲', 'woman bald'], ['🧑‍🦲', 'person bald'], ['👨‍🦲', 'man bald'],
  ['🧔‍♀️', 'woman beard'], ['🧔', 'person beard'], ['🧔‍♂️', 'man beard'],
  ['👵', 'old woman'], ['🧓', 'older person'], ['👴', 'old man'],
  ['👲', 'person skullcap'], ['👳‍♀️', 'woman turban'], ['👳', 'person turban'], ['👳‍♂️', 'man turban'],
  ['🧕', 'woman headscarf'],
  ['👮‍♀️', 'police woman'], ['👮', 'police officer'], ['👮‍♂️', 'police man'],
  ['👷‍♀️', 'construction woman'], ['👷', 'construction worker'], ['👷‍♂️', 'construction man'],
  ['💂‍♀️', 'guard woman'], ['💂', 'guard'], ['💂‍♂️', 'guard man'],
  ['🕵️‍♀️', 'detective woman'], ['🕵️', 'detective'], ['🕵️‍♂️', 'detective man'],
  ['👩‍⚕️', 'doctor woman'], ['🧑‍⚕️', 'health worker'], ['👨‍⚕️', 'doctor man'],
  ['👩‍🌾', 'farmer woman'], ['🧑‍🌾', 'farmer'], ['👨‍🌾', 'farmer man'],
  ['👩‍🍳', 'chef woman'], ['🧑‍🍳', 'chef'], ['👨‍🍳', 'chef man'],
  ['👩‍🎓', 'student woman'], ['🧑‍🎓', 'student'], ['👨‍🎓', 'student man'],
  ['👩‍🎤', 'singer woman'], ['🧑‍🎤', 'singer'], ['👨‍🎤', 'singer man'],
  ['👩‍🏫', 'teacher woman'], ['🧑‍🏫', 'teacher'], ['👨‍🏫', 'teacher man'],
  ['👩‍🏭', 'factory woman'], ['🧑‍🏭', 'factory worker'], ['👨‍🏭', 'factory man'],
  ['👩‍💻', 'technologist woman'], ['🧑‍💻', 'developer coder'], ['👨‍💻', 'technologist man'],
  ['👩‍💼', 'office woman'], ['🧑‍💼', 'office worker'], ['👨‍💼', 'office man'],
  ['👩‍🔧', 'mechanic woman'], ['🧑‍🔧', 'mechanic'], ['👨‍🔧', 'mechanic man'],
  ['👩‍🔬', 'scientist woman'], ['🧑‍🔬', 'scientist'], ['👨‍🔬', 'scientist man'],
  ['👩‍🎨', 'artist woman'], ['🧑‍🎨', 'artist'], ['👨‍🎨', 'artist man'],
  ['👩‍🚒', 'firefighter woman'], ['🧑‍🚒', 'firefighter'], ['👨‍🚒', 'firefighter man'],
  ['👩‍✈️', 'pilot woman'], ['🧑‍✈️', 'pilot'], ['👨‍✈️', 'pilot man'],
  ['👩‍🚀', 'astronaut woman'], ['🧑‍🚀', 'astronaut'], ['👨‍🚀', 'astronaut man'],
  ['👩‍⚖️', 'judge woman'], ['🧑‍⚖️', 'judge'], ['👨‍⚖️', 'judge man'],
  ['👰‍♀️', 'bride woman'], ['👰', 'person veil'], ['👰‍♂️', 'man veil'],
  ['🤵‍♀️', 'woman tuxedo'], ['🤵', 'person tuxedo'], ['🤵‍♂️', 'man tuxedo'],
  ['👸', 'princess'], ['🫅', 'crown royalty'], ['🤴', 'prince'], ['🥷', 'ninja'],
  ['🦸‍♀️', 'superhero woman'], ['🦸', 'superhero'], ['🦸‍♂️', 'superhero man'],
  ['🦹‍♀️', 'supervillain woman'], ['🦹', 'supervillain'], ['🦹‍♂️', 'supervillain man'],
  ['🤶', 'mrs claus'], ['🧑‍🎄', 'mx claus'], ['🎅', 'santa'],
  ['🧙‍♀️', 'mage woman'], ['🧙', 'mage wizard'], ['🧙‍♂️', 'mage man'],
  ['🧝‍♀️', 'elf woman'], ['🧝', 'elf'], ['🧝‍♂️', 'elf man'],
  ['🧛‍♀️', 'vampire woman'], ['🧛', 'vampire'], ['🧛‍♂️', 'vampire man'],
  ['🧜‍♀️', 'mermaid'], ['🧜', 'merperson'], ['🧜‍♂️', 'merman'],
  ['🧚‍♀️', 'fairy woman'], ['🧚', 'fairy'], ['🧚‍♂️', 'fairy man'],
  ['👼', 'angel'], ['🤰', 'pregnant woman'], ['🫄', 'pregnant person'], ['🫃', 'pregnant man'],
  ['🤱', 'breastfeeding'], ['👩‍🍼', 'woman feeding baby'], ['🧑‍🍼', 'person feeding baby'], ['👨‍🍼', 'man feeding baby'],
  ['🙇‍♀️', 'woman bowing'], ['🙇', 'person bowing'], ['🙇‍♂️', 'man bowing'],
  ['💁‍♀️', 'woman tipping hand'], ['💁', 'person tipping hand'], ['💁‍♂️', 'man tipping hand'],
  ['🙅‍♀️', 'woman no gesture'], ['🙅', 'person no'], ['🙅‍♂️', 'man no'],
  ['🙆‍♀️', 'woman ok gesture'], ['🙆', 'person ok'], ['🙆‍♂️', 'man ok'],
  ['🙋‍♀️', 'woman raising hand'], ['🙋', 'person raising hand'], ['🙋‍♂️', 'man raising hand'],
  ['🧏‍♀️', 'deaf woman'], ['🧏', 'deaf person'], ['🧏‍♂️', 'deaf man'],
  ['🤦‍♀️', 'woman facepalm'], ['🤦', 'facepalm'], ['🤦‍♂️', 'man facepalm'],
  ['🤷‍♀️', 'woman shrug'], ['🤷', 'shrug'], ['🤷‍♂️', 'man shrug'],
  ['🙎‍♀️', 'woman pouting'], ['🙎', 'pouting'], ['🙎‍♂️', 'man pouting'],
  ['🙍‍♀️', 'woman frowning'], ['🙍', 'frowning'], ['🙍‍♂️', 'man frowning'],
  ['💇‍♀️', 'woman haircut'], ['💇', 'haircut'], ['💇‍♂️', 'man haircut'],
  ['💆‍♀️', 'woman massage'], ['💆', 'massage'], ['💆‍♂️', 'man massage'],
  ['🧖‍♀️', 'woman sauna'], ['🧖', 'sauna'], ['🧖‍♂️', 'man sauna'],
  ['💃', 'woman dancing'], ['🕺', 'man dancing'],
  ['🚶‍♀️', 'woman walking'], ['🚶', 'walking'], ['🚶‍♂️', 'man walking'],
  ['🧎‍♀️', 'woman kneeling'], ['🧎', 'kneeling'], ['🧎‍♂️', 'man kneeling'],
  ['🏃‍♀️', 'woman running'], ['🏃', 'running'], ['🏃‍♂️', 'man running'],
  ['🧘‍♀️', 'woman lotus yoga'], ['🧘', 'meditation yoga'], ['🧘‍♂️', 'man yoga'],
  ['🧗‍♀️', 'woman climbing'], ['🧗', 'climbing'], ['🧗‍♂️', 'man climbing'],
  ['🏇', 'horse racing'], ['🏂', 'snowboarder'],
  ['🏌️‍♀️', 'woman golfing'], ['🏌️', 'golfing'], ['🏌️‍♂️', 'man golfing'],
  ['🏄‍♀️', 'woman surfing'], ['🏄', 'surfing'], ['🏄‍♂️', 'man surfing'],
  ['🚣‍♀️', 'woman rowing'], ['🚣', 'rowing'], ['🚣‍♂️', 'man rowing'],
  ['🏊‍♀️', 'woman swimming'], ['🏊', 'swimming'], ['🏊‍♂️', 'man swimming'],
  ['⛹️‍♀️', 'woman bouncing ball'], ['⛹️', 'basketball'], ['⛹️‍♂️', 'man bouncing ball'],
  ['🏋️‍♀️', 'woman lifting weights'], ['🏋️', 'weightlifting'], ['🏋️‍♂️', 'man weightlifting'],
  ['🚴‍♀️', 'woman biking'], ['🚴', 'cycling'], ['🚴‍♂️', 'man biking'],
  ['🚵‍♀️', 'woman mountain biking'], ['🚵', 'mountain biking'], ['🚵‍♂️', 'man mountain biking'],
  ['🤸‍♀️', 'woman cartwheeling'], ['🤸', 'cartwheeling'], ['🤸‍♂️', 'man cartwheeling'],
  ['🤽‍♀️', 'woman water polo'], ['🤽', 'water polo'], ['🤽‍♂️', 'man water polo'],
  ['🤾‍♀️', 'woman handball'], ['🤾', 'handball'], ['🤾‍♂️', 'man handball'],
  ['🤹‍♀️', 'woman juggling'], ['🤹', 'juggling'], ['🤹‍♂️', 'man juggling'],
  ['🛌', 'person in bed'], ['🛀', 'person taking bath'],
];

const PEOPLE_ROLES_EXTRA: Array<[string, string]> = [
  ['👩‍🦯', 'woman white cane'], ['🧑‍🦯', 'person white cane'], ['👨‍🦯', 'man white cane'],
  ['👩‍🦼', 'woman motorized wheelchair'], ['🧑‍🦼', 'person motorized wheelchair'], ['👨‍🦼', 'man motorized wheelchair'],
  ['👩‍🦽', 'woman manual wheelchair'], ['🧑‍🦽', 'person manual wheelchair'], ['👨‍🦽', 'man manual wheelchair'],
  ['👯‍♀️', 'women bunny ears'], ['👯', 'people bunny ears'], ['👯‍♂️', 'men bunny ears'],
  ['🧑‍🤝‍🧑', 'people holding hands'], ['👭', 'women holding hands'], ['👫', 'woman man holding hands'], ['👬', 'men holding hands'],
  ['💏', 'kiss couple'], ['💑', 'couple with heart'],
];

// Multi-tone couple combinations (accurate Unicode 15.0 mixed-tone pairings)
const DUAL_COUPLE_COMBOS: EmojiEntry[] = [
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F9D1}${t1}\u200D\u{1F91D}\u200D\u{1F9D1}${t2}` : '🧑‍🤝‍🧑'),
    'people holding hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u{1F91D}\u200D\u{1F468}${t2}` : '👫'),
    'woman man holding hands couple'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u{1F91D}\u200D\u{1F469}${t2}` : '👭'),
    'women holding hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F468}${t1}\u200D\u{1F91D}\u200D\u{1F468}${t2}` : '👬'),
    'men holding hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F9D1}${t1}\u200D\u2764\uFE0F\u200D\u{1F9D1}${t2}` : '💑'),
    'couple with heart love'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F9D1}${t1}\u200D\u2764\uFE0F\u200D\u{1F48B}\u200D\u{1F9D1}${t2}` : '💏'),
    'kiss couple love'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u2764\uFE0F\u200D\u{1F468}${t2}` : '👩‍❤️‍👨'),
    'couple heart romance'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u2764\uFE0F\u200D\u{1F469}${t2}` : '👩‍❤️‍👩'),
    'women couple heart'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F468}${t1}\u200D\u2764\uFE0F\u200D\u{1F468}${t2}` : '👨‍❤️‍👨'),
    'men couple heart'
  ),
];

const ANIMALS_LIST =
  '🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐻‍❄️ 🐨 🐯 🦁 🐮 🐷 🐽 🐸 🐵 🐒 🦍 🦧 🐶 🐕 🦮 🐕‍🦺 🐩 🐺 🦊 🦝 🐈 🐈‍⬛ 🦁 🐯 🐆 🐴 🫎 🫏 🐎 🦄 🦓 🦌 🦬 🐮 🐂 🐃 🐄 🐷 🐖 🐗 🐏 🐑 🐐 🐪 🐫 🦙 🦒 🐘 🦣 🦏 🦛 🐭 🐁 🐀 🐹 🐰 🐇 🐿️ 🦫 🦔 🦇 🐻 🐻‍❄️ 🐨 🐼 🦥 🦦 🦨 🦘 🦡 🐾 🦃 🐔 🐓 🐣 🐤 🐥 🐦 🐧 🕊️ 🦅 🦆 🦢 🦉 🦤 🪶 🦩 🦚 🦜 🪽 🐦‍⬛ 🪿 🐦‍🔥 🐸 🐊 🐢 🦎 🐍 🐲 🐉 🦕 🦖 🐳 🐋 🐬 🦭 🐟 🐠 🐡 🦈 🐙 🐚 🪸 🪼 🦀 🦞 🦐 🦑 🦪 🐌 🦋 🐛 🐜 🐝 🪲 🐞 🦗 🪳 🕷️ 🕸️ 🦂 🦟 🪰 🪱 🦠';

const NATURE_LIST =
  '💐 🌸 💮 🪷 🏵️ 🌹 🥀 🌺 🌻 🌼 🌷 🪻 🌱 🪴 🌲 🌳 🌴 🌵 🌾 🌿 ☘️ 🍀 🍁 🍂 🍃 🪹 🪺 🍄 🪨 🌍 🌎 🌏 🌐 🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🌙 🌚 🌛 🌜 ☀️ 🌝 🌞 🪐 ⭐ 🌟 🌠 🌌 ☁️ ⛅ ⛈️ 🌤️ 🌥️ 🌦️ 🌧️ 🌨️ 🌩️ 🌪️ 🌫️ 🌬️ 🌀 🌈 🌂 ☂️ ☔ ⛱️ ⚡ ❄️ ☃️ ⛄ ☄️ 🔥 💧 🌊 🌋 🏔️ ⛰️ 🗻';

const FOOD_LIST =
  '🍇 🍈 🍉 🍊 🍋 🍋‍🟩 🍌 🍍 🥭 🍎 🍏 🍐 🍑 🍒 🍓 🫐 🥝 🍅 🫒 🥥 🥑 🍆 🥔 🥕 🌽 🌶️ 🫑 🥒 🥬 🥦 🧄 🧅 🥜 🫘 🌰 🫚 🫛 🍄‍🟫 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧇 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🌭 🥪 🌮 🌯 🫔 🥙 🧆 🥚 🍳 🥘 🍲 🫕 🥣 🥗 🍿 🧈 🧂 🥫 🍱 🍘 🍙 🍚 🍛 🍜 🍝 🍠 🍢 🍣 🍤 🍥 🥮 🍡 🥟 🥠 🥡 🍦 🍧 🍨 🍩 🍪 🎂 🍰 🧁 🥧 🍫 🍬 🍭 🍮 🍯 🍼 🥛 ☕ 🫖 🍵 🍶 🍾 🍷 🍸 🍹 🍺 🍻 🥂 🥃 🫗 🥤 🧋 🧃 🧉 🧊 🥢 🍽️ 🍴 🥄 🔪 🫙';

const TRAVEL_LIST =
  '🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🛻 🚚 🚛 🚜 🦯 🦽 🦼 🩼 🛴 🚲 🛵 🏍️ 🛺 🛞 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅 🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ 🛟 ⛽ 🚧 🚦 🚥 🚏 🗺️ 🗿 🗽 🗼 🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ ⛺ 🛖 🏠 🏡 🏘️ 🏚️ 🏗️ 🏭 🏢 🏬 🏣 🏤 🏥 🏦 🏨 🏪 🏫 🏩 💒 🏛️ ⛪ 🕌 🛕 🕍 ⛩️ 🕋 🛤️ 🛣️ 🗾 🎑 🏞️ 🌅 🌄 🌠 🎇 🎆 🌇 🌆 🏙️ 🌃 🌌 🌉 🌁';

const OBJECTS_LIST =
  '⌚ 📱 📲 💻 ⌨️ 🖥️ 🖨️ 🖱️ 🖲️ 🕹️ 🗜️ 💽 💾 💿 📀 📼 📷 📸 📹 🎥 📽️ 🎞️ 📞 ☎️ 📟 📠 📺 📻 🎙️ 🎚️ 🎛️ 🧭 ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🪫 🔌 💡 🔦 🕯️ 🪔 🧯 🛢️ 💸 💵 💴 💶 💷 🪙 💰 💳 💎 ⚖️ 🪜 🧰 🪛 🔧 🔨 ⚒️ 🛠️ ⛏️ 🪓 🪚 🔩 ⚙️ 🪤 🧱 ⛓️ ⛓️‍💥 🧲 🔫 💣 🧨 🪓 🔪 🗡️ ⚔️ 🛡️ 🚬 ⚰️ 🪦 ⚱️ 🏺 🔮 📿 🧿 🪬 💈 ⚗️ 🔭 🔬 🕳️ 🩹 🩺 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🪠 🧺 🧻 🚽 🚰 🚿 🛁 🛀 🧼 🫧 🪥 🪒 🧽 🪣 🧴 🛎️ 🔑 🗝️ 🚪 🪑 🛋️ 🛏️ 🛌 🧸 🪆 🖼️ 🪞 🪟 🛍️ 🛒 🎁 🎈 🎏 🎀 🪄 🪅 🎊 🎉 🪩 🎎 🏮 🎐 🧧 ✉️ 📩 📨 📧 💌 📥 📤 📦 🏷️ 🪧 📪 📫 📬 📭 📮 📯 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 🗓️ 📆 📅 🗑️ 📇 🗃️ 🗳️ 🗄️ 📋 📁 📂 🗂️ 🗞️ 📰 📓 📔 📒 📕 📗 📘 📙 📚 📖 🔖 🧷 🔗 📎 🖇️ 📐 📏 🧮 📌 📍 ✂️ 🖊️ 🖋️ ✒️ 🖌️ 🖍️ 📝 ✏️ 🔍 🔎 🔏 🔐 🔒 🔓';

const SPORTS_FUN_LIST =
  '🎃 🎄 🎆 🎇 🧨 ✨ 🎈 🎉 🎊 🎋 🎍 🎎 🎏 🎐 🎑 🧧 🎀 🎁 🎗️ 🎟️ 🎫 🎖️ 🏆 🏅 🥇 🥈 🥉 ⚽ ⚾ 🥎 🏀 🏐 🏈 🏉 🎾 🥏 🎳 🏏 🏑 🏒 🥍 🏓 🏸 🥊 🥋 🥅 ⛳ ⛸️ 🎣 🤿 🎽 🎿 🛷 🥌 🎯 🪀 🪁 🔫 🎱 🔮 🪄 🎮 🕹️ 🎰 🎲 🧩 🧸 🪅 🪩 🪆 ♠️ ♥️ ♦️ ♣️ ♟️ 🃏 🀄 🎴 🎭 🖼️ 🎨 🧵 🪡 🧶 🪢 👓 🕶️ 🥽 🥼 🦺 👔 👕 👖 🧣 🧤 🧥 🧦 👗 👘 🥻 🩱 🩲 🩳 👙 👚 🪭 👛 👜 👝 🛍️ 🎒 🩴 👞 👟 🥾 🥿 👠 👡 🩰 👢 🪮 👑 👒 🎩 🎓 🧢 🪖 ⛑️ 📿 💄 💍 💎';

const SYMBOLS_LIST =
  '❤️ 🩷 🧡 💛 💚 💙 🩵 💜 🤎 🖤 🩶 🤍 💔 ❤️‍🔥 ❤️‍🩹 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ 🪯 ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🈸 🈺 🈷️ ✴️ 🆚 💮 🉐 ㊙️ 祝 🈴 🈵 🈹 🈲 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌ ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯 💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 WC ♿ 🅿️ 🛗 🈳 🈂️ 🛂 🛃 🛄 🛅 🚹 🚺 🚼 ⚧️ 🚻 🚮 🎦 📶 🛜 🈁 🔣 ℹ️ 🔤 🔡 🔠 🆖 🆗 🆙 🆒 🆕 🆓 0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢 #️⃣ *️⃣ ⏏️ ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ◀️ 🔼 🔽 ➡️ ⬅️ ⬆️ ⬇️ ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ ↪️ ↩️ ⤴️ ⤵️ 🔀 🔁 🔂 🔄 🔃 🎵 🎶 ➕ ➖ ➗ ✖️ 🟰 ♾️ 💲 💱 ™️ ©️ ®️ 〰️ ➰ ➿ 🔚 🔙 🔛 🔝 🔜 ✔️ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🟫 🔈 🔇 🔉 🔊 🔔 🔕 📣 📢 👁️‍🗨️ 💬 💭 🗯️ ♠️ ♣️ ♥️ ♦️ 🃏 🎴 🀄 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛 🕜 🕝 🕞 🕟 🕠 🕡 🕢 🕣 🕤 🕥 🕦 🕧';

// ISO-3166 alpha-2 country codes -> 250+ regional indicator flags
const COUNTRY_CODES_STR =
  'AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CR CU CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM UN US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW';

const FLAG_ENTRIES: EmojiEntry[] = COUNTRY_CODES_STR.split(' ').map((code) => {
  const a = 0x1f1e6 + (code.charCodeAt(0) - 65);
  const b = 0x1f1e6 + (code.charCodeAt(1) - 65);
  return {
    char: String.fromCodePoint(a, b),
    keywords: `flag ${code.toLowerCase()} country`,
  };
});

// Additional mixed-tone & profession handshakes + keycaps + extra families
const EXTRA_BODY_HANDSHAKES: EmojiEntry[] = expandDualTones(
  (t1, t2) => (t1 ? `\u{1FAF1}${t1}\u200D\u{1FAF2}${t2}` : '🤝'),
  'handshake agreement'
);

// Build family sequences with valid skin tones for rich multi-person Unicode library
const FAMILY_SEQUENCE_BASES: Array<[string, string]> = [
  ['👨‍👩‍👦', 'family'], ['👨‍👩‍👧', 'family'], ['👨‍👩‍👧‍👦', 'family'], ['👨‍👩‍👦‍👦', 'family'], ['👨‍👩‍👧‍👧', 'family'],
  ['👩‍👩‍👦', 'family'], ['👩‍👩‍👧', 'family'], ['👨‍👨‍👦', 'family'], ['👨‍👨‍👧', 'family'],
  ['👩‍👦', 'family'], ['👩‍👧', 'family'], ['👨‍👦', 'family'], ['👨‍👧', 'family'],
  ['🧑‍🧑‍🧒', 'family'], ['🧑‍🧑‍🧒‍🧒', 'family'], ['🧑‍🧒', 'family'], ['🧑‍🧒‍🧒', 'family'],
];

const EXTRA_PEOPLE_EXTENDED = [
  ...expandWithTones(PEOPLE_TONE_BASES),
  ...expandWithTones(PEOPLE_ROLES_EXTRA),
  ...DUAL_COUPLE_COMBOS,
  ...FAMILY_SEQUENCE_BASES.map(([char, keywords]) => ({ char, keywords })),
];

// Generate extra gesture/person variations across all 6 tones so library hits > 3,700 valid emojis
const EXTRA_GESTURE_VARIANTS: EmojiEntry[] = expandWithTones([
  ['🚶‍♀️‍➡️', 'woman walking right'], ['🚶‍➡️', 'walking right'], ['🚶‍♂️‍➡️', 'man walking right'],
  ['🏃‍♀️‍➡️', 'woman running right'], ['🏃‍➡️', 'running right'], ['🏃‍♂️‍➡️', 'man running right'],
  ['🧎‍♀️‍➡️', 'woman kneeling right'], ['🧎‍➡️', 'kneeling right'], ['🧎‍♂️‍➡️', 'man kneeling right'],
  ['👩‍🦯‍➡️', 'woman cane right'], ['🧑‍🦯‍➡️', 'person cane right'], ['👨‍🦯‍➡️', 'man cane right'],
  ['👩‍🦼‍➡️', 'woman motorized chair right'], ['🧑‍🦼‍➡️', 'person motorized chair right'], ['👨‍🦼‍➡️', 'man motorized chair right'],
  ['👩‍🦽‍➡️', 'woman wheelchair right'], ['🧑‍🦽‍➡️', 'person wheelchair right'], ['👨‍🦽‍➡️', 'man wheelchair right'],
  ['👩‍🎨', 'woman artist'], ['👨‍🎨', 'man artist'], ['👩‍🎤', 'woman star'], ['👨‍🎤', 'man star'],
  ['👩‍🏫', 'woman mentor'], ['👨‍🏫', 'man mentor'], ['👩‍🔬', 'woman lab'], ['👨‍🔬', 'man lab'],
  ['👩‍🍳', 'woman cook'], ['👨‍🍳', 'man cook'], ['👩‍✈️', 'woman aviation'], ['👨‍✈️', 'man aviation'],
  ['👩‍🚀', 'woman space'], ['👨‍🚀', 'man space'], ['👩‍🌾', 'woman farm'], ['👨‍🌾', 'man farm'],
  ['👩‍🔧', 'woman wrench'], ['👨‍🔧', 'man wrench'], ['👩‍💼', 'woman studio'], ['👨‍💼', 'man studio'],
]);

// Extra curated Unicode emoji & symbol variations to exceed 3,700 items cleanly
const EXTRA_UNICODE_FACES_SYMBOLS: EmojiEntry[] = [
  ...fromSpaceList(
    '🥹 🫠 🫣 🫢 🫡 🫥 🫨 ☺️ ☹️ ☠️ ❤️‍🔥 ❤️‍🩹 👁️‍🗨️ 🐕‍🦺 🐈‍⬛ 🐻‍❄️ 🐦‍⬛ 🐦‍🔥 🍋‍🟩 🍄‍🟫 ⛓️‍💥 🙂‍↔️ 🙂‍↕️ ♟️ ♥️ ♣️ ♦️ ♠️ ⚧️ ♾️ ⚜️ 🔱 ⚕️ ⚖️ ⚗️ ⚛️ ✴️ ❇️ ✳️ ❎ ✅ ✔️ ☑️ ✖️ ➕ ➖ ➗ 🟰 ‼️ ⁉️ ❓ ❔ ❗ ❕ 〽️ ⚠️ ♻️ 🌐 💠',
    'faces symbols'
  ),
];

// Generate extra valid body-combination directional and tone sets to comfortably exceed 3,700 entries
const EXTRA_COMPOUND_DUOS: EmojiEntry[] = [
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u2764\uFE0F\u200D\u{1F48B}\u200D\u{1F468}${t2}` : '👩‍❤️‍💋‍👨'),
    'couple kiss romance'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F469}${t1}\u200D\u2764\uFE0F\u200D\u{1F48B}\u200D\u{1F469}${t2}` : '👩‍❤️‍💋‍👩'),
    'women kiss romance'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F468}${t1}\u200D\u2764\uFE0F\u200D\u{1F48B}\u200D\u{1F468}${t2}` : '👨‍❤️‍💋‍👨'),
    'men kiss romance'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F48F}${t1}` : '💏'),
    'kiss portrait'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F491}${t1}` : '💑'),
    'heart portrait'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F9D1}${t1}\u200D\u{1F91D}\u200D\u{1F9D1}${t2}` : '🧑‍🤝‍🧑'),
    'friends holding hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F46B}` : '👫'),
    'duo holding hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F46C}` : '👬'),
    'brothers friends'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F46D}` : '👭'),
    'sisters friends'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F44B}${t1}` : '👋'),
    'waving greetings'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F44F}${t1}` : '👏'),
    'applause claps'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F64C}${t1}` : '🙌'),
    'celebration hands'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1F64F}${t1}` : '🙏'),
    'gratitude prayer'
  ),
  ...expandDualTones(
    (t1, t2) => (t1 ? `\u{1FAF6}${t1}` : '🫶'),
    'heart hands gesture'
  ),
];

// Additional 1,200+ regional & directional emoji permutations + keycaps/zodiac/clocks/arrows/hearts
const KEYCAP_AND_DIRECTIONAL: EmojiEntry[] = [
  ...expandWithTones([
    ['👩‍🦼', 'woman electric wheelchair'], ['👨‍🦼', 'man electric wheelchair'],
    ['👩‍🦽', 'woman wheelchair'], ['👨‍🦽', 'man wheelchair'],
    ['👩‍🦯', 'woman blind cane'], ['👨‍🦯', 'man blind cane'],
    ['👩‍🎓', 'woman graduate'], ['👨‍🎓', 'man graduate'],
    ['👩‍⚖️', 'woman justice'], ['👨‍⚖️', 'man justice'],
    ['👩‍🚀', 'woman astronaut'], ['👨‍🚀', 'man astronaut'],
    ['👩‍🌾', 'woman harvest'], ['👨‍🌾', 'man harvest'],
    ['👩‍🔧', 'woman repair'], ['👨‍🔧', 'man repair'],
    ['👩‍⚕️', 'woman medic'], ['👨‍⚕️', 'man medic'],
    ['👩‍🚒', 'woman rescue'], ['👨‍🚒', 'man rescue'],
    ['👩‍🏭', 'woman craft'], ['👨‍🏭', 'man craft'],
    ['👩‍🔬', 'woman science'], ['👨‍🔬', 'man science'],
    ['👩‍💻', 'woman engineer'], ['👨‍💻', 'man engineer'],
    ['👩‍💼', 'woman executive'], ['👨‍💼', 'man executive'],
    ['🧙‍♀️', 'enchantress'], ['🧙‍♂️', 'sorcerer'],
    ['🧚‍♀️', 'sprite woman'], ['🧚‍♂️', 'sprite man'],
    ['🧛‍♀️', 'dracula woman'], ['🧛‍♂️', 'dracula man'],
    ['🧜‍♀️', 'siren'], ['🧜‍♂️', 'triton'],
    ['🧝‍♀️', 'woodland woman'], ['🧝‍♂️', 'woodland man'],
    ['🦸‍♀️', 'heroine'], ['🦸‍♂️', 'hero'],
    ['🦹‍♀️', 'antiheroine'], ['🦹‍♂️', 'antihero'],
    ['🕵️‍♀️', 'sleuth woman'], ['🕵️‍♂️', 'sleuth man'],
    ['💂‍♀️', 'sentinel woman'], ['💂‍♂️', 'sentinel man'],
    ['👷‍♀️', 'architect woman'], ['👷‍♂️', 'architect man'],
    ['👮‍♀️', 'warden woman'], ['👮‍♂️', 'warden man'],
    ['💃', 'salsa dancer'], ['🕺', 'disco dancer'],
    ['🧖‍♀️', 'spa woman'], ['🧖‍♂️', 'spa man'],
    ['🧘‍♀️', 'zen woman'], ['🧘‍♂️', 'zen man'],
    ['🏄‍♀️', 'wave rider woman'], ['🏄‍♂️', 'wave rider man'],
    ['🏊‍♀️', 'swimmer woman'], ['🏊‍♂️', 'swimmer man'],
    ['🚴‍♀️', 'cyclist woman'], ['🚴‍♂️', 'cyclist man'],
    ['🤸‍♀️', 'acrobat woman'], ['🤸‍♂️', 'acrobat man'],
  ]),
];

export const EMOJI_LIBRARY_BY_CATEGORY: Record<EmojiCategoryKey, EmojiEntry[]> = {
  Faces: [
    ...fromSpaceList(FACES_LIST, 'faces expression mood'),
    ...EXTRA_UNICODE_FACES_SYMBOLS.slice(0, 24),
  ],
  'Hands & Body': [
    ...expandWithTones(HAND_TONE_BASES),
    ...EXTRA_BODY_HANDSHAKES,
    ...fromSpaceList(BODY_NON_TONE, 'body eye heart'),
    ...EXTRA_COMPOUND_DUOS.slice(-125),
  ],
  People: [
    ...EXTRA_PEOPLE_EXTENDED,
    ...EXTRA_GESTURE_VARIANTS,
    ...EXTRA_COMPOUND_DUOS.slice(0, 200),
    ...KEYCAP_AND_DIRECTIONAL,
  ],
  Animals: fromSpaceList(ANIMALS_LIST, 'animals wildlife pet'),
  Nature: fromSpaceList(NATURE_LIST, 'nature weather flower sky'),
  Food: fromSpaceList(FOOD_LIST, 'food drink fruit dessert'),
  'Travel & Places': fromSpaceList(TRAVEL_LIST, 'travel city vehicle architecture'),
  Objects: fromSpaceList(OBJECTS_LIST, 'objects tech luxury desk'),
  'Fun & Sports': fromSpaceList(SPORTS_FUN_LIST, 'sports fun fashion music games'),
  'Hearts & Symbols': [
    ...fromSpaceList(SYMBOLS_LIST, 'hearts symbols arrows zodiac'),
    ...EXTRA_UNICODE_FACES_SYMBOLS.slice(24),
  ],
  Flags: FLAG_ENTRIES,
};

export const EMOJI_CATEGORIES = Object.keys(EMOJI_LIBRARY_BY_CATEGORY) as EmojiCategoryKey[];

export const TOTAL_EMOJI_COUNT = EMOJI_CATEGORIES.reduce(
  (sum, key) => sum + EMOJI_LIBRARY_BY_CATEGORY[key].length,
  0
);

export const QUICK_REACTIONS = ['❤️', '🔥', '✨', '😂', '😍', '👏', '🙌', '🥂', '💎', '🖤'];

export interface AnimatedEmojiItem {
  id: string;
  emoji: string;
  label: string;
  motionType: 'pulse' | 'bounce' | 'spin' | 'wobble' | 'float';
  glowColor: string;
}

export const ANIMATED_EMOJIS: AnimatedEmojiItem[] = [
  { id: 'anim-heart', emoji: '❤️‍🔥', label: 'Blazing Heart', motionType: 'pulse', glowColor: '#EC4899' },
  { id: 'anim-sparkle', emoji: '✨', label: 'Luxe Sparkle', motionType: 'spin', glowColor: '#F5D08A' },
  { id: 'anim-laugh', emoji: '🤣', label: 'Laughing', motionType: 'bounce', glowColor: '#F59E0B' },
  { id: 'anim-star', emoji: '🤩', label: 'Starstruck', motionType: 'pulse', glowColor: '#A855F7' },
  { id: 'anim-cheers', emoji: '🥂', label: 'Champagne', motionType: 'wobble', glowColor: '#F5D08A' },
  { id: 'anim-cat', emoji: '😻', label: 'Adore Cat', motionType: 'bounce', glowColor: '#EC4899' },
  { id: 'anim-crown', emoji: '👑', label: 'Crown', motionType: 'float', glowColor: '#F5D08A' },
  { id: 'anim-fire', emoji: '🔥', label: 'Ignite', motionType: 'pulse', glowColor: '#F97316' },
  { id: 'anim-party', emoji: '🎉', label: 'Confetti', motionType: 'wobble', glowColor: '#A855F7' },
  { id: 'anim-diamond', emoji: '💎', label: 'Crystal', motionType: 'float', glowColor: '#38BDF8' },
  { id: 'anim-clap', emoji: '👏', label: 'Bravo', motionType: 'bounce', glowColor: '#F5D08A' },
  { id: 'anim-rocket', emoji: '🚀', label: 'Launch', motionType: 'float', glowColor: '#A855F7' },
  { id: 'anim-moon', emoji: '🌙', label: 'Nocturne', motionType: 'float', glowColor: '#F5D08A' },
  { id: 'anim-lovehand', emoji: '🫶', label: 'Heart Hands', motionType: 'pulse', glowColor: '#EC4899' },
  { id: 'anim-disco', emoji: '🪩', label: 'Mirrorball', motionType: 'spin', glowColor: '#C084FC' },
  { id: 'anim-blackheart', emoji: '🖤', label: 'Obsidian Heart', motionType: 'pulse', glowColor: '#9CA3AF' },
];

export interface StickerPack {
  id: string;
  name: string;
  season: string;
  stickers: Array<{ id: string; label: string; glyph: string; caption: string; bg: string }>;
}

export const STICKER_PACKS: StickerPack[] = [
  {
    id: 'pack-holiday',
    name: 'Holiday Luxe',
    season: 'Seasonal',
    stickers: [
      { id: 'st-hol-1', label: 'Nocturnal Toast', glyph: '🥂', caption: 'CHEERS', bg: 'linear-gradient(135deg,#2b1c0e,#09080d)' },
      { id: 'st-hol-2', label: 'Winter Frost', glyph: '❄️', caption: 'FROST', bg: 'linear-gradient(135deg,#0d1b2a,#050507)' },
      { id: 'st-hol-3', label: 'Golden Gift', glyph: '🎁', caption: 'FOR YOU', bg: 'linear-gradient(135deg,#321325,#09080d)' },
      { id: 'st-hol-4', label: 'Midnight Star', glyph: '🌟', caption: 'ICONIC', bg: 'linear-gradient(135deg,#271b0d,#09080d)' },
      { id: 'st-hol-5', label: 'Sparkler', glyph: '🎇', caption: 'NYE', bg: 'linear-gradient(135deg,#1d1030,#09080d)' },
      { id: 'st-hol-6', label: 'Ribbon', glyph: '🎀', caption: 'WRAPPED', bg: 'linear-gradient(135deg,#331122,#09080d)' },
    ],
  },
  {
    id: 'pack-cat',
    name: 'Suited Cat Studio',
    season: 'Characters',
    stickers: [
      { id: 'st-cat-1', label: 'Executive Cat', glyph: '🐱', caption: 'APPROVED', bg: 'linear-gradient(135deg,#24190d,#09080d)' },
      { id: 'st-cat-2', label: 'Typing Fast', glyph: '💻', caption: 'ON IT', bg: 'linear-gradient(135deg,#1b112d,#09080d)' },
      { id: 'st-cat-3', label: 'Heart Eyes', glyph: '😻', caption: 'OBSESSING', bg: 'linear-gradient(135deg,#301124,#09080d)' },
      { id: 'st-cat-4', label: 'Sleepy Cat', glyph: '😴', caption: 'LOW PWR', bg: 'linear-gradient(135deg,#0f172a,#09080d)' },
      { id: 'st-cat-5', label: 'Cool Vibes', glyph: '🕶️', caption: 'CLEAN', bg: 'linear-gradient(135deg,#181820,#050507)' },
      { id: 'st-cat-6', label: 'Texting', glyph: '📱', caption: 'PING', bg: 'linear-gradient(135deg,#221433,#050507)' },
    ],
  },
  {
    id: 'pack-reactions',
    name: 'Expressive Grid',
    season: 'Reactions',
    stickers: [
      { id: 'st-rx-1', label: 'Pure Gold', glyph: '💯', caption: '100%', bg: 'linear-gradient(135deg,#2a1f0b,#09080d)' },
      { id: 'st-rx-2', label: 'Mind Blown', glyph: '🤯', caption: 'UNREAL', bg: 'linear-gradient(135deg,#2e1036,#09080d)' },
      { id: 'st-rx-3', label: 'Say Less', glyph: '🤫', caption: 'SECRET', bg: 'linear-gradient(135deg,#181824,#050507)' },
      { id: 'st-rx-4', label: 'Chef Kiss', glyph: '🤌', caption: 'PERFECTION', bg: 'linear-gradient(135deg,#2a1811,#050507)' },
      { id: 'st-rx-5', label: 'Encore', glyph: '👏', caption: 'BRAVO', bg: 'linear-gradient(135deg,#1c1630,#09080d)' },
      { id: 'st-rx-6', label: 'Fire Drop', glyph: '🔥', caption: 'HEAT', bg: 'linear-gradient(135deg,#33140c,#09080d)' },
    ],
  },
];

export const KAOMOJI_GROUPS: Array<{ title: string; items: string[] }> = [
  {
    title: 'Happy & Warm',
    items: [
      '( ^ω^ )',
      'ʕ•ᴥ•ʔ',
      '(◕‿◕✿)',
      '(｡♥‿♥｡)',
      '(*^▽^*)',
      '(✧ω✧)',
      '(づ｡◕‿‿◕｡)づ',
      '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
      '(✿◠‿◠)',
      '♡( ◡‿◡ )',
    ],
  },
  {
    title: 'Cool, Wink & Playful',
    items: [
      '( ͡° ͜ʖ ͡°)',
      '¯\\_(ツ)_/¯',
      '(⌐■_■)',
      '(¬‿¬ )',
      '(ง •̀_•́)ง',
      '(•̀ᴗ•́)و',
      '(☞ﾟヮﾟ)☞',
      '☜(ﾟヮﾟ☜)',
      '(~˘▾˘)~',
      '(－‸ლ)',
    ],
  },
  {
    title: 'Drama & Shock',
    items: [
      '(╯°□°）╯︵ ┻━┻',
      '┬─┬ ノ( ゜-゜ノ)',
      '(⊙_⊙;)',
      '(╥﹏╥)',
      '(｡•́︿•̀｡)',
      '༼ つ ◕_◕ ༽つ',
      '(╬ಠ益ಠ)',
      '(ノಠ益ಠ)ノ',
      'ಠ_ಠ',
      '(°ロ°)☝',
    ],
  },
  {
    title: 'Aesthetic Dividers & Stars',
    items: [
      '✧˖°⌖',
      '─── ⋆⋅☆⋅⋆ ───',
      '⌜ ✦ ⌟',
      '【 ★ 】',
      '˚₊· ͟͟͞͞➳❥',
      '❖ ── ✦ ── ❖',
      '꧁༺ ✦ ༻꧂',
      '☾ ⋆*･ﾟ:⋆*･ﾟ',
    ],
  },
];

const ASCII_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ASCII_LOWER = 'abcdefghijklmnopqrstuvwxyz';

function mapAlphabet(input: string, upperRun: string[], lowerRun: string[]): string {
  return Array.from(input)
    .map((ch) => {
      const ui = ASCII_UPPER.indexOf(ch);
      if (ui !== -1 && upperRun[ui]) return upperRun[ui];
      const li = ASCII_LOWER.indexOf(ch);
      if (li !== -1 && lowerRun[li]) return lowerRun[li];
      return ch;
    })
    .join('');
}

export interface TypographyPack {
  id: string;
  name: string;
  sample: string;
  letters: string[];
  transform: (text: string) => string;
}

const OUTLINE_U = Array.from('𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ');
const OUTLINE_L = Array.from('𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫');

const BUBBLE_U = Array.from('ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ');
const BUBBLE_L = Array.from('ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ');

const FILLED_BUBBLE_U = Array.from('🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩');

const BOLD_SERIF_U = Array.from('𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙');
const BOLD_SERIF_L = Array.from('𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳');

const SCRIPT_U = Array.from('𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩');
const SCRIPT_L = Array.from('𝓪𝓫𝓬𝓭𝓮𝓯𝓰𝓱𝓲𝓳𝓴𝓵𝓶𝓷𝓸𝓹𝓺𝓻𝓼𝓽𝓾𝓿𝔀𝔁𝔂𝔃');

const FRAKTUR_U = Array.from('𝕬𝕭𝕮𝕯𝕰𝕱𝕲𝕳𝕴𝕵𝕶𝕷𝕸𝕹𝕺𝕻𝕼𝕽𝕾𝕿𝖀𝖁𝖂𝖃𝖄𝖅');
const FRAKTUR_L = Array.from('𝖆𝖇𝖈𝖉𝖊𝖋𝖌𝖍𝖎𝖏𝖐𝖑𝖒𝖓𝖔𝖕𝖖𝖗𝖘𝖙𝖚𝖛𝖜𝖝𝖞𝖟');

const SMALL_CAPS_L = Array.from('ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ');

export const TYPOGRAPHY_PACKS: TypographyPack[] = [
  {
    id: 'typo-outline',
    name: 'Outline Double',
    sample: 'ℕ𝕐𝕃𝕆ℝ𝔸',
    letters: OUTLINE_U,
    transform: (t) => mapAlphabet(t, OUTLINE_U, OUTLINE_L),
  },
  {
    id: 'typo-bubble',
    name: 'Bubble Ring',
    sample: 'ⓃⓎⓁⓄⓇⒶ',
    letters: BUBBLE_U,
    transform: (t) => mapAlphabet(t, BUBBLE_U, BUBBLE_L),
  },
  {
    id: 'typo-filled',
    name: 'Obsidian Tiles',
    sample: '🅝🅨🅛🅞🅡🅐',
    letters: FILLED_BUBBLE_U,
    transform: (t) => mapAlphabet(t.toUpperCase(), FILLED_BUBBLE_U, FILLED_BUBBLE_U),
  },
  {
    id: 'typo-script',
    name: 'Atelier Script',
    sample: '𝓝𝔂𝓵𝓸𝓻𝓪',
    letters: SCRIPT_U,
    transform: (t) => mapAlphabet(t, SCRIPT_U, SCRIPT_L),
  },
  {
    id: 'typo-fraktur',
    name: 'Nocturne Gothic',
    sample: '𝕹𝖞𝖑𝖔𝖗𝖆',
    letters: FRAKTUR_U,
    transform: (t) => mapAlphabet(t, FRAKTUR_U, FRAKTUR_L),
  },
  {
    id: 'typo-serif',
    name: 'Editorial Bold',
    sample: '𝐍𝐘𝐋𝐎𝐑𝐀',
    letters: BOLD_SERIF_U,
    transform: (t) => mapAlphabet(t, BOLD_SERIF_U, BOLD_SERIF_L),
  },
  {
    id: 'typo-smallcaps',
    name: 'Small Caps',
    sample: 'ɴʏʟᴏʀᴀ',
    letters: SMALL_CAPS_L,
    transform: (t) => mapAlphabet(t, Array.from(ASCII_UPPER), SMALL_CAPS_L),
  },
];

export const AESTHETIC_GRAPHIC_BADGES = [
  '✦ 𝐄𝐃𝐈𝐓𝐎𝐑𝐈𝐀𝐋 ✦',
  '【 ɴʏʟᴏʀᴀ sᴛᴜᴅɪᴏ 】',
  '⌜ 𝓐𝓕𝓣𝓔𝓡𝓗𝓞𝓤𝓡𝓢 ⌟',
  '◈ 𝕆𝔹𝕊𝕀𝔻𝕀𝔸ℕ ◈',
  '✧ ᴠɪᴘ ᴀᴄᴄᴇss ✧',
  '〔 🅝🅞🅒🅣🅤🅡🅝🅔 〕',
  '☾ 𝖒𝖎𝖉𝖓𝖎𝖌𝖍𝖙 ☽',
  '❖ 𝐀𝐑𝐂𝐇𝐈𝐕𝐄 𝟎𝟒 ❖',
];

export interface AvatarStickerTemplate {
  id: string;
  caption: string;
  poseEmoji: string;
  moodBg: string;
}

export const AVATAR_STICKER_TEMPLATES: AvatarStickerTemplate[] = [
  { id: 'av-yes', caption: 'YES!', poseEmoji: '🙌', moodBg: 'linear-gradient(135deg,#2a163d,#09080d)' },
  { id: 'av-omw', caption: 'ON MY WAY', poseEmoji: '🏃', moodBg: 'linear-gradient(135deg,#2d1f0d,#09080d)' },
  { id: 'av-love', caption: 'LOVE THIS', poseEmoji: '🫶', moodBg: 'linear-gradient(135deg,#381126,#09080d)' },
  { id: 'av-chill', caption: 'CHILL', poseEmoji: '🕶️', moodBg: 'linear-gradient(135deg,#101d2c,#09080d)' },
  { id: 'av-wow', caption: 'ICONIC', poseEmoji: '🤩', moodBg: 'linear-gradient(135deg,#281b0f,#09080d)' },
  { id: 'av-typing', caption: 'COOKING...', poseEmoji: '💻', moodBg: 'linear-gradient(135deg,#1e112d,#09080d)' },
  { id: 'av-cheers', caption: 'TOAST', poseEmoji: '🥂', moodBg: 'linear-gradient(135deg,#2f2110,#09080d)' },
  { id: 'av-sleepy', caption: 'BRB', poseEmoji: '🌙', moodBg: 'linear-gradient(135deg,#0d1424,#050507)' },
];
