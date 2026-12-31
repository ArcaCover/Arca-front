import { FileWarning } from "lucide-react";
import { can } from "@arca/contracts";

import { useApp } from "@/components/app/AppContext";
import { EmptyState } from "@/components/app/ui";

/** Why somebody cannot report an incident, once the API said so: their role, or an organization without a policy. */
export default function CannotReport({ title }: { title: string }) {
  const { org } = useApp();
  return (
    <EmptyState
      icon={FileWarning}
      title={title}
      description={
        can(org.role, "claims.open")
          ? "Claims are reported against an issued policy, and your organization does not have one yet."
          : "The owner or an admin of your organization can report an incident. Ask one of them if something happened."
      }
    />
  );
}
