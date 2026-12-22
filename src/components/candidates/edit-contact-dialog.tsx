import { Pencil } from "lucide-react";
import { useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEditCandidateContactMutation } from "@/store/candidates-api";
import type { Candidate } from "@/types/candidate";

// Email and phone, editable at every stage. Django decides who may (candidate.can_edit_contact).
export function EditContactDialog({ candidate }: { candidate: Candidate }) {
    const [open, setOpen] = useState(false);
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [alternate_phone, setAlternatePhone] = useState("");
    const [save, { isLoading, error, reset }] = useEditCandidateContactMutation();
  
function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
    // Start from what is saved now, not from what was typed last time.
    setEmail(candidate.email);
    setPhone(candidate.phone);
    setAlternatePhone(candidate.alternate_phone ?? "");
    reset(); // no old error message
    }
    setOpen(nextOpen);
}

async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await save({ candidate_id: candidate.id, email: email.trim(), phone: phone.trim(),
        alternate_phone: alternate_phone.trim()
       }).unwrap();
      setOpen(false); // the page and the lists refresh (tags)
    } catch {
      // Keep the dialog open; Django's message shows from `error`.
    }
}

return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Edit email and phone">
          <Pencil className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit contact</DialogTitle>
          <DialogDescription>
            The email and phone of {candidate.name ?? "this candidate"} can be changed at any stage.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="contact-email">Email</Label>
            <Input
              id="contact-email"
              type="email"
              maxLength={255}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact-phone">Phone</Label>
            <Input
              id="contact-phone"
              type="tel"
              maxLength={64}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact-alternate-phone">Alternate phone</Label>
            <Input
              id="contact-alternate-phone"
              type="tel"
              maxLength={64}
              value={alternate_phone}
              onChange={(e) => setAlternatePhone(e.target.value)}
              required={candidate.alternate_phone !== null}
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error.message}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

