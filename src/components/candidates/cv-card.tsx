import { ExternalLink, FileText, Upload } from "lucide-react";
import { useRef, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteCvButton } from "@/components/candidates/delete-cv-button";
import { Progress } from "@/components/ui/progress";
import { useUploadFile } from "@/hooks/use-upload-file";
import { useOpenCv } from "@/hooks/use-open-cv";
import { useGetCandidateDocumentsQuery } from "@/store/documents-api";
import type { CandidateDocument } from "@/types/document";

// The candidate's CVs: the current one (the newest) on top, earlier ones below.
// Django decides who may upload (can_upload): not while a proposal is running.
export function CvCard({ candidateId }: { candidateId: number }) {
    const { data, error, isLoading } = useGetCandidateDocumentsQuery({ candidate_id: candidateId });
    const { uploadFile, progress, isUploading, error: uploadError } = useUploadFile();
    // The real file input is hidden; the Upload button clicks it.
    const fileInput = useRef<HTMLInputElement>(null);

    async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = ""; // so choosing the same file again still counts as a change
        if (file) {
          await uploadFile(candidateId, "cv", file); // the list refreshes by itself (the "Document" tag)
        }
      }
      const [current, ...earlier] = data?.documents ?? [];
      // Whoever may upload may also delete (the same rule in Django).
      const canDelete = data?.can_upload ?? false;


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
            {current ? <CvRow doc={current} canDelete={canDelete} /> : null}
    
            {earlier.length > 0 ? (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-medium text-muted-foreground">Earlier CVs</p>
                {earlier.map((doc) => (
                  <CvRow key={doc.id} doc={doc} canDelete={canDelete} />
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      );
    }

function CvRow({ doc, canDelete }: { doc: CandidateDocument; canDelete: boolean }) {
  const { openCv, isOpening, error } = useOpenCv();
    
      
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
        <div className="flex shrink-0 items-center">
            <Button size="sm" variant="ghost" disabled={isOpening} onClick={() => openCv(doc.id)}>
                <ExternalLink className="size-4" /> Open
            </Button>
            {canDelete ? <DeleteCvButton doc={doc} /> : null}
        </div>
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
