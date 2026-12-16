import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Hono } from "hono";
import {
  PRESIGN_EXPIRES_IN_SECONDS,
  createProjectsApp,
  projectCodeName,
  type ProjectDeps,
  type ProjectRecord,
} from "./projects.ts";
import { app as rootApp } from "../app.ts";

type ObjectWrite = { bucket: string; key: string; body: string };
type ProjectWrite = { table: string; projectCodeName: string; title: string };
type SignCall = { op: "get" | "put"; bucket: string; key: string; expiresIn: number };

function fakeDeps(overrides: Partial<ProjectDeps> = {}) {
  const objects: ObjectWrite[] = [];
  const projects: ProjectWrite[] = [];
  const signs: SignCall[] = [];
  const stored: ProjectRecord[] = [
    { projectNameKey: "alpha", title: "Alpha" },
    { projectNameKey: "beta", title: "Beta Project" },
  ];

  const deps: ProjectDeps = {
    bucket: () => "media-bucket",
    table: () => "project-table",
    putObject: async (bucket, key, body) => {
      objects.push({ bucket, key, body: new TextDecoder().decode(body) });
    },
    putProject: async (table, projectCodeName, title) => {
      projects.push({ table, projectCodeName, title });
    },
    listProjects: async () => stored,
    presignGet: async (bucket, key, expiresIn) => {
      signs.push({ op: "get", bucket, key, expiresIn });
      return `https://signed.example/get?key=${encodeURIComponent(key)}`;
    },
    presignPut: async (bucket, key, expiresIn) => {
      signs.push({ op: "put", bucket, key, expiresIn });
      return `https://signed.example/put?key=${encodeURIComponent(key)}`;
    },
    ...overrides,
  };

  return { deps, objects, projects, signs, stored };
}

function mount(deps: ProjectDeps) {
  const root = new Hono();
  root.route("/projects", createProjectsApp(deps));
  return root;
}

async function getJson(app: { request: (input: string) => Promise<Response> }, path: string) {
  const response = await app.request(`http://localhost${path}`);
  return {
    status: response.status,
    contentType: response.headers.get("content-type"),
    body: (await response.json()) as unknown,
  };
}

describe("projectCodeName", () => {
  it("keeps letters, numbers, underscore, and hyphen the way Python \\w does", () => {
    assert.equal(projectCodeName("My Project!"), "MyProject");
    assert.equal(projectCodeName("Café Project"), "CaféProject");
    assert.equal(projectCodeName("hello-world_1"), "hello-world_1");
    assert.equal(projectCodeName("!!!"), "");
    assert.equal(projectCodeName("a＿b"), "ab");
    assert.equal(projectCodeName("---"), "---");
  });
});

describe("create-project", () => {
  it("writes both README objects and then the DynamoDB item", async () => {
    const fake = fakeDeps();
    const result = await getJson(
      mount(fake.deps),
      `/projects/create-project?project_name=${encodeURIComponent("  My Project!  ")}`,
    );

    assert.equal(result.status, 200);
    assert.match(result.contentType ?? "", /application\/json/);
    assert.deepEqual(result.body, { message: "Ok" });
    assert.deepEqual(fake.objects, [
      {
        bucket: "media-bucket",
        key: "projects/MyProject/README.md",
        body: "Inicio del proyecto",
      },
      {
        bucket: "media-bucket",
        key: "projects/MyProject/sources/README.md",
        body: "Aqui van los archivos",
      },
    ]);
    assert.deepEqual(fake.projects, [
      {
        table: "project-table",
        projectCodeName: "MyProject",
        title: "My Project!",
      },
    ]);
  });

  it("rejects a missing query, a blank name, and a name with no valid characters", async () => {
    const fake = fakeDeps();
    const app = mount(fake.deps);

    assert.deepEqual(await getJson(app, "/projects/create-project"), {
      status: 400,
      contentType: "application/json",
      body: { message: "No params were provided." },
    });
    assert.deepEqual(await getJson(app, "/projects/create-project?project_name=%20%20"), {
      status: 400,
      contentType: "application/json",
      body: { message: "No project name was provided." },
    });
    assert.deepEqual(await getJson(app, "/projects/create-project?other=1"), {
      status: 400,
      contentType: "application/json",
      body: { message: "No project name was provided." },
    });
    assert.deepEqual(
      await getJson(app, `/projects/create-project?project_name=${encodeURIComponent("!!!")}`),
      {
        status: 400,
        contentType: "application/json",
        body: { message: "Project name has no valid characters." },
      },
    );
    assert.deepEqual(fake.objects, []);
    assert.deepEqual(fake.projects, []);
  });

  it("returns 500 and writes nothing when the bucket or table is missing", async () => {
    const missingBucket = fakeDeps({ bucket: () => undefined });
    const missingTable = fakeDeps({ table: () => undefined });

    assert.deepEqual(
      await getJson(mount(missingBucket.deps), "/projects/create-project?project_name=Hello"),
      {
        status: 500,
        contentType: "application/json",
        body: { message: "Server error, please try later." },
      },
    );
    assert.deepEqual(
      await getJson(mount(missingTable.deps), "/projects/create-project?project_name=Hello"),
      {
        status: 500,
        contentType: "application/json",
        body: { message: "Server error, please try later." },
      },
    );
    assert.deepEqual(missingBucket.objects, []);
    assert.deepEqual(missingTable.objects, []);
    assert.deepEqual(missingTable.projects, []);
  });
});

describe("get-file and put-file", () => {
  it("returns a presigned url for the trimmed key", async () => {
    const fake = fakeDeps();
    const app = mount(fake.deps);
    const key = " projects/alpha/sources/photo.jpg ";

    const getResult = await getJson(app, `/projects/get-file?key=${encodeURIComponent(key)}`);
    const putResult = await getJson(app, `/projects/put-file?key=${encodeURIComponent(key)}`);

    assert.equal(getResult.status, 200);
    assert.deepEqual(getResult.body, {
      url: "https://signed.example/get?key=projects%2Falpha%2Fsources%2Fphoto.jpg",
    });
    assert.equal(putResult.status, 200);
    assert.deepEqual(putResult.body, {
      url: "https://signed.example/put?key=projects%2Falpha%2Fsources%2Fphoto.jpg",
    });
    assert.deepEqual(fake.signs, [
      {
        op: "get",
        bucket: "media-bucket",
        key: "projects/alpha/sources/photo.jpg",
        expiresIn: PRESIGN_EXPIRES_IN_SECONDS,
      },
      {
        op: "put",
        bucket: "media-bucket",
        key: "projects/alpha/sources/photo.jpg",
        expiresIn: 900,
      },
    ]);
  });

  it("rejects a missing query or a blank key", async () => {
    const fake = fakeDeps();
    const app = mount(fake.deps);

    assert.deepEqual(await getJson(app, "/projects/get-file"), {
      status: 400,
      contentType: "application/json",
      body: { message: "No params were provided." },
    });
    assert.deepEqual(await getJson(app, "/projects/put-file?key=%20"), {
      status: 400,
      contentType: "application/json",
      body: { message: "No key was provided." },
    });
    assert.deepEqual(fake.signs, []);
  });

  it("returns 500 when the bucket is not configured", async () => {
    const fake = fakeDeps({ bucket: () => undefined });
    const app = mount(fake.deps);

    assert.deepEqual(await getJson(app, "/projects/get-file?key=a.txt"), {
      status: 500,
      contentType: "application/json",
      body: { message: "Server error, please try later." },
    });
    assert.deepEqual(await getJson(app, "/projects/put-file?key=a.txt"), {
      status: 500,
      contentType: "application/json",
      body: { message: "Server error, please try later." },
    });
  });
});

describe("get-project-list", () => {
  it("returns the DynamoDB scan as project_code_name and project_name", async () => {
    const fake = fakeDeps();
    const result = await getJson(mount(fake.deps), "/projects/get-project-list");

    assert.equal(result.status, 200);
    assert.deepEqual(result.body, {
      projectList: [
        { project_code_name: "alpha", project_name: "Alpha" },
        { project_code_name: "beta", project_name: "Beta Project" },
      ],
    });
  });

  it("returns 500 when the table is not configured", async () => {
    const fake = fakeDeps({ table: () => undefined });
    assert.deepEqual(await getJson(mount(fake.deps), "/projects/get-project-list"), {
      status: 500,
      contentType: "application/json",
      body: { message: "Server error, please try later." },
    });
  });
});

describe("mounted Hono app", () => {
  it("serves create-project under /projects and fails closed without linked resources", async () => {
    const health = await rootApp.request("http://localhost/");
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true });

    const created = await getJson(
      rootApp,
      "/projects/create-project?project_name=Hello",
    );
    assert.deepEqual(created.body, { message: "Server error, please try later." });
    assert.equal(created.status, 500);
  });
});
