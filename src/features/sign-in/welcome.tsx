import { Skyline } from "@/components/skyline";
import { SignInForm } from "./sign-in-form";

/** Shown when nobody is signed in on this device, or when it cannot save anything. */
export function Welcome({ canSave }: { canSave: boolean }) {
  return (
    <main className="pb-16">
      <Skyline days={[]}>
        <h1 className="mx-auto max-w-xl px-6 pt-[calc(env(safe-area-inset-top)+40px)] text-[34px] font-semibold leading-tight lg:pt-12 lg:text-5xl">
          Unnati{" "}
          <span lang="hi" className="font-medium">
            उन्नति
          </span>
        </h1>
      </Skyline>
      <div className="mx-auto max-w-xl px-6 pt-8">
        {canSave ? (
          <SignInForm />
        ) : (
          <p className="text-xl font-semibold leading-snug">
            This browser can&apos;t save your entries. Turn off private browsing and try again.
          </p>
        )}
      </div>
    </main>
  );
}
