import { SSMClient, GetParametersByPathCommand } from "@aws-sdk/client-ssm";
import SSMKeys from './SSMKeys';

const ssm = new SSMClient({});
let config: Record<string, string> | undefined;

export async function loadConfig() {
    if (config) return config;
    const { Parameters } = await ssm.send(
        new GetParametersByPathCommand({
            Path: "/multistage-photo-admin/",
            Recursive: true,
        }),
    );

    config = Object.fromEntries(
        (Parameters ?? []).map((p) => [p.Name!.split("/").pop()!, p.Value!]),
    ) as unknown as typeof config;

    return config;
}
