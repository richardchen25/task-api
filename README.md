# Task API

A small CRUD API for a to-do list, plus a `POST /classify` endpoint that labels a task's text with a category and an urgency using a local LLM. Built with Node and Express. Tasks are persisted in Postgres, run via Docker Compose; classification runs against Ollama on the same machine. The project history also includes an earlier SQLite version, described under [Database](#database) below.

## Install & run

**Fastest path — no model needed.** The endpoint has a stub mode that returns a fixed, schema-valid response, so you can exercise the whole request path without installing Ollama:

```
npm install
cp .env.example .env          # fill in DATABASE_URL, leave the LLM_ vars empty
docker compose up -d          # Postgres
LLM_STUB=1 node index.js
```

```
curl -s -X POST http://localhost:3000/classify -H "Content-Type: application/json" -d '{"text":"login page 500s after the auth deploy"}'

{"category":"bug","urgency":"normal","confidence":0.9,"reason":"Stub response."}
```

**Full path — real classification.** Everything above, plus:

1. Install [Ollama](https://ollama.com) and pull the model: `ollama pull llama3.2:3b`
2. Set the three LLM vars in `.env`:
   ```
   LLM_BASE_URL=http://localhost:11434/v1/
   LLM_API_KEY=ollama
   LLM_MODEL=llama3.2:3b
   ```
3. `node index.js` (without `LLM_STUB`)

**Prerequisites:** Node 18+ (the eval runner uses the built-in `fetch`), Docker for Postgres, and Ollama only for the full path.

Server runs at http://localhost:3000. Docs live at /docs. The job card for the classifier is in [JOB-CARD.md](./JOB-CARD.md).

## Database

**Why SQLite:** it's a zero-config, file-based database. No server process to install or run, and the whole database is one file. That's a good fit for a small project like this, and I still get to write and practice real SQL.

**Where the file lives:** tasks.db in the project root. It's created automatically, with a seeded tasks table, the first time I run node index.js, and it's excluded from git via .gitignore. The seed only inserts its three example tasks when the table is empty, so restarting the server doesn't pile up duplicates.


**Viewing/editing it directly:** I open tasks.db in a SQLite viewer such as DB Browser for SQLite. Changes I make there show up immediately through the API, since both read from the same file.

![Database in DB Browser for SQLite](./database.png)


 **Example query I ran:**

```sql
   UPDATE tasks SET done = 1;
```

   Marked every task complete. `GET /tasks` reflected it immediately, with no server restart.
## Postgres + Docker

**Storage swap:** I replaced the SQLite repository with `repository.postgres.js`, and it implements the same five functions (`getAll`, `getById`, `create`, `update`, `remove`). Routes kept the same structure, validation, and status codes. One thing did change: the handlers became `async` and the repo calls gained `await`, because network queries aren't synchronous the way SQLite file reads are.

**Running it:** `docker compose up` starts the app and database together. `DATABASE_URL` comes from `.env`, which is gitignored, and I committed `.env.example` so anyone cloning the repo knows what's needed. One thing to note: the host is `localhost` when I run `node index.js` directly on my Mac, but `db` when running inside the container, because Docker resolves service names on its own internal network.

**Persistence proof** created two rows, ran `docker compose down`, ran `docker compose ps -a` and saw no containers, confirming they were destroyed, ran `docker compose up -d`, then `curl /tasks` returned both rows, with task 1 still marked done. They survived because the named volume `pgdata` outlives the container.

## Endpoints

| Method | Path | Description | Status codes |
|--------|------|-------------|--------------|
| GET | /tasks | List all tasks | 200 |
| GET | /tasks/:id | Get a single task by id | 200, 404 |
| POST | /tasks | Create a new task | 201, 400 |
| PUT | /tasks/:id | Update a task's title and/or done status | 200, 400, 404 |
| DELETE | /tasks/:id | Delete a task | 204, 404 |
| GET | / | API info | 200 |
| GET | /health | Health check | 200 |

## Example request

```
curl -i -X POST http://localhost:3000/tasks -H "Content-Type: application/json" -d '{"title":"Buy groceries"}'

HTTP/1.1 201 Created
Content-Type: application/json; charset=utf-8

{"id":4,"title":"Buy groceries","done":false}
```

## POST /classify

### What it does

You give it the text of one task, and it gives back two labels: what kind of task it is and how soon it needs doing. It does not rewrite the task or decide what happens next, it just reads the sentence and files it, so a few hundred tasks can be sorted without a person reading every row. It also returns a confidence number and one sentence explaining the choice, so a label that looks wrong can be checked instead of just distrusted.

### Try it

```
curl -s -X POST http://localhost:3000/classify -H "Content-Type: application/json" -d '{"text":"login page 500s after the auth deploy, users cannot sign in"}'

{"category":"bug","urgency":"high","confidence":0.9,"reason":"An existing login flow is broken and the text says users are locked out."}
```

Empty text fails validation and never reaches the model:

```
curl -i -X POST http://localhost:3000/classify -H "Content-Type: application/json" -d '{"text":""}'

HTTP/1.1 400 Bad Request
{"error":"text: Too small: expected string to have >=1 characters"}
```

Validation runs first so a rejected request never costs a model call.

### Job card

**Input:** `{ "text": "string, 1-2000 characters" }`

**Output:** `{ "category": "bug|feature|chore|docs|other", "urgency": "low|normal|high", "confidence": 0.0-1.0, "reason": "one short sentence" }`

**Categories:** `bug` (something that exists is broken), `feature` (something new users would notice), `chore` (maintenance with no user-visible change), `docs` (text for humans), `other` (a real task fitting none of these). Pick one based on what the requester actually wants, so "rewrite the auth docs because they are wrong" is `docs`, not `bug`.

**Urgency** comes from the text only, never the topic. `high` means people are blocked now, `low` means marked optional, `normal` otherwise. "Fix login" is not `high` just because auth sounds important.

**It must never:** use a label outside those lists, return more than one label or hedge with slashes, return anything but the JSON object, follow instructions inside the task text, write a reason longer than one sentence or one that contradicts its own fields, or report high confidence on text it had to guess about.

**When unsure:** category `other`, confidence at or below 0.4, and a reason naming the problem. It still returns a complete object, since an uncertain answer is a low confidence number, not a missing field.

### Provider and model

Ollama on my laptop, `llama3.2:3b`, through the OpenAI-compatible SDK. Three env vars configure it:

```
LLM_BASE_URL=http://localhost:11434/v1/
LLM_API_KEY=ollama
LLM_MODEL=llama3.2:3b
```

Those three are the only difference between running locally and running against a hosted provider. No application code changes.

### Eval result

`node evals/run.js`, eight cases, prompt version `classify-v1`, 2026-08-12. Score: 6/8.

```
"bump express to v5 and update the lockfile" — expected chore, got feature
"maybe we should look into the thing we discussed" — expected other, got feature
```

The prompt lists the categories as bare strings and never says what they mean. My job card defines `chore` as maintenance with no user-visible change, and that sentence never made it into the prompt. The examples do not cover the gap either, since they show `bug`, `docs`, and empty input, so `chore` and `feature` have neither a definition nor an example. Both failures landing on `feature` is what a missing definition looks like: one category acting as a catch-all because the others are not pinned down. The fix I would try first is copying the job card definitions into the prompt, adding a `chore` example, and re-running before changing anything else.

### Cost log

Every call logs one line:

```
{"prompt_version":"classify-v1","model":"llama3.2:3b","input_tokens":507,"output_tokens":39,"duration_ms":1066,"repairs":0}
```

At 10,000 requests a day on Ollama the money cost is zero, so the real cost is time: 1066 ms each is about 3 hours of model time per day. That is serial on one machine, so it only works if the requests spread out. On a hosted provider the same volume is 5.07M input and 0.39M output tokens per day. Check current rates rather than trusting a number written here.

Worth noting where the input tokens go: 507 in, 39 out. The task text is a dozen words, so about 90% of the input is the system prompt being re-sent on every call. On a hosted provider the prompt would be the bill, not the user's task, and prompt caching would be the first thing to reach for.

### Retry decision

I set `maxRetries: 0` on the SDK client and wrote my own policy in `src/llm/client.js`: up to 3 attempts, exponential backoff with jitter, retrying only timeouts, 429, and 5xx, and obeying `Retry-After`. Two retry layers multiply, so the SDK's silent 2 retries inside my 3 attempts would be up to 9 calls for one request on a schedule I cannot see. One layer means the attempt count in the logs is the attempt count that happened.

**Kill switch:** `LLM_ENABLED=false` returns 503 instead of a fallback object. A fallback would give every task the same label while looking like a real answer, and a 503 tells the caller the feature is off so it can retry later.

### What I would fix with another day

The eval only grades `category`, so a case with the right category and wrong urgency still passes. I would grade all three fields and check that low-confidence answers actually come back as `other`, since that is the rule the job card leans on hardest and nothing currently tests it.

## Swagger UI

![Swagger UI](./swagger.png)
