# Ackshually has its own user on the droplet

**Decision** (#143): the server and the website run as `ackshually`, a user only they use. Its secrets
(`/home/ackshually/secrets`), its data (`/var/www/ackshually`) and its PM2 are closed to the droplet's other sites. GitHub
deploys as that user, with the key it already had.

- **nginx is apart.** The nginx file belongs to `vhosts`, which runs nothing and only changes those files and reloads nginx.
  nginx reads its config as root, so an app that could change it could take over the whole machine.
- `/var/www` belongs to root: a site can add folders there, and only move or delete its own.
- The steps are the droplet's standard for any new app, in the
  [badyass repo](https://github.com/YBadiss/badyass/blob/main/docs/app-users.md).

**Why:** every site ran as `deploy`, so a hole in any of them gave away our keys and everyone's data.

**Cost:** a second PM2 (about 60 MB of memory).

**Replaces:** running and deploying as `deploy`. Older decisions and notes still name `/home/deploy/…` paths.
