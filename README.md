# Task API

A small CRUD API for a to-do list. Tasks live in memory (no database). Built with Node and Express.

## Install & run

```
npm install
node index.js
```

Server runs at http://localhost:3000. Docs live at /docs.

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
