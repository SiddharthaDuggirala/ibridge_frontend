import { Pencil, Plus } from "lucide-react";
import { useState, type SubmitEvent, type ReactNode } from "react";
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
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CANDIDATE_SOURCES, CANDIDATE_STATUSES } from "@/constants/candidates";
import {useNavigate} from "react-router";
import { useCreateCandidateMutation, useEditCandidateMutation, 
useFindCandidateMutation, useTakeOverCandidateMutation } from "@/store/candidates-api";
import type { Candidate, CreateCandidateRequest,ReturningPerson } from "@/types/candidate";
import { toSkillList } from "@/utils/skills";
import { ReturningPersonPanel } from "@/components/candidates/returning-person-panel";
import { FILE_RULES, fileProblem, useUploadFile } from "@/hooks/use-upload-file";
import type { CandidateFileKind } from "@/types/document";
import { Checkbox } from "@/components/ui/checkbox";

const EMPTY_FORM = {
    name: "",
  email: "",
  phone: "",
  alternate_phone: "",
  location: "",
  primary_skill: "",
  overall_experience: "",
  relevant_experience: "",
  skills: "",
  current_ctc_amount: "",
  expected_ctc_amount: "",
  current_ctc_currency: "INR",
  expected_ctc_currency: "INR",
  notice_days: "",
  availability: "",
  source: "job_board",
  vendor_name: "",
  status: "active",
  recruiter_notes: "",
  pan: "",
  aadhaar: "",
}


type CandidateForm = typeof EMPTY_FORM;

// The files chosen in the form. They go up right after the save: a new candidate needs their id first.
type ChosenFiles = Record<CandidateFileKind, File | null>;
const NO_FILES: ChosenFiles = { cv: null, aadhaar: null, pan: null };

function toForm(candidate: Candidate): CandidateForm {
    return {
      name: candidate.name ?? "",
      email: candidate.email,
      phone: candidate.phone,
      alternate_phone: candidate.alternate_phone ?? "",
      location: candidate.location ?? "",
      primary_skill: candidate.primary_skill,
      overall_experience: candidate.overall_experience != null ? String(candidate.overall_experience) : "",
      relevant_experience: candidate.relevant_experience != null ? String(candidate.relevant_experience) : "",
      skills: toSkillList(candidate.skills).join(", "),
      current_ctc_amount: candidate.current_ctc_amount != null ? String(candidate.current_ctc_amount) : "",
      expected_ctc_amount: candidate.expected_ctc_amount != null ? String(candidate.expected_ctc_amount) : "",
      current_ctc_currency: candidate.current_ctc_currency ?? "INR",
      expected_ctc_currency: candidate.expected_ctc_currency ?? "INR",
      notice_days: candidate.notice_days != null ? String(candidate.notice_days) : "",
      availability: candidate.availability ?? "",
      source: candidate.source ?? "job_board",
      vendor_name: candidate.vendor_name ?? "",
      status: candidate.status ?? "active",
      recruiter_notes: candidate.recruiter_notes ?? "",
      pan: "",
      aadhaar:"",
    };
  }

export function CandidateFormDialog({candidate}:{candidate?:Candidate}) {

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CandidateForm>(EMPTY_FORM);
  const [createCandidate, createState] = useCreateCandidateMutation();
  const [editCandidate, editState] = useEditCandidateMutation();

  const navigate = useNavigate();
  const [findCandidate, findState] = useFindCandidateMutation();
  const [takeOverCandidate, takeOverState] = useTakeOverCandidateMutation();
  // Who the PAN/Aadhaar typed already belongs to (null: nobody, or not checked yet).

  const [match, setMatch] = useState<ReturningPerson | null>(null);
  const [files, setFiles] = useState<ChosenFiles>(NO_FILES);
  const [masked, setMasked] = useState(false);
  const { uploadFile, progress, isUploading, error: uploadError } = useUploadFile();
  // A candidate who was saved but with files that failed: the dialog then says so instead of the form.
  const [incomplete, setIncomplete] = useState<{ id: number; failed: string[] } | null>(null);
  // A new candidate needs all three files; an existing one gets a newer resume here, the cards on their page.
  const kinds: CandidateFileKind[] = candidate ? ["cv"] : ["cv", "aadhaar", "pan"];
  const problemWith = (kind: CandidateFileKind) => {
    const file = files[kind];
    return file ? fileProblem(kind, file) : null;
  };
  // Added later than the rest: mandatory, except for an existing candidate who never had one.
  const needsAlternatePhone = !candidate || candidate.alternate_phone !== null;
  const needsOverall = !candidate || candidate.overall_experience !== null;
  const needsRelevant = !candidate || candidate.relevant_experience !== null;
  const needsVendorName = candidate?.source !== "vendor" || candidate.vendor_name !== null;
  const hasFileProblem = kinds.some((kind) => problemWith(kind) !== null);
  const isLoading = createState.isLoading || editState.isLoading || isUploading;
  // Under a file field: what is there now, and what choosing a file does.
  function fileHint(kind: CandidateFileKind) {
    if (candidate?.cv) {
      return `Current resume: ${candidate.cv.file_name}. Choose a file only to replace it; the old one stays on the candidate page.`;
    }
    return `${candidate ? "Optional. " : ""}${FILE_RULES[kind].types}, up to 5 MB.`;
  }

  const error = candidate
    ? editState.error
    : (findState.error ?? takeOverState.error ?? createState.error);

  function handleOpenChange(nextOpen: boolean) {
      if (nextOpen && candidate) {
        setForm(toForm(candidate));
      }
      if (nextOpen) {
        setMatch(null); // a fresh look every time the dialog opens
        setFiles(NO_FILES);
        setMasked(false);
        setIncomplete(null);
        findState.reset();
        takeOverState.reset();
      }
      setOpen(nextOpen);
    }

  // The PAN/Aadhaar as typed, or undefined when empty (the backend then ignores it).
  function identityBody() {
    return { pan: form.pan.trim() || undefined, aadhaar: form.aadhaar.trim() || undefined };
  }

  // New candidate only: when the recruiter leaves the PAN or Aadhaar field, ask Django who this is.
  async function checkIdentity() {
    const body = identityBody();
    if (!body.pan && !body.aadhaar) {
      setMatch(null);
      findState.reset(); // clears an old "PAN must be..." message too
      return;
    }
    try {
      const result = await findCandidate(body).unwrap();
      setMatch(result.match);
    } catch {
      setMatch(null); // a typing problem: the message shows from `error`
    }
  }

  // The recruiter takes the person over: their old record, with all its history, becomes theirs.
  async function handleTakeOver() {
    try {
      const taken = await takeOverCandidate(identityBody()).unwrap();
      setOpen(false);
      setForm(EMPTY_FORM);
      setMatch(null);
      navigate(`/candidates/${taken.id}`);
    } catch {
      // The reason shows from `error` (e.g. someone else took them over a moment ago).
    }
  }

  function update(field: keyof CandidateForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    // Turn the text fields into the shape Django expects.
    const { pan, aadhaar, ...details } = form;

    const payload: Omit<CreateCandidateRequest, "pan" | "aadhaar"> = {
        ...details,
        overall_experience: form.overall_experience === "" ? null : Number(form.overall_experience),
        relevant_experience: form.relevant_experience === "" ? null : Number(form.relevant_experience),
        current_ctc_amount: Number(form.current_ctc_amount),
        expected_ctc_amount: Number(form.expected_ctc_amount),
        notice_days: Number(form.notice_days),
        skills: form.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter((skill) => skill !== ""),
        
      };
  
      try {
        let candidateId: number; // the one just saved: the files go to them
        if (candidate) {
          await editCandidate({ candidate_id: candidate.id, ...payload }).unwrap();
          candidateId = candidate.id;
        } else {
          const created = await createCandidate({ ...payload, pan: pan.trim() || undefined, aadhaar: aadhaar.trim() || undefined }).unwrap();
          setForm(EMPTY_FORM); // clear only after a create
          candidateId = created.id;
        }
        const failed: string[] = [];
        for (const kind of kinds) {
          const file = files[kind];
          if (file && !(await uploadFile(candidateId, kind, file))) failed.push(FILE_RULES[kind].label);
        }
        if (failed.length > 0) {
          setIncomplete({ id: candidateId, failed }); // stay open and say so; saving again would make a second candidate
          return;
        }
        setOpen(false);
      } catch {
        // Failed: keep the dialog open so nothing typed is lost. The message shows from `error`.
      }
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>
            {candidate ? (
              <Button variant="ghost" size="icon" aria-label={`Edit ${candidate.name ?? "candidate"}`}>
                <Pencil className="size-4" />
              </Button>
            ) : (
              <Button>
                <Plus className="size-4" /> New candidate
              </Button>
            )}
          </DialogTrigger>
    
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{candidate ? `Edit ${candidate.name ?? "candidate"}` : "New candidate"}</DialogTitle>
              <DialogDescription>
                Candidates stay in the database and can be matched to many requirements. Fields marked <RequiredMark /> are
                mandatory.
              </DialogDescription>
            </DialogHeader>

            {incomplete ? (
              <div className="space-y-4">
                <p className="text-sm">
                {candidate ? "Your changes are saved" : "The candidate is saved"}, but this did not upload:{" "}
                <span className="text-destructive">{incomplete.failed.join(", ")}</span>. {uploadError}
                </p>
                <p className="text-sm text-muted-foreground">Please upload it from their page.</p>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/candidates/${incomplete.id}`);
                    }}
                  >
                    Open candidate
                  </Button>
                </DialogFooter>
              </div>
            ) : (
    
            <form onSubmit={handleSubmit} className="space-y-4">
              {candidate ? null : (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="PAN" id="pan" hint="Optional now. Needed before the offer. We check if this person is already here.">
                    <Input
                      id="pan"
                      placeholder="ABCDE1234F"
                      maxLength={10}
                      autoComplete="off"
                      className="uppercase"
                      value={form.pan}
                      onChange={(e) => update("pan", e.target.value.toUpperCase())}
                      onBlur={checkIdentity}
                    />
                  </Field>
                  <Field label="Aadhaar" id="aadhaar" hint="Only the last 4 digits are kept.">
                    <Input
                      id="aadhaar"
                      placeholder="1234 5678 9012"
                      inputMode="numeric"
                      maxLength={14}
                      autoComplete="off"
                      value={form.aadhaar}
                      onChange={(e) => update("aadhaar", e.target.value)}
                      onBlur={checkIdentity}
                    />
                  </Field>
                </div>
              )}
              {match ? (
                <ReturningPersonPanel person={match} onTakeOver={handleTakeOver} isTakingOver={takeOverState.isLoading} />
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name (as per Aadhaar)" id="name" required>
                  <Input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} required />
                </Field>
                <Field label="Email" id="email" required>
                  <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
                </Field>
                <Field label="Phone" id="phone" required>
                  <Input id="phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} required />
                </Field>
                <Field label="Alternate phone" id="alternate_phone" required={needsAlternatePhone}>
                  <Input id="alternate_phone" maxLength={64} value={form.alternate_phone} 
                  onChange={(e) => update("alternate_phone", e.target.value)} 
                  required={needsAlternatePhone}/>
                </Field>
                <Field label="Location" id="location" required>
                  <Input id="location" value={form.location} onChange={(e) => update("location", e.target.value)} required />
                </Field>
                <Field label="Primary skill" id="primary_skill" required>
                  <Input id="primary_skill" value={form.primary_skill} onChange={(e) => update("primary_skill", e.target.value)} required />
                </Field>
                <Field label="Overall experience (years)" id="overall_experience" required={needsOverall} hint="In half years, e.g. 5 or 5.5.">
                  <Input
                    id="overall_experience"
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    value={form.overall_experience}
                    onChange={(e) => update("overall_experience", e.target.value)}
                    required={needsOverall}
                  />
                </Field>
                <Field label="Relevant experience (years)" id="relevant_experience" required={needsRelevant} hint="Not more than the overall experience.">
                  <Input
                    id="relevant_experience"
                    type="number"
                    min="0"
                    max={form.overall_experience || "60"}
                    step="0.5"
                    value={form.relevant_experience}
                    onChange={(e) => update("relevant_experience", e.target.value)}
                    required={needsRelevant}
                  />
                </Field>
              </div>
    
              <Field label="Skills" id="skills" required hint="Separate skills with commas.">
                <Input id="skills" placeholder="React, TypeScript, Node" value={form.skills} onChange={(e) => update("skills", e.target.value)} required />
              </Field>
    
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Current CTC (INR)" id="current_ctc_amount" required>
                  <Input id="current_ctc_amount" type="number" min="0" value={form.current_ctc_amount} onChange={(e) => update("current_ctc_amount", e.target.value)} required />
                </Field>
                <Field label="Expected CTC (INR)" id="expected_ctc_amount" required>
                  <Input id="expected_ctc_amount" type="number" min="0" value={form.expected_ctc_amount} onChange={(e) => update("expected_ctc_amount", e.target.value)} required />
                </Field>
                <Field label="Notice period (days)" id="notice_days" required>
                  <Input id="notice_days" type="number" min="0" value={form.notice_days} onChange={(e) => update("notice_days", e.target.value)} required />
                </Field>
                <Field label="Availability" id="availability">
                  <Input id="availability" placeholder="e.g. Immediate, after 1 Dec" value={form.availability} onChange={(e) => update("availability", e.target.value)} />
                </Field>
                
                <Field label="Source" id="source">
                  <Select value={form.source} onValueChange={(value) => update("source", value)}>
                    <SelectTrigger id="source">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CANDIDATE_SOURCES.filter((option) => !option.retired || option.value === form.source).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {form.source === "vendor" ? (
                  <Field label="Vendor name" id="vendor_name" required={needsVendorName}>
                    <Input
                      id="vendor_name"
                      maxLength={255}
                      value={form.vendor_name}
                      onChange={(e) => update("vendor_name", e.target.value)}
                      required={needsVendorName}
                    />
                  </Field>
                ) : null}
                <Field label="Status" id="status">
                  <Select value={form.status} onValueChange={(value) => update("status", value)}>
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CANDIDATE_STATUSES.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
    
              <Field label="Recruiter notes" id="recruiter_notes">
                <Textarea id="recruiter_notes" value={form.recruiter_notes} onChange={(e) => update("recruiter_notes", e.target.value)} />
              </Field>
              {kinds.map((kind) => (
                <Field key={kind} label={FILE_RULES[kind].label} id={`file-${kind}`} hint={fileHint(kind)} required={!candidate}>
                  <Input
                    id={`file-${kind}`}
                    type="file"
                    accept={FILE_RULES[kind].accept}
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setFiles((prev) => ({ ...prev, [kind]: file }));
                    }}
                    required={!candidate}
                  />
                  {problemWith(kind) ? <p className="text-sm text-destructive">{problemWith(kind)}</p> : null}
                </Field>
              ))}
              {candidate ? null : (
                <div className="flex items-center gap-2">
                  <Checkbox id="masked" checked={masked} onCheckedChange={(checked) => setMasked(checked === true)} />
                  <Label htmlFor="masked" className="font-normal">
                    The Aadhaar card is a masked one: only the last 4 digits show <RequiredMark />
                  </Label>
                </div>
              )}
    
              {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
    
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading || match !== null || hasFileProblem || (!candidate && !masked)}>
                  {isUploading ? `Uploading files… ${progress}%` : isLoading ? "Saving…" : candidate ? "Save changes" : "Save candidate"}
                </Button>
              </DialogFooter>
            </form>
            )}
          </DialogContent>
        </Dialog>
      );

}

function Field({
    label,
    id,
    hint,
    required = false,
    children,
  }: {
    label: string;
    id: string;
    hint?: string;
    required?: boolean; // shows the star; the input itself needs its own `required`
    children: ReactNode;
  }) {
    return (
      <div className="space-y-2">
        <Label htmlFor={id}>
          {label} {required ? <RequiredMark /> : null}
        </Label>
        {children}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    );
  }

// The star at a mandatory field. Hidden from screen readers: they already announce the input as required.
function RequiredMark() {
  return (
    <span className="text-destructive" aria-hidden="true">
      *
    </span>
  );
}
