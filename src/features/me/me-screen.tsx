import { Page } from "@/components/shell/page";
import { WhoAnswers } from "@/features/coach/who-answers";
import { TalkToSomeone } from "@/features/help/help-provider";
import { MyCopy } from "./my-copy";
import { MyProgress } from "./progress";
import { Reminders } from "./reminders";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-choice";
import { TimeZone } from "./time-zone";

export function MeScreen() {
  return (
    <Page tab="me">
      <div className="lg:pt-4">
        <MyProgress />
        <WhoAnswers />
        <Reminders />
        <ThemeChoice />
        <TimeZone />
        <MyCopy />
        <div className="flex flex-col items-start gap-5 border-t border-line pt-7">
          <TalkToSomeone />
          <SignOut />
        </div>
      </div>
    </Page>
  );
}
