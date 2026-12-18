# Deployment

The site runs on **owl-host-1** (Akamai) behind the Obed Works Cloudflare
tunnel at **https://aquarium.obedworks.com**. It moved off the home NAS in the
2026 server migration; the old NAS + Watchtower setup (and aquarium.duski.org)
is retired.

```
git push origin main
      ↓
GitHub Actions builds the image (Node build → nginx) and pushes
ghcr.io/jamisonhill/aquarium:latest and :sha-<short commit>
      ↓
(deliberate step) pin the new digest on owl-host-1 and restart
      ↓
Live at https://aquarium.obedworks.com
```

Nothing auto-updates on owl-host-1: every image is pinned by digest so a
change only ships when you decide (serverMigration RUNBOOK §7).

## Ship a new build

```bash
# 1. Wait for the Actions run on your commit to go green, then pull its image:
SHA=$(git rev-parse --short HEAD)
gh auth token | ssh owl-host-1 "docker login ghcr.io -u jamisonhill --password-stdin >/dev/null && docker pull -q ghcr.io/jamisonhill/aquarium:sha-$SHA && docker logout ghcr.io >/dev/null"
ssh owl-host-1 "docker inspect ghcr.io/jamisonhill/aquarium:sha-$SHA --format '{{index .RepoDigests 0}}'"
# 2. Put that digest in image: in /srv/owl/apps/aquarium/docker-compose.yml
#    (keep a .bak for rollback), then:
ssh owl-host-1 "cd /srv/owl/apps/aquarium && docker compose up -d"
# 3. Mirror the digest into the serverMigration repo
#    (owl-host-1/apps/aquarium/docker-compose.yml) and commit there.
```

Verify: the JS bundle name changes on every build.
`curl -s https://aquarium.obedworks.com/ | grep -o 'index-[A-Za-z0-9_-]*\.js'`
should match `ls dist/assets` from the same commit. If it doesn't, it's
Cloudflare's cache: hard-refresh or purge.

## Where things live

| Thing | Location |
|---|---|
| Live site | https://aquarium.obedworks.com |
| Kiosk / TV mode | https://aquarium.obedworks.com/?kiosk=1 |
| Privacy policy | https://aquarium.obedworks.com/privacy.html |
| Host compose | `/srv/owl/apps/aquarium/docker-compose.yml` on `owl-host-1` |
| Repo copy of it | serverMigration: `owl-host-1/apps/aquarium/docker-compose.yml` |
| Tunnel | cloudflared on owl-host-1 reaches the container as `http://aquarium:80` |
| Image registry | ghcr.io/jamisonhill/aquarium (public) |
| Actions builds | https://github.com/jamisonhill/aquarium/actions |
