import type { LambdaEvent, LambdaContext } from '@hono/aws-lambda';
import { Resource } from 'sst';
import {Hono} from 'hono';
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { loadConfig } from '../loadConfig';
import SSMKeys from '../SSMKeys';

export type { Resource };

type Bindings = {
    event: LambdaEvent
    lambdaContext: LambdaContext
  }

const app = new Hono<{Bindings: Bindings}>();

app.get('/create-project', async (c) => {
    const client = new S3Client({});
    const project_name = c.req.query('project_name');

    const config = await loadConfig();
    console.log(config);    
    const command = new PutObjectCommand({
        Key: `projects/${project_name}/README.md`,
        // Bucket: Resource.Media.name,
        Bucket: config?.[SSMKeys.mediaBucket],
        Body: `Beginning of ${project_name}.`,
      });

    const result = await client.send(command);

    return  c.json({
        message: `Create project ${project_name}`,
        result: result.$metadata,
    });
});


app.get('/get-project-list', (c) => {
    return c.json({
        message: 'Get project list',
    });
});

export default app;
