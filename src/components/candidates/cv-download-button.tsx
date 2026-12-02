import { Paperclip } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useOpenCv } from "@/hooks/use-open-cv";
import type { Candidate } from "@/types/candidate";

// The clip icon in the candidate table: opens the newest CV in a new tab (Word files download).
// The row shows it only when the candidate has a CV.
export function CvDownloadButton({ cv }: { cv: NonNullable<Candidate["cv"]> }) {
    const { openCv, isOpening, error } = useOpenCv();
  
    return (
      <Button
        variant="ghost"
        size="icon"
        disabled={isOpening}
        onClick={() => openCv(cv.id)}
        aria-label={`Open CV ${cv.file_name}`}
        title={error ? error.message : cv.file_name} // hover: the file name, or what went wrong
        className={error ? "text-destructive" : undefined}
      >
        <Paperclip className="size-4" />
      </Button>
    );
  }