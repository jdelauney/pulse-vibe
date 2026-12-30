# Pulse Next.js pack – install Docker Desktop

For the development database « PostgreSQL dans Docker en local, Neon en ligne », or « MariaDB partout » (development and test databases). Guide the user one step at a time and wait for them to confirm each one.

1. Download Docker Desktop from https://www.docker.com/products/docker-desktop/, for the computer's system (Mac: Apple or Intel chip, Apple menu → « À propos de ce Mac »). Free for personal use, education and companies with fewer than 250 people and less than 10 million dollars in revenue; beyond that, a paid subscription.
2. Run the installer; on Windows, keep the "WSL 2" option checked. Restart the computer if asked.
3. Open Docker Desktop and accept the terms; the Docker account is optional ("Skip"). The whale in the taskbar (or menu bar) shows that Docker is running.
4. Verify, in a terminal: `docker version` displays a "Server" part. Open Docker Desktop at each work session, before `npm run db:up`.
5. After the skeleton (`--base postgres`) and `npm install`: copy `.env.example` to `.env` (its local addresses are ready: development credentials, no secret), then `npm run db:up`. The first time, Docker downloads PostgreSQL: a few minutes. If port 5432 is already taken (another PostgreSQL on the computer): stop that PostgreSQL, or change the first 5432 of `docker-compose.yml` and that of the two addresses in `.env`. MariaDB (`--base mariadb`): port 3306, and a single address in `.env`.
