import { useState } from "react";

import { useConfirmCvMutation, useCvUploadUrlMutation } from "@/store/documents-api";
import type { DocumentKind,FileOwner } from "@/types/document";
import { uploadToS3 } from "@/utils/upload-to-s3";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

// The same rules Django checks, so a form can stop before anything is saved.
export const FILE_RULES: Record<DocumentKind, { label: string; accept: string; types: string }> = {
  cv: { label: "Resume", accept: ".pdf,.doc,.docx", types: "PDF or Word" },
  aadhaar: { label: "Aadhaar card", accept: ".pdf,.jpg,.jpeg,.png", types: "PDF, JPG or PNG" },
  pan: { label: "PAN card", accept: ".pdf,.jpg,.jpeg,.png", types: "PDF, JPG or PNG" },
  bgv_interim: { label: "interim BGV report", accept: ".pdf", types: "PDF" },
  bgv_final: { label: "final BGV report", accept: ".pdf", types: "PDF" },
};

// null when the file is fine, otherwise the problem in words.
export function fileProblem(kind: DocumentKind, file: File): string | null {
  const { label, accept, types } = FILE_RULES[kind];
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!accept.split(",").includes(extension)) return `The ${label} must be a ${types} file`;
  if (file.size === 0) return "The file is empty";
  if (file.size > MAX_BYTES) return `The ${label} must be 5 MB or smaller`;
  return null;
}

// The three steps of an upload in one call, for the candidate page and the candidate form:
// ask Django for a presigned form, send the file to S3, tell Django it arrived.
// progress: 0-100 while the file goes to S3, null when nothing is uploading.
export function useUploadFile() {
  const [askUploadUrl] = useCvUploadUrlMutation();
  const [confirmUpload] = useConfirmCvMutation();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // true when the file is saved; false when it failed (the message is in `error`).
  // An Aadhaar may only be sent after the user ticked that it is masked: the screens make sure of that.
  // ownerId: the proposal's id for a BGV report, the candidate's id for every other file.
  async function uploadFile(ownerId: number, kind: DocumentKind, file: File): Promise<boolean> {
    setError(null);
    setProgress(0); 
    try {
      const isReport = kind === "bgv_interim" || kind === "bgv_final";
      const owner: FileOwner = isReport ? { proposal_id: ownerId } : { candidate_id: ownerId };
      const about = { ...owner, kind, file_name: file.name };
      const upload = await askUploadUrl({ ...about, size: file.size }).unwrap();
      await uploadToS3(upload, file, setProgress);
      await confirmUpload({ ...about, key: upload.key, masked: kind === "aadhaar" ? true : undefined }).unwrap();
      return true;
    } catch (caught) {
      setError(messageOf(caught));
      return false;
    } finally {
      setProgress(null);
    }
  }

  return { uploadFile, progress, isUploading: progress !== null, error };
}

// Django's errors (ApiError) and uploadToS3's (Error) both carry a message.
function messageOf(caught: unknown): string {
  if (typeof caught === "object" && caught !== null && "message" in caught && typeof caught.message === "string") {
    return caught.message;
  }
  return "The upload failed. Please try again.";
}
