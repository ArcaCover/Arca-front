import { CaseSkeleton, QueueLink } from "@/components/app/claims-console/CaseSkeleton";

// A dynamic route is not prefetched whole, so a click on a case waits for the server. This shows the page's own skeleton at once, and
// the page keeps it until the claim arrives.
export default function Loading() {
  return (
    <>
      <QueueLink />
      <CaseSkeleton />
    </>
  );
}
