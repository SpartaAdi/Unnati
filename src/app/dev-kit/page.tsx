import { notFound } from "next/navigation";
import { DevKit } from "./dev-kit";

/** Parts on their own, for browser tests. Not part of the real app. */
export default function Page() {
  if (process.env.NEXT_PUBLIC_DEV_KIT !== "1") notFound();
  return <DevKit />;
}
