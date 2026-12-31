# Local Firebase Auth Emulator (1:1 equivalent of GCP Identity Platform)
# Runs 100% on Node.js (no Java needed for Auth + Emulator UI)
FROM node:22-alpine
WORKDIR /firebase

RUN npm install -g firebase-tools@13.31.1

COPY firebase.json ./firebase.json

EXPOSE 9099 4000

CMD ["firebase", "emulators:start", "--only", "auth", "--project", "demo-app-mecanografia"]
