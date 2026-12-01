// One file kept for a candidate (Django's CandidateDocument). Only CVs for now.
export interface CandidateDocument {

id: number; 
kind: string; // "CV"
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
  }

export interface CvUploadUrlRequest {
    candidate_id: number;
    file_name: string;
    size: number;
  }
  
// A presigned POST: send a form to upload_url with every field, then the file last.
export interface CvUploadUrl {
    upload_url: string;
    fields: Record<string, string>;
    key: string;
    max_bytes: number;
  }
  
export interface ConfirmCvRequest {
    candidate_id: number;
    key: string;
    file_name: string;
  }

  