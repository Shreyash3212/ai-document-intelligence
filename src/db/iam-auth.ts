import { Signer } from "@aws-sdk/rds-signer";

export type IamTokenOptions = {
  hostname: string;
  port: number;
  username: string;
  region: string;
};

type TokenSigner = { getAuthToken(): Promise<string> };

/**
 * Returns the function node-postgres calls for the password every time it
 * opens a new connection. A token lasts 15 minutes and is signed locally with
 * the task role's credentials, so creating a fresh one per connection is cheap.
 */
export function createIamPasswordProvider(
  options: IamTokenOptions,
  createSigner: (config: IamTokenOptions) => TokenSigner = (config) =>
    new Signer(config),
): () => Promise<string> {
  const signer = createSigner(options);

  return async () => {
    try {
      return await signer.getAuthToken();
    } catch (error) {
      console.error("Could not create an RDS IAM authentication token", {
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  };
}