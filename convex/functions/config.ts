const bucketPattern = /^(?!.*\.\.)[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

function required(name: string, value: string | undefined) {
  const parsed = value?.trim();
  if (!parsed) throw new Error(`${name} is missing`);
  return parsed;
}

export function workerApiKey(env: NodeJS.ProcessEnv = process.env) {
  const key = required("WORKER_API_KEY", env.WORKER_API_KEY);
  if (key.length < 32 || key.length > 4096) throw new Error("WORKER_API_KEY length is invalid");
  if (/\s/.test(key)) throw new Error("WORKER_API_KEY must not contain whitespace");
  return key;
}

export function r2Config(env: NodeJS.ProcessEnv = process.env) {
  const accountId = required("R2_ACCOUNT_ID", env.R2_ACCOUNT_ID);
  if (!/^[a-f0-9]{32}$/i.test(accountId)) throw new Error("R2_ACCOUNT_ID must be 32 hex characters");
  const bucket = required("R2_BUCKET", env.R2_BUCKET);
  if (!bucketPattern.test(bucket)) throw new Error("R2_BUCKET is invalid");
  const accessKeyId = required("R2_ACCESS_KEY_ID", env.R2_ACCESS_KEY_ID);
  const secretAccessKey = required("R2_SECRET_ACCESS_KEY", env.R2_SECRET_ACCESS_KEY);
  return {
    bucket,
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  };
}
