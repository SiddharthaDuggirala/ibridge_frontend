import { ExternalLink, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useOpenCv } from "@/hooks/use-open-cv";
import { FILE_RULES, fileProblem, useUploadFile } from "@/hooks/use-upload-file";
import { useGetCandidateDocumentsQuery } from "@/store/documents-api";
import type { IdCard } from "@/types/document";

// The Aadhaar and PAN card files. Django decides who may upload and open them (can_handle_id_cards);
// everyone else sees only whether they are on file.
export function IdCardsCard({ candidateId }: { candidateId: number }) {
  const { data, error, isLoading } = useGetCandidateDocumentsQuery({ candidate_id: candidateId });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aadhaar &amp; PAN cards</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
        {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
        {data?.id_cards.map((card) => (
          <IdCardRow key={card.kind} candidateId={candidateId} card={card} canHandle={data.can_handle_id_cards} />
        ))}
      </CardContent>
    </Card>
  );
}

function IdCardRow({ candidateId, card, canHandle }: { candidateId: number; card: IdCard; canHandle: boolean }) {
  const { uploadFile, progress, isUploading, error: uploadError } = useUploadFile();
  const { openCv, isOpening, error: openError } = useOpenCv();
  const [problem, setProblem] = useState<string | null>(null);
  const [masked, setMasked] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const needsMasked = card.kind === "aadhaar";
  const message = problem ?? uploadError ?? openError?.message;

  async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so choosing the same file again still counts as a change
    if (!file) return;
    const found = fileProblem(card.kind, file);
    setProblem(found);
    if (!found && (await uploadFile(candidateId, card.kind, file))) {
      setMasked(false); // the next Aadhaar needs its own tick
    }
  }

  return (
    <div className="space-y-2 border-b border-border pb-4 text-sm last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{card.label}</p>
          {card.on_file ? (
            <p className="truncate text-xs text-muted-foreground">
              {card.document ? `${card.document.uploaded_by} · ${card.document.uploaded_on}` : "On file"}
            </p>
          ) : (
            <p className="text-xs text-destructive">Missing</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {card.document ? (
            <Button size="sm" variant="ghost" disabled={isOpening} onClick={() => card.document && openCv(card.document.id)}>
              <ExternalLink className="size-4" /> Open
            </Button>
          ) : null}
          {canHandle ? (
            <>
              <input
                ref={fileInput}
                type="file"
                accept={FILE_RULES[card.kind].accept}
                className="hidden"
                aria-label={`${card.label} file`}
                onChange={handleFileChosen}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={isUploading || (needsMasked && !masked)}
                onClick={() => fileInput.current?.click()}
              >
                <Upload className="size-4" /> {isUploading ? `${progress}%` : card.on_file ? "Replace" : "Upload"}
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {canHandle && needsMasked ? (
        <div className="flex items-center gap-2">
          <Checkbox id="card-masked" checked={masked} onCheckedChange={(checked) => setMasked(checked === true)} />
          <Label htmlFor="card-masked" className="text-xs font-normal">
            The new file is a masked Aadhaar: only the last 4 digits show
          </Label>
        </div>
      ) : null}
      {message ? <p className="text-xs text-destructive">{message}</p> : null}
    </div>
  );
}
