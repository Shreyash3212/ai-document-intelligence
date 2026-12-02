export type ExtractedText = {
  text: string;
  pageCount: number | null;
};

export class ExtractionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ExtractionError";
  }
}