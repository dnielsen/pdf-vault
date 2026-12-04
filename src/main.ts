import { S3Client, ListObjectsV2Command, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

const BUCKET = "agent-files";

const s3 = new S3Client({
  endpoint: window.location.origin, // proxied to LocalStack by Vite
  region: "us-east-1",
  forcePathStyle: true,
  credentials: { accessKeyId: "test", secretAccessKey: "test" },
});

const form = document.querySelector<HTMLFormElement>("#upload-form")!;
const fileInput = document.querySelector<HTMLInputElement>("#file")!;
const list = document.querySelector<HTMLUListElement>("#list")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;

async function listPdfs(): Promise<void> {
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const res = await s3.send(new ListObjectsV2Command({ Bucket: BUCKET, ContinuationToken: token }));
    for (const obj of res.Contents ?? []) {
      if (obj.Key?.toLowerCase().endsWith(".pdf")) keys.push(obj.Key);
    }
    token = res.NextContinuationToken;
  } while (token);

  list.replaceChildren(
    ...keys.map((key) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.textContent = key;
      button.addEventListener("click", () => download(key).catch(showError));
      li.append(button);
      return li;
    }),
  );
  if (keys.length === 0) list.textContent = "No PDFs.";
}

async function upload(file: File): Promise<void> {
  status.textContent = `Uploading ${file.name}…`;
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: file.name,
      Body: new Uint8Array(await file.arrayBuffer()),
      ContentType: "application/pdf",
    }),
  );
  status.textContent = `Uploaded ${file.name}.`;
}

async function download(key: string): Promise<void> {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const bytes = await res.Body!.transformToByteArray();
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = key.split("/").pop()!;
  a.click();
  URL.revokeObjectURL(url);
}

function showError(err: unknown): void {
  status.textContent = `Error: ${err instanceof Error ? err.message : String(err)}`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = fileInput.files?.[0];
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".pdf")) return showError("Only PDF files are allowed.");
  try {
    await upload(file);
    form.reset();
    await listPdfs();
  } catch (err) {
    showError(err);
  }
});

listPdfs().catch(showError);
