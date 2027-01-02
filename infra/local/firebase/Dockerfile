# Local Firebase Auth Emulator (1:1 equivalent of GCP Identity Platform)
# Persists users across restarts using /firebase/data volume (--import / --export-on-exit)
FROM node:22-alpine
WORKDIR /firebase

RUN npm install -g firebase-tools@13.31.1 && mkdir -p /firebase/data

COPY firebase.json ./firebase.json

EXPOSE 9099 4000

CMD ["firebase", "emulators:start", "--only", "auth", "--project", "demo-app-mecanografia", "--import=/firebase/data/export", "--export-on-exit=/firebase/data/export"]
