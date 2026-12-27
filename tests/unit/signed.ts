/** A person who is signed in, for the tests of the server. */
export const URL_ = "https://project.example";
export const b64 = (data: object | ArrayBuffer) =>
  Buffer.from(data instanceof ArrayBuffer ? new Uint8Array(data) : JSON.stringify(data)).toString("base64url");
export const makeKeys = () => crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
let keys: CryptoKeyPair;
let jwk: JsonWebKey;

export async function token(claims: object = {}, signer = keys) {
  const body = `${b64({ alg: "ES256", typ: "JWT", kid: "k1" })}.${b64({
    sub: "a-person",
    role: "authenticated",
    aud: "authenticated",
    exp: Math.floor(Date.now() / 1000) + 600,
    ...claims,
  })}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signer.privateKey, Buffer.from(body));
  return `${body}.${b64(signature)}`;
}

/** Before the first test. */
export async function ready(): Promise<void> {
  keys = await makeKeys();
  jwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), alg: "ES256", use: "sig", kid: "k1" } as JsonWebKey;
}
/** What the project answers when it is asked for its public keys. */
export const keysOf = () => Response.json({ keys: [jwk] });
