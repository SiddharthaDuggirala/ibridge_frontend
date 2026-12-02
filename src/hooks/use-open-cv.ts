import { useCvDownloadUrlMutation } from "@/store/documents-api";

// Opens a CV in a new tab: PDFs show there, Word files download. Each click asks Django for a fresh link,
// because a link works for 5 minutes only. Used by the CV card and the clip icon in the candidate table.

export function useOpenCv() {
    const [getDownloadUrl, {isLoading, error}] = useCvDownloadUrlMutation();

    async function openCv(documentId:number) {
    // Open the tab straight away, during the click: a tab opened after waiting for Django is often blocked.
    const tab = window.open("","_blank");
    try{
        const {url} = await getDownloadUrl({document_id: documentId}).unwrap();
        if (tab) {
            tab.opener = null; // the S3 page gets no access back to this app
            tab.location.href = url;
          } else {
            window.location.href = url;
          }
        } catch {
            tab?.close();
        }
    }

    return {openCv, isOpening:isLoading, error};
}

