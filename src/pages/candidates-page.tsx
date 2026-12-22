import { Search } from "lucide-react";
import { useState } from "react";

import { CandidateRow } from "@/components/candidates/candidate-row";
import { CandidateFormDialog } from "@/components/candidates/candidate-form-dialog";
import { PageHeader } from "@/components/page-header";
import { StatTile } from "@/components/stat-tile";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGetCandidatesQuery } from "@/store/candidates-api";
import { toSkillList } from "@/utils/skills";
import { RefreshButton } from "@/components/refresh-button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TablePagination } from "@/components/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { AttentionCard } from "@/components/attention-card";
import { ROLES } from "@/constants/roles";
import {getRole} from "@/store/token";



// Which people the list shows. Those who left are hidden until asked for; nobody is ever deleted.
type ShowFilter = "current" | "left" | "everyone";

export function CandidatesPage() {
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<ShowFilter>("current");
  
  const { data, error, isLoading, refetch, isFetching } = useGetCandidatesQuery();

  const candidates = data ?? [];

  // Tiles: counted from the full list.
  const available = candidates.filter(
    (c) => c.current.key === "available" && c.status === "active" && (c.notice_days ?? 0) <= 30,
  ).length;
  // Someone serving their last days is still working there.
  const working = candidates.filter((c) => ["working", "leaving"].includes(c.current.key)).length;
  const onBench = candidates.filter((c) => c.current.key === "bench").length;
  const leftCount = candidates.filter((c) => c.current.key === "left").length;

  // Search: name, any skill, or city (ignores upper/lower case).
  const term = search.trim().toLowerCase();
  const shown = candidates.filter((c) => {
    const left = c.current.key === "left";
    if (show === "current" && left) return false;
    if (show === "left" && !left) return false;
    if (!term) return true;
    const text = [c.name, c.location, c.primary_skill, ...toSkillList(c.skills ?? [])]
      .join(" ")
      .toLowerCase();
    return text.includes(term);
  });
  const pages = usePagination(shown, `${term}|${show}`);
  const role = getRole();
  const canAdd = role === ROLES.RECRUITER || role === ROLES.SYSADMIN;
  // The Propose column only when Django lets this user propose someone (Leads, the sysadmin).
  const showPropose = candidates.some((c) => c.can_propose);
  // Recruiters, Leads and BU Heads get the simple table; the MD, HR and the sysadmin also see the details.
  const showDetails = role === ROLES.MD || role === ROLES.HR || role === ROLES.SYSADMIN;
  const columnCount = 7 + (showDetails ? 5 : 0) + (showPropose ? 1 : 0);

  return (
    <>
      <PageHeader
        title="Candidates"
        description="The reusable talent database behind every requirement."
        actions={canAdd ? <CandidateFormDialog />: null}
      />
      <AttentionCard roles={[ROLES.RECRUITER, ROLES.LEAD]} /> 
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Candidates"
          value={isLoading ? "—" : candidates.length - leftCount}
          hint={leftCount > 0 ? `${leftCount} more left` : undefined}
        />
        <StatTile label="Available now" value={isLoading ? "—" : available} hint="Active, notice ≤ 30 days" tone="positive" />
        <StatTile label="Working" value={isLoading ? "—" : working} hint="Placed with a client" />
        <StatTile label="On bench" value={isLoading ? "—" : onBench} hint="Free for the next client" tone="warning" />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search by name, skill or city…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search candidates"
          />
        </div>
        <Select value={show} onValueChange={(value) => setShow(value as ShowFilter)}>
          <SelectTrigger className="mr-auto w-48" aria-label="Which people to show">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="current">Current people</SelectItem>
            <SelectItem value="left">Left ({leftCount})</SelectItem>
            <SelectItem value="everyone">Everyone</SelectItem>
          </SelectContent>
        </Select>
        <RefreshButton onRefresh={refetch} isFetching={isFetching} />
      </div>

      <Card>
        <Table className={showDetails ? "min-w-[1100px]" : "min-w-[800px]"}>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4">Candidate</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead>Skills</TableHead>
              {showDetails ? (
                <>
                  <TableHead>Source</TableHead>
                  <TableHead>Notice</TableHead>
                  <TableHead>Current / expected</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Owner</TableHead>
                </>
              ) : null}
              <TableHead className="w-12 px-1 text-center">View</TableHead>
              <TableHead className="w-12 px-1 text-center">CV</TableHead>
              {showPropose ? <TableHead className="px-1 text-center">Propose</TableHead> : null}
              <TableHead className="w-12 px-1 text-center">Edit</TableHead>
              <TableHead className="w-12 px-1 text-center">Delete</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
               <MessageRow text="Loading candidates…" colSpan={columnCount} />
            ) : error ? (
              <MessageRow text={error.message ?? "Could not load candidates."} colSpan={columnCount} isError />
            ) : shown.length === 0 ? (
              <MessageRow
                text={candidates.length === 0 ? "No candidates yet." : term ? "No candidates match your search." : "No one to show here."}
                colSpan={columnCount}
              />
            ) : (
              pages.pageRows.map((candidate) => <CandidateRow key={candidate.id} candidate={candidate} showPropose={showPropose} showDetails={showDetails} />)
            )}
          </TableBody>
        </Table>
      </Card>
      <TablePagination {...pages} />
      <p className="text-xs text-muted-foreground">
        {shown.length} of {candidates.length} record(s)
      </p>
    </>
  );
}

// One full-width row for loading / error / empty messages.
function MessageRow({ text, colSpan, isError = false }: { text: string; colSpan: number; isError?: boolean }) {
  return (
    <TableRow>
      <TableCell
        colSpan={colSpan}
        className={isError ? "py-12 text-center text-destructive" : "py-12 text-center text-muted-foreground"}
      >
        {text}
      </TableCell>
    </TableRow>
  );
}