# Task API

A small CRUD API for a to-do list. Tasks are persisted in a SQLite database. Built with Node, Express, and better-sqlite3.

## Install & run

```
npm install
node index.js
```

Server runs at http://localhost:3000. Docs live at /docs.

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

**Persistence proof**, verbatim: created two rows, ran `docker compose down`, ran `docker compose ps -a` and saw no containers, confirming they were destroyed, ran `docker compose up -d`, then `curl /tasks` returned both rows, with task 1 still marked done. They survived because the named volume `pgdata` outlives the container.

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

## Swagger UI

![Swagger UI](./swagger.png)
