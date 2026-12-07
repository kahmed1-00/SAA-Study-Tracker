# infra: AWS backend

One AWS SAM stack in `template.yaml`:
- **AI question generator:** Lambda + API Gateway (HTTP API) + Secrets Manager. Code: `../lambda/generate-question/index.mjs`
- **Accounts and sync (Week 4):** Cognito user pool with a hosted sign-in page, a JWT authorizer on the API, a progress Lambda and a DynamoDB table. Code: `../lambda/progress/index.mjs`

```
Browser (GitHub Pages) --POST /question--> API Gateway (CORS + rate limit) --> Lambda --> Claude API
                                                                               |
                                                                   Secrets Manager (API key)

Browser --sign in (PKCE)--> Cognito hosted page --> ID token
Browser --GET/PUT /progress + token--> API Gateway (JWT authorizer) --> Lambda --> DynamoDB (one item per user)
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
`sam deploy` prints these outputs. Paste them in, then push:
- `QuestionEndpoint` -> `AI_ENDPOINT` near the bottom of `js/app.js`
- `AuthDomain`, `UserPoolClientId`, `SyncEndpoint` -> the `SYNC` object at the top of `js/sync.js`

If `saa-tracker-kahmed1` is taken as a Cognito domain prefix, deploy with `--parameter-overrides AuthDomainPrefix=<something-else>`.

## Test it
```bash
curl -X POST "$ENDPOINT" -H "content-type: application/json" -d '{"domain":"secure"}'
# sync without a token should be refused:
curl -i "$SYNC_ENDPOINT"   # expect 401
```
Then on the live site: Cargo -> Sign in or create account, study a few cards, open the site on your phone, sign in, and check the progress shows up.

## Cost notes
- Lambda and API Gateway stay in the free tier at this traffic.
- The secret costs about $0.40/month. Claude API calls are billed per token (a few cents per hundred questions with Haiku).
- Cognito is free up to 10,000 monthly active users. DynamoDB on-demand stays in the free tier at this size.
- The API is throttled to 1 request/second (burst 5). The app batches sync uploads to one every 4 seconds at most.

## Tear down
`sam delete` (then delete the secret if it lingers).
