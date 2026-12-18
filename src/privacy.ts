/** Phone numbers never reach a log: a sender is shown as its channel and a short one-way tag. */
import { createHash, randomBytes } from "node:crypto";

const SALT = process.env.LOG_SALT ?? randomBytes(8).toString("hex");

export function tag(address: string): string {
  const [channel] = address.includes(":") ? address.split(":") : ["sms"];
  const hash = createHash("sha256").update(SALT + address).digest("hex").slice(0, 8);
  return `${channel}#${hash}`;
}
