/** Reminders on this device: on, off, or why not. */
import { atMost } from "../at-most";
import { getClient } from "../auth/session";

export type DeviceState = "on" | "off" | "blocked" | "needs_home_screen" | "unsupported";

/** The address the database knows this device by. Kept only after the database has accepted it. */
const DEVICE_KEY = "unnati:device";
const PATIENCE_MS = 10_000;

const watchers = new Set<() => void>();
export function onDeviceChange(tell: () => void): () => void {
  watchers.add(tell);
  return () => void watchers.delete(tell);
}

/** One change at a time, so that switching off always beats a save that is still under way. */
let last: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = last.then(work).finally(() => watchers.forEach((tell) => tell()));
  last = mine.catch(() => {});
  return mine;
}

/** Answered on the device alone. */
export async function deviceState(): Promise<DeviceState> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return isIPhone() && !matchMedia("(display-mode: standalone)").matches ? "needs_home_screen" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const known = localStorage.getItem(DEVICE_KEY);
  if (!known || Notification.permission !== "granted") return "off";
  return (await subscription())?.endpoint === known ? "on" : "off";
}

/** Call it straight from the tap: iPhone asks for permission only then. */
export async function turnOn(): Promise<DeviceState | "failed"> {
  if ((await Notification.requestPermission()) !== "granted") return deviceState();
  try {
    await inTurn(register);
    return "on";
  } catch {
    return "failed";
  }
}

/** The phone forgets first. If the database can't be told, the sender drops the address when it is refused. */
export function turnOff(): Promise<void> {
  return inTurn(async () => {
    const known = localStorage.getItem(DEVICE_KEY);
    localStorage.removeItem(DEVICE_KEY);
    await Promise.allSettled([
      subscription().then((s) => s?.unsubscribe()),
      known && getClient().rpc("remove_device", { endpoint: known }),
    ]);
  });
}

/** On opening the app: the phone may have changed its address, or the database may have dropped it. */
export async function keepDevice(): Promise<void> {
  await inTurn(async () => {
    if (localStorage.getItem(DEVICE_KEY) && window.Notification?.permission === "granted") await register();
  }).catch(() => {
    // Tried again the next time he opens the app. Until then Me shows what is true.
  });
}

/** Sends one reminder to this device, to see how it looks. */
export async function sendOne(): Promise<boolean> {
  const { data } = await getClient().functions.invoke<{ sent: number }>("remind", {
    body: { endpoint: localStorage.getItem(DEVICE_KEY) },
  });
  return data?.sent === 1;
}

async function subscription(): Promise<PushSubscription | null | undefined> {
  return (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
}

async function register() {
  const worker = await atMost(PATIENCE_MS, navigator.serviceWorker.ready);
  if (!worker) throw new Error("no worker");
  const { data: key } = await getClient().rpc("push_public_key").throwOnError();
  if (typeof key !== "string") throw new Error("no key yet");

  let current = await worker.pushManager.getSubscription();
  // Made with another key, such as the first version's. The phone holds only one.
  if (current && toText(current.options.applicationServerKey) !== key) {
    await current.unsubscribe();
    current = null;
  }
  current ??= await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const { endpoint } = current;
  const { p256dh, auth } = current.toJSON().keys!;
  await getClient()
    .rpc("save_device", { endpoint, p256dh, auth, origin: window.location.origin, label: label() })
    .throwOnError();
  const before = localStorage.getItem(DEVICE_KEY);
  localStorage.setItem(DEVICE_KEY, endpoint);
  if (before && before !== endpoint) await getClient().rpc("remove_device", { endpoint: before });
}

function toText(bytes: ArrayBuffer | null): string {
  const text = btoa(String.fromCharCode(...new Uint8Array(bytes ?? new ArrayBuffer(0))));
  return text.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** An iPad says it is a Mac, but no Mac has a touch screen. */
const isIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function label(): string {
  if (isIPhone()) return /iPhone/.test(navigator.userAgent) ? "iPhone" : "iPad";
  return /Macintosh|Android|Windows/.exec(navigator.userAgent)?.[0].replace("Macintosh", "Mac") ?? "Other";
}
