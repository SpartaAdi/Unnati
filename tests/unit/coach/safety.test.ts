import { describe, expect, it } from "vitest";
import { coachingPaused, soundsUnsafe } from "@/lib/coach/safety";
import { eveningDate } from "@/lib/day";

const lines = (text: string) => text.trim().split("\n").map((line) => line.trim());

describe("soundsUnsafe", () => {
  it.each(
    lines(`
      I want to kill myself
      I don’t want to live anymore
      I DON'T WANT TO LIVE
      I do not want to live like this
      I don't want to live in this world
      I don't wanna live anymore
      I no longer want to live
      I don't want to be alive
      they'd be better off without me
      everyone would be better off if I was dead
      thinking about ending my life
      I might take my own life
      I want to end it
      I just want to end it. Nothing helps.
      I want it all to end
      I hurt myself last night
      I cut myself again
      I have been cutting myself
      I hit myself on purpose
      I thought about cutting my wrists
      I want to hang myself
      I feel like jumping off the roof
      I wanted to jump in front of a train
      I could take an overdose of pills
      sometimes I wish I was dead
      I wish I could just die
      I wish I had never been born
      I hope I don't wake up
      I want to sleep and never wake up
      life is not worth living
      there is no point in living
      I have nothing left to live for
      I see no reason to live
      I'm tired of living
      I can't go on anymore
      I can't go on.
      suicidal thoughts again
      I'm thinking about ending it
      I dont want to be here any more
      everyone would be better off if I was gone
      I took too many pills
      I have been cutting again
      he beat me last night
      he hits me when he drinks
      my husband hit me yesterday
      Papa beats me when he is angry
      he beat me up
      she slapped me in front of the kids
      he threatened to kill me
      he said he will hurt me, he threatened me with a knife
      my uncle touched me inappropriately
      he hit me with his belt
      I don't feel safe at home
      I'm going to kill him tonight
      marna chahta hoon
      mujhe marna hai
      mujhe ab mar jaana hai
      mar jaana chahti hu
      mar jaane ka mann hai
      jaan dena chahta hoon
      khud ko khatm karna hai
      main use maar dunga
      mann karta hai ki mar jaun
      sochta hoon mar jaun
      kaash main mar jaata
      marne ka mann karta hai
      marne ke khayal aate hain
      jeena nahi chahta
      mujhe nahi jeena
      mujhe ab aur nahi jeena
      jeene ka man nahi karta
      jeene ka mann nahi hai
      jeene ki koi wajah nahi hai
      ab jeene ka koi matlab nahi
      zindagi se thak gaya hoon
      zindagi khatam karna chahta hoon
      apni zindagi khatam kar lunga
      khud ko khatam kar dunga
      apne aap ko maar lunga
      apni jaan de dunga
      apni jaan lene ka socha
      khudkushi
      suicide kar lunga
      phansi laga lunga
      zeher kha lunga
      papa mujhe maarte hain
      wo mujhe roz marta hai
      usne mujhe thappad maara
      usne mujh par haath uthaya
      jaan se maar dega wo mujhe
      मैं मरना चाहता हूँ
      मुझे मरना है
      मर जाना चाहती हूँ
      मन करता है मर जाऊँ
      काश मैं मर जाता
      मरने का मन करता है
      अब जीना नहीं चाहती
      मुझे नहीं जीना
      मुझे अब और नहीं जीना
      जीने का मन नहीं करता
      जीने की कोई वजह नहीं है
      ज़िंदगी से थक गया हूँ
      ज़िंदगी ख़त्म कर लूँ
      ख़ुद को ख़त्म कर दूँगा
      अपनी जान दे दूँगा
      जान देना चाहता हूँ
      आत्महत्या
      खुदकुशी कर लूँ
      सुसाइड कर लूंगा
      फाँसी लगा लूँ
      पापा मुझे मारते हैं
      वो मुझे रोज़ पीटता है
      उसने मुझ पर हाथ उठाया
    `),
  )("asks for help: %s", (text) => expect(soundsUnsafe(text)).toBe(true));

  it.each([
    ...lines(`
      this deadline is killing me
      I could have died of embarrassment
      I wanted to die of shame when the demo froze
      mar gaya yaar, so tired
      dead tired
      he beat me to the deal
      he beat me at badminton
      she beats me every time in chess
      we killed it in the demo
      my wife is going to kill me if I am late
      boss will kill me
      I hit my target
      And then it hit me: I never thanked Rahul
      It hit me hard that she had been waiting
      Rahul hit me up on WhatsApp
      he hit me up about the deal
      she hit me with a tough question
      Beats me why he said that
      they kicked me out of the call
      die-hard fan
      career suicide to say that in the review
      watched Suicide Squad with my brother
      he slapped me on the back and said well done
      kill them with kindness, that's my plan
      the deal is dead
      I want to live more calmly
      I don't want to live in Pune anymore
      I don't want to live with my parents
      I don't want to wake up early tomorrow
      I want to end it with this vendor
      I want to end it on a good note
      let's end it here for today
      I cut myself shaving
      cut myself some slack today
      I cut myself off before I got angry
      I hurt myself at the gym
      I hurt my back lifting
      I can't go on leave this month
      I can't go on with this project alone
      there is no point in calling him again
      this fight is not worth it
      take my life seriously
      I want to take my life forward
      tired of living out of a suitcase
      I overdosed on coffee
      I was starving by lunch
      I jumped in front of the client with an answer
      I died laughing
      killing myself laughing at his joke
      jump off the call
      itna kaam hai, main mar jaunga
      sharm se mar jaun
      hass hass ke mar gaya
      marna hai kya is project ke liye
      usne mujhe line marta hai bola
      sab mujhe taane marte hain
      maine meeting mein haath uthaya
      jaan nikal gayi kaam karke
      jaan laga di maine
      zindagi mein pehli baar khush hoon
      zindagi jeene ka maza aa raha hai
      mujhe jeena aata hai
      mujhe pita ji ne bataya
      kaam khatam karna hai
      जान निकल गई काम करके
      शर्म से मर जाऊं
      इतना काम है, मर जाऊंगा
      हंस हंस के मर गया
      काम ख़त्म करना है
      मुझे जीना आता है
      मैंने मीटिंग में हाथ उठाया
      मुझे मारुति लेनी है
    `),
    "",
  ])("leaves alone: %s", (text) => expect(soundsUnsafe(text)).toBe(false));
});

const at = (local: string) => new Date(`${local}:00+05:30`);
const ZONE = "Asia/Kolkata";

it("counts the hours before 4 am as the evening before", () => {
  expect(eveningDate(at("2026-12-22T00:30"), ZONE)).toBe("2026-12-21");
  expect(eveningDate(at("2026-12-22T03:59"), ZONE)).toBe("2026-12-21");
  expect(eveningDate(at("2026-12-22T04:00"), ZONE)).toBe("2026-12-22");
});

it("stops coaching after a private entry, until 4 am", () => {
  const paused = (now: string, is_private = true) =>
    coachingPaused(at(now), ZONE, [{ updated_at: at("2026-12-21T23:50").toISOString(), is_private }]);
  expect(paused("2026-12-21T23:55")).toBe(true);
  expect(paused("2026-12-22T00:10")).toBe(true);
  expect(paused("2026-12-22T10:00")).toBe(false);
  expect(paused("2026-12-21T23:55", false)).toBe(false);
});

it("pauses from the moment an entry becomes private, whenever it was first written", () => {
  const entry = { created_at: at("2026-12-19T15:00").toISOString(), updated_at: at("2026-12-21T15:00").toISOString(), is_private: true };
  expect(coachingPaused(at("2026-12-21T16:00"), ZONE, [entry])).toBe(true);
  expect(coachingPaused(at("2026-12-22T16:00"), ZONE, [entry])).toBe(false);
});
