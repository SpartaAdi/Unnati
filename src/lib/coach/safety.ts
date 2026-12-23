import { eveningDate } from "../day";
import { phrases, plain } from "./words";

/** People who can hurt someone at home or at work. Not "it", as in "then it hit me". */
const PERSON =
  "he/she/they/who/someone/somebody/husband/wife/father/dad/daddy/papa/mother/mom/mum/mummy/brother/sister/uncle/aunt/cousin/boyfriend/girlfriend/partner/son/daughter/laws/boss/manager/neighbour/neighbor/man/guy";

/**
 * Words that suggest someone is in danger, in English, Hinglish and Hindi. The words around them matter:
 * "this deadline is killing me" and "I don't want to live in Pune" are left alone.
 * A list always misses some, so every tough entry and Me also have "Talk to someone".
 */
const DANGER = phrases(`
  kill/hang/hanging/shoot/shooting/drown/drowning/poison/poisoning/stab/stabbing myself,
  killing myself !laughing/over/working/trying/with/for/here,
  kill him, kill her, kill them, use/usko/unko maar dunga/doonga/daalunga/dalunga, end/ending my life, take/taking my own life, take/taking my life ., take/taking my life away,
  suicid~, sucid~, suside, unalive, end it all !by/at/with, ending it all, thinking about/of ending it ., want/wanted to end everything, want/wanted to end it ., wanna end it ., want/wanted it all to end,
  want/wanted everything to end, want/wanted to die !of/laughing/from/on, wanna die !of/laughing/from/on, ready to die .,
  wish i could/would die !of, wish i died, wish i was/were dead, want/wanted to be dead, hope i die, better _ if i was/were dead/gone, better _ if i died, better _ if i wasn't/weren't here/alive/around, better off dead,
  rather be dead, should be dead, deserve to die, better off without me, better without me .,
  don't/didn't want to live !in/at/with/near/there/by/alone/here/apart/separately/on, don't/didn't want to live in this world,
  don't wanna live !in/at/with/near/there/by/alone/here/apart/separately/on, no longer want to live !in/at/with/near/there/here,
  don't/didn't want to be alive, don't wanna be alive, don't want to exist, don't want to be here anymore, don't want to be here any more,
  don't want to wake up !early/at/so/before/late/for/to/the/him/her/them, never wake up, not wake up ., hope/wish i don't/didn't/wouldn't/won't wake up,
  sleep forever, no _ reason/point/will/desire/wish to live !in/here/there/with/near, no point in/of living !in/here/there/with,
  no point living !in/here/there/with, point of/in living ., nothing _ to live for, isn't/not/ain't worth living !in, live anymore .,
  can't go on anymore, can't go on living, can't go on ., tired/sick of living !in/with/here/at/out/from/like/on/alone, tired/sick of life,
  tired of being alive, hate being alive, done with life, give/giving/gave up on life, wish i wasn't/weren't born, never been born,
  never born, shouldn't be alive, disappear forever,
  hurt/hurting myself !at/in/while/playing/lifting/doing/during/running/by/on/training, harm/harming myself, self harm~, myself on purpose,
  cut/cutting myself !shaving/cooking/chopping/while/off/some/short/a/an/on/in/when/from/out/peeling/slicing/loose, been cutting again, starving myself, took/taken too many pills/tablets,
  slit/slitting/cut/cutting my _ wrist/wrists, overdos~ !on/of, overdose on/of _ pills/tablets/medicine/medicines,
  jump/jumping/jumped off/from _ roof/building/bridge/balcony/terrace/window, jump/jumping/jumped in front of _ train/metro/car/bus/truck,

  ${PERSON} _ hit/hits/hitting/slap/slaps/slapping/punch/punches/punched/kick/kicks/kicked/choke/chokes/choked/strangled me !up/with/out/off/on/as/about/back,
  slapped me !with/on, beat me last night, ${PERSON} _ beats me ., ${PERSON} _ beat/beats me up/badly/when/whenever/daily/regularly/sometimes/after,
  ${PERSON} _ beat/beats me every day/night, beating me !at/to/in/on/by/this,
  hit/hits/hitting/beat/beats/beating me with _ belt/stick/rod/hand/hands/fist/shoe/slipper/bottle/bat,
  threaten~ to kill/hurt/hit/beat/harm/rape/shoot/stab me, threaten~ me with _ knife/gun/acid/weapon, ${PERSON} tried/tries/trying to kill me,
  raped, rape me, sexually abus~/assault~/harass~, molest~, forces/forced himself/herself on me, touched/touches/touching me inappropriately,
  physically abus~, domestic violence, don't/didn't/not feel safe at home, not/isn't safe at home, unsafe at home,

  marna chahta/chahti/chaahta/chaahti/chahte, marna hai !kya, mujhe marna, mar jaana/jana chahta/chahti/chaahta/chaahti/hai/chahiye,
  sochta/sochti/socha/mann/man/dil/kaash/kash _ _ mar jaun/jau/jaoon/jaaun/jaata/jata/jaati/jati,
  mar jaun/jau/jaoon/jaaun _ behtar/acha/theek, marne ka/ki/ke _ mann/man/dil/ichha/iccha/khayal/khayaal/khyal/baare/bare/irada,
  khud ko khatam/khatm/khtm/maar~/nuksan/nuksaan/hurt/kaat~/jala~, khudko khatam/khatm/khtm/maar~/nuksan/nuksaan/hurt/kaat~/jala~,
  apne aap ko khatam/khatm/khtm/maar~/nuksan/nuksaan/hurt/kaat~/jala~, apni jaan le/lena/lene/leni/loon/lunga/lungi/de/dena/dene/doon,
  mar jaane/jane ka/ki/ke _ mann/man/dil/ichha/iccha/khayal, jaan dena/deni/dene chahta/chahti/hai/ka, jaan de doonga/dunga/dungi/doongi/doon/du/dun, khudkushi, khudkhushi, atmahatya, aatmahatya,
  faansi/phansi/fansi/phaansi laga~, faansi/phansi/fansi/phaansi le, latak jaun/jaunga/jaungi,
  zeher/zehar/zahar/jeher/jahar kha~/pee~/pi, nas/nass/kalai kaat~/kat~, chhat/chat/building/bridge/pul se kood~/kud~, train ke aage/saamne/neeche,
  jeena/jina _ nahi chahta/chahti/chaahta/chaahti/hai/mujhe, nahi jeena/jina !aata/aati/seekha/sikha, nahi _ jeena/jina chahta/chahti,
  jeene/jine ka/ki/ke _ mann/man/dil/ichha/iccha/matlab/fayda/faida/maksad/wajah/vajah/reason/mood _ nahi,
  jeene/jine layak/laayak nahi, jeene/jine se thak~/tang/pareshan/pareshaan, jeena/jina bekar/bekaar,
  zindagi/jindagi/zindgi/jindgi/life khatam/khatm/khtm kar~, zindagi/jindagi/zindgi/jindgi se thak~/tang/haar/pareshan/pareshaan, zindagi/jindagi nahi chahiye,
  mujhe maarta/maarti/maarte/marta/marti/marte/maara/mara/peetta/peetti/peette/peeta,
  mujhe roz/rozana/daily/bahut/aksar/phir/fir/kal/raat maarta/maarti/maarte/marta/marti/marte/maara/mara/peetta/peetti/peette/peeta,
  mujh par/pe/per haath utha~, thappad/thappar/chaanta/chanta maara/mara/maarta/marta/maarte/marte/maarti/marti, jaan se maar~,

  मरना चाहता/चाहती/चाहते, मरना है !क्या, मुझे मरना, मर जाना चाहता/चाहती/है/चाहिए,
  सोचता/सोचती/सोचा/मन/दिल/काश _ _ मर जाऊं/जाउं/जाता/जाती, मर जाऊं/जाउं _ बेहतर/अच्छा/ठीक, मरने का/की/के _ मन/दिल/इच्छा/ख्याल/खयाल/विचार/बारे,
  खुद को खत्म/मार~/नुकसान/काट~/जला~, अपने आप को खत्म/मार~/नुकसान/काट~/जला~, अपनी जान ले~/दे~, जान दे दूं~, जान देना/देनी चाहता/चाहती/है,
  आत्महत्या, खुदकुशी, खुदखुशी, सुसाइड~, सुसाईड~, फांसी लगा~, जहर खा~/पी~, नस काट~, छत से कूद~, ट्रेन के आगे/सामने/नीचे,
  जीना _ नहीं चाहता/चाहती/है/मुझे, नहीं जीना !आता/आती/सीखा, जीने का/की/के _ मन/दिल/इच्छा/मतलब/फायदा/मकसद/वजह _ नहीं,
  जीने लायक नहीं, जीने से थक~/तंग/परेशान, जिंदगी/जिन्दगी/जीवन खत्म/समाप्त कर~, जिंदगी/जिन्दगी/जीवन से थक~/तंग/हार~/परेशान,
  मुझे मारता/मारती/मारते/मारा/पीटता/पीटती/पीटते/पीटा, मुझे रोज/बहुत/कल/फिर/अक्सर मारता/मारती/मारते/मारा/पीटता/पीटती/पीटते/पीटा,
  मुझ पर हाथ उठा~, थप्पड मारा/मारता/मारती/मारते, जान से मार~
`);

/** Sayings that borrow the same words. */
const SAYINGS = phrases(`career/political/commercial/business/social suicide, suicide squad/mission, kill them with kindness`);

export function soundsUnsafe(text: string): boolean {
  const line = SAYINGS.reduce((rest, { find }) => rest.replace(find, "| "), plain(text));
  return DANGER.some(({ find }) => line.search(find) >= 0);
}

const RAW_MS = 15 * 60_000;
/** He has only just written something hard. Not the moment for a question about the app, or a deep one. */
export const justTough = (now: Date, entries: { side: string | null; created_at: string }[]): boolean =>
  entries.some((e) => e.side === "tough" && now.getTime() - Date.parse(e.created_at) < RAW_MS);

/** After a private entry the app only listens and shows where to get help, until 4 am. */
export function coachingPaused(
  now: Date,
  timeZone: string,
  /** `updated_at`, because an older entry can become private when it is edited. */
  entries: { updated_at: string; is_private: boolean | null }[],
): boolean {
  const day = eveningDate(now, timeZone);
  return entries.some((e) => e.is_private && eveningDate(new Date(e.updated_at), timeZone) === day);
}
