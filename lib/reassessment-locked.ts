// A domain still inside the wait after a declined assessment. The message names no assessment and no reason: anyone
// can type any domain, and only declines have this wait, so mentioning an earlier assessment would hint at how a firm's
// went. It only says when the website can be scanned again, in the visitor's time zone.
export function lockedMessage(availableFrom: string | undefined) {
  if (!availableFrom) {
    return "This website can't be scanned again yet. Please try again later.";
  }
  const date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" })
    .format(new Date(availableFrom));
  return `This website can be scanned again from ${date}.`;
}
