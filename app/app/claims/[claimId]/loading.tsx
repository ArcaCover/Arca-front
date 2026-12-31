import { ClaimPageSkeleton } from "@/components/app/claims/ClaimPageSkeleton";

// A dynamic route is not prefetched whole, so a click on a claim waits for the server. This shows the page's own loading skeleton at
// once, and the page keeps it until the claim arrives.
export default function Loading() {
  return <ClaimPageSkeleton />;
}
