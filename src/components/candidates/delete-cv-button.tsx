import { Trash2 } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteCvMutation } from "@/store/documents-api";
import type { CandidateDocument } from "@/types/document";

// A bin icon next to a CV on the candidate page; asks "are you sure?" first.
// Deleting the current CV makes the newest earlier one current (also the clip icon in the table).
export function DeleteCvButton({ doc }: { doc: CandidateDocument }) {
  const [open, setOpen] = useState(false);
  const [deleteCv, { isLoading, error }] = useDeleteCvMutation();

  async function handleDelete() {
    try {
      await deleteCv({ document_id: doc.id }).unwrap();
      setOpen(false); // the CV list and the candidates re-fetch by themselves (tags)
    } catch {
      // Keep the box open; the message shows from `error`.
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Delete CV ${doc.file_name}`}>
          <Trash2 className="size-4 text-destructive" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this CV?</AlertDialogTitle>
          <AlertDialogDescription>
            {doc.file_name} is removed from the candidate and from file storage. It cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error ? <p className="text-sm text-destructive">{error.message}</p> : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={handleDelete} disabled={isLoading}>
            {isLoading ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
