import type { Proposal } from "@/types/proposal";

// True while the final BGV report is not uploaded. Django refuses "BGV success" until it is.
export function finalReportMissing(proposal: Proposal): boolean {
  const final = proposal.bgv?.reports.find((report) => report.kind === "bgv_final");
  return !final?.on_file;
}