import { ExternalLink, FileText, Upload } from "lucide-react";
import { useRef, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUploadCv } from "@/hooks/use-upload-cv";
import { useCvDownloadUrlMutation, useGetCandidateDocumentsQuery } from "@/store/documents-api";
import type { CandidateDocument } from "@/types/document";

// The candidate's CVs: the current one (the newest) on top, earlier ones below.
// Django decides who may upload (can_upload): not while a proposal is running.
export function CvCard({ candidateId }: { candidateId: number }) {
    const { data, error, isLoading } = useGetCandidateDocumentsQuery({ candidate_id: candidateId });
    const { uploadCv, progress, isUploading, error: uploadError } = useUploadCv();
    // The real file input is hidden; the Upload button clicks it.
    const fileInput = useRef<HTMLInputElement>(null);

    async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = ""; // so choosing the same file again still counts as a change
        if (file) {
          await uploadCv(candidateId, file); // the list refreshes by itself (the "Document" tag)
        }
      }
      const [current, ...earlier] = data?.documents ?? [];


    return (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>CV</CardTitle>
            {data?.can_upload ? (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={handleFileChosen}
                />
                <Button size="sm" variant="outline" disabled={isUploading} onClick={() => fileInput.current?.click()}>
                  <Upload className="size-4" /> {current ? "Upload new" : "Upload"}
                </Button>
              </>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
            {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
    
            {progress !== null ? (
              <div className="space-y-1">
                <Progress value={progress} />
                <p className="text-xs text-muted-foreground">Uploading… {progress}%</p>
              </div>
            ) : null}
            {uploadError ? <p className="text-sm text-destructive">{uploadError}</p> : null}
    
            {data && !current ? (
              <p className="text-sm text-muted-foreground">
                No CV yet.{data.can_upload ? " PDF or Word, up to 5 MB." : ""}
              </p>
            ) : null}
            {current ? <CvRow doc={current} /> : null}
    
            {earlier.length > 0 ? (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-medium text-muted-foreground">Earlier CVs</p>
                {earlier.map((doc) => (
                  <CvRow key={doc.id} doc={doc} />
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      );
    }

function CvRow({ doc }: { doc: CandidateDocument }) {
    const [getDownloadUrl, { isLoading, error }] = useCvDownloadUrlMutation();
    
    async function handleOpen() {
        // Open the tab straight away, during the click: a tab opened after waiting for Django is often blocked.
        const tab = window.open("", "_blank");
        try {
        const { url } = await getDownloadUrl({ document_id: doc.id }).unwrap();
        if (tab) {
            tab.opener = null; // the S3 page gets no access back to this app
            tab.location.href = url; // PDFs open in the tab; Word files download
        } else {
            window.location.href = url;
        }
        } catch {
        tab?.close(); // Django's message shows from `error`
        }
    }
      
    return (
        <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex min-w-0 items-start gap-2">
            <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0">
            <p className="truncate font-medium" title={doc.file_name}>
                {doc.file_name}
            </p>
            <p className="text-xs text-muted-foreground">
                {fileSize(doc.size)} · {doc.uploaded_by} · {doc.uploaded_on}
            </p>
            {error ? <p className="text-xs text-destructive">{error.message}</p> : null}
            </div>
        </div>
        <Button size="sm" variant="ghost" disabled={isLoading} onClick={handleOpen}>
            <ExternalLink className="size-4" /> Open
        </Button>
        </div>
    );
}

// 245760 -> "240 KB", 1572864 -> "1.5 MB"
function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
