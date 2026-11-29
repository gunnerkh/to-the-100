import { vendorCompliance, vertexAdapterId, vertexEnvVars } from '@tothe100/core-ai-extraction'

/**
 * What the founder (or whoever holds the accounts) must do before a real vendor run. Printed
 * when a real run cannot start, and after every fake run, so the next step is always on screen.
 * It never prints a key or any part of one.
 */

const complianceLines = (): string[] =>
  Object.entries(vendorCompliance[vertexAdapterId] ?? {}).map(([item, status]) => `       - ${item}: ${status}`)

export const realVendorInstructions = (problem?: string): string =>
  [
    '',
    '== How to run this against a real vendor (Google Gemini on Vertex AI, EU) ==',
    ...(problem ? [`Why it did not start: ${problem}`, ''] : []),
    '1. The founder creates the Google Cloud account and a project for evaluation only (decision 32,',
    '   budget about $50). Claude agents do not create accounts or handle keys.',
    '2. In that project: enable the Vertex AI API; use region europe-west3 (Frankfurt); turn off',
    '   Vertex data caching and request the abuse-monitoring logging exemption (zero retention);',
    '   confirm in the terms that inputs are not used for training; accept the Cloud Data Processing',
    '   Addendum. Keep screenshots or links for Dr. Fatima.',
    '3. Create a service account with the role "Vertex AI User" only, and a JSON key for it.',
    '4. On your machine only, in tools/ai-eval: copy .env.example to .env and fill in',
    `     ${vertexEnvVars.projectId}=<project id>`,
    `     ${vertexEnvVars.serviceAccountJson}=<the key JSON on one line>`,
    `     (or ${vertexEnvVars.accessToken}=$(gcloud auth print-access-token) for a one-hour token)`,
    `     ${vertexEnvVars.region}=europe-west3   ${vertexEnvVars.model}=<current Gemini Flash model name>`,
    '   .env is git-ignored. Never paste a key into a chat, a PR or a file in git.',
    '5. Gunduz opens a PR that sets the four compliance items for google-vertex-eu to "verified" in',
    '   packages/core-ai-extraction/src/adapters/registry.ts, linking the evidence from step 2;',
    '   Dr. Fatima approves it. Current status:',
    ...complianceLines(),
    '6. Put the consented photos (labelling guide 7, no faces) in a local folder and run:',
    '     set -a; source .env; set +a',
    '     pnpm --filter @tothe100/ai-eval run cli run --gold <gold-set.json> --adapter google-vertex-eu \\',
    '       --images <photo folder> --prices <price table with a google-vertex-eu row> --min-items 50',
    '   The report shows micro-F1 per cuisine (bar 0.85, point estimate) with the 95% interval,',
    '   latency and cost per log. Attach it to the PR.',
    '',
  ].join('\n')
