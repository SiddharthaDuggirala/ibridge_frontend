import { useState } from "react";

import { useConfirmCvMutation, useCvUploadUrlMutation } from "@/store/documents-api";
import { uploadToS3 } from "@/utils/upload-to-s3";

export const CV_ACCEPT = ".pdf,.doc,.docx";
const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 MB

// The same rules Django checks, so the New candidate form can stop before the candidate is saved.
// null when the file is fine.

export function cvFileProblem(file: File):string | null {

  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if(!CV_ACCEPT.split(",").includes(extension)) return "The file must be a PDF or a word file (.pdf, .doc, .docx)";
  if (file.size === 0) return "The file is empty";
  if (file.size > MAX_CV_BYTES) return "The CV must be 5 MB or smaller"; 
  return null; 
}

// The three steps of a CV upload in one call, for the candidate page and the New candidate form:
// ask Django for a presigned form, send the file to S3, tell Django it arrived.
// progress: 0-100 while the file goes to S3, null when nothing is uploading.
export function useUploadCv() {
  const [askUploadUrl] = useCvUploadUrlMutation();
  const [confirmCv] = useConfirmCvMutation();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // true when the CV is saved; false when it failed (the message is in `error`).
  async function uploadCv(candidateId: number, file: File): Promise<boolean> {
    setError(null);
    setProgress(0);
    try {
      const upload = await askUploadUrl({ candidate_id: candidateId, file_name: file.name, size: file.size }).unwrap();
      await uploadToS3(upload, file, setProgress);
      await confirmCv({ candidate_id: candidateId, key: upload.key, file_name: file.name }).unwrap();
      return true;
    } catch (caught) {
      setError(messageOf(caught));
      return false;
    } finally {
      setProgress(null);
    }
  }

  return { uploadCv, progress, isUploading: progress !== null, error, clearError: () => setError(null) };
}

// Django's errors (ApiError) and uploadToS3's (Error) both carry a message.
function messageOf(caught: unknown): string {
  if (typeof caught === "object" && caught !== null && "message" in caught && typeof caught.message === "string") {
    return caught.message;
  }
  return "The upload failed. Please try again.";
}