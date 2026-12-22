import type { CurrentStatus, RehireInfo } from "@/types/lifecycle";

export interface CreateCandidateRequest {
  name: string;
  email: string;
  phone: string;
  alternate_phone: string;
  location: string;
  primary_skill: string;
  overall_experience: number | null; // years, e.g. 5.5
  relevant_experience: number | null; // null: added before this field existed
  skills: string[] ;
  current_ctc_amount: number;  
  expected_ctc_amount: number;
  current_ctc_currency: string;
  expected_ctc_currency: string;
  notice_days: number;
  source: string;
  vendor_name: string; // used only when source is "vendor"
  status: string;
  availability: string;
  recruiter_notes: string;
  pan?: string;
  aadhaar?: string;
}

export interface CandidateIdentity {
  pan: string | null; // "XXXXX1234F"
  aadhaar: string | null; // "XXXX XXXX 1234"
  pan_on_file: boolean;
  aadhaar_on_file: boolean;
  missing: IdentityField[]; // still needed before the offer
  can_set: boolean; // this user may enter what is missing (the sysadmin may also correct)
}

export interface SetIdentityRequest {
  candidate_id: number;
  pan?: string;
  aadhaar?: string;
}

export interface Candidate {
  id: number;
  company: string;
  name: string | null;
  email: string;
  phone: string;
  alternate_phone: string | null;
  primary_skill: string;
  skills: string[] | string | null;
  overall_experience: number | null; // years, in half steps; null: left empty (old candidates only)
  relevant_experience: number | null;
  location: string | null;
  current_ctc_amount: string | null;
  current_ctc_currency: string | null;
  expected_ctc_amount: string | null;
  expected_ctc_currency: string | null;
  notice_days: number | null;
  source: string | null;
  vendor_name: string | null; // null: not from a vendor, or added before this field existed
  status: string | null;
  owner: string | null;
  created_on: string;
  availability: string | null;
  cv_url: string | null;
  cv: { id: number; file_name: string } | null;
  recruiter_notes: string | null;
  can_edit:boolean;
  can_edit_contact:boolean;
  can_delete:boolean;
  can_propose: boolean;
  // Why new proposals are blocked (a non-performance exit), or null. can_unblock: this user (sysadmin, MD) may lift it.
  proposal_block: string | null;
  can_unblock: boolean;
  proposals: CandidateProposal[];
  current: CurrentStatus;
  identity: CandidateIdentity;
}

export interface EditContactRequest {
  candidate_id: number;
  email: string;
  phone: string;
  alternate_phone: string;
}


export interface CandidateProposal {
  id:number,
  client: string,
  stage: string,
  is_open: boolean,
  rehire: RehireInfo | null,
}

export type IdentityField = "PAN" | "Aadhaar";

export type EditCandidateRequest = Omit<CreateCandidateRequest, "pan" | "aadhaar"> & {candidate_id: number};


// Look a person up by PAN and/or Aadhaar (at least one). Also the body of a take-over.
export interface FindCandidateRequest {
  pan?: string;
  aadhaar?: string;
}

// Who the typed PAN/Aadhaar already belongs to, as a recruiter may see it.
export interface ReturningPerson {
  candidate_id: number | null; // only when this user may already open the record (theirs, or the sysadmin)
  name: string | null;
  owner: string; // the recruiter who has them now
  status: string; // e.g. "Resigned from company", "Working at TCS"
  since: string | null; // "dd/mm/YYYY"; for someone who left, their last working day
  can_take_over: boolean;
  reason: string | null; // why not, in words; null when can_take_over
}

export interface FindCandidateResponse {
  match: ReturningPerson | null; // null: nobody has this PAN/Aadhaar, go ahead and add them
}