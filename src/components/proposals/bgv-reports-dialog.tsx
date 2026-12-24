import { BgvReports } from "@/components/proposals/bgv-reports";
import { Button } from "@/components/ui/button";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from "@/components/ui/dialog";
import type { Proposal } from "@/types/proposal";
import { finalReportMissing } from "@/utils/bgv";

// The button that opens the two BGV reports of a proposal. Shows nothing until the BGV has started.
export function BgvReportsDialog({ proposal }: { proposal: Proposal }) {
    const { bgv, candidate, client } = proposal;
    if (!bgv) return null;

// Only the person who can record BGV success is asked for the report; everyone else just sees "BGV reports".
const mustUpload = proposal.allowed_actions.includes("lead_bgv_success") && finalReportMissing(proposal);

return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {mustUpload ? "Upload BGV reports" : "BGV reports"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>BGV reports</DialogTitle>
          <DialogDescription>
            {candidate.name ?? "Candidate"} → {client.name ?? "client"} · Vendor: {bgv.vendor ?? "—"}
          </DialogDescription>
        </DialogHeader>
        <BgvReports proposalId={proposal.id} reports={bgv.reports} />
      </DialogContent>
    </Dialog>
  );
}

