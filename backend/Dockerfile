FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml ./
COPY src/main ./src/main
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp -DskipTests package \
    && cp target/*.jar /taskflow.jar

FROM eclipse-temurin:21-jre-alpine
RUN addgroup -S taskflow && adduser -S -G taskflow taskflow
WORKDIR /app
COPY --from=build /taskflow.jar ./taskflow.jar
USER taskflow
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "taskflow.jar"]
