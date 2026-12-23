FROM node:22-bookworm-slim AS pilot
WORKDIR /web
RUN npm install -g pnpm@10.34.0
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY frontend/pilot/index.html pilot/index.html
COPY frontend/src/pilot src/pilot
COPY frontend/public public
RUN pnpm build:pilot

FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
COPY backend/src/main src/main
COPY --from=pilot /web/pilot/dist/ src/main/resources/static/
RUN ./mvnw -B -ntp -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre AS runtime
FROM postgres:18-trixie
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=runtime /opt/java/openjdk /opt/java/openjdk
ENV PATH="/opt/java/openjdk/bin:${PATH}"
COPY backend/ops/encrypt-backup.sh backend/src/main/resources/backup-recipient.pem /app/
WORKDIR /app
COPY --from=build /build/target/cockymock-*.jar /app/api.jar
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=hosted
ENTRYPOINT ["java", "-XX:TieredStopAtLevel=1", "-XX:MaxRAMPercentage=55", "-jar", "/app/api.jar"]
