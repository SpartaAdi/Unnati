import { Page } from "@/components/shell/page";
import { TalkToSomeone } from "@/features/help/help-provider";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-choice";
import { TimeZone } from "./time-zone";
import { WhatGeminiGets } from "./what-gemini-gets";

export function MeScreen() {
  return (
    <Page title="Me">
      <div className="flex flex-col items-start gap-10">
        <ThemeChoice />
        <TimeZone />
        <WhatGeminiGets />
        <TalkToSomeone />
        <SignOut />
      </div>
    </Page>
  );
}
