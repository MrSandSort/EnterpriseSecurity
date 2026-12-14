# Fieldwork Facilities Desk

Fieldwork is a maintenance request portal for a fictional campus. Report an issue, find it in the request queue, and track its status from open through resolution. The building and equipment directories let you register records, update their details, and see linked maintenance requests. The database starts with example requests, buildings, and equipment.

## Run locally

From the repository root, create the local database credentials once and start the stack with Docker Desktop running:

```sh
if [ ! -e .env ]; then
  (umask 077
    printf 'POSTGRES_PASSWORD=%s\nAPP_DB_PASSWORD=%s\n' \
      "$(openssl rand -hex 24)" "$(openssl rand -hex 24)" > .env
  )
fi
docker compose up --build --wait
```

Open the [Fieldwork homepage](http://127.0.0.1:8080/), [request queue](http://127.0.0.1:8080/requests), [buildings](http://127.0.0.1:8080/buildings), [equipment](http://127.0.0.1:8080/equipment), or [reporting guide](http://127.0.0.1:8080/help). If port 8080 is busy, add `WEB_PORT=8081` to `.env` and open [port 8081](http://127.0.0.1:8081/).

Use `docker compose stop` and `docker compose start` to check that requests survive a restart. PostgreSQL saves them in the named `facilities-data` volume. The credentials in `.env` are ignored by Git and initialized when the volume is created. Keep that file with the existing local volume.

## Browse the database with pgAdmin

After setting up `.env` in the previous section, add a separate password for pgAdmin once, then start the optional service.

```sh
if ! grep -q '^PGADMIN_DEFAULT_PASSWORD=' .env; then
  printf '\nPGADMIN_DEFAULT_PASSWORD=%s\n' "$(openssl rand -hex 24)" >> .env
fi
docker compose up -d pgadmin
```

1. Open [pgAdmin](http://127.0.0.1:5050/) and sign in as `pgadmin@fieldwork.example.com` with `PGADMIN_DEFAULT_PASSWORD` from `.env`.
2. Expand **Servers → Fieldwork PostgreSQL** and enter the `POSTGRES_PASSWORD` from `.env` when prompted.
3. Expand **Databases → facilities → Schemas → public → Tables**. Right-click `requests`, `buildings`, or `equipment` and choose **View/Edit Data → First 100 Rows**.

The pgAdmin volume keeps the login and settings. The PostgreSQL password belongs to the separate database volume. Use `docker compose stop pgadmin` to stop the browser interface. Set `PGADMIN_PORT` in `.env` if port 5050 is already in use.

## Architecture

```text
Browser → Nginx web frontend → Node.js API → PostgreSQL
```

- **Presentation.** React renders the homepage, queue, and guide. The root Dockerfile installs locked dependencies and compiles the frontend with Node and Vite in its build stage. The runtime stage copies the built files into Nginx and forwards same-origin `/api/` requests.
- **Application.** The Node.js API validates reports and directory records and uses parameterized SQL. A request can link to a building or to a piece of equipment in that building.
- **Data.** PostgreSQL stores requests, buildings, and equipment. A one-off Compose service applies versioned database migrations before the API starts. Existing reports retain their location text and link to known buildings when the location starts with a matching building name. The application role has access only to the records and columns needed for its workflows. The API and database have no published host ports.

The current stack binds to the Mac's loopback address. It uses one shared queue without sign-in or staff permissions in the browser and is intended for local testing with fictional data.

## Deploy on AWS

Follow the [AWS Academy EC2 deployment guide](docs/aws-ec2.md) to provision Fieldwork with CloudFormation and verify the website.

## Frontend development

With the Docker stack running, run `npm ci` and `npm run dev` from the repository root. Open [Vite](http://localhost:5173/). Vite forwards API requests to the running stack on port 8080. Set `FIELDWORK_API_ORIGIN` when using a different port.
