// A domain still inside the wait after a declined assessment. The message must not say why: anyone can type any
// domain, so "declined" here would tell a stranger how a firm's assessment went. The date shows in the visitor's
// time zone.
export function lockedMessage(availableFrom: string | undefined) {
  if (!availableFrom) {
    return "This firm completed an assessment recently, so a new one is not available yet. Please try again later.";
  }
  const date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" })
    .format(new Date(availableFrom));
  return `This firm completed an assessment recently. You can run a new one from ${date}.`;
}
