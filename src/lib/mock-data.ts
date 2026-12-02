import type { DocumentStatus } from "@/components/ui/StatusBadge";

export type MockDocument = {
  id: string;
  name: string;
  type: "PDF" | "DOCX" | "TXT";
  sizeLabel: string;
  uploadedLabel: string;
  status: DocumentStatus;
};

export const mockDocuments: MockDocument[] = [
  {
    id: "1",
    name: "Service Agreement 2026.pdf",
    type: "PDF",
    sizeLabel: "1.2 MB",
    uploadedLabel: "Nov 24, 2026",
    status: "processed",
  },
  {
    id: "2",
    name: "Project Proposal.docx",
    type: "DOCX",
    sizeLabel: "340 KB",
    uploadedLabel: "Nov 22, 2026",
    status: "processed",
  },
  {
    id: "3",
    name: "Meeting Notes.txt",
    type: "TXT",
    sizeLabel: "12 KB",
    uploadedLabel: "Nov 21, 2026",
    status: "processing",
  },
  {
    id: "4",
    name: "Quarterly Report.pdf",
    type: "PDF",
    sizeLabel: "4.8 MB",
    uploadedLabel: "Nov 18, 2026",
    status: "failed",
  },
  {
    id: "5",
    name: "Onboarding Guide.docx",
    type: "DOCX",
    sizeLabel: "890 KB",
    uploadedLabel: "Nov 15, 2026",
    status: "uploaded",
  },
];