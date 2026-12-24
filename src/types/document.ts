export type BgvReportKind = "bgv_interim" | "bgv_final";
export type CandidateFileKind = "cv" | "aadhaar" | "pan";
export type DocumentKind = CandidateFileKind | BgvReportKind;

// One file kept for a candidate (Django's CandidateDocument).
export interface CandidateDocument {

id: number; 
kind: DocumentKind;
file_name: string;
size: number; //"bytes"
content_type:string;
uploaded_by: string;
uploaded_on: string;

}


// getcandidatedocuments: every CV, newest first (documents[0] is the current one).

export interface CandidateDocuments {
    documents: CandidateDocument[];
    can_upload: boolean; // false while a proposal is running, or when this user may not edit the candidate
    id_cards: IdCard[]; // always two: the Aadhaar and the PAN card
    can_handle_id_cards: boolean; // this user may upload, replace and open them
  }

export interface IdCard {
    kind: "aadhaar" | "pan";
    label: string;
    on_file: boolean;
    document: CandidateDocument | null; // null: missing, or this user may not open it
  }

// One of the two background verification reports of a proposal.
export interface BgvReport {
  kind: BgvReportKind;
  label: string;
  on_file: boolean;
  document: CandidateDocument | null; // null: missing, or this user may not open it
  can_upload: boolean; // upload or replace
}

// Whose file it is: a BGV report belongs to a proposal, every other file to a candidate.
export type FileOwner = { candidate_id: number } | { proposal_id: number };

export type CvUploadUrlRequest = FileOwner & {
    kind: DocumentKind;
    file_name: string;
    size: number;
  };
  
// A presigned POST: send a form to upload_url with every field, then the file last.
export interface CvUploadUrl {
    upload_url: string;
    fields: Record<string, string>;
    key: string;
    max_bytes: number;
  }
  
  export type ConfirmCvRequest = FileOwner & {
    kind: DocumentKind;
    key: string;
    file_name: string;
    masked?: boolean; // an Aadhaar only: the user confirmed that only the last 4 digits show
  };

  