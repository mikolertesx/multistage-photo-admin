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

    // Reference the bucket and table signing-lambda already uses. Bucket.get and
    // Dynamo.get do not create resources. Linking them grants this function s3:*
    // on Media and dynamodb:* on ProjectDB, which covers create-project,
    // get-project-list, and the presigned get/put URLs.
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

    return {
      honoUrl: hono.url,
    };
  },
});
