import { format } from "date-fns";
import { CornerUpLeft } from "lucide-react";

import { ProposalProgress } from "@/components/candidates/proposal-progress";
import { InductionDialog } from "@/components/onboarding/induction-dialog";
import { OnboardingProgress } from "@/components/onboarding/onboarding-progress";
import { useGetOnboardingsQuery } from "@/store/onboarding-api";
import { useGetProposalHistoryQuery } from "@/store/proposals-api";
import type { CandidateProposal } from "@/types/candidate";
import { parseDjangoDateTime } from "@/utils/dates";
import {ROLES} from "@/constants/roles";
import { getRole } from "@/store/token";
import { ExitPanel } from "@/components/onboarding/exit-panel";
import { RecordExitDialog } from "@/components/onboarding/record-exit-dialog";
import { RehireBadge } from "@/components/candidates/rehire-badge";

const ACTION_LABELS: Record<string, string> = {
    proposed: "Proposed to the client",
    bill_rate_changed: "Bill rate changed",
    bu_submit: "Sent to the MD",
    md_approve: "Approved by the MD",
    md_send_back: "Sent back to the BU Head",
    hr_release_offer: "Offer released by HR",
    lead_offer_accepted: "Offer accepted by the candidate",
    lead_offer_declined: "Offer declined by the candidate",
    lead_bgv_initiate: "Background verification started",
    lead_bgv_success: "Background verification passed",
    lead_bgv_failed: "Background verification failed",
    lead_mark_joined: "Joined",
    hr_induction_done: "Induction done by HR",
    exit_record_exit: "Exit recorded",
    exit_change_last_day: "Last working day changed",
    exit_clear_item: "Clearance item done",
    exit_release_relieving_letter: "Relieving letter released by HR",
  };

function readableTime(at: string): string {
    const when = parseDjangoDateTime(at);
    return when ? format(when, "d MMM yyyy, h:mm a") : at;
  }

// One proposal on the candidate page: client name, the stepper with who/when, a sent-back note, and the full history.
export function ProposalJourney({ proposal }: { proposal: CandidateProposal }) {
    // Each proposal loads its own history, which is why this is its own component (hooks cannot go inside .map).
    // Recruiters and HR see the stage but not the history (Django refuses it too), so we don't even ask.
    const role = getRole();
    const canSeeHistory = role !== ROLES.RECRUITER && role !== ROLES.HR;
    // Each proposal loads its own history, which is why this is its own component (hooks cannot go inside .map).
    // skip: no request at all; history stays [] and every history-based part below simply doesn't show.
    const { data: history = [] } = useGetProposalHistoryQuery({ proposal_id: proposal.id }, { skip: !canSeeHistory });
  
    // At bu_review after a send-back, the latest send-back explains why it came back.
    const sentBack =
      proposal.stage === "bu_review" ? history.findLast((entry) => entry.action === "md_send_back") : undefined;

    // Once the candidate has joined, their onboarding case. skip: no request at all before they join.
    // (The Onboarding page asks for the same list, so RTK Query shares one request between them.)
    const { data: onboardings } = useGetOnboardingsQuery(undefined, { skip: proposal.stage !== "joined" });
    const onboarding = onboardings?.find((item) => item.proposal_id === proposal.id);

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">{proposal.client}</p>
          <RehireBadge rehire={proposal.rehire} />
        </div>

        <ProposalProgress stage={proposal.stage} label={proposal.client} history={history} />
        

        {onboarding ? (
          <div className="space-y-3 rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Onboarding</p>
              {onboarding.allowed_actions.includes("hr_induction_done") ? <InductionDialog onboarding={onboarding} /> : null}
              {onboarding.exit_actions.includes("record_exit") ? <RecordExitDialog onboarding={onboarding} /> : null}
            </div>
            <OnboardingProgress onboarding={onboarding} />
          </div>
        ) : null}
        {onboarding?.exit ? <ExitPanel onboarding={onboarding} exit={onboarding.exit} /> : null}
  
        {sentBack ? (
          <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <CornerUpLeft className="mt-0.5 size-4 shrink-0" />
            <p>
              <span className="font-medium">Sent back by {sentBack.by}</span> on {readableTime(sentBack.at)}
              {sentBack.comment ? <>: “{sentBack.comment}”</> : null}
            </p>
          </div>
        ) : null}
  
        {history.length > 0 ? (
          <details className="text-sm">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
              History ({history.length})
            </summary>
            <ol className="mt-2 space-y-2 border-l border-border pl-4">
              {history.map((entry) => (
                <li key={entry.id}>
                  <p>
                    <span className="font-medium">{ACTION_LABELS[entry.action] ?? entry.action}</span>
                    <span className="text-muted-foreground"> · {entry.by} · {readableTime(entry.at)}</span>
                  </p>
                  {entry.comment ? <p className="text-muted-foreground">“{entry.comment}”</p> : null}
                </li>
              ))}
            </ol>
          </details>
        ) : null}
      </div>
    );
  }
