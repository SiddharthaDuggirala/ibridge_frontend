import { ExternalLink, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { useOpenCv } from "@/hooks/use-open-cv";
import { FILE_RULES, fileProblem, useUploadFile } from "@/hooks/use-upload-file";
import type { BgvReport } from "@/types/document";


// The interim and final BGV report of one proposal. Django decides who may upload and open them;
// everyone else sees only whether they are on file.
export function BgvReports({ proposalId, reports }: { proposalId: number; reports: BgvReport[] }) {
    return (
      <div className="space-y-4">
        {reports.map((report) => (
          <BgvReportRow key={report.kind} proposalId={proposalId} report={report} />
        ))}
      </div>
    );
  }

  function BgvReportRow({ proposalId, report }: { proposalId: number; report: BgvReport }) {
    const { uploadFile, progress, isUploading, error: uploadError } = useUploadFile();
    const { openCv, isOpening, error: openError } = useOpenCv();
    const [problem, setProblem] = useState<string | null>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const { document } = report;
    const message = problem ?? uploadError ?? openError?.message;
  
    async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
      const file = event.target.files?.[0];
      event.target.value = ""; // so choosing the same file again still counts as a change
      if (!file) return;
      const found = fileProblem(report.kind, file);
      setProblem(found);
      if (!found) await uploadFile(proposalId, report.kind, file);
    }
  
    return (
      <div className="space-y-2 border-b border-border pb-4 text-sm last:border-0 last:pb-0">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">{report.label}</p>
            <p className="truncate text-xs text-muted-foreground">{statusText(report)}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {document ? (
              <Button type="button" size="sm" variant="ghost" disabled={isOpening} onClick={() => openCv(document.id)}>
                <ExternalLink className="size-4" /> Open
              </Button>
            ) : null}
            {report.can_upload ? (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept={FILE_RULES[report.kind].accept}
                  className="hidden"
                  aria-label={`${report.label} file`}
                  onChange={handleFileChosen}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isUploading}
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload className="size-4" /> {isUploading ? `${progress}%` : report.on_file ? "Replace" : "Upload"}
                </Button>
              </>
            ) : null}
          </div>
        </div>
        {message ? <p className="text-xs text-destructive">{message}</p> : null}
      </div>
    );
  }
  
  function statusText({ kind, on_file, document }: BgvReport) {
    if (document) return `${document.uploaded_by} · ${document.uploaded_on}`;
    if (on_file) return "On file";
    return kind === "bgv_final" ? "Not uploaded · needed for BGV success" : "Not uploaded · optional";
  }
