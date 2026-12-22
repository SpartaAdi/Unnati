import { Page } from "@/components/shell/page";
import { SignOut } from "./sign-out";
import { ThemeChoice } from "./theme-choice";
import { TimeZone } from "./time-zone";

export function MeScreen() {
  return (
    <Page title="Me">
      <div className="flex flex-col items-start gap-10">
        <ThemeChoice />
        <TimeZone />
        <SignOut />
      </div>
    </Page>
  );
}
