export const achieverTextFields = ["name", "father", "mother", "details"] as const;

export type AchieverReportFields = Record<(typeof achieverTextFields)[number], string>;
export type AchieverReportSummary = AchieverReportFields & {
  _id: string;
  createdAt: string;
  hasPhoto: boolean;
};
