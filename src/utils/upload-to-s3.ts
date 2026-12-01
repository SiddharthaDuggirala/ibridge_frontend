import type { CvUploadUrl } from "@/types/document";

// Sends a file straight to S3 with the presigned POST from Django (cvuploadurl).
// XMLHttpRequest instead of fetch: only XMLHttpRequest reports upload progress.
// onProgress gets 0-100 as the file goes up.

export function uploadToS3(
    upload: Pick<CvUploadUrl, "upload_url" | "fields">,
    file: File,
    onProgress?: (percent: number) => void,
):Promise<void> {
    return new Promise((resolve, reject) => {
        const form = new FormData();
        for (const [name, value] of Object.entries(upload.fields)) {
          form.append(name, value);
}
form.append("file", file); // the file must be last: S3 ignores every field after it
const request = new XMLHttpRequest();
    request.open("POST", upload.upload_url);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      // S3 answers 204 (no content) when the file is stored.
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        reject(new Error(s3Message(request.responseText)));
      }
    };
    // No answer at all: no connection, or the bucket's CORS rules do not allow this website.
    request.onerror = () => reject(new Error("The upload failed. Check your connection and try again."));
    request.send(form);
  });
}

// S3 explains a refusal in XML: <Error><Code>EntityTooLarge</Code>...</Error>
function s3Message(xml: string): string {
    const code = /<Code>([^<]+)<\/Code>/.exec(xml)?.[1];
    if (code === "EntityTooLarge") return "The file is too big.";
    if (code === "AccessDenied") return "The upload link expired. Please try again.";
    return "The upload failed. Please try again.";
  }