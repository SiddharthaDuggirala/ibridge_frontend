import { Badge } from "@/components/ui/badge";
import type { RehireInfo } from "@/types/lifecycle";

// "Rehire · 2nd time" on a proposal made after the person had left the company. Shows nothing for a first-time proposal.
export function RehireBadge({ rehire }: { rehire: RehireInfo | null }) {
  if (!rehire) return null;
  return (
    <Badge
      variant="outline"
      className="whitespace-nowrap border-violet-200 bg-violet-50 text-violet-800"
      title={`Last worked at ${rehire.client} until ${rehire.left_on} · ${rehire.how}`}
    >
      {rehire.label}
    </Badge>
  );
}