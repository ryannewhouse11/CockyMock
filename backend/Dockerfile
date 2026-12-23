FROM eclipse-temurin:21-jdk AS build
WORKDIR /build
COPY .mvn .mvn
COPY mvnw pom.xml ./
COPY src/main src/main
RUN ./mvnw -B -ntp -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/cockymock-*.jar /app/api.jar
USER 10001:10001
ENV SPRING_PROFILES_ACTIVE=hosted
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=55", "-jar", "/app/api.jar"]
