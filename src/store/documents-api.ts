import {CONFIRMCV,CVDOWNLOADURL,CVUPLOADURL,GETCANDIDATEDOCUMENTS,DELETECV} from "@/constants";
import type {
    CandidateDocument,
    CandidateDocuments,
    ConfirmCvRequest,
    CvUploadUrl,
    CvUploadUrlRequest,
  } from "@/types/document";
import {baseApi} from "@/store/base-api"


// A candidate's CVs. The file itself never goes through Django: cvUploadUrl gives a presigned form,
// the browser posts the file straight to S3 (utils/upload-to-s3.ts), then confirmCv saves it.

export const documentsApi = baseApi.injectEndpoints({
    endpoints: (build) => ({
        getCandidateDocuments: build.query<CandidateDocuments, { candidate_id: number }>({
            query: (body) => ({ url: GETCANDIDATEDOCUMENTS, method: "POST", body }),
            // "Candidate" too: when a proposal starts or ends, can_upload changes.
            providesTags: ["Document", "Candidate"],
        }),
        // Mutations, not queries: each call must ask Django again (the links expire after 5 minutes),
        // and nothing may be cached.
        cvUploadUrl: build.mutation<CvUploadUrl, CvUploadUrlRequest>({
            query: (body) => ({ url: CVUPLOADURL, method: "POST", body }),
          }),
        confirmCv: build.mutation<CandidateDocument, ConfirmCvRequest>({
            query: (body) => ({ url: CONFIRMCV, method: "POST", body }),
            invalidatesTags: ["Document", "Candidate", "Proposal"], // the file lists and the BGV reports refresh
          }),
        cvDownloadUrl: build.mutation<{ url: string }, { document_id: number }>({
            query: (body) => ({ url: CVDOWNLOADURL, method: "POST", body }),
          }),
        deleteCv: build.mutation<void, { document_id: number }>({
            query: (body) => ({ url: DELETECV, method: "POST", body }),
            invalidatesTags: ["Document","Candidate"], // the CV list refreshes
          }),
    }),
});

export const {
    useGetCandidateDocumentsQuery,
    useCvUploadUrlMutation,
    useConfirmCvMutation,
    useCvDownloadUrlMutation,
    useDeleteCvMutation,
  } = documentsApi;