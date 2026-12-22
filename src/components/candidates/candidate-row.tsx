import { Link } from "react-router";
import { labelFor, money, years } from "@/utils/candidate-format";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import { CANDIDATE_SOURCES, CANDIDATE_STATUSES } from "@/constants/candidates";
import type { Candidate } from "@/types/candidate";
import { toSkillList } from "@/utils/skills";
import { CandidateFormDialog } from "@/components/candidates/candidate-form-dialog";
import { DeleteCandidateButton } from "@/components/candidates/delete-candidate-button";
import { ProposalProgress } from "@/components/candidates/proposal-progress";
import { ProposeDialog } from "@/components/candidates/propose-dialog";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrentStatusBadge } from "@/components/candidates/current-status-badge";
import { CvDownloadButton } from "@/components/candidates/cv-download-button";


// One icon per column, so an icon keeps its place when the one before it is missing.
const ICON_CELL = "w-12 px-1 text-center";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  placed: "secondary",
  inactive: "outline",
  blacklisted: "destructive",
};

interface CandidateRowProps {
  candidate: Candidate;
  showPropose: boolean; // the table has a Propose column (only when this user may propose someone)
  showDetails: boolean; // the table has Source, Notice, CTC, Status and Owner
}

export function CandidateRow({ candidate, showPropose, showDetails }: CandidateRowProps) {

  return (
    <TableRow>
      <TableCell className="px-4">
        <Link to={`/candidates/${candidate.id}`} className="font-medium hover:underline">
          {candidate.name ?? "Unnamed"}
        </Link>
        <p className="text-xs text-muted-foreground">
          {candidate.location ?? "—"} · {years(candidate.overall_experience)}
        </p>
        <div className="mt-1">
          <CurrentStatusBadge status={candidate.current} />
        </div>
      </TableCell>
      <TableCell>
        <div className="space-y-1.5">
          {candidate.proposals.length === 0 ? (
            <ProposalProgress stage={null} label="" size="compact" />
          ) : (
            candidate.proposals.map((proposal) => (
              <ProposalProgress key={proposal.id} stage={proposal.stage} label={proposal.client} size="compact" />
            ))
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {toSkillList(candidate.skills ?? []).map((skill) => (
            <Badge key={skill} variant="outline">
              {skill}
            </Badge>
          ))}
        </div>
      </TableCell>
      {showDetails ? (
        <>
          <TableCell>{labelFor(CANDIDATE_SOURCES, candidate.source)}</TableCell>
          <TableCell>{candidate.notice_days != null ? `${candidate.notice_days} days` : "—"}</TableCell>
          <TableCell>
            {money(candidate.current_ctc_amount)} / {money(candidate.expected_ctc_amount)}
          </TableCell>
          <TableCell>
            {candidate.status ? (
              <Badge variant={STATUS_VARIANT[candidate.status] ?? "outline"}>
                {labelFor(CANDIDATE_STATUSES, candidate.status)}
              </Badge>
            ) : (
              <span className="text-muted-foreground">Not set</span>
            )}
          </TableCell>
          <TableCell>{candidate.owner ?? "—"}</TableCell>
        </>
      ) : null}
      <TableCell className={ICON_CELL}>
        <Button variant="ghost" size="icon" asChild>
          <Link to={`/candidates/${candidate.id}`} aria-label={`View ${candidate.name ?? "candidate"}`}>
            <Eye className="size-4" />
          </Link>
        </Button>
      </TableCell>
      <TableCell className={ICON_CELL}>
        {candidate.cv ? <CvDownloadButton cv={candidate.cv} /> : null}
      </TableCell>
      {showPropose ? (
        <TableCell className="px-1 text-center">
          {candidate.can_propose ? <ProposeDialog candidate={candidate} /> : null}
        </TableCell>
      ) : null}
      <TableCell className={ICON_CELL}>
        {candidate.can_edit ? <CandidateFormDialog candidate={candidate} /> : null}
      </TableCell>
      <TableCell className={ICON_CELL}>
        {candidate.can_delete ? (
          <DeleteCandidateButton id={candidate.id} name={candidate.name ?? "this candidate"} />
        ) : null}
      </TableCell>
    </TableRow>
  );
}