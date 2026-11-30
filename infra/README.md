# infra: AI question generator on AWS

Lambda + API Gateway (HTTP API) + Secrets Manager, defined with AWS SAM in `template.yaml`.
The Lambda code is in `../lambda/generate-question/index.mjs`.

```
Browser (GitHub Pages) --POST /question--> API Gateway (CORS + rate limit) --> Lambda --> Claude API
                                                                               |
                                                                   Secrets Manager (API key)
```

## Before you deploy (one time)
1. Sign in to AWS with an IAM user (not the root user) and set up the AWS CLI: `aws configure`.
2. Make a $5 budget alert in AWS Budgets.
3. Install the AWS SAM CLI.

## Deploy
```bash
cd infra
sam build
sam deploy --guided      # stack name: saa-tracker, region: us-west-2, accept the defaults
```

## Set the Claude API key (never commit it)
```bash
aws secretsmanager put-secret-value \
  --secret-id saa-tracker/claude-api-key \
  --secret-string "YOUR_CLAUDE_API_KEY"
```

## Connect the app
Copy the `QuestionEndpoint` output from `sam deploy` into `AI_ENDPOINT` near the bottom of `js/app.js`, then push.

## Test it
```bash
curl -X POST "$ENDPOINT" -H "content-type: application/json" -d '{"domain":"secure"}'
```

## Cost notes
- Lambda and API Gateway stay in the free tier at this traffic.
- The secret costs about $0.40/month. Claude API calls are billed per token (a few cents per hundred questions with Haiku).
- The API is throttled to 1 request/second (burst 5).

## Tear down
`sam delete` (then delete the secret if it lingers).
