import { DynamoDBClient, PutItemCommand, ScanCommand } from "@aws-sdk/client-dynamodb";
import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Hono } from "hono";
import { Resource } from "sst";

// Signing-lambda equivalents, moved here:
//   GET /create_project        -> GET /projects/create-project
//   GET /get_file              -> GET /projects/get-file
//   GET /get_project_list      -> GET /projects/get-project-list
//   GET /put_file              -> GET /projects/put-file
// TODO: remove infra/modules/signing-lambda after the deployed functions,
// role, and HTTP API are approved for deletion.

const README_DEFAULT = "Inicio del proyecto";
const README_SOURCES = "Aqui van los archivos";
export const PRESIGN_EXPIRES_IN_SECONDS = 900;

// Bucket and table are in us-east-1. Presigned URLs must be signed for that region.
const region = "us-east-1";

const s3 = new S3Client({
  region,
  // Default checksum behavior would require the uploader to send a checksum header.
  // boto3's generate_presigned_url does not, so only sign a checksum when the caller asks.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

const dynamo = new DynamoDBClient({ region });

export type ProjectRecord = {
  projectNameKey: string;
  title: string;
};

export type ProjectDeps = {
  bucket: () => string | undefined;
  table: () => string | undefined;
  putObject: (bucket: string, key: string, body: Uint8Array) => Promise<void>;
  putProject: (table: string, projectCodeName: string, title: string) => Promise<void>;
  listProjects: (table: string) => Promise<ProjectRecord[]>;
  presignGet: (bucket: string, key: string, expiresIn: number) => Promise<string>;
  presignPut: (bucket: string, key: string, expiresIn: number) => Promise<string>;
};

// Python 3 `\w` is Unicode letters, numbers, and underscore. Hyphens are kept as well.
export function projectCodeName(projectName: string): string {
  return projectName.replace(/[^\p{L}\p{N}_-]/gu, "");
}

function textBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

function linkedName(read: () => string): string | undefined {
  try {
    const name = read();
    return name || undefined;
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

function stringAttribute(item: Record<string, AttributeValue>, key: string): string {
  const value = item[key]?.S;
  if (value === undefined) {
    throw new Error(`DynamoDB item is missing string attribute ${key}`);
  }
  return value;
}

// client-s3 and s3-request-presigner each resolve their own @smithy/core,
// so the client class is nominally a different type even though the runtime shape matches.
type PresignClient = Parameters<typeof getSignedUrl>[0];
type PresignCommand = Parameters<typeof getSignedUrl>[1];

function presign(command: GetObjectCommand | PutObjectCommand, expiresIn: number) {
  return getSignedUrl(
    s3 as unknown as PresignClient,
    command as unknown as PresignCommand,
    { expiresIn },
  );
}

const productionDeps: ProjectDeps = {
  bucket: () => linkedName(() => Resource.Media.name),
  table: () => linkedName(() => Resource.ProjectDB.name),
  putObject: async (bucket, key, body) => {
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
      }),
    );
  },
  putProject: async (table, projectCodeName, title) => {
    await dynamo.send(
      new PutItemCommand({
        TableName: table,
        Item: {
          projectNameKey: { S: projectCodeName },
          title: { S: title },
        },
      }),
    );
  },
  listProjects: async (table) => {
    // signing-lambda calls Table.scan() once and ignores LastEvaluatedKey.
    const response = await dynamo.send(new ScanCommand({ TableName: table }));
    return (response.Items ?? []).map((item) => ({
      projectNameKey: stringAttribute(item, "projectNameKey"),
      title: stringAttribute(item, "title"),
    }));
  },
  presignGet: (bucket, key, expiresIn) =>
    presign(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
      expiresIn,
    ),
  presignPut: (bucket, key, expiresIn) =>
    presign(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
      expiresIn,
    ),
};

export function createProjectsApp(deps: ProjectDeps) {
  const app = new Hono();

  app.get("/create-project", async (c) => {
    if (Object.keys(c.req.queries()).length === 0) {
      console.error("Attempted to create a project with no params.");
      return c.json({ message: "No params were provided." }, 400);
    }

    const projectName = (c.req.query("project_name") ?? "").trim();
    if (!projectName) {
      console.error("Project has no project_name");
      return c.json({ message: "No project name was provided." }, 400);
    }

    const code = projectCodeName(projectName);
    if (!code) {
      console.error(`Project name has no valid characters: ${projectName}`);
      return c.json({ message: "Project name has no valid characters." }, 400);
    }

    const bucket = deps.bucket();
    if (!bucket) {
      console.error(`On project: ${projectName}, no bucket is configured.`);
      return c.json({ message: "Server error, please try later." }, 500);
    }

    const table = deps.table();
    if (!table) {
      console.error(`On project: ${projectName}, no dynamoDB table is configured.`);
      return c.json({ message: "Server error, please try later." }, 500);
    }

    await deps.putObject(bucket, `projects/${code}/README.md`, textBytes(README_DEFAULT));
    await deps.putObject(
      bucket,
      `projects/${code}/sources/README.md`,
      textBytes(README_SOURCES),
    );
    await deps.putProject(table, code, projectName);

    console.info(`Created project: ${code} successfully.`);
    return c.json({ message: "Ok" });
  });

  app.get("/get-file", async (c) => {
    if (Object.keys(c.req.queries()).length === 0) {
      console.error("Attempted to sign a get with no params.");
      return c.json({ message: "No params were provided." }, 400);
    }

    const key = (c.req.query("key") ?? "").trim();
    if (!key) {
      console.error("Get request has no key.");
      return c.json({ message: "No key was provided." }, 400);
    }

    const bucket = deps.bucket();
    if (!bucket) {
      console.error("No bucket is configured.");
      return c.json({ message: "Server error, please try later." }, 500);
    }

    const url = await deps.presignGet(bucket, key, PRESIGN_EXPIRES_IN_SECONDS);
    console.info(`Signed get for key: ${key}.`);
    return c.json({ url });
  });

  app.get("/put-file", async (c) => {
    if (Object.keys(c.req.queries()).length === 0) {
      console.error("Attempted to sign a put with no params.");
      return c.json({ message: "No params were provided." }, 400);
    }

    const key = (c.req.query("key") ?? "").trim();
    if (!key) {
      console.error("Put request has no key.");
      return c.json({ message: "No key was provided." }, 400);
    }

    const bucket = deps.bucket();
    if (!bucket) {
      console.error("No bucket is configured.");
      return c.json({ message: "Server error, please try later." }, 500);
    }

    const url = await deps.presignPut(bucket, key, PRESIGN_EXPIRES_IN_SECONDS);
    console.info(`Signed put for key: ${key}.`);
    return c.json({ url });
  });

  app.get("/get-project-list", async (c) => {
    const table = deps.table();
    if (!table) {
      console.error("No dynamoDB table is configured.");
      return c.json({ message: "Server error, please try later." }, 500);
    }

    const items = await deps.listProjects(table);
    return c.json({
      projectList: items.map((item) => ({
        project_code_name: item.projectNameKey,
        project_name: item.title,
      })),
    });
  });

  return app;
}

const projects = createProjectsApp(productionDeps);

export default projects;
