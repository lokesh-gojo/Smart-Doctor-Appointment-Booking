import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

const BUCKET_NAME = "uploads";

let client = null;

export function isObjectStorageConfigured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.AWS_ENDPOINT_URL_S3
  );
}

function getFilesClient() {
  if (!isObjectStorageConfigured()) {
    throw new Error(
      "Neon Object Storage AWS_* environment variables are not configured"
    );
  }
  if (!client) {
    client = new Files({
      adapter: neon({ bucket: BUCKET_NAME }),
    });
  }
  return client;
}

export async function uploadObject(key, buffer, contentType) {
  const files = getFilesClient();
  await files.upload(key, buffer, { contentType });
  return key;
}

export async function getPresignedReadUrl(key, expiresIn = 3600) {
  const files = getFilesClient();
  return files.url(key, { expiresIn });
}

export async function objectExists(key) {
  const files = getFilesClient();
  return files.exists(key);
}

export async function deleteObject(key) {
  const files = getFilesClient();
  return files.delete(key);
}
