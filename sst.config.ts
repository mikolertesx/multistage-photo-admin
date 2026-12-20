/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app(input) {
    return {
      name: "multistage-photo-admin",
      removal: input?.stage === "production" ? "retain" : "remove",
      protect: ["production"].includes(input?.stage),
      home: "aws",
    };
  },
  async run() {
    const params = await aws.ssm.getParametersByPath({
      path: "/multistage-photo-admin/",
      recursive: true,
      region: "us-east-1",
    });

    const byKey = Object.fromEntries(
      params.names.map((name, i) => [name.split("/").pop()!, params.values[i]]),
    );

    const mediaBucket = byKey["media-bucket"];
    const dynamoDBName = byKey["project-dynamodb-name"];

    // Bucket.get and Dynamo.get do not create resources. Linking them grants
    // this function s3:* on Media and dynamodb:* on ProjectDB, which covers
    // create-project, get-project-list, and the presigned get/put URLs.
    const media = sst.aws.Bucket.get("Media", mediaBucket);
    const projectDB = sst.aws.Dynamo.get("ProjectDB", dynamoDBName);

    const { accountId } = await aws.getCallerIdentity({});
    const { region } = await aws.getRegion({});

    // url: true keeps the existing function URL. Its CORS default allows every
    // origin, method, and header, which is what the browser client needs.
    const hono = new sst.aws.Function("Hono", {
      url: true,
      handler: "./apps/api/src/index.handler",
      link: [media, projectDB],
      permissions: [
        {
          actions: ["ssm:GetParametersByPath"],
          resources: [
            `arn:aws:ssm:${region}:${accountId}:parameter/multistage-photo-admin/*`,
          ],
        }
      ]
    });

    // Vite inlines VITE_API_URL at build time. The site build waits on hono.url.
    // sst dev skips that build, runs pnpm dev in apps/web, and still passes VITE_API_URL.
    const web = new sst.aws.StaticSite("Web", {
      path: "apps/web",
      build: {
        command: "pnpm build",
        output: "dist",
      },
      dev: {
        command: "pnpm dev",
      },
      environment: {
        VITE_API_URL: hono.url,
      },
    });

    return {
      honoUrl: hono.url,
      siteUrl: web.url,
    };
  },
});
