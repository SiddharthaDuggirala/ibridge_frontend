import { Pencil, Plus } from "lucide-react";
import { useState, type SubmitEvent, type ReactNode } from "react";

import { DatePicker } from "@/components/date-picker";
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
import { toIsoDate } from "@/utils/dates";
import { toSkillList } from "@/utils/skills";
import { ReturningPersonPanel } from "@/components/candidates/returning-person-panel";
import {CV_ACCEPT,cvFileProblem,useUploadCv} from "@/hooks/use-upload-cv";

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
  status: "active",
  recruiter_notes: "",
  last_contacted_on: "",
  pan: "",
  aadhaar: "",
}


type CandidateForm = typeof EMPTY_FORM;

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
      status: candidate.status ?? "active",
      recruiter_notes: candidate.recruiter_notes ?? "",
      last_contacted_on: toIsoDate(candidate.last_contacted_on),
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
  // The CV chosen in the form. It goes up right after the save: a new candidate needs their id first.
  const [cvFile, setCvFile] = useState<File | null>(null);
  const { uploadCv, progress, isUploading, error: cvError } = useUploadCv();
  // The id of a candidate who was saved but whose CV failed: the dialog then says so instead of the form.
  const [savedWithoutCv, setSavedWithoutCv] = useState<number | null>(null);
  const cvProblem = cvFile ? cvFileProblem(cvFile) : null;
  const isLoading = createState.isLoading || editState.isLoading || isUploading;
  // Under the CV field: what is there now, and what choosing a file does.
  const cvHint = candidate?.cv
    ? `Current CV: ${candidate.cv.file_name}. Choose a file only to replace it; the old one stays on the candidate page.`
    : candidate
      ? "Optional. PDF or Word, up to 5 MB."
      : "Optional. PDF or Word, up to 5 MB. You can also add it later from the candidate page.";

  const error = candidate
    ? editState.error
    : (findState.error ?? takeOverState.error ?? createState.error);

  function handleOpenChange(nextOpen: boolean) {
      if (nextOpen && candidate) {
        setForm(toForm(candidate));
      }
      if (nextOpen) {
        setMatch(null); // a fresh look every time the dialog opens
        setCvFile(null);
        setSavedWithoutCv(null);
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
        last_contacted_on: form.last_contacted_on || null,
      };
  
      try {
        let candidateId: number; // the one just saved: the CV goes to them
        if (candidate) {
          await editCandidate({ candidate_id: candidate.id, ...payload }).unwrap();
          candidateId = candidate.id;
        } else {
          const created = await createCandidate({ ...payload, pan: pan.trim() || undefined, aadhaar: aadhaar.trim() || undefined }).unwrap();
          setForm(EMPTY_FORM); // clear only after a create
          candidateId = created.id;
        }
        if (cvFile && !(await uploadCv(candidateId, cvFile))) {
          setSavedWithoutCv(candidateId); // stay open and say so; saving again would make a second candidate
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
                Candidates stay in the database and can be matched to many requirements.
              </DialogDescription>
            </DialogHeader>

            {savedWithoutCv !== null ? (
              <div className="space-y-4">
                <p className="text-sm">
                {candidate ? "Your changes are saved" : "The candidate is saved"}, but the CV did not upload: <span className="text-destructive">{cvError}</span>
                </p>
                <p className="text-sm text-muted-foreground">You can upload it from their page.</p>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Close
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/candidates/${savedWithoutCv}`);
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
                <Field label="Full name(as per Aadhaar)" id="name">
                  <Input id="name" value={form.name} onChange={(e) => update("name", e.target.value)} required />
                </Field>
                <Field label="Email" id="email">
                  <Input id="email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} required />
                </Field>
                <Field label="Phone" id="phone">
                  <Input id="phone" value={form.phone} onChange={(e) => update("phone", e.target.value)} required />
                </Field>
                <Field label="Alternate phone" id="alternate_phone">
                  <Input id="alternate_phone" maxLength={64} value={form.alternate_phone} 
                  onChange={(e) => update("alternate_phone", e.target.value)} 
                  required={!candidate || candidate.alternate_phone !== null}/>
                </Field>
                <Field label="Location" id="location">
                  <Input id="location" value={form.location} onChange={(e) => update("location", e.target.value)} required />
                </Field>
                <Field label="Primary skill" id="primary_skill">
                  <Input id="primary_skill" value={form.primary_skill} onChange={(e) => update("primary_skill", e.target.value)} required />
                </Field>
                <Field label="Overall experience (years)" id="overall_experience" hint="In half years, e.g. 5 or 5.5.">
                  <Input
                    id="overall_experience"
                    type="number"
                    min="0"
                    max="60"
                    step="0.5"
                    value={form.overall_experience}
                    onChange={(e) => update("overall_experience", e.target.value)}
                    required={!candidate || candidate.overall_experience !== null}
                  />
                </Field>
                <Field label="Relevant experience (years)" id="relevant_experience" hint="Not more than the overall experience.">
                  <Input
                    id="relevant_experience"
                    type="number"
                    min="0"
                    max={form.overall_experience || "60"}
                    step="0.5"
                    value={form.relevant_experience}
                    onChange={(e) => update("relevant_experience", e.target.value)}
                    required={!candidate || candidate.relevant_experience !== null}
                  />
                </Field>
              </div>
    
              <Field label="Skills" id="skills" hint="Separate skills with commas.">
                <Input id="skills" placeholder="React, TypeScript, Node" value={form.skills} onChange={(e) => update("skills", e.target.value)} required />
              </Field>
    
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Current CTC (INR)" id="current_ctc_amount">
                  <Input id="current_ctc_amount" type="number" min="0" value={form.current_ctc_amount} onChange={(e) => update("current_ctc_amount", e.target.value)} required />
                </Field>
                <Field label="Expected CTC (INR)" id="expected_ctc_amount">
                  <Input id="expected_ctc_amount" type="number" min="0" value={form.expected_ctc_amount} onChange={(e) => update("expected_ctc_amount", e.target.value)} required />
                </Field>
                <Field label="Notice period (days)" id="notice_days">
                  <Input id="notice_days" type="number" min="0" value={form.notice_days} onChange={(e) => update("notice_days", e.target.value)} required />
                </Field>
                <Field label="Availability" id="availability">
                  <Input id="availability" placeholder="e.g. Immediate, after 1 Dec" value={form.availability} onChange={(e) => update("availability", e.target.value)} />
                </Field>
                <Field label="Last contacted on" id="last_contacted_on">
                  <DatePicker id="last_contacted_on" value={form.last_contacted_on} onChange={(value) => update("last_contacted_on", value)} />
                </Field>
                <Field label="Source" id="source">
                  <Select value={form.source} onValueChange={(value) => update("source", value)}>
                    <SelectTrigger id="source">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CANDIDATE_SOURCES.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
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
              <Field label="CV" id="cv" hint={cvHint}>
                <Input id="cv" type="file" accept={CV_ACCEPT} onChange={(e) => setCvFile(e.target.files?.[0] ?? null)} />
                {cvProblem ? <p className="text-sm text-destructive">{cvProblem}</p> : null}
              </Field>
    
              {error ? <p className="text-sm text-destructive">{error.message}</p> : null}
    
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading || match !== null || cvProblem !== null}>
                  {isUploading ? `Uploading CV… ${progress}%` : isLoading ? "Saving…" : candidate ? "Save changes" : "Save candidate"}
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
    children,
  }: {
    label: string;
    id: string;
    hint?: string;
    children: ReactNode;
  }) {
    return (
      <div className="space-y-2">
        <Label htmlFor={id}>{label}</Label>
        {children}
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
    );
  }
  